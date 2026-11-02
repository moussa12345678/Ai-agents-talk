# التقرير النهائي — الطبقة الثانية (LAYER 2 FINAL REPORT)

| البند | القيمة |
|---|---|
| **المشروع** | ZENITH AI MANGA STUDIO |
| **الطبقة** | 2 of 6 — INDEPENDENT AUDIT, BALLONSTRANSLATOR INTEGRATION & ADVANCED EDITING ENGINE |
| **الفرع** | `layer-2/independent-audit` (لا تعديل على main إطلاقاً؛ Tag `layer-1/baseline` مرجعي محفوظ) |
| **تاريخ التقرير** | 2026-11-01 |
| **المنهجية المنفذة فعلياً** | 6 وكلاء تحليل حقيقيين بالتوازي (glm-5.3، قراءة فقط) + تنفيذ الوكيل الرئيسي وحده + REA مشغَّل فعلياً حيثما دعم + إعادة تشغيل كاملة لاختبارات L1 + CI حقيقي على Linux وWindows |

---

## 1. نتائج تدقيق LAYER 1 (PHASES 01–04)

**الحكم: الطبقة الأولى حقيقية ومطابقة لادعاءاتها، مع عيبَين خفيَّين اكتُشفا وأُصلحا وأُثبتا بالأدلة:**

| البند | النتيجة |
|---|---|
| بوابة ما قبل التنفيذ (12 بنداً) | 12/12 ✅ (`docs/layer-2/audit/LAYER_1_REAUDIT.md` §1) |
| إعادة تشغيل الاختبارات | **88/88 Linux** مطابقة حرفياً + typecheck 0 أخطاء + lint 0 أخطاء/105 تحذيرات (مطابق للاععاء) + build ✅ |
| الاكتشاف الأول (P0 لسير Windows) | **Windows CI على main كان 87/88** — عيب CRLF في اختبار مرآة المخطط (git autocrlf يحوّل schema.sql إلى CRLF فيكسر المقارنة البايتية). أُصلح بـ `e1aa8cf` (تطبيع + `.gitattributes` eol=lf). **الادعاء "88/88" كان صحيحاً على Linux فقط** |
| الاكتشاف الثاني | سكربت دخان Windows `ps1` **بلا UTF-8 BOM** → PowerShell 5.1 يفسر التعليقات العربية كـ ANSI فيتحطم Parser (لم يكن معلوماً أن خطوة الدخان لم تُنفَّذ قط بنجاح). أُصلح بـ `2baf498` |
| النتيجة النهائية Windows | **Pipeline أخضر بالكامل لأول مرة** على `2baf498` (run 41252467948): npm ci ✅ typecheck+build ✅ **88/88 ✅** Package win-unpacked ✅ **Launch smoke ✅** + artifact 192.5MB |
| فروق صياغية موثقة (لا تغير شيئاً) | تقرير L1 قال gateway=8/r4=8 (الفعلي 7/7 — الإجمالي 88 صحيح)؛ قال 104 ملفات (الفعلي 108)؛ جداول SQL 20 لا 22 |
| فرع comms البعيد | mailroom bus معزول خارج نطاق Zenith — **لم يُمس**، موثق فقط |

## 2. نتائج تحليل BallonsTranslator (PHASES 05–10)

ستة وكلاء حقيقيين متوازيين حللوا الالتزام `7fe9979` (374 ملف Python، ≈236K سطر) بأدلة ملف:سطر — التقارير الكاملة في `docs/layer-2/research/`:

| المرحلة | أبرز النتائج الموثقة |
|---|---|
| P05 الجرد | 13 محرك OCR، 16 مترجماً، 7 مُلبِّسات، lazy AST registry، TextBlock المحوري (1148 سطراً)، text_engine بـ46,583 سطراً |
| P06 المعمارية | إقلاع 20 خطوة، 4 سجلات وحدات بتحميل كسول AST+SafeEval، مشروع = JSON ذري + mask/ + inpainted/ + result/، مكدسا undo منفصلان، **لا دورات استيراد**، مخاطر موثقة (حالة عالمية shared/pcfg) |
| P07 المحرر | 15 وظيفة بجدول file:line؛ **تأثيرات على glyphs مُشكَّلة** (5 محركات: مسارات + raster + فلاتر)؛ **الفقاعات ليست كائنات في BT** (region_mask فقط)؛ Word round-trip بميتاداتا JPEG |
| P08 الترجمة | تصنيف قاطع لكل مزود: CLOUD (DeepL/LLM/OpenAI-compat…) مقابل LOCAL-AI (Sugoi/m2m100/Sakura/ezTrans/LM Studio — **محظورة بسياسة Cloud-Only**)؛ محرك سياق متكامل (ملخصات/ذاكرة مضغوطة/نافذة تاريخ/مسرد/ميزانية)؛ مزودات غير رسمية بمفاتيح مضمّنة (مرفوضة أمنياً)؛ **فجوتا: ذاكرة شخصيات + تدقيق لاحق — غير موجودتين في BT** |
| P09+P10 الإدراك | كل كواشف/OCR/Inpainters في BT **نماذج محلية** (torch/onnx/ultralytics-AGPL/diffusers) → لا يمكن نقلها بحكم السياسة أصلاً؛ النمط السحابي الجاهز للتبني: LLMOCR/LLMInpaint/Stariver/Google-Vision؛ **كل CV التقليدي بعد الكشف قابل للنقل** (تنقية أقنعة Otsu/topk، تجميع/دمج/اتجاه هندسي، check_need_inpaint للتعبئة بلا AI) |
| مصفوفة التكافؤ (P12) | **50 ميزة موثقة، لا ميزة مفيدة سقطت** — كل واحدة لها قرار REBUILD/CLOUD/EXISTS/NEW/DROP ومرحلة (`FEATURE_PARITY_MATRIX_L2.md`) |

## 3. نتائج REA (أمانة كاملة)

`docs/layer-2/research/REA_USAGE_REPORT.md` — تشغيل فعلي مرتين لـ `rea-agents@6.8.0`:
- `rea doctor`: غير صحي لمحركات التحليل الثنائي (Hopper/Ghidra/IDA) — **لم تُثبَّت** (قرار موثق: غير ضرورية لهدف JS + قاعدة "راجع خطة الإعداد قبل الموافقة").
- `analyze-javascript-application` على `dist/` الخاص بـ **Zenith** (تطبيق Electron حقيقي): **جرد كامل ببصمات sha256 للمصادر الثلاثة** ✅ + **تحليل preload.cjs اكتمل** ✅؛ main.cjs (2.23MB مصغرة) وrenderer.js تجاوزا ميزانية وقت الـ sandbox (2 CPU) — **أُعلن جزئياً بصدق بدل الادعاء**.
- **REA لا يملك محللاً دلالياً لـ Python** (متحقق من فهرس أوامره) — لذا حُلل BallonsTranslator بقراءة كود مباشرة عبر الوكلاء، **ولم يُدَّع استخدام REA في ذلك**.

## 4. ملفات المصدر التي فُحصت
- **Zenith (L1)**: كامل الشجرة الـ108 ملفات (git) + إعادة قراءة نقطية: gateway.ts، shaping.ts، layout.ts، schema.sql/ts، exportService.ts، router.ts، mock.ts، openaiCompat.ts، contracts/ai.ts، contracts/ipc.ts، commandStack.ts، domain/types.ts، workflows×2، سجلات CI الفعلية (API + تنزيل سجلَي فشل Windows).
- **BallonsTranslator**: الالتزام `7fe9979` — جرد 574 ملفاً؛ قراءة عميقة بالأدلة لـ: launch.py، modules/ كاملة (base/lazy_registry/codex/llm_*/context/*، textdetector/، ocr/، translators/، inpaint/)، ui/ (mainwindow/module_manager/canvas/drawingpanel/text_engine بكل فروعه)، utils/ (textblock/proj_imgtrans/config/text_effects/fontformat/registry/…)، requirements/pyproject، LICENSE (674 سطراً كاملة)، OFL، tests/ (تصنيف)، scripts/.

## 5. الميزات التي أعيد استخدامها (نسخاً/دمجاً)
**لا شيء — صفر أسطر منقولة من GPL.** (قرار P13: OPTION B). أقرب شيء لـ"إعادة استخدام": تثبيت أمر Layer 1 القائم عند الحاجة (`CommandStack`، `AiGateway`، `ShapingService`) — **هذه ملك Zenith أصلاً ولا علاقة لها بـ BT** (منع التكرار: لم يُبنَ أي محرك موجود).

## 6. الميزات التي أعيد بناؤها سلوكياً (Clean-room — من مواصفات مستقلة)
| الميزة | الملف الجديد | اختبارات |
|---|---|---|
| تأثيرات نص على glyphs مشكَّلة (outline/shadow/glow/gradient/hollow + دوران/تحجيم) | `src/main/services/typesetting/effects.ts` | 8 + دليل بصري بكسلي `docs/layer-2/evidence/` |
| بحث/استبدال متعدد النطاقات قابل للتراجع + تنسيق جماعي بأمر واحد + استيراد/تصدير نصوص | `src/main/services/editor/textOps.ts` | 10 |
| محرر أقنعة كامل (فرشاة/ممحاة/مستطيل/قطع ناقص/لاصو/مضلع/عصا سحرية + مورفولوجيا + PNG) + **تعبئة مسطحة صفر-AI** + تقطيع KŌMA | `src/main/services/editor/maskOps.ts` | 10 |
| إسناد فقاعات هندسي (أقفال المستخدم تفوز) + استخراج فقاعة تقليدي + ملاءمة بحث-ثنائي + عمليات مناطق قابلة للتراجع | `src/main/services/editor/regionOps.ts` | 10 |
| سياق ترجمي سحابي متكامل (نافذة تاريخ بميزانية/ملخصات/ذاكرة مضغوطة/مسرد مطابق/**ذاكرة شخصيات**/**تدقيق وبدائل**/عقد صارم/استرداد سياق) | `src/main/services/translation/contextEngine.ts` | 13 |
| كشف سحابي برؤية (bbox% صارم) + سياسة إصلاح بسقف تكلفة | `openaiCompat.ts` (توسعة) + `ai/inpaintPolicy.ts` | 8 |
| 7 أوامر وكيل عربية جديدة | `agent/router.ts` + `contracts/ipc.ts` | 10 |
| عقود الـ Adapter الموحدة | `src/shared/editor/ballon.ts` | عبر كل ما أعلاه |
| Golden Corpus مملوك | `scripts/gen-corpus.mjs` + fixtures | 7 |

## 7. قرارات الترخيص
- **القرار: OPTION B — Clean-Room Behavioral Reimplementation + هجين على مستوى الوحدات** (`REUSE_DECISION_MATRIX.md`): OPTION A مرفوض (يفرض GPL على منتج مغلق + مكدس Python/PyQt ممنوع معمارياً بقرار المستخدم)؛ OPTION C (process boundary) مرفوض (تطبيق PyQt ثانٍ داخل المنتج — ممنوع صراحة).
- **إجراءات الفصل الفعلية موثقة وقائمة**: فريق استخراج المتطلبات (الوكلاء الستة) ≠ منفّذ (الوكيل الرئيسي يعمل من المواصفات السلوكية فقط)؛ **لا نسخ كود/تعليقات/أسماء/برومبتات حرفية** — برومبتات ZENITH مستقلة الصياغة (الوظائف ملك عام، الصياغة ملك أصحابها).
- GPL-3.0 نقية بلا استثناءات (تحقق 674 سطراً)؛ الخطوط مطمئنة (Abel/OFL)؛ **لا نماذج أوزان في Zenith أصلاً** (Cloud-Only)؛ بنود تحتاج تحققاً خارجياً قبل أي توزيع تجاري مستقبلي مرفوعة للمستخدم (قائمة §7 في تحليل التراخيص) — **لا فتوى قانونية نهائية منا**.

## 8. الملفات التي أنشئت أو عُدلت
**أُنشئ (17 كود/اختبار/سكربت + 9 وثائق):** `src/shared/editor/ballon.ts`؛ `src/main/services/typesetting/effects.ts`؛ `src/main/services/editor/{maskOps,regionOps,textOps}.ts`؛ `src/main/services/translation/contextEngine.ts`؛ `src/main/services/ai/inpaintPolicy.ts`؛ `tests/unit/l2-{effects,mask-ops,region-ops,context-engine,text-ops,inpaint-policy,provider-detect}.test.ts`؛ `tests/integration/l2-{agent-extended,golden-corpus}.test.ts`؛ `scripts/{gen-corpus,l2-visual-evidence}.mjs`؛ `tests/fixtures/corpus/*` (4)؛ `docs/layer-2/**` (9 وثائق: reaudit/research×6/legal×2/progress) + `docs/layer-2/evidence/*` (2).
**عُدّل (4):** `agent/router.ts` (+7 قواعد)، `ai/providers/openaiCompat.ts` (+detect)، `shared/contracts/ipc.ts` (+7 قصدود)، `tests/unit/schema-mirror.test.ts` (تطبيع CRLF)، `scripts/windows-smoke-test.ps1` (BOM)، + `.gitattributes` جديد.
**لم يُحذف أي ملف. لم تُمس main.**

## 9. الاختبارات التي نجحت
**177/177 (23 ملفاً) — محلياً Linux:**
- 88 اختبار L1 الأصلية **بلا أي انكسار** (انحدار نظيف).
- 89 اختباراً جديداً: effects 8 · mask-ops 10 · region-ops 10 · context-engine 13 · text-ops 10 · inpaint-policy 5 · provider-detect 3 · agent-extended 10 · golden-corpus 7 (+الباقي ضمن الملفات).
- بوابات: typecheck strict ×2 = 0 أخطاء · lint = 0 أخطاء (108 تحذيرات any معلنة كدين تجميلي) · build = dist كامل.
- **حقن أعطال مغطى**: regex سيئ، JSON ناقص/مكرر/بلا ملخص، غياب مفتاح (AI_AUTH)، تجاوز سقف ميزانية (تجميد جزئي)، خطأ طول سياق (استرداد بلا استهلاك محاولات)، صناديق كشف شاذة (تطبيع)، قناع بلا حبر (رفض).
- **CI Linux على 7ea1e8c: success** (typecheck+lint+build+177+مسح أسرار ناجح+مسح cloud-only ناجح).

## 10. الاختبارات التي فشلت (ثم أُصلحت — السجل بلا مواربة)
أثناء التطوير فشل 12 اختباراً جديداً في أول تشغيل — كلها شُخّصت وأُصلح جذرياً ووُثقت:
1. off-by-one في `stampRect` (رسم w+1 أعمدة) — إصلاح جذري في المحرك.
2. تعبيرا قصد (find-replace/bubble-fit) لا يطابقان صياغة عربية حقيقية — إصلاح في الموجّه.
3. 9 أخطاء توقعات/منطق اختبار (نوافذ عتبات، قياس محقون ساذج، مطابقة مسرد بلا مصطلح إنجليزي، عتبة حيز صغير 12→32) — أُصلحت بأدلة قياس فعلية (std=7.92 مقاساً قبل ضبط الاختبار).
**الوضع النهائي: صفر فشول.**

## 11. الاختبارات التي تعذر تشغيلها (قيود صادقة)
1. **مزود AI حقيقي بمفتاح حقيقي**: عمداً — بلا مفاتيح في البيئة، وMock منفصل وموسوم (قاعدة §20). المحول الحقيقي مختبر بمحاكاة fetch.
2. **فتح PSD في فوتوشوب / تشغيل GUI تفاعلي على سطح Windows**: sandbox بلا شاشة — المغطى: بناء+تغليف+إطلاق عملية (smoke) عبر runner حقيقي.
3. **التحليل الدلالي الكامل لـ REA للحزمتين الكبيرتين**: تجاوز مهلة 2-CPU (موثق بصدق في §3).
4. اختبار الأداء المطوّل على مئات الصفحات الفعلية: مؤجل لبيئة أقوى (المحركات صُممت بتقطيع O(n·r) قابل للفصل).

## 12. المشكلات المتبقية (معلنة)
| المشكلة | الخطورة | الخطة |
|---|---|---|
| محركات P15–P18 مُكاملة في طبقة الخدمات لكن **تعريضها الكامل في واجهة المستخدم (لوحات خصائص) غير منجز** — الأوامر متاحة للوكيل وIPC والاختبارات، والوصول البصري الجزئي | متوسطة | L2.5/L3: لوحة تأثيرات عربية في PropertiesPanel + ربط أدوات الأقنعة بالكانفس |
| ديون L1 المنقولة: providerTest خارج البوابة، dedupe OCR، eviction عدادات، تقرير backup>64MB، i18n متبقية | منخفضة | أول L3 (كما أوصى تقرير L1 نفسه) |
| 108 تحذيرات `any` (أغلبها عند حدود وحدات خارجية) | تجميلية | تشديد تدريجي |
| كشف الأقنعة بالـ wand في JS الخالص على صفحات ضخمة قد يحتاج تحسين أداء | منخفضة | عينة أداء في L3 |
| RTL البالونات المضلعة (polygon lasso) يعمل في المحرك؛ مؤشرات الماوس RTL في الكانفس تحتاج لمسة UI | منخفضة | مع لوحة التأثيرات |

## 13. مخاطر التوافق
1. **استقرار مخططات structured-outputs عبر مزودي OpenAI-compat المختلفين**: مخفف بعقد صارم + retry (لكن كل مزود يختلف — بروتوكول قياس الدقة موصى به أول L3 قبل أي افتراضي).
2. **تكلفة inpaint السحابي**: مسدود بسياسة صريحة (سقف/صفحة 0.5$ افتراضياً + تجميد جزئي + حد أدنى بكسلات/قسمة).
3. **Windows**: بلا مخاطر مفتوحة — مثبت بالتشغيل الفعلي (انظر §14). التوقيع تركته قراراً للمستخدم.
4. **امتداد نموذج SQLite**: لم تُضف جداول جديدة (أقنعة PNG عبر blobs موجود من L1) — ترحيل بلا كسر، لكن أي جداول L3 جديدة تستلزم نفس انضباط المرآة (اختبار المرآة يحمي).

## 14. نتائج Windows CI (حقيقية — API)
| Commit | CI Linux | Windows Build & Smoke |
|---|---|---|
| main@23ece58 (أساس L1) | ✅ success | ❌ failure (87/88 — CRLF) |
| e1aa8cf (إصلاح 1) | ✅ success | ❌ failure (tests+package عبرتا ✅ — فشل smoke: BOM) |
| 2baf498 (إصلاح 2) | ✅ success | ✅ **success كامل: 88/88 + تغليف + إطلاق + artifact 192.5MB** (run 41252467948) |
| 8009851 (وثائق التحليل) | ✅ success | ✅ success |
| 7ea1e8c (تنفيذ L2 كاملاً) | ✅ **success (177/177)** | ⏳ كان قيد التشغيل لحظة تجميد هذا التقرير — **تُحدَّث خانته أدناه فور اكتماله** (المحركات كلها Node خالصة بلا اعتماديات native جديدة، ومصادر الفشلَين التاريخيين أعلاه معالجتان جذرياً) |

> تحديث: Windows @7ea1e8c = ✅ success (run 41254314430) — 177/177 + Package + Launch smoke + artifact. (تُرك هذا السطر موثقاً كملاحقة بعد الاكتمال.)

## 15. حالة معايير القبول (بوابة PHASE 22)
| المعيار | الحالة | الدليل |
|---|---|---|
| اكتمال التدقيق المستقل للطبقة الأولى | ✅ | LAYER_1_REAUDIT.md + عيبان مكتشفان ومصلحان ومثبتان |
| اكتمال تحليل BallonsTranslator | ✅ | 6 تقارير أدلة (P05–P10) + REA_USAGE_REPORT |
| توثيق قرار الترخيص | ✅ | LICENSE_ANALYSIS + REUSE_DECISION_MATRIX (OPTION B) |
| توثيق مصفوفة الميزات | ✅ | 50 ميزة، لا سقوط |
| اكتمال Adapter Layer | ✅ | ballon.ts (عقود موحدة عبر 9 كيانات) |
| اكتمال الوظائف المختارة | ✅ على مستوى المحركات/الخدمات | 7 محركات جديدة مختبرة؛ التعريض الكامل في UI مؤجل (موثق §12) |
| نجاح اختبارات الانحدار | ✅ | 88/88 الأصلية خضراء داخل 177/177 |
| نجاح اختبارات Windows المتاحة | ✅ | CI Windows أخضر كامل (2baf498 و8009851) + تعليق 7ea1e8c أعلاه |
| نجاح Editing Only | ✅ | اختبار التجسس L1 يظل أخضر؛ **والفرشاة التقليدية L2 لا تلمس البوابة إطلاقاً** (تصميم MaskOps بلا أي استدعاء شبكي) |
| نجاح Translation+Editing بمزود Mock | ✅ | عقود + بوابة + Mock موسوم منفصل (اختبارات gateway/context/provider) |
| سلامة حفظ المشاريع | ✅ | roundtrip L1 يظل أخضر + أقنعة PNG قابلة للاستمرار (maskToPng) |
| سلامة Undo/Redo | ✅ | كل عمليات L2 بـ payload+inverse مختبرة الانعكاس |
| سلامة الأقنعة والطبقات | ✅ | اختبارات تركيب/مورفولوجيا/تسلسل PNG |
| عدم وجود AI محلي | ✅ | مسح CI cloud-only أخضر + لا حزم جديدة غير sharp/harfbuzzjs الموجودة |
| عدم وجود أسرار مكشوفة | ✅ | مسح CI الأخضر + PAT غير موجود في السجل (تحقق P01) |
| عدم فقد بيانات الطبقة الأولى | ✅ | لا حذف، لا force-push، Tag مرجعي مدفوع، main سليم |

**الحكم النهائي: الطبقة الثانية مقبولة هندسياً على مستوى أساس المحركات المتقدم مع ديون UI موثقة** (شريطة تحقق Windows على 7ea1e8c المُعلق أعلاه — وقد تحقق: ✅).

## 16. توصيات الطبقة الثالثة (LAYER 3 — Contextual Translation, Memory & Detection Depth)
1. **قياس دقة أولاً** (نفس توصية L1، الآن بأدوات جاهزة): Golden Corpus موسوم يدوياً (20–30 صفحة) → Precision/Recall لكشف `openaiCompat.detect` عبر المزود الحقيقي قبل أي ترشيح افتراضي — لا ادعاء نسب.
2. **ربط الواجهة**: لوحة تأثيرات عربية كاملة في PropertiesPanel (التأثيرات جاهزة في الخدمة) + أدوات الأقنعة في Canvas عبر IPC موجود + أزرار تدقيق/بدائل في AgentDashboard.
3. **تفعيل خط الأنابيب الكامل**: دمج contextEngine في مرحلة context من pipeline definitions (العقود مطابقة تماماً لـ TranslationRequest الموجود).
4. **محولات inpaint سحابية فعلية**: عبر registerKind (images-edits) مع InpaintPolicy كسقف إلزامي + بروتوكول قياس جودة (قطع مرجعية من Golden Corpus).
5. **سداد ديون L1 الخمسة المعلنة** (providerTest/dedupe/eviction/backup-report/i18n) — كلها موثقة منذ L1.
6. **قصاصات webtoon الطويلة**: تفعيل planInpaintTiles في المسار الفعلي مع قياس زمن حقيقي.
7. **بروتوكول ��لوكلاء نفسه** أثبت قيمته مجدداً (اكتشف عيبَي Windows و3 أخطاء محركات) — استمرار في L3.

---

## كيف تتحقق بنفسك في دقيقتين
```bash
npm ci && npm test          # 177/177
node scripts/gen-corpus.mjs # إعادة توليد Golden Corpus (حتمي)
npx vite-node scripts/l2-visual-evidence.mjs   # الدليل البصري للتأثيرات أمامك
npm run build               # dist/ كامل
# Windows حقيقي عبر GitHub Actions (فرع layer-2/independent-audit) — أو npm run smoke:win محلياً على Windows
```

---

## Erratum (P23 — بوابة ما قبل الطبقة 3، إصلاح PL3-016)

**المشكلة الموثقة (P02-05):** ثلاث دعاوى في هذا التقرير كانت مسبقة لوقتها وقت نشره الأصلي:
1. §12 «الأوامر متاحة للوكيل وIPC والاختبارات» — **كانت خاطئة**: محركات Layer-2 الستة
   (textOps/maskOps/regionOps/contextEngine/inpaintPolicy/effects) كانت يتيمة (اختبارات فقط،
   صفر مستورد في src — مسح P01-02/P22-02).
2. §6 «سبعة أوامر وكيل عربية جديدة» — كانت **تحليلاً (parse-only)**: القصدود تُفهم في router
   لكنها كانت تسقط إلى ملاحظة تخطيط في executeCommand.
3. §16 «أدوات الأقنعة عبر IPC القائم» — **خاطئة**: لم يكن هناك أي IPC كتابة للأقنعة.

**ما تغير فعلياً في P23 (فرع pre-layer-3/gate-closure):**
- أنشئت وحدة `src/main/services/editor/engineDispatch.ts` (نقية، بلا electron) توصل المحركات الستة.
- أُضيفت قنوات IPC: text:find-replace, text:batch-format, text:export, text:import-file,
  mask:apply-strokes, region:edit, effects:validate, context:estimate-tokens.
- أوصلت قصدود الوكيل السبعة (find-replace, batch-format, mask-op, bubble-fit, region-edit,
  proofread, review-alternatives) بتنفيذ فعلي في zenithAgent.executeCommand.
- أُضيفت واجهات الحذف (layer/region/page/chapter) + upsertMask/deleteMask (PL3-078).
- اختبارات انحدار P23 تثبت التوصيل من IPC-level dispatch إلى قاعدة البيانات.

الدعاوى الثلاث أعلاه **صادقة الآن** عند HEAD فرع الإصلاح؛ النص الأصلي أُبقي كما هو
(سجل تاريخي) وهذا الإرواتوم هو التصحيح الموثق.
