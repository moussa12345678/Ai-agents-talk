# مصفوفة قدرات مزودي Cloud AI APIs (PHASE 07)

| البند | القيمة |
|---|---|
| تاريخ الدراسة | 2026-11-01 |
| مصادر الدراسة | بحث ويب موثق أدناه + تدقيق تكاملات المراجع (تقرير A4) |
| القاعدة | **قابلية تبديل المزود حسب المهمة** — لا ربط بمزود واحد. لا يُعتمد أي تكامل قبل التأكد من API فعلي مناسب للوظيفة. |

> مصطلحات حالة العمود "التقييم": ✅ مؤكد بمصدر، ⚠️ متوقع/يتطلب تحقق قبل الاعتماد، ❌ غير متاح.
> جميع الأسعار/القدرات **قابلة للتغير** — كل محول (Adapter) يتحقق من التوفر زمن التنفيذ ويعرض خطأ
> واضحاً عربياً عند غياب القدرة، مع اقتراح مزود بديل مفعّل.

## 1. المزودون المرشحون حسب القدرة

### A. Vision (فهم صورة الصفحة — Detection/Segmentation عبر vision-LLM)
| المزود | القدرة | التقييم | ملاحظات وماذا لو لم تتوفر |
|---|---|---|---|
| Google Gemini (2.5/3/4) | رؤية + structured outputs + إحداثيات كائنات | ✅ (ai.google.dev/gemini-api/docs — docs "Image understanding") | بديل: GPT vision أو Claude vision؛ المحول يرفض الإحداثيات منخفضة الثقة |
| OpenAI (GPT-4o/GPT-5 vision) | رؤية + JSON mode | ✅ (community.openai.com/…OCR threads + docs) | بديل: Gemini. |
| Anthropic Claude | رؤية صور | ✅ | لا structured coords موثقة — يُستخدم للمساعدة السياقية أكثر |
| Qwen-VL (عبر OpenRouter/DashScope) | رؤية + إحداثيات | ⚠️ (متوفر عبر OpenRouter — تحقق من الاشتراك) | بديل سحابي إقليمي |

### B. OCR
| المزود | القدرة | التقييم | ملاحظات |
|---|---|---|---|
| Mistral OCR 4 | OCR مستندات/صور، دقة عالية، لغات متعددة | ✅ | ~$4/1000 صفحة، خصم Batch 50% (mistral.ai/news/ocr-4, docs.mistral.ai/inference/pricing) — يدعم اليابانية؟ ⚠️ يتحقق المحول |
| Google Vision API | TEXT_DETECTION (عقد جاهز من المرجع B `ocr_google_vision.py`) | ✅ | $1.50/1000 صفحة (OCR comparison 2026) — الأنسب للمانغا اليابانية |
| Gemini / GPT vision OCR | OCR سياقي + تصحيح | ✅ | أغلى لكنه يصحح بالسياق؛ مناسب للنص الصغير/SFX ⚠️ قياس جودة إلزامي في L2 |
| Azure Document Intelligence | OCR مستندات | ⚠️ | بديل مؤسسي |
| ملاحظة عربية | OCR للنص العربي داخل الصور (Mode A) | ⚠️ | يُقاس على عينات في L2 — لا ادعاء مسبق |

### C. Inpainting / إزالة نصوص / ترميم
| المزود | القدرة | التقييم | ملاحظات |
|---|---|---|---|
| OpenAI Images `/images/edits` (gpt-image) | تحرير صورة بقناع | ✅ (عقد جاهز من المرجع B `inpaint_llm.py`) | التقطيع المُبلط ضراري للصفحات الكبيرة (نمط KŌMA cloud_cleaning: ≤1800px بحدود) |
| Gemini image (Nano Banana / image-generation) | توليد/تحرير صور | ✅ (ai.google.dev/gemini-api/docs/image-generation) | جودة خلفيات ⚠️ تُقاس؛ أسعار Gemini 4: ~$2/$10 لكل 1M tokens (cloud.google.com/model-garden/pricing) |
| Stability AI / Replicate | inpainting SDXL | ⚠️ | يحتاج تحقق API مباشر قبل L2 |
| ماذا لو لم تتوفر قدرة inpainting سحابية كافية | — | — | الخطة الب: أدوات هندسية تقليدية (patch/clone) في L4 كبديل يدوي، والتنظيف السحابي يبقى اختيارياً |

### D. الترجمة العربية (الأهم لمشروعنا)
| المزود | دعم العربية | التقييم | ملاحظات |
|---|---|---|---|
| GPT / Gemini / Claude / DeepSeek | ممتاز | ✅ | الخيار الأساسي: برومبت سياقي + مسرد (عقد JSON صارم بنمط H) |
| Google Cloud Translation v2 | نعم (130+ لغة) | ✅ | MT سريع رخيص بدون سياق — fallback |
| **DeepL** | **لا يدعم العربية إطلاقاً** | ❌ | مؤكد (intlpull.com/blog/ai-translation-api-comparison-2026) — يُستثنى من مسار العربية ويبقى متاحاً لغيرها إن أراد المستخدم |
| Microsoft/Azure Translator | نعم | ✅ | بديل MT |
| Yandex | نعم | ⚠️ | تحقق جودة العربية قبل الاعتماد |

### E. تحليل السياق / التدقيق اللغوي / Proofreading
| المزود | القدرة | التقييم |
|---|---|---|
| GPT / Gemini / Claude (text) | سياق قصة، مصطلحات، إثباتات، بدائل صياغة | ✅ |
| DeepSeek (OpenAI-compatible) | اقتصادي | ✅ (نمط محول openai-compat موحد) |

### F. Visual Quality Control (فحص بصري للنتيجة)
| المزود | القدرة | التقييم |
|---|---|---|
| Gemini / GPT vision | فحص تجاوز نص/تداخل/تشوه تنظيف | ✅ (لا يوجد مثيل مباشر في المراجع — تصميم Zenith؛ يُقاس بقياس دقة في L5) |

## 2. قرارات التصميم المترتبة (تُنفذ في المرحلة 19)

1. **ناقل موحد OpenAI-compatible** كواجهة أساسية (يغطي OpenAI/DeepSeek/Groq/OpenRouter/أي خادم
   متوافق) + محولات خاصة: Gemini (REST)، Google Vision، Mistral OCR، Microsoft Translator،
   OpenAI Images edits، Claude. (نمط مؤكد من المراجع الثلاثة).
2. **Capability Registry**: كل مزود يعلن قدراته (detection/ocr/translation/inpainting/vision-qc/
   context) — والواجهة تتيح اختيار مزود مختلف **لكل قدرة**، وتمنع اختيار مزود لا يملك القدرة.
3. **عقد JSON صارم** لكل قدرة (بنمط Koharu `prompt.rs`): فشل التحقق = خطأ `AI_BAD_RESPONSE` قابل
   لإعادة المحاولة.
4. **تصنيف أخطاء موحد**: `AI_TIMEOUT / AI_RATE_LIMITED / AI_QUOTA / AI_AUTH / AI_BAD_RESPONSE /
   AI_CAPABILITY_MISSING / AI_BUDGET_EXCEEDED / AI_CANCELLED` برسائل عربية/إنجليزية.
5. **Retry-After + backoff** (نمط KŌMA `http_retry.py`): 429/502/503/504 فقط.
6. **قياس التكلفة**: جدول أسعار قابل للتحرير من المستخدم (افتراضي فارغ = "غير متاح" بصدق)؛ الأسعار
   الموثقة أعلاه تُعبأ كبداية اختيارية قابلة للتعديل. حد ميزانية صارم قبل أي استدعاء.
7. **لا مفاتيح في الكود إطلاقاً**: مفاتيح المستخدم فقط، عبر safeStorage (ADR-0005).

## 3. ماذا يحدث عند غياب قدرة (قاعدة كل محول)

`AI_CAPABILITY_MISSING` → رسالة عربية: "المزود X لا يوفر [القدرة] — اختر مزوداً آخر من الإعدادات أو
فعّل مفتاحاً" + زر الانتقال للإعدادات + إمكانية الاستمرار في بقية المسار دون هذه الخطوة (تخطٍّ موثق
في سجل المهمة). **لا fallback محلي إطلاقاً** (سياسة Cloud-Only).

## 4. مصادر الويب المستند إليها

- Mistral OCR 4: https://mistral.ai/news/ocr-4 و https://docs.mistral.ai/inference/pricing
- Gemini image generation/editing: https://ai.google.dev/gemini-api/docs/image-generation
- Gemini 4 pricing: https://cloud.google.com/model-garden/pricing
- مقارنة OCR APIs 2026: search "OCR API comparison 2026" (≈$1.50/1000 صفحة Google Vision)
- DeepL لا يدعم العربية: https://intlpull.com/blog/ai-translation-api-comparison-2026
- Google Translate vs DeepL (2026): search result (Google 130+ لغة)
- OpenAI vision OCR threads: https://community.openai.com/t/ocr-using-api-for-text-extraction/893091

> تحذير نزاهة: المصادر أعلاه تثبت **وجود** القدرات والأسعار وقت البحث (2026-11-01)؛ جودة كل مزود
> على مانغا/عربية تحديداً **لم تُقس بعد** — قياسها إلزامي في L2/L5 على عينات موسومة قبل أي ترشيح
> افتراضي للمستخدم.
