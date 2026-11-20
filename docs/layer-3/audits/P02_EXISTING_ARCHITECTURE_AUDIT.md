# LAYER 3 — PHASE 02: EXISTING TRANSLATION ARCHITECTURE AUDIT

- **الحالة:** PASSED (audit-only) بتاريخ 2026-11-20 على HEAD `3a9a35a` (main بعد دمج PR #23).
- **القاعدة:** Zero code modified (analysis-only by rule). سابقة معتمدة: `docs/PROGRESS/STAGE_04_PROGRESS.md:11` و`docs/stage-05/audit/stage-entry-report.md`.
- **الطريقة:** أدوات قراءة فقط (`grep`, `sed -n`, `git`) على الشجرة الفعلية. كل سطر مذكور أدناه قُرئ فعلياً. لم يُستخدم وكيل خارجي في هذه المرحلة؛ التدقيق مستقل عن وثائق المراحل الأخرى، وكل ادعاء مسنَد بلغة مُستنسَخة من الشيفرة.

## 1. ملفات الترجمة والذاكرة الموجودة فعلاً

| الملف | الدور الفعلي |
|---|---|
| `src/main/services/translation/contextEngine.ts` | قوالب التعليمات، تجميع المطالبات، اختيار القالب حسب وجود الجِلوساري، تقدير الرموز. يُستورد فعلياً في `src/main/services/editor/engineDispatch.ts:34` ويُستخدم في :302 و:385 و:415 |
| `src/main/services/memory/memoryEngine.ts` | قراءة سياق الفصل (ملخص + كلمات مفتاحية + شخصيات) من قاعدة البيانات. قراءة فقط؛ لا كتابات له من داخل المصدر |
| `src/main/services/pipeline/runtime.ts` | ينفذ الترجمة داخل خط الأنابيب. المواضع الدقيقة أدناه في §2 |
| `src/main/services/ai/providers/openaiCompat.ts` | بطاقة `translate` (:95 و:101 تُدرج الجِلوساري في التعليمات) وبطاقة `context` (analyze في :143-155) |
| `src/main/services/ai/providers/mock.ts` | بطاقة `analyze` وهمية (:82-88) للاختبار فقط، نص إعلانها الوهمي ظاهر في المصدر |
| `src/main/services/ai/gateway.ts` | توجيه القدرة إلى المزود، الميزانية (budgetScope)، الإلغاء. يُستدعى من runtime |
| `src/main/db/schema.ts` | الجداول: `translations` (:85)، `characters` (:108)، `glossary` (:117)، `story_context` (:124) |
| `src/main/ipc.ts:545` + `src/main/preload.ts:80` + `src/shared/contracts/ipc.ts:111/433` | قناة `context:estimate-tokens` كاملة (تعريف، جسر، تنفيذ) |

## 2. المسار الفعلي للترجمة (من الشيفرة، ليس من الوثائق)

1. خط `context` في runtime يكتب `story_context` بمعرف `ctx:<pageId>` (runtime.ts:580-585).
2. `runtime.ts:617` يقرأ الجِلوساري: `SELECT source, target_ar FROM glossary` (الجدول الكامل — فارغ حالياً، انظر §3).
3. `runtime.ts:622-628` يقرأ ملخص السياق: صف `ctx:<pageId>` أولاً؛ الاحتياطي محصور بـ chapter_id لنفس الفصل (عزل نتيجة إصلاح S6-G).
4. `runtime.ts:632-633` لغة المصدر تُقرأ من `projects.getMeta().sourceLang`؛ القيمة `unknown` تتراجع إلى `'ja'` (إصلاح S6-L).
5. `runtime.ts:636-645` استدعاء `gateway.call('translation', { segments, sourceLang, targetLang: 'ar', glossary, context })`.
6. `openaiCompat.ts` يبني المطالبة بما فيها الجِلوساري ويحلل الجواب JSON ثم يوعز النتيجة.
7. النتيجة تُخزن في جدول `translations` (schema.ts:85) ويقرأها المحرر للعرض.

المسار الكامل موصول فعلياً: عقود shared → gateway → مزود → قاعدة البيانات → الواجهة، ومعه قناة IPC مستقلة لتقدير الرموز.

## 3. النواقص الحقيقية (بعد بحث شامل في src/ وtests/)

بحث `2026-11-20`: `INSERT INTO characters`, `INSERT INTO glossary`, `UPDATE characters`, `UPDATE glossary` → **صفر نتائج** في src/ وفي tests/.

| الرقم | الوصف | الخطورة | القرار في المرحلة 02 |
|---|---|---|---|
| D-02-01 | جدولا `characters` و`glossary` موجودان بمخطط كامل لكن بلا أي كاتب في المصدر؛ قراءة الجِلوساري في runtime.ts:617 ترجع قائمة فارغة دائماً بالنظام الحالي | HIGH (وظيفي، لا أمني) | يبقى موثقاً وغير مُحلّ هنا: بناء الكتّاب ينتمي للمرحلتين 07 و08 وفق جدول التقدم، والمرحلة 02 تحليل فقط |

ملاحظة: إصلاحات PR #23 (سلسلة S6-AB/AC/L/X/Y) دُمجت فعلياً في main (`3a9a35a`) وهي مُثبتة بالاختبارات (`egress-translation-pipeline-*`, `translation-source-language-s6l`).

## 4. ما لا يوجد إطلاقاً (مرشحات المراحل 03-22)

لا توجد في `src/` أي آثار لما تعلنه مراحل Layer 3 القادمة: عقود مزودين موحدة، أبحاث قدرات، أمان المفاتيح والتكاليف، نموذج مجال ترجمة خاص، محرك مصطلحات، ذاكرة قصة، تجميع سياق موسع، تجزئة نص مصدر، محرك ترجمة أساسي مسمى، ذكاء متحدث، ذاكرة ترجمة عابرة للفصول، ضبط جودة، واجهة مراجعة، تنظيم دفعات، إصدارات ذاكرة. هذا سليم ومقصود: المرحلة 02 تحليل فقط، ويُمنع بناء أي منها قبل دورها في جدول التقدم.

## 5. خط الأساس — أوامر ونتائج فعلية

| الأمر | النتيجة الفعلية |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npx vitest run tests/unit/l2-context-engine.test.ts tests/integration/translation-source-language-s6l.test.ts tests/integration/egress-translation-pipeline-agent.test.ts tests/integration/egress-translation-pipeline-pipeline.test.ts tests/unit/egress-translation-pipeline-path-forbidden.test.ts tests/unit/egress-translation-pipeline-static-guard.test.ts tests/integration/chapter-context-scope.test.ts tests/integration/mock-vs-real-memory-discipline.test.ts` | 8 ملفات / 42 اختباراً — نجاح كامل (67.3 ثانية) |
| `git status` قبل كتابة هذه الوثيقة | شجرة نظيفة على `3a9a35a` |

المجموعة الكاملة `npx vitest run` (مع متغير `FONTCONFIG_FILE` المُلزم): **219 ملفاً / 2924 اختباراً ناجحاً / 3 متخطّاة / 0 فاشلة** — exit 0.

## 6. الخلاصة

- البنية القائمة للترجمة موثقة حرفياً بمواضع دقيقة، وهي مسار واحد فعّال ومكمل (context → glossary-read → sourceLang → gateway → provider → DB → editor).
- نقطة عالقة واحدة: D-02-01 (جداول بلا كتّاب) — ملكية المرحلتين 07/08.
- المرحلة 02 مكتملة بوصفها تدقيقاً بدون كود. المرحلة التالية في الجدول الرسمي: **03 — CLOUD AI PROVIDER CAPABILITY RESEARCH**.
