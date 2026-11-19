# STAGE 06 · PHASE 15-16 — TAGGED MEMORY (APPEND-ONLY DECISION LOG INSIDE ACCEPT-TRANSACTION + DETERMINISTIC PREFERENCE DERIVATION)

**أرشيف الفازة 15-16 (FR-T6-018/019/020 · L11 · صف المصفوفة 26).**
منهجية هذه الفازة: ذاكرة معلَّمة داخل قاعدة المشروع — كل قرار مراجعة (قبول/رفض) وكل تراجع وإعادة يُسجَّل
صفاً (**append-only**) داخل **معاملة القبول/التراجع/الإعادة نفسها** بلا أي نافذة غير-ذرّية (FR-T6-018)،
واشتقاق تفضيلات **حتمي** (ترقية N≥3 متسقة · تناقض واحد ⇒ تخفيض فوري + هستيريسيس · التثبيت الأحدث يفوز)
وترتيب حتمي `rankPaths` (FR-T6-019)، ببيانات وصفية فقط داخل **قاعدة المشروع حصراً** — صفر egress
والحذف يمحوها بنيوياً (FR-T6-020 · L11). **LLM يناقش فقط؛ محرك فحص القيود هو الحاكم الوحيد** — لا أي
قدرة اشتقاق من النموذج. **بلا أي vi.mock داخل الأنبوب** (فخ S6-003/F — الإبرة تُبنى مركَّبة كي لا يأكل
الفخ نفسه)؛ الشهود فوق مزوّدين موسومين وبوابات حقيقية.

**سجل الصدق (منهجية الجلسات):** ليست موجة 30 وكيلاً ولا ادعاء استيفاء — **جلسة بناء + تدقيق
المُنفِّذ بإصلاحات موثقة**، وكل رقم أدناه مقيس فعلياً من مخرجات الأوامر (النصوص الحرفية للعقود
قرأها المُنفِّذ من الملفات قبل أي تعديل). مقاييس الفوازات 11-14 (`phase-11/12-13/14-reports.md`)
هي المرجع الحي للبنية.

---

## المقاييس النهائية للفازة (مقيسةً، ليست مُدَّعاة)

- الحزمة الكاملة عبر أمر CI حرفياً `export FONTCONFIG_FILE=… && npm test`: **210 ملفاً /
  2894 ناجحاً / 3 skipped / 0 فشل · exit=0** — خط الأساس قبل الفازة **209/2883+3skip**
  (أُعيد قياسه على main @ `31f2453`: 0 فشل)؛ الفارق: **+1 ملف +11 اختباراً — صفر تراجع**.
- بطارية الفازة وحدها `tests/integration/acceptance-memory.test.ts`: **11/11 خضراء** في 4 محاور.
- هجرة v9: `user_version: 9` + جدولا `memory_decisions`/`memory_pins` + فهرسان
  `idx_memory_decisions_key`/`idx_memory_pins_key` على `(family, engine, path, created_at)` —
  **30 CREATE متطابقة في كل مرآة** (`schema.sql` · `schema.ts` · `PROJECT_MIGRATIONS`)،
  مُتحقَّق حياً. (v6 كانت محجوزة-ميتة لـ FR-T6-018 — استُهلكت v9 بدلاً منها حسب عدّ التصادم الموثق.)
- tsc مزدوج (`tsconfig.node` + `tsconfig.web`): **0 أخطاء / exit 0**.
- lint: **0 أخطاء / 209 تحذيرات** — مطابق خط أساس P14 **حرفياً** (صفر تحذيرات جديدة).
- build: **✓ نجاح كامل**.
- بوابتا أمان `ci.yml` مُعاد إنتاجهما محلياً حرفياً (نفس النمط ونفس المجلدات): فحص الأسرار `\bsk-…`
  **RC=1 نظيفة** · فحص no-local-AI (cloud-only ADR-0002) **RC=1 نظيفة**.
- تصحيحة هجرية: 12 فشلاً في 6 ملفات اختبار هجرة كانت كلها `toBe(8)` على `user_version` ضد الذيل
  الجديد — حُدّثت **16 موضعاً** بعلامة `toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: …`
  في: `cleanup-schema` (1) · `cleanup-migration` (4) · `persistence-soundness` (2) ·
  `autonomy-migration` (3) · `queue-migration` (3) · `font-profiles` (3). المجموعة الهجرية **27/27 خضراء**.

---

## التصميم — محرك الذاكرة المعلَّمة (الأنبوب المغلق)

`src/main/services/memory/memoryEngine.ts` (~300 سطراً):

| المكوّن | العقد الدقيق |
|---|---|
| `MEMORY_PROMOTION_STREAK` | ثابت **= 3** — عتبة الترقية (N≥3 متسقة أو تثبيت صريح) |
| `MEMORY_OUTCOMES` / `MemoryOutcome` | اتحاد مغلق `as const` لنتائج القرار — أي قيمة خارج الاتحاد ⇒ `MEMORY_INVALID` |
| `MEMORY_PINS` / `MemoryPin` | اتحاد مغلق `as const` لوجهات التثبيت (prefer/discard) — حارس مزدوج مع `appendMemoryDecision` |
| `appendMemoryDecision` | مدخل السجل الوحيد: **حارس `db.inTransaction`** يرفض خارج المعاملة (`MEMORY_TX_REQUIRED:…`) · **إدخال-فقط** (لا UPDATE ولا DELETE ولا OR REPLACE — مصدرياً في T16) · refs JSON `DEFAULT '{}'` |
| `pinMemoryPreference` | تثبيت صريح بأساسه (reason · pinned_by) — التثبيت الأحدث يفوز ويتغلب على الإحصاء (T18) |
| `readMemoryDecisions` | قراءة بترتيب أحداث حتمي `(created_at, id)` |
| `deriveMemoryPreferences` | اشتقاق حتمي: ترقية بخط N≥3 متسقة · تناقض واحد ⇒ تخفيض فوري + **هستيريسيس** (تسلسل كامل من جديد) — كل تفضيل بأساسه `{decisionIds, decisionCount, pins}` |
| `rankPaths` | ترتيب حتمي مسطح: تثبيت prefer ⇒ نشط ⇒ قبولات نازلة ⇒ رفضات صاعدة ⇒ المفتاح حرفياً (T17) |
| imports | **صفر imports شبكة/بوابة** — FR-T6-020/L11 بنيوياً |

### نقاط التكامل الحكومية (موضع واحد لكل مسار — صفر نزيف)

- `src/main/services/cleaning/cleanupStore.ts` — `recordCleanupReview`: صف الذاكرة **بعد
  `setCleanupJobStatus` داخل نفس المعاملة**؛ family=`job.intent` · engine=`job.method` ·
  path=`artifact.provider_id ?? 'local-engine'` · مراجع
  `{jobId, artifactId, reviewId, pageId, regionId(إن حلَّ وإلا null), role}` (`MEMORY_JOB_MISSING` إن غاب الصف).
- `src/main/services/cleaning/cleanupUndo.ts` — دالة `appendUndoRedoMemory` (تجلب
  `{intent, method}` من `cleanup_jobs` · reviewer=`'user'` · مراجع تتضمن
  pageId+regionId:null+role ثم المراجع الإضافية): **UNDO** داخل معاملة `runCleanupUndo`
  بمراجع `{undoOf, restoredArtifactId}` · **ACCEPTED** داخل معاملة `runCleanupRedo`
  بمراجع `{redoOf, redo:true}`.
- **لا `deleteProject` في التطبيق** — «الحذف يمحو» بنيوياً بمحي قاعدة المشروع (T19 · FR-T6-020/L11).

---

## البطارية — الصف 26 (11 اختباراً في 4 محاور)

`tests/integration/acceptance-memory.test.ts` فوق `schema.sql` حرفياً — أبواب حقيقية
(`insertCleanupJob → … → handleCleanupReview / runCleanupUndo / runCleanupRedo`)
ولا `vi.mock` إطلاقاً:

| المحور | الاختبارات | الحكم المقيس |
|---|---|---|
| **T16** — آثار القبول⇒رفض⇒تراجع⇒إعادة (FR-T6-018) | 5 اختبارات | 5 صفوف سجل بمراجع حرفية صحيحة لكل مسار · **حاقن انهيار** Trigger `RAISE(ABORT, 'MEMORY_CRASH')` يُسقط المعاملة ويُثبت **تراجعاً كاملاً** (صف الذاكرة والوظيفة والمصنوع — لا نصف-قبول) · **إدخال-فقط مصدرياً**: فحص نصي ضد `UPDATE`/`DELETE`/`OR REPLACE` في محرك الذاكرة |
| **T17** — الترقية والترتيب الحتمي (FR-T6-019) | 2 اختبار | متواليات ترقية: N<3 لا تُرقّي · 3 متتالية تُرقّي · الإحصاء يترقّي أو تثبيت صريح · `rankPaths` حتمي على مدخلات متطابقة |
| **T18** — التناقض/الهستيريسيس/التثبيت (FR-T6-019) | 2 اختبار | تناقض واحد ⇒ تخفيض فوري + هستيريسيس (تسلسل من جديد) · التثبيت الأحدث يفوز ويتغلب على الإحصاء · كل تفضيل يرجع بأساسه الحرفي (decisionIds/decisionCount/pins) |
| **T19** — العزل والخصوصية (FR-T6-020 · L11) | 2 اختبار | عزل مشروعين (ذاكرة أ لا تنزف إلى ب) · جداول الذاكرة في قاعدة المشروع حصراً (لا قاعدة عامة) · الحذف يمحوها بنيوياً · **صفر egress بنيوياً** + تدقيق payload حي عبر مزوّد موسوم (`registerKind('mem-audit')` + `gateway.call('context', …)`) — لا كلمة تُرسل خارجاً |

---

## اكتشاف وإصلاح عيب حقيقي عابر للفازة (S6-T) — الجوهرة الأمنية للجلسة

حاقن الانهيار كشف أن نسخ ملف المصنوع إلى `assets/cleanup/accepted/` **داخل المعاملة** غير ذرّي معها:
معاملة مرتدَّة تترك ملف الشريحة قائماً يتيمة، فيُميت إعادة القبول للأبد بـ `ACCEPTED_EXISTS` **بلا رجعة**.
الإصلاح الجذري في `recordCleanupReview` (`cleanupStore.ts`) — بوابة بصمة معرفية:

```ts
if (existsSync(target)) {
  // STAGE 06 · PHASE 15 (S6-T): بايتات المصنوع نفسه على المسار تعني محاولة قبول
  // مرتدَّة … أو إعادة قبول مشروعة — شريحة مطابقة معرفياً، النسخ آمن. أما بايتات
  // غريبة فتعني تعارضاً حقيقياً — يبقى fail-visible (لن يُبتلع أبداً).
  const staleSha = sha256Hex(new Uint8Array(readFileSync(target)));
  if (staleSha !== artifact.sha256.toLowerCase()) {
    throw new Error(`ACCEPTED_EXISTS:${artifactId}`);
  }
}
copyFileSync(join(projectDir, candidatePath(artifact.job_id, artifact.page_id)), target);
```

- بايتات المصنوع نفسه (بصمة مطابقة): بقايا معاملة مرتدَّة أو إعادة قبول مشروعة — النسخ آمن.
- بايتات غريبة: تعارض حقيقي — `ACCEPTED_EXISTS` يظل **fail-visible** بلا ابتلاع.

## إصلاحات التقدير الموثقة

- **W15-1** 3 أخطاء tsc: حذف `encodePngSync` (sharp الحية بلا `toBufferSync`) · `encodePng` بقيمة راجعة
  غير منتظرة (`async`/`await`) · توقيعات مساعدات→async مع `await` في كل المواضع.
- **W15-2** توقّعات T16/2 مخالفة للعقد الحقيقي: المصنوع يبقى `CANDIDATE` والوظيفة وحدها
  `REVIEW_REQUIRED` — صُحح التوقع لا الكود (القاعدة الحرفية).
- **W15-3** مفتاح `redoOf` غير مدرج في `allowedKeys` (T16/2) — أُضيف.
- **W15-4** `regionId` خاطئ (`reg-mem-f16` ⇒ `reg-mem-f16b` — fixture tag).
- **W15-5** `appendUndoRedoMemory` كانت غائبة عن `cleanupUndo.ts` (استدعاءان بلا تعريف) — أُنشئت كاملة.
- **W15-6** تشويه عنوان T19/1 («PLACEHOLDER») ⇒ النص العربي الصحيح.
- **W15-7** المشاركة الهجرية v9: 16 موضعاً في 6 ملفات (تفصيل أعلاه) — علامة `v9` بجانب `v8` القديمة.

## حدود الأمانة المعلنة

- **CI GitHub لا تحكم هنا**: كل عمليات Actions في المستوى تعمل ثم تفشل فوراً (3-5 ثوانٍ) برسالة
  `"The job was not started because recent account payments have failed or your spending limit
  needs to be increased"` — **حاجز فوترة حسابي خارجي** (تصنيف Stage-Q، سابق موثق منذ الجلسة 24)؛
  البوابتان أُعيد إنتاجهما محلياً حرفياً من نص `ci.yml` نفسه.
- **الشهود فوق مزودين موسومين** (قاعدة 20) — لكن قرارات الذاكرة تُكتب من المحرك والمسارات الحية
  (`recordCleanupReview`/`runCleanupUndo`/`runCleanupRedo`) لا من أي استبدال محركات.
- `regionId` في صفوف القبول الحية قد يكون `null` (عائلات بلا مناطق) — موثق في العقد وليس فراغاً إخفائياً.
- التقرير كُتب قبل فتح PR؛ رقم PR وتشغيلاته الحية يُوثقان في إدخال الجلسة بعد الفتح.

## الهبوط

فرع `stage-6/phase-15-16-memory` ← Draft PR إلى main — **لا دمج** (أمر المالك الدائم:
الدمج بأمره الصريح حصراً — نمط PRs #12-#15).
