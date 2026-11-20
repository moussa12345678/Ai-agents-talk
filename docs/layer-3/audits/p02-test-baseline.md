# LAYER 3 — PHASE 02: TEST BASELINE (سجل تنفيذي)

بتاريخ 2026-11-20 على HEAD `3a9a35a` (main بعد دمج PR #23)، شجرة نظيفة قبل كتابة أي وثيقة.

## أوامر مُنفَّذة فعلياً ونتائجها

| # | الأمر | النتيجة |
|---|---|---|
| 1 | `npx tsc --noEmit` | exit 0 (لا أخطاء) |
| 2 | `npx vitest run tests/unit/l2-context-engine.test.ts tests/integration/translation-source-language-s6l.test.ts tests/integration/egress-translation-pipeline-agent.test.ts tests/integration/egress-translation-pipeline-pipeline.test.ts tests/unit/egress-translation-pipeline-path-forbidden.test.ts tests/unit/egress-translation-pipeline-static-guard.test.ts tests/integration/chapter-context-scope.test.ts tests/integration/mock-vs-real-memory-discipline.test.ts` | **8 ملفات / 42 اختباراً — كلها نجحت** في 67.3 ثانية |
| 3 | `npx vitest run` (المجموعة الكاملة، مع `FONTCONFIG_FILE=/tmp/fonts.conf` المُلزم في هذه الحزمة) | **219 ملفاً / 2924 اختباراً ناجحاً / 3 متخطّاة / 0 فاشلة** — exit 0 |
| 4 | بحث مصدر الساكنة: `grep -rn "INSERT INTO characters\|INSERT INTO glossary\|UPDATE characters\|UPDATE glossary" src/ tests/` | صفر نتائج → D-02-01 في دليل التدقيق |
| 5 | `gh pr view 23` | PR #23 حالته **MERGED**؛ الدمج `3a9a35a` على main |

## حدود هذه القاعدة

- الاختبارات شُغلت على الشجرة الفعلية لمزوّدها cold مؤجل (vitest v5.0.5)؛ إشعار Vite حول `configLoader: 'native'` في `vitest.config.ts` ظاهر في المخرجات وهو تحذير معروف مسبقاً لا يغيّر النتائج.
- لغة/بيئة الخطوط: الفحوص الرسومية تتطلب `FONTCONFIG_FILE` كما في سجلات Stage-6؛ أي فشل بيئي بدون هذا المتغير لا يُحسب فشل شيفرة.
- لم تُشغّل مهمات production build في هذه القاعدة (لا حاجة لأن المرحلة audit-only ولا شيفرة تغيرت)؛ تُغطى عند أول مرحلة تنفيذية.
