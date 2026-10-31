# تدقيق مستودع Koharu — التقرير الهندسي الكامل (PHASE 03)

| البند | القيمة |
|---|---|
| المستودع | https://github.com/mayocream/koharu |
| Commit المُدقَّق | `cba6e46f36bf34d6e28b9500909084a129431e3a` (2026-10-30) |
| الترخيص (تحقق مباشر) | **MIT OR Apache-2.0** (ملفا `LICENSE-MIT` و`LICENSE-APACHE`) |
| مصادر التدقيق | تقارير الوكلاء A1–A6 + تحقق الوكيل الرئيسي |

---

## 1. البنية الفعلية (VERIFIED)

Rust workspace (21 crates، ~179K سطر) + Tauri بـ **tauri-runtime-cef** (Chromium مدمج) + واجهة
Next.js 16/React 19. الاستدلال **محلي بالكامل** (LibTorch/llama.cpp/stable-diffusion.cpp تُنزَّل وقت
التشغيل) مع 13 مزود ترجمة سحابي (`crates/koharu-translator/src/remote/*`). الواجهة تشمل locale
عربي (`packages/koharu/public/locales/ar/translation.json`) لكن **بدون تفعيل RTL فعلي للواجهة**
(`packages/ui/src/components/direction.tsx` موجود ولا يستهلكه أحد).

## 2. ما يُستفاد منه (الأفضل بين المراجع الثلاثة في مجاله)

| المجال | المسار الفعلي | القرار لصالح Zenith |
|---|---|---|
| **Shaping + Bidi** | `crates/koharu-renderer/src/{shape.rs, script.rs, layout.rs, segment.rs}` — HarfRust لكل سياق-سكربت واحد، تقسيم أسطر بمستويات bidi ثابتة، إعادة ترتيب UAX#9 L2 (`reorder_visual` layout.rs:2073-2107) | **الخوارزمية المرجعية المعتمدة** لمنضد Zenith — تُعاد كتابتها TypeScript عبر harfbuzzjs (قرار ADR-0006) |
| **AutoFit** | `layout.rs:194-238` بحث ثنائي (8 مجسات + تنقيح)؛ وضع الفقاعة يبحث من الأكبر للأصغر (غير رتيب) | **يعتمد** في TextLayout (مرحلة 17) |
| **Bidi للفقاعات (lobes)** | `layout.rs:166-171`, `bubble.rs` — خلايا تدفق بتحليل محدب + كشف أعناق | **مؤجل للطبقة 4** (Bubble Editor) — مسجل في المصفوفة |
| **نص عمودي** | `WritingMode::VerticalRl` + `vert`/`vrt2` (`layout.rs:44-57`) | **مؤجل للطبقة 3/4** (للأصل الياباني) |
| **نموذج المستند ECS + Revisions** | `crates/koharu-scene/src/{schema.rs:44-63, change.rs}` — مكونات (Project/Page/TextGroup/RasterLayer/SourceText/Translation/…) وترقيم مراجعات Change{from,to} | **الفكرة المعتمدة** في Data Model: مكونات + سجل مراجعات قابل للتراجع (يعاد في TS + SQLite) |
| **تخزين المشروع** | `crates/koharu-storage/src/format.rs` — لقطتان متناوبتان `state-{a,b}` + BLAKE3 + blobs بعنونة المحتوى | **الفكرة المعتمدة**: حفظ ذري بلقطات متناوبة (يعاد في Zenith: DB + ملف حالة) |
| **عقود IPC مولدة** | `packages/bridge/src/protocol.ts` (specta) + قنوات typed | **النمط المعتمد**: عقود IPC مكتوبة النوع في `src/shared/contracts` (بدون codegen Rust) |
| **مزودات سحابية للترجمة** | `crates/koharu-translator/src/remote/{openai,deepl,…}.rs` + `prompt.rs` (JSON صارم `{translations:[{id,text}]}`) + `error.rs` (تصنيف QuotaExceeded) | **تصميم يُنقل** إلى Provider Adapters (TS) مع نفس عقد JSON الصارم |
| **أقنعة المفاتيح** | `crates/koharu-secrets/src/lib.rs` (keyring + `[REDACTED]`) | يُستكمل بنموذج KŌMA Electron (safeStorage) الأنسب لبيئة Electron |
| **اختبارات التخزين** | `crates/koharu-storage/src/tests.rs:44-67` (تعافٍ من كتابة ممزقة) | **يُعاد تنفيذ الاختبار نفسه** في Zenith (test #2 في خطة A6) |
| **استيراد zip آمن بالذاكرة** | `crates/koharu-app/src/commands/import/zip.rs:121-158` (ترتيب طبيعي، تخطي __MACOSX، أسماء unicode) | **تُعاد الحالات الاختبارية نفسها** في Zenith (fflate + اختبارات) |
| **PSD طبقات** | `crates/koharu-psd/src/writer.rs` | فكرة معتمدة؛ التنفيذ في Zenith عبر ag-psd (TS) |

## 3. ما لا يُتبنى

- **كل طبقة الاستدلال المحلي**: `koharu-ml` (23 عائلة نماذج)، `koharu-runtime` (تنزيل CUDA/ROCm/حزم)،
  `koharu-{torch,llama,diffusion}-sys` — تعارض كامل مع Cloud-Only + أحجام ضخمة.
- **CEF runtime** (tauri-runtime-cef): كتلة native عملاقة غير ضرورية لنا — Electron يوفر Chromium مضمناً.
- **Rust ككل**: قرار ADR-0001 — لغة واحدة (TypeScript) عبر التطبيق لتقليل صيانة سطح المكتب، مع
  إبقاء إمكانية Rust sidecar مستقبلاً **فقط** لو أثبتت الحاجة (غير متوقعة لأن كل AI سحابي).

## 4. اكتشافات حاسمة

1. **لا حقل اتجاه (direction) في مكوّن النص** (`koharu-scene/src/components/text.rs` — وكيل A6): حتى
   أفضل المراجع لم يجعل الاتجاه مواطناً من الدرجة الأولى — **Zenith يجعل `direction` و`script` حقلين
   إجباريين في نموذج النص من اليوم الأول** (مرحلة 10).
2. المحاذاة الافتراضية للفقرات RTL تبقى `Left` على مستوى المحرك (`layout.rs:747`) — Zenith يعكس ذلك:
   الافتراضي للعربية `Right`/`Center`.
3. **سجل التراجع في الذاكرة فقط** (`koharu-scene/src/session.rs:18-26`): يضيع بالإغلاق — Zenith يثبّت
   History في قاعدة البيانات (اختبار إلزامي #24 من خطة A6).
4. **لا retry في koharu-translator إطلاقاً** — Zenith ينفذ Retry/Backoff في البوابة (اختبار #11).
5. لا UI RTL رغم وجود ترجمات عربية — يثبت أن "وجود ملف ترجمة" لا يعني "دعم RTL": اختبار Zenith
   يتحقق من `dir` الفعلي لا من وجود المفاتيح فقط.

## 5. توافق Windows

NSIS + MSI مع SignPath + CI على windows-latest [VERIFIED] — ناضج، لكن البنية (CEF + libtorch) ليست
ذات صلة بمسارنا. **الدرس المُتبنّى**: CI على windows-latest من اليوم الأول.

## 6. قرار الوكيل الرئيسي (STEP B)

Koharu = **المرجع الأول لهندسة المحتوى** (نموذج بيانات، تخزين، عقود مزودين، خوارزميات تنضيد عربي
مُثبتة باختبارات). يعاد تنفيذ الأنماط في TypeScript دون نسخ كود Rust (رغم أن الترخيص يسمح — القرار
لغوي/تشغيلي موثق في ADR-0001). لا يُتبنى أي شيء من طبقة النماذج المحلية.
