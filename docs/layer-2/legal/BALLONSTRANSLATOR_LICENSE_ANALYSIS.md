# تحليل تراخيص BallonsTranslator (GPL-3.0) والتراخيص التابعة
**الوكيل**: Licensing Agent (subagent حقيقي — glm-5.3) | **الالتزام**: `7fe9979` | **إخلاء مسؤولية**: توثيق حقائق هندسية-قانونية فقط؛ ليس فتوى قانونية؛ **القرارات التجارية النهائية (توزيع تجاري/ملكية) تُرفع للمستخدم** — طبقاً لقواعد المشروع.
**درجات**: 🟢 مؤكد محلياً من ملف/سطر | 🟡 معرفة راسخة بتراخيص شهيرة | 🔴 يتطلب تحققاً خارجياً.

## 1. LICENSE الرئيسي
- **GNU GPL Version 3, 29 June 2007** — النص القياسي الكامل (674 سطراً) بلا أي بنود/استثناءات إضافية (كل مطابقات "additional" هي §7 القياسي). [LICENSE:1-674 🟢]
- `license = {text = "GPL-3.0-or-later"}` (pyproject.toml:11 🟢) — **"or-later" لا تريح من copyleft**.
- المالك: dmMaze (هوية GitHub — utils/updater.py:17-18 🟢؛ الاسم القانوني غير مذكور 🔴).
- **لا إشعارات SPDX في ملفات المشروع أصلاً** (grep شامل 🟢) — فجوة توثيقية لدى BT نفسه.
- لا CLA/NOTICE/شروط إضافية في AGENTS.md أو doc/ 🟢.

## 2. الكود المُدمج من أطراف ثالثة (حاسم للاشتقاق)
| الملف | المصدر (مذكور بالكود) | ترخيص المصدر |
|---|---|---|
| modules/textdetector/yolov5/common.py:1 | Ultralytics YOLOv5 — رأس صريح "GPL-3.0 license" | GPL-3.0 🟢 |
| modules/ocr/mit48px.py:1 + mit48px_ctc.py:1 + trans_sakura.py:1 + inpaint/aot.py + lama.py | zyddnys/manga-image-translator (ودمج ComicTextDetector) | GPL-3.0 🟡 |
| inpaint/flux_inpaint_pipeline.py:1-13 | "Copyright 2025 Black Forest Labs and The HuggingFace Team" — رأس Apache-2.0 كامل | Apache-2.0 🟢 |
| inpaint/patch_match.py:3-8 | Jiayuan Mao (patch_match) | MIT 🟢 |
| inpaint/ffc.py:1-3 | pkumivision/FFC | 🔴 تحقق |
| ocr/utils/onnxocr.py:1 | jingsongliujing/OnnxOCR | 🔴 غالباً Apache-2.0 |
| ocr/ocr_lens_proto.py:1-2 | AuroraWright/owocr | 🔴 تحقق |
| ocr/utils/lens_betterproto.py + screen_ai_protos/* | بروتوهات Chromium (Lens/ScreenAI) | غالباً BSD-3 — **الرؤوس أُزيلت محلياً** 🟡/🔴 |
| ui/framelesswindow/__init__.py:1 | "modified from zhiyiYo/PyQt-Frameless-Window" | MIT 🟡 |
| doc/ui/text_filters.md:157 | فلتر Glitch مقتبس من Godot shader | MIT موثّق 🟢 |
| scripts/export to photoshop/BallonTranslator_PS_Bridge.jsx:14-20 | JSON2 (Douglas Crockford) مضمّن **بلا إشعار نسبة** | Public Domain 🟡 |

## 3. جدول التبعيات وتوافقها مع GPL-3.0
- **النواة** (requirements.txt): PyQt6/PyQt5 **GPL-3.0** (+بديل تجاري Riverbank 🟡 — يورّث GPL لأي عمل مرتبط وثيقاً عند التوزيع)؛ qtpy/numpy/networkx/shapely/pyclipper/numba BSD 🟡؛ einops/keyring/docx/docx2txt/piexif/natsort/ordered-set/pyobjc MIT 🟡؛ opencv/requests/opencc/cryptography Apache-2.0 🟡 (شرط §7 يُستوفى تلقائياً)؛ httpx/websockets BSD-3 🟡؛ tqdm MIT/MPL-2.0 🟡؛ **pillow-jxl-plugin LGPL 🔴**؛ **py7zr LGPL-3.0 🔴**؛ pywin32 BSD-3 🟡؛ spacy-pkuseg MIT 🟡؛ colorama BSD-3 🟡.
- **اختيارية عند الطلب**: torch/torchvision BSD-3 🟡؛ transformers/diffusers/openai/tiktoken Apache-2.0 🟡؛ onnxruntime MIT 🟡؛ ctranslate2 MIT 🟡؛ **ultralytics AGPL-3.0** ⚠️ (GPLv3 §13 يسمح الجمع لكنه يورّث التزامات الاستخدام الشبكي لذلك المكوّن — **خطر تجاري عالٍ**) 🟡؛ deepl MIT 🟡؛ betterproto MIT 🟡؛ protobuf BSD-3 🟡�� msl-loadlib/winsdk/pyspellchecker/translators 🔴.
- **الخلاصة**: لا تبعية أساسية غير متوافقة مع GPL-3.0. علامتا الخطر: **PyQt** و**ultralytics (AGPL)**.

## 4. الخطوط (الحالة حرجة — النتيجة مطمئنة)
- **Abel-Regular.ttf** (assets/font_refresh/) تحت **SIL OFL 1.1** (OFL.txt كامل: "Copyright (c) 2011, Matthew Desmond" + الاسم المحجوز "Abel") 🟢 — **التضمين والتوزيع والتعديل في منتج مشتق مسموح (تجاري أيضاً)** بشرطين: بقاء النسخ المعدّلة تحت OFL + عدم استخدام الاسم المحجوز "Abel". الواجب: إبقاء OFL.txt مع الخط.
- مجلد `fonts/`: **فارغ** (placeholder فقط) — المستودع لا يوزّع خطوط المستخدم 🟢.
- `data/font_demo_cache.bin` (568KB): بيانات مشتقة من **YuzuMarker.FontDetection** (font_detect.py:31,33) → ترخيصها 🔴 (خطر إن أُعيد توزيعها).

## 5. النماذج — **لا يوجد نموذج مضمّن في المستودع** (كلها تنزيل وقت التشغيل)
| النموذج | المصدر بالكود | الترخيص |
|---|---|---|
| comictextdetector/ysgyolo/ocr-ctc/ocr48px/aot/lama_mpe | HF dreMaz/mit_models (detector_ctd.py:44...) | 🔴 |
| ocr_ar_48px | HF zyddnys/manga-image-translator (mit48px.py:113) | 🔴 (المصدر GPL) |
| lama_large_512px | HF dreMaz/AnimeMangaInpainting (:356) | 🔴 (أساس LaMa Apache-2.0 🟡) |
| manga-ocr-base | HF kha-white/manga-ocr-base (ocr_manga.py:50) | **Apache-2.0** 🟡 |
| m2m100-1.2B-ctranslate2 | HF entai2965 (trans_m2m100.py:19) | MIT أصلاً (Meta)، التحويل 🔴 |
| PP-OCRv6 | HF PaddlePaddle (:270) | Apache-2.0 🟡 |
| PaddleOCR-VL-For-Manga / hayai-v2 / comic-text-and-bubble-detector | HF jzhang533/JustANormalTinkerer/ogkalu | 🔴 |
| **FLUX.2-klein-4B + unsloth GGUF** | inpaint_default.py:419-445 | 🔴 **أعلى خطورة تجارية** (سياسات BFL) |
| PatchMatch libs (.7z) | github dmMaze/PyPatchMatchInpaint (:51,60) | 🔴 (الأصل MIT 🟢) |
| Codex CLI binary | codex.py:99 | Apache-2.0 🟡 |
| Sugoi | لا رابط — يجلبها المستخدم (trans_sugoi.py:3-4) | خارج المستودع 🟢 |

**القاعدة الآمنة (وهي ما يفعله BT نفسه)**: لا تُضمَّن أي أوزان في أي منتج مشتق؛ التنزيل وقت التشغيل بمسؤولية المستخدم — وفي Zenith **لا نماذج أصلاً** (Cloud-Only).

## 6. سيناريوهات إعادة الاستخدام الثلاثة (التزامات GPL-3.0)
| السيناريو | الواجبات | المخاطر | الحكم |
|---|---|---|---|
| **(أ) نسخ كود حرفياً داخل Zenith (UNLICENSED مغلق)** | ترخيص العمل المشترك كله GPL-3.0 (§5) + إتاحة مصدر كامل (§6) + إبقاء الإشعارات + الإفصاح عن التعديلات | 🔴 **قتال مباشر مع وضع Zenith الحالي** — يستوجب فتح مصدر المنتج بالكامل | **غير عملي** |
| **(ب) تعديل GPL واستخدامه داخلياً بلا توزيع** | **لا واجبات** — GPL لا يُفعَّل إلا عند Conveying (§9) | 🟡 يرتفع فوراً عند وصول النسخ لأي طرف خارجي؛ استثناء ultralytics AGPL (شبكي) | مسموح داخلياً فقط |
| **(ج) استحضار كعملية منفصلة (process boundary)** | إذا وُزّع Zenith مع BT: مصدر BT وإشعاراته تحت GPL كاملة؛ كود Zenith يبقى مملوكاً **بشرط** تواصل "على مسافة ذراع" (exec/CLI/JSON/Sockets — لا ذاكرة مشتركة ولا ربط ثابت) | 🟡 اختبار "برنامج واحد أم اثنان" واقعي/قضائي؛ الأسماء التجارية بلا سياسة | **الخيار الواقعي الوحيد للاستفادة من كود GPL نفسه** — لكنه **مرفوض معماريته في Zenith** (المطلوب تطبيق Windows واحد Electron بلا PyQt ثانية) |

## 7. قائمة "يتطلب تحقق خارجي" (قبل أي توزيع تجاري لأي مشتق مادي من BT)
1. تراخيص مستودعات HF: dreMaz/mit_models، dreMaz/AnimeMangaInpainting، zyddnys/manga-image-translator، entai2965/m2m100، jzhang533/PaddleOCR-VL-For-Manga، JustANormalTinkerer/hayai-ocr-v2، ogkalu/comic-text-and-bubble-detector، gyrojeff/YuzuMarker.FontDetection، **BFL FLUX.2-klein (أولوية قصوى)**، dmMaze/PyPatchMatchInpaint.
2. تراخيص GitHub: pkumivision/FFC، jingsongliujing/OnnxOCR، AuroraWright/owocr، zhiyiYo/PyQt-Frameless-Window، بروتوهات Chromium.
3. PyPI: pillow-jxl-plugin (LGPL؟)، py7zr (LGPL-3؟)، pyspellchecker، msl-loadlib، winsdk.
4. الهوية القانونية لمالك حقوق BT (للإشعارات/المراسلات) + سياسة العلامة التجارية "BallonsTranslator".
5. شروط خدمة الواجهات السحابية (团子/Stariver/DeepL/Google/Papago/Baidu/Yandex) — عقود خدمات لا تراخيص.

## 8. الخلاصة التنفيذية
1. المستودع **GPL-3.0 نقية بلا استثناءات** — أي عمل مشتق مدمج يرث GPL بالكامل.
2. السيناريو (أ) مرفوض لموضع Zenith (منتج مغلق UNLICENSED)، والسيناريو (ج) مرفوض معمارياً (ممنوع تطبيق PyQt ثاني داخل المنتج بقرار صريح من المستخدم).
3. **⇒ الطريق الوحيد المعماري والقانوني المتاح: OPTION B — Clean-Room Behavioral Reimplementation** (مواصفات سلوكية مستقلة عن النصوص، بلا نسخ كود/تعليقات/أسماء/بنية تعبيرية/برومبتات حرفية)، مع استبدال كل وظيفة AI محلية بمزود سحابي. التفاصيل والقرار في `REUSE_DECISION_MATRIX.md`.
4. الخطوط: بلا مشكلة (Abel/OFL إن احتُيج يوماً — Zenith يستخدم خطوطه الخاصة Noto Arabic OFL). النماذج: لا مكان لها في Zenith أصلاً (Cloud-Only).
5. علامتا خطر حصريتان لو فُكر مستقبلاً في توزيع مادي: PyQt (لا ينطبق — Zenith إلكتروني) وultralytics AGPL (لا ينطبق — لا كشف سحابي في Zenith).
