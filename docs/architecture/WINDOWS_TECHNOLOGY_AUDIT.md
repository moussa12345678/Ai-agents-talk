# دراسة تقنيات سطح المكتب لـ Windows x64 (PHASE 08)

| البند | القيمة |
|---|---|
| القرار | **Electron + React + TypeScript** — تطبيق واحد، نافذة رئيسية واحدة، بلا أي عملية جانبية |
| التوثيق | ADR-0001 (`docs/architecture/adr/ADR-0001-desktop-stack.md`) |

---

## 1. القرار وأدلته (Evidence-Based)

المرجع الرئيسي المعتمد ببرومجت المشروع (KŌMA) يستخدم في نسخته الإنتاجية v1 **فعلياً**: Electron 44 +
Vite 6 + React 19 + TypeScript 5.3 + electron-builder 26 (تحقق مباشر من `apps/electron/package.json`).
وبما أن سياسة Cloud-Only تلغي الحاجة الأساسية لعمليات Python/Rust sidecar (وهي السبب الوحيد الجاد
لوجود sidecar في المراجع)، فإن بنية "عملية واحدة + main process" هي الأمثل.

## 2. لماذا Electron (وليس البدائل)

| المعيار | Electron (المعتمد) | Tauri | Python/Qt (نمط BT) | Native (C++/Rust) |
|---|---|---|---|---|
| مطابقة المرجع الرئيسي | ✅ KŌMA v1 | KŌMA v2 تجريبي + Koharu (بـ CEF مضمن!) | ❌ | ❌ |
| تشكيل عربي/Bidi في الواجهة | ✅ Chromium كامل (HarfBuzz+ICU مدمجان) | WebView2 (جيد لكن أقل تحكمنا) | QTextLayout (جيد) | مكلف جداً |
| لغة واحدة عبر التطبيق | ✅ TypeScript | TS + Rust | Python + JS | C++ |
| runtime إضافي مطلوب من المستخدم | لا | لا | Python | لا |
| تغليف Windows | ✅ electron-builder (نمجرب ومجرب في KŌMA) | جيد | مؤلم (BT: zip محمول فقط) | مكلف |
| اكتمال نضج تغليف/تحديث | ✅ | ⚠️ | ❌ | ❌ |
| خطر نماذج محلية | لا علاقة له | لا علاقة | عالٍ (إغراء torch) | عالٍ |

**سبب عدم إضافة Tauri** (وفق تعليمات المشروع: "لا تفرض إضافة Tauri إلى Electron دون مبرر هندسي"):
لا ميزة قابلة للقياس لمشروعنا — حجم التوزيع الأصغر غير حاسم، والسحابية تلغي الحاجة لأداء native،
وإضافة سلسلة أدوات Rust ترفع كلفة الصيانة دون مكسب وظيفي. يبقى الخيار موثقاً قابلاً لإعادة النظر
(ADR-0001) لو تغيرت القيود.

## 3. البنية داخل Electron (تفصيل تنفيذي للمرحلة 12)

```
Process واحد: Electron Main (Node.js)
├── main.ts        → نافذة رئيسية واحدة + قائمة تطبيق + single-instance lock
├── ipc.ts         → تسجيل كل قنوات IPC (typed عبر src/shared/contracts)
├── services/      → كل منطق العمل (لا تستورد electron إطلاقاً — قابلة للاختبار في Node مباشرة)
│   ├── projects/  → ProjectService + BackupService (SQLite + ملفات المشروع)
│   ├── import/    → ImportService (fflate + sharp + فحوص أمان)
│   ├── ai/        → Gateway + ProviderRegistry + MockProvider + UsageTracker
│   ├── pipeline/  → Orchestrator (مسارا Editing/Translation)
│   ├── agent/     → ZenithAgent + CommandRouter + SupervisionController
│   ├── export/    → ExportService (sharp + pdf-lib + ag-psd + fflate)
│   └── typesetting/ → ShapingService (harfbuzzjs) + BidiService + TextLayout/AutoFit
├── preload.ts     → contextBridge يعرض واجهة typed فقط (لا nodeIntegration)
Renderer (Chromium)
├── React App Shell (RTL أولاً) → Dashboard / Editor / Settings / Agent Dashboard
└── تحرير النص الحي بأشكاله الصحيحة عبر Chromium نفسه + عرض مخرجات TextLayout
```

**لا خادم HTTP محلي، لا منافذ، لا عمليات فرعية** — خلافاً لـ KŌMA الذي يشغّل FastAPI sidecar.

## 4. إدارة العمليات

- `app.requestSingleInstanceLock()` — نسخة واحدة فقط.
- لا model manager ولا تنزيلات runtime (سياسة Cloud-Only).
- المهام الطويلة (استيراد/تصدير/مسارات) تعمل في main عبر async مع أحداث تقدم — لا تُجمّد الواجهة.

## 5. مسارات الملفات وحماية البيانات (Windows)

| الغرض | المسار | ملاحظات |
|---|---|---|
| بيانات التطبيق | `%APPDATA%\ZenithAIMangaStudio` | `app.getPath('userData')` |
| المشاريع | `…\projects\<project>\` | أصول أصلية للقراءة فقط + عمل + db + backups |
| مفاتيح API | `…\secure-store\` (مغلّفة DPAPI عبر safeStorage) | ADR-0005 |
| ذاكرة مؤقتة | `…\cache\` | قابلة للحذف الآمن |
| سجلات | `…\logs\` | منقّحة (بلا مفاتيح/تفويضات) |

قواعد Windows المُرمَّزة في الاختبارات: مسارات طويلة >260، UNC، أسماء محجوزة (CON/NUL)، أسماء عربية،
قفل الملفات، رفض symlink في الأرشيفات، رفض رموز NUL و`..` (مواصفة KŌMA المتبناة).

## 6. التغليف والتحديث (يُفعَّل كاملاً في الطبقة 6 — الأساس يُجهز الآن)

- electron-builder: هدف `nsis` (per-user، `oneClick:false`، تغيير مجلد مسموح) + `portable`.
- Fuses أمان (نمط KŌMA): `runAsNode:false`, `onlyLoadAppFromAsar:true`, asar integrity.
- التوقيع: hooks جاهزة بمتغيرات `CSC_LINK`/`CSC_KEY_PASSWORD` (قرار الشهادة المالية للمستخدم).
- التحديث: `electron-updater` **يُوصَّل فعلياً أو لا يُدرج** (درس KŌMA: تبعية معطلة) — مؤجل لـ L6
  بتوثيق صريح في ADR.

## 7. البدائل المهملة (موثقة للمراجعة)

- **Rust sidecar للمعالجة**: غير مطلوب — sharp/harfbuzzjs (WASM)/ag-psd تغطي الاحتياجات بأداء كافٍ
  وبلا سلسلة أدوات إضافية.
- **قاعدة بيانات سحابية/خدمة مزامنة**: خارج النطاق (لا حسابات).
- **WebView2 مباشرة دون Electron**: يفقدنا نضج التغليف/التحديث ومطابقة المرجع.
