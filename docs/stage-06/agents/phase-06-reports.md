# STAGE 06 · PHASE 06 — AGENT WAVE ARCHIVE (verbatim)

**الأرشيف الحرفي لموجات الفازة 06 (FR-T6-016 · ميزانية فصل fail-closed · S6-O).**
منهجية هذه الفازة بأمر المالك المؤرخ 2026-11-18 (جلسة 27): **20 موجة × 10 وكلاء حقيقيين لكل موجة**
(موجة تحليل عشارية افتتاحية + موجات تدقيق عشارية بلا رحمة — أي ملاحظة واحدة = رفض —
ثم إصلاح مركزي بين الموجات حتى صفر ملاحظات في الموجة الختامية). النص الأصلي لأمر المالك:
«المرجو تشغيل 20 موجة كل موجة 10 subgenst حقيقين فعليين … استخدم هاته المنهجية دائماً ضعه في
ذاكرتك والسجلات». هذا الأمر يعلو صياغة «5 موجات × 6 وكلاء» (تحكيم 03-3) من حيث العدد؛ شرط
«حتى صفر ملاحظات» الختامي باقٍ لا يُمس. سجل الصدق: الفازات 02-05 أُغلقت بالنظام السابق
(30 وكيلاً لكل فازة) — اعتمادها حقيقة تاريخية تحت نظامها.

كل تقرير أدناه هو خرج الوكيل كما عاد حرفياً (بلا تحرير) — الوكلاء مستقلون، وكل تقرير
يحمل اسم موجة/وكيل. الموجات: W1 (تحليل، 10 وكلاء) ثم W2..W20 (تدقيق).

---

## Wave 1 — التحليل الافتتاحي (W1-A..W1-J · 10 وكلاء · 2026-11-18)

أُطلق العشرة متوازيين بنطاقات منفصلة (قراءة-فقط). عاد العشرة كاملين.

### W1-B — استهلاك بوابة AI من الأنبوب

# تقرير W1-B — استهلاك بوابة AI من الأنبوب (الفازة 06 · قراءة-فقط)

## 1) مواقع gateway.call في runtime.ts — runId واحد للجميع
`const runId = \`job:${ctx.jobId}\`` يُعرَّف مرة واحدة: **runtime.ts:333**، ويمر لكل المواقع:
- **runtime.ts:376** — `gateway.call('detection', {image}, {runId, signal})`
- **runtime.ts:446-453** — `gateway.call('ocr', {image, regions}, {runId, signal})`
- **runtime.ts:498** — `gateway.call('context', {chapterTexts}, {runId, signal})`
- **runtime.ts:540-550** — `gateway.call('translation', {segments, glossary, context}, {runId, signal})`
- **runtime.ts:942-952** — `gateway.call('vision-qc', {image, pageId, regions}, {runId, signal})` — مسار translation فقط (940)، وAI_CAPABILITY_MISSING يُبتلع (954).

صيغة runId = **`job:${jobId}`** في المواقع الخمسة كلها (سعة/ميزانية الجولة = المهمة لا الفصل).

## 2) هل ctx يحمل chapterId؟
- **لا.** `StepContext` في orchestrator.ts:21-27 = `{jobId, pageId, stepId, signal, setProvider}` — لا chapterId.
- الفصل يُحمل في `JobRecord.chapterId` عبر `createJobRecord` (orchestrator.ts:364-379) من `req.chapterId` (runtime.ts:176).
- تعديلات الفازة 04 (FR-T6-003/S6-C): **runtime.ts:155-157** — `CHAPTER_TARGET_REQUIRED`: لا تخمين chapters[0]؛ فصل صريح أو pageIds صريح. الوكيل يحرس المرآة في zenithAgent.ts:1139-1141 (run-pipeline) — `ctx.chapterId` يأتي من الواجهة (فصل الصفحة المفتوحة) ويُمرر في zenithAgent.ts:1181 و1096 (retry-page: `pageIds:[pageId], chapterId: ctx.chapterId`).

## 3) مهمة واحدة لكل تشغيلة، صفحات داخلها
- **مهمة واحدة** لكل `pipelines.run` تحمل كل pageIds (runtime.ts:174-180) — لا مهمة لكل صفحة.
- الفصل الواحد = مهمة واحدة متسلسلة: المنسق يمر بالخطوات تسلسلياً (orchestrator.ts:151) وداخل كل خطوة صفحية `for (const pageId of liveTargets)` تسلسلي (orchestrator.ts:184) — **لا توازٍ**.
- الحد الفاصل صفحة/خطوة: `PAGE_SCOPED_STEPS` في definitions.ts:47-56 (orchestrator.ts:172 `targets = pageIds : [null]`).
- استثناء معلن: خطوة `context` تقرأ `ocr_results` **عابرة للفصول** (runtime.ts:496) وتكتب `chapter_id=NULL` بمعرف `ctx:${pageId}` (runtime.ts:504-507).

## 4) AI_TIMEOUT القابل للفوترة (FR-T5-011)
- البوابة تصنف المهلة `retryable:true` وتعيد حتى maxAttempts=3 مع backoff: gateway.ts:140 (`new AiError('AI_TIMEOUT','timeout',true)`), :150-157.
- **الأنبوب لا يميّز**: كل خطواته الخمس تمر عبر حلقة الإعادة العامة — أي timeout (ولو كان النداء قد نُفّذ لدى المزود = قابل للفوترة) يُعاد تلقائياً ×3.
- القانون FR-T5-011 (محاولة واحدة أبداً، الإعادة عمل المستخدم الصريح) مطبَّق **خارج الأنبوب** فقط: cleaningInpaint.ts:309-324 (`settled-timeout-unsettled` + `settledCostUsd=null`) وbackgroundRestoration.ts:1462,1592 / bubbleCleanup.ts:1290 / textRemoval.ts:1129 (`billableNoRetryOnTimeout:true` من contracts/cleaning.ts:66). **لا توثيق للفرق داخل runtime.ts/orchestrator.ts** (الإشارة الوحيدة للفوترة في تعليق runtime.ts:13-15 عن decideInpaintBudget المُطفأ).

## 5) مواقع اختراق محتملة لنطاق ميزانية الفصل
- **runtime.ts:333** — تغيير runId إلى `chapter:${...}` (يحتاج جلب chapterId للصفحة عند pageIds الصريح).
- **runtime.ts:174-180** — سجل المهمة يحمل chapterId هنا (منطلق الربط).
- **runtime.ts:214-218** — `runStep` closure يمرر `req` فقط؛ نقطة تمرير نطاق لكل خطوة.
- **orchestrator.ts:21-27** — إضافة `chapterId?` لStepContext (حقول اختيارية = لا كسر عقود).
- **gateway.ts:16-19** (GatewayOptions) + **gateway.ts:59-67** (assertBudget مقيّد بrunId) — عقد الإدخال الطبيعي، بلا تعديل توقيع call.

## 6) المنسق × الميزانية/الموافقة
- **لا فحص ميزانية عند فتح المهمة**: لا orchestrator.ts ولا runtime.ts:run يستشيران الميزانية؛ الفحص الوحيد داخل البوابة لكل نداء (gateway.ts:94, :120) بنطاق runId=job — الفصل بلا سقف عبر المهام المتعددة.
- **لا موافقة قبل المسارات السحابية** في الأنبوب؛ أقرب آلية: `pageGate` (orchestrator.ts:196-206، تأكيد بشري لكل صفحة، مستوى L2 فقط من الوكيل — runtime.ts:280, zenithAgent.ts:1176)، وهي بوابة صفحات لا بوابة كلفة.

## نقاط ربط التجميع الفصلي في الأنبوب
1. runtime.ts:333 — runId=`job:${ctx.jobId}` (محور السعة/الفوترة الحالي؛ مرشح الترقية الأولى ل`chapter:`)
2. runtime.ts:174-180 — إنشاء JobRecord بحقل chapterId حي
3. runtime.ts:155-167 — حل الفصل→صفحات (listPages + فلتر exported)
4. orchestrator.ts:21-27 — StepContext (حقن chapterId اختيارياً)
5. orchestrator.ts:172-184 — حلقة الصفحات التسلسلية (نقطة عدّ لكل فصل)
6. runtime.ts:496-507 — خطوة context: التجميع النصي الحالي عابر للفصول وchapter_id=NULL
7. runtime.ts:190-212 — onEvent/persistEvent (بث chapterProgress الوكيلي — zenithAgent.ts:1170-1175)
8. runtime.ts:222-237 — onPageFailed (فصل الفشل لكل صفحة)
9. gateway.ts:59-67 + 94/120 — assertBudget بحدود runId (سقف الفصل يجب أن يهبط هنا)

### W1-D — جانب الوكيل zenithAgent

**W1-D · تقرير الفازة 06 (قراءة-فقط)** — المسارات: `ZA=src/main/services/agent/zenithAgent.ts` · `RT=.../agent/router.ts` · `TY=src/shared/domain/types.ts` · `SQL=src/main/db/schema.sql` · `ST=src/main/db/schema.ts` · `DB=src/main/db/database.ts` · `GW=src/main/services/ai/gateway.ts` · `ED=src/main/services/editor/engineDispatch.ts`

1) **نداءات البوابة من الوكيل (3 فقط، كلها تحمل AbortSignal)**: `ZA:844-850` `gateway.call('detection', {image…}, {runId: \`agent:${projectId}\`, signal: token.signal})` داخل حلقة الكشف؛ `ZA:1472` `proofreadViaGateway(gateway, \`agent:${projectId}\`, pairs, token.signal)` → `ED:426-429` `gateway.call('context',…,{runId, signal})`؛ `ZA:1473` `alternativesViaGateway` → `ED:442-445` (context). صيغة runId مؤكدة `agent:${projectId}` (ZA:849,1472,1473). مسار الأنبوب يستخدم runId منفصلاً `job:${jobId}` (runtime.ts:333) — عدّاد مستقل عن عدّاد الوكيل.

2) **دورة الفصل**: الفصل المستهدف من `ctx.chapterId` (الفصل المعروض) — الرفض الأمين بدونه: ZA:785-787 (detect)، ZA:973-975 (typeset)، ZA:1139-1141 (run-pipeline)؛ `scopePages` ZA:1494-1508: صفحة→[pageId]، وإلا فصل صريح→listPages (لا تخمين أول فصل — ZA:1498-1503). **عبر المنسق** (`pipelines.run`): retry-page ZA:1093-1120 (editing, pageIds=[pageId])، run-pipeline ZA:1178-1192 (chapterId=ctx.chapterId, runCleanup:false ZA:1189) مع خطافات onJobId/onEvent/onPageGate ZA:1162-1177. **مباشرة بلا منسق**: حلقة detect ZA:818-907 (نداء بوابة لكل صفحة ZA:844)، typeset/fix-formatting ZA:998-1065 (محرك محلي ZA:1034 — صفر كلفة AI)، proofread/review-alternatives ZA:1471-1473، apply-font ZA:948-964، find-replace/batch-format/mask-op/bubble-fit/region-edit ZA:1227/1246/1269/1336/1449 (engines محلية). RT بلا أي نداء بوابة (قواعدية صرفة — RT:1، القصد L5 عبر البوابة لاحقاً).

3) **المستويات L0-L4**: `snapshotLevel` ZA:355-358 (getMeta→normalize، TY:19-24) — قراءة واحدة عند مدخل `executeCommand` ZA:658 (قانون L9)، وإعادة قراءة وحيدة في `approve()` ZA:411 (حارس هبوط L0 ZA:412-415). **بوابة المستوى**: ZA:662-707 قبل `recordDecision(accepted=true)` ZA:708 وقبل السويتش ZA:710 — L0: قرار مرفوض + نص اقتراح ZA:671-676؛ L1/L2-غير-حلقي: معلق pending ZA:679-706؛ `stop` معفى ZA:667؛ GATED_INTENTS ZA:69-87، PAGE_LOOP_INTENTS ZA:92. **الاقتراح/التأكيد صفر AI**: `proposalText` ZA:143-197 توليد نصي خالص؛ كل نداءات البوابة داخل فروع السويتش أي **بعد** البوابة حصراً؛ بوابة صفحة L2 `awaitPageApproval` ZA:366-375 تستدعى ZA:831-838 (detect) وZA:1008-1015 (typeset) قبل عمل الصفحة وقبل gateway.call ZA:844؛ مسار الأنبوب `gatePipelinePage` ZA:457-462 عبر خطاف onPageGate ZA:1176. مرآة العرض `state.autonomy` TY:367-371 لا يقرؤها سلوك (ZA:277-285).

4) **agent_decisions بعد v5** — الأعمدة بالضبط: `id TEXT PK, command TEXT NOT NULL, intent TEXT NOT NULL, scope TEXT NOT NULL, accepted INTEGER NOT NULL, level TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL` (SQL:174-182 ≡ ST:177-185؛ هجرة v5: DB:168-175 بشرط `when` عبر PRAGMA table_info). **عمود level موجود** (نعم — DB:170)؛ **لا عمود reason ولا project_id/runId** (القاعدة لكل مشروع). الكاتب الوحيد: ZA:615-618 (INSERT بأعمدة 7، أمر منقّح redact ZA:34/618). مقاعد رفض الميزانية المصنف اليوم: `accepted=0` + `intent/scope/command` فقط — لا مقعد تصنيف سبب/كود؛ موعد v6/FR-T6-018 موثق DB:158-159 وZA:595-604.

5) **AI_BUDGET_EXCEEDED اليوم**: البوابة ترميه غير قابل لإعادة المحاولة (`retryable=false`) من `assertBudget` GW:59-67 (قبل النداء GW:94 وقبل كل محاولة GW:120 — P20/PL3-086)؛ العدّاد Map حي بذاكرة العمل مفتاحه runId (GW:31,45-52) **لا يُصفّر أبداً** (لا delete) — سقف `agent:${projectId}` يمتد عمر الجلسة. في حلقة detect: `withRetry` ZA:1548-1551 يلتقطه (غير retryable) ⇒ `failedOps+1` + صف طابور `{pageId, reason:"فشل detect: AI_BUDGET_EXCEEDED…"}` ويعيد false — **الحلقة لا تتوقف** (الكسر للإلغاء فقط ZA:899-902): كل صفحة تالية تفشل بالسقف وتضاف للطابور/failedOps، والخاتمة "X من Y (Z فشلت)" ZA:922-929 — أي **يُعامل فشل صفحة متكرراً لا إيقاف فصل**؛ لا سجل في jobs/job_events (لا مهمة منسق في المسار المباشر) ولا صف agent_decisions خاص بالسقف (صف الأمر accepted=true سُجل ZA:708 قبل الحلقة). في proofread/alternatives: خارج withRetry — يُلتقط AI_CAPABILITY_MISSING فقط ZA:1476-1478، فالسقف **يتسرب استثناءً** خارج executeCommand بلا طابور/failedOps.

6) **النقاط الجراحية لفحص ميزانية الفصل قبل كل محاولة مدفوعة (جانب الوكيل)**: (أ) حلقة detect — قبل `this.withRetry('detect',…)` ZA:839 أو مباشرة قبل `gateway.call` ZA:844-850، داخل الالتقاط الصفحي ZA:818 (نفس موضع بوابة L2 ZA:831-838 كنمط)؛ (ب) proofread/review-alternatives — قبل ZA:1471-1473 (قبل proofreadViaGateway/alternativesViaGateway — لا withRetry يغطيها)؛ نقطة مركزية بديلة: مدخل `withRetry` ZA:1537-1541 (تغطي detect وحدها). مسار run-pipeline خارج يد الوكيل: ميزانيته في عدّاد `job:${jobId}` (runtime.ts:333) — فحص فصلٍ وكيلي هناك يحتاج تمريراً عبر hooks ZA:1162-1177.

### W1-E — المخطط والهجرات وقاعدة الاستخدام

# تقرير W1-E — قاعدة البيانات والهجرات (الفازة 06، قراءة-فقط)

## 1) سلسلة PROJECT_MIGRATIONS (src/main/db/database.ts:99-176) — نقف الآن على v5
- **v1** = الخط القاعدي: `db.exec(SCHEMA)` + ختم `user_version=1` للجديد فقط (database.ts:59,80)
- **v2** (PHASE 10): فارغة — تثبّت المُشغّل فقط (database.ts:100-103)
- **v3** (STAGE 5/P05 · FR-T5-005): 6 جداول تنظيف `mask_documents/mask_assets/mask_versions/cleanup_jobs/cleanup_artifacts/cleanup_reviews` + فهارس، كلها `CREATE IF NOT EXISTS` (database.ts:108-125)
- **v4** (STAGE 5/P14 · S5-005): جدول `working_images` + فهرس (database.ts:131-149)
- **v5** (STAGE 6/P05 · FR-T6-015): `ALTER TABLE agent_decisions ADD COLUMN level TEXT NOT NULL DEFAULT ''` بحارس `when` وجودي — أول ALTER في السلسلة (database.ts:168-175)
- **v6 محجوز توثيقياً** لذاكرة FR-T6-018: تعليق database.ts:158-159 («يبقى على هجرته الموثقة v6 — التسلسل متصالح») + requirements-freeze.md:65
- **تنبيه تعارض**: التجميد وعد الطابور FR-T6-010 بـ«هجرة v5» (requirements-freeze.md:57، acceptance-matrix.md:20 «migration v5 · Phase 07 · NOT STARTED») لكن P05 استهلكت v5 فعلياً — رقم الطابور الحقيقي أصبح التالي الحر.

## 2) جدول jobs (schema.ts:153-167 = مرآة schema.sql:150-164)
أعمدته: `id, chapter_id, page_ids, pipeline, mode, status, steps, current_step, current_page_id, progress, error, started_at, ended_at`. **نعم يحمل استهداف الفصل**: `chapter_id` (TEXT قابل لـNULL، بلا FK — خلافاً لـ`pages.chapter_id` المرجعي، schema.sql:15) — يُكتب عند الإنشاء (projectService.ts:647-649) ويُقرأ (752). الوصول من runId: `runId = 'job:' + jobId` (runtime.ts:333) → `jobs.id` → `jobs.chapter_id`. `job_events`: `id, job_id (FK CASCADE), ts, kind, data` (schema.ts:169-175).

## 3) api_usage (app-level — قاعدة التطبيق zenith.db)
- الأعمدة: `id, run_id, provider_id, capability, status, latency_ms, segments, in_tokens, out_tokens, images, cost_usd, created_at` (ipc.ts:233-237)
- يُكتب من كالباك البوابة `INSERT OR IGNORE` (ipc.ts:199-228)؛ **يبقى عبر إعادة التشغيل** («يثبّت في قاعدة التطبيق — يبقى بعد الإغلاق» ipc.ts:201)
- توجد توأمة **ميتة** على مستوى المشروع (schema.ts:196-209 / schema.sql:193-206) بلا أي كاتب/قارئ — vestigial
- القراءة الحالية مسطحة 500 صف بلا تجميع (ipc.ts:600). **التجميع الفصلي ممكن لكن عبر ATTACH** لأن api_usage في قاعدة التطبيق وjobs في قاعدة المشروع:
```sql
ATTACH DATABASE '<project_dirPath>/zenith.db' AS proj;
SELECT j.chapter_id,
       COUNT(*)                     AS calls,
       SUM(u.cost_usd)              AS cost_usd,
       SUM(COALESCE(u.in_tokens,0)+COALESCE(u.out_tokens,0)) AS tokens,
       SUM(u.images)                AS images
FROM api_usage u
JOIN proj.jobs j ON u.run_id = 'job:' || j.id
WHERE j.chapter_id = :chapterId
GROUP BY j.chapter_id;
```
(انتبه: `INNER JOIN` يُسقط `adhoc` والمهمات عابرة المشاريع؛ أضف `AND u.status='ok'` عند الحاجة للاكتمال التكلفي)

## 4) الربط المباشر؟
لا — لا عمود `project_id`/`chapter_id` في api_usage؛ الربط **عبر run_id فقط**، وسلسلة run_id لا تحمل projectId، فيجب معرفة المشروع مسبقاً لعمل ATTACH.

## 5) حقل chapterBudgetUsd
يسكن `app_settings` (key/value JSON، database.ts:30-33) — **هجرة صفرية**: نمط `{...DEFAULTS, ...stored}` (settingsService.ts:41) يكمّل القواعد القديمة تلقائياً، نفس ما فعلته P15 بـ`digitPolicy` (settingsService.ts:17-19) وP05 بـ`autonomy` (settingsService.ts:2-12) بلا هجرة. يكفي إضافته إلى `DEFAULTS` + عقد `AppSettings` المشترك.

## 6) الرقم الآمن لو احتاجت الفازة 06 هجرة
**v7** (v5 مستهلكة، v6 محجوزة لـFR-T6-018). التوثيق دون كسر الحجز: نمط تعليق database.ts:150-167 + إما `CREATE IF NOT EXISTS` أو ALTER بحارس `when` (نمط v5) + تحديث سطر العدّ، **مع تصحيح وعد التجميد**: acceptance-matrix.md:20 وrequirements-freeze.md:57 لا يزالان يقولان للطابور «migration v5» — يجب إعادة ترقيمه إلى الرقم التالي الحر بعد أي هجرة P06، وإلا يُكسر الحجز بصمت. والأرجح أن P06 تتجنب الهجرة كلياً إن اكتفت بـapp_settings.

### W1-G — جرد اختبارات الميزانية

التقرير — W1-G · موجة تحليل الفازة 06 (قراءة-فقط، فرع stage-6/autonomous-agent-quality-loop)

**1) جرد ملفات الميزانية/البوابة** (عدّ it( / it.each( حرفياً؛ المستبعد «budget تخطيطياً لا AI»: kashida 68 · kashida-justify 35 · width-at-y-budget 12):
- tests/unit/gateway.test.ts — 7 it — حراسة البوابة: إعادة/مهلة/سقف/سعة غائبة/وسم وهمي/401/رسائل عربية.
- tests/integration/cleaning-budget-privacy.test.ts — 11 it — الصفان 23+24: افتراض null، سقفا البوابة بسياق تنظيف، fail-closed S5-003، بوابة موافقة، هوية مزود، هروب مرساة، قنبلة فك، لا إنفاق مزدوج، قيم غير صالحة، ثابتة الأصل.
- pipeline.test.ts 3 · pipeline-crash-resume 3 · pipeline-mode-b-cleanup 4 · pipeline-page-isolation 6 · pipeline-autonomy-page-gate 6 · pipeline-concurrent-race 2 · egress-translation-pipeline-pipeline 5 · egress-translation-pipeline-agent 6 — كلها تحقن AiGateway بميزانية null وتثبت مسار الأنبوب/الوكيل عبرها.
- agent.test.ts 11+1 it.each · agent-autonomy-approvals 26 · agent-autonomy-levels 5+2 it.each(×L0-L4)=15 اختباراً فعلياً (مصفوفة القبول صف 11) — منها سقف 1 ⇒ نداء واحد عند كل مستوى (س373) · agent-live-supervision 11.
- cleaning-failure-injection 12 · cleaning-inpaint-store-path 10 · unit/cleaning-inpaint-orchestrator 20 (budget-invalid-*) · unit/cleaning-inpaint-adversarial 52 · unit/settings-service 11 (افتراضات budgetUsd/maxRequestsPerRun=null، س60-61) · cleaning-contracts 4 (AI_BUDGET_EXCEEDED في اتحاد الأكواد س150) · p23-pipeline 21 · p23-security 20 · effects-contract 36 · export-effects 9 · solver-wave2 9 · new16-regressions 14 — لمسات جانبية.

**2) اختبارات الميزانية في gateway.test.ts والتأثر بنطاق فصلي:**
- `gateway-budget-guard` (gateway.test.ts:96-115): maxRequestsPerRun=2 بنفس runId='r3' — النداء الثالث يُرفض AI_BUDGET_EXCEEDED قبل الشبكة (fetch=2 بالضبط).
- `أخطاء المستخدم عربية واضحة` (:169-173): AiError('AI_BUDGET_EXCEEDED') ⇒ ar يحوي «سقف» / en يحوي «Spending».
- الحالة الحالية: GatewayOptions={runId, signal?} (gateway.ts:16-19) وassertBudget يجمع per-runId فقط (counters map، gateway.ts:45-66). معامل فصلي **اختياري** متوافق نوعياً خلفياً (كل النداءات تمرر {runId:'r1'..'r6'} حرفياً)؛ المعرض سلوكياً: gateway-budget-guard + `gateway-budget-guard-cleaning-context` (cleaning-budget-privacy.test.ts:252-306) — يبقيان أخضرين إن كان scope الافتراضي=runId. لو أضيف الحقل إلى GatewayConfig (gateway.ts:21-26) بدل Options فحروف config الـ26+ في أنابيب/وكيل تظل صالحة (setConfig Partial).

**3) الدمى الجاهزة للحقن:** makeContext() وmakeProjectWithPages (tests/helpers/context.ts:21،:28 — tmpdir+appDb+ProjectService، autonomy افتراضي L3) · InMemoryUsageStore (gateway.ts:238) · MemoryVault (secureStore) · ProviderRegistry بمزود 'mock' مدمج production=false — enableMock (pipeline.test.ts:12-15) · sleep مزيف كوسيط خامس (gateway.test.ts:58-59) · stubFetch بعدّاد + الخناق ZERO-NETROAD المعاد تسليحه afterEach (cleaning-budget-privacy.test.ts:124-133،:146-150،:224) · InMemoryCleaningCallLedger (س51) عبر freshDeps معزولة (:179-186).

**4) الأنابيب عبر البوابة:** كلها runId حقيقي — يُبنى داخل المحرك `runId = \`job:${ctx.jobId}\`` (runtime.ts:333) ولا اختبار أنبوب يمرر runId يدوياً؛ وكلها مزيف بمزود 'mock' المدمج. الثلاثة الأهم: pipeline.test.ts (3 اختبارات — تشغيل Mode B كامل: usage≥8 صفوف كلها mock، س92-93) · pipeline-crash-resume.test.ts (3) · pipeline-mode-b-cleanup.test.ts (4 — رفض cleanup بصفر نداءات بوابة).

**5) البطارية:** المزعوم «193 ملفاً/2786+1skip» (commit d52a9ea + docs/stage-06/reports/phase-05-d8-landing.md:7). التحقق السكوني: 177 ملف *.test.ts + 16 ملف *.test.tsx = **193 ملفاً فعلياً** — مطابقة حرفية. عدّ it السكوني ≈2720 سطراً (<2786 لأن كل it.each يُعد واحداً) — لا تناقض.

**6) التسمية حرفياً حسب التجميد:** FR-T6-016 (requirements-freeze.md:63) والقبول حرفياً **«chapter-budget-fail-closed + تجميع عبر مهام N صفحات (السقف المشترك يتجمد والشبكة متوقفة عند الرفض)»**، ومصفوفة القبول صف 13: «chapter-budget tests — NOT STARTED (FR-T6-016 · Phase 06)». الاسم المطلوب: `chapter-budget-fail-closed`. تنبيه: cleaning-budget-privacy.test.ts يقبع في **tests/integration/** — وملف الفازة 06 ينتمي إلى integration/ أيضاً.

### W1-I — التفصيل الملزم للقوانين

**تقرير W1-I — موجة تحليل الفازة 06 (ميزانية الفصل fail-closed)** — قراءة-فقط. المصادر: `docs/stage-06/requirements-freeze.md` (سطرا 38 و63 + §منهجية/§1.4) · `acceptance-matrix.md` (صفوف 13/35) · `audit/current-defects.md` (S6-O + بقايا S6-AA) · `docs/stage-05/requirements-freeze.md` · `docs/PROGRESS/STAGE_06_PROGRESS.md` (جلستا 25/26) + تحقق git (رأس `111eb39`).

**1) بنود FR-T6-016/L10 الملزمة** (L10 = سطر 38، FR-T6-016 = سطر 63 — الصعوبة «عالية»):
- **(أ) تجميع عبر كل runIds:** نص L10 «التجميع يعبر كل runIds (job:\* + agent:\*)» · نص FR «تجميع عبر كل runIds للفصل» · الاختبار المطلوب حرفياً: «تجميع عبر مهام N صفحات» + صف 13 «سقف مشترك عبر مهام N صفحات». جذر العيب S6-O (HIGH · OPEN · Feeds: 06): gateway.ts:31 · :45-53 · :59-67 · runtime.ts:266.
- **(ب) تقديرات pending:** نص L10 «**بما فيها تقديرات pending**» (خط عريض بالأصل) · نص FR «+ تقديرات pending».
- **(ج) إعادة فحص قبل كل محاولة مدفوعة:** نص FR «إعادة فحص قبل كل محاولة مدفوعة».
- **(د) لا إعادة محاولة عمياء على timeout:** نص FR «لا إعادة محاولة عمياء على timeout قابل للفوترة (FR-T5-011)». **تنبيه إسناد:** FR-T5-011 بتجميد المرحلة 5 هو «Editor Integration»؛ قانون timeout/إعادة المحاولة/الكلفة يسكن فعلياً FR-T5-015 وFR-T5-012 — الإسناد ملتبس يستحق تصحيحاً موثقاً.
- **(هـ) سحابي حقيقي + سقف null ⇒ رفض قبل الشبكة:** نص L10 «مسار سحابي حقيقي + سقف فصل null ⇒ رفض قبل الشبكة (مرآة S5-003 حرفياً)» · الاختبار بصف 13: «null ⇒ رفض بصفر شبكة». S5-003 (دفتر 5): «default budgets OFF»؛ المزودات الحقيقية = translate/context/detect عبر openai-compat/openrouter بمفتاح المستخدم (حقيقة صلبة 1 — OCR/vision-qc وهميان).
- **(و) تجميد السقف المشترك:** نص سند FR: «(السقف المشترك يتجمد والشبكة متوقفة عند الرفض)».
- إغلاق S6-O يتبع قاعدة الدورة 3: آلية بموقعها + اختبار شاهد باسمه وعدده + رقم تحكيم مركزي NN-x وتاريخ هبوط.

**2) صف المصفوفة حرفياً:** صف 13: «| 13 | Chapter budget fail-closed + aggregated | سقف مشترك عبر مهام N صفحات؛ null ⇒ رفض بصفر شبكة | chapter-budget tests | NOT STARTED (FR-T6-016 · Phase 06) |».

**3) مظلة ميزانية الفازة 06 للبقايا «كلفة النداء المتنازع» (تحكيم 03-4):** نص بقايا S6-AA المؤرخة (أ): «نداء البوابة المتنازع قد يتكرر مدفوعاً للمهمتين المتسابقتين قبل أن تكسب إحداهما الإدراج (كلفة ازدواج نداء لا صفوف — فوق mock بلا فاتورة؛ مع مزود حقيقي تحرسه بوابة الميزانية المشتركة بالفازة 06)». المظلة تحصر/تمتص الكلفة، لا تُلزم إصلاحاً مستقلاً.

**4) القيود المنهجية من الدفتر/التجميد:**
- المنهجية الدائمة (تحكيم 03-3): «5 موجات × 6 وكلاء لكل فازة تنفيذية (موجة تحليل ستاسية + 4 موجات تدقيق ستاسية بلا رحمة — أي ملاحظة واحدة = رفض) ثم إصلاح مركزي بين الموجات حتى صفر ملاحظات في الموجة الختامية» — شرط «حتى صفر ملاحظات» لا يُمس ولا يُخفف.
- الأرضيات غير القابلة للمساومة (§1.4): «tsc مزدوج 0/0 · lint 0E/213W بالضبط · البطارية 173/2661+1skip · D8 عدّاءان على كل هبوط · invariant الأصول (30) والذهبية (bitwise) والانحدار (14) أرضية صلبة لا تُخترق».
- الأرقام الحالية بالضبط (هبوط الفازة 04 + إغلاق 05): البطارية **185/2715+1skip** (سلسلة 173/2661→177/2677→179/2687→180/2689→185/2715) · tsc مزدوج 0/0 · **lint 0E/209W** (تحرك بقانون موثق) · build ✓ · الأرضيات الموروثة خضراء. كل فازة تضيف ملفات/اختبارات «بالضبط» بتسلسل بتّي.
- ملاحظة: هبوط الفازة 05 رفع البطارية إلى 193/2786+1skip وlint إلى 0E/208W (commit d52a9ea).

**5) التزامات retro-verify النشطة عند فتح الفازة 06 (عدّاءو D8 المعلقون):**
- «الالتزام النشط: **retro-verify فوري عند أول هبوط بعد ~2026-12-02** … تُعاد محاولة العدّاءين عند هبوط الفازة 05 ويُوثق حكمها الفعلي» + إفادة المالك المؤرخة (ج24، 2026-11-15): العدّاءان بعد ~17 يوماً (~2026-12-02 — فوترة Actions).
- رؤوس معلقة: e7ef00d (ف02) · a81aaff/a5cea89 (ف03) · 65c56ba (ف04) · d52a9ea (ف05).
- آخر حالة (الفازة 05): العدّاءان CI `43973539599` + Windows `43973539557` أُنشئا فور الدفع وكلاهما فشل بمستوى المجدول بثوانٍ (`steps:[]`).
- اليوم 2026-11-18 (قبل النافذة): كل هبوط للفازة 06 يدين بمحاولة العدّاءين فوراً وتوثيق الحكم الفعلي بصدق، وبلا ادعاء D8 أخضر والصف 35 يبقى ACTIVE.
- **ملاحظة موازنة:** سجل جلسات الدفتر ينتهي عند الجلسة 26 (فازة 04) وخريطة الفازات بلا حالة للفازتين 04/05 رغم هبوطهما — على الفازة 06 موازنة الدفتر عند افتتاحها.

### W1-J — الأرضيات المتأثرة والصدق

اكتمل التدقيق. التقرير:

## W1-J — حماية الأرضيات قبل بوابة «ميزانية فصل fail-closed»

**الجرد**: لا توجد `pipeline-*`/`agent-*` في tests/unit — كلها في tests/integration. unit: `autonomy-migration.test.ts` (8 it) + `autonomy-static-guard.test.ts` (6 it). grep البوابة أرجع 22 ملفاً. `budgetUsd: null` = 87 موقعاً في 36 ملفاً.

**1) مسار "حقيقي" (production=true) يتأثر بالرفض عند سقف null** — لا شبكة فعلية قط (fetch مزوّر دائماً) لكنها تحل مزوداً production:
- `tests/unit/gateway.test.ts:25` (enableOpenAiCompat) — 4 اختبارات: retries:40، timeout:73، budget-guard:96، auth:151 — كلها `budgetUsd:null`
- `tests/integration/pipeline.test.ts:150-167` — مزود 'failing' production:true + fetch 503؛ يفحص `fetchCalls==2` و`retries==1` — رفضٌ قبل الشبكة يكسر الشاهدين معاً (أخطر حالة)
- `tests/unit/p23-security-regressions.test.ts:288-293` — PL3-183/M1: kind:'mock' لكن `production:true` مع تسعير — يرفض إن فُحص علم production فقط
- `tests/unit/cleaning-inpaint-adversarial.test.ts:557,570,1085` و`cleaning-inpaint-orchestrator.test.ts:112,347` — replicate-lama/stability-edit بـ production:true عبر البوابة (fetch مزوّر)
- `p23-wiring-regressions.test.ts:203` openrouter: `resolveForCapability` فقط بلا `gw.call` ⇒ **لا يتأثر**

**2) mock موسوم (production=false) — لا يتأثر**: كل `enableMock()` (providerRegistry.ts:51 المدمج دائماً موسوم false؛ mock.ts:21) — p23-pipeline (12)، agent-live-supervision (10)، pipeline-mode-b-cleanup (5)، pipeline-page-isolation (5)، pipeline.test.ts (باقي)، agent/agent-autonomy-* — والأنواع المزروعة 'partial-ocr' و'page-fail' موسومة `production:false` صراحة.

**3) الإشراف الحي (فازة 04)**: نعم mock — `agent-live-supervision.test.ts:100-103` enableMock؛ البطء Proxy حول `call`. **تصمد** شرط تمييز الرفض بمزود production فقط.

**4) Mode B**: الافتراضي فوق mock بـ `budgetUsd:null` — فحص «سقف null ⇒ ارفض قبل الشبكة» غير المشروط يكسره. **التمييز المطلوب**: الرفض فقط عند `resolved.info.production === true` — نقطة التعليق الجاهزة `gateway.ts:102-104`؛ السجل يفضّل production أصلاً (providerRegistry.ts:203).

**5) شهيد صفر نداءات**: `countingGateway` — Proxy يعدّ `call` ويعيد `{gateway, calls}` — مكرر حرفياً في `pipeline-mode-b-cleanup.test.ts:34-49` و`agent-live-supervision.test.ts:52-67`. **الأداة القابلة لإعادة الاستخدام**: رفعها إلى tests/helpers.

**6) قاعدة 20**: النص "دليل mock يوسم mock — لا يُستشهد به نجاحةً حقيقيةً قط" (current-defects.md:24). النمط القائم: ترويسة agent-live-supervision:12-13 «موسوم: plumbing فوق mock (قاعدة 20)». **شهود الفازة 06 يجب أن تدّعي من mock فقط إثبات السباكة** — قياس ميزانية حقيقية (تكلفة/سقف دولار فعلي) لا يُدّعى.

**سائق العيب**: S6-O (current-defects.md:247-251). **خلاصة الحماية**: شرط `production===true` وحده يحمي 100% من أرضيات الوكيل/الأنبوب الحية؛ ثلاث بقع "شكل حقيقي" (pipeline.test.ts:150، p23-security:288، cleaning-inpaint ×5) ستحتاج إما تحديث عتباتها أو اعتماد سقف فصل صريح في إعدادها.

### W1-A — ميكانيكا بوابة الميزانية

**تقرير W1-A — ميكانيكا الميزانية داخل AiGateway** (قراءة-فقط)

**1) العدّادات الحية** — `gateway.ts:31` حقل خاص `callCounters = Map<runId, {requests, costUsd, images}>`؛ يُنشأ كسولاً في `counters()` (:45-52)، **لا يُصفّر ولا يُحذف أبداً**، ويعيش عمر العملية لأن البوابة سينغلتون (`ipc.ts:198`). لا ينجو من إعادة التشغيل. ما يبقى في قاعدة التطبيق: كل سجل `UsageRecord` يُثبّت في `api_usage` (`ipc.ts:203-221`)، لكنه **تاريخ/واجهة فقط** — `usage.sum` في الإنتاج مُعطَّل عمداً: `sum: () => ({requests:0,...})` (`ipc.ts:230`).

**2) assertBudget** — `gateway.ts:59-67`: يقرأ `runUsage()` ويفحص شرطين: `u.requests >= maxRequestsPerRun` (:61) و`u.costUsd >= budgetUsd` (:64). مواقع الاستدعاء: قبل حل المزود `gateway.ts:94` وقبل كل محاولة داخل الحلقة `gateway.ts:120` (P20/PL3-086). لا يرى استخدام المهام الأخرى لنفس الفصل لأن العدّان مفتاحه `runId` فقط.

**3) فجوة pending** — النافذة تمتد حرفياً من `gateway.ts:120` عبر `await fn.call` (:127-130) حتى `recordUsage` (:132/:145/:149) الذي وحده يرفع العدّاد (:224-227). أي نداءان متوازيان بنفس runId يجتازان :94 و:120 قبل أن يصل أي منهما إلى :225 — النافذة = كامل زمن شبكة المزود (حتى `timeoutMs`، 60s افتراضياً). **لا شيء يمنع تجاوز السقف بالتزامن اليوم**؛ الحماية الوحيدة факتَ سلوك المتصلين: خط الأنابيب يستدعي `gateway.call` تتابعياً.

**4) recordUsage** — `gateway.ts:186-229`: التكلفة تُحسب إذا وُجد `serverCost = result.usage.cost` (:200-202)، وإلا **التقدير المحلي للنجاح فقط**: `status==='ok' && pricing && pricing[capability]!=null` (:203-208). مصفوفة status: `'ok' | 'error' | 'blocked'` (`contracts/ai.ts:223`)؛ blocked يُسجَّل حصراً لـ AI_CANCELLED (:144-146). المحاولات الفاشلة: `costUsd=null` لكن `c.requests++` يحتسبها (:225).

**5) علم production** — يُقرأ في `call()` عند `gateway.ts:102-104`. `resolveForCapability` (`providerRegistry.ts:200-212`) يقرأ DB+Vault فقط ويبني كائن المزود بلا شبكة؛ الشبكة تُفتح فقط داخل `fn.call` (`gateway.ts:127`) — فيمكن فحص العلم فوراً بعد :97 **قبل أي fetch** (الترتيب في resolve يقدّم الإنتاجي: `providerRegistry.ts:203`). الخطأ الأنسب: **إعادة استخدام `AI_BUDGET_EXCEEDED`** — سابقة قائمة في `cleaningInpaint.ts:253`: `AiError('AI_BUDGET_EXCEEDED', 'لا سقف ميزانية مضبوط — الرفض الاحترازي (S5-003)', false)`.

**6) التدخل الجراحي المقترح (واحد)** — إضافة `budgetScope?: string` اختياري إلى `GatewayOptions`، وفي `call()`: `const scope = opts.budgetScope ?? runId;` ثم استبدال مفتاح العدّاد في نقاط الفحص والتسجيل. عند غياب `budgetScope` ⇒ scope=runId ⇒ سلوك مطابق. ملاحظة: `usageLogs` في `ipc.ts:225` يجمع مسبقاً ببادئة `runId.split(':')[0]` — دليل أن مفهوم "نطاق أعلى من runId" حاضر بنيوياً.

### W1-C — سابقة S5-003 fail-closed

تقرير W1-C — سابقة S5-003 (استخراج حرفي للمرآة في الفازة 06)

**الملفات:** `A=src/main/services/ai/cleaningInpaint.ts` · `E=src/main/services/editor/engineDispatch.ts` · `T=tests/integration/cleaning-budget-privacy.test.ts` · `D=docs/stage-05/security/privacy-and-budget.md`

**1) رفض سقف null + مزود حقيقي (S5-003)** — A:250-253، داخل الخطوة (هـ):
`if (!isMock) { if (b.perPageUsd === null) { recordBlocked(); throw new AiError('AI_BUDGET_EXCEEDED', 'لا سقف ميزانية مضبوط — الرفض الاحترازي (S5-003)', false, providerId); } }`
الكود `AI_BUDGET_EXCEEDED` (retryable=false) + صف استخدام `blocked` عبر recordBlocked (A:223-240: costUsd:null, latencyMs:0). الموقع: قبل أي fetch قطعاً — ترتيب الخطوات: (أ) تحقق قيم A:184-189 ← (ب) حل المزود 197 ← (ج) مهايئ 207-219 ← (د) موافقة 243-246 ← **(هـ) سقف 250-264** ← (و) احتواء/قراءة 270-276 ← (ز) دفتر pending 281-295 ← (ط) النداء الشبكي الوحيد `adapter.inpaint` A:320. السقف المستهلك: A:255-263.

**2) دفتر pending→settled (FR-T5-015)** — `CleaningCallLedgerRow` A:41-54 (ledgerId, singleFlightKey, imageHash, providerId, model, estimatedCostUsd, **status: 'pending' | 'settled-ok' | 'settled-error' | 'settled-timeout-unsettled'** A:48, settledCostUsd, usage, errorCode, createdAt, settledAt) · واجهة `CleaningCallLedger` A:56-58 · صنف `InMemoryCleaningCallLedger` A:61-66. **الحجز قبل الإرسال:** `ledger.append({...estimatedCostUsd: b.estimatedCostUsd, status:'pending', settledCostUsd:null...})` A:282-295. **التسوية بعد العودة:** append ثانٍ بنفس ledgerId A:333-346، والمهلة: `settlement = failure.code === 'AI_TIMEOUT' ? 'settled-timeout-unsettled' : 'settled-error'` A:324. single-flight: خريطة `inFlight` A:93، القيد متزامن قبل أي await A:156-168.

**3) البطارية (11 اختباراً)** — البيئة: `stubFetch` T:124-133 · `armStrangler` T:146-150 (ZERO-NETWORK) في beforeAll T:204 + afterEach T:225 + الكنسة T:620 · `freshDeps` T:179-186 · `setupOpenAiImages` T:189-201 (production:true). الأسماء: (1) settings-defaults-null-cap T:236 (2) gateway-budget-guard-cleaning-context T:252 (3) **engine-fail-closed-no-cap T:311** (4) **engine-consent-gate-closed T:347** (5) engine-consent-open-with-cap T:374 (6) provider-identity-mock-honesty T:421 (7) egress-anchor-escape T:461 (8) decode-limit-bomb T:508 (9) **retry-no-double-spend T:534** (10) **budget-invalid-values-engine-refusal T:578** (11) originals-invariant-and-zero-network T:619. **المرايا المباشرة:** null-cap refuse=3 (يشهد `fake).not.toHaveBeenCalled()` T:341 وledger صفري T:340)، retry-no-double-spend=9، defaults-ON=4 + 1 + 10 + 11.

**4) decideInpaintBudget** — E:323-325 غلاف رفيع: `decideInpaint(tiles, spentUsd, cfg = DEFAULT_INPAINT_BUDGET)`؛ الافتراضي `inpaintPolicy.ts:19-25`: perPageUsd:0.5, perTileUsd:0.04. decideInpaint (inpaintPolicy.ts:35-61): تصفية useful ← cost=n×perTile ← تجميد جزئي أو رفض. المدقق النقي هو `cloudBudgetIssue` (`src/shared/cleaning/textRemoval.ts:382-398`): يرفع `TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@cloudBudget.<field>` على غير-منتهٍ/سالب؛ والحارس الدفاعي بالمحرك A:184-189.

**5) وسم قاعدة 20 فوق الوهمي** — T:64 حرفياً: `نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)` — يُطالب بحفظه حرفياً T:446؛ الوسم الإلزامي للبطارية T:34-37. المحرك لا ينزعه أبداً: A:384-386 (م).

**6) وصفة المرآة (5 خطوات):**
1. **رفض fail-closed قبل الشبكة:** تحقق قيم أولاً ثم بوابات بالترتيب (موافقة افتراغ-مغلق ← سقف null للمزود الحقيقي ⇒ `AI_BUDGET_EXCEEDED: لا سقف ميزانية مضبوط — الرفض الاحترازي` + صف blocked) — كله قبل أي fetch؛ الوهمي معفى.
2. **حجز pending:** append صف `status:'pending'` بالتكلفة المقدرة قبل الإرسال حصراً.
3. **تسوية بعد العودة:** append بنفس ledgerId — settled-ok/settled-error؛ المهلة ⇒ `settled-timeout-unsettled` بلا إعادة تلقائية.
4. **عدّاد مشترك/لا إنفاق مزدوج:** الإعادة مهمة جديدة تحمّل التقدير الملتزم كـ spentUsd.
5. **شهود صفر-شبكة:** stubFetch لكل اختبار + خناق ZERO-NETWORK، مع مطالبة `toHaveBeenCalledTimes(0|1)` + بصمة الأصل ثابتة.

### W1-H — المنسق والموافقة والمسار الحقيقي

**التقرير — W1-H (تحليل قراءة-فقط)**

**1) خريطة خدمات الأنبوب** — `src/main/services/pipeline/` ثلاثة ملفات فقط:
- `definitions.ts`: EDITING_PIPELINE :15-25، TRANSLATION_PIPELINE :28-40 (cleanup=capability inpainting :34)، pipelineFor :42-44، PAGE_SCOPED_STEPS :47-56
- `orchestrator.ts`: صنف Orchestrator :47 — تحكم pause/resume/cancel/skip :59-92، run() :117-345 (pageGate L2 :196-206، عزل الصفحة الفاشلة FR-T6-001 :219-246، حكم النهاية :313-330)، createJobRecord :364-379
- `runtime.ts`: PipelineRuntime.run :112-285 (رفض مسبق runCleanup :123-129، MODE_A_NO_AI :135-137، حل الصفحات/تخطي المصدّر :140-171، hooks :88-92)، executeStep :326-1029

**2) المسار السحابي الحقيقي**: مستخدم يضيف مزوداً (upsert :79-119 في providerRegistry.ts) → setKey يخزن في vault → enabled+production=1 → resolveForCapability :200-212 يرشّح `enabled && capabilities.includes` ثم **يرتّب production تنازلياً** :202-203 (لا يفضّل mock إطلاقاً؛ mock يُزرع production=0,enabled=0 :57-59 ولا يفوز إلا لو كان الوحيد المفعّل) → gateway.call يحل :97 ويسجل تحذير "USING MOCK" لو production=false :102-104. **devMockProvider لا يُفحص في أي مسار قرار**: مجرد افتراضي إعدادات — تفعيل mock يتم فقط عبر عمود enabled في provider_configs. ملاحظة: resolveForCapability لا يشترط apiKey≠null.

**3) بوابة الموافقة S5-003**: تعيش في `cleaningInpaint.ts` **خارج الأنبوب كلياً**، وبالترتيب: قيم ميزانية :184-189 → حل المزود :197 → مهايئ :207-219 → **(د) بوابة الموافقة cloudInpaintAllowed افتراضي false (FR-T5-016) :242-246** → **(هـ) سقف S5-003 الصفحي :248-264** → دفتر :282 → نداء واحد :320. **الوكيل لا يمر عبرها في run-pipeline**: الوكيل يمرر دائماً runCleanup:false (zenithAgent.ts:1189)، والأنبوب يرفض cleanup قبل أي كلفة (runtime.ts:123-129) — الترميم السحابي يسلك مسار cleaningInpaint المستقل فقط. الميزانية هناك **صفحية** لا فصلية.

**4) النقطة الجراحية لحلقة detect**: الصفحات من scopePages (zenithAgent.ts:1494-1508)؛ الحلقة :818-907 لكل صفحة: pause :824، abort :825-828، بوابة L2 :831-838، withRetry→gateway.call('detection') :839-895 (runId=`agent:${projectId}` :849). عند استنفاد الميزانية ترمي البوابة AI_BUDGET_EXCEEDED غير-قابل-للإعادة → withRetry تبتلعه كفشل صفحة → **الحلقة تكمل وكل صفحة تالية تفشل واحدة-واحدة** (تكدس reviewQueue :1549). النقطة الجراحية: بين :899 و:903 — يجب تمييز AI_BUDGET_EXCEEDED عن الفشل الصفحي ثم `break` كامل الحلقة؛ أو فحص مسبك `gateway.runUsage('agent:'+projectId)` أعلى كل تكرار. تنبيه تجميع: عدادات البوابة مفتاحها runId والوكيل يستخدم `agent:${projectId}` ثابتاً عبر كل الجولات — الميزانية تتراكم عبر أوامر الوكيل كلها للمشروع ولا تُصفّر.

**5) قفل الفصل/busy-guard**: حرس الوكيل **نافذة واحدة للوكيل كله** لا لكل فصل: this.busy :313 + beginRun :315-325. **لا يوجد قفل فصل في أي مكان**: Orchestrator.running=Set<jobId>، runtime.jobs=Map<jobId>، ومعالج IPC.pipelineRun بلا أي حارس (ipc.ts:617-619) → **مهمتان متزامنتان على فصلين مختلفين (أو نفس الفصل) ممكنتان عبر IPC مباشرة** — التحصين الذري في ocr/translation (runtime.ts:455-470) برهان أن التزامن واقع مفترض. لتجميع ميزانية فصلين متوازيين: عدادات البوابة مفصولة فلا سقف مشترك اليوم.

**6) Mode A مقابل Mode B**: الاتحاد `WorkMode='editing'|'translation'` (types.ts:4). **Mode A ('editing') صفر AI**: رفض مسار الترجمة MODE_A_NO_AI، رفض detect/proofread، حراس صفحة، وفحص vision-qc السحابي في مسار translation حصراً :938-957. **Mode B ('translation') هو مستهلك بوابة AI**: gateway.call في detection :376، ocr :446، context :498، translation :540، vision-qc :942 (+ الوكيل: detection :844، proofreadViaGateway/alternativesViaGateway :1472-1473). Mode B ليس "ترجمة+تنظيف" عملياً: خطوة cleanup معلنة بقدرة inpainting لكن كتابتها مطفأة منذ P14/S5-005.

### W1-F — أسطح الإعدادات وIPC

# تقرير W1-F — الفازة 06: عقد الإعدادات وقنوات settings

## 1) عقد AppSettings + نمط إضافة حقل
**التعريف**: `AppSettings` في `src/shared/contracts/ipc.ts:166-176`. القناتان: `settingsGet/ settingsSet` (`ipc.ts:80-81`).

**الخطوات الخمس** (مثال autonomy — فازة 05):
1. **العقد**: عضو في `AppSettings` — `ipc.ts:168`
2. **DEFAULTS**: `settingsService.ts:12` (دمج رجعي: `get()` `settingsService.ts:41` — هجرة صفرية)
3. **تصفية/تطبيع ipc**: autonomy تُطبَّع في الخدمة؛ النمط الصارم المقابل: digitPolicy `ipc.ts:326-328` (رمي AiError)
4. **العرض**: صف كامل في `SettingsPage.tsx:84-91` + literal المتجر `store.ts:173`
5. **i18n**: مفتاحا ar/en — `src/shared/i18n/index.ts:162` + `:480`

## 2) تصفية settings:set (ipc.ts:310-332)
- `budgetUsd` غير-منته ⇒ **null بصمت**: `ipc.ts:314-316`؛ `maxRequestsPerRun` بالمثل `:317-319`
- **الرفض الصوت للرقعة كاملة** (enum حصراً): `ipc.ts:326-328`
- **chapterBudgetUsd**: حقل رقمي بنمط budgetUsd ⇒ **بصمت إلى null** (نسخ شرط `:314`)، ثم إضافته إلى إعادة التمرير `:330`

## 3) SettingsPage.tsx اليوم
- `budgetUsd/maxRequestsPerRun`: `<input>` نص حر بلا تحقق (`SettingsPage.tsx:104,106`) بحالة محلية string (`:22-23`)، الحفظ بزر: فراغ ⇒ null وإلا `Number()` (`:110-111`) عبر `settingsSet` + توست
- لإضافة سقف فصل: `useState` string جديد + input بنمط `:104` + إدراجه في حمولة `settingsSet` (`:109-112`)

## 4) i18n
- **لغتان فقط** (ar/en) في ملف واحد: `src/shared/i18n/index.ts` (656 سطراً؛ تكافؤ آلي بمختبار parity). مثال: `settings.budget` — ar `:175`، en `:493`؛ و`settings.maxRequests` `:176`/`:494`

## 5) قراءة الإعدادات: مباشرة أم تمريراً؟
- **الأنبوب يقرأ مباشرة**: `PipelineRuntime` يُحقن بـ `settings` (`runtime.ts:61`) ويستهلك تزامنياً (`runtime.ts:667`)
- **الوكيل لا يقرأ budgetUsd إطلاقاً** — الميزانية **بالتمرير إلى البوابة**: `ipc.ts:239` عند الإقلاع، ونقطة إعادة التمرير عند التغيير: **`ipc.ts:330`**. `GatewayConfig` `gateway.ts:24,36` ⇒ chapterBudgetUsd يحتاج عضواً هناك + تمريراً في `:239/:330`

## 6) عرض الميزانية الحي
- **الثابت**: قناة `usageList` (`ipc.ts:598-613`) تعرض في جدول الإعدادات
- **الحي**: `eventUsage` (`ipc.ts:228` بث لكل سجل) — **بلا مشترك في الرندرر**. القنوات القائمة الصالحة: **`event:agent:state`** أو `event:job:progress`؛ لا قناة مخصصة للميزانية موجودة

**خلاصة الحكم**: chapterBudgetUsd رقمي nullable ⇒ تعقيم صامت بنمط `ipc.ts:314` + تمرير بوابة في `:239/:330` + عرض input بنمط `SettingsPage:104` + مفتاحا i18n بنمط `:175/:493` + عضو DEFAULTS وliteral المتجر.

---
*(نهاية أرشيف الموجة 1 — الموجات 2-20 تُلحق أدناه عند اكتمالها)*

---

## Wave 2 — التدقيق الأول بلا رحمة (W2-A..W2-J · 10 وكلاء · 2026-11-18)

أُطلق العشرة متوازيين فوق الكود الهابط (قبل أي التزام). النتيجة: **3 رفض (W2-E · W2-H · W2-C) + 7 قبول (أحدها مشروط: W2-J)** ⇒ فتح الإصلاح المركزي 1 أدناه ثم إعادة تدقيق بالموجة 3.

### W2-A — ميكانيكا التجميع في البوابة — **ACCEPT**

**الحكم: ACCEPT** — القانون منفَّذ سلوكياً بتمامه ومشهود اختبارياً؛ الملاحظات توثيقية لا تبلغ مستوى الرفض.
1. **تماثل بلا scope — صفر مواضع ممسوكة**: كل مواضع الحالة الجديدة محمية بـ`if (scope)` (gateway.ts:213، :235، :269-272، :285، :299، :304-315)؛ الوحيد غير المشروط حساب محلي صرف (:244-253) بلا حالة/سجل/شبكة. شاهد: no-scope-keeps-legacy.
2. **صيغة chapterEst مطابقة حرفياً**: :244-248 ≡ :364، :249 ≡ :365، :252 ≡ :375، نفس شرط التسعير ومصدره، و«لا تسعير ⇒ 0» موثق (:242-243).
3. **التسويات سليمة لا ازدواج ولا تسريب**: Math.max(0,…) + requests++ لكل نتيجة؛ كل حجز له تسوية واحدة بالضبط على كل مخرج؛ الفحص+الحجز متزامنان بلا await بينهما (:270-271).
4. **callCounters لم يُمس**: التغيير الوحيد في recordUsage إضافة `return rec.costUsd`؛ budgetScope لا يصل إلى counters() أبداً.
5. **chapterUsage قراءة نقية** بلا إنشاء دخول.
6. **العمر والتقاطع موثقان** (:45-49).
7. **تمايز REQUIRED/EXHAUSTED مقصود بنيوياً لكن توثيقه ناقص**: REQUIRED يسجل عبر recordChapterBlocked؛ EXHAUSTED صامت مرآةً لـassertBudget القائمة — لكن لا جملة صريحة توثق القرار، واستشهاد «مرآة S5-003» نصف دقيق.
8. **ادعاء توثيقي غير قابل للتحقق**: gateway.ts «موثق كقيد في سجل العيوب» — لا مدخل بعد (الوثائق تُكتب قبل الالتزام).
9. **ثغرة نظرية قائمة**: رمي usage.record في مسار الخطأ يقفز settleChapter ⇒ تسريب pending دائم؛ ipc.ts فيه webContents.send بلا حماية.
10. **ثانويات**: `budgetScope: ''` يُعامل كغياب صامت — المتصلون الفعليون يبنون `chapter:${id}` دائماً.

### W2-B — fail-closed null — **ACCEPT**

**الحكم: ACCEPT** — لا ثقب واحد يكسر «رفض قبل الشبكة».
1. **التوقيت محكم**: assertBudget → assertChapterBudget → resolveForCapability (بلا شبكة قطعاً: قراءة sqlite متزامنة + vault محلي + مصانع إنشاء كائنات فقط) → fail-closed قبل الحساب والحلقة وfn.call.
2. **شرط production===true حصرياً**: list() يجبر Boolean فundefined مستحيل من مسار DB؛ المدمج mock بproduction=0؛ نمط PL3-183/M1 يُفحص ويرفض لو حمل scope لكن لا أرضية حية تفعل ذلك.
3. **بلا scope لا فحص** — مؤكد بالشاهد.
4. **صف blocked**: انحراف وحيد عن المرآة الحرفية: `images: 0` مقابل `images: req.image ? 1 : 0` — خلاف توثيقي.
5. **العدادات بلا مساس** والرمي خارج try الحلقة فلا ابتلاع داخلي.
6. **setConfig**: مستدعيان إنتاجيان فقط، كلاهما يمرر القيمة من settingsService (فشل مغلق رجعي).
7. **الغياب الاختياري موثق في العقد نفسه** (:33-37).

### W2-C — حجز المهلة المحتملة الفوترة — **REJECT**

**الحكم: REJECT** — السلوك سليم، لكن عقد التوثيق للقيد المحافظ مكسور.
1. **الحصرية سليمة**: فرع عدم الإعادة داخل `if (scope)` حصراً؛ بلا نطاق AI_TIMEOUT retryable كما كان.
2. **لكن لا شاهد يثبّت إعادة المهلة القديمة بلا نطاق**: gateway.test.ts لا يحصي fetch — «كانت 3» تعليق لا تأكيد.
3. **الحجز المحافظ سليم**: est يلتزم في costUsd نهائياً بلا تحرير — مرآة settled-timeout-unsettled.
4. **كسر فادح — مؤشر توثيق كاذب**: «موثق كقيد في سجل العيوب» لا وجود له بعد في current-defects.md.
5. **كسر — الفرق غير موثق**: المرآة تخزن صف دفتر صريح الحالة؛ البوابة تحجز في عدّاد ذاكرة — التعليقات تكتفي بلفظ «مرآة».
6. **كسر — تمايز صف الاستخدام غير موثق**: status='error' وcostUsd=null بينما السقف يحجز 0.06 — لا سطر يوثق.
7. **الشاهد أعمى عن الصف**: InMemoryUsageStore بلا مرجع — التمايز بلا شاهد.
8. **الترتيب سليم**: settle يسبق throw في المسارات الأربعة.
9. **تغطية المهلة الحقيقية سليمة** (قاتل timeoutMs وليس رفضاً فورياً).
10. **عدّاد runId سليم**.
**المطلوب**: (أ) قيد مهلة فعلي في current-defects.md (ب) تعليق فرق العدّاد/الدفتر (ج) توثيق/شاهد تمايز الصف null/السقف محتجز (د) شاهد إعادة قديمة بلا scope.

### W2-D — سلكنة الأنبوب — **ACCEPT**

**الحكم: ACCEPT** — الاشتقاق حرفي كما وُصف، بلا تخمين، والنطاق يصل للنداءات الخمسة كلها.
1. **الاشتقاق حرفي**: فصل صريح ⇒ نطاق؛ pageIds ⇒ استعلام لكل صفحة + Set مفرد فقط؛ فصول مختلفة/يتيمة ⇒ undefined؛ لا أثر لتخمين chapters[0] (مُزال برفض CHAPTER_TARGET_REQUIRED).
2. **الاستئناف يرث العدّاد**: pause/resume يكمل نفس closure؛ إعادة التشغيل تمر بrun() فتشتق المفتاح نفسه حتمياً.
3. **editing بلا بوابة**: خطواته كلها محلية؛ تمرير budgetScope عديم الأثر.
4. **context العابرة للفصول صادقة**: الكلفة تنسب للفصل المشغّل؛ الخلط في دخل البيانات موثق كعيب S6-G متبقٍ ولا يمس عدالة المحاسبة.
5. **vision-qc**: الرفض يمر — التعليق يطابق السلوك بايت-بايت.
6. **التمرير كامل 5/5** ولا سادس.
7. **الأداء سليم**: استعلام الصفحات فقط في مسار pageIds-بلا-فصل؛ الإغلاق في finally قبل createJobRecord.
**قصوران توثيقيان**: أولوية الفصل الصريح عند إرساله مع pageIds من فصل آخر موثقة بالتعليق؛ حالة اليتيمة+الفصل الواحد غير قابلة للوصول عملياً.

### W2-E — حكم المنسق — **REJECT**

**الحكم: REJECT** — عيب واحد حاسم في عقد البادئة؛ المسار والأحداث والتقدم والعزل كلها سليمة.
1. **عقد البادئة مكسور (سبب الرفض)**: مميّز التشغيلة نصي مجرد `emsg.startsWith(...)` بلا فحص `e instanceof AiError && e.code === 'AI_BUDGET_EXCEEDED'`.
2. **نص جسم خطأ HTTP للمزود يصبح رسالة AiError حرفياً** (openaiCompat redact(body.slice(0,300))) — مزود يعيد جسماً يبدأ بالبادئة يُصنَّف رفضَ ميزانية ⇒ قتل المهمة بدل عزل الصفحة (FR-T6-001). المطلوب: قيد الصنف+الكود مع البادئة.
3-10. المسار/الصفحات الباقية/التقدم/العزل/الأحداث/تجميد السقف كلها سليمة بأدلة (شاهد failedMarked===0 مميِّز لا فارغ؛ return المبكر يجعل completed-with-failures غير قابل للبلوغ في مسار الميزانية).
11. لا اختبار إطلاقاً لمزود يعيد جسم خطأ بالبادئة.

### W2-F — جانب الوكيل — **ACCEPT**

**الحكم: ACCEPT** — القانون منفَّذ بشهود حية (نفّذ 11/11 ميزانية + 19/19 حارس/استقلائية أثناء التدقيق).
1. **الهيكل صادق**؛ رجوع النطاق الفارغ يمر عبر finally فيحرر الجري.
2. **عدّ processed صادق**؛ صفحات Mode A المتخطاة صامتاً تُحسب معالجة — قيد قائم متسق.
3. **تمييز withRetry صارم** (صنف+كود+بادئة).
4. **السقف العادي بقي فشل-صفحة** — مختبَر في الاتجاهين.
5. **التوقف فوري** والشاهد يثبت.
6. **reviewQueue لا ينمو** — لكن الشاهد لا يثبت length===0 (ثغرة شاهد ثانوية).
7. **L2 بلا تداخل**.
8. **proofread/alternatives**: السقوط اليتيم موثق في عقود الدوال.
9. **الملاحظة تصل للمستخدم** (عقد W12-E + toast).
10. **engineDispatch**: المعامل الخامس اختياري؛ لا مستدعٍ رباعي يُكسر.
11. **التجميع الفصلي agent:*+job:* حقيقي** بشاهد وحدوي + حارس ساكن محدَّث.

### W2-G — سلسلة الإعدادات — **ACCEPT**

**الحكم: ACCEPT** — القانون منفَّذ كاملاً ومُثبت؛ النقاط عيوب موروثة/عرضية.
1. **العقد مكتمل** وtsc المزدوج أخضر فعلياً.
2. **حد any**: معامل patch غير معنّى — نمط موروث (budgetUsd نفسها)؛ الواجهة ترسل Number() دائماً.
3. **DEFAULTS null + الدمج الرجعي** مُختبر (①).
4. **التعقيم نسخة حرفية**؛ السالب يمر — اتجاه fail-closed، مرآة budgetUsd — لا توثيق صريح لدلالة السالب.
5. **التمرير المزدوج مكتمل** والفحص حي لكل محاولة — مُثبت بالتكامل.
6. **الواجهة** تُهيأ من الإعدادات والمتجر مُرَطَّب قبل التركيب.
7. **بقة العرض الموروثة — غير موثقة**: زر الحفظ لا يحدّث store.settings (كذلك الحقلان القديمان) ⇒ العودة لتبويب الإعدادات تعرض القيمة القديمة بينما القاعدة تنفّذ المحفوظ — خلل سلامة عرض فقط، لم يُوثق في أي سجل.
8. **i18n parity** صمد فعلياً (21/21).
9. **الاختبارات المُشغَّلة فعلياً**: typecheck ✓ · core 21 ✓ · settings-service 11 ✓ · scope 7 ✓ · fail-closed 4 ✓.

### W2-H — جودة الشهود — **REJECT**

**الحكم: REJECT** — البنود أ، ب، د، هـ، و مثبتة بدقة، لكن البند (ج) «إعادة فحص قبل كل محاولة» بلا شاهد مباشر والترويسة تدّعي تغطيته.
- فهرس البنود الستة كامل (أ ⇒ unit:68-76 + integration:110-128؛ ب ⇒ unit:129-143؛ ج ⇒ **لا شاهد**؛ د ⇒ unit:195-226؛ هـ ⇒ unit:162-171 + integration:87-94؛ و ⇒ unit:76/222-225 + integration:124-128).
1. **البند ج (سبب الرفض)**: maxAttempts:1 في 10 من 11؛ الوحيد بثلاث محاولات يرمي AI_TIMEOUT من الأولى — لا اختبار بخطأ قابل للإعادة تحت نطاق يرى الاستهلاك الجديد بين محاولتين.
2. أقرب شاهد هو فحص نداء آخر قبل محاولته الأولى — ليس بين محاولتين داخل نداء واحد.
3. **requests:9 صحيح لكن بلا تعليق يشرح الحساب** (4 كشف وهمي/صفحة + 4 OCR بنداء مجمّع/صفحة + 1 سياق).
4. التكلفة 0.03 حتمية — لا اعتماد على سلوك مزود في التكلفة.
5. **قاعدة 20 موسومة صراحة** في الملفين.
6. **توكيد فارغ منطقياً**: `toBeGreaterThanOrEqual(0)` صحيح دائماً — الأصدق toBe(0).
7. **السلبيات مثبتة بدقة** (قوة البطارية).
8. **العزل سليم**: كل اختبار يبني بوابة/مخزن خاصة وmkdtempSync جديد.
9. originalsFingerprint يغطي ويقرأ فعلاً؛ اختبار الوكيل بلا بصمة (ثانوي).
10. **ادعاءات تعليقية غير مشهودة**: «كانت 3 بدون نطاق» سلوك تاريخي لا اختبار يشهد عليه.
12. عدّ الاختبارات مطابق (7+4) والتوكيدات الرقمية متسقة.

### W2-I — الأرضيات المتحركة — **ACCEPT**

**الحكم: ACCEPT** — لا تحريك صامت.
1. **التوثيق داخل الملف حاضر في الأربعة** بقانون FR-T6-016 وسبب (سابقة runCleanup ف04 مذكورة حرفياً).
2. **القيم سخية فعلاً**: المزودان بلا pricing ⇒ chapterEst=0 ⇒ السقف لا يُلمس؛ الشهود الأصلية باقية حرفياً.
3. **حرفية التوكيدات**: كامل diff الشجرة 13 إدراجاً/1 حذف — الحذف الوحيد سطر الحارس القديم.
4. **settings-service**: toStrictEqual شامل العضو الجديد؛ الدمج الرجعي والافتراضات حية.
5. **الحارس الثابت**: التوقيعان فريدان في zenithAgent.ts فإزالة signal تُقبض اليوم؛ ثقب نظري مسجل: co-occurrence لم تعد مفروضة.
6. **الفحص الشامل**: لا اختبار قديم يمرر budgetScope؛ egress-pipeline لا يصل gateway.call قط (القارئ يرمي أولاً)؛ لا ملف فائت.
7. **البطارية شُغّلت فعلاً**: npm test = 195/2797+1skip (152 ثانية، صفر فشل) — مطابقة حرفية.
9. نِقاط شكلية (إزاحة فراغات).

### W2-J — عدواني التزامن — **ACCEPT مشروط**

**الحكم: ACCEPT مشروط** — القانون صمد أمام الهجمات الثلاث المسمّاة بأدلة مباشرة؛ ثغرة درجة ثانية تستحق الإصلاح.
1. **تزامن نفس الفصل — مدافَع**: assert+reserve زوج متزامن متجاور وأول await بعدهما هو نداء المزود.
2. **برهان الاختبار تزامني حقيقي** (release يدوي).
3. **تغيير السقف حياً — مدافَع**: setConfig فوري + إعادة قراءة كل محاولة؛ التقدير بسعر المزود لا بالسقف.
4. **بقايا**: تصفير السقف إلى null أثناء الطيران يعطّل فحص الحلقة للطائرة (فعل مالك صريح) — غير مُختبر.
5. **تسريب الحجز — الثغرة الأقوى**: settleChapter ليست في finally وrecordUsage يقف بينهما في كل المسارات؛ webContents.send غير محمي (نافذة مدمرة على darwin ترمي) ⇒ تجميد الحجز + نتيجة ناجحة مفوترة تُهدر وتُصنف AI_NETWORK قابل للإعادة. لا يفتح السقف لكنه يستحق سطراً واحداً.
6. **كل المخارج الاعتيادية تسوّى مرة واحدة بالضبط** (تتبع كامل).
7. **فصلان متوازيان — مدافَع** (scope محلي مشتق من الطلب حصراً).
8. **abort خلال backoff — مدافَع بنيوياً** لكن الشاهد المخصص غائب.
9. **الاستئناف بعد إعادة التشغيل موثق** في ثلاثة مواضع.
10. **إضافات**: مزود بلا تسعير يحجز $0 (مقصود)؛ recordChapterBlocked يستدعي usage.record غير المحمي قبل رمي الصنف — رميٌّ هناك يستبدل الصنف بـTypeError خام.
11. **تغطية الاختبار للقانون** كاملة (خمسة شهود معدودة).

**ACCEPT مشروط بإدراج الملاحظة 5 في سجل العيوب كقيد مفتوح أو إغلاقها بالسطر الواحد.**

---

## الإصلاح المركزي 1 (بين الموجتين 2 و3 — الوكيل الرئيسي)

بناءً على الرفض الثلاثي (W2-E · W2-H · W2-C) والملاحظات الشرطية (W2-J · W2-A · W2-F · W2-G · W2-B):
1. **قفل البادئة ضد التزييف (W2-E/م1)**: تمييز المنسق مقيد الآن بالثلاثية (صنف AiError + كود AI_BUDGET_EXCEEDED + بادئة الرسالة) — import AiError في orchestrator.ts. شاهد جديد: `spoof-provider-prefix-still-isolates` (تكامل): مزود يرد 503 بجسم يبدأ بالبادئة ⇒ العزل الصفحي يحكم (fetch=2، الصفحتان معلّمتان failed، لا قتل تشغيلة).
2. **تسوية آمنة-استثنائياً (W2-J/م5 + W2-A/م9)**: مسارات التسجيل الثلاثة (ok/blocked/error) تحت درع try/catch أفضل-جهد — رميٌّ من متجر الاستخدام لا يهدر نتيجة ناجحة مفوترة بإعادة عمياء ولا يجمد حجز الفصل؛ التسوية الفصلية إلزامية على كل مخرج.
3. **درع الجذر (W2-J/م5)**: بث webContents.send للاستخدام في ipc.ts محمي try/catch (نفس عقيدة إدخال DB المجاور).
4. **recordChapterBlocked (W2-J/م10ب + W2-B/م4)**: التسجيل أفضل-جهد (الرفض المصنف يرمى دائماً) + `images: request?.image ? 1 : 0` كالمرآة الحرفية.
5. **توثيق التمايزات (W2-C/م4-6 + W2-A/م7 + W2-G/م4)**: تعليق فرق العدّاد/الدفتر + تمايز صف التاريخ (null) عن احتياط السقف (التقدير) + تمايز تسجيل REQUIRED/EXHAUSTED + دلالة السقف السالب (fail-closed) — وسجل العيوب يُكتب فعلياً قبل الالتزام (يُغلق مؤشر «موثق كقيد»).
6. **الشهود الخمسة الجديدة (W2-H/م1 + W2-C/م2،د + W2-J/م4،م8 + W2-F/م7)**:
   - `recheck-between-attempts` — شاهد البند ج: محاولة ثانية داخل نداء واحد ترى السقف المستهلك بين المحاولتين فتُرفض قبل fetch جديد (backoff خلف بوابة محكومة + نداء موازٍ يستهلك السقف أثناءه).
   - `legacy-timeout-retry-preserved-no-scope` — إعادة المهلة القديمة بلا نطاق محفوظة بالبايت (maxAttempts=2 ⇒ fetch مرتين).
   - صف استخدام المهلة في timeout-hold-no-blind-retry أصبح مشهوداً (status='error' وcostUsd=null بينما السقف يحتجز 0.06).
   - `live-setconfig-during-flight` — خفض السقف حياً أثناء نداء طائر: الطائر يُسوّى والتالي يُرفض فوراً.
   - `abort-during-backoff-scoped` — إلغاء أثناء backoff: التسوية سبقت والحجز حرر ونداء تالٍ يمضي.
   - + `reviewQueue.length===0` في شاهد الوكيل + تعليق حساب requests:9 + تصحيح التوكيد الفارغ إلى toBe(0).
7. **بوابات الإصلاح المركزي 1 المقيسة**: tsc مزدوج 0/0 · lint 0E/209W · build ✓ · البطارية الكاملة **195 ملفاً / 2802 ناجحاً + 1 تخطٍّ** (2797 + 5 شهود جدد بالضبط).

---

## Wave 3 — إعادة التدقيق (W3-D · W3-F · W3-G · 3 مدققين قبل حد خطوات الجلسة · 2026-11-18)

> سجل الصدق: الموجة 3 أُطلقت بقوام عشاري لكن ثلاثة مدققين فقط نفذوا قبل نفاد خطوات الجلسة
> (السبعة الباقون + الموجات 4-20 التزام مستمر بالجلسة التالية فوق رأس الهبوط).

### W3-D — تدقيق الوثائق — **REJECT (عدّ فقط — الجوهر سليم)**
المثبت قياساً: البطارية 195/2802+1skip وlint 0E/209W حرفيان؛ الشهود 16 (5+11) بأسماء it فعلية؛
ثلاثية إغلاق S6-O مستوفاة؛ تصحيح v7 دقيق. **أخطاء العدّ الموجبة للرفض**: «31 صفاً» خطأ (العدّ الفعلي 30) ·
S6-N مغلقة رأساً بمدخلها (ف05) لكنها محسوبة مفتوحة (الصحيح 6 HIGH مفتوحة و12 مغلقة) · الثلاثية الخاطئة
منسوخة في جلسة 27 · تعارض عدّ الوكلاء (20 مقابل 30) بين المصفوفة والدفتر.

### W3-F — القياس الحي — **ACCEPT**
جدول القياسات الخمسة: typecheck 0 أخطاء · lint 0E/209W · build ✓ · البطارية 195/2802+1skip (exit 0) ·
23 مدخلاً غير ملتزم (19M+4 غير متتبع). صفر انحراف رقمي عن ادعاءات الدفتر وCounts.

### W3-G — اتساق الأرقام — **REJECT (عدّ وتسميات)**
الشهود/البطارية/lint/السلسلة متطابقة حرفياً في الوثائق الأربع. الفاسد حسابياً: عدّ العيوب (30 لا 31؛
6/12/12 لا 7/12/11 — جذر الخطأ: إغلاق S6-N بخط ف05 الموازي لم يُمتص قط) + سطر الوكلاء يناقض الأرشيف
(20 فعلي = W1+W2؛ W3 ترفعه إلى 30 عند اكتمالها) + ثانويات موثقة (تشوه «ع图表»، رأس الدفتر ما زال
بنص 5×6 القديم، خريطة الفازات بلا حالة ل04/05/06 — صيد W1-I معلن يبقى للجلسة التالية).

### الإصلاح المركزي 2 (بين الموجة 3 والهبوط — الوكيل الرئيسي)
تصحيح العدّ في المواضع الثلاثة: current-defects Counts → **30 صفاً · 6 HIGH مفتوحة (K·M·P·S·T·U) ·
12 MEDIUM · 12 مغلقة (+N بامتصاص إغلاق ف05 الموازي)** · جلسة الدفتر 27 بالمثل + تصويب سطر الموجات
(W3 نفذت بثلاثة مدققين قبل حد الخطوات) · المصفوفة صف 13 → العدد الحرفي المنفذ فعلاً (10+10+3=23 — تصحيح ما بعد الهبوط) + تصحيح تشوه «ع图表».
