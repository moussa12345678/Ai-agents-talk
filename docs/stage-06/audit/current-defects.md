# STAGE 06 — CANONICAL DEFECT REGISTRY (PHASE 02 OPENING)

**ZENITH AI MANGA STUDIO — Autonomous Agent & Quality Loop Engine (Stage 6 of 8)**
Tree: `stage-6/autonomous-agent-quality-loop` @ `a18d0ec` (P01 فوق `main @ 2d3113f`). Seeded at Phase-01 freeze
(S6-A..W per `requirements-freeze.md` §5)؛ كل بذرة أُعيد التحقق منها حرفياً على رأس الافتتاح —
`git diff 2d3113f..a18d0ec -- src/ tests/` فارغ فمواقع التجميد كانت مطابقة بالبت (خلافاً لانجرافات
افتتاح المرحلة 5). الإسنادات أدناه على رأس هبوط الفازة 02 — تعديلات الفازة أزاحت runtime.ts و zenithAgent.ts بأسطر، والانجراف موثق بالسطور بسابقة `../stage-05/audit/current-defects.md`.

**قواعد الدورة الحياتية (ميراث سجل المرحلة 5):**
1. الصف يُفتتح OPEN بسند `file:line` واحد على الأقل — لا صف بلا موقع.
2. حين تأخذ الفازة NN الصف في نطاقها: الحالة → IN-SCOPE-NN (سابقة «registered Phase 20» لS5-023).
3. الإغلاق CLOSED-NN لا يكون بالادعاء: يتطلب (أ) آلية الإصلاح بموقعها، (ب) اختبار انحدار/شاهد
   باسمه وعدده، (ج) رقم تحكيم مركزي (NN-x) وتاريخ الهبوط — مرآة S5-023 CLOSED-21 (تحكيم 21-1).
4. أشكال موروثة: CLOSED-NN AS DOCUMENTED LIMITATION · REFUTED (الدفتر يصحح التجميد) · CORRECTED ·
   SUPERSEDED · RESIDUE→(مستند آخر) لبقايا تُسلَّم خارج نطاق المرحلة.
5. دليل mock يوسم mock — لا يُستشهد به نجاحاً حقيقياً قط (قاعدة 20 / صف المصفوفة 33).
6. مزامنة العلامات والعدادات مسؤولية اللوحة المستقلة عند الفازة 22 (سابقة جراحة مزامنة P22 في المرحلة 5).
7. الشدة CRITICAL/HIGH/MEDIUM/LOW/INFO بمقياس المرحلة 5 (لم تُسجَّل أي CRITICAL قط) — تغييرها = تصحيح سجل موثق.

**تسوية العدّ الافتتاحية (تحكيم 02-1):** التجميد §5 يعدّد **23 بذرة** (S6-A..S6-W — A..W بلا فواصل)
بينما أُعلن «27 بذرة» في `docs/stage-06/agents/phase-01-reports.md:47` و`docs/PROGRESS/STAGE_06_PROGRESS.md:32`. القرار
المركزي: **التعداد الحاكم هو الـ23 المرقمة** — السجلات الرقمية الخام للموجة (S6-001..008-B ·
S6-001..010-C · S6-001..008-D · S6-001..010-E) طُويت داخل البذور الحرفية عند التجميد (نصوصها الكاملة
«عند الوكيل الرئيسي» لم تدخل الشجرة)؛ الرقم 27 في التوطيد كان عدّاً مزدوجاً للطي — يُصحح التوثيق
في دفتر هذه الجلسة، ولا يُحرَّف أرشيف `phase-01-reports.md` (مبدأ الأرشيف الحرفي).

---

## Registry entries

**S6-A · HIGH · إشراف لا-عملي أثناء تشغيل الفصل (currentJobId لا يُملأ إلا بعد الاكتمال) — OPEN**
Evidence: zenithAgent.ts:53 (الحقل خاص) · :316/:332 (قصد run-pipeline يعيّن `this.currentJobId = job.id`
بعد `await this.pipelines.run(...)` أي بعد انتهاء المهمة) · :110-115 (stop() يتوقف على currentJobId —
ميت طوال التشغيل) · runtime.ts:77 (`lastJobId` موجود بالأنبوب لهذا الغرض — الوكيل لا يستعمله).
استحالة stop/pause/resume منتصف تشغيل الفصل. FR-T6-003.
Feeds: 04.

**S6-B · HIGH · بقايا S5-002 — قراءات AI-egress غير محتواة في مسار الترجمة/الوكيل (5 مواقع) — CLOSED-02**
Evidence (الافتتاح): runtime.ts:249 (detection `image:{path}`) · :300 (ocr) · :740 (vision-qc قراءة
readFile خاماً) · zenithAgent.ts:179 (كشف الوكيل) · openaiCompat.ts:218 (`img.data ? … : img.path!` ثم
`sharp(input)` — المهايئ الحقيقي الوحيد الذي كان يفتح مساراً تعسفياً ويرفعه base64 للمزود). السند الأب:
S5-002 HIGH (دفتر المرحلة 5) — احتواء التنظيف أُغلق P09+P21 وبقايا مسار الترجمة/الوكيل سُلّمت موثقة
(`security/privacy-and-budget.md` §4) ثم افتُتح بها واجب ADR-0025 D9-ب.
Closure (تحكيم 02-1 · 2026-11-15 · الفازة 02): **القارئ المحتوى الواحد**
`src/main/services/ai/containedImage.ts:51` (readImageRefContained — isPathInside+realpath+تطبيع النسبي
ضد الجذر بمرآة R-ANCHOR) موصول في المواقع الأربعة الحاملة للصور: runtime.ts:258 (detection) · :312
(ocr) · :758 (vision-qc) · zenithAgent.ts:187 (الوكيل)؛ والمنسّق وُحّد على القارئ نفسه
(cleaningInpaint.ts:270-271 — كان readContained الخاصة، الرسائل الثلاث حرفياً فلم ينكسر اختبار محكي
واحد)؛ واتحاد المهايئات انقلب bytes-only: openaiCompat.ts:220 (PATH_FORBIDDEN حتى مع رافق data +
IMAGE_BYTES_MISSING) · inpaintingAdapters.ts:124 (readBytesDefensive — فرع قراءة path أُغلق واستيراد
node:fs/promises حُذف) · mock.ts:73 (حتى الوهمي يرفض). الشهود (16 اختباراً جديداً + تثبيت منقولب):
`egress-translation-pipeline-static-guard.test.ts` (حارس grep معماري على src/main كاملة + presence-pin
ثنائي الاتجاه) · `egress-translation-pipeline-pipeline.test.ts` (4: خارج-الجذر-بنفس-sha بصفر شبكة
وصفر صفوف استخدام وشهود sha256 + symlink + نسبي + مفقود متمايز FILE_READ_FAILED) ·
`egress-translation-pipeline-agent.test.ts` (6: الأربعة أنفسها في مسار الوكيل عبر الحالة/طابور
المراجعة + الضابط الإيجابي: bytes تبلغ المزود الحقيقي الشكل data-URL + مجس النسبي-الصادق-داخل-الجذر
الذي يُسقط طفرات انزياح CWD — V02-3/م1) ·
`egress-translation-pipeline-path-forbidden.test.ts` (4: رفض المهايئات الثلاثة) ·
`cleaning-inpaint-offline.test.ts` adapters-bytes-only-law (التثبيت القديم «الاستثناء الموثق» انقلب
لل قانون bytes-only). البوابات: 177/2677+1skip مقيسة · tsc مزدوج 0/0 · lint 0E/213W بالضبط · build ✓. **حدّ القانون
(تحكيم V02-6/م4):** حدّ L14 هو حدّ AI — المواقع الخمسة + المنسّق عند نقطة الدفع للمهايئ؛ قراءات
محركات التنظيف الستّ الخاصة (R-ANCHOR: isPathInside+sha256==pages.hash — أصرم) تبقى قانون عائلتها.
**البقايا الموثقة (V02-2/م2،م3 — documented limitations للإغلاق):** (أ) نافذة check-then-read
الموروثة من سابقة المرحلة 5 (isPathInside عند T ثم readFile عند T+ε — استبدال symlink في النافذة
يتطلب عملية محلية متسابقة بنفس المستخدم؛ O_NOFOLLOW غير محمول على Windows فتُركت موثقة)؛
(ب) لا طبقة بصمة ثانية (sha256==pages.hash) في مسار AI — عائلة التنظيف تمتلكها في R-ANCHOR، وصيغة
اختبار القبول نفسها («بنفس sha ⇒ الاحتواء هو الحارس») تجعلها البقايا المقصودة للمرحلة الحالية —
الترقيع المقترح عند فازة التحصين 18/21: معامل بصمة اختياري للقارئ؛ (ج) الرمز المكسور خارج الجذر
يُصنَّف FILE_READ_FAILED (حل أقرب سلف معجمياً) — كلاهما رفض بصفر قراءة خارجية.
Feeds: 02 (مغلقة).

**S6-C · HIGH · استهداف فصل خاطئ — chapters[0] دائماً — OPEN**
Evidence: AgentDashboard.tsx:21 (`chapterId: chapters[0]?.id ?? null` — الفصل المعروض يُتجاهَل) ·
zenithAgent.ts:567 (احتياط `SELECT id FROM chapters ORDER BY sort_order LIMIT 1`) · runtime.ts:110-111
(الاحتياط نفسه بالأنبوب — إصابة مباشرة عند :111). مشروع متعدد الفصول = معالجة/كتابة الفصل الخطأ. FR-T6-003 («لا chapters[0] أبداً»).
Feeds: 04.

**S6-D · MEDIUM · حلقات الوكيل بلا توكن إلغاء — OPEN**
Evidence: zenithAgent.ts:182-223 (حلقة detect على صفحات النطاق بلا فحص إلغاء بين الصفحات) · :247-300
(حلقة typeset كذلك) · :595-611 (withRetry بلا AbortSignal) · :187 (نداء البوابة يحمل runId فقط — مقابل
مسار الأنابيب الذي يمرر ctx.signal: runtime.ts:258/:317). طلب الإيقاف أثناء فصل لا يبلغ الحلقة.
FR-T6-003.
Feeds: 04.

**S6-E · HIGH · فشل Mode B منتصف المسار بعد الدفع (cleanup) — OPEN**
Evidence: runtime.ts:416-459 (خطوة cleanup تعمل بعد خطوات الترجمة المدفوعة ثم ترمي) · :459
(`CLEANUP_WRITE_EXTINGUISHED:${pageId}` — إطفاء P14/S5-005 يرمي منتصف المهمة بدل رفض مبكر) ·
zenithAgent.ts:313/:329 (الوكيل يفرض `runCleanup:false` إلا editing — مسار الواجهة الأنبوبي بلا حارس
مكافئ). FR-T6-006: الرفض يجب أن يسبق أي كلفة AI. (كامن: المزود الوحيد mock.)
Feeds: 04.

**S6-F · MEDIUM · قرارات الوكيل تسجّل الرفض كقبول (agent_decisions) — OPEN**
Evidence: zenithAgent.ts:128-139 (`recordDecision(true)` عند :135 غير مشروط قبل السويتش — رفضات الحرس
المبكرة :173-175/:533-535 وسقوط default :555-556 كلها تسجل accepted=1) · schema.sql:174 (الجدول) ·
الجدول كتابي بلا قارئ واحد في الشجرة (grep: موضع INSERT وحده — W1-E). ينقض L8 (سجل حتمي)؛ يعاد بناؤه
بFR-T6-018 (append-only داخل معاملة القرار نفسها، هجرة v6).
Feeds: 15, 16.

**S6-G · MEDIUM · تلوث سياق عابر للفصول (خطوة context) — OPEN**
Evidence: runtime.ts:341 (`SELECT source_text FROM ocr_results ORDER BY created_at` بلا تصفية صفحة/فصل —
كل نصوص المشروع تساقط في الطلب) · :345 (INSERT story_context بchapter_id=NULL). السياق المرسل للمزود
يمزج الفصول ويُفسد الترجمة السياقية في المشاريع المتعددة (كامن بمزود mock). عيب صحة نطاق يُعالَج مع
عزل/استهداف الأنابيب ويُثبَّت بالكرسي.
Feeds: 03, 11.

**S6-H · HIGH · خطوات غير idempotent — الاستئناف يكرر الصفوف والكلفة — OPEN**
Evidence: runtime.ts:319-335 (INSERT ocr_results عند :320 لكل عنصر بلا مفتاح تفرد إقليمي — إعادة التشغيل تضاعف) ·
:397-410 (INSERT translations عند :398 كذلك) · :80 (حالة التشغيل Map ذاكرة صرفة — لا شيء يُستأنف). FR-T6-002
(اختبار SIGKILL حقيقي ثم استئناف ⇒ صفر ازدواج).
Feeds: 03.

**S6-I · MEDIUM · تقدم فصل غير صادق — {0,0} — OPEN**
Evidence: zenithAgent.ts:323 (`chapterProgress: { done: 0, total: pageIds?.length ?? 0 }` — نطاق الفصل ⇒
pageIds=null ⇒ {0,0}) · :628 (idleState {0,0}) · لا مستهلك وكيلي لأحداث JobRecord.progress
(orchestrator.ts:160-161 يرسلها). FR-T6-004.
Feeds: 04.

**S6-J · MEDIUM · مهام running للأبد بعد الانهيار — OPEN**
Evidence: runtime.ts:75 (خريطة المهام في الذاكرة تتبخر بالانهيار بينما صفوف jobs تبقى) · :171 (حذف
الخريطة عند الاكتمال فقط) · :178-186 (control على معرف غائب يعيد سجل findJobRecord المتقادم كما هو —
status:running) · لا مسح إقلاعي يميز running/paused ⇒ interrupted. FR-T6-002.
Feeds: 03.

**S6-K · HIGH · استجابة vision-qc مدفوعة تُهدر حرفياً — الحلقة غير قابلة للبناء قبل استهلاكها — OPEN**
Evidence: runtime.ts:754 (`await gateway.call('vision-qc', ...)` — الناتج لا يُسند إلى متغير إطلاقاً؛
`void page` عند :750) · :765 (AI_CAPABILITY_MISSING يُبتلع كاختياري). الاكتشاف المحوري W1-B: INSPECT
اليوم = نداء يُدفع ثمنه ثم يُرمى؛ والبناء الساذج فوقه يخلق «فاحصاً ينجح دائماً» — لذا L1-L8 وL4 (حظر
الفحص الفارغ: items:[] لا تُنتج passed أبداً). FR-T6-007/008. (كامن: مزود vision-qc = mock فقط.)
Feeds: 09, 10.

**S6-L · MEDIUM · لغة المصدر مثبتة «ja» في طلب الترجمة — OPEN**
Evidence: runtime.ts:374 (`sourceLang: 'ja'` حرفية) مقابل types.ts:36 (`ProjectMeta.sourceLang` موجود
ومتجاهَل في مسار runtime). عقد الطلب يكذب على المزود لأي مصدر غير ياباني. يُصلح مع كرسي الفصل/اختبارات
Mode B أو يوسم قيداً موثقاً.
Feeds: 11, 13.

**S6-M · HIGH · طابور مراجعة الوكيل RAM يتبخر — لا مثابرة — OPEN**
Evidence: types.ts:327 (`reviewQueue: {pageId, reason}[]` داخل AgentState — ذاكرة صرفة) · المنتجون
يرددونها في ستة مواقع (zenithAgent.ts:276/:286/:292/:434/:489/:606) · W1-C: 4 تمثيلات منفصلة (مراجعات cleanup مثابرة =
القالب القانوني؛ طابور الوكيل RAM؛ job_events سجل لا دورة حياة؛ عقد ترجمة بلا runtime) — طابور موحد
غير موجود. FR-T6-010 (جدول SQLite واحد، هجرة v5، AgentState.reviewQueue يصبح إسقاطاً) + FR-T6-011.
Feeds: 07.

**S6-N · HIGH · مستوى الاستقلالية مخزّن في 3 مواضع ومنفَّذ في صفر — OPEN**
Evidence: types.ts:38 (ProjectMeta.autonomy) · types.ts:330 (AgentState.autonomy) · SettingsPage.tsx:38-40
(settings — الواجهة تعرض full-auto/ai-assisted/manual) — والمستهلك التاريخي حُذف في P20
(runtime.ts:240-246: تعليق «كانت ترمي AwaitingUserError دائماً (autonomy='manual' مثبتة)... الإصلاح
الجراحي: الخطوة تكتمل»). الاكتشاف المحوري W1-D. FR-T6-015 (L0-L4 + مصفوفة «الممنوع مطلقاً») + L9
(لقطة لكل تشغيل).
Feeds: 05.

**S6-O · HIGH · عدادات الميزانية تُصفَّر لكل مهمة — لا تجميع فصل — OPEN**
Evidence: gateway.ts:31 (`callCounters = new Map` بمفتاح runId) · :45-53 (runId جديد ⇒ عدادات {0,0,0}
جديدة) · :59-67 (assertBudget يفحص عدادات ذلك الrunId وحده) · runtime.ts:221 (`runId = job:${ctx.jobId}`
— كل مهمة صفّارة جديدة؛ فصل عبر مهام ⇒ لا سقف مشترك). «فجوة الميزانية المركزية» W1-D. L10 (فشل فصل
fail-closed + تجميع كل runIds بما فيها تقديرات pending) + FR-T6-016 — مرآة S5-003 (HIGH) حرفياً.
Feeds: 06.

**S6-P · HIGH · حاقن-ترقيع عبر نص الصفحة إلى أوامر LLM — OPEN (فخ تصميمي يُقضى عليه قبل البناء)**
Evidence: المسار غير مبني بعد (FR-T6-017) لكن الناقل الحي موجود: نصوص OCR غير الموثوقة تعبر اليوم إلى
طلبات المزود بلا تعقيم (runtime.ts:341-343 — chapterTexts إلى capability context). أي بناء ساذج لأوامر
LLM فوق هذا النص يفتح حقن الأوامر (تجاوز ميزانية/فتح كل شيء). التحصين المجمد: اتحاد
`ParsedAgentCommand` مغلق + إعادة تحقق القيم بمحققات القنوات + خرج LLM = بيانات غير موثوقة (L12/L13).
Feeds: 14, 18.

**S6-Q · MEDIUM · بنود طابور معلقة بعد حذف مالكها — OPEN**
Evidence: projectService.ts:355-362 (deletePage يحذف صف pages وحده) · schema.sql:278-279/:303
(cleanup_artifacts/cleanup_reviews تتسلسل ON DELETE CASCADE — الحذف الصامت يبتلع بنود المراجعة بلا أثر
مرئي) · types.ts:327 (طابور RAM لا يعرف الحذف أصلاً). FR-T6-013: البند يُقرأ ORPHANED fail-visible
وقرار اليتيم يُرفض مصنَّفاً.
Feeds: 07, 08.

**S6-R · MEDIUM · ترقية قاعدة من قرار واحد + ping-pong تناقض — OPEN (فخ تصميم الذاكرة)**
Evidence: الركيزة الخام موجودة (cleanup_reviews⋈artifacts⋈jobs تحمل عائلة/محرك/مسار/نتيجة —
schema.sql:276-310؛ W1-E) لكن لا محرك إحصاء. الترقية من قرار واحد أو الترحيل مع كل تناقض ينقض
FR-T6-019 (ترقية N≥3 أو تثبيت صريح؛ تناقض واحد ⇒ تخفيض فوري + سحستيريسيس؛ تراجع-قبول = إشارة سلبية).
Feeds: 15, 16.

**S6-S · HIGH · قاعدة ذاكرة تُغيّر قراراً مقبولاً — OPEN (فخ — ينقض علوية القرار البشري)**
Evidence: صف خارطة الطريق 97 (قرار مقبول لا يُغيَّر تلقائياً — قانون L11) + L5 (لا قبول تلقائي — المحرك
لا يرقّي أبداً). محرك ذاكرة ساذج فوق الركيزة الخام (schema.sql:276-310) سيطبّق «التعلم» فوق قرارات
بشرية مقفلة. FR-T6-019/020.
Feeds: 15, 16.

**S6-T · HIGH · تسريب تفضيلات عابر للمشاريع — OPEN (فخ عزل)**
Evidence: L11 (الذاكرة داخل قاعدة المشروع حصراً + صفر egress) + FR-T6-020 (مشروعان متعازلان + تدقيق
payload + حذف المشروع يمحو). سابقة الخطر الموثقة داخل هذه الشجرة: S5-017 (دفتر المرحلة 5 — جدول
api_usage للمشروع ميت والاستخدام الحي في APP-DB) تثبت أن التمثيلات العابرة للمشاريع تنشأ فعلاً.
Feeds: 15, 16.

**S6-U · HIGH · اختبارات تقبل mock الوكيل نفسه — الفخ الأعظم — OPEN**
Evidence: tests/integration/agent.test.ts:47 (makeRunner كعب PipelineRunner يسجل سلاسل) · :82/:107/:162/:186/:219
(الوكيل يُبنى فوق الكعب) · :88/:246 (التوكيدات على `res.note` النصية) — الحلقة الحقيقية
(ZenithAgent+المنسق+المحركات الحقيقية) لا تُقاد من أي اختبار. FR-T6-022: اختبارات القبول تقود الوكلاء
الحقيقيين فوق كرسي الفصل؛ **ممنوع vi.mock لداخل الوكيل** (طبقة المزود فقط mock موسومة). ملاحظة نزاهة
الفازة 02: اختبارات egress-translation-pipeline-agent الجديدة تستخدم strictRunner يفشل صراحة لو لمس
مسار detect — لكنها تعمل فوق مهايئ openai-compat حقيقي-الشكل مع fetch مُبدَّل (موسومة: لا جولة
سحابية حقيقية ولا شبكة فعلية) ولا تدّعي تغطية الحلقة الحقيقية.
Feeds: 11, 12, 13.

**S6-V · MEDIUM · متوسط يبتلع فشل صفحة — لا شبكة أحكام لكل صفحة — OPEN**
Evidence: orchestrator.ts:160 (progress مجمع {done,total} على مستوى المهمة) · :192-202/:205-209 (حالة
مفردة للمهمة كلها — failed/completed) · runtime.ts:147-149 (الأحداث أفضل-جهد: `catch { /* حدث مفقود
لا يوقف مساراً */ }`). لا ركيزة حكم لكل صفحة أصلاً؛ وعند بناء تقرير الفصل (FR-T6-023) المتوسط وحده
يخفي الصفحة الفاشلة — القانون: حكم واحد بالضبط لكل صفحة (pass/refuse(سبب)/review) من حالة الصفحة +
كاناري «صفحة فاشلة بين ناجحات لا تخضرّ التقرير».
Feeds: 11.

**S6-W · MEDIUM · فرز صفحات غير حتمي — الكرسي يحتاج ترتيباً كلياً — OPEN**
Evidence: projectService.ts:238 (`ORDER BY sort_order` بلا كاسر تعادل — ترتيب SQLite للمتساوين غير
مضمون) · runtime.ts:341 (`ORDER BY created_at` — تصادم الملّي واقع موثق منذ P23/PL3-120) ·
zenithAgent.ts:586 (`LIMIT 1` بلا ORDER BY في firstRegion). FR-T6-021 (الكرسي بمبيّن أحكام متوقعة لكل
صفحة/منطقة + بصمات sha256) يتطلب حتمية الترتيب بالبت.
Feeds: 11.

**S6-X · MEDIUM · (registered Phase 02 · W2-A) احتواء خطوة export في الأنبوب — قراءة واشتقاق خرج بلا فحص — OPEN**
Evidence: runtime.ts:785-791 (خطوة export تقرأ `originalBuffer: readFileSync(page.originalPath)` عند :790 وتشتق cleanPath/outDir
من `dirname(page.originalPath)` عند :786/:826 بلا isPathInside) — القناة الموازية `exportRun` في ipc.ts محروسة
(isPathInside + ORIGINAL_PATH_UNSAFE) لكن خطوة الأنبوب نفسها ليست كذلك. خارج نطاق L14 الصارم (ليست
قراءة AI-bound — عملية محلية) لكنها نفس عائلة PL3-067؛ سُجلت عند اكتشاف موجة التحليل W2-A ولم تُصلح
التزاماً بنظام الفازات (نطاق 02 = FR-T6-005 حصراً). العلاج المقترح عند فازتها: نفس قارئ الاحتواء أو
حارس isPathInside صريح قبل القراءة والاشتقاق.
Feeds: 17.

---

## Counts (PHASE 02 — 2026-11-15)

**24 صفاً** (23 بذرة التجميد S6-A..S6-W + S6-X المسجلة بالفازة 02): **12 HIGH مفتوحة**
(A · C · E · H · K · M · N · O · P · S · T · U) · **11 MEDIUM مفتوحة** (D · F · G · I · J · L · Q · R · V · W · X)
· **1 HIGH مغلقة** (B — CLOSED-02 بتحكيم 02-1) · **0 LOW · 0 INFO · 0 CRITICAL** (استمرار سابقة
المرحلة 5: لم تُسجَّل أي CRITICAL قط).

تصحيحات/تسويات الدفتر مقابل التجميد: (1) العدّ المعلن «27 بذرة» صُحح إلى 23 (تحكيم 02-1 أعلاه)؛
(2) استشهاد S5-017 القديم `ipc.ts:148-152` تقادم على الشجرة الحالية — البديل: سطر دفتر المرحلة 5
نفسه؛ (3) S6-U وُسعت بشهادة نزاهة الفازة 02 (اختبارات egress-agent فوق مزود stubbed موسومة).
