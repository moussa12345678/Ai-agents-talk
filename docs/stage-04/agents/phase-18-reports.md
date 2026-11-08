# STAGE 04 — PHASE 18 REPORTS (FR-T4-013 ذيل التحرير · FR-T4-015/016 دليل)

**الجلسة:** 2026-11-08 · فوق استنساخ GitHub `dafda88` (الفرع الرسمي `stage-4/arabic-rtl-typesetting`) ·
إطار المنهجية: لوحات A–J مضغوطة بأربعة وكلاء تنفيذ حقيقيين (R1–R4) + تحقق مستقل مركزي (فروق وبوابات
بيد الوكيل الرئيسي) — نفس نمط إعادة تنفيذ P17 المعتمد بعد حادثة القرص. القرارات المركزية D1–D6 في
وثيقة الجلسة (phase18-reports/P18-C01-DECISIONS.md خارج الشجرة + ADR-0020 داخلها).

---

## لوحة A — المراسي (الوكيل الرئيسي، مقيسة من الكود الحي)

- **الحلّال الموحد** `computeTextLayout.ts:73` `resolveTextBox(region, layer, page)` — ومواضع الحلّالات
  المكررة الخمسة: ipc.ts (موجتا 17 ✓) + **runtime.ts:535** (autofit) + **runtime.ts:786** (مركّب التصدير)
  + **zenithAgent.ts:252** (الوكيل — ال变种 الرابع ببدائل null-page 800/1200).
- **CommandStack** (194س) — عائلة F02: redo/restore بلا ختم (:143/:155) · serialize سطحية (:169) ·
  حارسا `!== undefined` (:92/:123) يمرران null.
- **store.ts** — openPage (:272) بلا حارس جيل · init (:216) يتمّ المكدس · `historyList` قائمة ومطبقة
  (ipc.ts:438 → listHistory:508 — زمني بسقف 500).
- **العوازل** `domain/isolates.ts` (96س — نقي) بلا مستهلك إنتاج واحد.
- **find-replace**: قناتان + جسر preload كاملان (ipc.ts:302-310 · preload.ts:44-45) بلا مستدعٍ renderer.
- **البوابات**: AGENT_PIN (agent/ + engineDispatch) وCHANNEL_PIN (runtime/exportService) مدبوسان ضد
  0db1552 — تعديل الموجة يتطلب نافذة موثقة (نمط relockAuthorization).

## لوحة C — القرارات D1–D6 (الملخص)

D1 موجتا runtime/zenithAgent → resolveTextBox (التغيير المقصود الوحيد: بلا-region+layer.bbox ⇒ layer.bbox —
إغلاق H05-M2) · D2 نافذتا إعادة قفل agent-ok/channels-ok بسلطة ADR-0019 §5 (exportService يبقى مقفولاً
بالبت) · D3 عائلة F02 ستة إصلاحات · D4 undo-عبر-الجلسات عبر history:list + restore (historyApply يبقى
no-op توثيقياً — لا مسار مزدوج) · D5 بوابة العوازل advisory في المسارين · D6 FindReplacePanel مستقل بنمط
FxPreviewLayer. التفصيل الكامل في ADR-0020.

## لوحة D — الحاضنات الأربع (وكلاء تنفيذ حقيقيون، متوازية، تعارض ملفات صفر)

### R1 — wave-2 + العوازل ✅
- **runtime.ts** (+26/−4): استيرادان + `allLayers` مرة قبل حلقة autofit + `resolveTextBox(region, layer,
  page)` في :535/:786 + إعلان العوازل يلحق بـinvalidWarnings (قناة jobEvent القائمة).
- **zenithAgent.ts** (+17/−1): الاستيرادان + layers لكل صفحة + `resolveTextBox(region, layer, page ??
  {width:800,height:1200})` — بدائل null-page محفوظة بالبت + صف reviewQueue للعوازل بنمط علم الفيض.
- **البطارية** `solver-wave2.test.ts` (9 it): تكافؤ بالبت مع region · إعادة التوجيه layer.bbox{200,100}
  في المواضع الثلاثة (تجسس TextLayoutEngine.prototype.layout + الحصيلة fontSize ≡ النداء المباشر + تجسس
  exportPages) · null-page ⇒ {320,240} بالبت · العوازل عبر المسارين (RLI بلا PDI ⇒ إعلان؛ متوازن ⇒ صفر).
- **المتعلقات القائمة**: 63/63 خضراء (p23-pipeline-regressions · pipeline · l2-text-ops · agent ·
  editing-only-flow) — لا pin قائم يثبّت الذيل النسبي؛ صفر تحديث مطلوب.

### R2 — عائلة F02 + undo-عبر-الجلسات ✅
- **commandStack.ts** (+26/−6): F02-02 redo يختم (closeRun) · F02-03 restore يختم · F02-04 serialize نسخة
  عميقة (structuredClone بسقوط JSON) · F02-06 الحارسان `!= null`.
- **store.ts** (+29): F02-01 رمز جيل openPage (+ إعادة فحص بعد await الاستعادة — امتداد موثق) · F02-05
  init يختم القديم · D4 سلسلة الاستعادة من historyList داخل try (أفضل-جهد) + historyLen الصحيح في set.
- **ipc.ts**: تعليق historyApply فقط (قرار D4 — لا تغيير سلوك).
- **البطاريات** `command-stack-f02.test.ts` (5) + `store-openpage-f02.test.tsx` (4): سجل أحداث حرفي
  apply/close/inverse يثبت الختم عند رأس redo · تحوير عميق لا يسرّب · null ⇒ جلسة-من-1 · سباق p2-ثم-p1
  ⇒ الحالة p2 · init ثانٍ ⇒ historyPush=1 بالضبط · استعادة 3 صفوف ⇒ historyLen وundo يطبّق · فشل الجلب
  لا يمنع الفتح.

### R3 — واجهة find-replace ✅
- **FindReplacePanel.tsx** (249س جديد): قسم find-replace (regex/case/word/field) + batch-format (الحقول
  الفارغة لا تدخل الرقعة) + إلغاء مزدوج متأخر (seqRef + busy) — قراءة متجر فقط (3 منتقيات).
- **EditorWorkspace.tsx** (+11س — ≤12 ✓): زر تبديل في canvas-toolbar + عرض شرطي.
- **i18n** +22 مفتاحاً×2 (عائلة editor.findReplace.*) · **styles.css** +9س.
- **البطارية** `find-replace.test.tsx` (6 it بنمط app.test.tsx حرفياً): رندر عربي · الحمولة الصحيحة ·
  find فارغ ⇒ معطّل · patch بfontSize وحده · errors تُعرض.

### R4 — دليل القبول #17 ✅
- **persistence-soundness.test.ts** (686س، 4 it): (1) WAL crash-recovery بطورين — اتصال حي يلتزم ويُقرأ
  من اتصال خدمة جديد + **انهيار حقيقي**: عملية ابنة تلتزم ثم SIGKILL بلا close (توثيق signal + وجود
  ‎-wal + الملف الرئيس لا يرى آخر التزام) ⇒ الاسترداد عبر openProject يظهر الالتزام كاملاً؛ (2) migration
  preservation — خفض user_version 2→1 (الهجرة الوحيدة فارغة SQL — مقروءة من الكود بحارس يتعلق بصوت
  عالٍ إن نمت) ⇒ الترقية تحفظ كل شيء بالبايت؛ (3) history durability — 3 دفعات بعقد historyPush حرفياً ⇒
  إغلاق/فتح ⇒ الصفوف كاملة زمنياً؛ (4) round-trip موسّع — نص `السعر 42 و ١٢٣٫٥ ثم «你好»` بنمط 13 حقلاً
  وطبقتان ومنطقة بمضلع ⇒ JSON حرفي (الطوابع مستثناة بصراحة).
- **ثغرتان مكتشفتان (موثقتان لا مُصلحتان):** NEW-18-R4-01 (runProjectMigrations خارج try/catch — تسريب
  مقبض عند فشل هجرة، غير حية اليوم) · NEW-18-R4-02 (getMasks بلا ORDER BY — القارئ الثالث غير الحتمي).

## لوحة E/H — التحقق المستقل وإعادة القفل (الوكيل الرئيسي)

- **الفروق** فُحصت سطراً سطراً (8 ملفات معدلة + 6 جديدة · صفر لمس typesetting/scripts/docs).
- **البوابات الكاملة على الشجرة المدمجة**: typecheck **0/0** · lint **0 أخطاء/206 تحذيراً** (أساس 201 +
  5 من كود الاختبارات) · build ✓ · **90 ملفاً / 1194 اختباراً (1193✓ + تخطٍّ موروث واحد)** — أساس 1166 +
  **28 جديداً** (R1 9 · R2 9 · R3 6 · R4 4) · صفر انحدار.
- **إعادة القفل الموثقة (نمط P17/fontRegistry — سلطة ADR-0019 §5):**
  - `agent-ok.ts`: نافذة P18 — تعديل zenithAgent.ts حصراً (router/engineDispatch مقفولان بالبت دون
    استثناء) + الدليل الدلالي (توافق API قائم — الجراحة استيرادان + حلّال + إعلان بلا تواقيع جديدة).
  - `channels-ok.ts`: نافذة P18 — تعديل runtime.ts حصراً (exportService.ts مقفول بالبت دائماً).
  - **v8-source-pin بلا إعادة قفل**: الموجات في ملفات المستهلكين لا المحرك — دبس المصدر ≡ والطبقة ب
    (السلوك 4,003B/69efb49c) **بالبِت**.
- **ALL-GATES-OK 6/6**: FROZEN · DEPS · CHANNELS (بالنافذة) · AGENT (بالنافذة) · V8-ZERO-SHIFT ·
  DETERMINISM (الهضم عابر للعمليات بالبت + الجناح ×2 بالبت).

## لوحة I/J — الهبوط

التوثيق الثماني: ADR-0020 · هذا الملف · STAGE_04_PROGRESS (بند P18) · requirements-freeze (FR-013/016)
· acceptance-matrix (#16/#17 + دفتر P18) · current-defects (إغلاق العائلات + الجديدتان) · README (سطر
المرحلة) · أرشيف التقارير (zip). الهبوط: التزام واحد + دفع إلى GitHub + تحقق ls-remote من الرأس البعيد
بيد الوكيل الرئيسي (لا انتهاء قبل التأكيد — بند المالك الدائم).

## المتبقي الصادق (موثق بعقوده — لا يُنتحل أيٌّ منها)

- **→ P19**: هارنس parity (مواضع الغليفات معاينة↔تصدير — قبول #19 + الباقي التوافقي ل#13/#18) · انحراف
  حشية inscribedPadding (NEW-15-C01-02).
- **→ P20**: الانحدار البصري للكوربوس المختلط · widthAtY (قائم من P13) · توسيع الكوربوس (FR-T4-017).
- **→ P21**: glyph-cache:v1 + إخلاء RSS · دبس computeEffectsRender في v8-pin (مع NEW-16-F05-01) ·
  الأداء والعدوّ.
- **→ P22**: الحكم النهائي (10 وكلاء مستقلين · أحكام الصفوف 26 · التقرير النهائي · PR).
- **ثغرتا R4** (NEW-18-R4-01/02): LOW — تُجدولان مع نوافذ اللمس القادمة.
- موجتا الحلّال **أُغلقتا نهاياً** — لم يعد في الشجرة تنويع حلّ صندوق واحد خارج resolveTextBox.
