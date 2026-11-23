# LAYER 3 · PHASE 03 — CLOUD AI PROVIDER CAPABILITY RESEARCH

> بحث قدرات مزودي Cloud AI للترجمة ja/ko/zh/en → ar — موجة عشارية حقيقية (W3-A..W3-J بالتوازي الفعلي)
> بأمر المالك الصريح في جلسة 2026-11-23. بحث فقط: **صفر تعديل شيفرة**.
> الأرقام كلها «بسعر تاريخ البحث 2026-11-23» من مصادر أولية جُلبت مباشرة (لا مقتطفات محركات بحث).
> التفاصيل الكاملة للتقارير كما وردت: `docs/layer-3/agents/phase-03-reports.md`.

## 1. الملخص التنفيذي والقرار المركزي المرشح

فُحصت **11 منصة/نموذجاً** عبر 10 وكلاء بحث حقيقيين. الخلاصة القاطعة:

1. **لا يوجد أي بنشمارك منشور يقيس ja/ko/zh→ar لأي نموذج** (WMT لا يغطي الاتجاه، FLORES عام) —
   لذلك **يُحظر تثبيت مزود افتراضي نهائي قبل إيفال داخلي** (عهد ينتقل إلى P12).
2. الحقن الحرفي للمسرد متفاوت: **Google v3 NMT glossary** و**DeepL glossaries (ar هدف معتمد
   لمصادر ja/ko/zh/en)** هما المساران اللذان يعلنان إنفاذ حرفياً؛ LLMs تعرض حقناً توجيهياً
   عبر system prompt/schema بلا ضمان منشور → **طبقة تحقق لاحقة إلزامية** في P08/P12 (تحذير
   W3-H الموثق: Amazon نصاً «لا تضمن استخدام المصطلح»).
3. **المهايئ العالمي OpenAI-compatible** هو الدرس المشترك الأقوى من مسح مشاريع المانغا
   (Koharu · BallonsTranslator · KŌMA · manga-image-translator) — يغطي سحابياً ومحلياً بمغلف واحد.

### الطبقات الثلاث المقترحة لعقد P04

| الطبقة | الدور | المرشحون (بتاريخ البحث) | لماذا |
|---|---|---|---|
| **Tier-A جودة** | المحرك الجودي الافتراضي بعد الإيفال | Anthropic **Sonnet 5.5** ($2/$10، سياق 1M) · Google **Gemini 3.8 Flash** ($0.75/$3.75) · OpenAI فئة GPT-5/6.1 | schema صارمة + كاش إدخال −90% + batch −50% عند الجميع؛ أقوى دليل من→عربي منشور هو gpt-4.1-mini على MADAR (W3-B/W3-J) |
| **Tier-B حجم/تكلفة** | المسودة الأولى والفصول الكثيفة | **Gemini 3.5 Flash-Lite** ($0.30/$2.50 — موصوف رسمياً optimized for translation) · **Haiku 5.5** ($0.10/$0.50 ≤100K) · GPT-5-nano/Luna ($0.05–0.10) | أرخص توكن عربي مخرَج؛ الكاش يجعل التوجيه الثابت شبه مجاني |
| **Tier-C MT baseline** | خط أساس حرفي للمسرد والاتساق | **Google Cloud Translation v3** NMT ($20/1M حرف + glossary حرفي) · **Azure Translator** ($10/1M، 2M مجاني شهرياً) · **DeepL** ($27.50/1M حرف overage، مسرد ja/ko/zh/en→ar معتمد) · **Amazon Translate** ($15/1M، 2M مجاني × 12 شهراً) | فوترة بالحروف لا التوكنز؛ مسرد إنفاذي؛ مستقرة التكلفة |
| **عالمي** | مهايئ وحيد شامل | **OpenAI-compatible adapter** (+ بوابة ZENITH القائمة) | درس W3-I المشترك عبر المشاريع الأربعة |

## 2. مصفوفة المقارنة الموحدة (بتاريخ البحث 2026-11-23)

| المزود / النموذج | ar هدف | ja/ko/zh مصدر | التسعير المعلن | المسرد | إخراج منظم | batch | كاش | الحكم |
|---|---|---|---|---|---|---|---|---|
| Google Translation v3 (NMT) | ✓ رسمي | ✓ رسمي | $20/1M حرف (500K مجاني/شهر) | ✓ حرفي unidirectional (10K مصطلح) | — | ✓ | — | **Tier-C أساس** |
| Google Translation LLM | ✓ (127 لغة) | ✓ | $10+$10/1M (adaptive $25+$25) | أمثلة توجيهية (30K زوج) | ✓ | ✓ | — | جودة أعلى محتملة بنفس كلفة NMT تقريباً |
| Gemini 3.8 Flash | ✓ | ✓ | $0.75/$3.75 (تتضاعف 2027-01-01) | عبر prompt+schema | ✓ constrained | −50% | −90% (حد 4,096 توكن) | **Tier-A مرشح** (إيفال إلزامي) |
| Gemini 3.5 Flash-Lite | ✓ | ✓ | $0.30/$2.50 | عبر prompt+schema | ✓ | −50% | −90% | **Tier-B** — موجه رسمياً للترجمة |
| OpenAI GPT-6.2 Sol / 6.1 Terra / 6 Luna | ✓ | ✓ | $2/$10 · $1/$5 · $0.10/$0.50 | عبر prompt+schema | ✓ strict 100% | −50% | حتى −90% | Tier-A/B (أسعار صفحة مباشرة) |
| OpenAI GPT-4.1-mini | ✓ | ✓ | $0.40/$1.60 | عبر prompt | ✓ | −50% | $0.10 | **أفضل دليل منشور من→عربي** (MADAR chrF) |
| Anthropic Sonnet 5.5 | ✓ | ✓ | $2/$10 (سياق 1M) | عبر prompt+caching | ✓ output_config | −50% | قراءة −90% (كتابة ×1.25، TTL 5 د) | **Tier-A مرشح** (لا بنشمارك عربي منشور) |
| Anthropic Haiku 5.5 | ✓ | ✓ | $0.10/$0.50 (≤100K) | عبر prompt | ✓ | −50% | −90% | **Tier-B** اقتصادي |
| Mistral Large 4 | ✓ رسمي (Middle Eastern) | ✓ رسمي (East Asian) | $0.70/$2.10 (سياق 1M) | عبر prompt+schema | ✓ | −50% | حتى −90% | أرخص LLM كامل موثق؛ تآزر OCR 4.1 ($4/1000 صفحة، بلا ترجمة مدمجة) |
| Mistral Small 4 | ✓ | ✓ | $0.15/$0.60 | عبر prompt+schema | ✓ | −50% | −90% | Tier-B مفتوح الأوزان (Apache 2.0) |
| DeepL API | ✓ (منذ 2024-01 موثقاً) | ✓ | $27.50/1M حرف overage؛ رصيد مجاني 1M لمرة واحدة | ✓✓ مسرد ja/ko/zh/en→ar رسمي | — | ≤50 نص/طلب 128KiB | — | **Tier-C المسرد الأقوى**؛ جودة CJK→ar غير مقيسة منشوراً |
| Azure Translator v3 | ✓ (MSA فقط — لا لهجات) | ✓ (+zh-Hant/lzh) | $10/1M (2M مجاني/شهر) | Dictionary-only عبر Category ID (أزواج CJK→ar غير محسومة رسمياً) | — | عبر Document Translation | — | Tier-C اقتصادي؛ الحكم على الزوج يتطلب تجربة عملية |
| Azure OpenAI GPT-4o | ✓ | ✓ | $2.50/$10 global؛ batch $1.25/$5 | عبر prompt | ✓ | −50% | $1.25 | فلاتر قابلة للضبط (annotate-only) — مفيدة للمحتوى الحدّي |
| Amazon Translate | ✓ (MSA فقط) | ✓ (+zh-TW) | $15/1M (2M مجاني × 12 شهراً) | CSV multi-directional لكن «لا ضمان للاستخدام» نصاً | — | بلا خصم | — | Tier-C احتياطي مع طبقة تحقق لاحقة إلزامية |

## 3. خريطة القرارات إلى مصفوفة القبول (TRANSLATION_REQUIREMENTS §9)

| الميزة | القرار البحثي | المرحلة المالكة |
|---|---|---|
| F01 (ja/ko/zh/en→ar) | لا افتراضي بلا إيفال داخلي 200-500 مقطع/زوج؛ البدائل المرشحة أعلاه | P12 |
| F02 (4 أنماط) | التحكم بالسجل عبر بادئة الكاش + أمثلة few-shot من نفس السجل (دليل W3-J)؛ «البيضاء/الكلاسيكية» ممكنة جزئياً بالتوجيه | P12 (تثبيت العينات المرجعية) |
| F04 (Honorifics) | سياسة المشروع تُمرر كقيد prompt + مصطلحات مسرد؛ MT فقط بلا ضمان | P08 |
| F06 (إنفاذ المسرد) | مسار مزدوج: MT glossary حيث الاعتمان الرسمي (Google v3/DeepL) + **فحص لاحق حتمي** على كل خرج LLM (بحث المصطلح المعتمد) | P08 + P12 |
| F08 (ميزانية سياق) | كاش البادئات يجعل التوجيه الثابت رخيصاً؛ الحد الأدنى للكاش 4,096 توكن (Gemini) — تصميم البادئة يستهدف فوقه | P10 |
| F12 (بدائل) | schema (segments + alternatives[]) مدعوم لدى الجميع الهيكليين؛ حقول required كاملة + additionalProperties:false (W3-B) | P12 |
| F14 (الميزانية) | أسعار Tier-C بالحروف تسمح بتقدير مسبق دقيق لكل فصل؛ batch −50% للجميع الهيكليين | P05 |
| F15 (الأسرار) | لا مخاطر جديدة — المفاتيح في safeStorage؛ خطط Gemini المجانية تستخدم المحتوى للتدريب → **منع تمرير محتوى مرخّص على الخطط المجانية** (قاعدة P05) | P05 |

## 4. بروتوكول الجودة الموروث إلى P15 (من W3-J — كل بالأدلة)

1. **مقاييس**: chrF++ + spBLEU أساساً (معتمدتان في مهمة اللهجية AlexandriaX-2026) · COMET/xCOMET عصبياً · GEMBA-style قاضٍ LLM (MQM-lite) · MetricX-25 مرجّعاً.
2. **قاضٍ مزدوج للمانغا**: قاضي نصي + قاضي VLM واعٍ بالصورة (دليل 2026: الصورة تحسّن كشف أعطال الضمائر/الأونوماتوبيا/النبرة) — مع بقاء التحقق البشري حاكماً.
3. **عينة بشرية بنمط ESA/LQM**: ≥200 جملة لكل إصدار، قارئان مستقلان، تعمية، تصنيف مبسط: تنوع لغوي · اتفاق/جندر · اصطلاح · أسماء/مصطلحات.
4. **مضاد تلوث**: مجموعات اختبار خاصة غير منشورة (تحذير تلوث MADAR الموثق) — لا تطوير على FLORES وحدها.
5. **أنماط الفشل العربية الموثقة** تتحول إلى فحوص P15 الحتمية: الاتفاق الجندري (corpus الجندر الموازي 2.0) · الصرف المتصل (YallaMorph) · الانزلاق اللهجي (ArabCulture-Dialogue: النماذج أسوأ بالمهام اللهجية) · الاصطلاح.

## 5. الفجوات الصادقة (موسومة غير-قابل-للتحقق — لا إنكار)

1. لا بنشمارك ja/ko/zh→ar لأي مزود — إيفال داخلي إلزامي قبل P12.
2. أسعار GPT-6.x من جلب مباشر لصفحة openai.com/api/pricing بتاريخ البحث؛ تسعير GPT-4o المباشر الرسمي لم يعد ظاهراً (وسيط artificialanalysis فقط).
3. docs.anthropic.com وplatform.claude.com محجوبان جغرافياً من بيئة البحث — الاعتماد على anthropic.com + SDK changelog.
4. أزواج Custom Translator CJK→ar (Azure) غير محسومة رسمياً — تجربة عملية مطلوبة.
5. formality للعربية في DeepL غير محسوم (يُفحص بـGET /v3/languages بمفتاح حي).
6. لا أرقام moderation منشورة لأي مزود — اختبار رفض تجريبي على عينات مانغا مطلوب في P12.
7. أسعار Gemini معلنة مضاعَفة مستقبلاً (عائلة 4: 2026-12-01؛ 3.8/3.6: 2027-01-01) → طبقة النماذج يجب أن تبقى قابلة للتبديل بلا تعديل عقود.

## 6. المصادر الرئيسية (المجمعة من تقارير الوكلاء)

- Google: cloud.google.com/translate — docs/languages · products/translate/pricing · quotas · advanced/glossary · advanced/adaptive-translation
- Gemini: aistudio.google.com/docs — pricing · rate-limits · caching · structured-output · safety-settings · choosing-a-model · models/gemini-3.8-flash
- OpenAI: openai.com/api/pricing · introducing-gpt-5-for-developers · gpt-4-1 · introducing-structured-outputs-in-the-api · cdn.openai.com/gpt-5-system-card.pdf
- Anthropic: anthropic.com/pricing · claude/haiku · claude/sonnet · claude/opus · news/claude-opus-5-5 · legal/aup · anthropic-sdk-python CHANGELOG
- Mistral: docs.mistral.ai — resources/languages · models/model-cards (Large 4 · Small 4 · Ministral 3 · OCR 4.1) · structured-output · studio/safety-moderation · mistral.ai/pricing
- DeepL: developers.deepl.com — supported-languages · api-reference/openapi.yaml · managing-glossaries · usage-limits · deepl.com/en/pricing#api · مدونة إطلاق العربية 2024-01
- Azure: learn.microsoft.com — translator/language-support · translator/service-limits · custom-translator (quickstart · train) · pricing (translator · openai-service) · openai/concepts/content-filter
- AWS: docs.aws.amazon.com/translate — what-is-languages · creating/how-custom-terminology · async · APIReference (TranslateText · StartTextTranslationJob · TerminologyData) · aws.amazon.com/translate/pricing
- البحثية: arxiv.org — 2502.12404 (WMT24++) · 2611.02271 (MADAR/LLMs) · 2609.22796 (AlexandriaX-2026) · 2601.13099 (Alexandria) · 2605.00119 (ArabCulture-Dialogue) · 2609.10153 (YallaMorph) · 2110.09216 (Gender Corpus 2.0) · 2305.06575 (Chain-of-Dictionary) · 2009.09025/2310.10482 (COMET/xCOMET) · 2610.17908 (قضاة VLM للمانغا) · 2411.02589 (MT سياقي للمانغا)
- مسح المانغا: github.com/koharu-rs/koharu · koharu.rs/models/translation · github.com/dmMaze/BallonsTranslator · github.com/klaus-2/koma-studio · github.com/zyddnys/manga-image-translator · github.com/ogkalu2/comic-translate · aimangatranslator.com

---
— CLOSED-P03 (موجة بحثية عشارية W3-A..J · صفر كود · 2026-11-23) — المرحلة الرسمية التالية: P04 عقد المزود الموحد.
