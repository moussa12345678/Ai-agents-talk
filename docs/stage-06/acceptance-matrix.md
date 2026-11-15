# STAGE 06 — ACCEPTANCE MATRIX (Definition of Done)

**ZENITH AI MANGA STUDIO — Autonomous Agent & Quality Loop (Stage 6 of 8)** · تجمّد في Phase 01 قبل التنفيذ. مفردات الأحكام (موروثة): PASSED · PASSED WITH DOCUMENTED LIMITATIONS · BLOCKED · FAILED. المصفوفة تُحدَّث عند كل هبوط فازة (الحالة النهائية عند Phase 22).

| # | المعيار | طريقة التحقق | الدليل | الحالة |
|---|---|---|---|---|
| 1 | Stage-05 acceptance verified | PR#5 مدموج + تقرير المرحلة النهائي | git + `../stage-05/STAGE_05_AI_CLEANING_FINAL_REPORT.md` | **PASSED** (دخلت مدموجة `2d3113f`) |
| 2 | Baseline frozen | وسم + عدّ بطارية الأساس | `audit/repository-baseline.md` | **PASSED** (Phase 01: 173/2661+1skip مقيسة) |
| 3 | Opening analysis wave (6 agents) | أرشيف الموجة الافتتاحية | `agents/phase-01-reports.md` | **PASSED** (Phase 01 — ستة وكلاء W1-A..F) |
| 4 | Requirements frozen pre-implementation | وثيقة التجميد بالقوانين L1-L14 والمتطلبات الـ25 | `requirements-freeze.md` | **PASSED** (Phase 01) |
| 5 | S5-002 residue CONTAINED (D9-ب) | انحدار أمني: خارج-الجذر/symlink/نسبي/مفقود + حارس grep معماري | اختبارات `egress-translation-pipeline-*` | **PASSED** (Phase 02 · تحكيم 02-1 + موجة تدقيق V02-1..6: 16 اختباراً — انحدار الأنبوب 4 + الوكيل 6 + الحارس 2 + PATH_FORBIDDEN 4 + تثبيت منقولب — البطارية 177/2677+1skip) |
| 6 | Per-page failure isolation | فشل مزروع في صفحة K ⇒ إنهاء + N-1 سليمة | تكامل عزل الصفحات | **PASSED** (Phase 03 · FR-T6-001 — `pipeline-page-isolation` 6 اختبارات: عزل K من 5 ⇒ completed-with-failures + 4 مصدّرة + حدث page-failed بالسبب + الأصول بالبايت؛ كل-الفشل ⇒ failed صادقة؛ إعادة فصل مكتمل ⇒ no-op موثّق؛ التعافي: الفاشلة وحدها تُعالج والمصدّرة تُتخطى؛ الصفحة الشبح ⇒ PAGE_NOT_FOUND مصنفة مع شاهد إزالة التكرار؛ ونافذة حارس export (حذف بين qc والتصدير) + `egress-…-isolated` رفض أمني معزول — plumbing فوق mock موسوماً، قاعدة 20) |
| 7 | Crash resumability (idempotent steps) | SIGKILL حقيقي + استئناف ⇒ صفر ازدواج | اختبار انهيار-استئناف | **PASSED** (Phase 03 · FR-T6-002 — `pipeline-crash-resume` ثلاثة اختبارات: ابنة vite-SSR تُقتل SIGKILL وسط ترجمة الصفحة 3 من 4 ⇒ مسح إقلاعي interrupted (S6-J مغلق) + استئناف بصفر ازدواج صفوف (ocr 12 لا 24 · ترجمات 12 لا 18 · سياق 4 لا 8) + اكتمال التصدير — S6-H مغلق بحد كلفة موثق؛ ومسح الحالات الحية الأربع مع دبوس توصيل ipc؛ وسقف listJobs-100 (105 صفوف) — + تحصين الجلسة 25 (S6-AA): سباق المهمتين المتزامنتين مُسدّ بإدراج ذرّي مشروط بشاهد سباق مقيس بطفرته واختبار حفظ دلالة المرفوض — plumbing فوق mock موسوماً، قاعدة 20) |
| 8 | Live supervision (stop/skip/resume) | مزود بطيء + stop منتصفاً بدقة صفحة | اختبار إشراف | **PASSED** (Phase 04 · FR-T6-003 — بطارية `agent-live-supervision` 11 اختباراً فوق الوكيل والأنبوب الحقيقيين: stop منتصف مزود بطيء ⇒ توقف بدقة صفحة (رقم الملاحظة = المخزّن = التقدم بالبت) + حالة cancelled + الفصل الآخر لا يُمس؛ jobId مكشوف عند البدء (hook onJobId) وcurrentJobId حي قبل الاكتمال؛ pause/resume/skip فوق مهمة حية (تتجمد paused ثم تكتمل وqc متخطاة)؛ حارس أمر واحد (busy) بمبرهن طفرة على دوس finally القديم (W12-A/4أ)؛ حارس تداخل الأوامر؛ فخ V03-1/م4 (AwaitingUser الصفحي) مُغلق بعزل صفحي — مبرهن طفرة مزدوج — plumbing فوق mock موسوماً، قاعدة 20) |
| 9 | Correct chapter targeting + honest progress | مشروع متعدد الفصول + التقاط 2/5 | اختبار استهداف/تقدم | **PASSED** (Phase 04 · FR-T6-003/004 — الاستهداف: اللوحة تمرر فصل الصفحة المعروضة (اختبار واجهة 4) والوكيل بلا أي وصول لجدول chapters والأنبوب يرفض CHAPTER_TARGET_REQUIRED قبل أي كلفة (حتى pageIds فارغة) وحارس معماري ثابت؛ شاهد متعدد الفصول: الفصل الأول صفر مناطق/OCR/ترجمات/كتل (JOIN مباشر). التقدم: التقاط {0,5}/{1,5}/{2/5} و{5,5} في دفق الحالة + فشل جزئي {4,5} (الفاشلة لا تُحتسب) + editing {2,2} + retry-page {1,1} + no-op {0,0} بحدث موثق + مقام ابتدائي للحلقتين مدبوس بمبرهني طفرة (W13-B) — خلية «تقدم التشغيل» بتفسير مقام موثق) |
| 10 | Mode B chapter completes; cleanup pre-refused | تشغيل افتراضي يكتمل؛ cleanup يُرفض بصفر كلفة | اختبار Mode B | **PASSED** (Phase 04 · FR-T6-006 — `pipeline-mode-b-cleanup` 4 اختبارات: افتراضي 3 صفحات ⇒ completed + تصدير كامل؛ cleanup (المساران موحدان) ⇒ رفض مصنّف CLEANUP_WRITE_EXTINGUISHED عند مدخل run + **صفر نداءات بوابة + صفر مهام + صفر أحداث + لا work/clean**؛ مسار الوكيل فوق الأنبوب الحقيقي يكتمل (runCleanup:false دائماً) + no-op فصل مصدّر {0,0}؛ أرضيات p23 الأربع جرت بقانون الفازة الموثق داخل الملف — حد الرفض الفعلي مثبت بالطفرة عند أول persist لصف jobs (W13-D) — plumbing فوق mock موسوماً، قاعدة 20) |
| 11 | Autonomy levels behavioral (L0-L4) | مصفوفة معلمية × 5 مستويات + سجل قرارات | بطارية autonomy-levels | NOT STARTED (FR-T6-015 · Phase 05) |
| 12 | Never-set invariants hold at EVERY level | جدول الثوابت × كل مستوى (أصل/ميزانية/خروج/موافقة/أقفال/مفاتيح) | بطارية معلمية | NOT STARTED (FR-T6-015 · Phase 05) |
| 13 | Chapter budget fail-closed + aggregated | سقف مشترك عبر مهام N صفحات؛ null ⇒ رفض بصفر شبكة | chapter-budget tests | NOT STARTED (FR-T6-016 · Phase 06) |
| 14 | Unified review queue persisted (migration v5) | كل المنتجين + إعادة تشغيل + dedup | اختبارات الطابور | NOT STARTED (FR-T6-010 · Phase 07) |
| 15 | Queue channels contract (cleanupChannels pattern) | محققات مصنَّفة قبل الخدمة | عقد القنوات | NOT STARTED (FR-T6-011 · Phase 07) |
| 16 | Queue UI + no dangling items + retry suggestions | واجهة + ORPHANED + عداد محاولات مثابر | اختبارات واجهة/يتيم | NOT STARTED (FR-T6-012/13/14 · Phase 08) |
| 17 | Deterministic local INSPECT (zero cloud) | جاسوس بوابة=0 + عيوب مزروعة تُكتشف | بطارية الفحص المحلي | NOT STARTED (FR-T6-007 · Phase 09) |
| 18 | Bounded INSPECT→CORRECT loop | فاحص فاشل دائماً ⇒ ≤سقف + طابور + أصول بالبايت | بطارية الحلقة العدوانية | NOT STARTED (FR-T6-008/9 · Phase 10) |
| 19 | Vacuous-inspection ban | mock items:[] لا يُنتج passed أبداً | اختبار الحظر | NOT STARTED (L4 · Phase 10) |
| 20 | **Acceptance Test 1** — تشغيل فصل Mode A كامل ذاتياً (كرسي الفصل) | الحلقة الحقيقية + شبكة أحكام | حصانة كرسي Mode A | NOT STARTED (FR-T6-21/22 · Phase 11-12) |
| 21 | **Acceptance Test 2** — فصل Mode B ذاتياً (plumbing موسوم mock) | الحلقة الحقيقية + موسمية القاعدة 20 | حصانة كرسي Mode B | NOT STARTED (Phase 13) |
| 22 | **Acceptance Tests 3-8** — الإشراف/التخطي/القفل/الاستئناف/الحالة الحية/لوحة الوكيل | سيناريوهات إشراف حية فوق الكرسي | حصانة الإشراف | NOT STARTED (Phase 12-13) |
| 23 | **Acceptance Tests 9-13** — الحلقة: عيب مزروع⇒اكتشاف⇒تصحيح⇒سقف⇒طابور + لا-إنذار-كاذب | حقن عيوب الكرسي | بطارية الحلقة فوق الكرسي | NOT STARTED (Phase 12-13) |
| 24 | **Acceptance Test 14** — أوامر طبيعية آمنة (اتحاد مغلق + حاقن معقم) | عدواني أوامر LLM | بطارية الأوامر | NOT STARTED (FR-T6-17 · Phase 14) |
| 25 | **Acceptance Test 15** — مستويات الاستقلالية تغيّر الموافقات | نفس الأمر عند L0/L1/L2/L3 يختلف | مصفوفة المستويات | NOT STARTED (Phase 05+12) |
| 26 | **Acceptance Tests 16-19** — الذاكرة: قرار مقبول لا يُغيَّر + ترقية/تناقض/تثبيت/عزل | متواليات ذاكرة كاملة | بطارية الذاكرة | NOT STARTED (FR-T6-18/19/20 · Phase 15-16) |
| 27 | **Acceptance Test 20** — تقرير قياس فصل كامل (شبكة لكل صفحة + لا-توسطن + قياس كشف موسوم) | مساواة الشبكة بالمبيّن + كاناري الفشل الواحد | تقرير القياس | NOT STARTED (FR-T6-23/24 · Phase 11) |
| 28 | Agent-run invariants (originals/zero-network/determinism) | مسح نهائي بمرآة المرحلة 5 + تشغيلان متطابقان bitwise | بطارية الثوابت | NOT STARTED (Phase 17) |
| 29 | Full integration (loop+queue+memory+levels at decision points) | تكامل شامل فوق الكرسي | اختبار التكامل | NOT STARTED (Phase 17) |
| 30 | Adversarial/security wave (owner protocol: 5 waves × 6 agents — تحكيم 03-3) | موجات الرفض بلا رحمة — سجل الموجات | `testing/` + أرشيف | NOT STARTED (Phase 18) |
| 31 | Performance baseline (chapter runs) | وسائط مقيسة | `testing/performance` | NOT STARTED (Phase 19) |
| 32 | Regression: stage-5 floors unbroken | الأصول30/الذهبية bitwise/الانحدار14 خضراء | CI + محلي | ACTIVE GUARD (كل فازة) |
| 33 | Mock ≠ real discipline (memory included) | صدى mock لا يُحسب نجاحاً/تعلمّاً؛ وسم في كل تقرير | بطاقات الأمانة | ACTIVE RULE (من المرحلة 1) |
| 34 | Zero open CRITICAL · zero unresolved HIGH (سجل S6) | تحليل نهائي | `audit/current-defects.md` | **ACTIVE** (Phase 04 · تحكيم 04-1: 29 صفاً — 8 HIGH مفتوحة كلها بفازة مستهدفة (09/10/15-17) · 11 MEDIUM مفتوحة · **10 مغلقة** (B · H · J · Z · AA + **A · C · E · D · I بالفازة 04**) · صفر CRITICAL) |
| 35 | Windows CI + Linux CI at final head | عدّاءان على كل هبوط (D8) | أرقام التشغيل في الدفتر | ACTIVE from Phase 01 |
| 36 | Independent final panel + final report + PR to main | لوحة V مستقلة تعيد الاشتقاق | تقرير المرحلة النهائي | NOT STARTED (Phase 22) |

**ملاحظة الترميم الصادقة (سابقة الفئات 17/23/24/25)**: «الاختبارات العشرون» الأصلية في برومجت المشروع الخارجي — التعداد أعلاه (الصفوف 20-27) **مُعاد البناء** من صفوف المصفوفة 87-97 + خط خارطة الطريق L5، ويُوسم كذلك في كل تقرير.
