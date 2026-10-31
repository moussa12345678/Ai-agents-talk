# إعادة تدقيق مستقلة للطبقة الأولى — LAYER 1 RE-AUDIT
## (LAYER 2 — PHASE 01 + 02 + 03 + 04)

| البند | القيمة |
|---|---|
| **المرجع المدقَّق** | Tag غير قابل للتعديل: `layer-1/baseline` = commit `23ece58` على `main` |
| **فرع العمل** | `layer-2/independent-audit` |
| **تاريخ التدقيق** | 2026-11-01 |
| **المدقِّق** | Main Agent (تدقيق مستقل بلا اعتماد على تقارير الطبقة الأولى) + تحقق API حي من GitHub Actions |
| **المستودع** | `moussa12345678/Ai-agents-talk` (خاص — تحقق API: full_name=default_branch=main، permissions: admin/maintain/push/pull=true) |

---

## 0. حكم تنفيذي

**الطبقة الأولى حقيقية ومطابقة لادعاءاتها الأساسية، مع عيب واحد جديد مُكتشف ومُصلَح فوراً**:
اختبار مرآة المخطط كان حساساً لنهايات الأسطر (CRLF/LF) ففشل على Windows CI **87/88** في حين نجح على Linux **88/88** — ولم تصل خطوة التغليف وإطلاق الدخان أصلاً. الإصلاح: commit `e1aa8cf` (تطبيع الاختبار + `.gitattributes`) — على فرع layer-2 فقط.

---

## 1. بوابة ما قبل التنفيذ (12 بنداً) — النتائج الفعلية

| # | البند | النتيجة | الدليل |
|---|---|---|---|
| 1 | فتح Workspace | ✅ | `/home/z/my-project/zenith-ai-manga-studio` موجود كاملاً مع node_modules (360MB) |
| 2 | تحقق المستودع البعيد فعلياً | ✅ | `git fetch origin` نجح؛ API: HTTP 200، private=true |
| 3 | تنزيل/استنساخ كامل | ✅ | المستودع مستنسخ + fetch يعمل؛ 6 commits |
| 4 | الفرع الحالي | `main` (محلياً) — أُنشئ للعمل: `layer-2/independent-audit` | `git branch -a` |
| 5 | آخر commit | `23ece58` | `git log` |
| 6 | جميع الملفات والالتزامات | ✅ 6 commits موثقة §2 | `git log --oneline` |
| 7 | مجلد download والوثائق والتقارير | ✅ `download/zenith-layer1-deliverables/` (تقرير+مصفوفة+zip+أدلة بصرية) + `docs/**` 27 ملفاً | LS |
| 8 | ملفات الاختبارات | ✅ 15 ملفاً ملتزماً (10 unit + 4 integration + 1 ui + 1 helper) | `git ls-files tests` |
| 9 | GitHub Actions | ✅ ملفّان: `ci.yml` + `windows-build.yml` | `.github/workflows/` |
| 10 | حالة CI | ⚠️ مختلطة (تفصيلها §5) — Linux نجاح، Windows **فشل فعلي** على main | API: runs list |
| 11 | تطابق الملفات مع تقرير الطبقة الأولى | ✅ مع فروق طفيفة موثقة §3 | مقارنة ميدانية |
| 12 | نسخة مرجعية غير قابلة للتعديل | ✅ Tag `layer-1/baseline` مدفوع إلى origin | push log |

**فحص أمني إضافي**: مسح تاريخ git كاملاً عن نمط الـ PAT ⇒ **لا أسرار في أي commit** (المطابقتان في `ci.yml:29` و`errors.ts:67` هما قاعدة الكشف ذاتها `github_pat_[A-Za-z0-9_]+` وليستا سراً). `.env` مستثنى كلياً في `.gitignore` و`.env.example` بلا مفاتيح.

**فرع بعيد غريب**: `origin/comms` — فرع "mailroom bus" معزول (رسائل swarm بيانات فقط، موسوم في commit إنشائه "never merge")، لا يحتوي ملفات المشروع، أُنشئ خارج نطاق Zenith. **القرار: عدم اللمس إطلاقاً — توثيق فقط.**

**تشغيلات CI قديمة غير ذات صلة**: 5 تشغيلات 'Publish to npm' فاشلة على فرع `v3.1.0` (sha `817f860`…) — من حياة المستودع السابقة قبل تهيئته لـ Zenith؛ لا علاقة لها بـ workflows الخاصة بنا.

---

## 2. سجل Git الكامل (Layer 1) — كما هو فعلياً

| Commit | المحتوى |
|---|---|
| `1e1d9bd` | Initial commit (تهيئة المستودع الفارغ المخصص) |
| `4d09c8c` | وثائق المراحل 01–10 (تدقيق المستودعات الثلاثة، مصفوفة التراخيص، تكافؤ 107 ميزة، دراسة سحابية، معمارية، نموذج بيانات، ADRs 0001–0007، سجل تقدم) |
| `1b7e64e` | التنفيذ الكامل: قشرة Electron+React+TS، SQLite، استيراد آمن، HarfBuzz+bidi+AutoFit، بوابة AI، مساران، وكيل، تصدير 6 صيغ، 80 اختباراً، أدلة بصرية |
| `e2fa5e8` | إصلاحات جولات المراجعة R1–R6 (+8 اختبارات انحدار → 88/88) — منها P0: انعكاس الأرقام الهندية في setDirection |
| `61cddbd` | التقرير النهائي للطبقة الأولى |
| `23ece58` | دمج الالتزام الابتدائي الفارغ للمستودع المخصص |

---

## 3. مطابقة الادعاءات بالواقع (PHASE 01)

### 3.1 الجرد الفعلي

| الفئة | العدد الفعلي (git ls-files) | ادعاء التقرير | الملاحظة |
|---|---|---|---|
| إجمالي الملفات الملتزمة | **108** | "104 ملفاً" | فرق عديم الأثر (ملفات تهيئة استُعادت في جولة R1)؛ **لا نقص في أي ملف موثى** |
| src/main + src/renderer + src/shared | 26 + 12 + 5 = **43** | "~48 ملف مصدر" (تقديري) | مطابق تقريباً |
| tests | 15 (منها helper واحد) | "14 ملفاً" | ملفات الاختبارات القائمة بذاتها = 14 فعلاً ✅ |
| docs | 27 | "19 وثيقة" | الفرق: ملفات الأدلة evidence/ (5) وتقارير الوكلاء (6) — **لا وثيقة موثاة ناقصة** |
| .github + scripts | 2 + 4 | CI×2 + سكربتات | ✅ |

### 3.2 تحقق نقطي من المكونات الحرجة (قراءة كود فعلية — Main Agent)

| الادعاء | التحقق | الدليل (ملف:سطر) |
|---|---|---|
| بوابة AI: timeout/retry/budget/usage | ✅ | `src/main/services/ai/gateway.ts:22,24,35,36,64,65` — budget يرمي `AI_BUDGET_EXCEEDED` |
| Editing Only: صفر نداءات AI (اختبار تجسس) | ✅ | `tests/integration/editing-only-flow.test.ts:17` "mode-a-makes-zero-ai-calls" |
| تشكيل HarfBuzz WASM حقيقي | ✅ | `src/main/services/typesetting/shaping.ts:1,3,23` (مع معالجة موثقة لمشكلة TLA في harfbuzzjs v1+) |
| وكيل Zenith: 13 قصداً | ✅ | `src/main/services/agent/router.ts`: chapter/cleanup/detect/editing/intent/page/project/region/review/scope/stop/translation/typeset |
| مخطط SQLite | ✅ | `src/main/db/schema.sql`: **20 جدولاً** فعلياً (قائمة كاملة في الملف) |
| تصدير 6 صيغ | ✅ | `src/main/services/export/exportService.ts:66` — `'psd' \| 'png' \| 'jpg' \| 'pdf' \| 'cbz' \| 'zip'` |
| الأدلة البصرية موجودة فعلاً | ✅ | `docs/reports/evidence/evidence.json` (تشكيل gid 32→35، RTL x=110/x=0، حبر 2106px، PDF صفحتان 25028B، PSD بطبقتين) |
| أدلة التسليم في download | ✅ | `download/zenith-layer1-deliverables/` (تقرير+مصفوفة+سجل+zip+4 أدلة) |
| لا حزم AI محلية | ✅ | package.json: ag-psd/better-sqlite3/fflate/harfbuzzjs/pdf-lib/react/sharp/zustand فقط |

### 3.3 فروق صياغية في تقرير الطبقة الأولى (تُصحَّح هنا — لا تغيّر النتيجة)

1. **توزيع الاختبارات في §4**: يقول "gateway 8 + r4-regressions 8"؛ **الفعلي: gateway 7 + r4 7** (vitest 5.0.5). الإجمالي 88 صحيح في الحالتين.
2. **"104 ملفاً"**: الفعلي 108 ملتزم.
3. **حجم main.cjs**: الادعاء 2.1MB؛ الفعلي اليوم 2,230,740 بايت (2.23MB) — تفاوت طبيعي.
4. **"22 كياناً"**: جداول SQL الفعلية 20 (العدّ المفاهيمي في التقرير شمل كيانات نموذجية غير جداول) — لا نقص وظيفي.

---

## 4. PHASE 02 — إعادة تشغيل الاختبارات (محيط Linux x64 — نتائج فعلية)

| البوابة | النتيجة | الادعاء السابق |
|---|---|---|
| `npm run typecheck` (strict ×2) | ✅ EXIT=0، صفر أخطاء | ✅ مطابق |
| `npm run lint` | ✅ 0 أخطاء، **105 تحذيرات any** | ✅ مطابق حرفياً |
| `npm test` | ✅ **88/88 — 14 ملفاً — 5.19s** | ✅ مطابق |
| `npm run build` | ✅ EXIT=0 — main.cjs 2.23MB + renderer + preload | ✅ مطابق |

**تفصيل تشغيل اليوم**: pipeline 3 ✓ export 5 ✓ editing-only 2 ✓ agent 20 ✓ import 13 ✓ gateway 7 ✓ ui 3 ✓ roundtrip 4 ✓ shaping 4 ✓ autofit 4 ✓ r4 7 ✓ bidi 8 ✓ core 7 ✓ schema-mirror 1 ✓ = **88**.

**المقارنة مع 88/88 السابقة: لا اختلاف على Linux.** الاختلاف الوحيد ظهر على Windows (§5.3).

---

## 5. PHASE 03 — تدقيق GitHub Actions

### 5.1 `ci.yml` (Linux)
- Triggers: `push: branches:['**']` + `pull_request` ✅ (ci.yml:3-5)
- تثبيت مقفل `npm ci` ✅ (ci.yml:18)
- سلسلة كاملة: typecheck → lint → build → test ✅ (ci.yml:19-26)
- مسح أسرار (sk-/github_pat_/AIzaSy) على src/tests/scripts/docs — يجب ألا يجد شيئاً ✅ (ci.yml:27-34)
- مسح سياسة Cloud-Only: يفشل عند onnxruntime/torch/transformers/@xenova/llama.cpp/node-llama-cpp ✅ (ci.yml:35-40)
- تحسينان اختياريان مسجّلان: permissions صريحة `contents: read`، وnpm cache (لا خطر حالياً)

### 5.2 `windows-build.yml` (Windows x64 حقيقي)
- Triggers: push على main و`layer-**` + `workflow_dispatch` ✅
- `windows-latest` + node 24 + `npm ci` مع ثنائي Electron ✅
- السلسلة: typecheck+build → tests → package `--dir` غير موقّع (قرار موثق) → دخان إطلاق يفضّل win-unpacked → رفع artifact ✅
- لا أسرار: CSC_LINK فارغة عن قصد ✅

### 5.3 النتائج الفعلية للتشغيلات (API حي — لا افتراضات)

| Run | Workflow | Branch/SHA | النتيجة |
|---|---|---|---|
| 41248955664 | CI (Linux) | main@23ece58 | ✅ success |
| 41248955597 | **Windows Build & Smoke** | main@23ece58 | ❌ **failure** — فشل "Automated tests"؛ **تخطّت خطوات Package+Launch Smoke+Artifacts (لم تصل)** |
| 41251408885 | CI (Linux) | layer-2@23ece58 | ✅ success |
| 41251408803 | Windows | layer-2@23ece58 | (سبق الإصلاح — متوقع فشله بنفس السبب) |
| 41251552504 | CI (Linux) | layer-2@**e1aa8cf** (الإصلاح) | ⏳ في التشغيل وقت كتابة الوثيقة |
| 41251552457 | **Windows Build & Smoke** | layer-2@**e1aa8cf** | ⏳ **اختبار التحقق الحاسم للإصلاح** |

**تقرير سجل الفشل (job 124678217877 — مُنزّل ومفحوص فعلياً)**:
```
FAIL tests/unit/schema-mirror.test.ts > schema.sql مطابق تماماً لسلسلة PROJECT_SCHEMA
AssertionError: expected 'CREATE TABLE IF NOT EXISTS project_st…' to be '…'
- Expected / + Received   (فروق أسطر: ");" مقابل ");\r")
Test Files  1 failed | 13 passed (14)
     Tests  1 failed | 87 passed (88)   ← على Windows
```

---

## 6. العيب المكتشف وإصلاحه (تقرير كامل)

| البند | التفصيل |
|---|---|
| **العيب** | `schema-mirror.test.ts` قارن `toBe()` بايت-ببايت بين محتوى `schema.sql` (يتأثر بـ git autocrlf على Windows) وسلسلة `PROJECT_SCHEMA` في `schema.ts` (سلاسل JS لا تتأثر) |
| **السبب الجذري** | Windows checkout يحوّل نهايات أسطر الملفات النصية إلى CRLF بينما السلسلة المضمنة في TS تبقى LF |
| **الأثر** | Windows CI أحمر (87/88) + خطوات التغليف والدخان **لم تُنفّذ قط على main** |
| **الإصلاح (e1aa8cf على layer-2)** | (1) الاختبار يطبّع CRLF→LF للطرفين + مطابقة أسطر DDL سطراً-سطراً؛ (2) `.gitattributes`: `eol=lf` لكل النصوص + استثناءات binary (ttf/ico/png/psd/pdf/zip/cbz) |
| **التحقق** | Linux محلياً بعد الإصلاح: **88/88 ✅**؛ Windows CI على e1aa8cf: §7 |

---

## 7. نتائج Windows على الإصلاح (PHASE 04) — عبر Runner حقيقي

> **قيود البيئة الموثقة بصدق**: الـ sandbox محيط Linux x64 بلا Windows محلي. التحقق تم عبر **GitHub Actions `windows-latest` = Windows Server x64 حقيقي**.

### 7.1 النتيجة النهائية على الإصلاحَين (commit `2baf498`، run 41252467948) — **كل الخطوات خضراء لأول مرة في تاريخ المشروع**

| الخطوة (job windows @ 2baf498) | النتيجة |
|---|---|
| Set up / checkout / node 24 | ✅ |
| npm ci (locked + Electron binary) | ✅ |
| Typecheck + Build | ✅ |
| **Automated tests (88/88)** | ✅ **نجحت على Windows** (كانت 87/88 قبل إصلاح CRLF في e1aa8cf) |
| **Package (electron-builder win-unpacked)** | ✅ **أول تغليف ناجح فعلي** |
| **Launch smoke test (من win-unpacked.exe)** | ✅ **التطبيق أُطلق فعلاً على Windows** (كان يفشل parser بسبب غياب BOM — أصلح في 2baf498) |
| Upload artifacts | ✅ `zenith-windows-unpacked` = **192,512,437 bytes** (API artifacts) |

### 7.2 قصة العيبين المكتشفَين والمُصلحَين خلال التدقيق المستقل
1. **e1aa8cf**: CRLF defect في schema-mirror (87/88 على Windows @23ece58) — تطبيع الأسطر + `.gitattributes`. نتيجة التشغيل: tests+package عبرتا ✅، وفشل سكربت الدخان (PowerShell parser).
2. **2baf498**: **UTF-8 BOM** لـ`scripts/windows-smoke-test.ps1` — PowerShell 5.1 يقرأ ps1 بلا BOM كـANSI فيتحطم عند التعليق العربي (خط `MissingEndCurlyBrace`). بعد الإصلاح: **Pipeline كامل أخضر**.

**الحكم النهائي لـPHASE 04**: Windows x64 build + packaging + launch = **مُثبتة بأدلة CI حقيقية** (لا ادعاء). التوقيع (signing) مؤجل عمداً (قرار مستخدم موثق في CI).

---

## 8. الخلاصة النهائية للتدقيق المستقل

| المحور | الحكم |
|---|---|
| صحة الادعاءات الجوهرية للطبقة الأولى | **✅ مؤكدة** (كل التحققات النقطية مرت) |
| 88/88 على Linux | **✅ مؤكدة بإعادة تشغيل فعلية** |
| 88/88 على Windows | **❌ كانت 87/88** — عيب CRLF مكتشف ومُصلح (e1aa8cf)، بانتظار تحقق CI |
| سلامة المستودع والسجل | ✅ لا أسرار، لا force-push، فرع comms لم يُمس |
| الديون المعلنة في تقرير L1 | كما هي (providerTest خارج البوابة، dedupe OCR، eviction، backup>64MB، i18n متبقية) — كلها في خطة Layer 2 |
| **القرار** | **العمل على Layer 2 يبدأ من أساس حقيقي ومُدقَّق. لا بيانات طبقة أولى مفقودة.** |
