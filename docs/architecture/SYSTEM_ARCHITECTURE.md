# المعمارية الموحدة — SYSTEM ARCHITECTURE (PHASE 09)

> تطبيق واحد (Electron + React + TS) — عملية واحدة — كل استدلال AI عبر بوابة سحابية وحيدة —
> وضعا A/B مفرومان بنيوياً على كل مستوى (مشروع/فصل/صفحة).

## 1. مخطط الوحدات (C4 — المستوى الثاني)

```mermaid
flowchart TB
    subgraph Renderer["Renderer (React + RTL UI)"]
        UI[App Shell + Navigation]
        DASH[Project Dashboard]
        EDIT[Editor Workspace<br/>Canvas + Layers + Properties]
        SET[Settings + API Config]
        AGD[Agent Dashboard]
    end

    subgraph Main["Main Process (Node) — Application Core"]
        IPC[IPC Layer (typed contracts)]
        PM[Project Manager<br/>+ Storage/SQLite + Backups]
        IMP[Import Engine]
        EE[Editor Engine State<br/>+ CommandStack/History]
        TS[Arabic Typesetting Engine<br/>Shaping + Bidi + Layout/AutoFit]
        PIX[Image Processing<br/>sharp: compose/render]
        ORCH[Pipeline Orchestrator<br/>+ Job Queue]
        AGENT[ZENITH Agent<br/>Router + Executor + Supervision]
        GW[AI API Gateway<br/>Registry + Capabilities + Retry/Budget/Usage]
        EXP[Export Engine<br/>PSD/PNG/JPG/PDF/CBZ/ZIP]
        SEC[Secure Store<br/>safeStorage/DPAPI]
        LOG[Logging (منقّح) + Error Catalog]
    end

    subgraph Cloud["Cloud AI Providers (مفاتيح المستخدم فقط)"]
        P1[OpenAI-compatible]
        P2[Gemini]
        P3[Google Vision]
        P4[Mistral OCR]
        P5[Microsoft Translator]
        P6[Images edits/inpainting]
        MOCK[Mock Provider — للاختبار فقط]
    end

    UI --> DASH & EDIT & SET & AGD
    DASH & EDIT & SET & AGD -- "contextBridge (preload)" --> IPC
    IPC --> PM & IMP & EE & TS & PIX & ORCH & AGENT & GW & EXP & SETT[Settings]
    ORCH --> GW
    ORCH --> IMP & TS & PIX & EXP
    AGENT --> ORCH
    AGENT --> EE
    GW --> SEC
    GW --> P1 & P2 & P3 & P4 & P5 & P6 & MOCK
    GW --> LOG
```

## 2. الوحدات الأربع عشرة المطلوبة (تغطية قائمة المرحلة 09)

| # | الوحدة | الملف/المجلد | المسؤولية |
|---|---|---|---|
| 1 | Desktop UI | `src/renderer/` | Shell + تنقل + لوحات + أخطاء + تقدم |
| 2 | Application Core | `src/main/main.ts` + `ipc.ts` | الإقلاع، النافذة، القوائم، الأسلاك |
| 3 | Project Manager | `src/main/services/projects/` | إنشاء/فتح/حفظ/فصول/صفحات/نسخ احتياطي |
| 4 | Editor Engine | `src/renderer/editor/` + `src/main/services/editor/` | حالة المستند، CommandStack، تراجع/إعادة |
| 5 | Image Processing | `src/main/services/images/` | تركيب طبقات، تحجيم، ترميز (sharp) |
| 6 | Arabic Typesetting | `src/main/services/typesetting/` | Shaping (harfbuzzjs) + Bidi + Layout + AutoFit |
| 7 | AI API Gateway | `src/main/services/ai/` | كل الاستدلال السحابي (المسار الوحيد) |
| 8 | Provider Adapters | `src/main/services/ai/providers/` | openai-compat / gemini / google-vision / mistral-ocr / ms-translator / images-edits / mock |
| 9 | Pipeline Orchestrator | `src/main/services/pipeline/` | خطوات المسارين + تحكم كامل |
| 10 | Job Queue | ضمن Orchestrator + جدول `jobs` | مهام لكل صفحة/دفعة + تاريخ |
| 11 | Export Engine | `src/main/services/export/` | 6 صيغ |
| 12 | Storage | `src/main/db/` + `projects/<id>/` | SQLite + أصول الملفات (أصل للقراءة فقط) |
| 13 | History | جدول `history` + CommandStack | تراجع/إعادة يبقى بعد الإغلاق |
| 14 | Quality Control | `src/main/services/qc/` | فحوص هندسية L1 (overflow/overlap/RTL) + عقد الفحص البصري L5 |

## 3. مسارات الاتصال الحقيقية (End-to-End)

### مسار A — Editing Only (لا يمر إطلاقاً بالبوابة)
```
استيراد صفحات → ImportService (تحقق+نسخ للقراءة فقط)
→ فتح صفحة بالمحرر (Canvas) → إنشاء/تحرير TextLayer (إدخال عربي أو Text Import JSON)
→ TextLayout (shaping + bidi + autofit) → عرض في Canvas
→ حفظ (SQLite: layers/texts/history) → تصدير (تركيب عبر sharp → PSD/PNG/…)
```

### مسار B — Translation + Editing (كل AI عبر البوابة فقط)
```
استيراد → [Detection capability] → [OCR] → [Context] → [Translation]
→ مراجعة (Review) → [Inpainting/تنظيف عند الطلب] → تنضيد عربي → QC → تصدير
```
كل خطوة [] اختيارية، قابلة للتخطي، تحمل علامة المزود، وتُسجل في Usage/Jobs. غياب مزود لقدرة =
تخطي موثق أو إيقاف بخطأ عربي واضح — **لا مسار محلي بديل**.

## 4. عقود الحدود (Adapter Boundaries — TypeScript)

```ts
// providers
interface DetectionProvider  { detect(img: ImageRef, o?: DetectOpts): Promise<DetectedRegion[]> }
interface OcrProvider        { recognize(img: ImageRef, regions: RegionRef[]): Promise<OcrResult[]> }
interface TranslationProvider{ translate(req: TranslationRequest): Promise<TranslationItem[]> }
interface InpaintingProvider { inpaint(img: ImageRef, mask: MaskRef): Promise<ImageResult> }
interface VisionQcProvider   { inspect(img: ImageRef, regions: RegionRef[]): Promise<QcReport[]> }
interface ContextProvider    { analyze(req: ContextRequest): Promise<ContextSummary> }
interface ProviderInfo       { id; label; capabilities: Capability[]; production: boolean }
// storage/editor
interface ProjectStore       { create/open/save/close; snapshot(); restore() }
interface CommandBus         { execute(cmd): Revision; undo(); redo(); canUndo/canRedo }
// agent
interface AgentAction        { kind; scope: Scope; payload }  // ينفَّذ عبر CommandBus نفسه
```

القاعدة: **Renderer لا يعرف شيئاً عن المزودين** — يتحدث مع IPC فقط؛ **Main لا يعرف شيئاً عن React**.

## 5. فرض الوضعين بنيوياً (Mode Enforcement)

- `mode` على Project/Chapter/Page مع قاعدة الحل: الصفحة ← الفصل ← المشروع.
- Orchestrator يرفض بناء مسار B لنطاق mode=A (استثناء `MODE_A_NO_AI`) — والاختبار `mode-a-makes-zero-ai-calls`
  يتحقق من صفر نداءات حتى لو حاول الكود.
- البوابة نفسها ترفض قدرة `translation` حين لا يوجد مزود مفعل (عقوبة واضحة بدل المسار الصامت).

## 6. الأداء والاستقرار

- عمليات الصور عبر sharp (libvips) — غير محجوبة.
- أحداث التقدم عبر IPC (`job:progress`) بنمط قنوات H typed.
- أخطاء الواجهة → Error Boundary + توست عربي + تفاصيل قابلة للنسخ؛ أخطاء main → ErrorCatalog
  بأكواد موحدة (نفس أكواد البوابة).
- السجلات منقحة: أي رأس Authorization أو مفتاح يُستبدل بـ `[REDACTED]` (اختبار أمني يفحص ذلك).
