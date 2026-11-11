# Stage 05 · Phase 13 — Verbatim Agent Reports Archive (Row 15 · FR-T5-009)

**Branch:** `stage-5/ai-cleaning-redrawing` · **Phase head at open:** `91afd16` · **Date:** 2026-11-12
**المنهجية:** عشرة وكلاء حقيقيين بأربع موجات + تحقق مركزي (المنسّق يقرأ كل ادعاء حامل بعينيه) + التزام موحد واحد. هذا الأرشيف حرفي — لا تلخيص ولا تلفيق؛ موتا القنوات والاستبدالات موثقة كما وقعت.

---

## سجل المنسّق المركزي (الخط الزمني كما نُفّذ)

1. **فتح الطور**: قرص (7.6G) ← استخراج الرمز من `fresh-clone-s5p09` (الموضع الصحيح: بين `https://` و`@github.com`) ← **استنساخ طازج من GitHub** (الحقيقة الواحدة): رأس `91afd16` ≡ بعيد · main=`1d89667` · dirty=0.
2. **التحقق الرجعي من بوابة D8 للطور 12** عبر الـAPI: CI `43073777452` = success @ `91afd16` · Windows `43073777429` = success @ `91afd16` — سجل الطور 12 مغلق رسمياً قبل فتح الطور 13.
3. **تحديد المرساة**: صف 13 من المصفوفة أُغلق في Phase 09 نفسه (المهايئ) — فالطور 13 = **الصف 15 (Image compositing sound · FR-T5-009)**، الصف غير المبدوء التالي في كتلة «10–19»؛ S5-008 يغذي الطور 13 بالاسم؛ توصية P04:984 حسمت سلفاً سياسة ε (اقتصار الحارس الصفري على المسارات عديمة الفقد — لا قياس مزود ممكن). قرأ المنسّق بنفسه: المصفوفة (الصفوف 10-19) + التجميد كاملاً + الدفتر + cleanupStore.ts:475-660 + schema.sql (pages/regions/cleanup_*) + engineDispatch.ts + importService (originals/<chapterId>/) + exportService.ts:253 (ثغرة S5-008 الحية) + package.json scripts.
4. **الأساس مؤكد قياساً** (قبل أي عمل): battery 142/2114 (2113+1 تخطٍّ موروث) · dual tsc 0/0 · lint 0/213 · npm ci أمامياً · حالة الجلسة كُتبت مبكراً.
5. **الموجة 1** (N01-N05 قراءة فقط متوازية) ← تحقق مركزي حامل (المنسّق قرأ model.ts:15-26/165-229 + validation.ts:583-632 + maskOps.ts:89-115 + projectService.ts:484-511 + textRemoval.ts:1036-1075 + exportService.ts:246-263 بعينيه — القاتلان مؤكدان حرفياً) ← تجميد التحكيمات 13-1..13-17.
6. **الموجة 2** (O06 محرك ∥ O07 مجموعة/توأم/مولّدات) ← المنسّق قرأ العقد (470س) والمحرك (1138س) سطراً-سطراً قبل أول تشغيل للذهب، وقبّل الانحرافات الستة المعلنة (د1 zlib · د2 isPathInside · د3 المفك المتزامن · د4 id ASC لغياب created_at في regions · د5 إغلاق ORDER BY · د6 toLowerCase).
7. **لحظة الحقيقة** — التشغيل الأول للذهب اشتعل **أربع مرات** (كلها في تجهيز المولّدات، والمحرك بريء): (أ) `ILLEGAL_TRANSITION:PENDING>RUNNING` — التأسيس قفز قفزة غير قانونية فوق آلة STATUS_TRANSITIONS؛ (ب) مولّد المجموعة كتب ملف متابعة CP-15 دون إعلانه في البيان (الذهب رأى 16 نداءً ≠ 17)؛ (ج) تداخل حقول التوقع `{id,call,exp}` ترك المتوقع `undefined` في كل المقارنات؛ (د) تصادم قيد PRIMARY KEY لمعرّف سجل التاريخ بين نداءي CP-15. أُصلحت الأربعة جذرياً في المولّدات + مولّد الدليل حمل الثلاثة أنفسها فأُصلحت فيه أيضاً + سطر `let copyMask = null;` أُعيد بعد حذفه سهواً في تعديل. **الذهب أخضر كاملاً في التمريرة الخامسة**: 17 نداءً (6 قبول + 11 رفضاً) بأعداد يدوية حرفية (9600/9600/5684/0/9600/6000) وoutsidePx=0 وidentityProven=true وpreviousAccepted='first' والتمريرتان بتّيتان ولدغات الطفر الأربع مشتعلة.
8. **الموجة 3** (P08 عقد/قلب ∥ P09 مسارات/ذهب) = 77 اختباراً أخضر — مع برهانَي ذرّية حقيقيين من P09 (حقنة رامية ⇒ تراجع كلي؛ زناد RAISE(ABORT) يبتلع صف التاريخ — برهان savepoint بالاتجاهين) وزنادَي TOCTOU حقيقيين.
9. **الموجة 4** (Q10): القناة الأولى **ماتت بمهلة سياق بعد هبوط ملفها كاملاً** (نمط I06/K07 الموثق) — أعيد الإطلاق فوجد التجديدُ الملف أخضر مكتملاً فدقّقه ببصمة صفر تعديلات وأشغّل البوابات الأربع (موثق حرفياً §Q10). الضباب: 320 تكراراً بعرّافة توأم + 45 إعادة حتمية + قنابل + برهان المفك≡sharp + سباقات + مسوح.
10. **البوابات المركزية الختامية**: dual tsc 0/0 · lint كشف **خطأً واحداً جديداً** (تعيين ميت في حرّاس مولّد المجموعة — أُزيل بسابقة unionCover/tSeries) فعاد الأساس **0/213 بالضبط (دلتا صفر)** · build ✓ · battery **147/2211 (2210+1) = 2114+97** · إعادة توليد المجموعة+الذهب بتّية المستقرة · مخرَج الصف `cleaning/composition.md` هبط.

---

# الموجة 1 — الاستطلاع الجنائي (قراءة فقط)

---

## N01 — سطح المتجر ودورة الحياة (حرفي)

**نطاق الفحص:** قراءة فقط. المستودع `fresh-clone-s5p13`، فرع stage-5/ai-cleaning-redrawing. كل الادعاءات أدناه موثقة بـ `ملف:سطر`. لم تُجرَّ أي كتابة أو git mutation.

### 0. خريطة المتجر (cleanupStore.ts — 678 سطراً، قُرئ كاملاً)

- **الصفوف (camelCase):** `CleanupJobRow` (41–49)، `MaskDocumentRow` (51–55)، `MaskAssetRow` (57–60)، `MaskVersionRow` (62–67)، `CleanupArtifactRow` (69–77)، `CleanupReviewRow` (79–82)، `CleanupState` (84–87). لا عمود `project_id` في الجداول — يُحقن عند القراءة (تعليق 38–39).
- **المسارات:** `assets/masks/<docId>/v<N>.png` (135–137)، `assets/cleanup/candidates/<jobId>/<pageId>.png` (138–140)، `assets/cleanup/accepted/<pageId>/<artifactId>.png` (141–143). كتابة واحدة `<file>.tmp` ثم `rename` (177–181).
- **الحرّيسات المشتركة:** `ID_RE = /^[\w:.-]{1,128}$/` (127)، `HASH_RE = /^[0-9a-f]{8,128}$/i` (129)، فشل بصوت عالٍ `INVALID_INPUT:CODE@field,…` (149–151)، كلفة منتهية غير سالبة أو null (167–170).

### عقد `storeCleanupArtifact` (475–521)
مدخل `CleanupArtifactInsert` (112–117): `jobId`, `pageId`, `regionId?`, `role: 'clean'|'repair'|'mask'|'diff'` (اتحاد 71)، `png: Uint8Array`, `width`, `height`, `inputHash`, `maskVersionId?`, `providerId?`, `providerMeta?`, `costUsd?`.
الترتيب الحرفي: تحرّيس معرّفي `jobId/pageId` (480–481) → `newId('cart')` (482) → `sha256Hex(png)` من بايتات الدخل قبل الكتابة (484) → بناء كيان `Artifact` بـ `kind=role`, `path=rel`, `mimeType:'image/png'` (487–491) → `validateArtifact` (492) → `hashIssues(inputHash)` (493) → `costIssues` (494) → `idIssues` لـ maskVersionId/providerId إن وُجدا (495–496) → `requireValid` (497) → `existsSync` ⇒ `CANDIDATE_EXISTS:jobId:pageId` (499) → `writeOnce` (501) → INSERT بـ `status='CANDIDATE'`, `mime='image/png'`, `accepted_at=NULL`, `superseded_by=NULL` (510–519).
**ملاحظات حرجة:** (1) لا مقارنة لـ `inputHash` مع `pages.hash` في هذه الطبقة (المحركات هي التي تمرر `page.hash`). (2) لا فحص أبعاد مقابل الصفحة هنا (فُحصت فقط إيجابية الأبعاد عبر `validateArtifact`/`checkDim` — validation.ts:573–574). (3) `sha256` يُحسب من بايتات الدخل ولا يُعاد قراءته من القرص بعد الكتابة. (4) تصادم (jobId,pageId) مرفوع ⇒ **مصنوع واحد فقط لكل مهمة+صفحة** — يمنع تخزين مصنوع `diff` إضافي تحت نفس المهمة.

### عقد `recordCleanupReview` (533–593) — حرفياً
1. `requireValidId(artifactId)` (539).
2. `SELECT * FROM cleanup_artifacts WHERE id=?` (540–542)؛ غياب ⇒ `ARTIFACT_NOT_FOUND` (543).
3. الحالة `CANDIDATE`/`REVIEW_REQUIRED` (بأحرف كبيرة عبر `toUpperCase`) وإلا `ILLEGAL_REVIEW_STATE` (544–547).
4. تحرّيس `page_id/job_id` (548–549)، `newId('crev')` (550).
5. `reviewer='editor'` يُستبدل بـ `'user'` للتحقق المشترك (552) — `'editor'` خارج ACTORS المجمد (user/agent) لكنه ضمن اتحاد المواصفة (تعليق 531–532).
6. بناء كيان `Review` بـ `issues: (input.issues ?? []) as Review['issues']` و`notes: reason` (553–556) ثم `validateReview` (557).
7. **معاملة واحدة** (562–590): (أ) INSERT في `cleanup_reviews` مع `JSON.stringify(issues)` (563–569)؛ (ب) قبول ⇒ إزاحة المقبول الحيّ السابق: `UPDATE cleanup_artifacts SET superseded_by=? WHERE page_id=? AND role=? AND UPPER(status)='ACCEPTED' AND superseded_by IS NULL AND id<>?` (572–575)؛ نسخ بايتات المرشّح `copyFileSync(candidatePath(job_id,page_id) → acceptedPath(page_id,artifactId))` مع حارس `ACCEPTED_EXISTS` (577–580)؛ ختم `status='ACCEPTED', accepted_at` (582–584)؛ (ج) رفض ⇒ `status='REJECTED'` فقط (586)؛ (د) `setCleanupJobStatus(job_id, 'ACCEPTED'|'REJECTED')` — شرعية الانتقال هي الحكم الأخير، "رمي مقصود" (588–589).
**لا يوجد أي فحص صورة إطلاقاً:** لا أبعاد، لا MIME، لا بصمة، لا قناع، لا هندسة منطقة، لا مناطق محمية، لا مقارنة جيران — قبول اليوم = نسخ بايتات صرف. (مؤكد من 562–591: العمليات الوحيدة INSERT/UPDATE/copyFileSync.)

### `readCleanupState` (627–660)
تُعيد `CleanupState` لصفحة واحدة: `jobs` (عبر listCleanupJobs 343–349)، `maskDocuments`، `maskAssets`، `maskVersions` (لمنطقة المستندات الفرعية)، `artifacts` (listCleanupArtifacts 595–616)، `reviews` (عبر `artifact_id IN (SELECT … WHERE page_id=?)` 650–658). ترتيب حتمي `created_at ASC, id ASC` لكل مجموعة. جمهورها: القارئ الجولة round-trip (الواجهة/الاختبارات). قارئ فقط — لا كتابة.

### `setCleanupJobStatus` (353–367) — شرعية الانتقالات
يقرأ الحالة الحالية (354–357)، `canTransition` من الجدول المجمد `STATUS_TRANSITIONS` (model.ts:19–26):
`PENDING→[READY,CANCELLED]` · `READY→[RUNNING,FAILED,CANCELLED]` · `RUNNING→[CANDIDATE,FAILED,CANCELLED]` · `CANDIDATE→[REVIEW_REQUIRED,FAILED,CANCELLED]` · `REVIEW_REQUIRED→[ACCEPTED,REJECTED,CANCELLED]` · `ACCEPTED/REJECTED/FAILED/CANCELLED` محطات (مصفوفات فارغة). مخالفة ⇒ `ILLEGAL_TRANSITION:from>to` (359). `RUNNING` يختم `started_at` إن كان null، والمحطات تختم `ended_at` (361–366).
`setCleanupJobError` (672–677): إضافة PHASE 10 — يحدّث `error/updated_at` فقط، بلا مساس بالآلة؛ `JOB_NOT_FOUND` إذا `changes===0`.

### `insertCleanupJob` (276–335)
تحرّيس كيان المهمة + كيان النية + الكلفة (284–306) → وجوب وجود صف الصفحة `PAGE_NOT_FOUND` (307–310) → `validateImageVersionRef` بمرساة `lineage:'original', version:0, contentHash:imageHash` وأبعاد الصفحة الحقيقية من `pages` (311–316) — **لا يطابق `imageHash` مع `pages.hash`**، يتحقق من شكل المرساة فقط. INSERT بحالة `PENDING` و`request: input.request ?? {}` يُسلسل JSON (317–333).

### دوال التحقق المستدعاة (shared/cleaning/validation.ts)
- `validateArtifact` (563–582): `id`، `kind ∈ ARTIFACT_KINDS`، `jobId`، `regionId` nullable، `path` (checkAssetPath)، `width/height` (checkDim)، `mimeType ∈ MIME_TYPES`، `parentArtifactId/resultId` nullable، `createdAt` timestamp.
- `validateReview` (586–612): `id/jobId/artifactId`، `decision ∈ DECISIONS`، `reviewer` عبر `checkActor`، **`issues` يجب أن يكون مصفوفة** وكل عنصر: `kind ∈ ISSUE_KINDS` و`severity ∈ SEVERITIES` (596–609) — **حقل `note` لا يُفحص نهائياً**. `reviewedAt` timestamp.
- `validateCleanupHistoryEntry` (618–…): `kind` يجب أن يبدأ بـ `'cleanup:'` وpayload/inverse كائنات قابلة للتسلسل (621–625).

### (أ) الجدول الحرفي للحقول القابلة للفحص وقت القبول — وقود بوابات محرك التركيب

| البوابة المرشحة (FR-T5-009) | الحقل | من أين يُقرأ حرفياً |
|---|---|---|
| dims | أبعاد المرشّح | `cleanup_artifacts.width/height` (schema.sql:285–286؛ كتابة cleanupStore.ts:516) |
| dims (مرجع) | أبعاد الصفحة | `pages.width/height` (schema.sql:19–20) عبر `artifact.page_id` |
| format | MIME المرشّح | `cleanup_artifacts.mime` (schema.sql:287) — يُكتب دائماً `'image/png'` (cleanupStore.ts:489,514) |
| validity | بصمة المرشّح/المسار | `cleanup_artifacts.sha256/file_path` (schema.sql:283–284)؛ البايتات من `join(projectDir, file_path)` |
| validity (الأصل) | الأصل المرجعي | `pages.original_path/hash` (schema.sql:18,21) — `hash` لا يحدّثه أحد في الإنتاج (لا وجود لـ `UPDATE pages SET hash` في src/main — بحث شامل، صفر نتائج؛ الوحيد `UPDATE pages SET status='edited'` projectService.ts:418 و`SET mode` :174) |
| target region (وقت الإرسال) | bbox/polygon/locked/regionType | `cleanup_jobs.request` (schema.sql:264) — كائن JSON كامل (انظر §د) |
| target region (حيّ الآن) | bbox/polygon/locked/edit_status/proc_status | `regions` (schema.sql:34–49) عبر `artifact.region_id` أو `request.regionId`؛ قارئ الإنتاج `getRegions` projectService.ts:423–442؛ قراءة المحركات `SELECT id,page_id,type,bbox,polygon,locked FROM regions WHERE id=?` (textRemoval.ts:572, bubbleCleanup.ts:625, backgroundRestoration.ts:627) |
| mask semantics (المستخدمة) | نسخة القناع الفعلية | `cleanup_artifacts.mask_version_id` (schema.sql:289) → `mask_versions` (238–252: document_id, version, asset_id, source_image_hash, source_width/height, strokes, painted_px) → `mask_assets` (225–235: file_path, sha256, width, height, mime, bytes) |
| mask semantics (الحية الآن) | النسخة الحية | `mask_documents.current_version_id` (schema.sql:219) — يحدّثه `insertMaskVersion` (cleanupStore.ts:462–464). **لا يوجد `isLatest`**؛ الآلية = مؤشر current_version_id. لا superseded semantics للنسخ: القديمة تبقى (UNIQUE(document_id,version) schema.sql:251) |
| protected regions | مستندات protect | تُقرأ وقت التشغيل عبر `getMaskDocumentState` (maskEditor.ts — نداءات bubbleCleanup.ts:943, backgroundRestoration.ts:1112, textRemoval.ts:841) — **لا تُخزَّن هوية المستندات المحمية في `request`** (غير موجود في buildRequestSnapshot) |
| neighbor comparison | لا مصدر مخزّن | **غير موجود** — لا عمود/حقل للجيران؛ البوابة ستبنيها من `pages.original_path` + هندسة المنطقة بنفسها |
| no out-of-scope changes | الفروق | **غير موجود** — لا مصنوع diff مخزّن (الدور `'diff'` معرّف في الاتحاد cleanupStore.ts:71 لكن لا محرك يكتبه — كل الاستدعاءات الفعلية `role:'clean'`) |
| differences shown | عرض الفروق | **غير موجود** — لا حقل مخزّن؛ أقرب سطح = `cleanup_reviews.issues` (§هـ) |
| no auto-accept | المراجع | `cleanup_reviews.reviewer` (schema.sql:307) — `validateReview.checkActor` يقبل `user/agent` (validation.ts:595؛ `'editor'`→`'user'` cleanupStore.ts:552) — **المتجر لا يمنع auto-accept؛ يجب أن تكون سياسة المحرك** |
| حالة المهمة | `cleanup_jobs.status/error/…` | schema.sql:255–273 |

### (ب) عقد recordCleanupReview بدقة + نافذة الانهيار

**ما يمكن لمحرك خارجي فعله قبله دون تعديل المتجر:**
1. كل قراءة الفحص (الجدول أعلاه) — كله متاح عبر `db` مفتوح بـ `openProject` (projectService.ts:104–109).
2. **إلزامي:** دفع حالة المهمة `CANDIDATE→REVIEW_REQUIRED` عبر `setCleanupJobStatus` — المحركات تترك المهمة عند `CANDIDATE` (textRemoval.ts:1059,1173؛ bubbleCleanup.ts:1208,1334؛ backgroundRestoration.ts:1374,1506,1657)، و`recordCleanupReview` ينهي بـ `setCleanupJobStatus(job, 'ACCEPTED')` (589)؛ من `CANDIDATE` مباشرة ⇒ `ILLEGAL_TRANSITION:CANDIDATE>ACCEPTED` (model.ts:23–24) ⇒ **المعاملة كلها تتراجع**. الانتقال `CANDIDATE→REVIEW_REQUIRED` قانوني (model.ts:23).
3. بناء تقرير الفروق وتمريره في `issues`/`reason` (ضمن قيود §هـ).

**ما يمكن بعده:** `projects.addHistory` بـ `kind:'cleanup:accept'` و`inverse: {kind:'cleanup:accept', jobId, previousAcceptedArtifactId}` (أنواع CleanupCommandKind/Inverse — model.ts:210–226؛ عقد التحقق validation.ts:614–625)؛ قراءات `listCleanupArtifacts/listCleanupReviews/readCleanupState` (595–660).

**نافذة الانهيار (TOCTOU) — موثقة:**
- قراءة صف المصنوع (540–542) و`validateReview` (557) **خارج المعاملة** التي تبدأ عند (562). الحالة لا تُعاد قراءتها داخل المعاملة: لو غيّر فاعل آخر `status` بين الفحص الخارجي والمعاملة، تُنفَّذ القراءة القديمة.
- `copyFileSync` (580) ينسخ **بايتات القرص اللحظية** من `candidatePath(job_id,page_id)` — **وليس `artifact.file_path`** — بلا أي إعادة تحقق: لا sha256 للنسخة المقبولة، لا مطابقة مع `sha256` العمود. فحص خارجي للبصمة لا يضمن أن البايتات المنسوخة هي نفسها التي فُحصت.
- لا إعادة قراءة لـ `pages/regions/mask_versions` داخل المعاملة — بوابات الهندسة/القناع خارجية استشارية بحتة.
- التخفيف الوحيد: الفهرس الجزئي الفريد `idx_cleanup_artifacts_live_accepted ON cleanup_artifacts(page_id,role) WHERE status='ACCEPTED' AND superseded_by IS NULL` (schema.sql:298–299) + الإزاحة (572–575) يضمنان مقبولاً حياً واحداً لكل (صفحة، دور) — حماية ازدواج القبول فقط، لا حماية محتوى.
- تعدد الفاعلين وارد: كل قناة IPC تفتح قاعدة خاصة (`this.projects.openProject(...)` في ipc.ts:242,266,275,294,392,396,411,452,555,679) — نافذة حقيقية بين نداء الفحص ونداء القبول.

### (ج) دلالة inputHash و role و maskVersionId كما تستخدمها المحركات فعلياً

**inputHash = `page.hash` دائماً** — بصمة صف الصفحة (عمود pages.hash) المقروءة وقت الإرسال، لا بصمة بايتات محسوبة:
- textRemoval.ts:832–834: `SELECT id, original_path, width, height, hash FROM pages WHERE id=?` ثم `inputHash: page.hash` (1053 تقليدي، 1159 سحابي).
- bubbleCleanup.ts:932–934 + `inputHash: page.hash` (1202, 1320).
- backgroundRestoration.ts:1101–1103 + `inputHash: page.hash` (1368, 1492, 1635).
وبما أن `pages.hash` لا يُحدَّث في الإنتاج (§أ)، فإن `input_hash` يبقى قابلاً للمقارنة مع `pages.hash` وقت القبول كبوابة PAGE_CHANGED.

**role = `'clean'` في كل الاستدعاءات السبعة** (textRemoval.ts:1049,1155؛ bubbleCleanup.ts:1198,1316؛ backgroundRestoration.ts:1364,1488,1631) — مع تعليق صريح أن الإزاحة "دلالة P05 الموروثة" تُزيح المقبول الحيّ **لنفس الدور فقط** (cleanupStore.ts:572–575). لا وجود فعلياً لـ `'repair'/'mask'/'diff'` من المحركات الثلاثة.

**maskVersionId:** يُملأ بـ `usedVersionRowId` في كل الاستدعاءات (textRemoval.ts:1054,1160؛ bubbleCleanup.ts:1203,1321؛ backgroundRestoration.ts:1369,1493,1636). تعيينه الحرفي: `usedVersionRowId = versionRow.id` داخل فرع مستند القناع بعد فك ترميز PNG النسخة (textRemoval.ts:979–980). **يكون null في نمط المنطقة (region mode)** بلا مستند قناع — القيمة الافتراضية للمتجر `maskVersionId ?? null` (cleanupStore.ts:506) وحارسها شكلي فقط `idIssues` (495).

**providerId:** تقليدي ⇒ `null` صريح (textRemoval.ts:1055؛ bubbleCleanup.ts:1204؛ backgroundRestoration.ts:1370). سحابي ⇒ `result.providerId` / `lead.providerId` (textRemoval.ts:1161؛ bubbleCleanup.ts:1322؛ backgroundRestoration.ts:1494,1637)، والوهمي معرَّف بـ `'mock'` ويوسم صراحة `mock: result.providerId === 'mock' || false` مع تحذيرات حرفية "لا تُنزع" (textRemoval.ts:1163؛ bubbleCleanup.ts:1324؛ backgroundRestoration.ts:1496,1647).

**width/height:** من مُخرِج الترميز المحلي `out.width/out.height` (textRemoval.ts:1051–1052؛ bubbleCleanup.ts:1200–1201؛ backgroundRestoration.ts:1366–1367) أو أبعاد نتيجة السحاب `result.width/height` (textRemoval.ts:1157–1158؛ bubbleCleanup.ts:1318–1319؛ backgroundRestoration.ts:1490–1491) أو التركيب المبلَّط `composed.width/height` (backgroundRestoration.ts:1633–1634). **ليست من جدول pages وقت التخزين** (أبعاد pages استُخدمت فقط عند insertCleanupJob — cleanupStore.ts:307–316).

**providerMeta** (مثال حرفي، سحابي textRemoval.ts:1162–1170): `{mock, warnings, model, modelVersion, semanticsApplied, usage, route:'cloud-dispatch'}`؛ تقليدي (textRemoval.ts:1041–1044): `{engine, route, textRemovalEngineVersion, fillColor|gradient}` — **إصدار المحرك على مستوى المصنوع هنا وفي `request.engineVersion` على مستوى المهمة** (لا عمود مستقل له).

### (د) لقطة الإعادة FR-T5-013 — الشكل الحرفي وصلوحيتها لبوابة REGION_CHANGED_AT_ACCEPT

تُبنى بـ `buildRequestSnapshot` متطابقة البنية في المحركات الثلاثة (textRemoval.ts:730–756؛ bubbleCleanup.ts:783–809؛ backgroundRestoration.ts:788–815) بعد **إعادة قراءة مرجعية لصف المنطقة وقت الإرسال** (textRemoval.ts:836–850 "قراءة أفضل-جهد… الصف المفقود ⇒ nullات صادقة"؛ bubbleCleanup.ts:936–954 "(3) إعادة القراءة المرجعية وقت الإرسال (11-11)"؛ backgroundRestoration.ts:1105–1124). الشكل الحرفي:

```
{
  ...params.requestMeta,
  zone: 'region' | 'mask-doc',
  regionId: <string|null>,
  regionType: <string|null>,
  bbox: { x, y, w, h } | null,
  polygon: [[x,y],…] | null,        // Math.round لكل رأس (textRemoval.ts:745)
  locked: boolean | null,
  maskDocumentId: <string|null>,
  maskVersion: params.maskVersion ?? null,   // النسخة المطلوبة، لا المحلولة
  bounds: { ...ENGINE_BOUNDS },
  engineVersion: <const>,
  method: <'traditional'|'cloud-inpainting'|…>,
  [cloudPrompt]
}
```
تُستهلك فوراً في `insertCleanupJob` (textRemoval.ts:846–852؛ bubbleCleanup.ts:950–955؛ backgroundRestoration.ts:1119–1125) والمتجر يكتبها في عمود `cleanup_jobs.request` بـ `JSON.stringify(input.request ?? {})` (cleanupStore.ts:321,326–333). (تنبيه أمانة: سطر تمرير الخاصية `request,` داخل جسم النداء وقع خارج نافذة اقتباسي التي اقتُطعت عند `method` — بناء اللقطة والكتابة في العمود موثقان حرفياً.)

**الحكم:** نعم، تصلح مرجع «هندسة وقت الإرسال» لبوابة REGION_CHANGED_AT_ACCEPT — تحتوي bbox+polygon+locked+regionType مقروءة من `regions` لحظة الإرسال. **قيود:** (1) polygon مقرَّبة لأعداد صحيحة (textRemoval.ts:745) — المقارنة مع الصف الحيّ يجب أن تتسامح مع التقريب؛ (2) nullات صادقة عند غياب صف المنطقة (نمط mask-doc بلا region أو صف مفقود)؛ (3) `maskVersion` في اللقطة هي **المطلوبة** وليست المحلولة — المحلولة الفعلية في `cleanup_artifacts.mask_version_id` (§ج)؛ بوابتان منفصلتان إذن: REGION_CHANGED (request مقابل regions الحيّ) وMASK_CHANGED (artifact.mask_version_id مقابل mask_documents.current_version_id)؛ (4) إصدار المحرك موجود (`engineVersion`) فيصلح لبوابة ENGINE_VERSION_DRIFT.

### (هـ) هل cleanup_reviews.issues يستوعب تقرير فروق مركّب؟

- العمود: `issues TEXT NOT NULL DEFAULT '[]'` (schema.sql:306)؛ يُكتب `JSON.stringify(row.issues)` (cleanupStore.ts:568) ويُقرأ `jsonParse<unknown[]>` (266). لا حد حجم من المتجر.
- الشكل المطلوب: `Review['issues'] = { kind: CleanupIssueKind; severity: 'info'|'warning'|'error'; note: string|null }[]` (model.ts:204).
- القيود الفعلية من `validateReview` (validation.ts:596–609): مصفوفة إلزامياً؛ لكل عنصر `kind ∈ ISSUE_KINDS` العشرة المجمدة (model.ts:193–196): `incomplete-removal, artifact, damaged-line-art, damaged-border, color-mismatch, texture-mismatch, edge-artifact, outside-region-change, wrong-dims, invalid-output`؛ و`severity ∈ {info,warning,error}`. **`note` لا يُفحص إطلاقاً** (لا نوع ولا طول).
- **الجواب الصريح:** نعم يستوعب *تقرير فروق مصنَّف* — والأنواع العشرة تغطي قائمة FR-T5-009 تغطية لافتة (`outside-region-change` لبوابة out-of-scope، `wrong-dims` للأبعاد، `invalid-output` للصلاحية، `edge-artifact/color-mismatch/texture-mismatch` للفروق النوعية). لكنه **لا يستوعب حمولة رقمية مهيكلة** (عدد بكسلات الفرق، إحداثيات bbox المتغيرة، نسب): النوع المعرف يقيّدها إلى `note: string|null`؛ عملياً validation لا يفحص note فيمكن تمرير كائن، لكن ذلك خرق للعقد المعلن (model.ts:204) — الأسلم تسلسلها نصاً في note أو وضع التقرير الكامل خارج المتجر.

### (و) ما يمنع/يتيح «صفر تعديلات متجرية» لمحرك التركيب

**يتيح:**
1. كل مدخلات البوابات قابلة للقراءة من الجداول القائمة (§أ) عبر `db` من `openProject` (projectService.ts:104–109).
2. دورة الحياة مغطاة بدوال مصدَّرة قائمة: `setCleanupJobStatus` (CANDIDATE→REVIEW_REQUIRED قانوني — model.ts:23)، `recordCleanupReview` (قبول/رفض + issues + reason)، `setCleanupJobError` للفشل، `insertCleanupJob/storeCleanupArtifact` لإعادة المحاولة.
3. ضمان «المقبول الحيّ الواحد لكل (صفحة، دور)» مزدوج: الفهرس الجزئي الفريد (schema.sql:298–299) + الإزاحة داخل المعاملة (cleanupStore.ts:572–575) — المحرك لا يحتاج فرضه.
4. `history` جاهز لأنواع `cleanup:*` مع payload/inverse معرّفة (model.ts:210–226؛ validation.ts:618–625؛ addHistory projectService.ts:490–508) — `addHistory` INSERT خام بلا تحقق، والتحقق عقد على المنادي.
5. `input_hash` مستقرة قابلة للمقارنة (pages.hash لا تتغير — §أ).

**يمنع / فجوات:**
1. **إلزامية الدفعة اليدوية CANDIDATE→REVIEW_REQUIRED** قبل أي قبول، وإلا تتراجع المعاملة كاملة (§ب).
2. **نافذة الانهيار غير قابلة للإغلاق خارجياً**: `recordCleanupReview` لا يعيد التحقق من شيء داخل المعاملة ويستنسخ من مسار مشتق `candidatePath(jobId,pageId)` لا من `artifact.file_path` (cleanupStore.ts:577–580) — إغلاقها يتطلب تعديل المتجر (فحص+نسخ داخل معاملة واحدة).
3. **`CANDIDATE_EXISTS`** (499) يمنع تخزين مصنوع `'diff'` إضافي تحت نفس المهمة — محرك يريد أرشفة صورة الفروق سيحتاج مهمة خاصة أو تعديل المتجر.
4. قيود `issues` العشرة/الثلاثة (§هـ) تحدّ غنى التقرير المركّب داخل المتجر.
5. «no auto-accept» غير مفروض من المتجر (`reviewer:'agent'` صالح — validation.ts:595) — سياسة محرك صرفة.
6. لا مخزون لـ: هوية مستندات الحماية المستخدمة (غير موجودة في اللقطة — §أ)، جيران المقارنة، ولا تقرير فروق مثابر؛ كلها يجب أن تُعاد مشتقة وقت القبول أو تُخزَّن خارج cleanupStore.
7. `insertCleanupJob` لا يطابق `imageHash` مع `pages.hash` (cleanupStore.ts:311–316 يتحقق من الشكل فقط) — بوابة PAGE_CHANGED_AT_DISPATCH على عاتق المحرك.

**خلاصة تنفيذية للطور 13:** السطح الحالي يسمح ببناء محرك تركيب/قبول محروس بصفر تعديلات متجرية على شرط: (1) دفع REVIEW_REQUIRED قبل النداء، (2) قبول قيود issues، (3) قبول أن الفحوص استشارية خارج المعاملة (نافذة TOCTOU موثقة في §ب تبقى مفتوحة)، و(4) الاكتفاء بـ `input_hash`/`request`/`mask_version_id` كمراسٍ — وكلها متوفرة ومستقرة.

---

## N02 — سطح المرشحين (حرفي)

**الوكيل**: N02 (قراءة-فقط) · **الطور**: Stage 5 / Phase 13 · **الصف المستهدف**: 15 — «Image compositing sound» بFR-T5-009 (دمج محروس بنطاق-منطقة + حارس صفر تغيير خارج النطاق).
**المستودع**: `/home/z/my-project/fresh-clone-s5p13` (لم يُعدَّل أي ملف؛ لا شبكة).

### 0) الخلاصة التنفيذية (٣ أسطر)

1. **كل مرشح مُخزَّن في المسارات الإنتاجية الثلاثة هو PNG كامل-اللوحة بأبعاد الصفحة حرفياً** — الأبعاد محروسّة ببوابات رفض مصنَّفة عند كل محرك (`MASK_DIMS_MISMATCH` عند الفك، `PROVIDER_DIMS_MISMATCH` عند المزود).
2. **البكسلات المتغيرة فعلياً ⊆ zone دائماً في المسارات التقليدية** (تعبئة عبر `runTraditionalOp` = نسخة كاملة اللوحة مع كتابة موضعية داخل القناع حصراً)، **و⊆ zone أيضاً في تبليط KŌMA السحابي** (التركيب يكتب حيث `zone=255` حصراً) — أما **السحابي ببلاطة واحدة فنتيجته تُخزَّن كما هي بلا أي دمج محروس**: ضمان «خارج النطاق» هناك موكل لsemantic المزود (`alpha255-repaint`) لا للمحرك.
3. النطاق الموحد المقترح `(bbox∩polygon إن polygon≥3 وإلا bbox) ∪ (قناع النسخة)` **يغطي كل البكسلات المتغيرة في المسارات التقليدية لكل المحركات الثلاثة، مع ثغرة نظرية واحدة**: القناع الهندسي يُختم بالمضلع كما رُسم **دون تقاطع مع bbox**، فلو خرج رأس مضلع عن bbox فالتقاطع `bbox∩polygon` قد يكون **أصغر** من المضلع المختوم. التوصية: `polygon ∪ bbox` (اتحاد) بدل التقاطع، أو الاشتقاق من شبكة zone النقطية نفسها.

### (أ) جدول المحركات الثلاثة

**P10 — إزالة النص** (`src/main/services/cleaning/textRemoval.ts`): شكل المرشح PNG كامل-اللوحة (`encodeImagePng(out)` ثم `storeCleanupArtifact` ب`role:'clean'` و`width: out.width, height: out.height` — textRemoval.ts:1038-1058؛ traditionalEngine.ts:200, 270)؛ مصدر الأبعاد من صف `pages` (فك `originalBytes` ⇒ عدم تطابق ⇒ رفض `MASK_DIMS_MISMATCH` — :833, 922-936)؛ zone الهندسية `buildZoneMaskFromGeometry`: polygon≥3 ⇒ `stampPolygon`، وإلا `clipBoxToSource(bbox)` + `stampRect`، والفكر تآكل 4px (:113-129)؛ zone مستند القناع: فك `maskFromPng` (ألفا حصراً) ⇒ مطابقة أبعاد ⇒ `binarizeInPlace` (≥128) (:957-978)؛ البكسلات المتغيرة: `fillMask = fillMode==='zone' ? zone : inkMaskFromPlane(...)` — نمط ink: تشيبيشيف>32 ⇒ حبر، تمدد 1px ثم **تقاطع مع zone** («كل خروج يُصفَّر») ⇒ **fill ⊆ zone حرفياً** في النمطين (:220-246, 449, 992)؛ قصّ الحماية طرح فقط (:1006-1037)؛ المسار السحابي يرسل اللوحة كاملة والنتيجة تُخزَّن كما هي (:1114-1172)؛ `maskVersionId = usedVersionRowId` (null في الهندسة)؛ `inputHash = page.hash` (:912-921, 1053, 1159).

**P11 — تنظيف الفقاعة** (`bubbleCleanup.ts`): مرشح كامل-اللوحة (:1185-1207)؛ zone: **polygon≥3 إلزامي** (وإلا رفض 11-2 — أبداً stampRect) ⇒ `stampPolygon` ثم تآكل `morphBox(borderGuardPx=4, erode)` لكل الأنواع (:136-146)؛ نمط المستند: «قناع المستخدم معتمد كما هو» (:1116-1117)؛ المتغير: `fillMask = ink ? dilatedInk∩zone : zone` — «التعبئة ⊆ الجوف حرفياً» (:267-303, 509, 1131)؛ الحلقة/الذيل خارج الجوف بنيوياً (التآكل 4px) والذهبي وثّق `ringDiff=0/tailDiff=0` (:125-134, 291-294)؛ السحابي مرآة P10 (:1273-1333).

**P12 — ترميم الخلفية** (`backgroundRestoration.ts`): كامل-اللوحة في **المسارات الثلاثة** (:1360-1368, 1484-1493, 1627-1636)؛ zone: polygon≥3 إلزامي ⇒ `stampPolygon` — «لا حارس حدود ولا تآكل فكر ولا stampRect أبداً — منطقة العمل هي كامل المضلع المرسوم» (لا تقاطع مع bbox في الكود — §ب-1) (:149-168)؛ المستند: معتمد كما هو (:1284)؛ التعبئة **whole-region fill حرفياً**: `fillMask = cloneMask(zone)` ثم runTraditionalOp (:505-509, 526-532)؛ الحلقة الخارجية `dilate(3)∖dilate(1)∖protect` **للتقدير حصراً** لا تدخل التعبئة (:236-258, 443-445)؛ سحاب ببلاطة واحدة: النتيجة تُخزَّن كما هي بعد فحص الأبعاد (:1445-1483)؛ تبليط KŌMA: `extractTilePng` + `extractTileMask` لكل بلاطة، فحص `PROVIDER_DIMS_MISMATCH` لكل بلاطة، ثم `compositeTiles`: `out = cloneRgba(original)` والكتابة «حيث zone=255 حصراً (حارس الخارج)» بمتوسط مرجّح مستقل عن الترتيب (RGB فقط — الألفا لا تُكتب) (:1397-1618, خاصة 959, 999, 1016-1018)؛ `inputHash = page.hash` دائماً حتى في التبليط (بصمات البلاطات `tileSha` تذهب لspec/الدفتر فقط) (:1555-1562, 1635-1636).

**القناع عند حدود المحرك (A1-1)**: `maskFromPng` يقرأ قناة ALPHA حصراً (maskOps.ts:323-328) — لا عتبة هناك؛ العتبة ≥128 تُثبَّت ب`binarizeInPlace` المحلي في كل محرك (textRemoval.ts:646-648، bubbleCleanup.ts:699، backgroundRestoration.ts:701). `storeCleanupArtifact` يسجل width/height **كما أُعطيتا** — لا يتحقق من مطابقتها لأبعاد الصفحة (توصية لFR-T5-009: أعد التحقق مستقلاً).

**runTraditionalOp**: كل عملية تعيد صورة جديدة كاملة الأبعاد (`new Uint8Array(image.rgba)` ثم كتابة موضعية للبكسلات المقنَّعة فقط) — applySolidFill (:187-201): خارج القناع البايتات كما دخلت؛ سوابق P10 موثقة «استبدال كامل اللوحة حرفياً» — تحقق الوكيل بنفسه: صحيح.

**الوهمي mock**: `createMockCleaningAdapter` يعيد **بايتات الإدخال نفسها كما دخلت** مع تحذير ملزم (inpaintingAdapters.ts:770-844، خاصة 821-832) — أي مصنوع وهمي = مرشح بصفر تغيير فعلي لكنه CANDIDATE كامل.

### (ب) الحكم الحاسم: النطاق الموحد

بصيغة الاتحاد `polygon ∪ bbox ∪ قناع-النسخة` يغطي **كل** البكسلات المتغيرة للمحركات الثلاثة في **كل** المسارات التقليدية + KŌMA ببرهان كودي مباشر؛ بصيغة التقاطع (`bbox∩polygon`) توجد ثغرة نظرية واحدة (stampPolygon لا يقاطع bbox — بند 1)؛ ومسار السحاب ببلاطة واحدة خارج سيطرة أي نطاق هندسي عند المزود الحقيقي (بند 2) — وهذا تحديداً ما يجعل «الدمج المحروس» لFR-T5-009 هو الحل البنيوي لا مجرد تحقق لاحق.

### (ج) هل يوجد مرشح ليس كامل-اللوحة أو أبعاده ≠ أبعاد الصفحة؟

**لا — في أي مسار إنتاجي مُخزَّن.** بوابات الأبعاد عند الفك (P10:929-936، P11:1057-1064، P12:1225-1232) ومثيلاتها لمستند القناع و`PROVIDER_DIMS_MISMATCH` للمزود (+لكل بلاطة). الصور دون-اللوحة الوحيدة بلاطات KŌMA الوسيطة — لا تمر بstoreCleanupArtifact أبداً.

### (د) دلالة inputHash لكل محرك

**بالضبط نفس الشيء في الثلاثة**: `inputHash = page.hash` = بصمة sha256 لبايتات ملف الأصل — لا بصمة «الصورة الحالية». البرهان: R-ANCHOR يحسب `sha256(originalBytes)` ويطابقها مع `page.hash` قبل أي عمل. اللوازم: (1) الأساس المرجعي لأي مرشح هو دائماً الأصل (`lineage:'original', version:0`)؛ لا تمثيل لسلسلة تنظيف في inputHash؛ (2) في KŌMA بصمات البلاطات لspec/الدفتر فقط.

### توصيات فورية للطور 13 (بلا اختراع)
1. اعتمد سابقة compositeTiles كسَلَف مباشر (backgroundRestoration.ts:953-1024): نسخة من الأساس + كتابة حيث القناع=255 حصراً + حارس الخارج.
2. **اجعل النطاق اتحاداً لا تقاطعاً**: `(polygon≥3 ? stampPolygon(polygon) : bbox) ∪ maskVersionRaster`.
3. حمّل قناع النسخة من `maskVersionId` المخزون (لا النشطة).
4. عامل نتائج السحاب ببلاطة واحدة كغير موثوقة خارج النطاق — الدمج المحروس يلغي المخاطرة بنيوياً؛ الوهمي بطبيعته بايتات-مطابقة فيصلح كحالة اختبار صفر-تغيير.
5. أعد فحص أبعاد المصنوع ضد الصفحة عند حدود محرك التركيب (دفاع مستقل).

---

## N03 — الرياضيات المنقولة والاصطلاحات (حرفي)

**وكيل جنائي قراءة-فقط · الطور 13 · الصف 15** — المسح غطى العقود النقية الثلاثة، maskOps.ts، محرّكَي التنظيف/الترميم، التوائم الثلاثة، ومولّدا العطلة/الذهب لـ P12. كل ادعاء بمرجع ملف:سطر.

### (أ) جدول إعادة الاستخدام (الملخص)
- **اصطلاحات العقود**: ثابت إصدار (textRemoval.ts:20 · bubbleCleanup.ts:24 · backgroundRestoration.ts:25) · BOUNDS مجمّدة `as const` بترويسة «تُثبَّت حرفياً بالاختبارات؛ تغييرها كسر للعقد» (:34/60-64/:71-87/:73-92) · اتحاد أكواد (10/12/12 مقعداً محجوزاً) بقانون «لا كود خارج القائمة يُصدر أبداً» · زوج المشكلة {code, field} · المدقق أول-مشكلة بترتيب deterministic موثق · `ID_SEGMENT_RE = /^[\w:.-]{1,128}$/` · `isPlainObject` · منطق المصدر الواحد (الغياب على regionId والغموض على maskDocumentId) · **قانون صفر استيراد** + العقيدة العائلية «ولا استيراد بين العقود — النسخ الحرفي المعلَّق الإحالة هو القناة الوحيدة» (backgroundRestoration.ts:9-10) · قاعدة requestMeta.
- **أعداديات قابلة للنقل حرفياً**: leastSquaresPlane (الممركزة 2×2 كريمر، AXIS_VARIANCE_EPS=1e-6، COLLINEAR_REL_EPS=1e-9) · chebyshevResidual/meanChebyshev · fitBackgroundPlane (مرحلتان) · fitInteriorPlane · detectRingPeriodicity/autocorrelationAt · countSmallInkBlobs/labelInkBlobs (CCL ‏4-ارتباط).
- **geometry.ts**: clipBoxToSource (:350-354) · bboxFromPolygon/polygonFromBBox (:210-233) · polygonArea/polygonCentroid · clipPolygonToBBox (ساذرلاند-هودجمان) · pointInPolygon («متسق مع مسح maskOps حتى الإشارة») · snapBox/snapPixel · planTileGeometry.
- **maskOps.ts**: MaskBuffer {0 خارج/255 داخل} · stampPolygon (:91-115 — الحرفية أدناه) · stampRect (floor/ceil−1)/stampEllipse/stampCircle/stampStroke · morphBox (تباعد قابل-للفصل بدلالات حدود OpenCV — خارج الحدود محايد) · combineMask merge/subtract/replace · invertMask/countMaskPixels · binarizeInPlace **ليس في maskOps** — محلي في المحركات (≥128) · maskToPng/pngToRgba/maskFromPng (ألفا حصراً :323-328) · magicWand (فيضان scanline) · analyzeFlatFill (وسيط القناة) · planInpaintTiles/polygonBBox/coverageRatio/deriveDetectionPolygon.
- **محرك P12**: buildBackgroundZoneMask (stampPolygon حصراً) · buildOuterRing · extractRingSamples (row-major) · paintedBounds · cloneRgba (copy-on-write — NFR-T5-001) · التركيب المبلَّط بوزن `w=1+distToBoxEdge` يكتب فقط حيث zone=255 — **السابقة الوحيدة لمزج التداخل في المستودع**.
- **التوائم**: imageMetrics.ts (countResidual tol·countOutsideDiff بتّي 4 قنوات شاملاً alpha ·maxChannelErr) · bubbleZones.ts (مراكز بكسل +0.5، edgeDist، حزام AA_TOL=1، الأولوية T>R>I، قاعدة البيت «لا فشل صامت») · backgroundZones.ts (يذكر «صف 15/النطاق C» صراحةً عند السطر 181 — حارس الخارج=0).

### (ب) الاصطلاح الحرفي لختم المضلع — stampPolygon (maskOps.ts:91-115)

مسح scanline زوجي-فردي عند مراكز بكسل نصف-صحيحة `yc=y+0.5`؛ قاعدة الحافة **نصف-مفتوحة من الأسفل** `yc>=ymax ⇒ اسقط`؛ تقاطعات X تُقرَّب بـ`Math.round` ويُملأ **شاملاً** `x<=xb`. النتيجة: مضلع مستطيل بقاع `y+h−1` **يسقط صفاً أخيراً**. لدغة P12 الذهبية الحرفية (STAGE_05_PROGRESS.md:62): «stampPolygon scans at half-integer centers with half-open [ymin,ymax), so manifest polygons with bottoms at y+h−1 stamped 190×96 instead of the intended 192×96… Fixed AT THE ROOT (polygon bottoms at y+h) in generator AND twin». **ما يعنيه لبنّاء نطاق-المنطقة**: أي مضلع مستطيل يُبنى تحليلياً ليطابق `[x,x+w)×[y,y+h)` يجب أن يُؤلَّف بقاع `y+h` (قالب backgroundZones.ts:34-42)؛ ورياضيات النطاق التحليلية والتقنيط الفعلي يجب أن يتطابقا بتّياً — الذهبي هو من يصطاد أي انزياح بكسل واحد.

### (ج) وصفة التوأم لعصر التركيب
خارج النطاق (الحارس الصفر): تطابق بتّي تام 4 قنوات شاملاً alpha خارج اتحاد نطاقات الكتابة (المرايا: countOutsideDiff · twinOutsideDiffCount «صف 15/النطاق C»)؛ «الخارج» يقاس خارج **الاتحاد**؛ داخل النطاق: بقايا تشيبيشيف لكل قناة (لا luma مجردة أبداً — قانون العائلة)؛ حدود AA لا تُقس مباشرة — تُعزل بحزام صريح بمراكز بكسل وAA_TOL=1 وأولوية T>R>I؛ قاعدة البيت: كل دالة تتحقق من الأطوال وترمي بصوت عالٍ؛ الحساب مقيّد بصندوق غلاف+هامش 1px بمطابقة بتّية للمسح الكامل.

### (د) وصفة المولّدات الملتزمة
**المجموعة**: حتمية مطلقة (STAMP ثابت، لا RNG ولا ساعة) · قانون الخلو من الخطوط (مستطيلات ملوّنة حصراً) · SVG خالص عبر sharp · **التمريرتان (رفض عند أي انحراف)** · بوابة الزوج النظيف (النظيف = نفس SVG بإسقاط الحبر حصراً؛ outside===0 ∧ inside>0 — الفحص الذي اصطاد تسريب miter في P10) · الحشوة ≥8px · الهوامش المقيسة (قفل الطور: رفض rf≥2×العتبة، عبور rf≤نصفها) · ختم sha256 فوق PNG مع إخلاء مسؤولية الاستقرار داخل-التشغيلة · حرّاس الترتيب/العدد/التعداد بprocess.exit(1) بلا كتابة جزئية · **درس مستطيل القاعدة**: كل صفحة تبدأ بمستطيل قاعدة معتم — SVG شفاف يُقرأ أسود فيفسد كل قياس.
**الذهب**: تقييم TS مضمّن عبر execFileSync('npx', ['tsx', '-e']) — **القانون المحروق: علم --tsconfig يشنّق — يُستخدم TSX_TSCONFIG_PATH حصراً** · قانون RGBA الخام (حاوية PNG لا تُثبَّت أبداً) · المقارنة بالمخطط لكل منطقة · تثبيت الرفض ثنائي الاتجاه (outSha=inSha معاد قراءته من القرص ∧ affectedPx=0 ∧ route+reason حرفيان) · دورة حياة فوق قاعدة مشروع حقيقي · لدغات الطمر قبل أي كتابة (أي لدغة لم تُشعل البوابة ⇒ فشل ذاتي وخروج 1) · سلسلة العطلة قبل القياس.

### (هـ) الفخاخ الرياضية السابقة وكيف تسري على «الفروق خارج النطاق»
1. **انزياح البكسل الواحد (P12)** — أي عدم تطابق بين النطاق التحليلي والتقنيط يُقاس «خارج النطاق» خطأً. التحصين: قاع y+h + توثيق الاصطلاح في العقد + بوابة خارج=0 بتّية (تراث TR-07/10-24).
2. **انحياز المحاذاة/الطور (L04)** — لا تعتمد عتبة فروق صامتة فوق عينات محاذاة اعتباطية؛ اقفل نطاقات الاختبار على شبكة القياس وضع هوامش مقيسة.
3. **قفزات عدم الخطية/الاتجاه الخاطئ (L05)** — قِس الفروق خارج النطاق بتّياً (===0) لا إحصائياً؛ والداخل بتشيبيشيف لكل قناة.
4. **الانحراف دون العتبة (BG-13)** — لا تكتفِ بحد أقصى؛ افحص بنية الفرق في حزام AA.
5. **AA متدهور عند الحواف (A2-1)** — منطقة «الفروق خارج النطاق» يجب أن تُعرَّف على مراكز البكسل +0.5 مع حزام AA مستقل.
6. **الشفافية المفترضة** — قياس «الخارج» يشمل alpha بتّياً؛ المولّد لا يسمح بصفحة بلا قاعدة معتمة.
7. **المزج الوحيد المسموح** — لا feather/edge-blend إطلاقاً؛ السابقة الوحيدة مزج KŌMA معاد تحكيمه لدرزة 160px حصراً — أي مزج جديد يحتاج تحكيماً مركزياً موثقاً.

---

## N04 — خطة الاختبارات والمصائد (حرفي)

**الوكيل**: N04 (قراءة-فقط) · الصف 15. لا يوجد بعد أي ملف `*compos*` في `src/` (الطور greenfield).

### 0. ملخص تنفيذي
- **البنية الموصى بها**: خمسة ملفات بنمط P12 الأخير (كلها تحت tests/unit/): `cleaning-composition-{contract,core,store-path,golden,adversarial}.test.ts` بعدة كلية **95–105**.
- **أقوى مصائد الطور**: سباق قبولين متزامنين، قبول تلقائي مباشر، طفرة المضلع/القفل بين القراءتين بزناد SQLite حقيقي، هروب نطاق عبر هالة AA، كذب الأبعاد، PNG مفخخ، مرشح no-op، وsupersede بتركيب J8b.
- **البوابات**: typecheck مزدوج / lint (أساس 0/213) / build / test (أساس 142/2114).

### 1. جرد البطاريات السابقة (العدّ بمطابقة it()
- **P10 (89 اختباراً)**: contract 27 · offline 26 · adversarial 17 (ضباب شمولي، عمى النقش 10-24، هالة AA، حظر عمليات، mutation-verification، سباق دورة حياة، خناق) · store-path 14 · golden 5.
- **P11 (94)**: contract 30 · offline 24 · adversarial 18 (ضباب، سلالة 10-24، قانون AA، مسح ساكن، tripwire، حواف هندسة، **تزامن pair+triple**، خناق) · store-path 16 · golden 6.
- **P12 (103 — القالب الأحدث، كلها unit)**: contract 38 · core 17 · store-path 24 · golden 6 · adversarial 18 (ضباب، phase-lock، مسح مصدر، حظر عمليات، حواف، تزامن+TOCTOU، خناق، **اتساق ثلاثي النتاجات**).
- الخلاصة البنيوية: توزيع P12 ‏38/17/24/6/18 هو المرساة المقترحة.

### 2. نمط إنشاء مشروع حقيقي (حرفياً)
`makeContext` (helpers/context.ts:20-25: mkdtemp + openAppDb + ProjectService)؛ beforeAll بخناق fetch بعدّاد (store-path:288-291)؛ استيراد صفحات العطلة + مراساة page.hash على pageSha256 من البيان (:301-326)؛ insertRegion بSQL خام (:170-183)؛ بصمات الأصول قبل أي كتابة (:340-344)؛ afterAll: close + unstubAllGlobals.

### 3. زناد SQLite الحقيقي لطفرة TOCTOU (11-18) — حرفياً
`tests/unit/cleaning-background-restoration-store-path.test.ts:565-603`: زناد `AFTER INSERT ON cleanup_jobs` يطفّر رأس المضلع 7 بكسلات **بالضبط بين قراءة اللقطة وقراءة التنفيذ** — «الحارس غير قابل للتوليد أحادي الخيط (كلتا القراءتين متزامنتان في دورة JS واحدة) — دفاع متعدد العمليات، مثبَّت ستاتيكياً»؛ الترقية الديناميكية: «بدل الاكتفاء بمسح المصدر الساكن، حقنت الطفرة بزناد SQLite يشعل فعلياً بين القراءتين — أقوى من المرآة» (phase-12-reports.md:1032). النظير الأدنى للقفل: UPDATE locked=1 قبل التشغيل ⇒ MASK_REGION_LOCKED (:548-560)؛ النسخة التزامنية في العدائي (:1499-1560).

### 4. أنماط الملفات العدائية
- **الضباب الشمولي 320** (:438-679): mulberry32 مبذور، بناء حالة بكرات احتمالية، خصائص السبعة (اتحاد المسارات/عدم مسّ المدخلات/الرفض الأمين شكل-الصفر/قانون الاستبدال/حصرية الوسوم/الحتمية كل تكرار سابع 45 إعادة/سجل انتهاكات سقف 25) + صدق التغطية (المسارات مُمارَسة فعلاً).
- **التثبيت ثنائي الاتجاه phase-lock** (:788-870): الوجه المقفل 90 تكراراً (الفحص يرفض أي route غير متوقع + periodic.lag === pitch حرفياً + **التوأم يعيد اشتقاق القرار من خارج المحرك**) والوجه الحر المقابل (الاختراق يُقاس ويُثبَّت كقيد مقيس لا يُقرّ).
- **mutation-verification** (text-removal:987-1048): إعادة حساب حية ≡ الذهبي + كشف التحوير (قلب محرف سداسي hamming==1، تحوير عددي، قلب مسار) — الصادق يمر والمحرَّف يفشل.
- **المسح الساكن**: op-ban (لا feather/edge-blend) + op-literal-allowlist (كل حرفي op: من القائمة) + صفر شبكة (لا fetch/http/require(/WebSocket/XMLHttpRequest).
- **التزامن** (bubble:1552-1728): assertConcurrentOutcomes مشتركة (كل تشغيلة تستقر بكود مصنَّف، معرفات مميزة، لا حطام .tmp، الأصل لم يُمسّ) + pair/triple.
- **الخناق الختامي** + **اتساق ثلاثي النتاجات** (manifest ≡ golden ≡ evidence).

### 5. الاصطيادات السابقة الواجب احترامها (الجدول)
TR-07/10-24 (لا مرشح مزيّف فوق نقش) · انحياز المحاذاة (قانون قفل الطور) · 11-18 REGION_CHANGED_AT_DISPATCH · انزياح ختم المضلع (ذهبي أول تشغيلة P12 — الإصلاح عند الجذر في المولّد والتوأم ثم إعادة التوليد) · lag-cap 12-13 (قيد مقيس NOT-endorsed) · J8b (إزاحة (page,role) موثقة لا مُصلَحة — التركيب الحقيقي 18/19) · لا قبول تلقائي (CANDIDATE→ACCEPTED مرفوض بنيوياً؛ القبول حصراً عبر recordCleanupReview من REVIEW_REQUIRED).

### 6. هيكل ملفات الطور 13 المقترح + المصائد الخمس عشرة
| الملف | العدّة | المحتوى |
|---|---|---|
| contract | 30–34 | حدود مجمدة + اتحادات + مدقق أول-مشكلة + دوال القائمة العشرية كنقاط حدّية + قانون ثنينة ≥128 + حتمية ونقاء |
| core | 15–17 | قانون dims + مسارات الدمج + الرفضات الأمينة + **ترتيب الحرّاس الإلزامي** + استبعاد protect + حتمية + صفر شبكة |
| store-path | 22–26 | المسار السعيد + لقطة الطلب + كل البوابات المصنّفة + **زنادا TOCTOU** + candidates-only-law + إعادة تنفيذ مهمة جديدة + supersede-J8b + الختام |
| golden | 6–8 | بصمات خام + إعادة حساب حية ≡ الذهبي + انحراف المسار/السبب + قانون التمريرتين |
| adversarial | 18–22 | ضباب 320 + سلالة + AA + مسح ساكن + tripwire + حواف + **تزامن pair+triple** + خناق + اتساق ثلاثي |

**المصائد**: (1) سباق قبولين — حيّ واحد حصراً بمعاملة الإزاحة؛ (2) قبول تلقائي — ILLEGAL_REVIEW_STATE/ILLEGAL_TRANSITION وفخ «الوضع الآلي يجب أن يكتب صف مراجعة اصطناعياً»؛ (3) عبث بالمرشح بين القراءة والفحص — بصمة لا تطابق ⇒ رفض بلا دمج جزئي؛ (4) كذب أبعاد — لا resize صامت أبداً؛ (5) هروب نطاق عبر AA — الحارس الصفري البتّي؛ (6) قلب قناع protect بين الإرسال والقبول — الحبر المحمي باقٍ ببايتاته؛ (7) قفل TOCTOU بزناد؛ (8) نقل/طفرة منطقة بزناد — REGION_CHANGED واللقطة تشهد؛ (9) مرشح no-op — عدّ فرق صادق معلن، لا نجاح تنظيفي زائف؛ (10) PNG مفخخ — INPUT_DECODE_FAILED بلا مصنوع جزئي؛ (11) supersede مع J8b — التركيب يقرأ الحيّ حصراً والمُزاح لا يُحذف؛ (12) عبور الصفحات/المناطق — رفض قبل أي تطبيق + بند neighbor؛ (13) MIME كاذب — png حصراً؛ (14) الحتمية/استقلال الترتيب؛ (15) صفر شبكة + الأصول لم تُمسّ.

### 8. الأوامر الحرفية
`npm run typecheck` = `tsc -p tsconfig.node.json --noEmit && tsc -p tsconfig.web.json --noEmit` · `npm run lint` = `eslint .` (أساس 0 خطأ/213 تحذيراً — المصدر الوحيد no-explicit-any: warn؛ ميزانية صفر-تحذير-جديد) · `npm run build` · `npm test` = `vitest run` (fileParallelism: false، مهلة 30ث/90ث) · توقع الطور: 147 ملفاً/2114+(91–107).

---

## N05 — خريطة الامتثال وهجوم المسودة (حرفي)

**وكيل تدقيق امتثال قراءة-فقط · المسودة المُهاجَمة: runCompositeAccept(db, projectDir, artifactId, {reviewer, reason?})** — 16 نداء أدوات.

### القسم 1 — خريطة الامتثال (الملخص)
§1 «كل نتيجة AI مرشّح حتى قبول المستخدم» + originals — محقق بنيوياً (القبول عبر recordCleanupReview حصراً الذي يكتب فقط تحت assets/cleanup/accepted/) · FR-T5-009 — **8 من 10 مغطاة؛ فجوتان: format غير مصرّحة وdifferences shown ناقصة الناقل** · FR-T5-005/013 — متوافقة (باستثناء بذرة التراجع — هجوم هـ) · FR-T5-001 — توتر غير محلول (هجوم ب) · NFR-T5-001/002 — محقق بشرطين · صف 15 — النطاق مطابق، **crop غير مُختبر صراحة** · صف 17/19 — سليم بشرط التوثيق · S5-005 مُصلَح بمتجر P05 · **S5-007 مدفوع (migration runner exists — STAGE_05_PROGRESS.md:13) لا تستشهد به كخطر حي** · S5-008 مُغلق من جهة القبول فقط (هجوم ح).

### القسم 2 — الهجوم نقطة-نقطة (الأحكام)
- **(أ) INPUT_EVOLVED × J8b**: يكملها بصدق في نطاقه الضيق لكن يجب **تقييد «بصمة الصفحة الحالية» = pages.hash حرفياً** (وإلا سرقة نطاق من 14/18/19)، وINPUT_EVOLVED لا يفعل شيئاً حيال المقبول الحيّ السابق ذي المرساة الميتة، وقبول B المدموج يزيح A ويحل محله ملف لا يحتوي عمل A — **ضرر J8b بعينه عند القبول لا التصدير** — يجب وراثة القيد موثقاً لا التوحيه بإغلاقه.
- **(ب) المقفل/المحمي**: «never touch locked/protected regions **without explicit user action**» تبني استثناءً — البوابة المطلقة أصرم من المطلوب: حرفياً متوافقة لكنها (1) تُجهض سير FR-T5-011 بلا مخرج، (2) تخالف سابقة locked/override في P11. **المطلوب**: معلمة overrideProtect مربوطة بالفعل الصريح أو جملة توثيق صريحة أن التحصين مقصود والتجاوز مؤجل — الصمت قرار نطاق غير مرئي.
- **(ج) تقرير الفروق في issues**: **خرق صريح** — كائن مركّب ⇒ ISSUE_KIND_INVALID ⇒ requireValid يرمي (cleanupStore.ts:557) ⇒ القبول ينهار عند حدود المتجر. الناقل المصمم: مصنوع kind='diff' (ArtifactKind — model.ts:174) + صفوف issues رقيقة؛ أو تعديل عقد P05 مدروس وموثق — لا عصراً صامتاً في note غير المفحوص.
- **(د) لا قبول تلقائي**: الدليل البنيوي جزئي — المتجر يقبل مصنوعاً بحالة CANDIDATE (cleanupStore.ts:545) والمسودة لا تؤكد REVIEW_REQUIRED قبل بواباتها؛ reviewer معامل قابل للتمرير ('editor' يُعاد كتابته 'user' صامتاً). **المطلوب**: تأكيد الحالة قبل البوابات + أمانة reviewer='agent' + فحص ثابت لا وحدة محرك تستدعي runCompositeAccept.
- **(هـ) addHistory خارج المعاملة**: نافذة جديدة قابلة للتفادي (قاعدة ملتزمة بلا بذرة تراجع — يمس FR-T5-013 وصف 19) **و** الصيغة `${actor}:cleanup-accept` تخالف CleanupCommandKind المجمد (model.ts:210-212) وvalidateCleanupHistoryEntry (validation.ts:621) — **الصحيح: kind='cleanup:accept'، actor=reviewer، payload وفق model.ts:215، inverse بذرة صف 19**. نقل addHistory داخل معاملة المتجر (نفس القاعدة — سابقة setCleanupJobError) أو توثيق النافذة؛ الإغلاق الرخيص أفضل من توثيق نافذة جديدة.
- **(و) الحتمية**: لا تنكسر بالتصميم لكن بلا أثر قانوني حتى تبني تثبيتات P08/P10 حرفياً: عمليات على raw-RGBA (عقيدة الطور 08) + عتبة ≥128 المجمدة + تثبيت إصدارات + عدّ حتمي (created_at,id) + **لا عامل مزج جديد** (القناع ثنائي صرف؛ الاستثناء الوحيد مزج KŌMA).
- **(ز) الكتابة خارج المساحة**: لا كتابة خارج المتجر لكن **وجهة ناتج الدمج غير معلنة** — غموض قاتل: (1) work/clean خرق لإعلان صفر تطوير؛ (2) قياس فقط ⇒ البايتات المقبولة = بايتات المرشح حرفياً والتركيب الحقيقي يظل ملك 18/19. يجب التصريح. وثغرة صامتة: ناقل رفض البوابات غير محدد (لا صف REJECTED يزيّف قرار المستخدم — البديل: خطأ مصنّف عبر setCleanupJobError/job_event — يجب النص عليه).
- **(ح) S5-008 جهة التصدير**: تُغلق من جهة القبول فقط — **الثغرة التصديرية منفصلة وحيّة**: `exportService.composite` يستهلك `spec.cleanBuffer ?? spec.originalBuffer` بلا أي مطابقة أبعاد (exportService.ts:253) وقماش التركيب يأخذ أبعاد الأساس (:255-257) وطبقة PSD كذلك (:326-349)؛ والمصدر القديم `work/clean/<pageId>.png` ما زال يغذي التصدير (ipc.ts:578، runtime.ts:806). إعادة البناء محظورة (Stage 08 OUT) — واجب الطور 13 ينتهي عند بوابة القبول + **توثيق صريح للبقايا بخط قياس مستقل بملكية 14/18/19**.

### القسم 3 — يجب إصلاحه قبل التجميد (مرتباً بالخطورة)
1. **[قاتل]** صيغة السجل: kind='cleanup:accept' + الفاعل في عمود actor + payload وفق model.ts:215 + inverse بذرة صف 19.
2. **[قاتل]** ناقل تقرير الفروق: مصنوع 'diff' أو تعديل عقد مدروس — لا عصراً صامتاً في note.
3. **[حرج]** حسم أساس الدمج ووجهة ناتجه: الأساس = الأصل؛ الناتج قياس فقط؛ البايتات المقبولة = المرشح؛ J8b يبقى موثقاً غير مُصلَح.
4. **[حرج]** نافذة addHistory: النقل داخل معاملة واحدة أو التوثيق نمط inherited.
5. **[حرج]** تثبيت «بصمة الصفحة» = pages.hash حرفياً.
6. **[عالٍ]** دليل لا-قبول-تلقائي البنيوي (تأكيد الحالة قبل البوابات + أمانة reviewer + فحص ساكن).
7. **[عالٍ]** حكم التجاوز في بوابة المحميّين (overrideProtect أو توثيق التحصين المقصود).
8. **[متوسط]** تثبيتات الحتمية (raw-RGBA + إصدارات + ترتيب + قناع ثنائي).
9. **[متوسط]** توثيق بقايا S5-008 جهة التصدير بقياس مستقل وملكية صريحة.
10. **[منخفض]** ناقل رفض البوابات + فحص format + تثبيت guardPx ثابتاً + جملة «differences recorded/shown row 17» + حذف استشهاد S5-007.

**الخلاصة**: المسودة سليمة العظام لكنها تحمل **خرقين قاتلين للعقد** يكسران عند التنفيذ **وغموضين حرجين** يفتحان باب فقدان العمل الصامت وسرقة نطاق الطور 14. لا تُجمَّد قبل البنود 1–5.

---

# الموجة 2 — التنفيذ

---

## O06 — محرك التركيب المحروس (حرفي)

### 1) ما كُتب بالضبط — ملفان جديدان حصراً، صفر تعديل على أي ملف آخر

| الملف | الأسطر | البنية |
|---|---|---|
| `src/shared/cleaning/composition.ts` | **470** | عقد نقي — صفر استيراد |
| `src/main/services/cleaning/composition.ts` | **1137** | المحرك فوق المخزن |

`git diff` على المتتبَّعة: **فارغ** (لم يُلمس أي ملف قائم — لا المتجر ولا المحركات الثلاثة ولا غيرها).

### الملف 1 — العقد المشترك (470 سطراً)
- **26** COMPOSITION_ENGINE_VERSION=1 — **41-45** BOUNDS={maskAlphaThreshold:128, guardPx:0, maxNeighborsReported:8} as const بترويسة توثق كل حد بمرجعه (P07/A1-1، 13-4، عقد التقرير).
- **53-70** اتحاد أكواد الرفض **السبعة عشر** موثقاً سطراً-سطراً بترتيب البوابات (الأخير COMPOSITE_IDENTITY_BROKEN backstop معلَن غير متوقع الوصول).
- **74-133** الأنواع النقية (RgbaImage · BandInput · NeighborOverlapEntry · CompositionReport بـ13 حقلاً · CompositionDiffMetrics).
- **135-175** مساعدات داخلية (ID_SEGMENT_RE، isPlainObject، isIdString، مرآة ISSUE_KINDS العشرة، الشدات الثلاث، سقف 2000).
- **178-285** buildCompositionBand — **اتحاد لا تقاطع (13-4)**: ختم scanline زوجي-فردي بنسخ حرفي معلَّق الإحالة من stampPolygon (maskOps.ts:91-115) — لا استيراد؛ مستطيل بكسلات نصف-مفتوح بقاع y+h (درس P12)؛ ثنينة alpha≥128؛ بلا أي تمدد.
- **288-375** computeCompositionDiff — بتّي 4 قنوات شاملاً alpha؛ affectedPx/outsidePx/maxChannelErr/changedBbox/bandPx + neighbors اختياري يحسب neighborOverlap مرتبة تنازلياً بالعدد ثم معجمياً بسقف 8.
- **378-410** compositeBand — ثنائي 0/1 صرف.
- **413-470** validateCompositionParams + CompositionIssueCode (5 أكواد) بترتيب فحص موثق.

### الملف 2 — المحرك (1137 سطراً)
- **1-95** ترويسة بأسلوب backgroundRestoration.ts: 8 قوانين ملزمة + فهرس الأخطاء المصنَّفة + قسم الانحرافات المعلنة (د1-د6).
- **97-118** الواردات: العقد المشترك، cleanupStore (recordCleanupReview + CleanupReviewRow)، maskEditor (getMaskDocumentState)، better-sqlite3، node:fs/path/crypto، **node:zlib**، **security/containment** (انحرافان معلنان).
- **122-236** الواجهة العمومية المجمدة حرفياً + runCompositionAccept الكامل.
- **240-303** صفوف خام بلا SELECT * + مرآة candidatePath المتجرية + sha256Hex + loudLog.
- **305-620** المفك المتزامن: توقيع/قطع (IHDR/PLTE/tRNS/IDAT/IEND)، CRC غير مُتحقَّق (موثق: كل المسارات محرَّسة بsha256 قبل الفك)، inflateSync، فك المرشحات الخمسة (Paeth)، توسيع الأنواع 0/2/3/6 بأعماق 1..16 إلى RGBA مع tRNS كامل (مقارنات 16-بت كاملة) وتمديد الرمادي الفرعي-البايت (×255/×85/×17 — مرآة libvips). Adam7 مرفوض (قيد موثق).
- **623-740** قارئات + لقطة الإعادة (مرآة buildRequestSnapshot) + التطبيعات (Math.round للمضلع رأساً والصندوق حقلاً) وsamePolygonValues/sameBoxValues.
- **742-822** loadProtectUnion — مرآة إخوة المحرك: مستندات protect بالنسخة النشطة، ترتيب حتمي، تخطٍّ صاخب لكل فشل فردي (لا رمي)، ثنينة alpha≥128.
- **824-1137** verifyInternal — البوابات 1..16 بالترتيب الملزم حرفياً + تجميع التقرير.

### 2) التواقيع النهائية كما هبطت فعلاً
(كما وردت في التكليف حرفياً — متزامنة؛ verifyCompositionCandidate قراءة فقط؛ runCompositionAccept بمعاملة واحدة: deps.writeHistory بkind='cleanup:accept' + التقرير تحت مفتاح report + inverse بpreviousAcceptedArtifactId + revision=COALESCE(MAX,0)+1 داخل المعاملة ثم recordCleanupReview كsavepoint — صفر تعديلات على cleanupStore.ts.)

### 3) البوابات كما هبطت
1→ARTIFACT_NOT_FOUND · 2→JOB_NOT_IN_REVIEW:<jobId>:<status> · 3→CANDIDATE_TAMPERED (قراءة فاشلة = غير سليم بامتياز) · 4→COMPOSITION_DECODE_FAILED · 5→COMPOSITION_FORMAT_INVALID:<mime> · 6→COMPOSITION_DIMS_MISMATCH (مفكوك/مصنوع أولاً ثم مصنوع/صفحة — لا تصغير) · 7→ANCHOR_STALE (isAbsolute/isPathInside + sha256=pages.hash) · 8→INPUT_EVOLVED · 9→REGION_NOT_FOUND ← REGION_CHANGED_AT_ACCEPT ← REGION_LOCKED · 10→MASK_VERSION_NOT_FOUND (وجود فقط لا يُشترط الحالية) ← MASK_DIMS_MISMATCH · 11→نطاق الاتحاد من لقطة الإعادة · 12→فك الأساس؛ PROTECTED_TOUCHED:<px> (رفض صارم بلا override) · 13→NEIGHBOR_LOCKED:<regionId>:<px> (أول جار متداخل بترتيب id ASC) · 14→COMPOSITION_OUT_OF_SCOPE:<px> (guardPx=0) · 15→COMPOSITE_IDENTITY_BROKEN:<firstDiffPx> (backstop) · 16→affectedPx=0 **مسموح ومسجَّل**. رفض = رمي Error('CODE:<detail>') بلا أي كتابة؛ بوابة الدخول ترمي COMPOSITION_INVALID:<code>@<field> قبل لمس القاعدة.

### 4) الانحرافات المعلنة (د1-د6)
- **د1 — استيراد node:zlib (inflateSync)**: البديل (inflate يدوي بمئات الأسطر) مخاطرة أكبر بلا مكسب؛ zlib مدمج بلا اعتماد جديد.
- **د2 — استيراد isPathInside من security/containment**: نص البوابة 7 يفرض دلالة isPathInside حرفياً؛ استيراد الوحدة الأمنية المدققة أفضل من تكرار منطق أمني يدوياً.
- **د3 — المفك المتزامن بدل sharp (قانون 8)**: التواقيع المجمدة لا تقبل وعوداً؛ العبرة للسلوك المرصود. أصل غير PNG يُرفض عند بوابة 12 بCOMPOSITION_DECODE_FAILED:<pageId> — إعادة استعمال معلَنة لكود البوابة 4 (الاتحاد المغلق يمنع كوداً مستقلاً) — إنفاذ قيد «الأصل PNG فقط هذا الطور».
- **د4 — تعداد جيران القفل بid ASC وحده**: جدول regions في المخطط v3 بلا عمود created_at — «created_at ASC, id ASC» يستحيل نصاً.
- **د5 — استعلام المقبول السابق أُغلق بORDER BY … LIMIT 1**: نص العقد أعطى WHERE فقط؛ الإغلاق الحتمي تعزيز.
- **د6 — مقارنات البصمات تُسوى toLowerCase**: مرآة حرفية لسلوك المرساة عند الإخوة.

### 5) التفسيرات المادية (معلنة للشفافية)
(1) neighbors? الاختياري في computeCompositionDiff؛ protectOverlapPx تعاد صفراً من الدالة النقية ويملؤها المحرك. (2) بوابة 9 تطبّق Math.round على الجانبين. (3) بوابة 11 مصدرها لقطة الإعادة وحدها. (4) «البوابة 13» في نص التكليف = بوابة الخروج 14 منطقياً. (5) مصادبات دفاعية: مهمة مفقودة⇒JOB_NOT_IN_REVIEW:MISSING؛ صفحة مفقودة⇒ANCHOR_STALE؛ لقطة غير قابلة للإعادة⇒REGION_CHANGED_AT_ACCEPT. (6) حماية unloadable وجار غير قابل للقراءة = تخطٍّ بسطر صاخب لا رفض. (7) خريطة الفروق مكرَّرة بين بوابات المحرك والدالة النقية — تقسيم حتمي فرضه تجميد التوقيع.

### 6) أسطر البوابات الذاتية
tsc المزدوج صفر · eslint صفر أخطاء/تحذيرات (لا any البتة) · git diff فارغ · عزل المحرك: صفر استيراد/استدعاء للمحركات الثلاث · wc: 470+1137.

---

## O07 — المجموعة والتوأم والمولّدات (حرفي)

### 1) الملفات الأربعة (جديدة حصراً)
| الملف | أسطر | الدور |
|---|---|---|
| `scripts/gen-composition-corpus.mjs` | 808 | مولّد المجموعة: 16 حالة CP-01..CP-16 |
| `tests/helpers/compositionZones.ts` | 248 | التوأم القياسي (TS نقي) |
| `scripts/gen-composition-golden.mjs` | 810 | مولّد الذهب ضد runCompositionAccept الحي |
| `scripts/composition-evidence.mjs` | 602 | مولّد الدليل البصري |

### 2) جدول الحالات الست عشرة (الأعداد التحليلية محسوبة يدوياً)
اللوحة 320×240؛ خارج (232,232,232)، داخل (140,140,140)، تغيير (40,90,200) → maxChannelErr=100. المنطقة القياسية Z=(40,30,120,80) بختم [[40,30],[159,30],[159,110],[40,110]] (قاع y+h).

| # | المعرف | السيناريو | المتوقع | affectedPx (يدوي) | bandPx |
|---|---|---|---|---|---|
| 01 | CP-01 | polygon+bbox، التغيير داخل المضلع حصراً | accept | **9600** | 9600 |
| 02 | CP-02 | bbox-only (polygon=NULL) | accept | **9600** | 9600 |
| 03 | CP-03 | قناع نسخة بمنحدر 32/64/96/128/255؛ الثنينة ≥128 = d≥3 | accept | **5684**=98×58 | 9600 (الاتحاد يبتلع الجسم 104×64=6656) |
| 04 | CP-04 | مرشح نسخة بايتية من الأساس (identity) | accept، affectedPx=0 | **0** | 9600 |
| 05 | CP-05 | بكسل واحد (10,10) خارج النطاق | refuse COMPOSITION_OUT_OF_SCOPE | التغيير الفعلي 1px | — |
| 06 | CP-06 | مرشح 319×240 | refuse COMPOSITION_DIMS_MISMATCH | الأبعاد هي العيب | — |
| 07 | CP-07 | regionId بلا صف منطقة (ghost) | refuse REGION_NOT_FOUND | 9600px فعلي | — |
| 08 | CP-08 | اللقطة أصلية؛ الصف نُقل +7px | refuse REGION_CHANGED_AT_ACCEPT | 9600px فعلي | — |
| 09 | CP-09 | locked=1 | refuse REGION_LOCKED | 9600px فعلي | — |
| 10 | CP-10 | قناع protect (النصف الأيسر 60×80) يقطع التغيير | refuse PROTECTED_TOUCHED (4800px) | 9600px فعلي | — |
| 11 | CP-11 | جار مقفل (100,70,80,60) يتقاطع | refuse NEIGHBOR_LOCKED (60×40=**2400**px) | 9600px فعلي | — |
| 12 | CP-12 | inputHash تجاوز ثابت ≠ pages.hash | refuse INPUT_EVOLVED | 9600px فعلي | — |
| 13 | CP-13 | PNG يُبتر عند floor(len/2) | refuse COMPOSITION_DECODE_FAILED | بتور فعلي | — |
| 14 | CP-14 | الملف سليم؛ صف القاعدة sha مقلوب الخانة الأولى | refuse CANDIDATE_TAMPERED | 9600px فعلي | — |
| 15 | CP-15 | منطقتان منفصلتان؛ مرشحان؛ الثاني يزيح الأول | accept+accept (الأول **9600**، الثاني **6000**=100×60) | | 9600/6000 |
| 16 | CP-16 | المهمة تُترك CANDIDATE | refuse JOB_NOT_IN_REVIEW | 9600px فعلي | — |

التعداد المجمد: 16 حالة / 17 نداءً = 6 accept + 11 refuse.

### 3) مخرجات الفحوص (حرفياً)
node --check الثلاثة + استخراج نصَّي EVAL_BODY وفحصهما (GOLDEN_BODY_OK/EVIDENCE_BODY_OK) · tsc المشروع صفر · التوأم tsc مستقلاً بعلمٍ مكافئة (انحراف معلَن: tests/helpers ليس في include — فُحص بأمر مستقل) + eslint التوأم صفر · **تشغيل المولّد**: CORPUS OK — 16/17 (6+11) بكل الحرّاس وإعادة توليد كاملة بتّياً مطابقة (diff -r) · اختبار دخان للتوأم عبر tsx: أعاد حرفياً أرقام المجموعة (ختم 9600، ثنينة 5684، CP-01 {9600/0/(40,30,120,80)/100}، CP-15#2 {6000/0}، CP-05 {1/1}) وفشل صاخب عند طول خاطئ.

### 4) القرارات التصميمية المعلنة (الملخص)
امتدادات البيان (region.ghost/regionRowShiftPx/neighbor/candidateW-H/candidateTruncated/candidateShaTampered/followUp/bounds/engineVersion/palette) · CP-08 اللقطة أصلية والصف هو المنقول · CP-12 التجاوز على input_hash (وسجل المهمة imageHash = بصمة الصفحة — تحقق قراءة-فقط ضد O06 أكّد ANCHOR_STALE=ملف مقابل pages.hash وINPUT_EVOLVED=input_hash≠pages.hash) · CP-13/14 البتور بصمته في البيان (فلا TAMPERED) والتحوير في CP-14 في الصف · القناع kind='clean' بالألفا حصراً (RGB=255 مرآة maskToPng) والحماية kind='protect' · المهمات intent='background-restoration'/method='traditional' (الاتحادان المجمدان بلا عضو composition) واللقطة مسطَّحة مطابقة لparseRequestSnapshot في O06 · **identityProven صُحِّح إلى دلالة العقد الهابط بعد قراءة-فقط لملفات O06 المتوازية** · حتمية الذهب: المعرفات لا تدخل الناتج، previousAccepted يُطبع كرمز 'first'، ts/revision في القاعدة فقط · سجل الرفض: بصمة ملف القاعدة + شجرة ملفات المشروع + بصمة بايتات ملف المرشح (candidateFileSha256 بجانب RGBA) · CP-15 وظيفياً: مرشحان يستلزمان مهمتين (write-once) والتحقق الثاني ضد ملف الصفحة (العطلة لا تتغير — التركيب غير إتلافي) · **الذهب والدليل لم يُشغَّلا من الوكيل — لحظة الحقيقة ملك المنسّق**.

### 5) التحقق الصامت ضد محرك O06 (قراءة-فقط — للتوثيق)
تطابقت كل الاصطلاحات: بوابة 2 تقرأ حالة المهمة، بوابة 3 تقارن sha الصف ببايتات candidates/<jobId>/<pageId>.png، البوابات 6/8/9/12/13/14/16 كلها تطابق بناء الحالات حرفياً، الرفض Error('CODE:detail')، writeHistory يُنادى داخل معاملة المحرك ببذرة {pageId, kind:'cleanup:accept', payload, inverse, label, actor, ts, revision}، samePolygonValues(null,null)=true (فيمر CP-02)، والنطاق يُبنى من لقطة الطلب — كما في التوأم والمولّد حرفياً.

---

# الموجة 3 — الاختبارات

---

## P08 — اختبارات العقد والقلب (حرفي)

### التسليم
ملفان جديدان حصراً، لا ملف آخر مُمسّ، لا شبكة (خنّاق fetch مسلَّح في core قبل أول it ومقفول التأكيد في afterAll):
- `tests/unit/cleaning-composition-contract.test.ts` — 659 سطراً
- `tests/unit/cleaning-composition-core.test.ts` — 766 سطراً

### العدّة اليدوية الصادقة (بمطابقة it( الفعلية)
| الملف | المطلوبة | الفعلية |
|---|---|---|
| contract | ~30 | **28** |
| core | ~16 | **18** |
| المجموع | ~46 | **46** |

### البوابات الذاتية (حرفياً)
vitest للملفين: Test Files 2 passed (2) / Tests 46 passed (46) · tsc صفر · eslint صفر أخطاء وصفر تحذيرات (الملاحظة الوحيدة MODULE_TYPELESS_PACKAGE_JSON البيئية عن eslint.config.js).

### الأنماط المنقولة (الملخص)
من background-contract: بنية الأقسام (:152-185) · issueOf/accept (:58-72) · تثبيت الاتحادات زمن-التصريف Equal<>/ExpectTrue<> (:80-101) · مسح المصدر للعضوية والعدد (:244) · صفر-الاستيراد (:796-801). من traditional-contract (P10): العربية في العناوين. من gen-composition-golden (220-420): قلب تجهيز core (schema.sql حرفياً في mkdtemp، INSERTات بأعلام البيان، insertMaskDocument/insertMaskVersion، insertCleanupJob بلقطة الإرسال، الدورة القانونية، treeFingerprint). من background-core: الخناق (:52-66).

### الغطاء (الملخص)
**contract (28)**: تجميد BOUNDS والإصدار · الاتحادان (17+5) زمن-تصريف ومسحاً · المدقق بكل مساراته وترتيبه وحدوده الشاملة (2000/2001) · بنّاء النطاق: **درس P12 بالاتجاهين** (قاع y+h يختم 160=w×h بالضبط ومطابقة بتّية لنطاق المستطيل؛ قاع y+h−1 يسقط الصف 13 حصراً = 20 بكسلاً)، الاتحاد لا التقاطع (مثلث رأسه فوق الصندوق: 96+24=120)، ثنينة 127-خارج/128-داخل، نصف-المفتوح بfloor/ceil، المعدوم⇒أصفار، الفشل الصاخب DIMS/BBOX/POLYGON/MASK_DIMS بأسبقية DIMS، دون-3 تجاهل، الحتمية · الفرق: الألفا الفردية تغييراً، الجيران (تنازلي ثم معجمي، سقف 8، إسقاط الصفري)، الرمي الصاخب · الدمج: هوية السلامة بالاتجاهين · مسح الاستيراد الصفري.
**core (18)**: كل بوابة برسالتها الحرفية (JOB_NOT_IN_REVIEW:job-cp-16:CANDIDATE · PROTECTED_TOUCHED:4800 · NEIGHBOR_LOCKED:rg-cp-11-n:2400 · COMPOSITION_OUT_OF_SCOPE:1 …) · الترتيب الملزم (DECODE قبل FORMAT؛ DIMS قبل OUT_OF_SCOPE) · الرفض صفر كتابة (بصمة db+شجرة قبل≡بعد) · قبول CP-01 كامل (تقرير مقيس + مقبول ≡ مرشح + صفّا مراجعة/تاريخ بpayload.report وinverse.previousAcceptedArtifactId) · CP-04 الوهمي (أثر صفري) · CP-15 نداءان (إزاحة وpreviousAccepted) · verify-parity بالاتجاهين · COMPOSITION_INVALID قبل أي لمس قاعدة.

### الانحرافات المعلنة (11 — الملخص)
عناوين hybrid بأسلوب P10 · CANDIDATE_TAMPERED بقلب بايت على القرص (طلب التكليف) مقابل قلب عمود البيان — كلاهما البوابة 3 · MASK_DIMS بأصل cp-06 الحقيقي · تغطية الفحصين الفرعيين للبوابة 6 · الأرقام 4800/2400/100/1 مقيسة من ملفات المجموعة بفك مسبق ثم مثبتة كرسائل حرفية · مشاريع mkdtemp فردية بنمط المولّد (لا makeContext) · historyWriterFor بمعرفات ترتيبية مشتركة · تحميل البيان طبيعّ الغائب · tripwire بصمة الصفحة داخل setupCase · العدّة 28+18=46 · التوأم لم يُستورد في هذين الملفين (عينات يدوية بأسلوب عائلة الخلفية).

---

## P09 — اختبارات المسارات والذهب (حرفي)

### الملفان الجديدان
`tests/unit/cleaning-composition-store-path.test.ts` — 1063 سطراً · `tests/unit/cleaning-composition-golden.test.ts` — 840 سطراً. العدّة الفعلية: store-path **24** + golden **7** = **31** ✅ أخضر كاملاً (Duration 2.95s).

### الأنماط المنقولة (الملخص)
من store-path العائلة: الخناق+العدّاد (:285-291) + الاستفزاز الختامي (:1372-1383) · makeContext/الاستيراد/المراساة (:293-326) · insertRegion (:169-183) · بصمات الأصول (:340-344) · نافذة الزناد (:565-603) — ممتدة بزند `AFTER UPDATE … WHEN NEW.status='REVIEW_REQUIRED'` لسباقات وقت الترقية · قانون المرشّحين (:997-1011) · إعادة التنفيذ (:1297-1308) · الإزاحة J8b (:1313-1367) · المسح الساكن (:111-113, 636-641) · **صفحات العطلة BG-01/BG-02/BG-20 من مجموعة عطلة P12 (كلها flat-fill مؤكدة بالبيان) — مرشحون حقيقيون من المحرك الحي حصراً**.
من الذهبي والمولّد: التأسيس الحي (222-475) · البصمات/treeFingerprint/الرفض ثنائي الاتجاه (:346-415, 578-682) · اللدغات (:693-737) · recomputeOnce بكاش + collectMismatches + flipHexByte (الأخ الذهبي :242-250, 354-393, 422-424) · **إعادة العد الداخلية عبر التوأم compositionZones (اتساق المرايا: مولّد/توأم/محرك/ذهبي)**.

### ما تثبته الاختبارات (الملخص)
المسار السعيد عبر **runBackgroundRestoration الحي** (9 نداءات محرك حي): مقبول ≡ مرشح بتّياً + صف ACCEPTED بaccepted_at + مراجعة بقراري/reason/issues + سجل history بkind='cleanup:accept' وpayload={kind,jobId,artifactId,report} وinverse + مهمة ACCEPTED + **الأصل لم يُمسّ** · الإزاحة J8b (منطقتا BG-02: الأول superseded_by=الثاني، حيّ واحد، previousAccepted=الأول) · إعادة التنفيذ مهمة جديدة · TOCTOU القفل بزنادين حقيقيين + الهندسة بزند الترقية · رفض بلا أثر ثم إصلاح فقبول · قانون المرشّحين (صفر ACCEPTED قبل مراجعة + لا أيتام) · لا ترقية عبر المحرك (CANDIDATE ⇒ JOB_NOT_IN_REVIEW والحالة بقيت) · الحقنة عدّاد (6 ناجحات، صفر عند الرفض) · **الذرّية ببرهنين**: حقنة رامية بعد إدراج صفها ⇒ تراجع كلي؛ وزند RAISE(ABORT) على إدراج المراجعة يفجّر معاملة المتجر داخل الخارجية فيتراجع صف التاريخ (برهان savepoint بالاتجاهين) ثم قبول تعافٍ · الختام: الخناق صفر + الأصول بصمات البيان + لا حطام .tmp · المسح الساكن: لا استيراد/استدعاء للمحركات الثلاث ولا setCleanupJobStatus إطلاقاً.
**golden**: العدّ والتعداد (16/17/6/11) والترتيب وتطابق outcome/code مع البيان حرفياً + الإصدارات + كل البصمات سداسية 64 + سلسلة المجموعة (قرص=بيان) + إعادة الحية للثلاث التمثيلية (CP-01/CP-05/CP-15 بنداءيها) حقلاً-حقلاً (بصمة المقبول ≡ المرشح، recount بالتوأم، previousAccepted='first'، الإزاحة، الرفض ثنائي الاتجاه) + 4 لدغات طفر تشتعل + قراءتان متطابقتان.

### الانحرافات المعلنة (د1-د6)
- **د1 — زندا TOCTOU القفل بدل زند واحد**: الإعداد الحرفي المقترح ينتج REGION_CHANGED_AT_ACCEPT (البوابة 9 تقارن lockEqual قبل فحص القفل)؛ للحصول على REGION_LOCKED بزناد حقيقي: بذرة AFTER INSERT ON cleanup_jobs تفتح القفل بين قراءة اللقطة وقراءة التنفيذ ثم زند الترقية يعيد القفل ⇒ lockEqual متحقق وliveLocked ⇒ REGION_LOCKED. السباقان حقيقيان.
- **د2 — كود رفض السيناريو 6**: قفل ما بعد اللقطة يلتقطه حارس الثبات كREGION_CHANGED_AT_ACCEPT (سلوك المحرك الفعلي)؛ فك القفل يعيد التطابق فينجح القبول — التدفق محفوظ.
- **د3 — إعادة العد عبر التوأم** بدل نسخ رياضيات المولّد (اختُبرت: تطابق).
- **د4 — لدغة affectedPx**: رقم لا بصمة — نفذت بالطريقتين (+1 وflipHexByte على acceptedRgbaSha256) — كلتاهما تشتعل.
- **د5 — BG-20 للصفحة الثالثة** (الاستيراد يكرّر بالبصمة — bg-01 ثانية كان سيُرفض).
- **د6 — collectMismatches يقارن نداءات الحالات المعاد حسابها** (الثلاث التمثيلية)؛ جرد الـ17 كاملاً تسنده بوابة الشكل G1 مقابل البيان.

---

# الموجة 4 — العدائي والبطارية

---

## Q10 — المهاجِم الختامي (حرفي — مع توثيق موت القناة الأولى)

### 1) حالة التسليم
الملف `tests/unit/cleaning-composition-adversarial.test.ts` (2431 سطراً، **20 اختباراً**: A1=2، A2=3، A3=3، A4=10، A5=1، A6=1) **كان موجوداً في شجرة العمل من محاولة القناة السابقة الميتة لهذه المهمة نفسها** (كل ملفات الطور 13 غير متتبعة). في هذا التجديد النهائي **دققته كاملاً ضد نص المهمة ولم أعدّل أي بايت** (قراءة + تشغيل حصراً) — الملف أخضر على البوابات الأربع كما هو. لا any إطلاقاً (grep: صفر)، العناوين عربية، لا اعتمادات جديدة.
*(ملاحظة المنسّق: قناة Q10 الأولى انقطعت بمهلة سياق الوكيل بعد هبوط الملف — نفس نمط I06/K07 الموثق؛ لا تلفيق — الملف وُجد مكتملاً ودُقّق ببصمة صفر تعديلات.)*

### 2) بنية الملف
- **A1 الضباب الشمولي**: 320 تكراراً بmulberry32 مبذور SEED_MAIN=20261113، لوحة 96×80، مشروع mkdtemp حقيقي لكل تكرار (schema.sql حرفياً + الدورة القانونية). المحاور: مضلع 3-8 رؤوس/bbox-only/bbox كسري/منطقة مقفلة/قناع نسخة/حماية متقاطعة/جار مقفل متداخل/أبعاد كاذبة/بصمة محرفة/تغييرات ألفا-فقط/موضع التغيير (داخل/خارج/مماس داخلاً وخارجاً/نقطة/لوحة كاملة) مولَّد من هندسة النطاق بالتوأم. الخصائص (أ)-(ز) كلها مسندة: **عرّافة توأم** تحسب الكود+التفصيل أو التقرير الكامل بترتيب البوابات وتطابق بتّياً؛ الرفض صفر كتابة (بصمة DB+شجرة)؛ القبول ⇒ مقبول≡مرشح بايت-ببايت + outsidePx=0 + identityProven + صفا مراجعة وتاريخ kind='cleanup:accept'؛ كل سابع (45 إعادة) إعادة حتمية بنسخ عميقة فوق مشروع جديد؛ سجل انتهاكات سقف 25 + عدّادات محاور.
- **A2 التزامن**: pair فوق صفحتين، triple فوق صفحة واحدة بثلاثة أدوار، وزوج على نفس (page,role) — الكل Promise.all يستقر، حيّ ACCEPTED واحد حصراً مع سلسلة superseded_by، لا حطام .tmp.
- **A3 المسح الساكن**: لا feather/blur/edge-blend/gaussian، لا أثر للمحركات الثلاث، لا setCleanupJobStatus، صفر شبكة، Date.now مرة واحدة بالضبط، لا Math.random، وallowlist حرفي: مواضع refuse('…') ≡ اتحاد السبعة عشر بالضبط.
- **A4 القنابل**: IHDR بأبعاد هائلة، IDAT مبتور، مرشح مجهول 5، Adam7 ⇒ رفض مصنَّف؛ **برهان المفك المتزامن**: رمادي 1-بت + لوح 2-بت+tRNS أقصر من الجدول + RGB 16-بت، مبنية بsharp، فك المحرك ≡ فك sharp بتّياً؛ قنابل صفوف المتجر العشر؛ صدق تفاصيل العدّ (12/12/5 تحليلياً)؛ وذرّية القبول بحقنة writeHistory رامية ⇒ تراجع كامل.
- **A5 tripwire**: القيم الثلاث الحرفية (128/0/8) بالمسح الساكن خاماً ومنزوعاً + بالتشغيل + تطابق التوأم مع العقد.
- **A6 الخناق**: fetch ما زال يرمي ZERO-NETWORK والعدّاد صفر.

### 3) عدّادات التغطية (حرفياً من مخرجات A1)
`[Q10-A1] 320 تكراراً (+45 إعادة حتمية): قبول=87 رفض=233`
الأكواد: `{"REGION_LOCKED":30,"PROTECTED_TOUCHED":17,"COMPOSITION_DIMS_MISMATCH":31,"COMPOSITION_OUT_OF_SCOPE":87,"CANDIDATE_TAMPERED":52,"NEIGHBOR_LOCKED":16}` — الأكواد الستة التي تضمنها محاور الضباب اشتعلت كلها ≥ مرة، والقبول > 0.
المحاور كلها > 0: polygonMode=197, bboxOnly=123, fractionalBBox=66, lockedRegion=34, copyMask=64, protectDoc=76, protectIntersecting=33, neighborLocked=63, neighborOverlapping=30, dimsLie=40, tampered=52, alphaOnlyChanges=206, inside=132, tangent-in=28, point-in=24, tangent-out=33, outside=56, point-out=15, full=32.
بقية الاتحاد (11 كوداً) مغطاة حتمياً في مسبارات A4 المنفردة؛ COMPOSITE_IDENTITY_BROKEN هو الbackstop المعلَن غير المتوقع الوصول، مثبت بنيوياً في allowlist مواضع refuse (A3) كغير مشتعل.

### 4) البطارية الكاملة وحساب الأساس
```
 Test Files  147 passed (147)
      Tests  2210 passed | 1 skipped (2211)
   Duration  102.25s
```
الحساب: الأساس 142 ملفاً/2114 + إخوة التركيب 4 ملفات = **77 اختباراً** (تحقق بتشغيلها منفردة: Test Files 4 passed (4) / Tests 77 passed (77)) + ملفي (20) ⇒ **147/2211** — مطابقة حرفياً.

### 5) البوابات (حرفياً)
vitest الملف: 20/20 أخضر (5.21s) · tsc صفر · eslint صفر (خروج 0) · البطارية أعلاه.

### 6) الانحرافات
1. **طبيعة التجديد**: الملف وُجد مكتملاً أخضر من القناة السابقة؛ تدخل التجديد = تدقيق كامل ضد المواصفة + تشغيل البوابات الأربع، **بصفر تعديلات**.
2. حالة اللوح في برهان المفك: **لوح 2-بت + tRNS أقصر من جدول اللوح** (أشد غرابة من المطلوبة وتغطيها)؛ الحالتان الأخريان حرفيتان.
3. «كل كود رئيسي ≥ مرة» فُسرت بالأكواد الستة التي تضمنها محاور الضباب المطلوبة نصاً؛ البقية مسبارات A4 حتمية — أوثق وأرخص.

---

# خاتمة الأرشيف — التحقق المركزي (قلم المنسّق)

قرأ المنسّق بعينيه سطراً-سطراً: العقد (470س) والمحرك (1138س) كاملين قبل أول تشغيل للذهب، وكل ادعاءات N01-N05 الحاملة (STATUS_TRANSITIONS، CleanupCommandKind/Inverse، ISSUE_KINDS، validateCleanupHistoryEntry، addHistory، stampPolygon، تخزين المرشح في محرك حي، ثغرة exportService:253)، وقبّل انحرافات O06 الستة وP08/P09/Q10 كلها بعد تدقيقها. لحظة الحقيقة (التشغيل الأول للذهب) اصطادت أربع انزياحات في تجهيز المولّدات (قفزة الحالة · followUp غير المعلن · تداخل التوقعات · تصادم معرف التاريخ) وقُيّدت الجذرياً — البوابة القاسية فرضت اتساق المحرك والمجموعة والذهب (تراث TR-07/10-24). البوابات الختامية بيد المنسّق وحده: dual tsc 0/0 · lint **0/213 (دلتا صفر — بعد إزالة تعيين ميت واحد بسابقة unionCover/tSeries)** · build ✓ · **147 ملفاً / 2211 اختباراً (2210 ناجح + تخطٍّ موروث) = الأساس 2114 + 97 بالضبط** · إعادة توليد المجموعة+الذهب بتّية المستقرة · صفر أسرار · صفر عناصر نائبة · الالتزام موحد واحد.



