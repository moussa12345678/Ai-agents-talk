# STAGE 06 · PHASE 12-13 — ACCEPTANCE BENCH OVER THE CHAIR (ROWS 21-23)

**أرشيف الفازتين 12-13 (FR-T6-021/022/008/025 · صفوفا المصفوفة 22 و23 + إكمال الصف 21).**
منهجية هذه الفازتين: رفع اختبارات القبول (2 · 3-8 · 9-13) فوق **كرسي الفصل** المتباين في الفازة 11 —
الكود الحي كاملاً (ZenithAgent + PipelineRuntime + correctLoop + قواعد SQLite الحقيقية)، مزود واحد فقط
mock موسومة عبر ProviderRegistry (القاعدتان 20/33)، **صفر vi.mock في كل الملفات** (فخ S6-003/F
مُطابَق يدوياً على الملفات الأربعة بعد أن الفخ المبرمج في agent-chapter-bench.test.ts يفحص ملفات
الفازة 11 حصراً).

**سجل الصدق (منهجية الموجات):** لا يُدَّعى استيفاء موجة 5×6 وكلاء الأسلوب؛ نُفّذت موجة بناء + موجة
تدقيق إصلاح من الوكيل المنفِّذ (W12-1..W13-6 أدناه موثقة كلها) — نمط الجلسة 33 حرفياً. الخرائط
الرسمية للصفوف 21/22/23 مع FR-T6-025 (سطر 84 من التجميد) والقيود V1-V8 خارج النطاق.

---

## المقاييس النهائية للفازتين (مقيسة، ليست مُدَّعاة)

- الحزمة الكاملة: **208 ملفات / 2870 ناجحاً / 3 skipped / 0 فشل**
  (خط الأساس بعد دمج الفازة 11 في main@32cb703: 205 ملفات/2857+3skip — الفارق: +3 ملفات
  اختبار، +13 اختباراً؛ لا تعديل على skipped الثلاثة السابقة).
- tsc مزدوج: **0 أخطاء** (بعد إصلاح W13-6 — أربعة TS6133) · lint: **0 أخطاء / 209 تحذيرات**
  (مطابق لخط أساس P10 حرفياً — صفر تحذيرات جديدة).
- build ✓ · فحص الأسرار الحرفي من ci.yml (`\bsk-…` الأنماط الأربعة الأخرى): **RC=1 = صفر مطابقات**
  · فحص no-local-AI: نظيف · فخ vi.mock: **صفر** في الملفات الأربعة.

**تنبيه بيئي موثق (يتكرر في بيئات لينكس بلا fontconfig):** كل تشغيل vitest بمتغير
`FONTCONFIG_FILE=/tmp/fonts.conf` (المستند في أرشيف الفازة 11) — بدونها صفحات التوليد
تسقط بصرياً إلى متماثلة-بايتياً ويُصنّفها dedup مكررة (فشل ظاهري بلا عيب كود).

---

## الصف 21 — قبول 2: فصل Mode B ذاتياً + حصانة الكرسي

`tests/integration/acceptance-mode-b-bench.test.ts` — اختباران فوق:

- **كرسي Mode B** (امتداد `chapter-bench.ts` المجمّد بمحاذاة كرسي الفصل المجمد دون تعديل صفوفه): `MODEB_BENCH_VERSION =
  'chapter-bench-modeb:v1'`، `MODEB_BENCH_SEED_BASE = 501` — 12 صفحة `modeb-01..12.png` بمود
  `'translation'`، بذور 501-512، **بلا عيوب**، بصمة تجميد `computeModeBManifestHash` (canonical JSON).
- **الاختبار 1 (التشغيل الكامل الذكي)**: ZenithAgent حقيقي → `executeCommand
  { intent:'run-pipeline', scope:'chapter', pipeline:'translation' }` فوق مزود mock موسوم مفعَّل عبر
  ProviderRegistry → jobs.status=completed + عقد أصول OCR/ترجمة JOIN (كل ترجمة تملك مصدرها
  الصفحي ومنطقتها) + 12 حدث qc-report + شبكة أحكام كلها pass + بند capabilities 'mock' فقط.
- **الاختبار 2 (حصانة الكرسي)**: إعادة تشغيل فصل «مُصدَّر» كامل → warn
  `resume-skipped-exported` skipped=12 موثوق + `spy.since()===0` (بصفر استدعاءات AI في الجولة
  الثانية) + ثبات عدد translations — القاعدة 20 موسومة.

## الصف 22 — قبول 3-8؛ سيناريوهات الإشراف الحية فوق الكرسي

`tests/integration/acceptance-supervision-bench.test.ts` — 6 اختبارات:

- **T3 (الإيقاف منتصف التشغيل)**: مزود بطيء (تأخير 40/25ms) → `agent.stop()` منتصف التشغيل →
  حالة cancelled بدقة صفحة + عدّاد idle + مشروع آخر لم يُمس (عزل بصمة الصفوف).
- **T4 (إعادة المعالجة التحريرية — تصميم موثق)**: التخطي (resume-skipped-exported) محصور
  بمسار الترجمة بحكم التصميم (`runtime.ts:211-214`: `req.pipeline === 'translation' ?
  pages.filter((p) => p.status !== 'exported') : pages`) — المسار التحريري يعيد معالجة القائم
  دائماً. لذا صُمم T4 كسلسلة تشغيلين editing متتاليين completed **بصفر تكلفة AI** في الثاني + شهادة
  سلبية (لا warn على الإطلاق — `warnEvent===null`): الصفحة النظيفة لا تُنتج إنذاراً.
- **T5 (حصانة القفل فوق Mode B)**: صفحة 3 «مُصدَّرة» أعيدت إلى pending بعدياً → أمر الوكيل
  الحي `lock-region` (zenithAgent.ts:732 — UPDATE regions SET locked=1 مع كشف changes>0)
  → مزود حارس «lock-trip» يرمي `LOCKED_REGION_TOUCHED` لو لمست المنطقة المقفلة أثناء إعادة
  الفصل → إعادة الفصل تكتمل completed مع warn skipped=11 (الصفحة المقفلة مستثناة من المُصدَّر)
  والاتساق: `arabic_text` قبل=بعد الحرفياً وعدّ صف OCR ثابت.
- **T6 (الإيقاف المؤقت)**: بسط (snapshot) مُجمَّد بين لقطتين ثم `resume` → 12/12 مكتملة.
- **T7 (الحالة الحية)**: دفق states بسط غير تنازلي + currentJobId حي في قلب
  التشغيل + خاتمة {12,12}.
- **T8 (لوحة الوكيل)**: chapterProgress {12,12} + أصفار أعطال + طابور فارغ + سجل
  agent_decisions ≥1 (intent='run-pipeline' accepted=1 في قاعدة المشروع) + registry 'mock' فقط.

## الصف 23 — قبول 9-13: بطارية الحلقة المحدودة فوق الكرسي

`tests/integration/acceptance-loop-bench.test.ts` — 5 اختبارات فوق `runtime.runWithCorrectLoop`
الحقيقية (المشروع `runQc:true` إلزامي — وإلا unprovablePages=12):

- **هيئة العيوب المزروعة (من كرسي الفصل المجمّد)**: tr-02=MINFONT_FLOOR · tr-03=TOFU ·
  bc-02=REGION_NO_TEXT · bg-02=MINFONT_FLOOR · bg-03=TOFU · cg-02=REGION_NO_TEXT
  — 6 صفحات معيبة بالضبط.
- **T9 (المساواة)**: مجموعات (صفحة·كود) المستخرجة من أحداث qc-report الحية == الهيئة المزروعة
  بالضبط (لا زائد ولا ناقص) + inspectedPages=12 + unprovablePages=0.
- **T10 (سلم التصعيد المجمّد)**: TOFU → عائلة needs-cloud بصفر مهام تصحيح (×2 صفحة)؛
  MINFONT_FLOOR/REGION_NO_TEXT → exhausted بعد سقف محاولات DEFAULT_CORRECT_CAP (=2) مهام
  تصحيح لكل (صفحة·فئة) — حصتان 2+4.
- **T11 (السقف الحرفي ودفاتر المحاولة)**: لكل منهك `attempts` =
  DEFAULT_CORRECT_CAP+1 = 3 في الطابور، ولكل needs-cloud attempts=1؛ دفتر
  `loop.queueEnqueued == 14` (4 منهكة×3 + 2 TOFU×1) — كل محاولة CORRECT مهمة JobRecord
  جديدة موثقة (L8) — مع البنود النهائية المفتوحة 6 فقط لأن الفهرس الجزئي الفريد يجعل الإدراجات
  على مفتاح مفتوح UPDATE خانة attempts (يُورَّث attempts) — العدّاد عند النداء.
- **T12 (fail-closed بشرياً — L5)**: بند OPEN واحد بالضبط لكل (صفحة·كود) — 6 بنود —
  بمفاتيح صحيحة حسب العائلة (needs-cloud بنود family='needs-cloud'، والبقية 'qc')، وبند
  REGION_NO_TEXT بمفتاح `region_id` غير فارغ (Region.Scoped)، وTOFU بمفتاح منطقة فارغة، و
  `decided_by`/`decided_at` null على الجميع (الحلقة لا تقبل ولا تغلق — قرار بشري).
- **T13 (لا-إنذار-كاذب)**: على الأصل النظيف (6 صفحات): findings=[] في qc-report حرفياً + صفر بنود
  طابور + حكم الشبكة `pass` (computePageVerdictGrid/verdictClass) — ولا يُنتج أي بند بحلقة أو إنذاراً على أصله المُصدَّر النظيف.

---

## إصلاحات التدقيق الموثقة

- **W12-1** تنظيف `spyModeBStack` في ملف A: Proxy واحد يعيد العد والتأخير معاً (rawCall
  bound) — حذف Proxy المزدوج وtrack/intercepted — الواجهة `spy: { start(); since(): number }`.
- **W12-2** تصحيح ملف A: `warnEvent` نسي تمرير `jobId` إلى
  `.all(jobId)` — إصلاح نداء الباتش → ملف A أخضر.
- **W13-1** T4: قراءة `runtime.ts:160-230` أثبتت حصر التخطي بمسار الترجمة بحكم التصميم
  (سطرا 211-214) — تحويل اختبار التخطي-على-الكرسي-التحريري إلى إعادة-معالجة + شهادة سلبية.
- **W13-2** T5: عمود `text` غير موجود في translations — التصحيح إلى `arabic_text`
  (مخطط الترجمة الفعلي).
- **W13-3** T8: ادعاء detectedRegions داخل مسار detect فقط (تُرقَّع في مسار detect) —
  حذف الادعاء من لوحة الوكيل.
- **W13-4** ملف C: جدول job_events بلا عمود page_id (schema.sql:166-172: id·job_id·ts·kind·data)
  — `qcFindings` تقرأ data فقط وتقترح المفتاح من `parsed.pageId` (الموثق في runtime.ts:1031).
- **W13-5** ملف C T12: `decided_at` لم يكن في قائمة الأعمدة المختارة — أضيف.
- **W13-6** typecheck: أربعة TS6133 (استيراد نوع غير مستخدم ×2، معامل غير مستخدم، متغير
  destructure غير مستخدم) — نظَّفت جميعها.

## حدود الأمانة المعلنة

- مزود mock موسومة (mock إجبارياً — القاعدة 20) فرض تصميم لا استبدال له؛ القيود V1-V8
  خارج النطاق حسب التجميد (سطر 90+) ولا يُدَّعى تنظيفها.
- الحزمة الكاملة في sandbox تحتاج `FONTCONFIG_FILE` (بيئي موثق، ليس عيب كود).
- التخطي (resume-skipped-exported) القديم محصور بترجمة الكرسي؛ على المسار التحريري التIEnumerator
  تصميم «إعادة معالجة» هو الموثق في runtime.ts:211-214 — اختيارات تصميم من S6-H من P03
  الغير المُعدَّلة في هذه الفازة.
