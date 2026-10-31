# مصفوفة توافق التراخيص — LICENSE COMPATIBILITY MATRIX (PHASE 05)

| البند | القيمة |
|---|---|
| المشروع | ZENITH AI MANGA STUDIO |
| تاريخ التدقيق | 2026-11-01 |
| نطاق القرار | يجب أن يبقى خيار التوزيع (مفتوح/مغلق) **متاحاً** للمستخدم — لا قرار قانوني نيابة عنه |

---

## 1. تراخيص المستودعات المرجعية (تحقق مباشر من ملفات LICENSE)

| المستودع | الترخيص | متحقق من | الاستخدام المسموح في Zenith |
|---|---|---|---|
| klaus-2/koma-studio | **MIT** | `LICENSE` (سطر 1) | السماح بإعادة استخدام الأنماط/الكود مع إبقاء الإشعار — القرار الحالي: أنماط معمارية فقط |
| mayocream/koharu | **MIT OR Apache-2.0** (مزدوج) | `LICENSE-MIT`, `LICENSE-APACHE` | الأكثر تساهلاً — القرار الحالي: إعادة تنفيذ الخوارزميات في TS (سماح كامل لكن قرارنا لغوي/تشغيلي) |
| dmMaze/BallonsTranslator | **GPL-3.0-or-later** ⚠️ | `LICENSE` + `pyproject.toml:11` | **ممنوع نسخ أي كود**. مرجع سلوكي فقط (Clean-room). تشغيله كأداة خارجية ليس إعفاءً تلقائياً |

## 2. اعتماديات Zenith المختارة (runtime — تُشحن مع المنتج)

| الحزمة | الغرض | الترخيص | توافق Windows x64 | ملاحظات الامتثال |
|---|---|---|---|---|
| electron | قشرة سطح المكتب | MIT | ✓ (ثنائيات رسمية) | آمن للاستخدام المغلق |
| react / react-dom | واجهة | MIT | ✓ | آمن |
| typescript | لغة | Apache-2.0 | ✓ | آمن |
| better-sqlite3 | تخزين | MIT | ✓ (prebuilt) | آمن |
| sharp | معالجة صور | Apache-2.0 (يعتمد libvips بترخيص LGPL-2.1+ ارتباط ديناميكي) | ✓ (prebuilt) | الامتثال القياسي: استخدام المكتبة عبر ارتباط ديناميكي مسموح للتوزيع المغلق مع الإشارة إلى libvips ونسخة LGPL نصها في مجلد التراخيص — سيُفعل في الطبقة 6 (التغليف) |
| harfbuzzjs | تشكيل عربي (HarfBuzz→WASM) | MIT (وHarfBuzz نفسه MIT القديم) | ✓ (WASM خالص) | آمن |
| pdf-lib | تصدير PDF | MIT | ✓ | آمن |
| ag-psd | قراءة/كتابة PSD | MIT | ✓ | آمن |
| fflate | zip/cbz | MIT | ✓ | آمن |
| zustand | إدارة حالة | MIT | ✓ | آمن |

**حظر صريح داخل الاعتماديات (بسبب السياسة أو الترخيص):** onnxruntime, torch, transformers, llama.cpp,
أي حزمة تنزيل أوزان، py7zr (LGPL — غير ضرورية أصلاً؛ بدأنا بـ fflate)، وأي غلاف لنماذج محلية.

## 3. اعتماديات التطوير فقط (لا تُشحن)

vitest (MIT), jsdom (MIT), esbuild (MIT), electron-builder (MIT), eslint (MIT), typescript-eslint (BSD-2),
prettier (MIT), @types/* (MIT) — لا تمس المنتج النهائي.

## 4. الأصول المدمجة

| الأصل | المصدر | الترخيص | الالتزام |
|---|---|---|---|
| NotoNaskhArabic-VF.ttf | google/fonts (ofl/notonaskharabic) | **SIL OFL 1.1** | ملف OFL مرفق (`resources/fonts/OFL-Naskh.txt`) + منع إعادة البيع منفرداً كخط |
| NotoSansArabic-VF.ttf | google/fonts (ofl/notosansarabic) | **SIL OFL 1.1** | `resources/fonts/OFL-Sans.txt` |

## 5. مخاطر مكتشفة في المراجع (موثقة كدروس — غير متبناة)

| الخطر | المصدر | المعالجة في Zenith |
|---|---|---|
| comic-text-detector أوزان GPL-3.0 (توثيق KŌMA نفسه `docs/THIRD-PARTY-NOTICES.md`) | koma-studio | غير متبناة أصلاً (Cloud-Only) |
| مفتاح API مدمج في المصدر | BallonsTranslator `ocr_lens_proto.py:254` | ممنوع: فحص CI + اختبار "لا أسرار في الكود" |
| مفاتيح في ملفات config بتشفير XOR | BallonsTranslator `secret_store.py` | safeStorage/DPAPI فقط |
| مفاتيح تُصدَّر نصاً صريحاً | BallonsTranslator `llm_profiles.py:450` | التصدير يحمل `has_key` فقط |

## 6. بنود تُرفع للمستخدم (لا تُحسم من تلقاء النفس)

1. **نموذج ترخيص Zenith النهائي** (مغلق تجاري؟ مفتوح MIT؟ مفتوح GPL؟): البنية الحالية **تحفظ كل
   الخيارات مفتوحة** (لا كود GPL داخل، وكل الاعتماديات متساهلة). القرار للمستخدم قبل التوزيع العام.
2. لو رغب المستخدم مستقبلاً في **نسخ كود من BallonsTranslator** أو تشغيله كمكوّن: يتطلب قراراً قانونياً
   صريحاً (سيفرض GPL على المشتقات الموزعة) — خيار "المرجع السلوكي فقط" هو الوضع الافتراضي الآمن.
3. التوقيع الرقمي لبرنامج Windows (شهادة): قرار مالي للمستخدم؛ خطوات التوقيع موثقة وجاهزة للتفعيل.

## 7. إجراءات الامتثال المعمول بها في المستودع

- مجلد `resources/fonts/` يحمل تراخيص الخطوط المرفقة.
- `THIRD_PARTY_NOTICES.md` سيُستكمل عند التغليف (الطبقة 6) بكل تراخيص الاعتماديات الشاملة.
- فحص آلي في CI: `npm ls --omit=dev` + فحص حزم محظورة، وفحص "لا أسرار" قبل أي release.
