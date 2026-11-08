# STAGE 4 — FINAL REPORT (PHASE 22 · الحكم النهائي)

**ZENITH AI MANGA STUDIO — Arabic RTL Typesetting Engine (Stage 4 of 8)**

- الأساس: `main @ 5f3f0e5` (وسم `stage-4/baseline-input` · مجمّد 2026-11-02) · الفرحلة العاملة: `stage-4/arabic-rtl-typesetting`
- هذا التقرير أصدرته المرحلة 22 (الحكم النهائي) بعد 21 مرحلة تنفيذ (P01..P21) ولوحة تحقق نهائية من **10 وكلاء مستقلين (V01..V10 — ميثاق C07 §3)** + التوطيد المركزي V00.
- مفردات الأحكام (التجميد §11): `PASSED` (بدليل فقط) · `PASSED WITH DOCUMENTED LIMITATIONS` · `BLOCKED` · `FAILED`.
- **حكم المرحلة الكلي: PASSED WITH DOCUMENTED LIMITATIONS** — اندماج إلى main عبر **PR إلى main** ببوابة عدّاء ويندوز (انظر §5-§6).

---

## 1. جدول الأحكام النهائية — الصفوف الـ26 (Definition of Done)

| # | المعيار | الحكم النهائي | الوكيل | جوهر الدليل (أُعيد اشتقاقه/تشغيله في P22) |
|---|---|---|---|---|
| 1 | Arabic shaping correct | **PASSED** | V01 | 45+6 it · جسر WASM حقيقي · أشكال الوصل ولام-ألف حياً (gid 71+10>0) · 16 بصمة ذهبية |
| 2 | Text direction correct | **PASSED WITH DOCUMENTED LIMITATIONS** | V01 | bidi-js 1.1.0 · كناري visualRuns≡L2 · كوربوس 116؛ متجهات Unicode التاريخية يحرسها الكناري الدائم |
| 3 | Mixed RTL/LTR correct | **PASSED** | V05 | 116 مدخلاً · T1-19..25 معاد اشتقاقها حياً · T3-49 بالبت · انحدار بصري 16 ذهبية صفر drift |
| 4 | Numbers & punctuation sound | **PASSED WITH DOCUMENTED LIMITATIONS** | V02 | 50/50 · digitPolicy الثلاث عند التنضيد حصراً · S4-009 CLOSED-15؛ 4 انحرافات معلنة |
| 5 | Harakat never separate from bases | **PASSED** | V01 | إصلاح S4-002 مقروء حرفياً (baselineY − yOffset) · مسبار بكسل مستقل |
| 6 | HarfBuzz integration proven by test | **PASSED** | V04 | harfbuzzjs 1.6.4 حقيقي بلا mock · 17/17→40/40 · GPOS لا يصدر إلا عن HarfBuzz خام |
| 7 | OpenType features per font support | **PASSED** | V04 | query+apply حرفياً: mark=0/mkmk=0/kern=0 بآثار مقيسة · حارس عدم انحدار |
| 8 | Font fallback works | **PASSED WITH DOCUMENTED LIMITATIONS** | V04 | السلسلة حية gid-0⇒إعادة تشكيل · T2-32/33 بالبت · صفر توفو بالسلسلة؛ NEW-15-F01-01 معلَن مؤجل |
| 9 | Font profiles persisted | **PASSED WITH DOCUMENTED LIMITATIONS** | V02 | جدول+هجرة+CRUD 5/5 · موقعان إنتاجيان؛ لا قناة IPC/UI للكتابة (نصف P18 مؤجل) |
| 10 | Line breaking correct | **PASSED** | V05 | 153 it · **UAX#14 من المصدر الرسمي: 19,346/19,346 = 100%** |
| 11 | AutoFit never unreadable | **PASSED** | V06 | أرضية 10 محقونة 3 مواضع · floor-autofit 13 it · الأعلام تصل المحرر |
| 12 | No silent bubble overflow | **PASSED WITH DOCUMENTED LIMITATIONS** | V06 | البادئات الأربع + qcThreads 16 it + أنبوب حقيقي؛ R4 المعلن (فيض الموسّط معلَن لا صامت) |
| 13 | Rich text effects work | **PASSED WITH DOCUMENTED LIMITATIONS** | V09 | fx:v1 ≡ القمع **بالبايت** معاد تشغيله (13,639B/39,319B)؛ انحراف كانفس fx +40,+40 معلن |
| 14 | Vertical text works where approved | **PASSED WITH DOCUMENTED LIMITATIONS** | V05 | المجموع المعتمد عقد مجمّد · T3-48 هوية بالبت؛ لا tategaki فعلي (FR-T4-012 مؤجل) |
| 15 | Cursor & selection on mixed text | **PASSED** | V07 | absCluster عبر text:layout · T3-49 «39 وقفة بالطريقتين» كاملاً · hitTest 0.0px |
| 16 | Undo/Redo sound | **PASSED WITH DOCUMENTED LIMITATIONS** | V07 | undo-stress 6/6 (210⇒55 بالبت · طرد ×100 · replay) · F02 family CLOSED(18)؛ historyApply=no-op بقرار D4 |
| 17 | Save/Load sound | **PASSED WITH DOCUMENTED LIMITATIONS** | V07 | 4/4 + round-trip 4/4 · انهيار حقيقي؛ NEW-18-R4-01/02 LOW مجدولتان |
| 18 | Rendering matches layout | **PASSED WITH DOCUMENTED LIMITATIONS** | V08 | مصدر القياس الواحد (regionOps محذوف) · جسر fx:v1 +54/54 · DETERMINISM-OK؛ 5 انحرافات معلنة دائمة |
| 19 | Export does not move text | **PASSED WITH DOCUMENTED LIMITATIONS** | V08 | 31/31 · maxDx=0.00333/maxDy=0.005 معادان مستقلاً · القمع الواحد للمسارات الستة؛ انحراف كانفس fx معلن |
| 20 | Editing-Only never calls Translation API | **PASSED** | V03 | 2/2 · جاسوس حرفي (spyCalls=0) · api_usage فارغ |
| 21 | No local AI models | **PASSED** | V03 | صفر حزم/أوزان · إنفاذ CI حي + ADR-0002 |
| 22 | No open CRITICAL defects | **PASSED** | V10 | التحليل النهائي: S4-001 CLOSED-22 بالسلسلة (ADR-0008→P12→P17/18→P19 — هارنس 26/26 معاد) · صفر CRITICAL آخر |
| 23 | No unresolved HIGH defects | **PASSED** | V10 | 10/10 HIGH مضموناً مغلقة · إجهاد 6/6 معاد · العلامات قُلبت في التحليل النهائي |
| 24 | All required tests pass | **PASSED** | V03 | 102/1396 مطابق بالبت · عدّاء أوبونتو أخضر عند كل هبوط (RUN#72 @ db4c00e runner-verified) |
| 25 | Windows CI green | **FAILED عند الحكم @ db4c00e** — معالج في P22 | V10+المركز | 1392/1396 خضراء · الفاشل الوحيد عيب قابلية نقل POSIX (NEW-22-WIN-01) + احمرار الرفع بحصة تخزين (NEW-22-CI-01) — **كلاهما عولج وبوابة العدّاء عند رأس الدمج** |
| 26 | Independent review complete | **PASSED** | V10+V00 | لوحة العشرة هبطت + التوطيد المركزي ومصادقته |

**الحصيلة: 14 PASSED · 11 PASSED WITH DOCUMENTED LIMITATIONS · 1 FAILED (المعالج) — من 26.**

## 2. البوابات عند الحالة النهائية

typecheck **0/0** · lint **صفر أخطاء / 213 تحذيراً موروثاً** · build ✓ · الجناح الكامل **102 ملفاً / 1396 اختباراً (1395✓ + تخطٍّ موروث واحد)** — عدد لم يتغير في P22 (الجراحة توكيدية حصراً) · **ALL-GATES-OK 6/6** (FROZEN · DEPS · CHANNELS · AGENT · V8-ZERO-SHIFT بالطبقات الثلاث · DETERMINISM بالجناح الموسّع) · دبابيس v8 كما هبطت في P21 (مركّب baed2f09… · additionsPin b5910d90… · السلوك 4,286B/116d7650…c0d · ENGINE_VERSION stage4-1.6.0) · الكوربوس v9 = **116 مدخلاً** (T1=25/T2=35/T3=56).

## 3. أدلة العدّاء الحقيقية (GitHub Actions — مقيسة عبر API بالتحقق المركزي)

- **أوبونتو (ci.yml)**: يعمل على كل دفعة — **أخضر عند كل هبوطات المراحل** بما فيها الرأس `db4c00e` (RUN#72 success: typecheck+lint+build+الجناح الكامل+مسح الأسرار+سياسة cloud-only). فشل عابر واحد في دفعة وسطية غير هابطة (`e264a9c`) أُصلح قبل الهبوط.
- **ويندوز (windows-build.yml)**: يعمل على كل دفعة (32 تشغيلة على الفرع) — **ثلاثة أنماط فشل متمايزة موثقة بالخطوات**:
  1. `#18-#38` خضراء كاملة (P01→منتصف P15) — البناء والاختبارات والدخان تعمل فعلاً على windows-latest.
  2. `#40-#47`: **الاختبارات+التعبئة+الدخان خضراء** والاحمرار حصراً في خطوة رفع المصنوع (`Artifact storage quota has been hit` — حصة تخزين الحساب؛ سجل #46: `===== SMOKE TEST PASSED =====` ثم خطأ الرفع).
  3. `#48-#51` (هبوطات P18→P21): فشل اختباري وحيد = `wal-crash-recovery` (توكيد إشارة POSIX — NEW-22-WIN-01)؛ **1392/1396 خضراء**.
  - عابرتان في دفعات وسطية غير هابطة (#34 `56ff5e8` أُصلحت قبل هبوط P13 · #39 `e264a9c`).
- **الدرس المنهجي الموثق (ADR-0024 §D8)**: عدّاء ويندوز رُوقب لهبوطات P15/P16 (حصة التخزين وُثّقت آنذاك في سطور CI-evidence) ثم انقطعت المراقبة من P17 — فمرّ فشل توكيد POSIX (P18→P21) دون رصد؛ لوحة V أغلقت النقطة العمياء بالتحقق الختامي، ومن Stage 5 نتيجة العدّاء بوابَةُ هبوطٍ موثقة.

## 4. جراحة P22 (توكيدية-توثيقية حصراً — صفر لمس منتج)

1. **NEW-22-WIN-01 (إصلاح)**: `persistence-soundness.test.ts` — توكيد الانهيار صار واعياً بالمنصة (win32 ⇒ `signal=null && status≠0` — SIGKILL يُطبَّق بـTerminateProcess) ببقاء كل فحوص الاسترداد بالبايت. أخضر 4/4 على لينكس بعد الإصلاح.
2. **NEW-22-CI-01 (تخفيف)**: `windows-build.yml` — خطوة رفع المصنوع غير حاجبة (`continue-on-error: true`) بتعليق موثق؛ توصية المالك: تنقية المصنوعات القديمة أو ترقية التخزين.
3. الوثائق: المصفوفة (الأحكام النهائية الـ26) · التحليل النهائي للدفتر · هذا التقرير · ADR-0024 · تقارير وكلاء المرحلة · التقدم · التجميد · README.

## 5. سجل القيود الصادق (ما يمنع «PASSED» الصرفة — كله معلن ومسند)

عرض (18): خمسة انحرافات دائمة (كاشيدا فوق حد التكافؤ · NBSP غراء · لا انهيار فراغات · inscribed أصغر · معاينة CSS تقريب بجسر PNG أساسي) · انحراف كانفس fx +40,+40 (13/19 — لوحة العرض اللاحقة) · لا قناة IPC لprofiles (9) · توفو معلَن NEW-15-F01-01 (8) · لا tategaki (14) · R4 فيض الموسّط المعلن (12) · historyApply=no-op بقرار D4 (16) · NEW-18-R4-01/02 LOW (17) · NEW-15-F03-01 بقرار D7 · إخلاء RSS بمؤقت خمول (NEW-16-F05-02) · الأرضية النسبية مرشحة معلنة (D10-P20) · ملاحظة توثيقية: نثر K6 في رسائل P21 (6e791344) لا يطابق الدبوس المقيس (ebeec54c) — انحراف موثق سلفاً في P15-C06/ADR-0017 §3.

## 6. GO/NO-GO والاندماج

- توصية لوحة V: **GO** — الدمج بصيغة «PASSED WITH DOCUMENTED LIMITATIONS» (V10 المركّبة؛ V01-V09 كلها GO).
- **بوابة الاندماج**: إعادة تحقق عدّاء ويندوز عند رأس P22 (الرفعة التي تحمل إصلاح NEW-22-WIN-01 + تخفيف NEW-22-CI-01) — النتيجة تُسجل في الـPR؛ إن اخضرّ: الدمج · إن احمرّ: قرار المالك بالإرجاع الموثق.
- **PR إلى main**: من `stage-4/arabic-rtl-typesetting` إلى `main` (fast-forward ممكن تاريخياً — النمط المرجعي للمراحل السابقة: التزامات دمج موثقة على main). الاندماج قرار المالك وفق ميثاق C07 §3 (V00 → قرار دمج المالك) — نفّذه المالك بأمره المباشر بالاستمرار وفق الخطة (P22 = «PR إلى main»).

## 7. ما بعد المرحلة

الفرع التالي جاهز على GitHub: `stage-5/ai-cleaning-redrawing` (`ee4afb1` · وسم `stage-5/baseline-input` 911119af). البنود المؤجلة أعلاه تُجدول مع نوافذ لمسها (لوحة العرض · أول قارئ region.script · أول هجرة DDL).
