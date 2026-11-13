# ZENITH AI MANGA STUDIO

تطبيق سطح مكتب **Windows x64** موحّد لتحرير وتنضيد المانغا والمانهوا والمانها **العربية** —
تطبيق واحد، نافذة واحدة، **كل استدلال الذكاء الاصطناعي عبر Cloud APIs فقط** (لا نماذج محلية إطلاقاً)،
مع وضعين: **Editing Only** و**AI Translation + Editing**، ووكيل ذكي مستقل (ZENITH Agent) يعمل تحت
إشرافك الكامل.

> **الحالة الحالية: Layer 1 of 6 — FOUNDATION, REPOSITORY INTELLIGENCE & CORE ARCHITECTURE.**
> الطبقة الأولى تحليل كامل للمستودعات المرجعية الثلاثة + معمارية موحدة + أساس عامل مختبر آلياً.
> كل الميزات موثقة في خارطة الطريق — لا ميزة سقطت من النطاق.
> **stage-4/المرحلة 16:** أساس تحرير النص داخل الكانفس والتراجع/الإعادة — دليله بطاريات اختبار آلية بالدرجة الأولى.
> **stage-4/المرحلة 18:** ذيل التحرير — توحيد حلّال الصناديق نهاياً (wave-2: الأنابيب/الوكيل → الحلّال الموحد) + التراجع عبر الجلسات (استعادة السجل من history عند فتح الصفحة) + بوابة توازن العوازل الاستشارية + واجهة البحث والاستبدال + دليل الاستدامة (WAL/هجرات).
> **stage-4/المرحلة 19:** تكافؤ التصدير — هارنس parity لمواضع الغليفات (293 موضعاً × 8 حالات: Δ≤0.005px مقيساً، fx:v1 ≡ القمع بايتاً ببايت) + إغلاق انحراف inscribedPadding (التصدير اليدوي عبر effectAwareQuad — القناتان بالتطابق) + قائمة مراجعة المحرر (قناة jobs:events + ReviewListPanel — تحذيرات الأنابيب تصل مساحة التحرير).
> **stage-4/المرحلة 20:** widthAtY بدلالة min-ink — اللف بفاصل سطري من هندسة الشكل (توسيط الكتلة + المسح الهابط بسقف 64 مسبراً) والاسترداد المقيس (+33% على ملاءمة الوكيل) + الانحدار البصري للكوربوس المختلط (16 حالة ذهبية ببصمات SVG والتنقيط) + خيوط QC الكاملة (مجمّع مصنَّف فوق بادئات التحذير المستقرة) + الكوربوس v9 (116 مدخلاً).
> **stage-4/المرحلة 21:** الأداء — كاش مسارات الغليفات glyph-cache:v1 (FIFO 4096 بنمط insc:v1 — شفاف بالبرهان: البارد≡الدافئ بالبايت عبر القنوات الثلاث بلا رفع نسخة) + إخلاء RSS للخطوط الكسولة (LRU بسقف احتفاظ) + إغلاق عمى البوابات لقنوات ما بعد الأساس (الطبقة الثالثة additionsPin ببرهان التقاط مزدوج حي) + ميزانية widthAtY المقيسة على المضلعات الضخمة (قرار: لا كاش wty).
> **stage-5/المرحلة 16:** الواجهة الموحّدة للتنظيف — إغلاق S5-006: 11 قناة IPC لعائلة التنظيف (عقد نقي + معالجات بلا Electron + جسر كامل) + لوحة مراجعة التنظيف (مقارنة قبل/بعد بثلاثة أوضاع + قبول/رفض بالمسار المحروس + قضايا FR-T5-014 المجمدة + تثبيت الحالات) + محرّر الأقنعة فوق محرك P07 + 174 اختباراً جديداً (البطارية 2513+1skip).
> **stage-4/المرحلة 22 (الحكم النهائي):** لوحة وكلاء مستقلة عشرة (V01..V10 + V00) أصدرت أحكام الصفوف الـ26 كلها (14 PASSED · 11 بقيود موثقة · 1 معالج) + التحليل النهائي للدفتر (صفر CRITICAL/HIGH مفتوح) + التقرير النهائي للمرحلة + معالجة عدّاء ويندوز (توكيد POSIX الواعي بالمنصة + رفع مصنوع غير حاجب) — حكم المرحلة: **PASSED WITH DOCUMENTED LIMITATIONS**، والاندماج إلى main عبر PR ببوابة العدّاء.

## البدء السريع (تطوير)

```bash
npm ci            # تثبيت الاعتماديات المقفلة
npm run typecheck # فحص الأنواع الصارم
npm run build     # بناء main/preload/renderer (esbuild)
npm test          # مجموعة الاختبارات الآلية (Vitest)
npm run dev       # تشغيل التطبيق (Electron) — على Windows/macOS/Linux Desktop
```

على Windows للتغليف: `npm run dist:win` (NSIS + Portable عبر electron-builder)،
واختبار الدخان: `npm run smoke:win`.
أحجام التوزيع المرجعية: `resources/fonts/` ≈ 11.22 MiB (منها خط CJK ‏10.11) · المثبّتان
(NSIS + Portable) ≈ 130–145 MiB — حصة خط CJK المضغوط ≈ +5–10 MiB.

## البنية

```
src/
├── shared/      # النموذج الموحد + عقود IPC/AI + i18n (ar/en) + CommandStack
├── main/        # عملية Electron الرئيسية: كل الخدمات (قابلة للاختبار في Node مباشرة)
│   ├── db/                      # SQLite (مخطط + migrations)
│   └── services/                # projects / import / ai (Gateway) / pipeline / agent /
│                                # export / typesetting (HarfBuzz+Bidi+AutoFit) / images
└── renderer/    # واجهة React — RTL أولاً — Dashboard / Editor / Settings / Agent Dashboard
resources/fonts/ # خطوط مدمجة (Noto Naskh/Sans Arabic + Noto Sans SC للمزج مع CJK — SIL OFL · 11.22 MiB)
docs/            # التوثيق الهندسي الكامل (تحت)
tests/           # unit + integration (+ ui)
```

## الوثائق

| الوثيقة | الغرض |
|---|---|
| `docs/requirements/MASTER_REQUIREMENTS.md` | المتطلبات المثبتة (المرجع الملزم) |
| `docs/requirements/ACCEPTANCE_CRITERIA.md` | معايير قبول الطبقة الأولى (22 بنداً) وبوابات المراحل |
| `docs/research/KOMA_AUDIT.md` · `KOHARU_AUDIT.md` · `BALLONS_TRANSLATOR_AUDIT.md` | تدقيق المستودعات الثلاثة بالأدلة |
| `docs/research/subagent-reports/A1..A6` | تقارير وكلاء التحليل الستة كما وردت |
| `docs/research/CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md` | دراسة مزودي Cloud AI بمصادر |
| `docs/legal/LICENSE_COMPATIBILITY_MATRIX.md` | توافق التراخيص + بنود ترفع للمستخدم |
| `docs/roadmap/FEATURE_PARITY_MATRIX.md` · `FEATURE_ROADMAP.md` | 107 ميزات مع طبقتها ومرحلتها واختبارها |
| `docs/architecture/SYSTEM_ARCHITECTURE.md` · `DATA_MODEL.md` · `WINDOWS_TECHNOLOGY_AUDIT.md` · `adr/` | المعمارية والقرارات |
| `docs/PROGRESS/LAYER_1_PROGRESS.md` | سجل حالات المراحل الـ22 |
| `docs/reports/LAYER_1_FINAL_REPORT.md` | التقرير النهائي للطبقة الأولى |

## سياسات صارمة

1. **Cloud AI فقط** — أي ميزة ذكاء اصطناعي تمر عبر AI Gateway؛ لا يوجد أي مسار استدلال محلي.
2. **Editing Only** يعمل دون أي استدعاء AI — مُثبت باختبار آلي (`mode-a-makes-zero-ai-calls`).
3. مفاتيح API (إن أدخلتها) في مخزن آمن (safeStorage/DPAPI) — لا تُكتب في الكود أو السجلات أبداً.
4. الصور الأصلية للقراءة فقط ولا تُستبدل أبداً (non-destructive).
5. لا نظام حسابات — التطبيق محلي بالكامل عدا مزودات AI التي تختارها أنت.

## المراجع

مبني على تحليل معمق (وليس نسخاً) لـ: KŌMA Studio (MIT) · Koharu (MIT/Apache-2.0) ·
BallonsTranslator (GPL-3.0 — **مرجع سلوكي فقط، لا كود**). التفاصيل في `docs/research/`.
