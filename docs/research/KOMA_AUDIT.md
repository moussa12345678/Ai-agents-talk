# تدقيق مستودع KŌMA Studio — التقرير الهندسي الكامل (PHASE 02)

| البند | القيمة |
|---|---|
| المستودع | https://github.com/klaus-2/koma-studio |
| Commit المُدقَّق | `9f07faf9b41e9c0064d598331a457d0e22e4c2a1` (2026-10-31) |
| الترخيص (تحقق مباشر من `LICENSE`) | **MIT** — Copyright (c) 2026 Klaus |
| مصادر التدقيق | تقارير الوكلاء A1–A6 (`docs/research/subagent-reports/`) + تحقق الوكيل الرئيسي |

---

## 1. البنية الفعلية (VERIFIED)

Monorepo بنظام Bun + Turborepo. **v1 سطح المكتب: Electron 44 + Vite 6 + React 19 + TypeScript + Tailwind 4 + zustand 5 + electron-builder 26** (تحقق مباشر من `apps/electron/package.json`: react ^19.2.0, electron ^44.9.3, electron-builder ^26.4.1, typescript ^5.3.0). نسخة v2 تجريبية على Tauri 2/Rust (`apps/tauri/`). محرك AI: Python FastAPI sidecar محلي (`packages/mini-backend/app.py`) بنماذج ONNX/torch **تُنزَّل وقت التشغيل** — لا أوزان ملتزمة في المستودع. خادم مصادقة اختياري Express (`apps/auth-server/`).

## 2. المكونات القابلة لإعادة الاستخدام (مع الأدلة)

| المكوّن | المسار الفعلي | التقييم لصالح Zenith |
|---|---|---|
| قشرة Electron + React + TS | `apps/electron/electron/main.ts`, `apps/electron/main.tsx` | **نقطة الانطلاق المعمارية المعتمدة** — نفس البنية المستهدفة لـ Zenith (قرار ADR-0001) |
| واجهة RTL عربية | `packages/interface/src/i18n/langs/ar.ts` + `i18n/index.tsx:180` يضبط `document.documentElement.dir="rtl"` | **يعاد استخدام النمط حرفياً** (نمط، ليس كوداً منسوخاً) — الوحيد بين المراجع الثلاثة بواجهة RTL مُفعّلة |
| تنقل مرحلي Stage-based pipeline | `packages/interface/src/aio-stages/{transport,detectText,merge}.ts` | **REUSABLE-WITH-ADAPTER**: استبدال النماذج المحلية بمزودات سحابية عبر Gateway |
| مزودات ترجمة سحابية (8) | `packages/mini-backend/models/translation/providers/{openai_gpt,claude,gemini,google,microsoft,deepl,yandex,custom}.py` | **REFERENCE-ONLY** (Python): تُعاد كتابة أنماطها (base URL، رسائل، batch) في TypeScript |
| كتالوج نماذج سحابية | `packages/mini-backend/core/cloud_registry.py` (`CloudModelSpec` + `_ProviderAccount`) | **نمط يُعاد تنفيذه** في Provider Registry لـ Zenith (متاحية حسب وجود مفتاح) |
| إعادة محاولة HTTP | `packages/mini-backend/core/http_retry.py` (يحترم `Retry-After`، يعيد 429/502/503/504) | **نمط يُتبنّى** في AI Gateway |
| تنظيف سحابي مُبلط | `packages/mini-backend/services/cloud_cleaning.py` (تقطيع ≤1800px، تداخل 160px، ≤2 متزامن) | **تصميم يُدرس** لمرحلة Inpainting في الطبقة 2 |
| تنسيق مشروع ZIP (manifest + أصول) | `packages/types/src/{workspace-package.ts, workspace.ts}` | **الفكرة تُعاد** (حاوية ZIP/مجلد بأصول) — يُعرَّف مخطط Zenith الخاص |
| أمان مفاتيح Electron | `apps/electron/electron/modules/llm-profiles.ts:148-195` (safeStorage→DPAPI→envelope في `userData/secure-store`) | **النموذج المعتمد حرفياً** لـ Zenith (توصية A5) |
| فحص zip آمن | `apps/electron/electron/modules/mini-backend-runtime-parts.ts:183-323` (`resolveSafeZipEntryTarget`) | **المواصفة المعتمدة** لاستخراج الأرشيفات في Zenith |
| تغليف Windows | `apps/electron/package.json` (electron-builder, NSIS, fuses) + `resources/installer.nsh` | **يُتبنّى** مع تعديلات (nsis بدل nsis-web، perMachine:false) |

## 3. ما لا يُعاد استخدامه (مع السبب)

- **كل نماذج mini-backend المحلية** (detection/ocr/inpainting/enhance المحلية + local translators):
  تعارض مباشر مع سياسة Cloud-Only (مثل: `models/detection/comic_text_detector/detector.py`).
- **آلية تنزيل الموديلات** (`apps/electron/electron/model-manager/`): ممنوعة بالسياسة ذاتها.
- **Auth server والمصادقة**: مستبعدة من نطاق Zenith (لا نظام حسابات).
- **قوائم النماذج UI (ModelRankings)**: لا مقابل لها في بنية Cloud-Only.

## 4. اكتشافات حاسمة (عيوب يجب عدم تكرارها)

1. **[MISSING] Undo/Redo مركزي**: لا يوجد مكدس تراجع موحد في الواجهة (وكيل A2) — Zenith ينفذ
   CommandStack من الطبقة الأولى (مرحلة 16).
2. **[MISSING] تنضيد عربي صحيح في الـ canvas**: المحرك يرسم حرفاً حرفاً باتجاه LTR فقط
   (`renderText.core.ts:137-193`, `renderText.draw.ts:340-365`) — **يكسر العربية بصرياً** (وكيل A3).
   Zenith لا يتبنى هذا المسار؛ يعتمد Shaping عبر HarfBuzz-WASM + bidi.
3. AutoFit هابط خطي 1px (`renderText.measure.ts:190-265`) — أبطأ من البحث الثنائي؛ يُعتمد Binary search.
4. electron-updater معرَّف لكن غير مستخدم أبداً (وكيل A5) — Zenith إما يوصله فعلياً أو لا يضعه.
5. لا Windows CI job في `.github/workflows/` — Zenith يضيف workflow windows-latest من الطبقة الأولى.

## 5. توافق Windows

- NSIS + portable zip عبر electron-builder [VERIFIED]، توقيع إجباري مفعّل، fuses أمان كاملة — بنية تغليف
  صحيحة وتُتبنى. أوجه القصور: لا Windows CI، والـ NSIS الافتراضي `perMachine:true` (يتطلب صلاحيات
  مدير) — Zenith يستخدم per-user افتراضياً.

## 6. قرار الوكيل الرئيسي (STEP B)

- **المصدر المرجعي الرئيسي لقشرة سطح المكتب وسير المراحل** (كما حدد برومجت المشروع) — القرار مؤكد
  بالأدلة أعلاه، ويُسجل في ADR-0001.
- يحظر نسخ أي كود Python أو مسارات النماذج المحلية. ما يُعاد استخدامه هو **الأنماط والبنية** (MIT يسمح
  بأكثر من ذلك، لكن سياسة Cloud-Only تمنع الجزء الأكبر من الوظائف المحلية).
- كل ميزة KŌMA التي لا تنفذ في Layer 1 مسجلة في `docs/roadmap/FEATURE_PARITY_MATRIX.md` بطبقتها
  ومرحلتها.
