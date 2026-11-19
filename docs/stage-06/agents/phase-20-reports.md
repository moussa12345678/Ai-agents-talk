# STAGE 06 · PHASE 20 — الذهبية والانحدار الموسع (صفا المصفوفة 32/33)

**أرشيف الفازة 20 (صفا 32/33):** أرضيات مرحلة 5 غير مخترقة + إثبات Mock لا يساوي Real بذاكرة مُدرَجة —
الباسك `tests/integration/mock-vs-real-memory-discipline.test.ts` (اختباران، timeout 180000 لكل منهما،
**بلا vi.mock إطلاقاً**) فوق المكدس الحي الكامل: `PipelineRuntime` + `AiGateway` + `ProviderRegistry`
(mock enabled) + `ShapingService(NASKH)` مع الاحتفاظ بمرجع `InMemoryUsageStore`.

**القانون المتوارث (NFR-T5-006 — المطابق حرفياً):** «مقياس لا مُختلَق» — الأرضيات تُصرّح من وثيقة البتّ
لا من الذاكرة، والعدّ حيّ قبل أي تعديل، والأرقام كلها مقيسة لا مخترعة.

## تصريح الأرضيات والعدّ الحي (قبل أي تعديل على رأس الفواز)

الأرضيات الثلاث مصرّحة حرفياً من `docs/stage-06/audit/repository-baseline.md` سطر 5:
«originals-invariant 30 · golden corpus 6 (bitwise) · functional regression 14» — ملفاتها الحية:

| الأرضية | الملف | العدد |
|---|---|---|
| ثبات الأصول (originals-invariant) | `tests/integration/cleaning-originals-invariant.test.ts` | **30** |
| الذهبية bitwise (golden corpus) | `tests/integration/cleanup-golden-corpus.test.ts` | **6** |
| الانحدار الوظيفي (functional regression) | `tests/integration/cleanup-functional-regression.test.ts` | **14** |

العدّ الحي على رأس الفواز `e22c067` قبل أي تعديل: `npx vitest run` على البطارية الثلاثية
⇒ **3 ملفات/50 اختباراً (30+6+14) عابرة EXIT=0 في 11.38s** — صف 32 أخضر بالبُايت.

## بطاقة Mock ≠ Real الحية (صف 33)

**T1 — مسار editing:** الحلقة الحقيقية فوق الكرسي (`runWithCorrectLoop`):
job `completed` · `queueEnqueued=14` · شبكة أحكام 6 pass/4 review/2 refuse needs-cloud مطابقة للكرسي ·
كل `review_queue` بـ OPEN و`decided_by` NULL (أحكام الآلة آجلة للبشري حصراً) ·
**COUNT(memory_decisions) = 0** من مسار الآلة كاملاً · mock بنيوياً `production=false` وlabel «وهمي».

**T2 — مسار translation عبر mock مفعّل:** كل بنود الاستخدام المسجلة live عبر البوابة
تحمل `providerId='mock'` حرفياً (قناة الوسم في `UsageRecord`) · صفر ذاكرة رغم 12 حكماً pass عبر mock ·
ثم 3 دورات قبول بشري حقيقية (نمط الأداء M4) ⇒ العداد 3 بالتحديد وكلها `reviewer='user'`.

## عيوب العدّي الأول المصطادة (أُغلقت قبل أول عدّ ناجح)

| # | العيب | الإغلاق |
|---|---|---|
| 1 | حارس `REGION_CHANGED_AT_ACCEPT` استشعل عند القبول الأول في T2 — نطاقات mock-detection في كرسي الترجمة تحمل مضلعاً حياً بـ24 رأساً بينما لقطة الطلبي كتبت polygon: null | السلوك صحيح عمداً (حارس البنية) — الإصلاح المركزي في الاختبار: قراءة الهندسة الحية (bbox+polygon+locked) وكتابتها مرآةً في اللقطة كما تكتبها المحركات الحقيقية (textRemoval.ts:730-756) |

## سجل الصدق (إلزامي — بلا ادعاء)

- **الأرضيات الثلاث لم تُمسّ** — نتائجها تُقرأ حصراً؛ وmemoryEngine وproviderRegistry بلا أي تعديل —
  إثبات الصف 33 اختبار جديد فقط.
- **لا vi.mock داخل باسك الإثبات ولا skips مضافة ولا `|| true`/`continue-on-error`** — فشل الباسك
  فشلٌ حقيقي ظاهر.
- **CI السحابي محجوب بعائق فوترة حساب خارجي موثق منذ الجلسة 24** — التحقق محلي عبر بوابتي
  ci.yml الحرفيتين (أسرار grep RC=1 نظيف · cloud-only نظيف) ويُذكر في كل PR.

## التحقق الحي (الأرقام النهائية على رأس الفواز)

- البطارية الثلاثية للأرضيات: **3 ملفات/50 اختباراً (30+6+14) EXIT=0** (11.38s — قبل أي تعديل)
- باسك الإثبات الجديد: **2/2 EXIT=0** (T1 5.1s · T2 5.2s)
- `npm test`: **213 ملفاً/2900 passed/3 skipped EXIT=0** (563.3s — خط الأساس 2898 + 2 الجديدان)
- `npm run typecheck`: EXIT=0 · `npm run lint`: **0E/209W** بالضبط · `npm run build`: ✓
- `test:adversarial`: **16/16 EXIT=0** · `test:performance`: **2/2 EXIT=0**
- بوابا ci.yml الحرفيتان: نظيفتان (أسرار grep RC=1 · cloud-only RC=1)
