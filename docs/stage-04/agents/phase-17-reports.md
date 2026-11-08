# PHASE 17 — تقارير الوكلاء (FR-T4-014 تكامل العرض: جسر fx:v1 + خطوط المعاينة + توحيد الصناديق)

> **الفرع:** `stage-4/arabic-rtl-typesetting` · **الأساس:** `e28b94e` (نافذة P16 التكميلية)
> **المنهجية:** 80 وكيلاً بالنمط القائم (تحليل → عقود → تصميم → حاضنات → تكامل → صيد → بوابات → هبوط BIT-EXACT → تحقق مستقل)
> **حادثة الجلسة:** أُعيد تدوير بيئة التنفيذ بعد اللوحات A/B/C و3.5/6 من D — ضاعت الأصول المحلية (تقارير اللوحات + الحاضنات) **وفُقد صفر بايت من GitHub**؛ أُعيد التحقق من الحقيقة (`e28b94e` · بوابات ثلاث 1109) وأُعيد تنفيذ التنفيذ فوق استنساخ جديد بقرارات المالك المحفوظة (D1–D8 — وثيقة الاسترداد `phase17-reports/P17-RECOVERY-STATE.md` خارج الشجرة). هذا الملف يوثق **ما هبط فعلاً في الشجرة**.

---

## أ) نطاق المرحلة (كما حُدد في ADR-0016/0018 وذيل تقدم 16)

FR-T4-014 «تكامل العرض»: المعاينة تستهلك **نتيجة المحرك نفسها** للتأثيرات — لا تقريب CSS وحده:
1. **قناة `fx:v1`** (قرار D8 — المفتاح الموحد): رندر كومة التأثيرات عبر المحرك الواحد → SVG → PNG (rasterizeEffects) → bytes عبر IPC (structured-clone — مثبت 14/14 في لوحة A قبل الحادثة).
2. **قناتا `fonts:list` / `fonts:read`** (قرار D5) + تسجيل @font-face في الرندرر: فوري للعربيّين (~1.10MiB) وكسول لـ SC (10.6MB) — «التسجيل عملية main فقط؛ الواجهة تتلقى القوائم عبر IPC» (fontRegistry.ts حرفياً قبل 17).
3. **توحيد حلّال الصناديق** (قرار D2): الموجة 0 (قفل مصفوفة الصناديق الذهبية) ثم الموجة 1 (إعادة توجيه حلّال التصدير الداخلي ipc.ts:542 → `resolveTextBox`).
4. **الانحدار البصري المختلط → 20 حالة** (قرار D4 — MV-01..MV-20 بقفل SHA مزدوج).
5. مؤجل بقرار موثق: موجتا runtime.ts/zenithAgent.ts (بصمات مجمدة) → P18 · `widthAtY` → P20.

## ب) ما هبط — النواة الرئيسية (P17-R1)

| الملف | الحالة | الحصاد |
|---|---|---|
| `src/shared/contracts/ipc.ts` | معدَّل +103 | `fxRender:'fx:v1'` + `fontsList:'fonts:list'` + `fontsRead:'fonts:read'` + 7 أنواع عقود (FxRenderRequest اتحاد أ/ب · FxRenderResponse{fxVersion,ok,neutral,png,svg,box,issues} · FontsListEntry · FontsReadResult) |
| `src/main/services/typesetting/computeEffectsRender.ts` | **جديد** 332س | المعالج النقي بنمط computeTextLayout حرفياً (قرار D3): اتحاد (أ) ثلاثي الكتلة / (ب) تنضيد حر · بوابة validateEffectStackV2 ثم محايدة isVisuallyNeutral ⇒ `neutral:true` (الجسر يتخطى) · فشل مصنّف لا Error مقذوف (NFR-T4-004) · كاش LRU سعة 32 (قرار D6 — مستوى 1) بمفتاح JSON قياسي مستقر (انحراف موثق: الطبيعي المُسوّى كان يخدم ردوداً محايدة لطلبات فاسدة — قُيس فأُصلح) + `fxCacheStats()` للاختبار |
| `src/main/services/typesetting/fontRegistry.ts` | معدَّل +68 | `list()` (الثلاثة المضمّنة + محاور VF + bytes) + `readByFamily()` (فهرس معروف حصراً — **لا اجتياز مسار ممكن بنيوياً**) + `EAGER_FAMILIES` (العربيّان فوري · SC كسول — قرار D5) |
| `src/main/ipc.ts` | معدَّل +46/−5 | تسجيل القنوات الثلاث بنمط text:layout (ensureShaper أولاً) + **الموجة 1**: حلّال التصدير الداخلي `region?.bbox ?? layer?.bbox ?? {40,40,300,120}` → `resolveTextBox(region, layer, page)` |
| `src/shared/i18n/index.ts` | معدَّل +25 | 11 مفتاحاً ×2 (fxPreviewEngine/fxPreviewFallback/fxRenderFailed/fxRenderEmpty/fontsBundled/fontsReady/fontsLazyPending/fontsRegisterFailed/fxBridgeActive/fxBridgeOff/fxPngStale) — إعادة اشتقاق موثقة لمفاتيح B06 المفقودة |

### انزياح F4 المقيس (البديل القديم 300×120 مقابل الموحد 40%w×20%h)
| الصفحة | Δw | Δh |
|---|---|---|
| 800×1200 | +20 (+6.7%) | +120 (**+100%**) |
| 1200×1800 | +180 (+60%) | +240 (**+200%**) |
| 1080×2400 (ويبتون) | +132 (+44%) | +360 (**+300%** — الأسوأ، أُغلق بالموجة 1) |

## ج) ما هبط — جسر الرندرر (P17-R2)

| الملف | الحالة | الحصاد |
|---|---|---|
| `src/main/preload.ts` + `src/renderer/windowShim.ts` | معدَّل | كشف القنوات الثلاث بنمط textLayout (نوع ZenithApiP17 موسّع محلياً — انحراف موثق: العقد المشترك مجمّد على سطح 16) |
| `src/renderer/index.html` | معدَّل | **CSP**: `img-src 'self' file: data:` → `… data: blob:` (قرار D1 — PNG المحرك عبر URL كائن محلي المصدر، صفر مصادر شبكية) |
| `src/renderer/styles.css` | معدَّل | **تحييد قاعدة body** (قرار D5/C — «يلتقط»): `'Noto Naskh Arabic', 'Segoe UI'…` → `'Segoe UI', Tahoma, sans-serif` — العائلة تُسجَّل @font-face للكانفس فلا تلتقط واجهة المستخدم |
| `src/renderer/fonts/fontLoader.ts` | **جديد** 136س | ensureBundledFonts (الفوريان) + ensureFont (كسول — طلب عند الحاجة) · حارس jsdom (بلا FontFace ⇒ تدهور موثق بلا رمي) · خصم الرحلات المتزامنة + تذكير النجاح |
| `src/renderer/editor/FxPreviewLayer.tsx` | **جديد** 181س | الجسر المرحلي (قرار D7 — بلا جراحة في TextLayerEditable): fxRender → Blob → createObjectURL → `<img>` (pointer-events:none · فوق تقريب CSS القائم بلا إزالته — fallback محافظ) · **إلغاء إلزامي ثلاثي** (إعادة تشغيل المؤثر + إخلاء + استجابة متأخرة بعد التبديل) · خصم الرحلات المشتركة (مستوى 2 من D6 — النسخة البسيطة الموثقة) |
| `src/renderer/app/EditorWorkspace.tsx` | معدَّل +64 | ensureBundledFonts عند فتح المشروع (نار وانسيَ) + FxPreviewLayer واحدة للكتلة المحديدة غير المحايدة داخل .page-canvas (×zoom) + شارات حالة (fxBridgeActive/fxPreviewFallback/fontsReady) |

## د) البطاريات والقفل المزدوج (41 + 16 = 57 اختباراً جديداً)

| البطارية | الملف | الحصاد |
|---|---|---|
| fx-render (22) | `tests/unit/fx-render.test.ts` | مسبار حي بمشكّل Naskh الحقيقي + sharp: الأنواع الخمسة · تحويل-فقط · شفافية · تدرج+تفريغ · كومة الخمسة · محايدة ⇒ neutral · بوابة مصنّفة (نوع مجهول/غير منتهٍ/لون فاسد/ليس مصفوفة) · فشل مصنّف بلا رمي · PNG magic bytes · fxVersion/engineVersion · **الكاش** (hits تزداد + bytes متطابقة) |
| fx-render-block (2) | `tests/integration/fx-render-block.test.ts` | الفرع (أ) فوق قاعدة مشروع حقيقية: كتلة بكومة ترندر · كتلة غائبة ⇒ مصنّف |
| **قفل الصناديق الذهبية** | `tests/unit/golden-box-lock.test.ts` | **37 حالة ×2 حلّالاً** (الموحد + مرجع الأنابيب) بقفل SHA مزدوج: تعريفات `6dd2b7a621ae7e9b5ecf2dcb91f2cda6121b8e91dda0db37e12bf9c3781799fd` · مخرجات `d3265e520b620da4c74a04d2b85d786161c6e3f619a59bc9959cd647c3cb0fdf` + توثيق انزياح F4 داخل الاختبار |
| **MV-01..MV-20** | `tests/unit/mv-matrix.test.ts` | 20 حالة مختلط×تأثيرات (عربي بمشكّل/لاتيني/CJK/مختلط × الخمسة+تحويل+شفافية+كومة+محايد): 20 دبيس PNG + قفل مزدوج: تعريفات `909fe801cf17a293882c99b38abfd12fcd14827cd9ea56cd024afbcd9a756d2d` · بصمات `9963d73a918373b5e2f40db1d11539531c3c5cd764db57e36597b0341772b735` (حتمية ×2 تشغيلتين مقيسة) |
| fonts-channels (13) | `tests/unit/fonts-channels.test.ts` | list()=3 عائلات (أسماء/ملفات/bytes/محاور) · eager صحيحان وSC كسول · readByFamily bytes بالبت مقابل الملف · مجهولة ⇒ FONT_FAMILY_UNKNOWN · تطبيع حالة/فراغات |
| fx-bridge (16) | `tests/ui/fx-bridge.test.tsx` | دورة الحياة كاملة بموك URL: رندر img + مصدر blob · محايد/فاشل ⇒ null · **إلغاء مرة واحدة بالضبط عند الإخلاء (D1)** · تبديل الطلب ⇒ إلغاء القديم · خصم الرحلات · fontLoader يتدهر بأمان في jsdom · دخان EditorWorkspace (شارات الحالة) |

## هـ) إعادة قفل موثقة (بوابات p16-gates — نمط relock المسؤول)

- **V8-ZERO-SHIFT**: الطبقة ب (هضم السلوك **بالبیت** `4,003B/69efb49c…` — المحرك لم يتحرك ذرة) والطبقة أ (دبس المصدر) أُعيد قفلها بعد تعديل fontRegistry المصرّح به (D5): `7959c5962901` → `29c2781e8897` · المركّب `1c2af912…` → `b271059f…` — موثق في `v8-source-pin.json` بجدول `relockAuthorization` وجدول note كامل.
- **FROZEN**: نافذة P17 الموثقة (إضافة computeEffectsRender [D3] + تعديل fontRegistry [D5]) في `gate-lib.ts` (`FROZEN_ALLOWED_ADDITIONS/MODIFICATIONS`) — البوابة ما زالت تصفر أي شيء آخر في typesetting.
- **CHANNELS-OK**: صيغة الاسم المستعار `wire=key` (مطلوبة لـ `fx:v1=fxRender` — المشتق الجَملي يعطي fxV1): **12/12** للقنوات الأربع (text:layout + الثلاث الجديدة) عبر الطبقات الثلاث (contracts/ipc/preload) + الملفان المقفولان بالبت.
- **الحصيلة: ALL-GATES-OK 6/6** (FROZEN · DEPS · CHANNELS · AGENT · V8-ZERO-SHIFT · DETERMINISM).

## و) البوابات الختامية (فوق الشجرة المهبطة)

- typecheck: **0/0** (العقدان node/web)
- eslint: **0 أخطاء** / 201 تحذيراً (أساس 196 + 5 `no-explicit-any` في اختبار ui الجديد — النمط القائم نفسه)
- vitest: **85 ملفاً / 1166 اختباراً (1165✓ + تخطٍّ موروث واحد)** — أساس 1109 + 57، **صفر انحدار** (بطارية 14/14 الأصلية للجسر وبطاريات 16 كلها خضراء بلا تعديل)
- build ✓ (bundles node/web)
- الملفان المقفولان الأبديان runtime.ts/zenithAgent.ts: **صفر بايت متغير** (قناة CHANNELS + git diff)

## ز) الانحرافات الموثقة (كلها بقرار مسوَّل)

1. اسم عضو العقد `fxRender` للسلك `fx:v1` (تقدم ADR-0018 كان يسميه effectsRender) — المفتاح السلكي الموحد `fx:v1` مستقر (قرار D8)؛ الاسم الداخلي تبع التسمية القائمة (effectsValidate) وتوفره صيغة الاسم المستعار في CHANNELS-OK.
2. ZenithApi وُسّع محلياً في preload/windowShim (ZenithApiP17) — العقد المشترك منصوف على سطح 16؛ الدمج النظيف عند نافذة عقد مستقبلية.
3. كاش D6 النسخة البسيطة (خصم رحلات لا LRU عناوين URL مشتركة) — الخيار الصريح في تكليف R2؛ مشاركة عناوين URL بين مكونات تحتاج عدّ مراجع (تعقيد بلا حاجة اليوم).
4. FxPreviewLayer يحصل على `zoom` + `onResult` اختيارية — محاذاة الإحداثيات داخل .page-canvas وتغذية الشارات.
5. الشارات في canvas-toolbar لا شريط engine-status (الشريط داخل TextLayerEditable المحمي — بلا جراحة بقرار D7).

## ح) مؤجل بقرار (مسند في التقدم)

- موجتا **runtime.ts/zenithAgent.ts** (إعادة توجيه حلّالي الأنابيب/الوكيل إلى resolveTextBox) → **P18** (بصمات مجمدة — قرار D2 الموثق من جلسة ما قبل الحادثة).
- **widthAtY** → **P20** (لوحة المحرك — قائم من P13).
- تكافؤ البكسل الكامل معاينة/تصدير (parity harness) → **P19** بنص المصفوفة — 17 هبط **الجسر** (المعاينة تستهلك PNG المحرك) لا الهارنس.
- دبس مصدر computeEffectsRender.ts في v8-source-pin (توصية NEW-16-F05-01 الطبقة الثالثة) → 21 مع القرار القائم.
