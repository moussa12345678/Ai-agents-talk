# نموذج البيانات الموحد — UNIFIED DATA MODEL (PHASE 10)

> مبادئ ملزمة: (1) **النص الأصلي والنص العربي المترجم منفصلان بنيوياً** — لا يختلطان في حقل واحد،
> (2) **غياب Translation لا يبطل صحة المشروع** (Mode A)، (3) الاتجاه (`direction`) والسكربت مواطنان
> من الدرجة الأولى في كل كيان نصي (درس تدقيق Koharu R4)، (4) الصور الأصلية للقراءة فقط ولا تُستبدل
> أبداً، (5) كل ما ينفذه الوكيل يمر عبر CommandStack نفسه (قابل للتتبع والتراجع).

## 1. مخطط الكيانات (ERD)

```mermaid
erDiagram
    Project ||--o{ Chapter : contains
    Chapter ||--o{ Page : contains
    Page ||--o{ TextRegion : "detects"
    Page ||--o{ Layer : "stack"
    TextRegion ||--o| SpeechBubble : "associated"
    TextRegion ||--o{ OcrResult : "extracts"
    TextRegion ||--o{ Translation : "translates"
    Layer ||--o| TextBlock : "carries"
    Layer ||--o| Mask : "has"
    Page ||--o{ Mask : "has"
    Project ||--o{ Character : "memory"
    Project ||--o{ GlossaryEntry : "memory"
    Project ||--o{ StoryContext : "memory"
    Project ||--o{ FontProfile : "styles"
    TextBlock }o--|| FontProfile : "uses"
    Project ||--o{ HistoryEntry : "log"
    Project ||--o{ Job : "runs"
    Job ||--o{ JobEvent : "emits"
    ProviderConfig ||--o{ ApiUsage : "tracks"
    Job }o--o| ProviderConfig : "provider"
    Project ||--o{ ExportJob : "exports"
```

## 2. الكيانات (الـ 22 المطلوبة + إضافات الوكيل)

| الكيان | الحقول الجوهرية | ملاحظات التصميم |
|---|---|---|
| **Project** | id, name, createdAt, `mode` (A/B), sourceLang, targetLang='ar', autonomyLevel, budgetUsd | mode قابل للحل: صفحة←فصل←مشروع |
| **Chapter** | id, projectId, title, order, `mode`?, pagesCount | |
| **Page** | id, chapterId, order, `originalAssetPath` (للقراءة فقط), width/height, hash, `mode`?, status | الأصل لا يُمسح أبداً؛ hash لكل التكرار |
| **TextRegion** | id, pageId, type (dialogue/narration/caption/thought/sfx/small/outside-bubble/...), bbox, polygon?, `direction`, orientation (h/v), language?, confidence?, bubbleId?, locked?, editStatus, procStatus | التصنيف الشامل لمتطلبات الوكيل |
| **SpeechBubble** | id, pageId, polygon, kind (speech/thought/box), source | يمكن أن يكون بلا region |
| **TextBlock** | id, layerId, regionId?, `text` (عربي نهائي للعرض), `direction='rtl'`, script, align, fontSize, lineHeight, letterSpacing, color, stroke?, shadow?, autofit | النص المعروض فقط؛ الأصل في OcrResult |
| **OcrResult** | id, regionId, `sourceText`, language, confidence, providerId, createdAt | **النص الأصلي هنا دائماً** |
| **Translation** | id, regionId, ocrResultId, `sourceText` (مرجع), `arabicText`, providerId, model?, status (draft/approved/rejected), alternatives?, createdAt | الأصل والمترجم منفصلان + بديلات صياغة |
| **Character** | id, projectId, name, names[], gender?, relationships[], speechStyle | ذاكرة الشخصيات |
| **GlossaryEntry** | id, projectId, source, targetAr, note?, partOfSpeech? | |
| **StoryContext** | id, projectId, chapterId?, summary, keywords[], tokens | ملخصات سياق متدحرجة (نمط B) |
| **Mask** | id, pageId?, layerId?, regionId?, kind (clean/repair/inpaint), data (polygon/rle), source (ai/manual) | |
| **Layer** | id, pageId, kind (original/clean/repair/text/mask-overlay), order, visible, opacity, name, origin (user/agent) | **origin يميز تعديلات AI** |
| **RenderStyle** | id, projectId, name, fontProfileId, effects… | أنماط قابلة للتطبيق الجماعي |
| **FontProfile** | id, projectId?, name, family, size, fallbackChain[], weights… | سلاسل fallback عربي→لاتيني |
| **Operation/HistoryEntry** | id, projectId, pageId?, kind, `payload` (JSON آمن), inverse, actor (user/agent), providerId?, revision, createdAt | تراجع/إعادة يعمل عبر CommandStack ويُثبَّت هنا |
| **Job** | id, projectId, chapterId?, pageIds, pipelineKind (editing/translation), status, stepStates, retries, startedAt/endedAt, error? | المهام لكل صفحة/دفعة |
| **JobEvent** | id, jobId, ts, kind (progress/step-start/step-end/warn/error), data | أحداث التقدم للتاريخ والعرض |
| **Pipeline** (تعريف ثابت) | editing: [import, editing, cleanup?, typesetting, qc, export]؛ translation: [import, detection, ocr, context, translation, cleanup, typesetting, qc, export] | كما نص البرومجت حرفياً |
| **ProviderConfig** | id, label, kind, capabilities[], baseUrl?, model?, keyRef (في SecureStore — **ليس المفتاح نفسه**), enabled, pricing? | المفتاح خارج DB دوماً |
| **ApiUsage** | id, providerConfigId, capability, requestId, status, latencyMs, inTokens?, outTokens?, images?, costUsd? (إن وُجد تسعير), ts | قياس + حد الميزانية قبل النداء |
| **ExportJob** | id, projectId, format (psd/png/jpg/pdf/cbz/zip), targetPath, status, pages[], options | |
| **AgentState** (إضافة) | id, projectId, currentTask, currentPage, phase, counters, reviewQueue[], lastCommand | حالة لوحة الوكيل |
| **AgentDecision** (إضافة) | id, projectId, command, scope, plan (JSON), accepted/rejected, createdAt | سجل قرارات الوكيل للتتبع |

## 3. الخرائط إلى SQLite (تنفيذ فعلي في `src/main/db/schema.sql`)

قاعدة التخزين: **DB واحدة لكل مشروع** (`projects/<id>/zenith.db`) + أصول على القرص. ملاحظة مطابقة (مراجعة R6): الكيانات `RenderStyle` و`FontProfile` تُخزن كـ JSON داخل `text_blocks.style`/جدول `font_profiles`، و`AgentState` حالة حية (تُوثق قراراتها في `agent_decisions`)، و`ProviderConfig` في **قاعدة التطبيق** لا قاعدة المشروع، و`Translation Memory` كيان مخطط يُنشأ جدوله في L3.
```
projects/<projectId>/
├── zenith.db              # كل الكيانات أعلاه
├── originals/             # صور مستوردة — للقراءة فقط نهائياً (non-destructive)
│   └── ch001/0001.png
├── work/                  # مخرجات عمل (تركيب/تنظيف) — قابلة لإعادة التوليد
├── backups/               # لقطات مضغوطة قبل العمليات الواسعة
└── project.json           # بيانات وصفية خفيفة للقوائم (بدون فتح DB)
```
كل جدول يحمل `createdAt/updatedAt`؛ الحفظ ذري (WAL + معاملة) وبلقطة حالة (`state.json` بتبديل A/B
بنمط Koharu-storage). سجل إصدارات المخطط `PRAGMA user_version` مع migrations تصاعدية.

## 4. فصل الوضعين في البيانات (تحقق ملموس)

- مشروع Mode A: جداول Translation/OcrResult تبقى فارغة — والمشروع صالح 100% (اختبار round-trip).
- مشروع Mode B: sourceText (في OcrResult) لا يُعدَّل أبداً عند تحسين الترجمة؛ arabicText في Translation
  هو القابل للمراجعة والقبول/الرفض؛ TextBlock.text يُملأ من الترجمة المقبولة فقط.
- كل سطر AI (OcrResult/Translation/Mask.source='ai') يحمل providerId — «وضّح للمستخدم مزود API لكل
  عملية».

## 5. قابلية الترحيل وعدم الاحتجاز

- كل بيانات وصفية قابلة للتصدير JSON (مشروع كامل) — «ملفات المستخدم ليست رهينة مزود».
- الأصول صيغ قياسية (PNG/JPG/PSD) — لا تنسيق مخصص مغلق.
