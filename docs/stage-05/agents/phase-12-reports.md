# STAGE 05 / PHASE 12 — AGENT PANEL ARCHIVE (VERBATIM)

> FR-T5-003 · row 12 · head `ac02752` (branch `stage-5/ai-cleaning-redrawing`).
> Verbatim archive of the 10-agent panel + the two channel-death records. The corpus
> generator and twin were written by the orchestrator's own hand after three consecutive
> channel deaths of the corpus agent (backend context deadlines — two distinct failure
> modes); this substitution is recorded in §M07 below, verbatim, per the phase-10/11
> honesty doctrine. The orchestrator alone committed.

---

# L01 — جنائي النموذج والعقود المشتركة (wave 1 · read-only)

**النطاق**: بحث قراءة-فقط. المستودع `fresh-clone-s5p12` @ `ac02752` فرع `stage-5/ai-cleaning-redrawing`. لم يُكتب ولم يُعدّل أي ملف؛ المسابر أدناه حسابية بحتة (`node -e`) بلا أثر قرصي. كل ادعاء أدناه إما مقروء بعيني (FINDING) أو استدلال صريح (HYPOTHESIS).

---

## §1 التوثيقات (مع الإحالات file:line)

### 1.1 CleanupIntent — هل «background-restoration» موجود؟

- **FINDING**: نعم، موجود حرفياً كعضو ثالث في الاتحاد:
  - `src/shared/cleaning/model.ts:77` — `export type CleanupIntent = 'text-removal' | 'bubble-cleanup' | 'background-restoration' | 'manual-repair';`
  - مصدَّقاً في المدقق: `src/shared/cleaning/validation.ts:108` (`INTENT_KINDS` تشمل الأربعة) ويُفحص في `validateIntent` عبر `validation.ts:438-439` (كود `INTENT_KIND_INVALID`).
  - `rg background-restoration` في `src/` يُطابق **هذين الموضعين فقط** — لا يوجد أي محرك/IPC/قناة تستهلكه بعد (المحركان المنجزان يمرّران `'text-removal'` / `'bubble-cleanup'` حرفياً: `src/main/services/cleaning/textRemoval.ts:857`، `src/main/services/cleaning/bubbleCleanup.ts:960`).

### 1.2 CleanupIntentEntity وحقوله

- **FINDING** `model.ts:84-93`: الحقول = `id`, `kind: CleanupIntent`, `region: RegionRef`, `method: CleanupMethod`, `tier: CleanupTier | null`, `protectedAspects: ProtectedAspect[]`, `notes`, `createdAt`.
- **FINDING** `CleanupTier` (`model.ts:78`): `'simple' | 'pattern' | 'texture' | 'line-art' | 'complex' | 'large'` — مفردة §FR-T5-003 الست موجودة كاملة في النموذج منذ P05.
- **FINDING** `ProtectedAspect` (`model.ts:79-81`): تسعة أعضاء — `'bubble-border' | 'tail' | 'shading' | 'texture' | 'screentone' | 'face' | 'hair' | 'clothing' | 'shadow'`. أي أن «الشعر/الوجوه/الملابس/الظلال/الدرجات(=screentone)» **ممثلة معجمياً** هنا حصراً.
- **FINDING (حرج للـP12)**: في الممارسة الفعلية تُنشأ النية دائماً بقيم محايدة: `src/main/services/cleaning/cleanupStore.ts:296-297` — `tier: null, protectedAspects: []` مُصلّبتان داخل `insertCleanupJob`. لا يوجد أي كود يعبّئ `tier` أو `protectedAspects` بقيم حقيقية (`rg protectedAspects` يطابق model/validation/store فقط). المعجم موجود والتصريح مُتحقَّق، لكن **لا منتج له**.

### 1.3 لقطة Region والأنواع الثمانية

- **FINDING** `RegionRef` (`model.ts:68-74`): `pageId`, `regionId` (بصيغة `${pageId}:${id}`), `version`, `regionType: RegionType`, `locked: boolean` مع تعليق `model.ts:73` — «FR-T5-001: المقفلة لا تُمس دون فعل مستخدم صريح».
- **FINDING** `RegionType` الثمانية (`src/shared/domain/types.ts:8-16`): `dialogue | narration | caption | thought | sfx | small-text | outside-bubble | signature` — نسخة مطابقة مكررة في `validation.ts:102-105` (قانون «المجال يصدّر الأنواع لا الجداول» — تعليق `validation.ts:100-101`).
- **FINDING** القفل الفعلي في التخزين: `TextRegion.locked` (`types.ts:74`) وعمود `regions.locked` (يُقرأ في `readRegionRow`: main `textRemoval.ts:546`/`572`، main `bubbleCleanup.ts:599`/`625`)، وتُطبَّق بوابة `MASK_REGION_LOCKED:<id>` وقت التنفيذ (إغلاق TOCTOU): main `textRemoval.ts:880-882`، main `bubbleCleanup.ts:983-985` + نمط مستند القناع `:1027-1029`. `overrideLocked` الصريح وحده يجيز التجاوز.

### 1.4 تمثيل «الحماية» اليوم — الجرد الصريح

| الآلية | أين | طبيعتها |
|---|---|---|
| قفل المنطقة `locked` | `model.ts:73`، بوابات المحركين أعلاه | منطقية، قبل أي قياس |
| مستندات أقنعة `kind='protect'` | `model.ts:96` (`MaskDocumentKind`) + استعلام `loadProtectMasks`: main `textRemoval.ts:671-677` | **نقطية (raster)** — الحماية المفعّلة الوحيدة |
| `protectDocumentIds` في المدخلات | عقد P10 `textRemoval.ts:369`، عقد P11 `bubbleCleanup.ts:555` | نية مستخدم صريحة (أي مستند) |
| قصّ الحماية ثم إعادة التطبيق | main `textRemoval.ts:1015-1036`، main `bubbleCleanup.ts:1160-1180` (بوابات `*_PROTECTED_FULLY`: `:1019-1020` / `:1166-1167`) | `combineMask(...,'subtract')` (`maskOps.ts:186-196`) |
| `ProtectedAspect` التصريحية | `model.ts:79-81` + `validation.ts:110-113,448-451` | معجم بلا مستهلك محرك (§1.2) |
| مفردة `'damaged-border'` | `model.ts:193-196` داخل `CleanupIssueKind` (مراجعة بشرية `Review.issues` `:204`) | تصنيف **ما بعد الفحص** — ليست حارس تشغيل |

- **FINDING**: لا وجود لأي دلالة حماية في `maskOps.ts` أو `maskStrokes.ts` (قرأتهما: الأول عمليات نقطية صرفة، الثاني حدود ضربات المحرر `MASK_POLYGON_MIN_VERTS=3` إلخ `maskStrokes.ts:21-29`).
- **FINDING (خلاصة)**: «حماية الشعر/الوجوه/الملابس/الظلال/الدرجات» اليوم = **معجم ProtectedAspect ساكن + آلية أقنعة protect نقطية**. المحرك لا يعرف «شعراً»؛ يعرف بكسلات مستثناة بقناع حماية. أي عقد P12 يريد «حماية جوانب» سيبدأ إما من نفس الآلية النقطية أو من توسيع استهلاك `protectedAspects` — وكلاهما قرار تصميمي، لا ترثه جاهزاً.

### 1.5 فكّ عقد P10 المشترك — `src/shared/cleaning/textRemoval.ts` (462 سطراً)

**البنية**: إصدار `TEXT_REMOVAL_ENGINE_VERSION = 1` (`:20`) · مسار `TextRemovalRoute` رباعي `'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'cloud-dispatch'` (`:32`) · حدود مجمدة `TEXT_REMOVAL_BOUNDS` (`:60-64`) · مقدّر `fitBackgroundPlane` (`:260-329`) · مدقق نقي `validateTextRemovalParams` (`:408-462`).

**دلالة «الحلقة» في P10 — تصحيح لمقدمة المهمة**:
- **FINDING**: خريطة المسار في ترويسة العقد (`:10-15`) تقول «حلقة **داخلية** من قناع المنطقة»، والبناء الفعلي في المحرك: `extractRingSamples` — `eroded = morphBox(zone, ringPx=2, erode)` ثم العينة = `zone=255 ∧ eroded=0` (main `textRemoval.ts:199-213`). أي أن الحلقة **الشريط الداخلي للمنطقة الملاصق لحدّها من الداخل** (عرض 2 بكسل)، وليست خارج المنطقة. صلاحيتها تأتي من أن نمط `ink` يعبّئ الحبر فقط ويُبقي خلفية المنطقة ظاهرة، فالشريط الداخلي ممثّل لخلفيتها.
- **FINDING**: الفرضية الواردة في التكليف («في P10 خارج المنطقة») **غير مطابقة للكود** — الحلقة داخلية. (هذا يغيّر جواب §2.1 جذرياً.)

**fitBackgroundPlane سطراً بسطر** (`:260-329`):
1. صفر عينات ⇒ unreliable بأصفار وبقايا ∞ (`:262-264`).
2. المرحلة الأولى: ملاءمة كاملة ثم رفض كل عينة بقايا تشيبيشيف (أقصى قناة |فعلي−متنقأ|) `> outlierTau=48` (`:265-273`)؛ أصل من `ringMinSamples=16` ⇒ unreliable فوري ببقايا المرحلة الأولى و`rejectedFrac=0` (`:267-269`).
3. المرحلة الثانية: إعادة ملاءمة على الناجين حصراً (`:275`).
4. بوابات: ناجون `< 16` أو `rejectedFrac > 0.4` ⇒ unreliable (`:278-280`).
5. التصنيف: مدى المستوى عبر زوايا المدى المكاني للعينات (4 زوايا × 3 قنوات، الأقصى) `span ≤ flatSpanTau=4` مع بقايا `≤ gradientResTau=4` ⇒ flat؛ مدى أكبر مع بقايا سليمة ⇒ gradient؛ وإلا unreliable (`:281-315`).
- **FINDING**: `leastSquaresPlane` (`:132-200`) بصيغة ممركزة `(x'=x−μx)` مع معالجة انحلال المحاور (ثابت/انحدار تام بين المحورين — إسقاط المحور الأضعف حتمياً `:187-194`) ونقل α للإحداثيات الخام (`:196-199`). ثوابت داخلية: `AXIS_VARIANCE_EPS=1e-6` (`:117`)، `COLLINEAR_REL_EPS=1e-9` (`:120`)، `ID_SEGMENT_RE=/^[\w:.-]{1,128}$/` (`:109` — مرآة `ID_RE` في `validation.ts:94`).

**الحدود المجمدة الخمسة عشر بالقيم الحرفية** (`:60-64`، مثبّتة اختبارياً في `tests/unit/cleaning-text-removal-contract.test.ts:58-83` — «15 members — add/remove is a break»):
`ringPx:2, outlierTau:48, ringMaxRejectFrac:0.4, ringMinSamples:16, flatSpanTau:4, gradientResTau:4, inkTau:32, inkDilatePx:1, thoughtErodePx:4, residualTol:8, gradientResidualMaxFrac:0.005, interiorStdTau:10, interiorResidualTau:8, patternGuardRejectFrac:0.05, maxSide:12000`.

**كتالوج أكواد التحقق العشرة** (`:334-344`): `METHOD_INVALID, ZONE_ABSENT, ZONE_AMBIGUOUS, REGION_ID_INVALID, MASK_DOC_ID_INVALID, MASK_VERSION_INVALID, OVERRIDE_INVALID, PROTECT_IDS_INVALID, CLOUD_PARAMS_INVALID, BOUNDS_INVALID` — مع اصطلاح موثق: الغياب يُبلَّغ على `regionId` والغموض على `maskDocumentId` (`:404-406`).

**حرّاس القلب في المحرك** (main): حارس النقش `rejectedFrac ≥ patternGuardRejectFrac=0.05 ⇒ needs-cloud` بالوضعين (main `:438-447`، بقياس TR-07: نقش نقطي يرفض 0.139 — تعليق `shared textRemoval.ts:56-57`)؛ حراسة بنية الجوف `zone∧¬fillMask` (std لكل قناة `≤ interiorStdTau` للـflat، متوسط تشيبيشيف `≤ interiorResidualTau` للـgradient — main `:352-388`)؛ الوسمان `solid-fill`/`gradient-fill` عبر `runTraditionalOp` حصراً بلا feather (main `:462-500`).

### 1.6 فكّ عقد P11 المشترك — `src/shared/cleaning/bubbleCleanup.ts` (627 سطراً)

**البنية**: `BUBBLE_CLEANUP_ENGINE_VERSION = 1` (`:24`) · `BubbleCleanupRoute` الرباعي (`:36`) · `BUBBLE_CLEANUP_BOUNDS` الخمسة عشر (`:71-87`) · `fitInteriorPlane` (`:328-372`) · `countSmallInkBlobs` (`:474-484`) · مدقق `validateBubbleCleanupParams` (`:574-627`).

**دلالة «الحلقة» في P11 = لا حلقة؛ جوف كامل ناقص الحبر**:
- **FINDING**: الجوف = قناع المنطقة بعد `stampPolygon` ثم تآكل `morphBox(borderGuardPx=4, erode)` (main `bubbleCleanup.ts:136-146`) — حارس الحدود يُبقي حدّ الفرشاة والذيل خارج الجوف المقاس (`shared :41-45`). المرحلة صفر تُلاءم **كل بكسلات الجوف** (`collectInteriorSamples` بلا استثناء — main `:242-259`، `:483-484`)، ورفض الشواذ على مرحلتين «يُسقط أقلية النص حتمياً» (`shared :57-59`). ثم إعادة الملاءمة على **S = الجوف∖(الحبر المتمدد)** (main `:499-500`) — «الحلقة» الوظيفية هنا هي S نفسها: الخلفية المرئية الباقية حول التعبئة.
- **FINDING (نسب حرفي موثق)**: العقد يصرّح أن أعداديّاته نسخ حرفية من P10: `leastSquaresPlane` «نسخ حرفي... textRemoval.ts:132-200» (`shared bubbleCleanup.ts:161`)، `planeSpanOverExtent` «نسخ حرفي لخطوة التصنيف في fitBackgroundPlane (textRemoval.ts:281-308)» (`:257-258`)، و`fitInteriorPlane` «نسخ حرفي لأعداديات fitBackgroundPlane — textRemoval.ts:260-329 — بعتبات الفقاعة» (`:311-312`). الفرقان الحقيقيان: (أ) مصدر العينات (كل الجوف لا شريط)، (ب) `InteriorPlane` يعيد `span` صريحاً (`:123`) ويغلف المعاملات في `coefficients` (`:101-105`).

**countSmallInkBlobs / CCL** (`:374-484`):
- `InkBlob` = صندوق محيط + عدد بكسلات (`:377-383`). `labelInkBlobs` (`:392-464`): تسمية مكوّنات متصلة نقية **4-ارتباط** بمسح امتدادي بمكدس صريح، ترتيب صف-ثم-عمود حتمي، قصّ دفاعي للمدى على حدود القناع، البكسل خارج `data` يُعامل خلفاً — «لا تتأثر النتيجة بترتيب الجولان» (`:385-391`).
- `countSmallInkBlobs`: «صغيرة» ⇔ عرض وارتفاع الصندوق ≤ `maxDim` (الاستدعاء بـ`smallBlobMaxDim=8`)؛ إعادة العدد وحده (`:466-484`). بوابة النقش: `≥ textureBlobMinCount=12` كتلة صغيرة داخل الحبر ⇒ `needs-cloud` بسبب `'interior-texture'` (main `:493-496`).

**الحدود الخمسة عشر بالقيم الحرفية** (`:71-87`، مثبّتة `tests/unit/cleaning-bubble-cleanup-contract.test.ts:119-139`):
`borderGuardPx:4, inkTau:32, inkDilatePx:1, smallBlobMaxDim:8, textureBlobMinCount:12, flatSpanTau:4, gradientResTau:4, outlierTau:48, maxRejectFrac:0.4, minSamples:16, interiorStdTau:10, interiorResidualTau:8, residualTol:8, gradientResidualMaxFrac:0.005, maxSide:12000`.
- **FINDING**: 12 من 15 قيمة **متطابقة رقمياً** مع P10؛ الجديدة: `borderGuardPx` (مقابل `ringPx`+`thoughtErodePx`)، `smallBlobMaxDim`، `textureBlobMinCount`. المنحذفة: `patternGuardRejectFrac` (لا مكافئ مباشراً في P11 — دور النقش يقوم به وسم CCL + حراسة البنية).

**كتالوج أكواد التحقق الاثنا عشر** (`:514-526`): `PARAMS_NOT_OBJECT, METHOD_INVALID, BOTH_SOURCES, NO_SOURCE, REGION_ID_ABSENT, REGION_ID_MALFORMED, MASK_DOC_MALFORMED, FILL_MODE_INVALID, OVERRIDE_LOCKED_INVALID, PROTECT_DOCS_INVALID, CLOUD_PROMPT_INVALID, REQUEST_META_INVALID` (اصطلاح «غياب على regionId / غموض على maskDocumentId» موثق `:567-572`). **أسباب needs-cloud الأربعة** في المحرك (main `:44-47`): `'interior-unreliable' | 'interior-texture' | 'interior-structured' | 'gradient-degenerate'`.

### 1.7 geometry.ts / validation.ts / contracts/cleaning.ts — تصحيح وخريطة قابلية الاستخدام

- **FINDING (تصحيح لمقدمة المهمة)**: `src/shared/cleaning/geometry.ts` (518 سطراً) **لا يحوي** `maskFromPng` ولا التآكل ولا أي فك ترميز. محتواه: جبر الفضاءات السبعة (`CoordinateSpace` `model.ts:45`)، تحويلات image/display/canvas (`:48-105`)، page↔image مع `VersionTransform` (`:110-148`)، سياسة التثبيت `snapPixel` (`:193-195`)، عمليات المضلع، إعادة الإرساء (`:442-475`)، ومقسّم البلاطات KŌMA `planTileGeometry` (`:505-518`). **التآكل/التمدد هما `morphBox`** في `src/main/services/editor/maskOps.ts:204-242` (صندوق قابل للفصل، مروران، دلالات حدود مطابقة لـOpenCV — خارج الحدود محايد: مضبوط لـerode وصفر لـdilate `:209-211`). **فك الترميز هو `maskFromPng`** في `maskOps.ts:323-328` — يقرأ **قناة ألفا حصراً** (عقد `alpha255-repaint`: 255=يُعدَّل، 0=يُترك) — لأن `maskToPng` يرمّز بايت القناع في ألفا فقط (`:295-307`).
- **FINDING (A1-1 من P10)**: خلل «قانوني الفك المتباينتان لنفس النقطية» موثق في `docs/stage-05/agents/phase-10-reports.md:1098-1101` (maskEditor يثنّن ≥128 بينما maskFromPng يعيد الألفا الناعم حرفياً). المعالجة المعتمدة: **ثنينة ≥128 شاملة عند حدود المحرك** بعد `maskFromPng` — `binarizeInPlace` (main `textRemoval.ts:646-648` يُطبَّق `:716,:977`؛ main `bubbleCleanup.ts:698-700` يُطبَّق `:1116`) — مع توثيق القانون في ترويستة كل محرك (main `textRemoval.ts:16-18`، main `bubbleCleanup.ts:19-21`).
- **FINDING**: عمليات المضلع القابلة لإعادة الاستخدام في geometry.ts: `bboxFromPolygon` (`:210-223`)، `polygonFromBBox` (`:226-233`)، `polygonArea` shoelace (`:237-247`)، `clipPolygonToBBox` ساذرلاند-هودجمان (`:285-318`)، `pointInPolygon` فردي-زوجي متسق مع مسح maskOps (`:320-334`)، `clipBoxToSource` (`:350-354`)، `MAX_IMAGE_SIDE_PX=12000` (`:43`).
- **FINDING**: `validation.ts` — `validateMaskGeometry` (`:295-367`: bbox منتهٍ موجب داخل المصدر بسماحية `BBOX_BOUNDS_EPS_PX=1` `:90`؛ مضلع ≥3 رؤوس غير منحل `MASK_MIN_POLYGON_AREA_PX=1` `:88`؛ خيار `requirePolygon`/`enforcePageSpace`)، `validateIntent` (`:434-454`)، `validateRegionRef` (`:279-289`)، `ID_RE` (`:94`). `providerSpace.assertImageSpace` (`src/shared/cleaning/providerSpace.ts:473-494`) يلف `validateMaskGeometry` بفضاء `'page'` إلزامياً + مطابقة البصمة والأبعاد — مستهلك فعلياً في مسار السحابة للمحركين (main `textRemoval.ts:1102-1113`، main `bubbleCleanup.ts` نظيره).
- **FINDING**: `contracts/cleaning.ts` — `MaskSpec` (`:48-56`): `rasterPng` بدلالات Zenith + `polygon` + `bbox` ببكسل المصدر + `sourceWidth/Height` + `imageHash` + `maskVersion`. `MaskSemantics` الخمس ودلالات التحويل (`:9-45`) — مسؤولية المهايئ لا المحرك.
- **FINDING**: `traditional.ts` — اتحاد الأوامر العشرة (`:52-62`) مع `solid-fill`/`gradient-fill` هما ما يستهلكه المحركان؛ `edge-blend` **ممنوع عقدياً** لعمل المناطق (A3-1: `phase-10-reports.md:1131-1134` — degenerate whole-canvas). `TRADITIONAL_BOUNDS` (`:120-128`).

### 1.8 مسابر حسابية (بحتة، `node -e`، صفر كتابة)

- **Probe A — جدوى الحلقة الخارجية لعينات الأصغر**: لقناع W×H مع ringPx=2: الحلقة الداخلية (نمط P10) = `W·H−(W−4)(H−4)`؛ الخارجية (مرشح P12: `dilate(zone,2)∖zone`) = `(W+4)(H+4)−W·H`. نتائج مقاسة: قناع 3×3 → داخلية **9** (<16 ⇒ unreliable!) مقابل خارجية **40**؛ 4×4 → 16 مقابل 48؛ 500×400 → 3584 مقابل 3616. **الخارجية تفي `minSamples=16` لأي قناع ≥1×1 في وسط الصورة**.
- **Probe B — القصّ عند حافة الصورة**: قناع 3×3 ملاصق للزاوية → الحلقة الخارجية المقصوصة = **16 بالضبط** (حد البوابة تماماً)؛ قناع 1×1 في الزاوية = **8** (<16 ⇒ رفض صادق). الحلقة الخارجية تحتاج حارس استدامة عينات خاصاً.
- **Probe C — نسبة العينة إلى المساحة المعمَّرة (خطر الاستقراء للصنف 22)**: 50×50 → الحلقة 16.64% من مساحة الملء؛ 200×150 → 4.72%؛ **500×400 → 1.81%** — ملء كامل منطقة كبيرة من شريط محيطي رفيع هو استقراء مستوى، لا استيفاء.

---

## §2 اقتراحات التصميم لعقد P12 المشترك (`src/shared/cleaning/backgroundRestoration.ts` مقترح)

### 2.1 أي حلقة يحتاج P12؟ — الجواب: حلقة **خارجية** (نمط جديد: dilate-then-XOR)

التبرير من دلالات الملء الثلاث كما هي في الكود:
- P10 يعبّئ **الحبر داخل المنطقة فقط** (`fillMask = inkMaskFromPlane(...)` main `textRemoval.ts:449`) ⇒ خلفية المنطقة تبقى ⇒ عيناتها الداخلية (شريط ringPx) ممثلة — مشروعة.
- P11 يعبّئ **الحبر داخل الجوف** (`fillMask = dilatedInk` main `bubbleCleanup.ts:509`) ⇒ الخلفية المرئية S تبقى — مشروعة.
- **P12 يعبّئ كامل القناع** («تعبئة كامل منطقة القناع بامتداد الخلفية المحيطة» — التكليف) ⇒ **لا يجوز أخذ أي عينة من داخل القناع**: كل بكسل داخله سيُستبدل. العينات الوحيدة الصادقة هي الخلفية المحيطة خارجه: `ring = morphBox(zone, ringPx, dilate) ∧ ¬zone` — مرآة استخراج P10 (`erode`→`dilate`، وقلب شرط العينة `eroded=0`→`dilated≠zone` عند main `textRemoval.ts:199-213`).
- الاستدلال العملي: نفس `morphBox` (`maskOps.ts:204-242`) + نفس نمط XOR؛ `fitBackgroundPlane` نفسه **لا يعرف الأقنعة أصلاً** (عقده: `RingSample[]` فقط — `shared textRemoval.ts:68-75,260`) فيُستنسخ حرفياً أو يُستورد كما هو.

**الفرقان المطلوبان في الملاءمة**:
1. **الاستخراج** (محرك، لا عقد): dilate-then-subtract بدل erode-then-subtract؛ مع قصّ الحلقة على حدود الصورة (Probe B).
2. **مرجع مدى التصنيف**: `fitBackgroundPlane` يقيس span على مدى **العينات** (`:281-308`). في P10 مدى العينات ≈ مدى المنطقة (الشريط يحتضن الحدود — `:250-252`). في P12 مدى العينات = مدى القناع + ringPx — تقريب مقبول (فرق 2 بكسل)، لكن الأصدق تصنيفاً قياس span على **زوايا مدى القناع المرسوم** (مساحة الملء الفعلية). الخيار الأدنى تكلفة: الاكتفاء بمدى العينات (نسخ حرفي) وتوثيك الانحراف 2px؛ الخيار الأدق: تمرير `fillBounds` صريحاً كمعامل اختياري — قرار يُجمّد في العقد.

### 2.2 الحرّاس المقترحون لـP12 (مع الإحالة إلى الموجود حرفياً)

| # | الحارس | القاعدة | المرجع الحرفي القائم | الحالة |
|---|---|---|---|---|
| G1 | كفاية الحلقة الخارجية | ناجو الحلقة (بعد القصّ على الصورة) `< ringMinSamples=16` ⇒ needs-cloud بسبب `ring-insufficient` | مرآة بوابة `ringMinSamples` (`shared textRemoval.ts:278`) + Probe B | تعديل موضع التطبيق فقط |
| G2 | **رفض حلقة ≥5%** | `rejectedFrac ≥ 0.05` (أي `patternGuardRejectFrac`) ⇒ needs-cloud بسبب `ring-pattern` | **موجود حرفياً**: `TEXT_REMOVAL_BOUNDS.patternGuardRejectFrac: 0.05` (`shared textRemoval.ts:63`) + إنفاذه main `:438-447`؛ أساس قياسي TR-07=0.139 (`:56-57`) | استنساخ قيمة + إنفاذ |
| G3 | حراسة بنية الحلقة | عينات الحلقة الناجية نفسها يجب أن تطابق شكل المسار: flat ⇒ std سكاني لكل قناة `≤ interiorStdTau=10`؛ gradient ⇒ متوسط تشيبيشيف `≤ interiorResidualTau=8`؛ وإلا `ring-structured` (رقعة فوق محيط منقوش) | مرآة `interiorStructuredGuard` (main `bubbleCleanup.ts:340-367`) و`zoneBackgroundStructured` (main `textRemoval.ts:352-388`) — لكن **على عينات الحلقة** لا على الجوف | تعديل مصدر العينات |
| G4 | وسم النقش/الهالفتون على المحيط | قناع انحراف الحلقة (بقايا `> inkTau=32` ضد المستوى) ثم `countSmallInkBlobs(mask, bounds, 8) ≥ 12` ⇒ needs-cloud بسبب `ring-texture` — يلتقط السكرينتون/الهالفتون الدوري (صنف 15) والنقش (12) في الخلفية المحيطة نفسها | **إعادة استخدام حرفية**: `countSmallInkBlobs` (`shared bubbleCleanup.ts:474-484`) + `labelInkBlobs` CCL (`:392-464`) + عتبات `smallBlobMaxDim/textureBlobMinCount` (`:75-76`) | حرفي (المستدعي الجديد فقط) |
| G5 | تلاشي محور التدرج | `gradientFromPlane ⇒ null` (a≡b) ⇒ needs-cloud بسبب `gradient-degenerate` | مرآة main `textRemoval.ts:297-340` / main `bubbleCleanup.ts:380-424` — بمدى **القناع** (وهو ما يفعله P10 أصلاً بـ`paintedBounds(zone)`) | حرفي |
| G6 | القفل + الحماية النقطية | إعادة قراءة `regions.locked` وقت التنفيذ (TOCTOU) + `MASK_REGION_LOCKED`؛ قصّ التعبئة ضد كل مستندات `kind='protect'` + `protectDocumentIds` ثم `*_PROTECTED_FULLY` عند الإفراغ وإعادة التطبيق عند التغيّر | main `textRemoval.ts:880-882,1006-1037`؛ main `bubbleCleanup.ts:983-985,1160-1180`؛ `loadProtectMasks` main `textRemoval.ts:662-720` | حرفي (نسخ دورة الحياة) |
| G7 | حارس الأصناف المحمية 20–21 (ملابس/شعر-وجوه) | HYPOTHESIS للتصميم: إذا كان القناع يتقاطع كثيفاً مع قناع protect (نسبة محددة تُجمَّد) ⇒ رفض `BACKGROUND_RESTORATION_PROTECTED_FULLY`/`PROTECTED_OVERLAP` بدل القصّ الصامت — لأن «استعادة خلفية» فوق شعر/وجه مقتطعة جزئياً أسوأ من رفض صادق | البنية القائمة تدعم القصّ فقط (`combineMask subtract` `maskOps.ts:186-196`)؛ عتبة التقاطع **جديدة** | جديد (قرار مطلوب) |

### 2.3 `BACKGROUND_RESTORATION_BOUNDS` المقترح (قيم أولية — تُثبَّت بالاختبار كالسابقتين)

```ts
export const BACKGROUND_RESTORATION_BOUNDS = {
  ringPx: 2,                    // سماكة الحلقة الخارجية (مرآة ringPx)
  outlierTau: 48,               // رفض الشواذ (متطابق P10/P11)
  ringMaxRejectFrac: 0.4,       // بوابة الموثوقية القصوى (متطابق)
  ringMinSamples: 16,           // أدنى ناجين (متطابق؛ Probe A/B يبرره)
  flatSpanTau: 4,               // عتبة تصنيف flat (متطابق)
  gradientResTau: 4,            // عتبة بقايا gradient (متطابق)
  patternGuardRejectFrac: 0.05, // G2 — حرفي من P10
  inkTau: 32,                   // عتبة انحراف الحلقة لG4 (متطابق)
  smallBlobMaxDim: 8,           // G4 (حرفي من P11)
  textureBlobMinCount: 12,      // G4 (حرفي من P11)
  interiorStdTau: 10,           // G3 (متطابق)
  interiorResidualTau: 8,       // G3 (متطابق)
  residualTol: 8,               // سماحيات حصائل الاختبار (متطابق)
  gradientResidualMaxFrac: 0.005,
  maxSide: 12000,               // مرآة geometry.MAX_IMAGE_SIDE_PX
} as const;                     // 16 عضواً — يُثبَّت العدد بالاختبار
```
ملاحظات: لا `inkDilatePx` (لا قناع حبر يُموَّس — الملء كامل القناع)؛ لا `borderGuardPx` (لا حدود فقاعة تُحمى بالتآكل — قناع المستخدم هو النية كاملة، مرآة «قناع المستخدم معتمد كما هو» main `bubbleCleanup.ts:1117`)؛ إضافة محتملة لاحقة: `largeAreaMaxPx` لعتبة الصنف 22 (§3).

### 2.4 الهيكل التعاقدي ودورة الحياة (مرآة السابقتين)

- `BackgroundRestorationRoute = 'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'cloud-dispatch'` + `BACKGROUND_RESTORATION_ENGINE_VERSION = 1`.
- المدقق النقي: مرآة `validateBubbleCleanupParams` بأكواد مغلقة (BOTH_SOURCES/NO_SOURCE/…REGION_ID_ABSENT/MASK_DOC_MALFORMED/OVERRIDE_LOCKED_INVALID/PROTECT_DOCS_INVALID/CLOUD_PROMPT_INVALID/REQUEST_META_INVALID) — P10/P11 اختلفا في التسمية لا المنطق (`shared bubbleCleanup.ts:579-592` مرآة `ZONE_AMBIGUOUS/ZONE_ABSENT`).
- رموز دورة الحياة: مرآة عائلة `*_NOT_FOUND/*_STALE/MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>/MASK_EMPTY/INPUT_DECODE_FAILED` + `BACKGROUND_RESTORATION_NEEDS_CLOUD:<reason>` بأسباب `{ring-insufficient, ring-pattern, ring-structured, ring-texture, gradient-degenerate}` + `BACKGROUND_RESTORATION_PROTECTED_FULLY`.
- ملء flat: خياران — (أ) وسيط قنوات عينات الحلقة الناجية (مرآة `medianSampleColor` main `bubbleCleanup.ts:316-322` — أبسط وأصدق للمحيط)؛ (ب) بوابة `analyzeFlatFill` ثم الوسيط (مرآة `resolveFlatFillColor` main `textRemoval.ts:270-285` — لكن مجالها `bbox∖mask` وليس الحلقة الممددة، فيفوّت خارج الـbbox). **التوصية: (أ)** — ولمّا كان الملء كامل القناع، فوسيط الحلقة نفسها هو «لون الخلفية المحيطة» الحرفي.
- ملء gradient: `gradientFromPlane(plane, paintedBounds(zone))` حرفياً (محور الاتجاه السائد + زوايا مدى **القناع**).
- الأمر السحابي الافتراضي (جديد، مرآة الصياغة): «Reconstruct the background inside the masked region by extending the surrounding background naturally… Do not alter anything outside the masked region.» (نمط main `textRemoval.ts:90-91` / main `bubbleCleanup.ts:111-112`).
- قانون الفك عند الحدود: `maskFromPng` (ألفا فقط) ثم `binarizeInPlace ≥128` — حرفي (A1-1).

### 2.5 مصفوفة إعادة الاستخدام

| الدالة/الثابت | المصدر (file:line) | الحكم لـP12 |
|---|---|---|
| `fitBackgroundPlane` | shared textRemoval.ts:260-329 | **استنساخ/استيراد حرفي** — عقد نقي لا يعرف الأقنعة؛ (اختياري: معامل `fillBounds` لمدى التصنيف — §2.1) |
| `leastSquaresPlane` + `predictChannel`/`chebyshevResidual`/`meanChebyshev` | shared textRemoval.ts:132-221 (والنسخة bubbleCleanup.ts:163-252) | **حرفي** (سبق نسخها حرفياً في P11 — سابقة موثقة) |
| `planeSpanOverExtent` | shared bubbleCleanup.ts:260-290 | **حرفي** إن اعتُمد مدى العينات؛ تعديل طفيف إن مرّرت زوايا القناع |
| `countSmallInkBlobs` + `labelInkBlobs` | shared bubbleCleanup.ts:474-484, 392-464 | **حرفي** — لG4 على قناع انحراف الحلقة |
| `morphBox` (erode/dilate) | maskOps.ts:204-242 | **حرفي** — بناء الحلقة الخارجية (dilate) |
| `maskFromPng` + `binarizeInPlace` | maskOps.ts:323-328؛ main textRemoval.ts:646-648 | **حرفي** (قانون A1-1) |
| `stampPolygon`/`stampRect`/`createMask`/`cloneMask`/`countMaskPixels`/`combineMask` | maskOps.ts:91+, 62-70, 17-23, 244-248, 186-196 | **حرفي** |
| `extractRingSamples` | main textRemoval.ts:199-213 | **تعديل**: قلب الاتجاه — dilate-then-XOR + قصّ حدود الصورة (حلقة خارجية) |
| `gradientFromPlane` | main textRemoval.ts:297-340 | **حرفي** (مدخله `paintedBounds(zone)` أصلاً) |
| `medianChannel`/`medianSampleColor` | main bubbleCleanup.ts:305-322 | **حرفي** للون flat |
| `resolveFlatFillColor`/`analyzeFlatFill` | main textRemoval.ts:270-285؛ maskOps.ts:349-425 | **لا يوصى به** (مجاله bbox∖mask لا الحلقة؛ A3-2 يوثق هشاشته مع الأقنعة الكاملة) |
| `zoneBackgroundStructured`/`interiorStructuredGuard` | main textRemoval.ts:352-388؛ main bubbleCleanup.ts:340-367 | **تعديل**: التطبيق على عينات الحلقة الناجية (G3) |
| `validateTextRemovalParams`/`validateBubbleCleanupParams` | shared (كلاهما) | **تعديل طفيف**: مرآة بأكواد P12 (تغيير الأسماء فقط) |
| `buildZoneMaskFromGeometry` | main textRemoval.ts:113-129 | **تعديل**: بلا `thoughtErodePx` (لا تآكل فكر) — أو استنساخ كما هو إن اعتُمد تآكل موحّد |
| `buildBubbleZoneMask` + قانون 11-2 (مضلع إلزامي) | main bubbleCleanup.ts:136-146 | **قرار**: P12 لا يحتاج المضلع منطقياً (الحلقة خارجية تعمل على أي شكل حتى مستطيل bbox — الأبيض-المسطّح لا يهدد لأن الملء من المحيط)؛ لكن `stampRect` على bbox مسموح في P10 — يوصى السماح بالنمطين مع توثيق الفرق عن 11-2 |
| دورة الحياة `runTextRemoval`/`runBubbleCleanup` (TOCTOU/المرساة/protect/re-apply/الالتقاط) | main textRemoval.ts:780-1239؛ main bubbleCleanup.ts:866-1413 | **حرفي البنية** — استبدال القلب والرموز فقط |
| `RegionRef`/`CleanupIntent('background-restoration')`/`MaskSpec`/`assertImageSpace` | model.ts:68-74,77؛ contracts/cleaning.ts:48-56؛ providerSpace.ts:473-494 | **حرفي** — جاهزة |
| `insertCleanupJob` (tier/protectedAspects) | cleanupStore.ts:276-335 | **قرار**: إما صفر تعديلات (سابقة P11 «zero store edits») وتبقى `tier:null/[]`؛ أو توسعة الحشو — تعديل مخزن يحتاج عقداً مستقلاً |
| حلقة استخراج خارجية + G1/G7 + route/bounds/prompt/أكواد P12 | — | **جديد** |

---

## §3 المخاطر والأسئلة المفتوحة

1. **استقراء الصنف 22 (large-area)** — Probe C: 1.81% عينة من المساحة المعمَّرة عند 500×400. مستوى خطي مُلاءَم على محيط رفيع سيدهس أي انحناء/vignette داخل المنطقة الكبيرة. خيارات: (أ) عتبة مساحة قصوى للمسار التقليدي (`large ⇒ needs-cloud` دوماً — الأصدق مع عقيدة «النقش ساحة السحابة» shared bubbleCleanup.ts:54)؛ (ب) قبول بشرط بقايا الحلقة + توثيق القيد. **سؤال مفتوح للمالك**.
2. **الحلقة عند حواف الصورة** — Probe B: 3×3 في الزاوية = 16 بالضبط (يمرّ)، 1×1 = 8 (يُرفض بـG1). سلوك صادق لكن يجب تثبيته باختبار حدي حرفي (سابقة: اختبارات الحدود الحرفية للعضوين الخمسة عشر).
3. **التدرجات الشعاعية/المنحنية**: الوسم `gradient-fill` محوري (a→b) حصراً والقُطرية تقريبية بطبيعتها (ملاحظة الصدق الموثقة main `textRemoval.ts:292-295`). في P12 المساحة أكبر فالانحراء أوضح — G3/G5 يخففان لكن لا يلغيان. توثيق قيد إلزامي.
4. **خياطة الحافة (seam)**: الملء = مستوى، والمحيط = المستوى ± بقايا ≤ `gradientResTau=4` — انتقال نظيف نظرياً، لكن الالتئام مع نسيج حبيبي (ورق ممسوح) سيبدو «نظيفاً زيادة». لا feather مسموح (A3-1/القانون 4) — القيد نفسه الموروث من P10/P11؛ سؤال مفتوح هل يُقبل لحصيلة القبول البشري.
5. **الأصناف 20–21 (طيّات ملابس/شعر-وجوه)**: هي ProtectedAspect تصريحية بلا مستهلك (§1.2/§1.4). إن لم يرسم المستخدم قناع protect، فلا شيء يحميها — G7 (عتبة تقاطع) يفترض وجود أقنعة protect؛ بدونها الصنفان 21 حالة «خلفية مسطحة فوق ملابس» ستمرّ بسلام إلى flat-fill. **قرار سياسة مطلوب**: هل يُشترط قناع protect لكل P12 في صفحة بها مناطق؟
6. **تسجيل tier**: قيم CleanupTier الست جاهزة بالمعجم لكن `insertCleanupJob` يصلّب `tier:null` (cleanupStore.ts:297). تسجيلها يحتاج تعديل مخزن يكسر سابقة «صفر تعديلات» لـP11 — أو يُستاءل الطور 16/18. مفتوح.
7. **مستند صف 12**: `restoration/background-restoration-and-inpainting.md` المطلوب بمصفوفة القبول (acceptance-matrix.md:21) غير موجود بعد في `docs/stage-05/` (فحص LS) — يجب إنشاؤه في طور P12.
8. **A2-1 (هالة AA) أثره في P12**: أقل من P10 (الملء كامل القناع يستبدل الحواف الداخلية)، لكن حافة القناع الناعمة feather تُثنَّن ≥128 (A1-1) — حافة ملء صلبة داخل منحدر ناعم قد تُرى. توثيق القيد يكفي هذا الطور.
9. **مسار السحابة**: كل المزودين السبعة NOT AVAILABLE بمصافحة حية (phase-09/10 — acceptance-matrix.md:22، وترويسة P10 main `:30-37`)؛ مسار `cloud-dispatch` لـP12 سيرث نفس الصدق (mock موسوم — قاعدة صف 33).
10. **مصدر القناع في P12**: نمط الهندسة (regionId) سيرث إشكالية «detection write-dead S5-010» (polygon معدومة غالباً — توثيق صف 11 acceptance-matrix.md:20). نمط مستند القناع هو المسار العملي؛ ومع P12 لا حاجة لقانون 11-2 الصارم (§2.5) — لكن يجب تثبيت القرار كتابةً كي لا يُورَّث «فخ التسطيح» خطأً في الاتجاه المعاكس (رفض مناطق bbox صالحة للاستعادة).

**خلاصة**: النموذج جاهز عاقدياً لـP12 (`background-restoration` + tiers + ProtectedAspect موجودة منذ P05)؛ الفجوة الفعلية: (أ) لا مستهلك لتصريح الحماية المعجمي — الحماية المفعّلة نقطية حصراً، (ب) حلقة P10 داخلية وليست خارجية كما وردت في التكليف — P12 يحتاج استخراج حلقة خارجية **جديداً** فوق مقدّر P10 المستنسخ حرفياً، (ج) حرّاس «5% رفض / بنية / وسم نقش» كلها لها نظائر حرفية قائمة (`patternGuardRejectFrac=0.05`، `interiorStdTau/interiorResidualTau`، `countSmallInkBlobs`) تُعاد تركيبها على مصدر عينات جديد هو المحيط.

---

# L02 — جنائي دورة الحياة والمتجر (wave 1 · read-only)

المستودع: `fresh-clone-s5p12` @ `ac02752` (فرع `stage-5/ai-cleaning-redrawing`، شجرة نظيفة). قرأتُ المحركين كاملين بعيني سطراً-سطراً (textRemoval.ts = 1239س، bubbleCleanup.ts = 1412س، cleanupStore.ts = 677س) مع git-log لكل تعديل متجري. صفر كتابة.

## §1 — التوثيقات (FINDING بإحالة file:line حرفية)

### 1.1 جرد المتجر cleanupStore.ts — 12 دالة مصدَّرة، وصفر تعديل مطلوب لـ P12

**FINDING** — الدوال المصدَّرة الاثنتا عشرة (بترتيب الملف):

| # | الدالة | السطور | ملاحظة دورة الحياة |
|---|---|---|---|
| 1 | `insertCleanupJob` | cleanupStore.ts:276-335 | يُنشئ PENDING؛ يكتب `request` مرة واحدة عند الإدراج حصراً (:321، :331 — `JSON.stringify(row.request)` في INSERT)؛ يرفق مرساة `validateImageVersionRef` بأبعاد صفحة حقيقية من `pages` (:307-316)؛ رفض `PAGE_NOT_FOUND` قبل القاعدة (:310) |
| 2 | `getCleanupJob` | :337-341 | قراءة (projectId حقن-زينة) |
| 3 | `listCleanupJobs` | :343-349 | قراءة مرتبة created_at,id |
| 4 | `setCleanupJobStatus` | :353-367 | آلة الانتقال المجمدة `canTransition` (:359) — `ILLEGAL_TRANSITION:<from>><to>`؛ يختم started_at عند RUNNING وended_at عند المحطات (:361-366) |
| 5 | `insertMaskDocument` | :371-395 | — |
| 6 | `insertMaskVersion` | :401-468 | write-once `MASK_VERSION_EXISTS`:438؛ ملف قبل معاملة القاعدة (:440 مقابل tx :448-466) |
| 7 | `storeCleanupArtifact` | :475-521 | write-once لكل (jobId,pageId)؛ `CANDIDATE_EXISTS`:499 قبل لمس القرص؛ **نافذة الانهيار — أدناه** |
| 8 | `recordCleanupReview` | :533-593 | القبول: إزاحة + نسخ قرص + ختم + دفع مهمة الملك داخل معاملة واحدة (:562-591)؛ **آخر-قبول-يفوز — أدناه** |
| 9 | `listCleanupArtifacts` | :595-616 | — |
| 10 | `listCleanupReviews` | :618-623 | — |
| 11 | `readCleanupState` | :627-660 | قارئ الجولة الكاملة |
| 12 | `setCleanupJobError` | :672-677 | **إضافة P10 الوحيدة** (تعليق :662-671 + دالة :672-677) |

**FINDING** — إثبات «صفر تعديلات متجرية لـ P12» من الكود والسجل معاً:
1. `git diff 7370187 ac02752 -- cleanupStore.ts` = فرق فارغ (P11 لم يمس المتجر)، و`git show 7370187 --numstat` = `+17 −0` حصراً (setCleanupJobError). آخر تغيير وظيفي قبل P10 كان P05 (`2224b92`) + تصحيح تعليق (`ff85c8e`).
2. نيّة P12 `'background-restoration'` **موجودة أصلاً** في اتحاد `CleanupIntent` (model.ts:77) وفي `INTENT_KINDS` المجمد (validation.ts:108) — لا تعديل نموذج ولا تحقق.
3. `CleanupTier` (simple/pattern/texture/line-art/complex/large — FR-T5-003 حرفياً) و`ProtectedAspect` (face/hair/clothing/shadow/screentone/…) **موجودة أصلاً** (model.ts:78-81). `insertCleanupJob` يمرر كيان نية محايداً `tier: null, protectedAspects: []` (cleanupStore.ts:296-303) — أي أن tier/protectedAspects لـ P12 يركبان **قناع `request` JSON** (نمط 07-1 envelope-over-column، الموثق في bubble-cleanup store-path: «protectedAspects/tier/params riding cleanup_jobs.request (FR-T5-013)») — بلا أعمدة وبلا تعديل.
4. مسار دورة الحياة كله (insert → status/error → artifact → review) مغطى بالدوال 1/4/7/8/12. **التوقع «صفر» مؤكَّد من الكود.**

**FINDING** — نافذة الانهيار الموروثة في `storeCleanupArtifact` (موثقة لا مُصلَّحة): `writeOnce(abs, png)` عند cleanupStore.ts:501 يسبق `INSERT` عند :510-519 **بلا معاملة تلفّهما**. انهيار بينهما ⇒ ملف يتيم بلا صف؛ كل إعادة محاولة للمهمة نفسها ترتطم `CANDIDATE_EXISTS:499` (existsSync يرى الملف والقاعدة لا صفّاً) — «المهمة مُخزَّنة نهائياً». نمط مطابق في `insertMaskVersion` (:440 قبل tx :448). وثالث الثقوب: انهيار بين `storeCleanupArtifact` و`setCleanupJobStatus(RUNNING→CANDIDATE)` ⇒ مهمة RUNNING أبداً مع مرشّح على القرص (لا يوجد أي recovery/orphan-sweep في src/ — مؤكد بمسح phase-10 A6-3). التوثيق المرجعي: text-removal.md:88 (التحكيم 10-15)، bubble-cleanup.md:78، phase-10-reports.md:1194. **ملزم لـ P12: لا تُصلَّح — additive-only discipline + الملكية FR-T5-013/صف 21.**

**FINDING** — سلوك آخر-قبول-يفوز عند (page, role): عند القبول، `UPDATE cleanup_artifacts SET superseded_by = ? WHERE page_id = ? AND role = ? AND UPPER(status)='ACCEPTED' AND superseded_by IS NULL AND id <> ?` (cleanupStore.ts:570-575) — نطاق الإزاحة **(page_id, role) وليس (region, role)**: قبول مصنوع «clean» لفقاعة/منطقة B يُزيح **كل** المقبول الحيّ «clean» السابق للصفحة نفسها مهما كانت منطقته. مضمون مرتين: هذا الإزاحة داخل المعاملة + الفهرس الفريد الجزئي على ACCEPTED الحيّ (تصحيح ff85c8e). مثبَّت بشفافية باختبار store-path لـ P11 (b1 ثم b2 ⇒ `b1.supersededBy = b2`، ACCEPTED حيّ واحد بالضبط). **الثقب التركيبي J8b/11-12 — قيد معروف لا يُصلَّح في P12؛ التركيب الحقيقي (طبقة قبول مركّبة) = الطور 18/19.**

### 1.2 قالب دورة الحياة في textRemoval.ts (P10) — بالترتيب الحرفي

**FINDING** — `runTextRemoval` (textRemoval.ts:812-1239)، الترتيب موثق في ترويسة الدالة :779-811:

1. **(1) المدقق النقي قبل أي أثر** (:822-823): `validateTextRemovalParams` ⇒ رمي `TEXT_REMOVAL_INVALID:<code>@<field>` — لا سجل مهمة لمدخل فاسد. **حارس اعتماديات السحابة** (:825-830): method=cloud-inpainting بلا deps.registry/deps.usage ⇒ رمي `TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@deps`.
2. **(2) صف الصفحة** (:832-835): `SELECT … FROM pages` ⇒ غياب ⇒ رمي `PAGE_NOT_FOUND:<pageId>` (قبل الإنشاء).
3. **لقطة أفضل-جهد قبل الإنشاء** (:837-850): قراءة صف المنطقة (نمط المنطقة) أو حالة المستند+صف منطقته (نمط المستند) ثم `buildRequestSnapshot` — *قراءة منفصلة عن قراءة التنفيذ (نقطة ضعف أصلحها P11 — أدناه)*.
4. **(3)+(4) الإنشاء ثم READY** (:852-867): `insertCleanupJob` بلقطة الطلب ⇒ PENDING ⇒ `setCleanupJobStatus(READY)`. **بعد هذا الحد: لا رمي غير معالج إطلاقاً** (قانون 8).
5. **(5) البوابات الدلالية — كل فشل ⇒ `failJob` (خطأ+FAILED+ناتج صادق، :758-777):**
   - حل المنطقة وقت التنفيذ (TOCTOU — إعادة قراءة الصف هنا لا قبل الإنشاء): `readRegionRow`:570-614 (صف مفقود/JSON فاسد/هندسة مشوهة ⇒ null) ⇒ `REGION_NOT_FOUND:<id>` (:875)؛ صفحة أخرى ⇒ `REGION_NOT_FOUND` (:878)؛ `locked===1 && overrideLocked!==true` ⇒ `MASK_REGION_LOCKED:<regionId>` (:880-882).
   - نمط المستند: `getMaskDocumentState` ⇒ `MASK_DOCUMENT_NOT_FOUND:<docId>` (:894/:897 عبر الصفحات)؛ `regionLocked===true` ⇒ `MASK_REGION_LOCKED` (:899-901).
   - **المرساة R-ANCHOR** (:907-928): isAbsolute ثم `isPathInside(projectDir, resolvedPath)` (:909، containment.ts:15 — realpath للرموز) ⇒ `ANCHOR_STALE:<pageId>`؛ readFileSync ⇒ ANCHOR_STALE؛ sha256 للأصل ≠ `pages.hash.toLowerCase()` (:918-921) ⇒ ANCHOR_STALE؛ فك `decodeImagePng` ⇒ `INPUT_DECODE_FAILED:<pageId>` (:927 — PNG حصراً هذا الطور).
   - **الأبعاد الصاخبة (لا resize صامت)**: صورة ≠ صف ⇒ `MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>` (:929-936)؛ مستند ≠ صفحة (:945-947)؛ نسخة قناع مفكوكة ≠ صورة (:969-976).
   - نسخة القناع: بالرقم `loadVersionAssetByNumber` (:948-950) أو النشطة `loadActiveVersionAsset` (:951-952)؛ قراءة/فك فاشلان ⇒ `MASK_VERSION_NOT_FOUND` / `INPUT_DECODE_FAILED:<docId>`؛ **ثنينة ≥128 شاملة** `binarizeInPlace` (:646-648، قانون P07 maskEditor.ts:167-169).
   - `countMaskPixels(zone)===0` ⇒ `MASK_EMPTY:<pageId>` (:982-984).
6. **(6) RUNNING** (:986).
7. **(7) العمل — تقليدي** (:988-1071): `runTextRemovalCore` (نمط ink للهندسة / zone للمستخدم — :992). needs-cloud ⇒ `TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable` (:997). **NO_INK قبل قصّ الحماية** (:1000-1002): `regionMode && core.affectedPx===0` ⇒ `TEXT_REMOVAL_NO_INK` (حرفية بلا معامل). **قصّ الحماية R-PROTECT** (:1003-1037): `loadProtectMasks` (:662-720) = كل مستندات `kind='protect'` للصفحة (نسختها النشطة) + `protectDocumentIds`، كل واحد فك ألفا-فقط + ثنينة، أبعاد ≠ الصورة ⇒ **تخطٍّ بسطر صاخب لا رمي** (`loudLog`:651-654 — console.warn دائماً)؛ ثم `cloneMask(fillMask)` + طرح كل حماية `combineMask(subtract)`؛ **إفراغ ⇒ `TEXT_REMOVAL_PROTECTED_FULLY`** (:1019-1021)؛ **تغيّر العدد ⇒ إعادة تطبيق التعبئة كاملة على القناع المحمي** بـ`runTraditionalOp(image, clipped, op)` بنفس solid/gradient (:1022-1036). ثم encodeImagePng + `storeCleanupArtifact` بميتا {engine:'traditional', route, textRemovalEngineVersion, fillColor|gradient} (:1038-1058) ⇒ **CANDIDATE** (:1059).
8. **(7) العمل — سحابي method=cloud-inpainting** (:1072-1184): حارس deps دفاعي ثانٍ (:1073-1075)؛ بناء MaskSpec (bbox مقصوص clipBoxToSource، polygon أو polygonFromBBox احتياطاً :1085)؛ `maskToPng(zone)`؛ **قانون فضاء الصورة `assertImageSpace(spec, anchor)`** (:1101-1113، providerSpace.ts:473+) ⇒ أول مشكلة ⇒ `MASK_SPEC_INVALID:<code>@<field>`؛ `CleaningInpaintRequest` بالأمر الافتراضي `DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT` (:90-91) عند غياب `params.cloudPrompt` (:1117) وبميزانية {ledgerId `cj:${jobId}`, singleFlightKey `${jobId}:${pageId}:${regionId ?? '-'}`, billableNoRetryOnTimeout: true} (:1123-1130)؛ **الاستدعاء الوحيد للمنسّق** (:1132-1139): `runCleaningInpaint(req, {runId: jobId, projectRoot: projectDir}, {registry, usage, ledger, cloudInpaintAllowed, timeoutMs, log})` — استيراد ساكن وحيد من `../ai/cleaningInpaint` (:73)؛ المنسق (cleaningInpaint.ts:167-185) يفعل single-flight بمفتاح budget.singleFlightKey قبل أي await، ثم خطواته الملزمة (أ..م): تحقق قيم الميزانية (:198-205) ⇒ resolveForCapability('inpainting') ⇒ AI_CAPABILITY_MISSING عند الغياب (:213-216) ⇒ قراءة محتواة readContained (:134-146) ⇒ المهايئ ⇒ تصنيف أخطاء classifyCallFailure (:120-128). عند العودة: **`result.width/height ≠ page` ⇒ `PROVIDER_DIMS_MISMATCH:<w>x<h>vs<W>x<H>`** (:1140-1147)؛ **`mimeType ≠ 'image/png'` ⇒ `UNSUPPORTED_OUTPUT_MIME:<mime>`** (:1148-1150)؛ مصنوع بميتا المزود {mock, warnings حرفية, model, modelVersion, semanticsApplied, usage, route:'cloud-dispatch'} و`costUsd: result.usage?.cost ?? null` (:1151-1172) ⇒ CANDIDATE.
9. **(8) الالتقاط** (:1185-1238): AiError بغير AI_CANCELLED ⇒ FAILED `<code>: <message>`؛ **AI_CANCELLED ⇒ المهمة CANCELLED (قانوني من RUNNING — نمط Orchestrator) والناتج FAILED بأثر `'AI_CANCELLED: …'`** (اتحاد الناتج مجمّد CANDIDATE|FAILED — :519-528)؛ أي رمي آخر ⇒ أفضل-جهد failJob داخل try/catch متداخل — لا رمي غير معالج بعد الإنشاء إطلاقاً.

**FINDING** — لقطة إعادة التشغيل FR-T5-013 (`cleanup_jobs.request` — كيف تُبنى؟): `buildRequestSnapshot` (textRemoval.ts:730-756) تبني كائناً يبدأ بنشر `params.requestMeta ?? {}` **أولاً** ثم المفاتيح المحجوزة فوقه (النشر آخراً يغلب تعارض requestMeta): `zone:'region'|'mask-doc'`، `regionId`، `regionType`، `bbox:{x,y,w,h}`، `polygon` مقرَّباً أعداداً صحيحة (`Math.round`)، `locked` منطقي، `maskDocumentId`، `maskVersion`، `bounds:{...TEXT_REMOVAL_BOUNDS}` (الحدود المجمدة الـ15)، `engineVersion`، `method`، و`cloudPrompt` إن حضر. غياب صف المنطقة ⇒ قيم null صادقة. تُخزَّن حصراً عبر `insertCleanupJob` (لا مسار كتابة لاحق للعمود — القيد البنيوي «يكتب عند الإدراج وحده»، bubbleCleanup.ts:778-779). الثلاثي المفسر للإعادة: `image_hash` العمود + `request` JSON + المصنوع (sha256 + providerMeta). مثبَّت باختبار store-path (cleaning-text-removal-store-path.test.ts:246-255: كل الحقول مطابقة حرفياً).

### 1.3 قالب دورة الحياة في bubbleCleanup.ts (P11) — التحسينات على المرآة

**FINDING** — `runBubbleCleanup` (bubbleCleanup.ts:907-1412) يرث الهيكل حرفياً مع أربعة فروق بنيوية:

1. **التوقيع**: `(db, projectDir, pageId, params, deps?)` — pageId معامل مستقل و`projectId` **يُشتق** `deriveProjectId(projectDir, pageId)` (:860-863: basename(projectDir) إن طابق `ID_SEGMENT_RE`:837 وإلا pageId — لأن cleanup_jobs بلا عمود project_id، schema.ts:258-277؛ حقل للتحقق الشكلي فقط لا يُخزَّن).
2. **(3) إعادة القراءة المرجعية وقت الإرسال (11-11)**: قراءة **واحدة مرجعية** لصف المنطقة/المستند (:937-947) تُغذّي **معاً** اللقطة (:950-954) والبوابات (:977+) — لا قراءة «أفضل-جهد» منفصلة كما في P10.
3. **بوابتان جديدتان بعد القفل وقبل المرساة (نمط الهندسة)**: **REGION_CHANGED_AT_DISPATCH** (11-18، :992-1001): مقارنة قيمية `samePolygon(row.polygon, dispatchRegionRow.polygon)` (:841-850 — نفس الطول وكل رأس متطابق قيمةً؛ معدوم ⇔ معدوم) + تطابق bbox x/y/w/h حرفياً — أي طفرة هندسة بين قراءة اللقطة وقراءة التنفيذ ⇒ `REGION_CHANGED_AT_DISPATCH:<regionId>` (السجل يجب أن يشهد الهندسة المنفَّذة). **BUBBLE_GEOMETRY_INSUFFICIENT** (11-2، :1003-1005): polygon معدوم أو <3 رؤوس ⇒ رفض قابل للتدقيق — **أبداً لا stampRect ولا deriveDetectionPolygon** (فخ التسطيح بالمستطيل الأبيض — القانون 7 بالترويسة :29-34).
4. **حارس صدق دفاعي** نمط المستند (:1016-1019): `BUBBLE_CLEANUP_INVALID:NO_SOURCE@regionId` (مستحيل بعد المدقق — لتضييق النوع).

بقية القالب مطابق حرفياً (المرساة :1035-1063، الأبعاد :1057-1115، ثنينة :1116، MASK_EMPTY :1121-1123، RUNNING :1125). الفروق في «العمل»: needs-cloud يحمل سبباً `BUBBLE_CLEANUP_NEEDS_CLOUD:<reason>` مع reason ∈ {interior-unreliable, interior-texture, interior-structured, gradient-degenerate} (:1135-1143)؛ **NO_INK بالعدّاد الخام `core.inkPx===0` للنمطين معاً** (:1146-1148 — لأن affectedPx يبقى موجباً بنمط zone)؛ قصّ الحماية مطابق (:1149-1184)؛ providerMeta أغنى {…, textureGuard, inkPx} (:1186-1193). المسار السحابي: حارس deps بكود مختلف `BUBBLE_CLEANUP_INVALID:CLOUD_DEPS_INVALID@deps` (:920-924 و:1225-1227 — تصنيف مستوى المحرك خارج اتحاد المدقق المجمد)، polygon هندسي مضمون ≥3 بلا polygonFromBBox (:1237-1243)، ميزانية «أصفار صادقة وسقف null» بلا حقول ميزانية في عقد الفقاعة (:1283-1291).

### 1.4 الفروق الدقيقة P10 ↔ P11 (ما يحاكيه مهندس P12 حرفياً — من أيهما)

**FINDING** — جدول الفصل (كل صف: من يُحاكى):

| المحور | P10 (textRemoval.ts) | P11 (bubbleCleanup.ts) | يحاكي P12 |
|---|---|---|---|
| مصدر اللقطة | قراءة أفضل-جهد منفصلة قبل الإنشاء (:837-850) | **قراءة مرجعية واحدة تُغذّي اللقطة والبوابات** (:937-954) | **P11** |
| حارس انحراف اللقطة | غير موجود (اللقطة قد تشهد هندسة غير المنفَّذة) | **REGION_CHANGED_AT_DISPATCH** (:992-1001) | **P11** |
| بناء القناع من الهندسة | `buildZoneMaskFromGeometry` (:113-129): polygon≥3 ⇒ stampPolygon **وإلا stampRect على bbox مقصوص** (fallback قانوني)؛ **thought فقط ⇒ تآكل thoughtErodePx=4** (نوعي-خاص) | `buildBubbleZoneMask` (:136-146): **polygon≥3 إلزامي وإلا null** ⇒ بوابة 11-2؛ **تآكل borderGuardPx=4 على كل الأشكال سواسية** (11-13 — لا تآكل نوعي) | حسب نطاق P12 (أدناه §2.1-خطوة 5) |
| مُقدِّر المستوى | **حلقة داخلية** ringPx=2 (تآكل+XOR — extractRingSamples :199-213) ⇒ `fitBackgroundPlane` | **مرحلة صفر على كل بكسلات الجوف** (collectInteriorSamples :242-259) ⇒ `fitInteriorPlane` (نفس رياضيات P10 حرفياً) ثم **إعادة ملاءمة على S=جوف∖حبر متمدد** (:499-503) | حسب الطور |
| حارس النقش | rejectedFrac ≥ patternGuardRejectFrac(0.05) — كلا النمطين (:438-447) | **عدّ كتل صغيرة** countSmallInkBlobs ≥ textureBlobMinCount(12) على الحبر الخام قبل التمدد — كلا النمطين (:493-496) | حسب الطور |
| حراسة بنية الجوف | `zoneBackgroundStructured` (:352-388) — **نمط ink حصراً** | `interiorStructuredGuard` (:340-367) — **النمطان معاً** على عينات S | حسب الطور |
| بناء قناع الحبر | التمدد داخل الدالة ثم ∩zone (:240-245) — قناع واحد | **خام أولاً** (inkMaskFromPlane :267-289 بلا تمدد — مرجع النقش وعدّاد NO_INK) ثم `dilatedInkWithinZone` منفصلة (:296-303) | P11 (فصل الخام/المتمدد أنظف للتدقيق) |
| لون التعبئة المسطحة | `analyzeFlatFill` بوابة A4 + وسيط ناجيي الحلقة احتياطاً (resolveFlatFillColor :270-285) | **وسيط عينات S حصراً** medianSampleColor (:316-322) — 11-9/J12: مجال analyzeFlatFill يشمل حلقة الحدود | حسب الطور |
| محور التدرج | زوايا المدى المرسوم للمنطقة (paintedBounds) | **زوايا مدى عينات S** (sampleBounds :206-219) — 11-7/J6 | حسب الطور |
| **NO_INK قبل قصّ الحماية** | `regionMode && affectedPx===0` (:1000-1002) — نمط الهندسة فقط | **`inkPx===0` كلا النمطين** (:1146-1148) | **P11** (العدّاد الخام أصدق) |
| **إعادة تطبيق التعبئة على القناع المحمي** | cloneMask(fillMask) → طرح كل حماية → 0 ⇒ PROTECTED_FULLY → تغيّر العدد ⇒ runTraditionalOp بنفس op على القناع المقصوص (:1015-1037) | **مطابق حرفياً** (:1161-1184) | **كلاهما (متطابقان)** |
| كود حارس deps السحابي | `TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@deps` (:829) | `BUBBLE_CLEANUP_INVALID:CLOUD_DEPS_INVALID@deps` (:924) | نمط P11 (كود مستوى المحرك خارج اتحاد المدقق) |
| projectId | params.projectId مباشرة | **deriveProjectId** (:860-863) | P11 إن كان توقيع P12 بلا projectId |
| ناتج دورة الحياة | fillColor فقط زائدة (:519-528) | + gradient/reason/textureGuard دائماً (:569-581) | P11 (بيانات تدقيق صادقة) |

### 1.5 قراءة الحماية وقت التنفيذ (TOCTOU) و«إزاحة (page, role)» — قيود J8b الموروثة

**FINDING** — طبقات TOCTOU الثلاث في كلا المحركين:
1. **القفل**: يُقرأ `locked` من صف المنطقة **وقت التنفيذ** بعد الإنشاء (P10 :880، P11 :983) — لا من مدخلات المستدعي؛ `overrideLocked===true` وحده يجيز (نية المستخدم الصريقة FR-T5-001). نمط المستند: `docStateRun.regionLocked` (من `getMaskDocumentState` → `readRegionLocked` maskEditor.ts:147-152 — قراءة SQL حية).
2. **الهندسة**: P11 فقط — 11-18 يقارن القراءة المرجعية (اللقطة) بقراءة التنفيذ قيمةً-بقيمة (نمط المستند بلا حارس هندسة — القناع أصل ثابت write-once لا يطفو). ملاحظة صدق موثقة: الحارس **غير قابل للتوليد أحادي الخيط** (كلتا القراءتين متزامنتان في دورة JS واحدة) — دفاع متعدد العمليات، مثبَّت ستاتيكياً (bubble-cleanup.md:65).
3. **الحماية**: `loadProtectMasks` تُقرأ **بعد اكتمال العمل الأساسي** (مرحلة RUNNING) — مستندات protect الحية كلها للصفحة وقتها + قائمة المستدعي؛ الحماية الرديئة (أبعاد/فك/قراءة) **تُتخطى بسطر صاخب ولا توقف التنظيف**؛ التقاطع يحدث على **نسخة** من fillMask (cloneMask) فالقناع الأصلي للنتيجة الأولى لا يُمسّ، وإعادة التطبيق تعيد `runTraditionalOp` من الصورة الأصلية على القناع المقصوص — حتمية كاملة.

**FINDING** — «الإزاحة (page, role)» كقيود معروفة لا تُصلَّح في P12: كل مصنوعات كلا المحركين تُخزَّن بدور `'clean'` حصراً (P10 :1049، P11 :1198 بتعليق صريح «إزاحة المقبول الحيّ دلالة P05 الموروثة»). النتيجة التركيبية: على صفحة متعددة المناطق، قبول مرشّح استرجاع خلفية لمنطقة ما في P12 سيُزيح تلقائياً كل مصنوع clean مقبول حيّ سابق على الصفحة (نص مُزال أو فقاعة نُظفت). المراجعة على مستوى المرشّح مستقلة تماماً (مهمة لكل منطقة — عقيدة 10-11/10-16)، لكن **سلالة المقبول لا تركّب**. هذا هو الثقب التركيبي الموروث J8b (phase-11-reports.md:605: «ضرر صامت — فقدان عمل مقبول لا يظهر حتى التصدير»؛ التحكيم 11-12: «التركيب الحقيقي = FR-T5-013، الطور 18/19»). **موقف P12 الملزم: يوثَّق ويُثبَّت باختبار store-path شفاف (نمط P11) — لا إصلاح.**

## §2 — قالب دورة الحياة الملزم لـ P12 (نسخ-ولصق في مواصفة الموجة 2)

**المرجع الحرفي**: bubbleCleanup.ts:907-1412 (الهيكل) + textRemoval.ts:812-1239 (الأصل). الرموز أدناه بصيغة التحكيم الحرفية — كل بوابة **مهمة FAILED قابلة للتدقيق** (جاهزة من READY) ما لم يُقل غير ذلك.

**التوقيع المقترح**: `runBackgroundRestoration(db, projectDir, pageId, params, deps?)` — `intent: 'background-restoration'`، `deriveProjectId` (نمط P11:860-863)، `deps` يرث `CleaningInpaintDeps` + `log?`.

1. **(1) المدقق النقي — قبل أي أثر (رمي، لا سجل مهمة)**: `validate<Engine>Params(params)` ⇒ رمي `<ENGINE>_INVALID:<code>@<field>`. مصدر الجوف: بالضبط واحد من (regionId | maskDocumentId) — الغموض على maskDocumentId والغياب على regionId (اصطلاح P10/P11 الموحد).
2. **(1ب) حارس اعتماديات السحابة (رمي)**: `method==='cloud-inpainting'` بلا deps.registry/usage (كائن غير معدوم) ⇒ رمي `<ENGINE>_INVALID:CLOUD_DEPS_INVALID@deps` (نمط P11 — كود مستوى المحرك). (إن أضاف P12 حقول ميزانية فحارسها الورقي هنا أيضاً — نمط cloudBudgetIssue في P10:382-398.)
3. **(2) صف الصفحة (رمي)**: `SELECT id, original_path, width, height, hash FROM pages WHERE id=?` ⇒ `PAGE_NOT_FOUND:<pageId>`.
4. **(3) إعادة القراءة المرجعية وقت الإرسال (قراءة واحدة — 11-11)**: صف المنطقة (نمط الهندسة) أو حالة مستند القناع + صف منطقته المرتبطة (نمط المستند). **هذه القراءة وحدها تُغذّي الخطوتين 5 و7 — لا قراءة منفصلة.**
5. **(4) لقطة الطلب FR-T5-013 من قراءة (3)**: نشر `params.requestMeta` أولاً ثم المفاتيح المحجوزة فوقه: `zone`، `regionId`، `regionType`، `bbox{x,y,w,h}`، `polygon` (مقرب أعداداً صحيحة)، `locked`، `maskDocumentId`، `maskVersion`، `bounds:{...الحدود المجمدة}`، `engineVersion`، `method`، `cloudPrompt?` — **وزيادة P12 المشروعة**: `tier` (CleanupTier) و`protectedAspects` (راكبان هنا حصراً — لا أعمدة). غياب صف المنطقة ⇒ قيم null صادقة.
6. **(5) insertCleanupJob بلقطة (4)** ⇒ PENDING (intent:'background-restoration'، scope:'region'|'page'، regionIds، method، imageHash:page.hash، request). ثم **(6) READY**. **بعد هذا الحد: لا رمي غير معالج إطلاقاً — كل فشل عبر failJob (setCleanupJobError ثم setCleanupJobStatus(FAILED) ثم ناتج صادق).**
7. **(7) البوابات الدلالية (بهذا الترتيب الحرفي)**:
   1. إعادة قراءة صف المنطقة وقت التنفيذ (إغلاق TOCTOU) ⇒ null أو صفحة أخرى ⇒ `REGION_NOT_FOUND:<regionId>`؛
   2. `locked===1 && overrideLocked!==true` ⇒ `MASK_REGION_LOCKED:<regionId>`؛
   3. **حارس اتساق هندسة الإرسال (11-18)**: samePolygon قيمةً + bbox x/y/w/h حرفياً ضد قراءة الخطوة 4 ⇒ `REGION_CHANGED_AT_DISPATCH:<regionId>`؛
   4. بوابة هندسة المحرك (شبيهة 11-2 إن قرر P12 منع fallback المستطيل — قرار تصميم موجة 2): polygon معدوم/<3 ⇒ `<ENGINE>_GEOMETRY_INSUFFICIENT:<regionId>`؛
   5. نمط المستند: `getMaskDocumentState` null أو عبر الصفحات ⇒ `MASK_DOCUMENT_NOT_FOUND:<docId>`؛ regionLocked ⇒ `MASK_REGION_LOCKED:<regionId>`؛ حارس NO_SOURCE الدفاعي لتضييق النوع؛
   6. **المرساة R-ANCHOR**: isAbsolute→join، `isPathInside(projectDir, resolvedPath)`، readFileSync، `sha256(bytes) === page.hash.toLowerCase()` ⇒ الثلاثة الأول فشلهم `ANCHOR_STALE:<pageId>`؛ فك PNG فاشل ⇒ `INPUT_DECODE_FAILED:<pageId>` (PNG حصراً هذا الطور)؛
   7. **الأبعاد الصاخبة — لا resize صامت أبداً**: مفكوكة ≠ صف ⇒ `MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>`؛ مستند ≠ صفحة ⇒ نفس الصيغة؛ نسخة قناع مفكوكة ≠ صورة ⇒ نفس الصيغة؛
   8. نسخة القناع: بالرقم أو النشطة ⇒ `MASK_VERSION_NOT_FOUND:<docId>` (غياب/قراءة)؛ فك فاشل ⇒ `INPUT_DECODE_FAILED:<docId>`؛ **ثنينة ≥128 شاملة عند حدود المحرك** (قانون P07)؛
   9. `countMaskPixels(zone)===0` (بعد أي حارس حدود/تآكل) ⇒ `MASK_EMPTY:<pageId>`.
8. **(8) RUNNING** — `setCleanupJobStatus(RUNNING)` (يختم started_at).
9. **(9) العمل — method='traditional'**: القلب الحتمي (نمط ink للهندسة / zone لقناع المستخدم المعتمد كما هو). الرفض الأمين ⇒ `FAILED <ENGINE>_NEEDS_CLOUD:<reason>` (reason مصنَّف من كتالوج المحرك، route:'needs-cloud'، بلا مصنوع، الصورة غير ممسوسة). ثم **NO_INK قبل قصّ الحماية وبالعدّاد الخام** (`inkPx===0`، النمطان — نمط P11) ⇒ `<ENGINE>_NO_INK`. ثم **قصّ الحماية R-PROTECT**: تحميل كل مستندات protect الحية للصفحة + protectDocumentIds وقت التنفيذ (فشل فردي ⇒ تخطٍّ صاخب loudLog لا رمي)؛ طرحها من **نسخة** fillMask؛ إفراغ ⇒ `<ENGINE>_PROTECTED_FULLY`؛ تغيّر العدد ⇒ **إعادة تطبيق التعبئة كاملة** بـrunTraditionalOp على القناع المقصوص (نفس op/الوسائط). ثم encodeImagePng + `storeCleanupArtifact(role:'clean', inputHash:page.hash, maskVersionId, providerMeta{engine:'traditional', route, engineVersion, fillColor|gradient, …بيانات تدقيق المحرك})` ⇒ **CANDIDATE**.
10. **(9ب) العمل — method='cloud-inpainting'**: بناء MaskSpec (rasterPng=maskToPng(zone)، bbox مقصوص clipBoxToSource — خارج كلياً ⇒ MASK_EMPTY، polygon الهندسي ≥3 بلا اشتقاق، أو polygonFromBBox لمدى النقطية المرسومة بنمط المستند، sourceWidth/Height=الصفحة، imageHash=page.hash، maskVersion)؛ **قانون فضاء الصورة `assertImageSpace(spec, {pageId, lineage:'original', version:0, contentHash:page.hash, width, height})` قبل الإرسال** ⇒ أول مشكلة ⇒ `MASK_SPEC_INVALID:<code>@<field>`؛ طلب CleaningInpaintRequest بـ`prompt: params.cloudPrompt ?? DEFAULT_CLOUD_<ENGINE>_PROMPT` (إنجليزي واضح بعقد المزودين — نمط P10:90-91/P11:111-112) وbudget {ledgerId:`cj:${jobId}`, singleFlightKey:`${jobId}:${pageId}:${regionId ?? '-'}`, billableNoRetryOnTimeout:true, estimatedCostUsd/spentUsd/perPageUsd من عقد P12 أو أصفاراً صادقة}؛ **الاستدعاء الوحيد**: `runCleaningInpaint(req, {runId:jobId, projectRoot:projectDir}, {registry, usage, ledger, cloudInpaintAllowed, timeoutMs, log})` — استيراد ساكن وحيد، صفر fetch في المحرك؛ العودة: `result.width/height ≠ page` ⇒ `PROVIDER_DIMS_MISMATCH:<w>x<h>vs<W>x<H>`؛ `result.mimeType ≠ 'image/png'` ⇒ `UNSUPPORTED_OUTPUT_MIME:<mime>`؛ مصنوع بميتا {mock, warnings حرفية لا تُنزع, model, modelVersion, semanticsApplied, usage, route:'cloud-dispatch'} وcostUsd=usage.cost ⇒ **CANDIDATE**.
11. **(10) الالتقاط الشامل**: AiError(AI_CANCELLED) ⇒ المهمة **CANCELLED** (قانوني من RUNNING) والناتج **FAILED** بأثر `'AI_CANCELLED: <message>'` (اتحاد الناتج مجمّد CANDIDATE|FAILED — الشكل مقصود)؛ AiError آخر ⇒ FAILED `<code>: <message>`؛ أي رمي آخر ⇒ failJob بأفضل جهد داخل try/catch متداخل. **لا رمي غير معالج بعد الإنشاء إطلاقاً.**
12. **اصطلاح المسار عند الفشل قبل تحديده**: مهمة تقليدية ⇒ route='needs-cloud'؛ سحابية ⇒ 'cloud-dispatch'؛ بعد تحديده ⇒ المسار المحسوم.
13. **العقائد المجمدة المصاحبة**: إعادة التنفيذ = مهمة جديدة (المحطات بلا مخارج، model.ts:19-26)؛ الأصل يُقرأ فقط (NFR-T5-001 — كل كتابة عبر المخزن)؛ الحماية/القفل لا يُمسّان بلا فعل مستخدم صريح؛ ناتج كل النجاح مرشّح CANDIDATE لا قبول تلقائي (FR-T5-009: CANDIDATE→ACCEPTED مباشرة مرفوض — القبول حصراً عبر recordCleanupReview من REVIEW_REQUIRED).

## §3 — المخاطر والأسئلة

1. **[خطر تصميمي — قرار موجة 2 المطلوب]** أي بناء قناع هندسي يحاكي P12؟ استرجاع الخلفية (فئات 10–16 «أنماط/نقوش/خطوط-فنية» و20–22 «ثياب/شعر-وجوه/مساحات كبيرة») لا يملك «حدود فقاعة» تحمى بتآكل موحد، لكنه يملك **خطوطاً فنية وملامح** يحميها FR-T5-003 (protect hair/faces/clothing/shadows/tones). المرشح: بنية P10 مع بديل تآكل حارس حدود عام، أو بنية P11 (polygon≥3 إلزامي). لاحظ أن حماية الملامح اليوم **تحتاج مستندات protect يرسمها المستخدم** (لا يوجد كشف وجوه/شعر — «auto-protection derivation impossible today» مقيّد P07) — على P12 أن يوثّق ذلك أو يعتمد protectDocumentIds صراحة.
2. **[خطر وراثة]** P12 مهيّأ لمواجهة ج8b أشد من P11: صفحات استرجاع الخلفية متعددة المناطق هي القاعدة (فئات 20–22 مساحات كبيرة) — آخر-قبول-يفوز عند (page,'clean') سيُزيح عمل مناطق سابقة بصمت. الملزم: تثبيت store-path شفاف (نمط P11: b1→supersededBy=b2) + توثيق «التركيب = الطور 18/19». لا إصلاح متجري.
3. **[خطر وراثة — معروف وموثق]** نافذة الانهيار storeCleanupArtifact (:501→:510 بلا tx) وinsertMaskVersion (:440→:448) وثالثها RUNNING-الأبدي: كلها موروثة P05 موثقة 10-15/11-12 لا تُصلَّح؛ إن تعطّل اختبار P12 عليها فالسبب هذا لا منطق المحرك.
4. **[سؤال للمنسّق]** هل يضيف P12 حقول ميزانية سحابية (نمط cloudBudget في P10:367/:382-398) أم «أصفاراً صادقة» (نمط P11:1283-1291)؟ الفرق يظهر في حارس المدقق (خطوة 2) وفي `request.budget` الضمني — يلزم حسم قبل تجميد عقد الموجة 2 لأن إضافة الحقول لاحقاً كسر للعقد المجمّد.
5. **[سؤال]** فئات P12 تشمل line-art/pattern/texture — كلا المحركين السابقين يرفض هذه فئات أميناً (needs-cloud) على المسار التقليدي. التوقع المعقول (HYPOTHESIS — لم أقرر، القرار للموجة 2): مسار P12 التقليدي سيغطي «simple» (مسطح/متدرج بالنمطين الموروثين) ويرفض الباقي بكتالوج أسباب موسّع، مع المسار السحابي مسرح الفئات الأعقد (لكنه NOT AVAILABLE فعلياً — كل المزودين Tier-2 بلا مفاتيح، P09). يجب أن تنص المواصفة ألا يُنتج مرشّحاً مزيّفاً فوق نقش (درس 10-24/TR-07 و11-19: النقش الخشن >8px يُمرَّر كحبر — قيد مثبَّت بالبايت لا يُعتمد).
6. **[ملحوظة صغيرة]** سلوك NO_INK: إن ورث P12 منطق P10 (affectedPx) بدل P11 (inkPx الخام) فنمط zone سينتج تعبئة عبثية على جوف نظيف — احاكِ P11 حصراً (§1.4).
7. **[تحقق مقترح قبل الكتابة]** تأكيد أن `intent:'background-restoration'` يمر عبر `validateIntent` دون قيود إضافية (رأيتُه في INTENT_KINDS:108 — اجتاز الحرّيس بنيوياً؛ لم أشغّل مسبراً لأن المهمة قراءة-فقط).

**خلاصة**: قالب P12 = هيكل bubbleCleanup.ts:907-1412 حرفياً (اللقطة المرجعية + REGION_CHANGED_AT_DISPATCH + NO_INK بالعدّاد الخام + إعادة تطبيق الحماية)، بكود عائلة `<ENGINE>_*` خاص، وصفر تعديلات متجرية (مؤكد من الكود والسجل: 'background-restoration' وtier وprotectedAspects جميعها موجودة أصلاً وتركب request JSON). القيدان الموروثان J8b/نافذة الانهيار يوثَّقان ويُثبَّتان ولا يُصلَّحان.

---

# L03 — الجنائي القرائي لمسار الترميم السحابي والتبليل (wave 1 · read-only)

**المستودع**: `/home/z/my-project/fresh-clone-s5p12` — فرع `stage-5/ai-cleaning-redrawing` @ `ac02752` (رأس P11 حرفياً؛ P12 لم يبدأ: صف 12 في مصفوفة القبول `NOT STARTED` — `docs/stage-05/acceptance-matrix.md:21`).
**الطريقة**: قراءة كاملة للملفات المعنية + `rg` مساري + `git log` + مسابر `node -e` عبر `jiti` (بلا أي كتابة). كل اقتراح مستقبلي موسوم **HYPOTHESIS**؛ كل ما قرأته موسوم **FINDING**.

## §1 — التوثيقات (file:line)

### 1.1 المنسّق الوحيد `src/main/services/ai/cleaningInpaint.ts` (407 سطراً)

- **FINDING — الترويسة القانونية** (:1-17): 7 قوانين مجمدة: (1) بوابة الموافقة مغلقة افتراضياً `cloudInpaintAllowed` افتراضي `()=>false` (FR-T5-016)، الوهمي معفى؛ (2) ميزانية احترازية؛ (3) single-flight قيد متزامن قبل أي await (FR-T5-015)؛ (4) دفتر pending قبل الإرسال ثم settled — المهلة تستقر `settled-timeout-unsettled`؛ (5) **محاولة واحدة أبداً — لا إعادة تلقائية على مهلة نداء قابل للفوترة** (FR-T5-011: الإعادة الصريحة عمل المستخدم)؛ (6) الاحتواء `isPathInside` لكل قراءة؛ (7) المهايئ يتسلم بايتات فقط.
- **FINDING — التوقيع** (`runCleaningInpaint` :167-171): `(req: CleaningInpaintRequest, opts: CleaningInpaintOptions, deps: CleaningInpaintDeps) => Promise<CleaningInpaintResult>`؛ `Options={runId, projectRoot, signal?}` (:66-70)؛ `Deps={registry, usage, ledger?, cloudInpaintAllowed?, timeoutMs?(افتراضي 180000ms :79), log?}` (:72-83).
- **FINDING — دفتر النداءات** `CleaningCallLedger` (:54-56) وصفّه `CleaningCallLedgerRow` (:39-52: ledgerId/singleFlightKey/imageHash/providerId/model/estimatedCostUsd/status∈{pending,settled-ok,settled-error,settled-timeout-unsettled}/settledCostUsd/usage/errorCode/createdAt/settledAt) + `InMemoryCleaningCallLedger` (:59-64) + الدفتر الافتراضي الوحدوي `DEFAULT_LEDGER` (:94). خريطة الطيران `inFlight` module-global (:91) — القيد يُنشأ متزامناً قبل أي await (:172-184)، النداءان المتزامنان بمفتاح واحد يتشاركان نفس الوعد.
- **FINDING — ترتيب الخطوات الملزم** (الموثق :779-811 في P10): (أ) تحقق قيم الميزانية :200-205 (غير منتهية/سالبة ⇒ `AI_BUDGET_EXCEEDED` برمجي بلا صفوف) → (أ+1) `ensureInpaintKindsRegistered` :207-209 (idempotent :156-163) → (ب) `resolveForCapability('inpainting')` :213-216 — لا مسار ترميم خارج السجل أبداً؛ فشل الحل = `AI_CAPABILITY_MISSING` «لا مزود ترميم مفعّل» → (ج) المهايئ :223-235 (`isMock` ⇒ `createMockCleaningAdapter`، وإلا `createInpaintingAdapterForKind`) → (د) بوابة الموافقة :259-262 (`if (!isMock && !(deps.cloudInpaintAllowed?.() ?? false))` ⇒ `AI_CAPABILITY_MISSING` FR-T5-016 + صف usage `blocked` :239-256) → (هـ) سقف الميزانية :266-280 (`perPageUsd===null` ⇒ رفض S5-003؛ `spent+estimate>perPage` ⇒ رفض — **الوهمي معفى من (د) و(هـ)**) → (و) البايتات عبر `readContained` :134-146 (`isPathInside` وإلا `EGRESS_CONTAINMENT`) → (ز) صف pending :296-309 → (ح) مهلة/إلغاء :313-321 (مؤقت واحد + ترحيل إشارة المستدعي إلى نفس المتحكم) → (ط) النداء الواحد :325-342 (`classifyCallFailure` :120-128: timeout ⇒ `AI_TIMEOUT` قابل للإعادة لكن لا إعادة تلقائية؛ abort ⇒ `AI_CANCELLED`) → (ي) settled :347-360 → (ك) صف الاستخدام :364-385 (تكلفة الخادم تتفوق، وإلا التسعير المحلي للنجاح حصراً) → (ل) الرمي بعد الاستقرار :389-392 → (م) الوهمي يمر كما هو :401-405.
- **FINDING — كيف يستدعيه محرك P10**: `textRemoval.ts:73` استيراد ساكن وحيد؛ الاستدعاء الفعلي :1132-1139 بـ `{registry, usage, ledger, cloudInpaintAllowed, timeoutMs, log}` من deps. محرك P11 مرآة حرفية (`bubbleCleanup.ts:93`، الاستدعاء :1293).

### 1.2 بوابة الطريقة السحابية في محرك P10 `src/main/services/cleaning/textRemoval.ts` (1,239 سطراً)

- **FINDING — CLOUD_PARAMS_INVALID@deps** (:826-829): `method==='cloud-inpainting' && (deps undefined || registry ليس كائناً || usage ليس كائناً)` ⇒ **رمي** `TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@deps` قبل أي صف مهمة (لا سجل) — حارس ثانٍ داخل الجسم :1073-1075 (المسار «غير المعدوم مضمون أعلاه» — حارس تضييق النوع فقط).
- **FINDING — preRoute** :864: سحابي ⇒ `'cloud-dispatch'`، تقليدي ⇒ `'needs-cloud'` — اصطلاح المسار عند الفشل قبل تحديده (موثق :36-37).
- **FINDING — بناء طلب R-CLOUD** :1072-1131: `MaskSpec` من `maskToPng(zone)` :1091 + polygon/bbox (منطقة: مقصوص clipBoxToSource/polygonFromBBox :1080-1085؛ مستند: paintedBounds :1087-1089) + `sourceWidth/Height=page` + `imageHash=page.hash` :1092-1100. **بوابة قانون فضاء الصورة** :1101-1113: `assertImageSpace(spec, {pageId, lineage:'original', version:0, contentHash:page.hash, width:page.width, height:page.height})` ⇒ أي قضايا ⇒ `MASK_SPEC_INVALID:<code>@<field>` (قانون 10-3).
- **FINDING — الميزانية الحرفية** :1123-1130: `estimatedCostUsd: params.cloudBudget?.estimatedCostUsd ?? 0`، `spentUsd ?? 0`، `perPageUsd ?? null` (⇒ مزود حقيقي بلا سقف = رفض S5-003 صادق)، `ledgerId: cj:<jobId>` :1127، `singleFlightKey: <jobId>:<pageId>:<regionId|'-'>` :1128، `billableNoRetryOnTimeout: true` :1129.
- **FINDING — مصائد الخرج**: `PROVIDER_DIMS_MISMATCH:<w>x<h>vs<W>x<H>` :1140-1146 (لا resize أبداً)؛ `UNSUPPORTED_OUTPUT_MIME:<mime>` :1148-1150 (png حصراً). ثم `storeCleanupArtifact` بميتا المزود الكاملة :1151-1172 (`mock: providerId==='mock'`، warnings حرفياً، semanticsApplied، usage، route) + `costUsd: result.usage?.cost ?? null` :1171. `affectedPx` السحابي = بكسلات القناع كاملة :1182.
- **FINDING — الإلغاء** :1185-1222: `AI_CANCELLED` ⇒ المهمة `CANCELLED` (قانوني من RUNNING) والناتج union مجمّد ⇒ `FAILED` بأثر `AI_CANCELLED: …` :1190-1196 (الشكل المقصود موثق :33-35)؛ لا رمي غير معالج بعد إنشاء المهمة إطلاقاً (:807-810).
- **FINDING — DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT** :90-91 (إنجليزي، عقد المزودين): «Remove all text inside the masked region and reconstruct the background naturally, matching the surrounding colors, gradients, and texture. Do not alter anything outside the masked region.» — يُستعمل عند غياب `params.cloudPrompt` :1117. **نظيره في P11** `DEFAULT_CLOUD_BUBBLE_CLEANUP_PROMPT` (`bubbleCleanup.ts:111-112`): نفس الهيكل + صراحة حفظ الحدود/الذيل/التظليل (11-1). **HYPOTHESIS — نظير P12 المتوقع**: ثابت ثالث بال نفس النمط (إنجليزي + «reconstruct the background… matching… Do not alter anything outside») مع صياغة FR-T5-003 (حماية خطوط/تظليل/ملامس) — صياغته النهائية قرار تصميمي لـ P12، لا يوجد اليوم (الصف 12 `NOT STARTED`).

### 1.3 دلالة القناع والتحويل (S5-004 / FR-T5-004)

- **FINDING — ناقل القناع**: `maskToPng` (`maskOps.ts:295-307`): R=G=B=255 **والألفا = بايت القناع** — «alpha255-repaint»: 255 = يُعاد رسمه، 0 = يُترك. العكس القطبي-الآمن `maskFromPng` :323-328 يقرأ `rgba[i*4+3]` حصراً (قراءة R كانت ستفكّ «قناعاً يغطي الصورة كلها» — فخ G07 الموثق :316-321). `MaskBuffer` موثق :13-16 (0=خارج، 255=داخل).
- **FINDING — المسؤولية (FR-T5-004: التحويل عمل المهايئ)**: المحوّل `convertMaskToProvider` (`inpaintMaskConverter.ts:58-173`) يُحقن في كل مهايئ عبر `zenithMaskConverter` :176؛ المهايئ يستدعيه عند خطوة (i) (`inpaintingAdapters.ts:582-592`) بمواصفة مجمّدة `INPAINT_MASK_SPECS` (`providerCapabilities.ts:642-689`). التحويلات الأربعة حرفية: `invert-alpha` :116-124 (**alpha0-edits — OpenAI: alpha'=255-alpha**)، `alpha-to-luminance` :125-134 (white-edits — Stability/Replicate/Clipdrop)، `invert-luminance` :135-144 (black-edits — SD-inpainting@e5a34f91 بانقلاب مثبت بالإصدار)، `identity` :145-153 (**الوهمي حصراً** — `createMockCleaningAdapter` يحقن محوّلاً identity :793-798 ودلالة معلنة `alpha255-repaint` :787-792). عتبة `threshold-resmooth` ≥128 ثنائي بلا تنعيم مورفولوجي :104-111 (حسم 09-4 — لا يمسح خطوط 1px)؛ `passthrough` (Stability) بايتات حرفية :113. حارس الأبعاد :77-97 (reject أو resize-to-image ثم إعادة العتبة).
- **FINDING — خطر القطبية الموثق**: مصفوفة القدرات `provider-capability-matrix.md:82`: «قناع OpenAI غير المترجم يرمّم *مكمّل* كل فقاعة — كارثة جودة صامتة تجتاز أي 200 OK».

### 1.4 `planInpaintTiles` — الموقع الحالي والدلالة

- **FINDING — الموقع الحالي**: `src/main/services/editor/maskOps.ts:433-460` — **ليس :390** (رقم P05-العهد الذي استشهدت به خطة D08 وعداد P04:84/:963؛ الانزياح نتيجة إضافات P06-P11 أعلى الملف). مسار P12 يُحال إلى :433.
- **FINDING — التوقيع**: `planInpaintTiles(mask: MaskBuffer, box: BBox, maxSide = 1800, overlap = 160): InpaintTilePlan[]` (:433-438). `step = max(1, maxSide - overlap) = 1640` (:443)؛ شبكة `ty/tx += step` على box؛ `w/h = min(maxSide, نهايةBox-بداية)` :446-447؛ عدّ بكسلات القناع >0 داخل البلاطة :449-454؛ **البلاطة الفارغة تُسقط** (`if (px > 0) push` :455)؛ **ترتيب الأغنى أولاً** `sort desc maskPixels` :458.
- **FINDING — المستهلكون اليوم (إثبات كود-ميت إنتاجياً)**: بحث مساري في `src/`: صفر استدعاء إنتاجي — الاستشهاد الوحيد تعليق (`inpaintPolicy.ts:42`) والتعريف نفسه. المستدعون الفعليون اختباران فقط: `tests/unit/l2-mask-ops.test.ts:157` و`tests/integration/l2-golden-corpus.test.ts:155` (كلاهما يمرّر 1800/160 صراحة ويثبت ≤maxSide وmaskPixels>0). عداد P04 حكم عليها: «orphan — fully unreachable» (`phase-04-reports.md:813`). **P12 سيكون أول مستهلك إنتاجي**.
- **FINDING — مسابر node -e (jiti، بلا كتابة)**: (1) صفحة 800×2400 بحبر عند y≈300/1200/2100 ⇒ **بلاطتان**: `{0,0,800×1800, px=730}` و`{0,1640,800×760, px=365}` — نطاق التراكب العمودي [1640,1800) = 160px بالضبط. (2) صفحة 4000×2400 بحبر أعلى-يسار 1700×1200 ⇒ **بلاطتان** `{0,0}` و`{1640,0}` كلتاهما 1800×1800 (px=2,040,000 / 72,000) — نطاق التراكب الأفقي [1640,1800)=160px؛ بلاطات الصف الثاني والعمود الثالث سقطت فارغة. الحبر في العمود [1640,1700) مغطى **من كلا البلاطين** (داخل التراكب).

### 1.5 `inpaintPolicy.ts` — الثوابت الأربعة (61 سطراً)

- **FINDING — `DEFAULT_INPAINT_BUDGET`** (:19-25): `perPageUsd: 0.5` (:20) · `perTileUsd: 0.04` (:21) · `maxTileSide: 1800` (:22) · **`tileOverlapPx: 160` (:23 — هذا هو التراكب)** · `minMaskPixelsPerTile: 64` (:24). إجابة السؤال حرفياً: **التراكب هو 160 (`tileOverlapPx`)؛ 1800 هو أكبر ضلع للبلاطة (maxTileSide) وليس التراكب**؛ 0.5 سقف الصفحة بالدولار؛ 0.04 تقدير تكلفة البلاطة الواحدة.
- **FINDING — `decideInpaint`** (:35-61): يرشّح `maskPixels >= minMaskPixelsPerTile`؛ تجاوز السقف ⇒ **تجميد جزئي** (يرسل ما تسمح به الميزانية، الأغنى أولاً — ترتيب `planInpaintTiles` :42). المستهلكون الإنتاجيون: `runtime.ts:435` (مسار البوابة L2 — مزامن مُصنَّع بقسمة واحدة لكل منطقة، **ليس من planInpaintTiles**) و`engineDispatch.ts:310` (`decideInpaintBudget`). كلاهما لا يلمس `planInpaintTiles`.

### 1.6 ثوابت KŌMA في فضاء المزوّد `src/shared/cleaning/providerSpace.ts` (517 سطراً)

- **FINDING** (:22-30): `KOMA_MAX_TILE_DIM=1800` · `KOMA_SEGMENT=1400` · `KOMA_OVERLAP_PX=160` · `KOMA_MAX_CONCURRENT=2` · `KOMA_MAX_PAYLOAD_BYTES=32MB`. **تنبيه**: هذه عائلة تقطيع ثانية (قسمة 1400 بتراكب 160 — step ضمني 1240) غير عائلة maskOps (1800/160 — step 1640)؛ كلاهما «overlap-160» — ازدواج موثق الخطر في §3/ر1. مسار P04 المرجعي: «1400px segments, 160px overlap, ≤2 concurrent, 32MB cap» (`phase-04-reports.md:292`).
- **FINDING — `deriveProviderDimsPlan`** :390-410: `mustTile = max(w,h) > 1800 أو تجاوز قناع maxMaskBytes` :407 ⇒ خطة tiled؛ بوابة Clipdrop ≤16MP رفض :401-405. **`assertImageSpace`** :473-494: `validateMaskGeometry` بفضاء 'page' إلزامياً + فحصا المرساة: `spec.imageHash === anchor.contentHash` وإلا `HASH_INVALID@imageHash` :484-486؛ `sourceWidth/Height === anchor.width/height` وإلا `IMAGE_DIMS_INVALID` :487-492. `validateProviderResultDims` :424-447 (exact-input ⇒ مطابقة حرفية؛ fixed-mp لـStability: نسبة ±1% ومساحة 4±0.5MP)؛ `validateResizedBackDims` :453-464 (S5-008: الإرجاع MUST يساوي target بالضبط). `PROVIDER_DIMS_POLICIES` :84-159 (ست عائلات مجمّدة).

### 1.7 المهايئات `src/main/services/ai/providers/inpaintingAdapters.ts` (845 سطراً)

- **FINDING — `createInpaintingAdapterForKind`** :475-763، خطوات (a)-(r): مفتاح :501 (`AI_AUTH` عند غيابه) → فك أبعاد الصورة + `IMAGE_MASK_DIMS_MISMATCH` :522-529 + صيغة موثقة :530-533 → قناع خام/تحجيم/عتبة :535-547 → خطة الأبعاد :549-561 → **(g) رفض الخطط المقطّعة صوتاً عالياً: «تقطيع KŌMA مطلوب (FR-T5-012)»** :563-571 → تحجيم موحد :573-580 → تحويل القناع عبر المحوّل المجمد :582-592 → `MASK_TOO_LARGE` :595-602 (OpenAI <4MB) → `PAYLOAD_TOO_LARGE` :604-613 (32MB) → برومبت :615-621 → نداء واحد للعائلة :628-665 → فك الخرج + `PROVIDER_DIMS_MISMATCH` :686-694 → إرجاع للأصل :696-728 + `RESIZED_BACK_DIMS_MISMATCH` :721-728 → نتيجة png بأبعاد target :731-742. `doFetch = opts.fetchImpl ?? globalThis.fetch.bind(globalThis)` :497 — **نقطة حقن الاختبارات عبر stubGlobal**.
- **FINDING — المهايئ الوهمي** `createMockCleaningAdapter` :770-844: لا شبكة ولا مفتاح ولا ميزانية؛ يفك أبعاد الصورة فقط :806-819 ثم **صدى بتّي**: `image: bytes` كما دخلت، `mimeType: req.image.mimeType ?? 'image/png'`، الأبعاد المفكوكة تُردد :820-825؛ `semanticsApplied: 'alpha255-repaint'` :829؛ `usage: null` :830؛ **تحذير ملزم لا يُنزع**: «نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)» :831. المحوّل identity فقط :793-798. `translate` يُرفض دائماً :834-841.

### 1.8 جدول المزودين السبعة — الحالة الحرفية

- **FINDING — الترميز**: `INPAINT_PROVIDER_METADATA` (`providerCapabilities.ts:626-634`): 7 سجلات: `openai-images-edits` · `stability-edit-inpaint` · `replicate-allenhooo-lama` · `replicate-flux-fill-dev` · `clipdrop-cleanup` · `replicate-lucataco-sdxl` · `fal-ai-mask` (5 مهايئات + رفضان metadata-only: sdxl/fal — :639-640). `INPAINT_MASK_SPECS` :642-689 (5 مواصفات؛ sdxl/fal مستبعدان بدلالة `undocumented`). **`INPAINT_VALIDATION_VERDICTS`** :715-724: **كل السجلة السبعة `verdict:'not-available'` بتاريخ 2026-11-10** (`dateIso` :711) — Tier-2 «الحقيقة الاستهلاكية الوحيدة» :6-10؛ «لا يُرقَّى حكم بلا مسبار» :694. `INPAINT_KIND_FAMILIES` :736-770 (kind→عائلة/نقطة/نقل).
- **FINDING — الوثيقة** `docs/stage-05/providers/provider-capability-matrix.md`: §2.1-2.6 (:36-58) مستوى توثيقي فقط؛ §7 (:160-161): «Tier-1: false لكل السبعة اليوم… Tier-2: **all 7 not-available**: المسابر الحية V1-V7 لم تُنفذ (لا مفاتيح؛ بند الميزانية الموافَق عليه لم يُستوف عند دخول الطور 09)»؛ windows = V8-partial (مستوى بناء) للسبعة :156؛ رفض sdxl :153 وfal :152 بأسباب مسماة؛ §7.5 (:163) شروط أي حكم AVAILABLE (مفاتيح مالك + بند ميزانية + V1-V8).
- **الاستنتاج (الاستشهاد المطلوب)**: أي مسار سحابي إنتاجي في P12 **يفشل صادقاً بلا مفاتيح**: لا مزود مفعّل ⇒ `AI_CAPABILITY_MISSING` «لا مزود ترميم مفعّل» (cleaningInpaint.ts:215)؛ مزود مفعّل بلا موافقة ⇒ `AI_CAPABILITY_MISSING` FR-T5-016 (:261)؛ بلا سقف صفحة ⇒ `AI_BUDGET_EXCEEDED` S5-003 (:269). مُثبت تجريبياً في `cleaning-text-removal-store-path.test.ts:417-439` (9أ: AI_CAPABILITY_MISSING بلا مصنوع).

### 1.9 البوابة `gateway.ts` — مقابل منظّق الترميم (ليست مسار التنظيف)

- **FINDING**: `AiGateway.call` (:84-164): ميزانية قبل كل محاولة (:59-67، :119-120)؛ `maxAttempts:3`/`timeoutMs:60000` افتراضياً (:36)؛ إعادة على القابل للإعادة باحترام `retryAfterMs` وإلا backoff أُسّي ≤8s (:150-157)؛ إلغاء ⇒ صف blocked + رمي (:144-147)؛ نوم قابل للإلغاء (:166-184). **لكن مسار تنظيف P10/P11/P12 لا يمر من البوابة** — المنسّق مستقل بمذهب المحاولة الواحدة (cleaningInpaint.ts:13-14). `gateway.call('inpainting')` موجود فقط في مسار L2 القديم (`runtime.ts:456`). `errors.ts`: `AiError{code,message,retryable,providerId,httpStatus,retryAfterMs}` :19-44؛ `classifyHttpStatus` :47-60 (429 قابل للإعادة؛ **500 لا يُعاد — درس KŌMA** :58)؛ `redact` :63-70.

### 1.10 بدائل التركيب المتاحة اليوم (لا يوجد «ملحم بلاطات» بعد)

- **FINDING**: لا يوجد أي كود تركيب بلاطات في الشجرة (بحث مساري composite/blend/seam/درز/overlapPx — لا نتائج في مسار الترميم). المتاح خاماً في `traditionalEngine.ts`: `compositeRgba` — **Porter-Duff over غير-مضروبة-مسبقاً بتقريب Math.round مجمّد** :377-428؛ `maskedBlend` :359-374 (lerp بألفا القناع — `blendOverlayThroughAlpha` :103-115: `out_c = round(dst + (src-dst)·a/255)`)؛ `blendEdges` :438-463 (قناع full-canvas من حدود الرقعة + feather). عمليا الموزِّع: `alpha-composite` :675-679، `masked-blend` :693-697 (و`edge-blend` :682-685 **محظور على مساري P10/P11 تعاقدياً** — لكنه متاح خاماً). **P12 سيكتب الملحم الجديد** — انظر §2/د5.

### 1.11 خطة P05-D08 للصف 12 (المرجع الملزم للعطلة الذهبية)

- **FINDING** (`docs/stage-05/agents/phase-04-reports.md:889-991`): جدول العطلة :957-964: الفئات 10–16 (صف 12): مسطح/متدرج/نقشة/ملمس-تبطين/خط-فني/سكريتن/خطوط-سرعة؛ **الفئات 20–22 (صف 12): طيات الملابس/الشعر-الوجوه/المنطقة-الكبيرة — «large masks exercising `planInpaintTiles` (`maskOps.ts:390`)»** :963. تأكيدات النطاق C :976: حفظ pitch السكريتن؛ استمرارية الخط الفني؛ حقل اتجاه خطوط السرعة؛ **«large-area cases assert tile-seam invisibility (overlap-160 path)»**. حارس خارج-المنطقة :977 (صف 15). آلية الانحدار :970: بصمات للمسار الحتمي فقط — «**مرشحو السحابة يُسجلون لكل تشغيلة ولا يُثبَّتون ببصمة أبداً (discipline وهمي≠حقيقي)**». متطلب FR-T5-003 (`requirements-freeze.md:48`): معالجة مدرّجة (بسيط/نقشة/ملمس/خط-فني/مركّب/**كبير**)؛ حماية الشعر/الوجوه/الملابس/الظلال/التونات؛ مرشحون فقط. FR-T5-012 (التجميع الدفعي) :57 مؤجل — وهو معنى رفض المهايئ للمقترع :563-571.

### 1.12 حقن الحتمية في الاختبارات (الأنماط القائمة)

- **FINDING — عبر الوهمي (المنسّق كاملاً)**: `cleaning-text-removal-store-path.test.ts:461-506` (9ج): `new ProviderRegistry(appDb, MemoryVault)` + تفعيل صف mock :462-464 + `InMemoryUsageStore` + `InMemoryCleaningCallLedger` ⇒ CANDIDATE بصدى بتّي (مرشّح ≡ الأصل بايت-ببايت :482-483)، `providerMeta.mock:true` + التحذير حرفياً :485-495، دفتر `['pending','settled-ok']` بمُعرّفات الميزانية الحرفية :497-500، `costUsd:null` :504. الجدار: `providerId:'mock'` إلغاء صريح :421-422 لاختبار بلا مزود (9أ).
- **FINDING — عبر fetch مركّب (عائلة حقيقية عبر المنسّق)**: `cleaning-inpaint-orchestrator.test.ts:106-128`: `setupReplicate` (صف production مفعّل بمفتاح `r8_x` :106-119) + `vi.stubGlobal('fetch', happyFetch)` :141 — المهايئ يلتقط `globalThis.fetch` :497 ⇒ **ديالكشن حتمي كامل للبوابات (د)/(هـ)/(ط) دون شبكة** (:191-272: بوابة الموافقة، سقف null، تجاوز السقف، NaN). موسوم «مركّبة §20/صف 33» :131.
- **FINDING — على مستوى المهايئ مباشرة**: `cleaning-inpaint-adapter.test.ts:834` يمرر `{fetchImpl: fake}` صراحةً؛ خناق الشبكة `ZERO-NETWORK` :846-850.
- **FINDING — الذهبيات القائمة**: `tests/fixtures/cleaning/inpaint-golden.json` = **24 حالة للمحوّل حصراً** (بصمات sha256 فوق RGBA الخام، law P08 «الحاوية لا تدخل الحساب») — لا تغطي ترميماً كاملاً. ذهبية P10 (`cleaning-text-removal-golden.test.ts:195-333`): بصمات خام + نطاقات + رفض أمين مثبَّت + تشغيلتان + ثابتة بصمات الأصول — **هي النمط الذي ستنسخه بطارية P12**. `inpaint-golden.json` يذكر: «حالات resize-to-image خارج البصمات عمداً».

## §2 — عقد المسار السحابي الملزم لـ P12 (خلفية الخلفيات · صف 12)

**مقدمة**: P12 = محرك ثالث يركب نفس المذهب (P10 إزالة نص، P11 تنظيف فقاعة، P12 ترميم الخلفية — الصف السحابي الأصيل: الم substrate التقليدي لا يستطيع نقشة/ملمساً/خطاً فنياً). العقد أدناه ملزم؛ كل بند إما FINDING-موروث حرفياً أو HYPOTHESIS-قرار يحتاج تحكيم P12.

1. **مخرج وحيد (موروث حرفياً)**: كل نداء سحابي عبر `runCleaningInpaint` فقط (cleaningInpaint.ts:167)؛ محرك P12 لا يستورد fetch/http/gateway إطلاقاً؛ المهايئات تتسلم بايتات فقط (قانون 7 :16). المسار التقليدي إن وُجد في P12 يمر عبر `runTraditionalOp` (نمط P10/P11) — بلا edge-blend تعاقدياً على التعبئات.
2. **حارس deps (موروث)**: `method='cloud-inpainting'` بلا `deps.registry/usage` ⇒ رمي `TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@deps` قبل إنشاء المهمة (نمط textRemoval.ts:826-829) — P12 يعتمد الصيغة نفسها باسمه المصنف الخاص (مرآة P11: `CLOUD_DEPS_INVALID@deps` — bubbleCleanup store-path:555).
3. **قانون فضاء الصورة قبل الإرسال (موروث)**: `assertImageSpace(spec, anchor{lineage:'original', contentHash:page.hash, width, height})` ⇒ `MASK_SPEC_INVALID:<code>@<field>` (نمط :1101-1113). **الشرط المفصلي للتبليل**: `spec.sourceWidth/Height MUST تساوي anchor.width/height` (providerSpace.ts:487-492) — أي أن طلب كل بلاطة يحمل spec بعرض/ارتفاع **البلاطة**، فمرساة البلاطة يجب أن تكون `{width:tileW, height:tileH, contentHash:page.hash}` وإلا رفض `IMAGE_DIMS_INVALID`. هذا قرار تحكيمي لـ P12 (انظر §3/ر11): توصيتي (HYPOTHESIS) اعتماد مرساة البلاطة بأبعادها وبصمة الصفحة كـcontentHash — الصدق محفوظ (البصمة تربط البلاطة بنسخة الصورة) والقانون يمر حرفياً.
4. **حراسة الميزانية (موروثة حرفياً)**: `estimatedCostUsd ?? 0`، `spentUsd` تراكمي عبر البلاطات، `perPageUsd ?? null` (فشل مغلق S5-003)، `billableNoRetryOnTimeout: true`، `ledgerId: cj:<jobId>` (أو لكل بلاطة `cj:<jobId>:t<idx>` — قرار P12)، **`singleFlightKey` فريد لكل بلاطة** (`<jobId>:<pageId>:<tileIdx>` — المفتاح المتكرر يسقط البلاطات المتزامنة في وعد واحد عبر خريطة `inFlight` :91). التكلفة: `perTileUsd` من `DEFAULT_INPAINT_BUDGET` (0.04) × عدد البلاطات المرسلة فعلًا (بعد تجميد `decideInpaint` الجزئي) — والتجميد الجزئي يجب أن يظهر في providerMeta بأمانة (كم بلاطة أُرسلت/كم جُمّد).
5. **د5 — قرار قابلية تأكيد «خفاء الدرز» عبر mock (القرار المطلوب صراحة)**:
   - **(أ) عبر الوهمي — نعم، حتمياً وبسطحية معلنة**: الوهمي صدى بتّي (inpaintingAdapters.ts:804-832)؛ بلاطتا التراكب تحملان في نطاق [1640,1800) **نفس بكسلات الأصل من المصدرين** (كلتاهما صدى لنفس قصاصة الأصل) ⇒ أي مُلglm حتمي (استبدال/over/وزن خطي) ينتج في نطاق التراكب قيم الأصل حرفياً ⇒ **التوكيد الآلي «منطقة التراكب من كلا البلاطين متطابقة» صحيح بالتعريف تحت الوهمي، وفرق الدرز = 0 بتّياً**. لكن هذا يثبت **رياضيات الملحم وحياة الدفتر** فقط — الوهمي لا يطبق القناع ولا يرسم؛ فبقايا-الحبر مستحيلة عبر الوهمي (المرشح ≡ الأصل) — لا يُدّعى منها جودة تنظيف أبداً (انضباط صف 33 + D08 :970).
   - **(ب) لجعل التوكيد «يَعَضّ» (mutation-verified)**: يجب تمرير محتوى بلاطات **مختلف حتمياً** — الآلية المُصرَّح بها قائمة بالفعل: `vi.stubGlobal('fetch', fetch مركّب)` بعائلة حقيقية (نمط orchestrator:106-141) — الـfetch المركّب يميّز البلاطات من حمولة الطلب (صورة البلاطة داخل multipart/JSON) ويعيد محتوى دالةً حتمية في البلاطة (مثلاً درجة رمادية بدالة مؤشر البلاطة)؛ عندها نطاق التراكب من البلاطين **غير متطابق** ويُختبر الملحم بوزنه المحدد حرفياً (خطوط الوزن عبر النطاق، حواف النطاق، استمرارية الحدود بلا قفزة 1px، وخارج ∪(بلاطات) بتّياً كما دخل — حارس خارج-المنطقة D08:977). بديل/مكمل: توأم نقي للمللم (نمط `tests/helpers/bubbleZones.ts` — أثبتت P11 أنه مرآة بت-بببیت) يختبر مباشرة بمدخلات مصطنعة.
   - **(ج) أيّ拼 over? alpha? — الجواب الصادق**: **لا يوجد «تركيب بلاطات» اليوم في الشجرة إطلاقاً** (§1.10). الخام المتجمد المتاح: `compositeRgba` = Porter-Duff **over** بتقريب Math.round مجمّد، أو lerp-الألفا (`maskedBlend`/`blendOverlayThroughAlpha`). **توصيتي (HYPOTHESIS لتحكيم P12)**: مزج **مستقل عن الترتيب** (order-independent) في نطاق التراكب فقط — منحدر وزن خطي w(s)∈[0,1] عبر 160px: `out = round(w·tileA + (1-w)·tileB)` بصيغة lerp255 نفسها — لأن «آخر-واصل يدهس» last-wins **غير حتمي تحت KOMA_MAX_CONCURRENT=2** (ترتيب الوصول يغير الخرج) وهذا قاتل لذهبية بت-ببايت؛ وover-البتّي يحتاج ألفا مصطنعة لكل بلاطة. الملزم: حتمية بتّية + استقلال عن الترتيب + النطاق محدد بـ160 + خارج النطاق محتوى البلاطة الحصرية كما هو.
6. **التبليل (موروث + قرار)**: التقطيع بمستوى المحرك عبر `planInpaintTiles(mask, box, 1800, 160)` (**المرجع الحالي :433 لا :390**) — كل بلاطة ≤1800 ⇒ خطة المهايئ مباشرة (mustTile=false لأن 1800 ليس >1800 — providerSpace:407)، OpenAI يكبس ÷16 داخل الخطة ويعيد القياس؛ flux يصغّر إلى 1440 داخل الخطة؛ LaMa/Clipdrop exact-input. **يُمنع** إرسال بلاطة >1800 (رفض FR-T5-012 :563-571) أو حمولة >32MB (:604-613) أو قناع OpenAI >4MB (:595-602). ترتيب الإرسال: الأغنى أولاً (قرار `decideInpaint` :36-58) — لكن **التركيب مستقل عن هذا الترتيب** (بند 5ج).
7. **مصائد الخرج (موروثة حرفياً — لا تُترجم)**: `PROVIDER_DIMS_MISMATCH:<w>x<h>vs<W>x<H>` (نمط :1140-1146) و`UNSUPPORTED_OUTPUT_MIME:<mime>` (:1148-1150) عند حدود المهمة؛ `RESIZED_BACK_DIMS_MISMATCH` داخل المهايئ (:721-728). المهايئ يضمن png/أبعاد target — حدود المهمة تحرس ضد أي مهايئ مستقبلي.
8. **القناع (موروث)**: المحرك يرسل قناع **Zenith alpha255-repaint** (`maskToPng` :295) ثنائياً عند حدود المحرك (≥128 — قانون P07، نمط binarizeInPlace :977)؛ **التحويل للدلالة مسؤولية المهايئ/المحوّل حصراً** (FR-T5-004) — المحرك لا يعكس ألفا أبداً. للبلاطة: قناع مقصوص من قناع الصفحة بنفس نسب القص + `bbox/polygon` بفضاء البلاطة.
9. **البرومبت (قرار P12/HYPOTHESIS)**: ثابت إنجليزي `DEFAULT_CLOUD_BACKGROUND_RESTORATION_PROMPT` بنمط P10/P11 (إعادة بناء طبيعية مطابقة للنقش/التدرج/الخط + Do not alter anything outside)؛ يُحترم `maxPromptChars` لكل عائلة (LaMa صفر — برومبت فارغ) و`promptRequired` (:615-621).
10. **صدق الوهمي (موروث)**: تحذير «نتيجة وهمية…» حرفياً لا يُنزع (:831)؛ `providerMeta.mock:true` + `warnings` حرفياً + `costUsd:null` (لا رقم مختلق :504)؛ لا مصنوع يُستشهد كنجاح مزود (صف 33 — acceptance-matrix.md:42)؛ مرشحو السحابة لا يُثبَّتون ببصمة (D08 :970) — بصمة P12 الذهبية للمسار الحتمي فقط، وسحابيوها «موسومون مركّبين».
11. **دورة الحياة (موروثة)**: حياة كاملة PENDING→READY→RUNNING→CANDIDATE/FAILED عبر سطح P05 **بصفر تعديلات مخزن** (سابقة P11)؛ لقطة replay (FR-T5-013) تسجل خطة البلاطات (حتمية — `planInpaintTiles` دالة نقية)؛ `AI_CANCELLED` ⇒ CANCELLED + ناتج FAILED بأثر «AI_CANCELLED: …» (نمط :1190-1196)؛ سلوك الإلغاء منتصف-الحلقة (بلاطات متبقية لا تُرسل؛ لا مصنوع جزئي — قرار P12: التخلص من التركيب الجزئي ورسوم الحالة نظيفة).
12. **حالة المزودين (موروثة)**: يورث P12 حرفياً «كل السبعة Tier-2 not-available بلا مفاتيح» — لا ترقية حكم بلا مسبار (providerCapabilities:694)؛ أي نجاح مزود في تقرير P12 يجب أن يكون «موسوماً مركّباً» أو صمتاً.

## §3 — المخاطر والأسئلة

**ر1 — ثلاث مفردات تقطيع متزامنة (أعلى خطر توثيقي)**: maskOps `1800/160` (step 1640) مقابل providerSpace `KOMA_SEGMENT=1400 + KOMA_OVERLAP_PX=160` (step ضمني 1240) مقابل inpaintPolicy الذي يردد maskOps. كلها «overlap-160» فتستوفي حرف D08، لكن **step مختلف ⇒ عدد بلاطات مختلف**. P12 يجب أن يُعلن أيّها معياري (الدليل D08 يشير إلى `planInpaintTiles` — أي 1800/160) وأن يوثق أن KOMA_SEGMENT مسؤولية FR-T5-012 الدفعية اللاحقة، لا P12.
**ر2 — انزياج الإحالات**: D08/P04 يستشهدان `maskOps.ts:390` — الحالي **:433**. أي وثيقة P12 تحيل إلى :390 تكذب؛ التحديث الإلزامي مع أول استخدام إنتاجي.
**ر3 — الاعتماد على الترتيب**: `planInpaintTiles` يرتب أغنى-أولاً (:458) لغرض الميزانية؛ لو ركّب P12 بـlast-wins لصار الخرج دالة ترتيب الوصول (غير حتمي تحت تزامن ≤2). الملزم: تركيب مستقل عن الترتيب (§2/5ج) أو فرز مكاني ثابت قبل التركيب — قرار يجب تثبيته بذهبية mutation-verified.
**ر4 — تصادم singleFlight**: مفاتيح بلاطات متطابقة ⇒ نداء واحد مشترك (خريطة module-global :91) — بلاطات P12 تحتاج مفاتيح فريدة؛ كذلك ledgerId لكل بلاطة وإلا صعّب الدفتر صفوفها (الصف يحمل `singleFlightKey` — تنسيق `cj:<jobId>:t<idx>` مقترح HYPOTHESIS).
**ر5 — الوهمي لا يغطي البوابات**: `isMock` يعفي (د)/(هـ) (:259/:266) — بطارية P12 الذهبية عبر الوهمي **لن تلمس** بوابة الموافقة/السقف؛ تغطيتها عبر النمط المركّب (orchestrator:191-272) + اختبار بلا-مزود (9أ) — P12 يرث الثلاثية كلها.
**ر6 — ازدواج الميزانيات**: طبقة المهمة (`CleaningBudgetGuard` بعطلة `?? null` الفاشلة المغلقة) مقابل `DEFAULT_INPAINT_BUDGET` (0.5/0.04 — مسار L2 runtime.ts:435). P12 عليه التصريح أيهما مصدر الحقيقة لترميم الخلفية؛ توصيتي (HYPOTHESIS): عطلة المهمة تبقى فاشلة-مغلقة (S5-003) وdecideInpaint يقرر **أي البلاطات تُرسل** فقط.
**ر7 — حدود قدرة القناع للأبعاد الكبيرة**: OpenAI قناع <4MB (:650/:595-602) وحمولة 32MB (:604-613) — بلاطة 1800×1800 بقناع ثنائي PNG صغير (عشرات KB) بعيد عن السقف؛ لكن قناع feather غني التدرج قد يقترب — P12 يثنّين عند حدود المحرك (قانون P07) فيبقى القناع مضغوطاً.
**ر8 — ملكية «خفاء الدرز» تتقاطع مع صف 15**: صف 15 (compositing sound) `NOT STARTED` (acceptance:24) يملك حارس خارج-المنطقة؛ D08 يعلق تأكيد الدرز على صف 12. على P12 أن يصرّح أن تأكيداته داخل نطاق عطلة صف 12، وأن عموميات التركيب (الأبعاد/الألفا/القص) تبقى ملك صف 15 لاحقاً — درء ازدواج ملكية.
**ر9 — كون الأصغر لا يُرسل**: `minMaskPixelsPerTile:64` (:24) و`px>0` (:455) — بلاطة شبه فارغة تُسقط؛ لو جُمّد جزئياً بالسقف (0.5/0.04 ⇒ ≤12 بلاطة مدفوعة/صفحة) يجب أن يظهر ذلك بأمانة في providerMeta وreason (نمط decideInpaint:57) — لا صمت.
**ر10 — إلغاء منتصف الحلقة**: إشارة opts.signal تُرحّل (:316-321) وترمي `AI_CANCELLED` من النداء الجاري؛ البلاطات التالية يجب ألا تُرسل — والمرشح الجزئي يجب ألا يُخزن (لا مصنوع من نصف خطة)؛ هذا سلوك جديد على P12 تحديده (وثيقة «no artifact on partial tile set»).
**ر11 — مرساة البلاطة (أعمق ثقب تعاقدي)**: `assertImageSpace` يقارن `spec.sourceWidth` بـ`anchor.width` — لطلب بلاطة، المرساة يجب أن تحمل أبعاد البلاطة وبصمة الصفحة (§2/3). إن استعار P12 مرساة الصفحة بأبعادها الكاملة ⇒ كل بلاطة تُرفض `IMAGE_DIMS_INVALID`. يحتاج تحكيماً صريحاً في P12 (أو تعديلاً مجمداً موثقاً لـassertImageSpace — الأسوأ).
**ر12 — `MASK_SPEC_SEMANTICS_MISMATCH` و`from`**: المحوّل يرفض أي spec ليست `from:'alpha255-repaint'` (:64-69) — P12 يرسل دلالة Zenith دائماً؛ لا مجال لإرسال دلالة مزود من المحرك.

**أسئلة للمالك/تحكيم P12**:
- س1: أي مفردة تقطيع معيارية (ر1)؟ التزم `planInpaintTiles(…,1800,160)`؟
- س2: مرساة البلاطة (ر11) — تُعتمد `{width:tileW,height:tileH,contentHash:page.hash}`؟
- س3: عملية الملحم (§2/5ج) — أوافق على التوصية: وزن خطي مستقل عن الترتيب داخل نطاق 160؟ أم Porter-Duff over بألفا منحدر؟ (كلاهما حتمي؛ الأول أبسط تثبيتاً بذهبية).
- س4: بنية المهمة — مهمة واحدة لكل طلب ترميم بداخلها نداءات بلاطات (ledger متعدد الصفوف) أم مهمة لكل بلاطة؟ سابقة P10/P11 تميل للأولى (مهمة لكل منطقة/فقاعة).
- س5: هل تُقبل البصمة الذهبية للسحابي-المركّب (fetch مركّب) كدليل «رياضيات ملحم» موسوم، أم تقتصر بصمة P12 على المسار الحتمي التقليدي والسحابي مراجعة-فقط؟ (D08 :970 يرجّح الثاني للجودة؛ الأول لازم لتأكيد الدرز الذي يطلبه D08 :976 حرفياً — التوفيق: بصمة المللم النقي + تكامل مركّب موسوم).
- س6: هل يرث P12 حرفياً نصّ `DEFAULT_CLOUD_*_PROMPT` بصياغة FR-T5-003 (حماية خط-فني/سكريتن pitch) أم يبقى النمط العام (§1.2)؟

**حدود هذا التقرير**: لم أقرأ سوى الملفات المذكورة بإحالاتها؛ كل ما هو آتٍ (صياغة برومبت P12، المللم، مرساة البلاطة) موسوم HYPOTHESIS ولا وجود له في الشجرة عند `ac02752`. المسابر (jiti/node -e) لم تكتب شيئاً (moduleCache:false بلا ملفات).

---

# L04 — جنائي المنهجية ومصمم مجموعة P12 (FR-T5-003 · صف 12: استعادة الخلفية) (wave 1 · read-only)

اللحظة الزمنية: `fresh-clone-s5p12` @ `ac02752` (فرع `stage-5/ai-cleaning-redrawing`، نظيف). كل القراءات أدناه من هذا الرأس حصراً. مسابر node‑e أُجريت **بلا أي كتابة/تثبيت** (رفضتُ `npx tsx` لأنه يثبّت في الكاش — عوضتُه بنقل حرفي لرياضيات الحرس المجمدة داخل node‑e، بنمط "المعاد تنفيذها" الذي تتبناه المولّدات نفسها).

## §1 التوثيقات — file:line (كل بند معلَّم FINDING أو HYPOTHESIS)

### 1.1 مولّدا العطلة P10/P11 — النمط المرآتي

**FINDING — القوانين الخمسة الملزمة في P10** (`scripts/gen-text-removal-corpus.mjs`):
1. قانون الخلو من الخطوط: النص = مستطيلات ملوّنة حصراً، صفر `<text>`/font (`:7-11`).
2. الحتمية: إحداثيات مثبتة، لا RNG ولا ساعة — «لم نحتج حتى mulberry32» (`:10-11`)، وكل صفحة تُرسم مرتين بتطابق بتّي (`:590-597`).
3. قانون الزوج النظيف: النظيفة = نفس SVG بإسقاط الحبر حصراً؛ فحص `diffCounts` يفرض `outside===0 ∧ inside>0` (`:558-570`، الاستدعاء `:604-609`).
4. قانون الحشوة: bbox = غلاف الحبر + ≥8px من كل جهة وتبقى الحلقة (2px) على خلفية حقيقية (`:15-17`، `REGION_PAD_MIN=8` عند `:45`، الفحص `:500-511`).
5. القديم لا يُمسّ: البنايات معاد تنفيذها حرفياً بلا استيراد (`:18-20`).

**FINDING — اصطياد تسريب الميتر في الطلاء الأول (قصة P10 الموروثة إلى P11):** حدّ SVG يركب المسار (نصفه داخل/خارج)، وعند الرؤوس الحادة يمتد الميتر إلى `(w/2)/cos(ψ/2)` — **فحص الزوج النظيف اصطاد 6–17px متسربة خارج الغلاف الساذج ±w/2 في التشغيلة الأولى للمولّد** (`docs/stage-05/agents/phase-10-reports.md:1391`)، والحل `strokedPathCover` بسقف `min(half/cos(ψ/2), 2·strokeW)` (miterlimit‑4) (`gen-text-removal-corpus.mjs:138-188`، السطر المفتاح `:174`). P11 وثّق الدرس (`phase-11-reports.md:306, 382`) وحلّه هندسياً بدلاً من حسابياً: **كل مضلعات الفقاعات/الذيول تُرسم بـ `stroke-linejoin="round"`** (امتداد ≤ sw/2) لأن ميتر الوصلات المنعكسة كان سيدفع الحبر إلى عمق 2·sw داخل الجوف (`gen-bubble-cleanup-corpus.mjs:38-42`).

**FINDING — إضافات P11 فوق المرآة** (`scripts/gen-bubble-cleanup-corpus.mjs`):
- ثوابت قياس مجمدة: `AA_TOL=1`، `SAG_MAX=0.25`، `MIN_SAMPLES=72`، `ARC_STEP_MAX_DEG=6`، `BORDER_GUARD_PX=4`، `CLEARANCE_MIN=8`، `GRADIENT_CLEARANCE_MIN=20`، `TENSION_BAND=[2.5,4]` (`:61-71`).
- أشرطة تأكيد: FLAT `{residualTol:8, residualMaxCount:0, …, interiorMinLuma:240}` / GRADIENT `{gradientResidualMaxFrac:0.005,…}` / CLOUD — مع `outsideDiffExact:true` **حتى للرفض** (ترقية على P10) (`:73-79`).
- مناطق القياس بم convention مركز البكسل، الأولوية T>R>I، الحلقة `≤ bw/2+AA_TOL` (`:365-407`).
- **حالة التوتر BC-02:b2**: السطر الأعرض يجلس على صف قمة الغرب (المماس عمودي) بحيث يقيس الخلوص ≈**3.6px** داخل الشريط [2.5,4] بهامش ~0.4 من الطرفين (`:514-534`، الحساب `:522-525`) — برهان أن `borderGuardPx=4` يترك حبراً على بعد 3.6px من الحافة الداخلية قابلاً للتنظيف الكامل.
- فحص أمان الذهبي `engineZoneSafe`: نموذج `stampPolygon + morphBox(erode 4)` — كل بكسل نص يجب أن يكون مع صندوق 9×9 من مراكز البكسلات حوله داخل المضلع وإلا بقايا ذهبية محتومة (`:32-36`, `:435-461`).
- تعداد المسارات المجمد يُفحص برمجياً: 9 flat + 1 gradient + 1 needs-cloud (`:852-857`).
- الرسم المزدوج + رفض وخروج 1 بصفر كتابات (`:872-879`, `:957-961`) + تحقق ما بعد الكتابة (بصمات القرص = البيان، `:980-992`).
- المخطط (manifest): `{version, generatedAt:STAMP, sharpVersion, vipsVersion, caseCount, bubbleCount, cases:[{caseId, category, page, width, height, pageSha256, cleanSha256, background, bubbles:[{bubbleId, regionType, shape, shapeParams, bubblePolygon, polygonDerivedFrom, borderWidth, tailPolygon, interiorKind, interiorParams, textRects, inkClearancePx, bbox, expectRoute, asserts}]}]}` (`:908-935`؛ عيّنة حية `tests/fixtures/corpus/bubble-cleanup/manifest.json`).
- الزوج A/B المفصلي: BC-09 (جوف متدرّج → gradient‑fill) مقابل BC-10 (نفس الهندسة بتّياً، جوف نقش نقطي pitch 12/dotR 2.5 → needs-cloud أمين) (`:626-652`).

### 1.2 المولّدان الذهبيان — تمريرتان بتّيتان + sha256 خام RGBA + تثبيت الرفض

**FINDING — الآلية المشتركة** (`scripts/gen-text-removal-golden.mjs`):
- بصمات sha256 فوق **بايتات RGBA الخام للمخرج قبل أي ترميز PNG** — قانون P08: حاوية PNG لا تُثبَّت أبداً (`:2-4`).
- تقييم TS مضمّن يستورد المحرك الحي عبر `file://` ويُشغَّل بـ `execFileSync('npx', ['tsx', '-e', SRC])` (`:6-13`, `:203-210`).
- **⚠ درس البنية المحروق مرة**: علم `--tsconfig` يشنّق في tsx‑eval بينما `TSX_TSCONFIG_PATH` يعمل — يُستخدم حصراً (`:15-18`, `:208`).
- قانون التمريرتين: التقييم كله مرتين بتطابق stdout بتّياً — أي انزياح يُرمى بلا ذهبي (`:334-340`).
- سلسلة العطلة قبل أي قياس: بصمات القرص = بصمات البيان (`:214-224`) + حرّاس الترتيب `EXPECTED_CASE_ORDER` (`:66-70`, `:226-247`).
- بوابة النزاهة: بصمات سداسية؛ حتمية تشغيلتين داخل التمريرة؛ **انحراف المسار يُرفض** (`:274-277`)؛ `outsideDiffCount>0` يُرفض (`:278-280`)؛ flat: residual ≤ residualMaxCount (`:281-283`)؛ gradient: كسر ≤ 0.005 (`:284-293`)؛ needs-cloud: `affectedPx=0` (`:294-299`).
- **تثبيت TR-07**: `outRgbaSha256` = بصمة المدخل حرفياً (الرفض لا يغيّر الصورة) + قياسات صادقة (بقايا كبيرة داخل القناع — شهادة الرفض لا زينة) (`:28-30`, `:63-65`).
- المسار السحابي لا يُثبَّت بصماتٍ أبداً (`:37-38`).

**FINDING — ترقية P11 (تثبيت ثنائي الاتجاه)**: `gen-bubble-cleanup-golden.mjs` يثبّت الرفض **من الطرفين**: `affectedPx=0` **و** `outRgbaSha256 == inRgbaSha256` (بصمة المدخل عند تلك النقطة في السلسلة تُقاس وتُخزَّن — `inRgbaSha256` عند `:279`, `:296-297`) (`:43-45`, البوابة `:461-468`). ويضيف: توأم رياضيات المناطق داخل التقييم (ذاتي الاحتواء، `:91-185`)، سلسلة الفقاعات على الصورة المتطورّة مع خاتمة `in(b2)≡out(b1)` لـ BC‑02 (`:261-311`)، وخريطة `interiorLuma` الجانبية تُقيَّم في البوابة حصراً ولا تدخل مخطط الـ fixture المجمد (`:46-48`, `:308`).

### 1.3 مولّدا الأدلة — الثلاثيات + evidence.json + بوابات النزاهة

**FINDING** (`scripts/text-removal-evidence.mjs`):
- لكل حالة: [الوسخ | المرجع النظيف | مخرج المحرك] بفواصل 8px، تصغير ×0.5 (nearest) فوق 2000px عرضاً كلياً (`:289-315`) — **فخ sharp الموثّق**: composite بالحجم الكامل أولاً ثم resize في أنبوب ثانٍ (`:289-292`).
- evidence.json: `{version:1, engineVersion, corpusManifestVersion, cases:[{caseId, regionId, route, affectedPx, residualCount, outsideDiffCount, maxChannelErr, deterministicTwoRun}]}` (`:27-30`).
- **عدم تماثل البوابة**: إقليم يتوقع تعبئة لكن المحرك رفضه ⇒ **رفض للدليل كله** (يمنع محركاً «يرفض كل شيء» من إنتاج دليل أخضر فارغ)؛ العكس (متوقع needs-cloud فعاد تعبئة) لا يرفض — يُسجَّل بصدق + تحذيرات صاخبة (`:37-43`, `:250-254`).

**FINDING — ترقية P11**: `scripts/bubble-cleanup-evidence.mjs` يرقّي «الرفض غيّر الصورة» من تحذير (P10) إلى **رفض للدليل كله** (`alteredRefusals`، `:46-47`, `:297-305`)، ويضيف حرّاس ترتيب/عدد مرآة المولّد الذهبي (`:53-54`, `:76-82`).

### 1.4 أسلوب مستندات الأدلة

**FINDING**: `docs/stage-05/cleaning/text-removal.md` (95 سطراً) و`bubble-cleanup.md` يتبعان قالباً واحداً: ترويسة اللوحة + تفويض الصف مقتبساً من مصفوفة القبول وFR مقتبساً من التجميد (§0) · جدول "What landed" بطبقاته وأحجامه (§1) · جدول العطلة بعمود expectRoute + تعداد المسارات (§2) · جدول المسارات وقوانين المحرك (§3) · الصدق الحتمي والذهبي (§4) · الأدلة البصرية (§5) · التحكيمات المركزية (§6) · القيود الموثقة (§7، مثال `bubble-cleanup.md:70`: «flat + linear‑gradient فقط؛ نقش ناعم ≤8px ⇒ رفض؛ **خشن >8px يُدهس كحبر — 11‑19 مثبَّت، غير مقرّ**»). مسار صف 12 المعيّن في المصفوفة: `restoration/background-restoration-and-inpainting.md` (`docs/stage-05/acceptance-matrix.md:22`).

### 1.5 ركائز المحرك الحية — أساس كل تنبؤ مسار في §2

**FINDING — عائلتا الحرس المجمدتان**:
- **P10 (حلقة)**: `TEXT_REMOVAL_BOUNDS = {ringPx:2, outlierTau:48, ringMaxRejectFrac:0.4, ringMinSamples:16, flatSpanTau:4, gradientResTau:4, inkTau:32, inkDilatePx:1, interiorStdTau:10, interiorResidualTau:8, patternGuardRejectFrac:0.05, …}` (`src/shared/cleaning/textRemoval.ts:60-64`). المقدّر: حلقة داخلية 2px حول المنطقة (`textRemoval.ts:195-213`)؛ **حارس النقش 10‑24: rejectedFrac الحلقة ≥ 0.05 ⇒ needs-cloud** (`:435-447`)؛ حارس بنية الجوف (`:450-461`). تعليق المحرك يوثّق قياس TR‑07 الحي: **rf=0.139** (`:436`).
- **P11 (جوف + نسيج)**: `BUBBLE_CLEANUP_BOUNDS = {borderGuardPx:4, inkTau:32, inkDilatePx:1, smallBlobMaxDim:8, textureBlobMinCount:12, flatSpanTau:4, gradientResTau:4, outlierTau:48, maxRejectFrac:0.4, minSamples:16, interiorStdTau:10, interiorResidualTau:8, …}` (`src/shared/cleaning/bubbleCleanup.ts:71-87`). ترتيب القلب الملزم (`src/main/services/cleaning/bubbleCleanup.ts:426-453`): مرحلة‑صفر على كل بكسلات الجوف → حبر (تشيبيشيف>32) → تمدد1∩جوف → **حارس النسيج: ≥12 كتلة صغيرة (bbox ≤8) ⇒ needs-cloud 'interior-texture'** (`:493-495`) → إعادة ملاءمة S → حراسة بنية → تعبئة عبر runTraditionalOp حصراً (لا feather/edge‑blend). الرفض يعيد نسخة جديدة كاملة بلا تعديل (`:471-481`).
- **قيد 11‑19 الموروث**: «النقش الخشن (كتل >8px) بتغطية معتدلة (~13%) يعبر الحارسين ويُدهس كحبر — مقيس، مثبَّت بالبايت، **غير مقرّ**؛ عتبة التغطية لا تفصل نص BC‑08 الكثيف 11.3% من نقش خشن 13.6%» (`docs/stage-05/cleaning/bubble-cleanup.md:66`؛ التثبيت المركزي `tests/unit/cleaning-bubble-cleanup-adversarial.test.ts:965-1012`: كتل 12×12 على شبكة 34px، route=flat-fill، dots 58→255، والثبات خارج الجوف قائم).

### 1.6 ركائز التقطيع/السحابة — لأجل حالة المنطقة‑الكبيرة

**FINDING**:
- `planInpaintTiles(mask, box, maxSide=1800, overlap=160)` — أقسام ≤1800 بتداخل 160، مرتبة بالأغنى أولاً (`src/main/services/editor/maskOps.ts:433-460`؛ **تنبيه انزياح**: D08 استشهد `maskOps.ts:390` عند الرأس `6fa3652` — الرقم الحالي 433).
- `DEFAULT_INPAINT_BUDGET = {perPageUsd:0.5, perTileUsd:0.04, maxTileSide:1800, tileOverlapPx:160, minMaskPixelsPerTile:64}` (`src/main/services/ai/inpaintPolicy.ts:19-25`) + `decideInpaint` (`:35-61`).
- عقد تقطيع سابق حي في العطلة القديمة: `tests/fixtures/corpus/golden.json` (webtoon‑tall) يحمل `tiling:{maxSide:1800, overlap:160, expectMinTiles:2}` (`:183-186`)، والاختبار السلوكي يستدعي `planInpaintTiles` فعلياً ويطالب بـ ≥2 أقسام ≤maxSide مع maskPixels>0 (`tests/integration/l2-golden-corpus.test.ts` — نمط P05‑D08 §2).
- **`runCleaningInpaint` لا يقطّع داخلياً**: خروج واحد، محاولة واحدة، دفتر قبل الإرسال (`src/main/services/ai/cleaningInpaint.ts:167-185`, `:323-334`)؛ التقطيع مسؤولية الطبقة الأعلى (سياسة/محرك) — D08‑Phase04 نفسها تقول: «المسار التقليدي يحوَّل هناك عبر analyzeFlatFill + decideInpaint + planInpaintTiles — الثلاثة موجودة، مهجورة» (`docs/stage-05/agents/phase-04-reports.md:879`).
- **الوهمي = تمرير هوية مع تحذير إلزامي**: `mock.inpaint` يعيد الصورة كما دخلت مع `warnings:['نتيجة وهمية — لم يتم تنظيف فعلي']` (`src/main/services/ai/providers/mock.ts:62`)، والوهمي معفى من بوابات الموافقة/الميزانية (`cleaningInpaint.ts:223-231`, `:258-262`) والتحذير لا يُنزع أبداً (`:398-405`).

### 1.7 مسابر القياس (أُجريت الآن — بلا كتابة) — FINDINGS حاسمة للتصميم

نقلتُ رياضيات العائلتين حرفياً (leastSquaresPlane الممركز + رفض شواذ على مرحلتين + التصنيف + حبر/تمدد + CCL‑4 + حراسة البنية) إلى `node -e` مع sharp للرسم، على قماش 640×480 وحبر `textLines(240,206,160,3,24)` (البدائية المجربة ضد الرفع الرافع) ومنطقة = غلاف الحبر + 12px:

**المسبار A — عائلة P11 (مرحلة‑صفر على منطقة ضيقة):** انهيار رافعة (leverage): حبر بتركيز ~35% من منطقة ضيقة يميّع ملاءمة المربعات الصغرى (مستوى مائل جامح) ⇒ rf≈0.97 ⇒ **رفض حتى على خلفية مسطحة**. مع هندسة BC‑01 الحقيقية (فقاعة كبيرة، حبر 9.7%) rf=0.097 فقط — أي أن **معمارية "مرحلة‑صفر على الجوف" غير قابلة للنقل حرفياً إلى مناطق خلفية ضيقة؛ محرك P12 يحتاج مقدّر الحلقة (خارج الحبر) أو منطقة واسعة**. (قيست كلا الحالتين.)

**المسبار B — عائلة P10 (حلقة داخلية 2px) — جدول المسارات المقيس:**

| خلفية | المسار المقيس | تشخيص |
|---|---|---|
| flat #c8c8c8 | **flat-fill** | rf=0.000 |
| تدرّج قطري / عمودي | **gradient-fill** | span=20.0 / 17.1 > 4 |
| خطوط 8px (50%) | needs-cloud | rf=0.579 (حلقة غير موثوقة) |
| مربعات 6×6 @ pitch 24 | needs-cloud | حارس النقش: rf=**0.224** |
| تشابك 12px/sw3 (~44%) | needs-cloud | rf=0.363 + span 198 |
| تشابك 16px/sw2 (~23%) | needs-cloud | rf=0.119 |
| هالفتون 12/2.5 (تغطية 13.6%) | **flat-fill (!!)** | rf=**0.043 < 0.05** — الحلقة أخطأت النقط بمحاذاة |
| هالفتون 18/4 | needs-cloud | rf=0.309 |
| هالفتون 30/6 (تغطية 12.6%) | needs-cloud | rf=**0.335** (محاذاة اصطادت النقط) |
| هالفتون 45/5 (3.9%) | flat-fill | rf=0.021، كتل 11×11 (>8) |
| هالفتون 60/6 (3.1%) | flat-fill | rf=0.019، كتل 12×12 |
| هالفتون 28/4 (6.4%) | **flat-fill** | rf=**0.000** (!)، كتل **8×8** بالضبط |
| خط‑فني bezier ×3 | needs-cloud | rf=0.252 |
| خطوط سرعة شعاعية ×26 | needs-cloud | rf=0.116 غير موثوقة |
| طيّات bezier ×4 | needs-cloud | rf=**0.065** — هامشي! |
| شعر bezier رقيق ×6 | needs-cloud | rf=**0.062** — هامشي! |

**FINDING — خطر التحيّز بالمحاذاة (aliasing) في حارس 5%:** نفس شبكة النقط (12/2.5) أعطت rf=**0.139** في TR‑07 الحقيقي (تعليق المحرك `textRemoval.ts:436`) وrf=**0.043** في محاذاتي — **نفس النقش يعبر حارس الـ5% أو يُرفض حسب موضع المنطقة من الشبكة**. وفريق P10 يعرف هذا: fuzz A2 يقفل طور أصل المنطقة على الشبكة عمداً معلّقاً: «zone origin phase-locked to the grid … so the ring crosses dots on every iteration — **no lucky-miss escape**» (`tests/unit/cleaning-text-removal-adversarial.test.ts:584-586`). ⇒ **قانون جديد لازم لمولّد P12: قفل الطور + فحص هامش الحلقة وقت التوليد** (تفصيله §2.4).

**FINDING — الانهيار الرافعي لهندسة الحبر:** حبر غير متمركز (مستطيلان بعرضين مختلفين) في منطقة ضيقة أميّع المستوى كلياً (rf=1.000 حتى على المسطح)؛ هندسة textLines المتمركزة (المتناوبة 0.82/0.6) هي الآمنة — **بدائية الحبر في كل حالات P12 يجب أن تكون textLines المتمركزة حصراً**.

---

## §2 تصميم مجموعة P12 — 21 حالة + هندسة المولّدات الثلاثة

### 2.1 الجدول الكامل (BG‑01..BG‑21 · فئات 10–16 ثم 20–22 حرفياً حسب D08 §5(a))

التقسيم المجمد: 10‑16 = 2+2+2+2+2+**3**+2 = 15 حالة؛ 20‑22 = 2+2+2 = 6. المجموع 21 حالة / **22 منطقة** (BG‑02 منطقتان — برهان استقلادية المناطق مجاناً). الحبر في كل الحالات = كتل `textLines` متمركزة (قانون الرفع §1.7) وبعضها + ملصق مستطيل إضافي؛ المنطقة = غلاف الحبر + حشوة ≥12px، `polygon:null` (قرار P10 الموثّق — الحلقة تنقع في الخلفية الحقيقية).

| حالة | فئة | قماش | بدائي الخلفية (SVG، محدد التوليد) | منطقة/حبر | الحكم المتوقع |
|---|---|---|---|---|---|
| BG‑01 | 10 مسطح | 900×1200 | flat `#c8c8c8` | كتلة 3 أسطر + مستطيل ملصق صغير منفصل داخل نفس الغلاف؛ منطقة واحدة | **flat-fill** |
| BG‑02 | 10 مسطح | 800×2400 webtoon `#dcd2c2` | flat | **منطقتان** منفصلتان (استقلادية المناطق — مرآة TR‑13) | **flat-fill ×2** |
| BG‑03 | 11 متدرج | 900×1200 | linear‑gradient قطري `#8fa5c0→#f0d8a8` (مرآة complex‑bg حرفياً) | كتلة 3 أسطر | **gradient-fill** |
| BG‑04 | 11 متدرج | 900×1200 | linear‑gradient عمودي `#f0d8a8→#8fa5c0` + خط مزراب لوحة **خارج المنطقة** (هيكل يبقى في الوسخ والنظيف — مرآة TR‑12) | كتلة 3 أسطر | **gradient-fill** |
| BG‑05 | 12 نقش | 900×1200 | خطوط عمودية `<pattern>` دور 8px (4 داكن/4 فاتح، 50%) — **المنطقة مقفلة الطور على عمود خط** | كتلة 3 أسطر | **needs-cloud** (حلقة غير موثوقة — rf 0.579 مقيساً) |
| BG‑06 | 12 نقش | 900×1200 | نقش محفّز: مربعات 6×6 `#3a3a3a` على شبكة 24px (تغطية 6.25%) — مقفول الطور | كتلة 3 أسطر | **needs-cloud** (حارس النقش rf 0.224؛ وحارس النسيج: كتل 6×6 ≤8) |
| BG‑07 | 13 تشابك | 900×1200 | تشابك ±90°: خطوط 12px/sw3 (~44%) | كتلة 3 أسطر | **needs-cloud** (rf 0.363 + انعدام موثوقية) |
| BG‑08 | 13 تشابك | 900×1200 | تظليل أحادي الاتجاه 16px/sw2 (~12.5%) — مقفول الطور على عمود ضربة | كتلة 3 أسطر | **needs-cloud** (حارس النقش ~11.9%) |
| BG‑09 | 14 خط‑فني | 900×1200 | 3 ضربات bezier sw4 `#111` **بنقاط تحكم معلنة** تعبر المنطقة | كتلة 3 أسطر فوق الضربات | **needs-cloud** (rf 0.252) |
| BG‑10 | 14 خط‑فني | 800×2400 webtoon | 5 ضربات bezier بعرض متباين 3–6 — نقاط تحكم معلنة | كتلة 4 أسطر | **needs-cloud** |
| BG‑11 | 15 هالفتون | 900×1200 | شبكة نقط **pitch 12 / dotR 2.5** (ميراث DOTS_BG/BC‑10) `#3a3a3a/#e8e8e8` — **مقفولة الطور** | كتلة 3 أسطر | **needs-cloud** (ناعمة — الحرسان) |
| BG‑12 | 15 هالفتون | 900×1200 | شبكة نقط **pitch 28 / dotR 4** (كتلة 8×8 بالضبط = smallBlobMaxDim) — غير مقفولة | كتلة 3 أسطر | **needs-cloud** (حدّية — عبر حارس النسيج) |
| BG‑13 | 15 هالفتون | 900×1200 | شبكة نقط **pitch 60 / dotR 6** (كتلة 12×12 >8، تغطية 3.1%) — غير مقفولة | كتلة 3 أسطر | **flat-fill** (خشنة فوق الحارس — قيد 11‑19 موروث، **غير مقرّ**) |
| BG‑14 | 16 خطوط سرعة | 900×1200 | ضربات شعاعية متقاربة من نقطة تقارب معلنة (450,−150)، 26 ضربة sw2.5 | كتلة 3 أسطر بين الضربات | **needs-cloud** (حلقة غير موثوقة) |
| BG‑15 | 16 خطوط سرعة | 800×2400 webtoon | شعاعية من نقطة داخلية معلنة (400,2200)، 34 ضربة | كتلة 3 أسطر | **needs-cloud** |
| BG‑16 | 20 طيّات | 900×1200 | 5 منحنيات طيّات bezier sw5 `#444` بنقاط تحكم معلنة (كثافة الضربات عند حافة المنطقة مصمّمة لهامش rf ≥10%) | كتلة 3 أسطر | **needs-cloud** (rf 6.5% هامشي ⇒ تُكثَّف الضربات عند الحافة) |
| BG‑17 | 20 طيّات | 900×1200 | عائلة منحنيات شبه‑موازية بانحناء مختلف + ملصق | كتلتان في منطقة واحدة | **needs-cloud** |
| BG‑18 | 21 شعر | 900×1200 | 12 ضربة شعر bezier رفيعة sw1.5 `#222` مروحية، نقاط تحكم معلنة | كتلة 3 أسطر | **needs-cloud** |
| BG‑19 | 21 وجه | 900×1200 | كفّ وجه: منحنى فك + عينان + أنف (bezier موثّقة النقاط) | كتلة 3 أسطر فوق الخد | **needs-cloud** |
| BG‑20 | 22 كبيرة | 800×2400 webtoon flat `#dcd2c2` | **قناع كبير 560×1300** (~728k بكسل قناع، <1800 فلا تقطيع) + 4 بقع حبر متناثرة داخله | منطقة واحدة كبيرة | **flat-fill** (residual=0/outside=0 على نطاق كبير) |
| BG‑21 | 22 كبيرة | 800×2400 webtoon | **هالفتون ناعم pitch 12/2.5** + **قناع كبير 480×2000 عند y=200 (>1800 ⇒ تقطيع)** | منطقة واحدة | **needs-cloud** تقليدياً (مثبَّت ثنائياً) + **ممرّ سحابي‑وهمي** (عقد تقطيع) |

**تعداد المسارات المجمد**: flat‑fill ×4 حالات (BG‑01, 02, 13, 20 — منها BG‑13 تثبيت قيد) · gradient‑fill ×2 (BG‑03, 04) · needs‑cloud ×15. بالمناطق: 5 flat + 2 gradient + 15 رفض = 22. **مبرر التوزيع**: قدرة الطور التقليدي الصادقة هي flat+gradient حصراً (ميراث 10‑1/11‑5)؛ فئات D08 12–16 و20–21 نقش/نسيج/خط/شعاعية/فن‑شخصي = ساحة سحابة بنص FR‑T5-003 (tiers: pattern/texture/line‑art/complex ⇒ candidates only) — فالعطلة الرفضة‑الثقيلة هي التصميم الأمين، و4+2 تعبئات تبرهن الطور التقليدي ومنها تثبيت القيد.

### 2.2 قرارات المسار الدقيقة + قيم طبقة الهالفتون الثلاث (المطلوب حرفياً)

قرار التصميم المركزي: **محرك P12 المتوقع = العائلة المزدوجة (حلقة P10 + نسيج P11) — دفاع بالعمق**، وهو الاتجاه الطبيعي المعلن في P11 («حراسة بنية S — دفاعاً بالعمق، النمطان معاً»). كل تنبؤ أدناه معلَّم بالقياس الذي يسنده (من §1.7) وبالطرف الذي قد ينقلب:

- **BG‑01/02/20 flat‑fill**: مقيس تحت العائلتين (rf=0.000). تُقاس residual=0/outside=0 حرفياً.
- **BG‑03/04 gradient‑fill**: مقيس (span 20/17.1، بقايا ≤4). كسر البقايا ≤ 0.005 (شريط P10/P11).
- **BG‑05–BG‑08 (نقش/تشابك) needs‑cloud**: مقيس تحت عائلة الحلقة؛ تحت عائلة النسيج تُرفض أيضاً (كتل ≤8 أو كثافة). **آمنة تحت العائلتين** — بشرط قانون قفل الطور (§2.4) لأن BG‑08 هامشي (11.9%).
- **BG‑09–BG‑10 (خط‑فني) needs‑cloud**: مقيس rf=0.252 (هامش مريح). سلوك الطور: الخط‑الفني صراحةً cloud‑tier في FR‑T5-003.
- **BG‑14–BG‑15 (خطوط سرعة) needs‑cloud**: مقيس (غير موثوقة). حقل الاتجاه سليم بالهوية عند الرفض.
- **BG‑16–BG‑19 (طيّات/شعر/وجه) needs‑cloud**: مقيس **هامشي** (6.5%/6.2%) ⇒ التصميم يكثّف الضربات عند محيط المنطقة حتى rf المقيس ≥10% وقت التوليد (بوابة مولّد، لا أمل). مبرر الرفض نصاً: «protect hair/faces/clothing/shadows/tones» (FR‑T5-003).
- **BG‑20 flat‑fill** و**BG‑21 needs‑cloud**: §2.3.
- **BG‑11–BG‑13 (الهالفتون الثلاث) — قيم الطبقة (pitch/dotR) والوسم**:

| حالة | الطبقة (px) | القياس الحي | النظام (regime) | الحكم + السبب |
|---|---|---|---|---|
| **BG‑11 ناعمة** | **pitch 12, dotR 2.5** (قطر 5px) | كتل 6×6 ≤8؛ تغطية 13.6%؛ **مقفولة الطور** ⇒ rf الحلقة مرتفع حتمياً + حارس النسيج (60 كتلة صغيرة مقيسة) | **ناعمة — تُرفض بأمانة** | needs‑cloud عبر الحرسين معاً (ميراث TR‑07 rf=0.139 وBC‑10) — آمنة تحت أي عائلة |
| **BG‑12 حدّية** | **pitch 28, dotR 4** (قطر 8px = smallBlobMaxDim بالضبط) | كتل **8×8** مقيسة؛ تغطية 6.4%； rf حلقة **0.000** غير مقفولة (اختراق كامل للمحاذاة!) | **حدّية — شوكة عائلات**: حارس النسيج يرفضها (8≤8)؛ حلقة P10 وحدها **كانت ستمرّرها** (rf 0.000) | **needs‑cloud** (الطرف المحافظ — قرار تصميمي معلَّل): (أ) أحدث عائلة حرس (P11) ترفضها مقيساً؛ (ب) FR‑T5-003 يصنّف النقش للسحابة؛ (ج) الرفض الخاطئ قابل للاستدراك (ترقية سحابية) بينما التسطيح الخاطئ = تدمير سكرينتون (الانحدار الذي يحظره 11‑19‑غير‑مقرّ). المخطط يوسمها `regime:'boundary'` مع توثيق القياسين — إن اعتمد محرك P12 حلقة‑P10 فقط فسيدهسها والذهبي **يرفض** قسراً التحكيم |
| **BG‑13 خشنة** | **pitch 60, dotR 6** (قطر 12px >8، تغطية 3.1%) | كتل 12×12 (>8)؛ rf حلقة **0.019**؛ كثافة مرحلة‑صفر ~3% ≪ 0.4 | **خشنة — فوق قدرة الحارس** (فوق **الحارسين** معاً: هذا التعريف الوحيد المتين — قيم 11‑19 الأصلية 12×12@12.5% كانت ستُصطاد بحلقة P10 (rf 0.335 مقيساً لـ pitch30/6!) فلا تصلح للعائلة المزدوجة) | **flat‑fill** — النقط داخل المنطقة تُدهس كحبر: **قيد 11‑19 موروث، مثبَّت بالبايت، موثَّق غير مقرّ** (شريط `LIMITATION_ASSERTS` جديد: لا نطاق residual؛ القياس صادق يوثّق التدمير؛ periodicity على المخرج **متوقَّع فشلها** — التوثيق نفسه هو التأكيد) |

- **الـ periodicity (تأكيد §5(d))**: المولّد يعرف الطبقة ⇒ فحص دورية lag=pitch على **الزوج النظيف** داخل المنطقة المستعادة (أرضية الحقيقة دورية بالبناء — بوابة توليد) + على **محيط المنطقة في المخرج** (سليم بالخارج دائماً)؛ وفحص الدورية على المنطقة المستعادة **كاملة** هو مقياس قبول الطور السحابي الحقيقي (لن يتحقق مع الوهمي‑هوية — يبقى مقيساً لا مُقرَّراً أبداً، صف 33). للاختبار الذهبي التقليدي: BG‑11/12 الرفض يُثبَّت ثنائياً (الدورية سليمة بالهوية)؛ BG‑13 يوثَّق كسرها الداخلي كقياس.

### 2.3 المنطقة‑الكبيرة — كلا التصميمين (المطلوب حرفياً) مع التبرير من D08

**التبرير من D08**: §5(a) صف 20–22 يقول حرفياً «large masks exercising `planInpaintTiles`» و§5(d) «large‑area cases assert tile‑seam invisibility (overlap‑160 path)» — أي أن D08 **يطلب ممارسة ممر التقطيع**؛ لكن التقطيع ممرٌ سحابي بحكم البنية (`planInpaintTiles` في maskOps والمخرج الواحد في `runCleaningInpaint` لا يقطّع — §1.6)، والطور التقليدي قادر على تعبئة قناع كبير دفعة واحدة. الحل الأمين: **الحالتان معاً**:

- **BG‑20 (تقليدية)**: قناع 560×1300 على مسطح webtoon ⇒ **flat‑fill مع residual=0/outside=0** — يبرهن أن الطور التقليدي يتوسّع للقناع الكبير بلا تقطيع (تعبة واحدة عبر runTraditionalOp) وبلا كسر حاوية الخارج. هذه هي «المنطقة‑الكبيرة على خلفية مسطحة» بالنص.
- **BG‑21 (سحابية‑mock — ممارسة المسار المبلّل)**: قناع 480×2000 (>maxSide 1800) على هالفتون ناعم (الخلفية الأيقونية للاستعادة الكبيرة؛ الرفض رابح تحت العائلتين لأن الحافة الطويلة تعبر ~166 صفاً من النقط فلا «اختراق محاذاة» ممكن — المنطقة الكبيرة ذاتية‑القفل):
  1. **الذهبي التقليدي**: `expectRoute:'needs-cloud'` مثبَّت **ثنائياً** (outSha=inSha ∧ affectedPx=0) — الطور التقليدي يرفض بصدق (النقش ساحة سحابة).
  2. **كتلة `cloudPractice` في المخطط** (لا تستهلكها البوابة الذهبية أبداً — السحاب لا يُثبَّت بصمات): `{method:'cloud', tiling:{maxSide:1800, overlap:160, expectMinTiles:2}}` — مرآة حرفية لعقد `golden.json:183-186` القديم. اختبار store‑path (من واجبات طور المحرك، لا المولّدات) يقود: `planInpaintTiles` على القناع ⇒ ≥2 أقسام ≤1800 overlap‑160 (step 1640 ⇒ قسمان: 1800+360) مع maskPixels>0 · `decideInpaint` ضمن DEFAULT_BUDGET · إرسال الوهمي عبر `runCleaningInpaint` (هوية + تحذير «وهمي» حرفياً غير منزوع) · **تأكيد خفاء الدرز بصيغته الصادقة للطبقة الوهمية: composite(tiles) ≡ input بتّياً (فرق صفري في مناطق التداخل 160px)** — برهان أن عدّة التقطيع/التركيب لا تولّد درزاً لمزوّدٍ هوية، مع إبقاء إخفاء الدرز الحقيقي للمزوّد الفعلي قياساً لكل تشغيلة (NFR‑T5-002/صف 33) · ثبات sha256 الأصول طوال الدورة (NFR‑T5-001).

### 2.4 هندسة المولّدات الثلاثة — النمط المرآتي بالضبط

**المسارات** (كما عيّنت المهمة، ومطابقة لاصطلاح P10/P11):
- المولّد: `scripts/gen-background-restoration-corpus.mjs` → `tests/fixtures/corpus/background-restoration/` (bg‑XX.png + bg‑XX.clean.png ×21 + manifest.json = 43 ملفاً).
- الذهبي: `scripts/gen-background-restoration-golden.mjs` → `tests/fixtures/cleaning/background-restoration-golden.json`.
- الدليل: `scripts/background-restoration-evidence.mjs` → `docs/stage-05/restoration/evidence/` (21 ثلاثية + evidence.json)؛ ومستند الصف: `docs/stage-05/restoration/background-restoration-and-inpainting.md` (الاسم الحرفي في `acceptance-matrix.md:22`).

**البذور/الحتمية**: مرآة P10/P11 حرفياً — **لا RNG إطلاقاً** («التنوّع كله هندسة صريحة»)، إحداثيات مثبتة، `STAMP='P12 fixed-stamp (deterministic — no live clock)'`، الرسم المزدوج بتّي للوسخ والنظيف، رفض وخروج 1 بصفر كتابات عند أي خرق، تحقق ما بعد الكتابة (بصمات القرص = البيان). ملاحظة الاستقرار الموروثة: sha256 فوق بايتات PNG في المخطط — استقرار بتّي عابر للمنصات غير مُدَّعى (تعليق `gen-text-removal-corpus.mjs:30-33`).

**قوانين مولّد المجموعة** (خمسة P10 + إضافات P11 + **أربعة قوانين جديدة خاصة بـ P12**):
1. الخلو من الخطوط (نص = مستطيلات).
2. الحتمية بالرسم المزدوج.
3. الزوج النظيف (`diffCounts`: outside===0 ∧ inside>0) — **هذا الفحص هو الذي اصطاد الميتر في P10 أول تشغيلة**؛ لأي ضربة بحد (خطوط‑السرعة/الخط‑الفني/التشابك/الطيّات/الشعر) إما `stroke-linejoin="round"` (حل P11) أو `strokedPathCover` بميتر مسقوف (حل P10) — **أوصي بالاثنين معاً**: round للرسم + غلاف الميتر في textRects.
4. الحشوة ≥8px + حلقة 2px على خلفية حقيقية + `polygon:null`.
5. القديم لا يُمسّ (بنايات معاد تنفيذها؛ `patternDefs`/`gradientDef`/`pageSvg`/`textLines` مرايا P10 حرفياً).
6. **قانون قفل الطور (جديد — من مسبار §1.7)**: كل حالة دورية (خطوط/محفّز/هالفتون) تُقفل منطقتها على شبكة النقش عند الرفض المتوقع، وتُترك غير مقفولة عمداً مع قياس الهامش عند التمرير المتوقع؛ **المولّد يقيس rf الحلقة على الزوج النظيف (رياضيات P10 المنقولة) ويطالب**: حالات الرفض rf ≥ **0.10** (ضعف العتبة 0.05)، حالات العبور rf ≤ **0.025** (نصفها) — خرق الهامش = رفض التوليد. هذا يحوّل درس «no lucky‑miss escape» إلى بوابة برمجية.
7. **فحص الدورية الذاتي (جديد)**: لحالات الهالفتون، الزوج النظيف داخل المنطقة دوري عند lag=pitch (autocorrelation/ملف صفوف) — أرضية الحقيقة نفسها مطالبة بالدورية قبل أي قياس محرك.
8. **فحص استمرارية الحبر (جديد)**: لحالات الخط‑الفني/الطيّات/الشعر/الوجه — عينات على مسارات التحكم المعلنة موجودة (حبر داكن) في **النظيف** عبر المنطقة المستعادة (الأرضية تصل الخطوط فعلاً).
9. **فحص حقل الاتجاه (جديد)**: لخطوط السرعة — زاوية كل ضربة عند نقاط عينات معلنة تطابق حقل التقارب المعلن في النظيف.
+ حرّاس العدد/الترتيب (BG‑01..BG‑21 متسلسلة، 22 منطقة بلا تكرار) + تعداد المسارات المجمد 4/2/15 + عدم تراكب bbox (BG‑02) + فحص أن كتلة `cloudPractice` تُستهلك خارج الذهبية.

**مخطط المجموعة** (امتداد مرآة P11): لكل حالة `background:{kind:'flat'|'linear-gradient'|'stripes'|'motif-squares'|'crosshatch'|'hatch'|'line-art'|'dot-grid'|'speed-lines'|'folds'|'hair'|'face', …params}` + لكل منطقة `textRects/expectRoute/asserts` + حقول تأكيدات النطاق C حسب الحالة: `screen:{pitch,dotR,fg,bg,coverage,phaseLock}` (BG‑11–13) · `strokePaths:[{d, controlPoints, width, color, samplePoints}]` (BG‑09/10/16–19) · `directionField:{convergence:[x,y], strokeAnglesDeg, samplePoints}` (BG‑14/15) · `tiling+cloudPractice` (BG‑21) · `regime:'fine'|'boundary'|'coarse-above-guard-11-19'` للهالفتون. أشرطة التأكيد: FLAT/GRADIENT/CLOUD مرآة P11 (مع `outsideDiffExact:true` حتى للرفض) + **LIMITATION_ASSERTS** جديد لـ BG‑13 `{documentedLimitation:'11-19'}`.

**مولّد الذهبية** (مرآة `gen-text-removal-golden.mjs` + ترقيات `gen-bubble-cleanup-golden.mjs`):
- tsx‑eval للمحرك الحي القادم (`src/main/services/cleaning/backgroundRestoration.ts`: `buildBackgroundZoneMask` + `runBackgroundRestorationCore` + `BACKGROUND_RESTORATION_ENGINE_VERSION` من العقد) عبر `TSX_TSCONFIG_PATH` حصراً (الدرس المحروق).
- تمريرتان بتّيتا stdout؛ سلسلة العطلة (قرص=بيان)؛ حرّاس الترتيب؛ المناطق متسلسلة على الصورة المتطورّة؛ حتمية تشغيلتين داخل التمريرة.
- البوابة: تثبيت الرفض **ثنائياً** (outSha=inSha ∧ affectedPx=0 — ترقية P11) لكل needs‑cloud؛ flat: residual ≤ 0؛ gradient: كسر ≤ 0.005؛ **انحراف المسار يُرفض** (هذه هي القدح الذي يجبر المحرك على مطابقة عقد المجموعة — بنمط اصطياد TR‑07/10‑24)؛ BG‑13: تثبيت المسار flat‑fill + البايتات + قياسات صادقة بلا نطاق (شريط القيد)؛ إصدارات مثبَّتة (engine+traditional+corpus+sharp/vips)؛ **السحابي لا يُثبَّت أبداً** (كتلة cloudPractice خارج نطاق الذهبية نصاً في NOTE).
- **لدغ الطفر** (وارث P10 I10): عبث sha بنيّة + قلب مسار BG‑11 إلى flat‑fill + قلب BG‑13 إلى needs‑cloud — كلها يجب أن تفشل الاختبار المستهلك (واجب طور المحرك، يُذكّر في المخطط).

**مولّد الدليل** (مرآة P10 مع ترقيات P11): ثلاثيات 8px/تصغير nearest فوق 2000px (فخ sharp: composite ثم resize) + evidence.json + بوابة بعدم التماثل: تعبئة متوقعة رفضها فعلياً ⇒ رفض الدليل؛ رفض متوقع عاد تعبئة ⇒ تسجيل صادق + تحذير صاخب؛ **رفض غيّر الصورة ⇒ رفض الدليل** (ترقية P11)؛ حرّاس الترتيب/العدد.

**التوثيق** (`restoration/background-restoration-and-inpainting.md`) على قالب text‑removal.md/bubble‑cleanup.md حرفياً (§1.4) مع قسم قيود يتصدره: 11‑19 الموروث (BG‑13 مثبَّت غير مقرّ) + شوكة العائلات لـ BG‑12 + حدود خفاء‑الدرز الوهمي (هوية=صفر فرق، لا برهان إخفاء درز حقيقي).

---

## §3 مخاطر وأسئلة

1. **المحرك غير موجود بعد** (صف 12 NOT STARTED، `acceptance-matrix.md:22`): كل `expectRoute` أعلاه هو **عقد تصميم** مبني على القياس (§1.7) — الذهبي سيرفض عند أي انحراف ويقسر التحكيم. هذا مقصود (نمط 10‑24) لكنه يعني أن ترتيب الهبوط حرج: العطلة أولاً، ثم المحرك يُلزَم بمطابقتها أو يُحكَّم التعارض مركزياً.
2. **شوكة عائلة الحرس (BG‑12 تحديداً)**: تحت "حلقة‑P10 فقط" ستُدهس الحدّية (rf مقيس 0.000)؛ التنبؤ المختار (رفض) يفترض تبني حارس النسيج (P11) إلى جانب الحلقة. إن اعتمد المحرك حلقة‑فقط فالقرار يعود للتحكيم المركزي — المخطط يوثّق القياسين مسبقاً لتسريعه.
3. **BG‑13 معرّض للانقلاب الإيجابي**: إن أضاف محرك P12 حارساً خشناً (تحسين معقول) ينقلب المسار إلى needs‑cloud ⇒ الذهبية يرفض ⇒ يلزم إعادة تحكيم صف الحالة (توثيق القيد يبقى صحيحاً بالاتجاهين). يُوصى بتوسيم المخطط `familySensitive:true` لها ولـ BG‑12.
4. **تعريف "الخشن" عائليّ**: قيم 11‑19 الأصلية (12×12@~12.5%) تصطادها حلقة P10 (قيست 33.5% لـ pitch30/6) — لذا عرّفتُ الخشن بـ «فوق الحارسين معاً» (كتلة>8 ∧ rf<5%) وهو التعريف الوحيد المتين عبر العائلات؛ يلزم توثيق هذا الانحراف عن معاملات تثبيت 11‑19 الأصلية بصراحة في مستند الصف.
5. **خفاء الدرز للوهمي = برهان عدّة فقط**: mock هوية (`mock.ts:62`) فالتأكيد "composite≡input بتّياً" يثبت أن التقطيع/التركيب لا يولّد درزاً، **لا** أن مزوّداً حقيقياً سيُخفي الدروز؛ الإخفاء الفعلي قياس لكل تشغيلة لا يُثبَّت (صف 33). كما أن **منطق تركيب الأقسام غير موجود بعد** (`runCleaningInpaint` لا يقطّع — §1.6): على طور المحرك بناؤه أو على اختبار store‑path تركيب الهوية بنفسه — يجب حسم من يكتب هذا الاختبار.
6. **المنطقة‑الكبيرة والتقطيع مسؤولان منفصلان**: العقد (tiling) يسكن المخطط ويستهلكه اختبار store‑path مباشرة عبر `planInpaintTiles` (نمط l2‑golden‑corpus القديم) — ليس عبر الذهبية. تبعية تنسيقية يجب أن تُذكر في خطة طور المحرك.
7. **HYPOTHESIS — هوية الفئات**: انتماء «محفّز/خطوط/تشابك» لفئة 12/13 واختيار الأموتيفات هو افتراضي عملي (D08 يقول فقط «SVG pattern motifs» و«crosshatch stroke groups») — يُوسم في المخطط كبقية افتراضات D08 ( reconcile قبل تجميد Phase‑20).
8. **RegionType**: الأنواع الثمانية المجمدة لا تحوي 'background'؛ الحالات تستخدم الأنواع الطبيعية (`sfx`/`signature`/`outside-bubble`) مع بقاء التوجيه مستقلاً عن النوع (نمط P10/P11: pipeline واحد للثمانية). إن أراد طور المحرك نوعاً جديداً فذلك تغيير عقد يحتاج تحكيماً — سؤال مفتوح للمالك.
9. **هامشيات مقيسة تحتاج عناية توليد**: BG‑16/18 (rf 6.5%/6.2%) وBG‑08 (11.9%) — بوابة الهامش (≥10%) ستُجبر كثافة الضربات عند محيط المنطقة أو إزاحة الإحداثيات؛ هذا عمل هندسة صريح في المولّد لا تسوية عتبات.
10. **الانهيار الرافعي (مسبار A) قيد معماري على محرك P12**: لا يمكن نقل "مرحلة‑صفر على الجوف" حرفياً من P11 إلى مناطق ضيقة؛ مقدّر الحلقة (أو جوفٌ واسع) لازم — يُرفع كتوصية صريحة لتصميم المحرك، والحبر في العطلة كله textLines متمركزة لتجنب تلويث القياس.
11. **سؤال المالك**: هل تُقبل صياغة «فوق الحارسين» لقيم BG‑13 (60/6) بدل معاملات 11‑19 الحرفية (12×12@34px) التي لا تصمد تحت عائلة الحلقة؟ وهل يُقرّ تثبيت BG‑12 على الطرف المحافظ (رفض) مع توثيق الشوكة؟ كلاهما قرارات تحكيم مركزي موصى بها قبل كتابة المولّد.

**خلاصة**: النمط المرآتي من P10/P11 مكتمل التوثيق (§1) وقابل للنقل حرفياً؛ التصميم أعلاه (21 حالة/22 منطقة، تعداد 4+2+15، هالفتون 12/28/60، كبيرتان تقليدية+سحابية‑mock، و4 قوانين توليد جديدة أهمها قفل الطور وهامش الحلقة) مبني كله على قياس حي منقول عن العقود المجمدة، مع تعليم صريح لكل افتراض. لا كتابات تمت في هذه الجلسة — البحث والتصميم حصراً.

---

# تقرير اصطياد المصائد — L05 / Phase 12 (FR-T5-003 صف 12) (wave 1 · read-only)

**المستودع:** `fresh-clone-s5p12` @ `ac02752` (stage-5/ai-cleaning-redrawing، شجرة نظيفة) · **النمط:** قراءة-فقط — صفر كتابة/تعديل/تثبيت (المسابر `node -e` بلا ملفات).

## §1 — الاصطيادات مرقّمة (CONFIRMED/REFUTED)

### 1) [عمى الحراس على P12] — **CONFIRMED** (FINDING تحليلي من قراءة البناءين حرفياً)

**بناء الحلقة في P10** (`src/main/services/cleaning/textRemoval.ts:199-213` + العقد `src/shared/cleaning/textRemoval.ts:10-15`):
```ts
function extractRingSamples(image: RgbaImage, zone: MaskBuffer, bounds: PaintedBounds): RingSample[] {
  const eroded = cloneMask(zone);
  morphBox(eroded, TEXT_REMOVAL_BOUNDS.ringPx, false);   // ringPx = 2
  ...
  if (zone.data[i]! === 255 && eroded.data[i]! === 0) { samples.push(...) }
```
الحلقة = `zone ∖ erode(zone, 2)` — أي **شريط داخلي بعرض 2px داخل المنطقة نفسها** («حلقة داخلية» حرفياً — العقد :10-15: «لكل منطقة تُستخرج حلقة داخلية من قناع المنطقة»). العينات تُؤخذ من **داخل** المنطقة عند حدودها المرسومة. لا يوجد في أي محرك بنّاء حلقة **خارجية** (العصب المنطقي لـ P12: امتداد الخلفية المحيطة). أقرب بدائل موجودة: `analyzeFlatFill` يأخذ عينات `bbox∖mask` (`maskOps.ts:349-425`، داخلي الصندوق خارج القناع) — وهو بوابة A4 تستعملها P10 لاحتياط لون التعبئة فقط (`textRemoval.ts:270-285`).

**ما ينتقل صالحاً إلى P12 من P10:**
- الجهاز الإحصائي كله: `fitBackgroundPlane` (رفض شواذ مرحلتين outlierTau=48، minSamples=16، maxRejectFrac=0.4، تصنيف flatSpanTau=4/gradientResTau=4) — `src/shared/cleaning/textRemoval.ts:260-329`. دوال نقية فوق عينات — إطعامها حلقة خارجية إسقاط مباشر.
- حارس النقش (10-24): `rejectedFrac ≥ patternGuardRejectFrac=0.05 ⇒ needs-cloud` — `textRemoval.ts:438` + `TEXT_REMOVAL_BOUNDS` `:60-64`.
- حراسة بنية الجوف `zoneBackgroundStructured` (10-24) — **لكنها تعمى على P12 بنمط zone-fill**: تُفحص `zone∧¬fillMask` (`textRemoval.ts:362-363`)؛ في P12 (تعبئة كامل المنطقة) هذه المجموعة = ∅ ⇒ n=0 < 16 ⇒ تُعيد `false` دائماً (`:378`). حارس صالح للبناء، أعمى بالتصميم على وضع P12.
- بوابة NO_INK: لا معنى لها في P12 (لا «حبر» مفهوم عند تعبئة كاملة).

**ما ينتقل من P11** (`bubbleCleanup.ts`):
- تآكل `borderGuardPx=4` (11-3، `:144`) — داخلي-الجهة أيضاً (يُبعد حدّ الفقاعة عن الجوف المقاس)؛ نظيره في P12 يجب أن يكون **إزاحة خارجية** عن حدود المنطقة، لا يوجد اليوم.
- مرحلة-صفر كامل-الجوف + رفض مرحلتين (`:482-487`) — ينتقل كما هو فوق أي مجموعة عينات.
- وسم النقش CCL (`countSmallInkBlobs`، `src/shared/cleaning/bubbleCleanup.ts:474-484`؛ الاستدعاء `bubbleCleanup.ts:493-496`) — ينتقل **لكن أعمى عن النقش الخشن >8px** (انظر الاصطياد 2).
- **قانون الهندسة 11-2 هو الحارس الوحيد الذي يجب أن ينتقل حرفياً**: `polygon === null || polygon.length < 3 ⇒ null ⇒ BUBBLE_GEOMETRY_INSUFFICIENT` (`bubbleCleanup.ts:141`)، «أبداً لا stampRect ولا deriveDetectionPolygon» (`:131-132`) — هذا بالضبط مضاد فخ J1 (تسطيح bbox-فقط ~17.6k بكسل). إن قبل P12 مناطق bbox-فلكانة الأصناف 20–22 (مناطق كبيرة/ملابس/شعر) فسيستنسخ J1 بأكبر مساحة في الصف.

**الخلاصة:** الحراس الإحصائية (رفض الشواذ/بوابات الموثوقية/حارس 5%) تنتقل؛ الحلقة المكانية لا تنتقل (معكوسة الاتجاه)؛ `zoneBackgroundStructured` وNO_INK يعميان على وضع P12؛ حارس CCL أعمى فوق 8px.

### 2) [ثقب 11-19 الموروث] — **CONFIRMED** بالمسبر الحرفي (أهم مدخل تحكيم)

الثقب موثق أصلاً بتّياً: `docs/stage-05/cleaning/bubble-cleanup.md:66` — «coarse patterns (features > 8px) at moderate coverage (~13%) pass BOTH guards and are flat-filled as ink — measured limitation, byte-pinned, NOT endorsed. A coverage threshold cannot separate BC-08's dense text (11.3%) from coarse screentone (13.6%) — **overlapping ranges; coarse-pattern discrimination is cloud territory and a later phase's call**». الصف 12 هو «الطور اللاحق» المذكور.

**المسبر** (node -e، لوحة 128×128، محاكاة مطابقة للمحرك: تصنيف مرحلتين outlierTau=48 ثم حبر |بقايا|>inkTau=32، CCL بـ4-ارتباط، maxDim=8، عتبة ≥12):

**(أ) محاكاة الحراس (FINDING — أرقام حرفية):**

| الحالة | تغطية الحبر | كتل (كلي/صغير≤8px/كبير>8px) | حكم حارس CCL |
|---|---|---|---|
| شبكة pitch=4 (نقطة قطرها ~3px) | 31.25% | 1024 / 1024 / 0 | **يُصطاد** → needs-cloud |
| شبكة pitch=8 (~5px) | 20.31% | 256 / 256 / 0 | **يُصطاد** → needs-cloud |
| شبكة pitch=12 (~7px) | 20.62% | 121 / 121 / 0 | **يُصطاد** → needs-cloud |
| شبكة pitch=16 (~9px) | 19.14% | 64 / **0** / 64 | **أعمى** → يُسطَّح (11-19) |
| شبكة pitch=24 (~11px) | **12.42%** | 35 / **10** / 25 | **أعمى** → يُسطَّح (11-19) |
| نص كثيف (44 كتلة 6×8) | **12.89%** | 44 / 44 / 0 | يُصطاد في محاكاتي (glyph≤8px) — لكن نصاً واقعياً بارتفاع حرف >8px يقع في الجهة العمياء أيضاً |

**محور التغطية عديم القوة الفاصلة:** نقاط 12.42% مقابل نص 12.89% — **الفرق −0.47 نقطة مئوية وبالاتجاه المعاكس** (النص أعلى تغطيةً من النقاط!). أي عتبة تغطية بين القيمتين تفشل؛ أي عتبة فوقهما/تحتهما تأخذ الاثنين معاً. هذا تأكيد أقوى من دعوى 11.3/13.6 الأصلية: القيمتان متطابقتان عملياً على جانبي أي حد.

**(ب) الفاصل البديل — الارتباط-الذاتي (autocorrelation على صفوف/أعمدة العينات، إزاحات 1..24):** أرقام حرفية (عينات خام؛ NaN = متتالية صفرية-التباين):

| الحالة | L2 | L4 | L8 | L12 | L16 | L24 |
|---|---|---|---|---|---|---|
| مسطح | NaN | NaN | NaN | NaN | NaN | NaN |
| متدرج (صفوف) | 0.953 | 0.906 | 0.813 | 0.721 | 0.629 | 0.451 |
| متدرج (أعمدة) | NaN (أعمدة ثابتة) | — | — | — | — | — |
| نقاط pitch4 | −0.328 | **0.969** | 0.938 | 0.906 | 0.875 | 0.813 |
| نقاط pitch8 | −0.103 | −0.404 | **0.938** | −0.378 | 0.875 | 0.813 |
| نقاط pitch12 | 0.199 | −0.295 | −0.273 | **0.907** | −0.268 | 0.814 |
| نقاط pitch16 | 0.342 | −0.077 | −0.514 | −0.036 | **0.875** | −0.445 |
| نقاط pitch24 (خشن) | 0.505 | 0.216 | −0.325 | −0.437 | −0.291 | **0.806** |
| نص كثيف | 0.610 | 0.228 | −0.091 | −0.036 | −0.014 | **−0.074** |

- **الذروة عند الإزاحة=الطبقة مقابل المسطح/المتدرج**: نقطيات 4/8/12/16 تسجل **0.969 / 0.938 / 0.907 / 0.875** عند إزاحتها (مع قيم **سالبة** بين الذرى: مشط ترددي صريح — pitch16 عند L24 سالب −0.445 بآنية-طورية)؛ المسطح NaN بلا تباين؛ المتدرج **اضمحلال رتيب بلا ذروة موضعية** (0.953→0.451) وأعمدته صفرية-التباين.
- **الفصل الحاسم للتحكيم**: عند lag=24: نقاط خشنة **0.806** مقابل نص **−0.074** (صفوف) / **−0.017** (أعمدة) — فاصل Δ≈0.85 عند تغطيتين متطابقتين (12.42% مقابل 12.89%) حيث فشل محور التغطية كلياً (−0.47pp).
- **تحذيران حرفيان من المسبر** (يجب أن يقرأهما التحكيم): (1) **max-over-lags فخّ** — للنقش الخشن يتفوق تجاور الحواف على الإزاحة الدورية (pitch24: قيمة lag2 = 0.757 تسمو على ذروة lag24=0.806 تقريباً؛ القيمة عند lag2 وصلت 0.505 خاماً) — فالمُميِّز الصحيح هو **AC عند إزاحات محددة (المسافة النمطية ومضاعفاتها) أو اختبار المشط (ذروة عند L وأخرى عند 2L)**، لا الأقصى العام. (2) **أثر تكميم المتدرج**: بقايا المتدرج (بعد ملاءمة مستوى) بلغت ذروة **0.753@lag8** (سلّم تكميم Math.round للانحدار) — هامشها عن نقاط pitch24 (0.806) رقيق عند الحافة الخشنة؛ العتبة الآمنة >0.75 عند إزاحات ≥12px، مع ضابط سلبي إلزامي: **المتدرج الخالص يجب ألا يشعل الحارس** (وهو كذلك في العينات الخام: رتيب بلا ذروة). عداوة الإشارة بين الذرى (السالبات بين الذرى) فاصل إضافي رخيص لا يملكه المتدرج ولا النص.

**الحكم:** النقش الخشن >8px يعبر حارسي P11 (صفر كتل صغيرة ≥12) ويُسطَّح — مثبت حرفياً أعلاه ومثبّت بتّياً في الاختبار `tests/unit/cleaning-bubble-cleanup-adversarial.test.ts:973` («12×12 blocks (> smallBlobMaxDim 8) at ~12% coverage pass BOTH guards and are flat-filled as ink — byte-pinned, NOT endorsed»). عتبة التغطية لا تفصل — مثبت رقماً. **الارتباط-الذاتي عند إزاحة الطبقة يفصل فصلاً نظيفاً (0.806 مقابل −0.074)** — وهذا هو مدخل التحكيم الأول للصف 12: تندرج «خشنة-التمييز cloud territory» من bubble-cleanup.md:66 ضمن قدرة تقليدية حتمية صفر-شبكة، فلا تُرحَّل عمياءً إلى سحابةٍ هي أصلاً NOT AVAILABLE (P09).

### 3) [قانون «مرشّحون فقط»] — **CONFIRMED** (FINDING)

- كلا المحركين لا يلمسان بكسلات الصفحة: الأصل يُقرأ فقط `readFileSync` (`textRemoval.ts:914`؛ `bubbleCleanup.ts:1038` منطقة ANCHOR)، والناتج يُكتب حصراً عبر `storeCleanupArtifact` → **`assets/cleanup/candidates/<jobId>/<pageId>.png`** (`cleanupStore.ts:131-133, 138-140`؛ الإدراج `:475-521`، write-once `:177-181`، تصادم مرفوض `:499` `CANDIDATE_EXISTS`). القانون موثق في ترويستة المحركين (قانون 5: `textRemoval.ts:22-23` «الأصل يُقرأ فقط؛ كل كتابة تمر عبر المخزن»؛ `bubbleCleanup.ts:25-26`).
- القبول ينسخ إلى `accepted/<pageId>/<artifactId>.png` (`cleanupStore.ts:141-143, 576-580`) — نسخة قرص مستقلة، ما زالت ليست الصفحة.
- **أين قد يخلّ P12**: (أ) إغراء «التركيب التسلسلي» — كتابة ناتج مركّب مكان الصفحة. يوجد سابقة واحدة خارج نطاق المحركات: مسار pipeline القديم يكتب `work/clean/<pageId>.png` ويُسلسل النتائج منطقة-فوق-منطقة (`runtime.ts:429-470`، مع `writeFileSync`) — هذا **ليس** من نطاق محركات التنظيف (P10/P11 لا يستدعيه) ويجب ألا يصبح مثالاً يحتذيه P12. (ب) إغراء تمرير lineage مقبول كدخل: المحركات تقرأ `pages.original_path` حصراً (`textRemoval.ts:832-834`) — أي سلسلة P12-فوق-P10 مستحيلة عبر المتجر اليوم (انظر الاصطياد 10).

### 4) [مفردات الحماية] — **CONFUSED→CONFIRMED بتفصيل**: تمثيل نوعي موجود، **صفر دلالة تنفيذية** (FINDING)

- التمثيل النوعي موجود ومجمّد: `ProtectedAspect = 'bubble-border'|'tail'|'shading'|'texture'|'screentone'|'face'|'hair'|'clothing'|'shadow'` (`src/shared/cleaning/model.ts:79-81`)؛ حرّيسه `validation.ts:110-113` (`PROTECTED_ASPECTS`). `CleanupTier` فيه `'large'` (`model.ts:78`)؛ `CleanupIntent` فيه `'background-restoration'` (`model.ts:77`؛ `validation.ts:108`). مفردات المشاكل فيها `'damaged-line-art'` و`'damaged-border'` (`model.ts:193-196`؛ `validation.ts:123-127`).
- **لكن**: لا يوجد في أي محرك أي تمثيل تنفيذي لها. آليتا الحماية الوحيدتان في الكود كله:
  1. قفل المنطقة: `regions.locked` → `MASK_REGION_LOCKED:<regionId>` (`textRemoval.ts:880-882`؛ `bubbleCleanup.ts` المرآة) — قفل مستخدم صريح.
  2. مستندات الحماية: `kind='protect'` + `protectDocumentIds` → R-PROTECT يطرحها من **قناع التعبئة** ويعيد التطبيق (`textRemoval.ts:1006-1036`؛ `bubbleCleanup.ts:1152-1183`) — أقنعة يرسمها المستخدم.
- الدليل القاطع على غياب الدلالة: `insertCleanupJob` يكتب `protectedAspects: []` **مصلّدة يدوياً** (`cleanupStore.ts:297`) — لا محرك يقرأها ولا يملؤها. لا يوجد «كاشف شعر/وجوه/ملابس/ظلال» في الشجرة كلها (rg على `src/` — لا شيء سوى الأنواع والتعليقات).
- **التصريح المطلوب (FINDING)**: نطاق الحماية القابل للتنفيذ في P12 = **المنطق المقفل الموروث + أقنعة protect المرسومة يدوياً، فقط**. ما عدا ذلك (شعر/وجوه/ملابس/ظلال/درجات) يجب أن يُعلَّم في وثيقة الصف 12 **قيداً موثقاً** («يُحمى فقط بمستند protect يرسمه المستخدم؛ لا كشف دلالي هذا الطور») — لا افتراض صامت بأن «الحماية» تحدث تلقائياً. غياب هذا التصريح هو بالضبط النمط الذي اصطاده الأجداد (ادعاء قدرة غير موجودة).

### 5) [تلوث الحلقة] — **CONFIRMED** (FINDING — المصيدة الأدق)

البناء الحرفي لحلقة P10 (`extractRingSamples`، `textRemoval.ts:193-213`): `ringPx=2` (`TEXT_REMOVAL_BOUNDS` `:60-64`)، النطاق = المدى المرسوم للمنطقة (`bounds`)، **الاستبعادات = لا شيء مكانياً**:
- لا يُستبعد حبرٌ (خط فني ممتد داخل الحزام 2px يُعاين كعينة).
- لا تُستبعد أقنعة protect من **العينات** — تُطرح لاحقاً من قناع التعبئة فقط (`textRemoval.ts:1015-1036`)؛ فمحتوى محمي يقع في الحزام يسهم في تقدير المستوى.
- لا يُستبعد هالة AA عند الحد (التثنية ≥128 عند فك القناع فقط — `maskEditor.ts:167-169`، `binarizeInPlace` `textRemoval.ts:646-648`).
- التلوث يُدار **إحصائياً فقط**: رفض شواذ ≤40% (outlierTau=48)، وحارس النقش يرفض عند ≥5% (`textRemoval.ts:438`) — أي أن التلوث الكثيف ينتج **رفضاً صادقاً** (needs-cloud) لا تعبئة خاطئة؛ لكن التلوث **الناعم** يعبر: FINDING — ملوّث أملس (ظل/تظليل درجات — وهو محميّ ProtectedAspect بعينه!) ليس شاذاً ضد مستوى منحرف (بقاياه ≤48) فينحرف المستوى بصمت دون أي حارس يشتعل.

**المصيدة المسماة لـ P12**: حلقة P12 الخارجية (العصب المقترح للصف 12) ستحتضن بالضرورة ما يجاور المنطقة: شعر (رفيع داكن — يُرفض جزئياً كشاذ)، **وجوه** (كبيرة ملساء — ليست شواذ؛ انحياز صامت للمستوى)، **ثنيات ملابس** (ملساء منحنية — تنفخ البقايا ⇒ unreliable ⇒ رفض). فبناء حلقة P12 يحتاج **استبعادات مكانية** (طرح مستندات protect من العينات + إزاحة ≥1px عن الحد نظير AA_TOL=1 في `tests/helpers/bubbleZones.ts:23`) — **لا يوجد اليوم في أي محرك بنّاء واحد يفعل ذلك**؛ R-PROTECT يطرح من التعبئة لا من القياس.

### 6) [انتهاك 10-5] — **REFUTED في الكود القائم / FINDING كسطح خطر تصميمي**

- rg على `src/` كاملة: لا وجود لأي عتبة لوما — الكلمات الوحيدة هي التعليقات الناهية نفسها («أبداً luma مجردة» — `bubbleCleanup.ts:263`؛ `shared/cleaning/bubbleCleanup.ts:16,47`). الحبر في المحركين تشيبيشيف-لقناة ضد المستوى: `inkMaskFromPlane` (`textRemoval.ts:220-246`؛ `bubbleCleanup.ts:267-289`) — `> inkTau=32` صارمة لكل قناة. `magicWand`/`extractBubbleRegion` مسافة RGB مربعة (`maskOps.ts:167-182, 510-556`) — لا لوما.
- **نظيرة A2-1 في P12** (FINDING): خطر الحد، لا خطر الحبر. ثنينة القناع ≥128 تُسقط حواف feather الناعمة عند فك المستندات (`maskEditor.ts:167-169`) و`stampPolygon` يقيس على مراكز البكسل (`maskOps.ts:91-115`). إذا احتضنت حلقة P12 الخارجية الحدَّ بلا إزاحة، فسقطت هالة AA للحد (1-2px) في العينات — بنفس آلية هالة AA التي أعمت luma<128 في P10 (A2-1) وحيّدت بتمدد +1px (`inkDilatePx: 1`). **المعادل المطلوب لـ P12**: إزاحة الحلقة الخارجية ≥1px عن حد المنطقة (dilate∘erode للحزام) — نظير «التمدد +1px» تماماً؛ دونها النتيجة إما رفض جماعي (إن وُرّث حارس 5%) أو انحياز تعبئة (إن لم يورّث).
- أي كاشف ظلال/نسيج جديد في P12 يستخدم عتبة رمادية ثابتة = انتهاك مباشر لقانون 10-5 المجمد — يجب أن يعلن تحكيمه صراحةً تشيبيشيف-لقناة.

### 7) [بوابات الأبعاد والمرساة] — **CONFIRMED** (النصوص الحرفية ومواقعها — ما يرثه P12)

- **MASK_DIMS_MISMATCH** — `textRemoval.ts`: القلب `:409-419` (ثلاث صيغ: أبعاد القناع، `zone.data=<len>,expected=<len>`، `image.rgba=<len>,expected=<len>`؛ دورة الحياة: صورة≠صفحة `:929-935`، مستند≠صفحة `:945-947`، مفكوك≠صورة `:969-975`. `bubbleCleanup.ts`: القلب `:458-470`؛ `:1062, 1085, 1113`. الصيغة: `MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>`، وقانون «لا resize صامت» نصّ الترويسة: «مهايئ سحابي واحد يغيّر الأبعاد بصمت؛ المحرك يرفض بصوت» (`textRemoval.ts:14-15`).
- **ANCHOR_STALE** — `textRemoval.ts:908-921` (ثلاث درجات: خروج عن الاحتواء `:910`، فشل قراءة `:916`، اختلاف sha256 `:920`)؛ `bubbleCleanup.ts:1038/1044/1048`. الصيغة `ANCHOR_STALE:<pageId>`.
- **PROVIDER_DIMS_MISMATCH / MASK_SPEC_INVALID / UNSUPPORTED_OUTPUT_MIME** — `textRemoval.ts:1140-1149`؛ `bubbleCleanup.ts:1301-1310` و`:1271`. **MASK_EMPTY** — `textRemoval.ts:421, 983`؛ `bubbleCleanup.ts:470, 1122`. **MASK_REGION_LOCKED** — `textRemoval.ts:881, 900`؛ مرآته في bubbleCleanup. كلها بصيغ تحكيم حرفية جاهزة للوراثة.

### 8) [درز التبليل] — **CONFIRMED**: كود ميت + **لا وجود لعملية تركيب تراكب أصلاً** (FINDING)

- **الموقع الحرفي**: `planInpaintTiles` في `src/main/services/editor/maskOps.ts:433-460` — `maxSide=1800, overlap=160, step=maxSide-overlap=1640` (`:436-443`)، عدّ بكسلات القناع لكل بلاطة، ترتيب غني-أولاً (`:458`).
- **ميت إنتاجياً — مثبت**: مستدعوه الوحيدان اختباران (`tests/unit/l2-mask-ops.test.ts:157`؛ `tests/integration/l2-golden-corpus.test.ts:155`)؛ `inpaintPolicy.ts:42` يذكره **تعليقاً فقط** («الترتيب من planInpaintTiles» — دون استدعاء). `decideInpaint` يُستدعى إنتاجياً في مكان واحد `runtime.ts:435` ببلاطة **اصطناعية واحدة** (`maskPixels = Math.max(1, round(w·h))`) — ليس من planInpaintTiles. `decideInpaintBudget` (`engineDispatch.ts:310`) غلافٌ مستدعاه اختبارياً فقط (`p23-wiring-regressions.test.ts:139`).
- **عملية تركيب overlap**: **غير موجودة**. `planInpaintTiles` يخطط فقط؛ لا يوجد في الشجرة أي كود يدمج مخرجات بلاطات متراكبة. `compositeRgba` (`traditionalEngine.ts:393`) لصق Porter-Duff مستقيم بلا feather؛ `masked-blend`/`edge-blend` بوسم `featherRadius` موجودان في مجموعة العمليات (`shared/cleaning/traditional.ts:53-60`) **لكن قانون 4 في P10/P11 يحرم استعمالهما** («edge-blend وfeather ممنوعان بالعقد» — `bubbleCleanup.ts:22-24`). المخطط الحديث `planTileGeometry` (هندسة KŌMA، `src/shared/cleaning/geometry.ts:488-518` — تداخل النطاقات = overlap بالضبط ولا شرائح أضيق) يُستهلك فقط في `providerSpace.ts:250` → `deriveProviderDimsPlan` (`:390`) → `inpaintingAdapters.ts:552` — **تفاوض أبعاد للمزود، لا تركيب نتائج**.
- **هل «خفاء الدرز» قابل للتأكيد آلياً حتمياً عبر mock؟** — **لا، اليوم**: لا يوجد مُؤثِّر (operator) يُثبَّت. يمكن لمحاكاة حتمية أن تُثبت دلالة **معرّفة سلفاً** (مثلاً: «آخر بلاطة تغلب في التراكب» أو «تقاطع وزني w=مسافة-إلى-الحافة» عبر masked-blend بـfeatherRadius محدد) — لكن فقط بعد أن يختار تحكيم الصف 12 الدلالة. أشد من ذلك: إخفاء الدرز الحالي المحرم قانوناً (feather/edge-blend) يعني أن أي مسار P12 ببلاطات **سيلتصق بدرز صلب مرئي** ما لم يُعاد تحكيم الاستثناء صراحةً — إعادة تحكيم صريحة فقط، أبداً لا استعمال خلسة لـ`edge-blend` (وهذا عين نمط A3-1 الذي اصطاده I05: فعل edge-blend المسرَّب يستبدل اللوحة كاملةً).

### 9) [مسار الدليل] — **CONFIRMED**

- `docs/stage-05/restoration/` **غير موجود بعد** (test -d فشل؛ `git log --oneline -- docs/stage-05/restoration/` = **صفر commits** في التاريخ كله). مخرج الصف 12 = `restoration/background-restoration-and-inpainting.md` كما في `docs/stage-05/acceptance-matrix.md:21`.
- `docs/stage-05/cleaning/` يحوي مستندي P10/P11 **فقط**: `text-removal.md` + `bubble-cleanup.md` (+ دليلتا `evidence/` و`evidence-bubble/`). لا ملف ثالث.

### 10) [صفر تعديلات متجرية] — **CONFIRMED كافية** (مع مصيدة دلالية MUST-DECLARE)

- **intent**: `'background-restoration'` موجود أصلاً في الاتحادات المجمدة (`model.ts:77`؛ `validation.ts:108` `INTENT_KINDS`) — `insertCleanupJob` يمرره عبر `validateIntent` (`cleanupStore.ts:296-304`) بلا أي تغيير.
- **الأعمدة**: `cleanup_jobs` تحمل `request` و`provider_meta` كـJSON (`schema.ts:267-269`) — لقطة طلب P12 تركب `request` كسابقة P10 (`buildRequestSnapshot` `textRemoval.ts:730-756`). `cleanup_jobs` بلا قيود CHECK إطلاقاً (`schema.ts:258-276`) — لا هجرة تلزم.
- **الحالات**: آلة `STATUS_TRANSITIONS` (`model.ts:19-26`) تكفي P12 كما هو (PENDING→READY→RUNNING→CANDIDATE/FAILED + CANCELLED من RUNNING).
- **دور المصنوع**: من الاتحاد القائم `'clean'|'repair'|'mask'|'diff'` (`model.ts:174`) — P10/P11 استعملا `'clean'` (`textRemoval.ts:1049`؛ `bubbleCleanup.ts:1198`). لا عمود/حالة/جدول جديد مطلوب — مثبت من `cleanupStore.ts` (الواجهات `:91-122`) و`schema.ts` كاملة.
- **المصيدة الدلالية (FINDING — يجب التصريح بها في وثيقة الصف 12، لا تعديل متجر)**: الفهرس الجزئي الفريد `idx_cleanup_artifacts_live_accepted ON cleanup_artifacts(page_id, role) WHERE status='ACCEPTED'` (`schema.ts:301-302`) + الإزاحة في `recordCleanupReview` (`cleanupStore.ts:570-583`) ⇒ **قبول واحد حيّ لكل (صفحة، دور)**: قبول مصنوع P12 (role='clean') **يُزيح** قبول P10/P11 لنفس الصفحة. والمحركات تقرأ `pages.original_path` حصراً (`textRemoval.ts:832-834`) — لا سلسلة lineage عبر المتجر؛ مخرج P12 لا يركّب مخرج P10/P11. الصف 11 صرّح بها («last-accept-wins at (page,role) — inherited P05 semantics, Phase 18/19 owns composition» — `acceptance-matrix.md:20`) — على الصف 12 أن يعيد التصريح نفسه ويحسبها في تصميم الحالات (21 حالة عبر الأصناف 10–16+20–22) وإلا فُهمت المخرجات كتركيبٍ وهي ليست كذلك.

## §2 — توصيات التحكيم المقترحة للصف 12

1. **[P12-A] مُميِّز النقش الخشن بالارتباط-الذاتي (أولوية قصوى)**: أضف حارساً نقياً حتمياً: AC على بقايا المستوى (بعد الملاءمة المرحلتين) عند إزاحات 2..min(32, span/2)، إشعال عند قيمة > 0.75 عند إزاحة L مع ذروة ثانية عند 2L ≥ 0.5 (اختبار المشط) — الأرقام المقيسة: نقاط pitch12/16/24 = 0.907/0.875/0.806؛ نص = −0.074..0.228؛ متدرج خام = اضمحلال رتيب بلا ذروة (سلبيات بين الذرى للنقاط فقط). عتبة ≥12px حيث الهامش عن أثر تكميم المتدرج (0.753@L8) مضمون. هذا يحوّل «coarse-pattern discrimination is cloud territory» (bubble-cleanup.md:66) إلى قدرة تقليدية صفر-شبكة بدل ترحيل أعمى لسحابة NOT AVAILABLE.
2. **[P12-B] ورّث قانون 11-2 حرفياً**: مضلع ≥3 أو مستند قناع فقط؛ أبداً stampRect/deriveDetectionPolygon — وإلا استُنسخ J1 (تسطيح bbox-فقط) على أكبر مناطق الصف (الأصناف 20–22).
3. **[P12-C] بنّاء حلقة خارجية مع استبعادات مكانية**: `ring = dilate(zone, r) ∖ erode(dilate(zone, r), width) ∖ protectDocs ∖ (هالة الحد بإزاحة ≥1px)` — لا شيء من هذا موجود اليوم؛ الحلقة الداخلية لـ P10 معكوسة الاتجاه ولا تصلح. ورّث معها حارس 5% (patternGuardRejectFrac) كصمام صدق.
4. **[P12-D] صرّح حدود الحماية**: المنفذ الوحيد = locked + مستندات protect المرسومة. ProtectedAspect (face/hair/clothing/shadow) يوثَّق قيداً معلناً لا آلية — واملأ `protectedAspects` في request snapshot بدل القيمة المصلّدة `[]` (`cleanupStore.ts:297`) إن أردت تتبعاً، بلا تعديل مخطط.
5. **[P12-E] درز التبليل**: إن استعملت البلاطات (الأصناف 20–22 كبيرة المساحة)، فلن يوجد مُركِّب — قرر الدلالة صراحةً (أقترح: أولوية-البلاطة-الأقرب-للمركز أو تقاطع وزني عبر masked-blend بfeatherRadius معلن) وثبّتها بمحاكاة حتمية. **إعادة تحكيم الاستثناء عن حظر feather عند التراكب فقط — أبداً edge-blend على كامل اللوحة** (نمط A3-1).
6. **[P12-F] وثّق مصيدة القبول الواحد-الحيّ لكل (صفحة، دور)** وقراءة original-حصراً — في مستند الصف 12 نصاً (كسابقة الصف 11)، واحسب حالات الأصناف 10–16 (15) + 20–22 (6) على أنها تحويلات مستقلة للأصل، لا سلسلة.
7. **[P12-G] الجسم التحليلي**: ملف عقد نقي `src/shared/cleaning/backgroundRestoration.ts` (مرآة نمطي العقدين) + محرك `src/main/services/cleaning/backgroundRestoration.ts` يركب دورة حياة P10 حرفياً (المرايا أثبتت صمامها)؛ الانحرافات المسموحة فقط: مصدر العينات (خارجي)، حارس AC الجديد، وقيود الهندسة 11-2.
8. **[P12-H] كتالوج الأخطاء**: انسق تسمية `BACKGROUND_RESTORATION_NEEDS_CLOUD:<reason>` مع reason ∈ {bg-unreliable, bg-periodic(الجديد), bg-structured, gradient-degenerate} — مرآة صيغ 11-x.
9. **[P12-I] قاعدة الأصناف**: الأصناف 10–16+20–22 **بلا قاعدة بيانات اليوم** (قاعدة 25-فئة تجمّد Phase-20؛ صف 10 استعمل 6–9+18–19 وصف 11 استعمل 1–5) — ابنِ corpus الصف 12 بنفس نمط `scripts/gen-*-corpus.mjs` مع zones-توءم (نمط bubbleZones.ts) قبل أي golden.

## §3 — المخاطر

1. **هامش المُميِّذ رقيق عند الطرف الخشن** (FINDING رقمي): pitch24 = 0.806 مقابل أثر تكميم المتدرج 0.753@L8 — الفارق 0.05 فقط. أي عتبة AC يجب أن تقاس ضد ضابط سلبي (متدرج خالص لا يشتعل) في الاختبارات، وإلا صار الحارس نفسه مصدر رفض زائف للخلفيات المتدرجة — وهي أصلاً حالة نجاح مفترضة للصف 12.
2. **فخ max-over-lags**: تجاور الحواف (lag≈2: 0.757 للنقش الخشن) يسمو على الذروة الدورية — تطبيق «الأقصى العام» بدل «ذروة عند المسافة النمطية ومضاعفاتها» يفقد التمييز أو يشعل المتدرج. (مسبرة حرفياً أعلاه).
3. **الملوّثات الملساء تعبر الإحصاء** (FINDING من §1-5): الظلال/الوجوه ليست شواذ ضد مستوى منحرف — لا يوجد أي استبعاد مكاني في أي حلقة اليوم؛ انحياز صامت لا يشتعل له حارس. الحلقة الخارجية بلا استبعادات = أعلى مصدر خطر في تصميم P12.
4. **قبول-واحد-حيّ/صفحة-دور**: قبول P12 يزيح قبول P10/P11 بصمت (partial index + إزاحة recordCleanupReview) — بدون تصريح، سيفسَد مراجَعات المستخدم المتراكبة كتركيبٍ زائف.
5. **التركيب غير المعرَّف للبلاطات**: planInpaintTiles ميت، ولا مُركِّب تراكب في الشجرة؛ حظر feather/edge-blend المجمد يعني درزاً صلباً إن لم يُعاد تحكيمه صراحة — وأي لجوء خلسة إلى edge-blend هو استنساخ A3-1 (استبدال كامل اللوحة).
6. **السحابة NOT AVAILABLE** (P09: كل المزودين السبعة Tier-2 بلا مفاتيح): مسار needs-cloud في هذا الطور نقطة نهاية صادقة لا قدرة — لا يعدّ أي مخرج مزوّدٍ نجاحاً (صف 33)؛ خطاب «cloud territory» في 11-19 يجب ألا يقرأ كوعدٍ بسحابة عاملة.
7. **وضع الهندسة لكتابة المضلع ميت-الكتابة (S5-010)**: نمط مستند القناع هو المسار العامل (كما في صف 11) — قاعدة الأصناف 20–22 (مناطق كبيرة/شعر/ملابس) ستعتمد على mask-doc، فتوثيق ذلك قيدٌ لا خيار.
8. **عمى zoneBackgroundStructured وNO_INK على وضع P12** (§1-1): إن نُسخت دورة P10 بلا تفكير، سيبدو الحارسان «متحققين» في الاختبارات وهما معطلان بالبناء (n=0/affectedPx>0) — اختبارات الصف 12 يجب أن تثبت غيابهما المتعمد، لا حضورهما الشكلي.

**خلاصة الاصطياد**: 9 بنود CONFIRMED (1، 2، 3، 4، 5، 7، 8، 9، 10) وبند 6 REFUTED في الكود القائم مع FINDING لسطحه التصميمي. أقوى مصيدتين قابلتين للتفادي بتكلفة صفر: (أ) محور التغطية عديم الفصل (−0.47pp بالاتجاه المعاكس) مقابل فصل AC النظيف (0.806/−0.074)؛ (ب) غياب بنّاء الحلقة الخارجية مع الاستبعادات المكانية — كل ما عداهما قابل للوراثة من المرآتين بفضل صمامات الأبعاد/المرساة/القفل التي ثبتت حرفياً أعلاه.

---

# M06 — محرك ترميم الخلفية (wave 2 · engine)

## الملفان المُسلَّمان (ملفان جديدان حصراً — `git status` يؤكد: لا تعديل ولا إضافة أخرى)

| الملف | الأسطر |
|---|---|
| `src/shared/cleaning/backgroundRestoration.ts` (العقد النقي — صفر استيراد من المحركات) | 625 |
| `src/main/services/cleaning/backgroundRestoration.ts` (المحرك) | 1743 |

## بوابات الجودة (كلها خضراء)

| البوابة | النتيجة |
|---|---|
| `npx tsc -p tsconfig.json` | **0 أخطاء** |
| `npx tsc -p tsconfig.node.json` | **0 أخطاء** |
| (إضافي) `npx tsc -p tsconfig.web.json` — العقد النقي يُصرَّف تحت tsconfig الرندرر أيضاً | 0 أخطاء |
| `npx eslint src/shared/cleaning/backgroundRestoration.ts src/main/services/cleaning/backgroundRestoration.ts` | **0 أخطاء** |
| `npx vitest run` (العقدين + التكامل التقليدي) | **3 ملفات / 74 اختباراً — كلها خضراء** (30+27+17؛ لم يُكسر شيء موجود) |

**تحقق ذاتي إضافي** (اختبار دخان في `tests/tmp/` — مُتجاهَل من git ثم **حُذف** كي لا يلتقطه تشغيل البطارية الكاملة لأن نمط vitest يشمله): 15/15 نجحت — وحدات العقد (bounds بالأعضاء الـ18 حرفياً، المدقق بالأكواد الاثني عشر، ملاءمة P10، كاشف الدورية)، القلب دون اتصال (flat/gradient/ring-insufficient/ring-pattern/ring-periodic/استثناء protect من الحلقة/بوابة الهندسة)، ودورة حياة كاملة على مشروع حقيقي: مسار المنطقة السعيد (لقطة bounds{18}+engineVersion، ميتا tier:'simple'، الأصل لم يُمسّ)، بوابة `BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT`، السحابة ببلاطة واحدة بالوهمي (دفتر `cj:<jobId>`)، **والتبليط** بصفحة 2100×700 (ميتا tier:'large' + tiles{planned=2, sent=2, overlapPx:160, seamPolicy}، دفتر `cj:<jobId>:t0/t1`، والتركيب المرجّح للمصدات المتطابقة ≡ الأصل **بتطابق بتّي كامل** — إثبات قوي لصحة إحداثيات المركِّب).

## ما نُفِّذ حرفياً من المواصفة (مختصراً)

- **العقد**: الإصدار=1؛ bounds بـ18 عضواً حرفياً؛ `BackgroundRestorationRoute`؛ `RingSample` نسخ حرفي؛ رياضيات الملاءمة (leastSquaresPlane الممركزة + fitBackgroundPlane بمرحلتي رفض الشواذ والتصنيف) نسخ حرفي معلَّق الإحالة من P10:132-329 فوق عتبات P12 المتطابقة عددياً؛ `detectRingPeriodicity` الجديدة (12-4) بأرضية الرؤية ومتتاليات الصفوف/الأعمدة ونطاق الإزاحة وشرط المشط؛ المدقق النقي مرآة P11 بالأكواد الاثني عشر مع اصطلاح الغياب/الغموض.
- **المحرك**: دورة حياة = قالب P11 حرفياً (المدقق → حارس deps `BACKGROUND_RESTORATION_INVALID:CLOUD_DEPS_INVALID@deps` → صف الصفحة → القراءة المرجعية الواحدة → insertCleanupJob بلقطة FR-T5-013 بلا حقول نواتج → READY → البوابات بترتيبها REGION_NOT_FOUND → MASK_REGION_LOCKED → REGION_CHANGED_AT_DISPATCH → BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT → R-ANCHOR → MASK_DIMS_MISMATCH → ثنينة≥128 → MASK_EMPTY → RUNNING → لا رمي غير معالج بعد الإنشاء)؛ القلب التقليدي بالحلقة الخارجية (dilate3∖dilate1 ∩ الحدود بنيوياً ∖ protect) والحرّاس (أ)-(هـ) بأولويتها الملزمة؛ التعبئة الكاملة بلا NO_INK ولا CCL؛ القصّ R-PROTECT بمرآة P10:1006-1037؛ السحابة ببلاطة واحدة (مرآة P10:1072-1184) والتبليط بأول استهلاك إنتاجي لـ`planInpaintTiles` + `DEFAULT_INPAINT_BUDGET` مع التركيب المرجّح المستقل عن الترتيب والإلغاء AI_CANCELLED باتحاده المجمد؛ الاستيرادات الساكنة من الوحدات الأربع فقط وصفر fetch.

## الانحرافات عن المواصفة/القرارات الفرعية (إقرار كامل — كل واحدة موثقة في الكود نفسه)

1. **method اختياري (الافتراضي 'traditional')** — تنفيذاً لعبارة «الأولى افتراضياً»: المدقق لا يشعل METHOD_INVALID عند الغياب (مرآة P11 كانت تشترط حضوره)؛ اللقطة وصف المهمة يسجلان **الطريقة المحلولة**.
2. **الكود الثاني عشر سُمِّي `MODE_INVALID`** (ممارسة الإذن الصريح «سمِّه MODE_INVALID إن شئت لكن ثبّت 12 كوداً»): P12 بلا حقل نمط (تعبئة كاملة دائماً)، فالكود مقعد محجوز في الأبجدية المجمدة **لا يُصدره المدقق أبداً** — أبقيته حياً في الاتحاد لا حذفاً ولا تسمية كاذبة (FILL_MODE_INVALID).
3. **فشل التصنيف (unreliable بعد سقوط (أ) و(ب)) ⇒ سبب `ring-structured`** — الكتالوج لا يملك كوداً مخصصاً لـ«بقايا > gradientResTau»؛ الحلقة التي لا تلائم مستوى هي «مهيكلة» بتعريف (د)، والتوثيق يشرح الاشتقاق.
4. **مؤشر البلاطة صفري-الأساس** في `cj:${jobId}:t${idx}` وsingleFlightKey — المواصفة لم تحدد الأساس؛ الصفري هو فهرس الخطة الحتمي.
5. **spentUsd تراكمي بالتقدير** (perTileUsd=0.04 من DEFAULT_INPAINT_BUDGET قبل كل إرسال) — القيمة الوحيدة المتاحة قبل النداء؛ perPageUsd:null فلا سقف يُفحص.
6. **ميتا التبليط**: هوية المزود (mock/model/modelVersion/semanticsApplied) من **بلاطة الصدارة** (الأغنى — أول الخطة، عبر منسّق واحد)؛ warnings تُجمع بترتيب الخطة **ولا تُنزع**؛ usage يُجمع جمعاً للحقول الجمعية (tokens/cost) **ويحذف remaining_credits** (مقياس لا يُجمع — تجميعه كذب محاسبي)؛ costUsd = المجموع إن بلَّغت أي بلاطة وإلا null.
7. **ميتا البلاطة الواحدة = مرآة P10 حرفية** (بلا tier/engineVersion — كما في P10:1162-1170) تطبيقاً لـ«مرآة P10:1072-1184 حرفياً»؛ tier:'large' وtiles{} للتبليط وحده كما نصت المواصفة.
8. **صندوق خطة التبليط بالمدى الحقيقي (maxX−minX+1)** كي تغطي البلاطات كل بكسلات الرسم، بينما bbox الـMaskSpec بنمط P10/P11 الوصفي (maxX−minX) — الاثنان موثقان في مكانهما، وكذلك قياس ضلع صندوق الرسم (+1) لفصل البلاطة/التبليط.
9. **أول إشعال بترتيب مسح حتمي** في detectRingPeriodicity (صفوف صاعدة y ثم أعمدة صاعدة x ثم إزاحات صاعدة) — المواصفة تعرّف شرط الإشعال لا الاختيار بين المرشحين؛ الاختيار الحتمي الأول هو الأصدق الأدنى.
10. **ذاكرة التركيب**: خلايا شبكة نقاط كسر البلاطات + فك مؤجَّل وإخلاء عند جبهة-y (حدود ≈ صفَّي بلاطات) — تنفيذ لصيغة `round(Σw·c/Σw)` المحددة حرفياً مع ضمان عدم انفجار الذاكرة عند سقف 12000px (والتحقق الذاتي أثبت التطابق البتّي).
11. **حقول تدقيق إضافية في الناتج/الميتا** (ring{samples,survivors,rejectedFrac,periodic} وtiles{planned,sent}) — ضمن «…» المسموحة في ميتا المواصفة؛ قيم null صادقة على مسارات الفشل. ring.survivors = sampleCount للملاءمة (العدد المعرَّف على كل المسارات؛ مجموعة الوسيط المعاد بناؤها موثقة بمرآة P10:278).
12. **حارس (د)-gradient ظاهره مظلَّل بنيوياً** (بوابة الملاءمة ≤4 تسبق عتبة ≤8 على مجموعة الملاءمة) لكنه **حي** على المجموعة المعاد بناؤها (مرآة P10:278) — أُبقي كما نصت المواصفة (دفاع بالعمق) والتوثيق يذكر الحالّين.
13. **الحماية قبل القلب** — الانحراف المقصود المأمور به: نُفِّذ ووُثِّق كقانون (8) في الترويسة (حملة واحدة: الحلقة تستبعد، والتعبئة تُقصّ لاحقاً؛ فشل فردي = loudLog لا رمي — مرآة P10:662-720).

**الحتمية**: صفر ساعة وصفر RNG في الملفين (كل التوقيت/المعرِّفات العشوائية داخل مخزن/منسّق موجودين لا يلمسهما المحرك). جاهز لالتزام المنسّق.

---

# M07 — سجل موتي القناتين واستبدال الموجة الثانية مركزياً (توثيق حرفي — منسّق الطور)

التكليف الأصلي للموجة 2: **M06 = المحرك** ∥ **M07 = المجموعة والقياسات والمولّدات** (مولّد الـ21 حالة + مولّدا الذهب والدليل + التوأم). النتيجة الفعلية:

1. **قناة نتيجة M07 ماتت بمهلة سياق بعد إقلاعها** — `git status` أثبت أنها لم تهبّط بأي ملف قبل موتها (على عكس سابقتها K07 في P11 التي هبطت ملفاتها قبل موت قناتها): صفر ملفات.
2. **إعادة الإطلاق M07a (نطاق مقلّص: المجموعة + التوأم)** — فشلت بمهلة بنية تحتية (`failed to send request: Post …: context deadline exceeded` — الطلب لم يصل أصلاً).
3. **إعادة M07a الثانية** — فشلت بمهلة سياق (`context deadline exceeded`).
4. **القرار المركزي**: وفق سلطة المنسّق الأوحد المسبقة وسابقة «العمل المركزي بيدي» الموثقة في P10 (10-24: إصلاح حراسة النقش مركزياً) وP11 (11-18/11-19 باليد)، **نُفِّذ نطاق M07a بيد المنسّق نفسه**: `scripts/gen-background-restoration-corpus.mjs` (~830 سطراً — جدول الحالات الـ21 + القوانين التسع + رياضيات العقود منقولة حرفياً + بوابات الهوامش المقيسة) و`tests/helpers/backgroundZones.ts` (196 سطراً — التوأم القياسي)، عبر **عشر تكرارات قياس-وإصلاح** مذكورة كلها أدناه حرفياً. لم يُخترع شيء بلا قياس: كل تكرار انتهى ببوابة ترفض الكتابة وتخرج 1 حتى تحقّق الهامش.
5. **M07b (مولّدا الذهب والدليل) أُطلقا لاحقاً كوكيل حقيقي** بعد تعافي البنية — وقدّما 617+527 سطراً (سجلّه الحرفي أدناه).

**سجل التكرارات العشرة حرفياً** (كل سطر = رسالة بوابة رفض فعلية قبل الإصلاح):
- تكرار 1: `GUARD FAIL: BG-02 bbox overlap` — فحص التراكب كان أحادي المحور (المنطقتان فوق بعضهما عمودياً)؛ أُصلح بفحص اتحادي رباعي الجهات.
- تكرار 2: `CLEAN-PAIR FAIL BG-02/dialogue: outside=7936 inside=7936` — دلالة «الخارج» كانت خارج منطقة-واحدة بدل خارج **اتحاد** مناطق الحالة (حبر الكتلة الثانية داخل منطقتها المشروعة)؛ أُصلح ببوابة union.
- تكرار 3: `MARGIN FAIL BG-06 (expect ring-pattern): rf=0.0385` — قفل الطور لم يُطبَّق عليها (بلا extras.screen) وlockPad كان يعتمد حافة مسبقة الحشوة بهدف مزدوج؛ أُعيد بناء القفل (هدف مفرد + حواف الحبر الخام + lockD0 لكل حالة) وبُني bboxOf/inkRectsForRegion.
- تكرار 4: `MARGIN FAIL BG-06: rf=0.0253` (بعد فشل التغطية التساعية في مدى البحث [12,20]) — أُعيد مدى البحث إلى `[12, 12+pitch]` (تغطية كاملة لأي هدف) مع مستطيل متناظر الأ pads.
- تكرار 5: `MARGIN FAIL BG-07: rf=0.9262` — التغطية الفعلية ~31% وقعت في «منطقة الرفض المزدوج» الكارثية (انحياز الملاءمة يرفض الخلفية والحبر معاً >48)؛ خُفّفت الكثافات: تشابك pitchPerp 18→28 (BG-07)، تظليل 16→14 (BG-08)، انتشار الأشعة 26→34/24→30 درجة (BG-14/15).
- تكرار 6: `SELF-PERIODICITY FAIL BG-06: AC@pitch=-1.000` — الفحص كان يأخذ صفين ثابتين قد يقعان بين صفوف النقش؛ أُصلح بمسح **كل** صفوف المنطقة وأخذ الأعلى.
- تكرار 7: `STROKE-CONTINUITY FAIL BG-09: point (190,339) not ink` — الفحص كان يقيس **نقاط التحكم** (خارج منحنى بيزييه أصلاً)؛ أُصلح بأخذ عينات على المنحنى بـDe Casteljau (t=0..1 لكل مقطع، 9 نقاط/مقطع) وتسجيلها samplePoints في المخطط.
- تكرار 8: `STROKE-CONTINUITY FAIL BG-18: point (20,400) not ink` — المقارنة كانت ضد لون الحبر (بكسل AA جزئي التغطية ~75% يفشل بهامش 1.5)؛ أُصلح بدلالة «وجود حبر» = انحراف عن **الخلفية** >48 (مع استثناء هامش 3px من حواف القماش لغطاء الضربة).
- تكرار 9: `MARGIN FAIL BG-19: rf=0.0828 ثم 0.0338` (كثافة وجه أقل من الهامش) — أُضيفت غرّة شعر (3 ضربات أفقية بعرض صفوف الحزام) بترابط موضوعي مع فئة الوجه ووُسّعت لعرض الحزام كاملاً.
- تكرار 10: `MARGIN FAIL BG-21: rf=0.067 ثم 0.469` (تحت الهامش ثم فوق السقف) — أُزيح مستطيل القناع الثابت إلى (157,199) حتى استقر القياس عند rf=0.391 داخل النطاق [0.10,0.40).

**اصطياد البنية التحتية**: القياس النهائي بعد التكرار العاشر: 21 حالة/22 منطقة، تعداد 4/2/16 بالمناطق، BG-13 العلم (rf=0.000، AC=0.785@60، std=5.57)، BG-05 rf=1.000، وكل حالات العبور rf=0.000/mAc<0.5. البوابة القاسية للذهبية هي التي أثبتت صحة كل ما سبق (انظر سجل M07b والاصطياد البنيوي أدناه في تقرير الموجة).

**الاصطياد البنيوي الأعظم (من تشغيل الذهبي الأول — سُجّل هنا لأن اكتشافه تم أثناء نطاق M07)**: الذهبي رفض حالتين (BG-11/BG-16 عادتا `ring-insufficient` بدل `ring-pattern`). التشخيص المركزي بمسبار معزول فوق القلب: `stampPolygon` يمسح عند مراكز نصف-صحيحة `yc=y+0.5` بنطاق رأسي نصف-مفتوح `[ymin,ymax)` — فمضلع rectPolygon بقاع عند `y+h−1` يُسقط الصف الأخير (الختم 190×96 بدل 192×96 ⇒ zonePx=18240 بدل 18432) فحلقة المحرك (هالات الختم) تنزاح بكسلاً عن حلقة المولّد (هالات المستطيل التحليلية) على أنماط عالية الحساسية للموضع. **الإصلاح عند الجذر**: قاع المضلع عند `y+h` (يشمل الصف الأخير بمركزه y+h−0.5 < ymax=y+h) فيصبح الختم المستطيل المقصود بالضبط وتلتئم دلالتا الحلقة — في المولّد **والتوأم** معاً، وأُعيد توليد المجموعة والذهبي والتحقق. هذا هو نمط اصطياد TR-07/10-24 ذاته: بوابة قاسية تقسر المحرك على مطابقة عقد المجموعة.

---

# M07b — مولّدا الدليل الذهبي والأدلة (wave 2 · golden+evidence)

## الملفان الجديد (لم يُمسّ أي ملف موجود)

| الملف | الأسطر | الناتج عند التشغيل |
|---|---|---|
| `scripts/gen-background-restoration-golden.mjs` | 617 | `tests/fixtures/cleaning/background-restoration-golden.json` |
| `scripts/background-restoration-evidence.mjs` | 527 | `docs/stage-05/restoration/evidence/` (21 ثلاثية `bg-xx.png` + `evidence.json`) |

**البوابات:** `node --check` صفر على كليهما · `npx eslint` صفر أخطاء (scripts/ ضمن نطاق flat config) · الملفان **لم يُشغّلا** — لحظة الحقيقة للمنسّق حصراً. لا ساعة ولا RNG في أي ناتج (STAMP ثابت بمرآة P10/P11).

## أبرز القرارات المأخوذة من ذهبي P11 حرفياً
- **آلية tsx-eval كاملة**: `execFileSync('npx', ['tsx', '-e', SRC])` باستيراد `file://` + `TSX_TSCONFIG_PATH: tsconfig.node.json` **حصراً** (علم `--tsconfig` يشنّق — الدرس الموثّق)، و`maxBuffer` 256MB، والقياسات معاد تنفيذها داخل التقييم (ذاتي الاحتواء)، وقانون **التمريرتين بتّياً** في المولّد الذهبي (رفض عند أي انزياح stdout).
- **السلسلة على الصورة المتطورّة**: كل منطقة تُشغَّل على مخرج سابقتها (BG-02 ذات المنطقتين تثبت الاستقلال)؛ البوابة تثبّت **بداية السلسلة** (مدخل أول منطقة = بصمة الوسخ المفكوك) **واستمراريتها** (مدخل كل منطقة = بصمة مخرج سابقتها).
- **حرّاس الترتيب/العدد** بنمط `EXPECTED_ORDER` المجمد + بصمات القرص = بصمات البيان قبل أي قياس + تقرير جدولي لكل منطقة + كتابة واحدة بعد خضوع كل البوابات (لا كتابة جزئية).
- **فخ sharp الموثّق في الثلاثيات**: composite بالحجم الكامل أولاً ثم resize ×0.5 (nearest) في أنبوب ثانٍ فوق 2000px، فواصل 8px، خلفية `#1b1b1b` (مرآة P10:289-315).

## خصوصية P12 (انحرافات معلنة عن مرآة P10/P11، كلها بأمر المواصفة)
1. **دورة الحياة الكاملة لا القلب**: الاستدعاء هو `runBackgroundRestoration(db, projectDir, pageId, {regionId, method:'traditional'})` — لذلك يُقلب التقييم لكل حالة **قاعدة مشروع حقيقي** في دليل مؤقت: تنفيذ `src/main/db/schema.sql` حرفياً عبر better-sqlite3، نسخ dirty PNG إلى `pages/<page>`، صف `pages {width, height, hash: sha256(بايتات الملف)}`، وصفوف `regions {bbox, polygon من المخطط, type, locked:0}` بنمط الهندسة. **السلسلة عبر إعادة الارساء**: مصنوع كل منطقة يُكتب مرساةً جديدة (الملف + `pages.hash` المحدّث) فتجتاز المنطقة التالية بوابة R-ANCHOR — نفس دلالات الصورة المتطورّة لكن من الباب الأمامي للمحرك.
2. **«الخارج» = خارج اتحاد مناطق الحالة كلها** ضد الوسخ الأصلي (bitwise 4 قنوات = 0): تعبئة منطقة سابقة في السلسلة (BG-02) مشروعة داخل الاتحاد فلا تُحاسب خطأً — هذا هو معنى «(خارج الاتحاد)» في المواصفة.
3. **تثبيت الرفض ثنائي الاتجاه**: `outRgbaSha256 == inRgbaSha256` حيث المخرج **يُعاد قراءته من القرص بعد الرفض** (برهان حقيقي أن المرساة لم تُمسّ، لا مجرد إسناد) ∧ `affectedPx=0` ∧ `route+reason` يطابقان `expectRoute/expectReason` حرفياً ∧ الخطأ المصنَّف `BACKGROUND_RESTORATION_NEEDS_CLOUD:<reason>` حرفياً — قياسات الرفض تُسجَّل بصدق (البقايا كبيرة — شهادة لا زينة). كسر التدرج = `residualCount/affectedPx ≤ 0.005` (من ناتج المحرك نفسه).
4. **لدغات الطفر الأربع** (قبل أي كتابة، فوق structuredClone): تحوير بايت في `pageSha256` لBG-01 (تشتعل سلسلة العطلة) + تحوير بايت في `outRgbaSha256` لأول منطقة رفض (يشتعل التثبيت الثنائي) + قلب `expectRoute` لBG-11→flat-fill وBG-01→needs-cloud (تشتعل بوابة المسار) — أي لدغة خرساء ⇒ فشل ذاتي وخروج 1.
5. **evidence.json بحقول المواصفة حرفياً** `{caseId, regionId, route, reason, affectedPx, residualCount, outsideDiffCount, maxChannelErr, deterministicTwoRun}` (مقادير مسطّحة بنمط P10 لا متشجّرة بنمط P11) — والرفض المتوقع يُسجَّل **بقياسات كاملة** (ترقية موثّقة: `reason` ضمن المخطط يلزم تسجيله). بوابة عدم التماثل: تعبئة متوقعة رُفضت ⇒ رفض الدليل؛ رفض متوقع عاد تعبئة ⇒ تسجيل صادق + تحذير صاخب؛ رفض غيّر الصورة ⇒ رفض الدليل كله. **انحراف السبب** على رفض متوقع في ملف الدليل: تحذير صاخب لا رفض (البوابة القاسية للسبب تسكن الذهبي وحده — موثق في الترويسة).
6. NOTE النصية المطلوبة موجودة في ترويسة المولّد الذهبي **وفي حقل `note` بالـJSON**: «cloudPractice (BG-21) لا تُستهلك هنا أبداً… تستهلكها اختبارات store-path حصراً». الإصدارات المثبَّتة: `engineVersion`(=1) + `traditionalEngineVersion`(=1 من العقد الحي) + `corpusManifestVersion` + sharp/vips.

## تحققات إضافية (دون تشغيل الملفين)
- **اختبار منطقي للبوابات** بنسخ /tmp مؤقتة فوق البيان والعطلة الحقيقيين (قراءة فقط): الذهبي يقبل نتيجة مطابقة للعقد، اللدغات الأربع تشتعل، و7 بوابات سلبية تشتعل (انحراف مسار/سبب/تسريب خارج/بقايا flat/كسر تدرج/انقطاع سلسلة/رفض بأثر)؛ دليل عدم التماثل يسلك حرفياً الاتجاهات الثلاثة المطلوبة.
- **مسبار سقالة** (بدون استدعاء `runBackgroundRestoration` إطلاقاً): استيراد المحرك والعقود الحية عبر tsx-eval OK (engine=1/traditional=1)، إقلاع قاعدة مشروع حقيقية على BG-02 OK، بناء الأقنعة عبر `buildBackgroundZoneMask` OK، ورياضيات القياس تثبت عقد العطلة نفسه على القرص (حبر داخل المنطقتين 7936/7936 بكسل، وخارج الاتحاد صفر فرق بتّي).

**الخطوة التالية للمنسّق**: `node scripts/gen-background-restoration-golden.mjs` ثم `node scripts/background-restoration-evidence.mjs` من جذر المستودع — البوابة القاسية للمسار/السبب في الذهبي هي التي ستحسم مطابقة المحرك لعقد المجموعة (4/2/16).

---

# M08 — اختبارات قلب ترميم الخلفية (FR-T5-003 · صف 12) (wave 3 · contract+core)

## الملفان المُسلَّمان (ملفان جديدان حصراً — صفر تعديل على أي ملف موجود، `git diff HEAD` فارغ)

| الملف | الأسطر | الاختبارات |
|---|---|---|
| `tests/unit/cleaning-background-restoration-contract.test.ts` | 802 | 38 |
| `tests/unit/cleaning-background-restoration-core.test.ts` | 678 | 17 |

## بوابات الجودة — كلها خضراء
- `npx vitest run tests/unit/cleaning-background-restoration-contract.test.ts tests/unit/cleaning-background-restoration-core.test.ts` → **55/55 ناجحة** (2.4 ثانية)
- `npx eslint` على الملفين → **صفر أخطاء**
- `npx tsc -p tsconfig.json` → **صفر** (وكذلك ملفاي يصرّفان نظيفين تحت `tsconfig.node.json`)
- لا ساعة ولا RNG: كل العطالات بذور/أنماط ثابتة حرفياً (مولد LCG ببذور ثابتة لاختبار الضجيج الأبيض فقط)

## الاختبارات الحرجة

**تثبيت 12-4 (كاشف الدورية) — الملفان معاً:**
- `ring-periodic-12-4` (قلب): **العلم المركزي** — شبكة نقط ناعمة dev=18 < outlierTau=48 بتغطية 20/1472 ≈ 1.4%: المكنة مثبَّتة أولاً (fit ⇒ flat، rf=0، std≈2.1≤10 — كل حارس سابق أعمى) ثم `periodic===true` عند `lag===60` بقوة ≈0.80 ⇒ `needs-cloud:ring-periodic` (مرآة BG-13: 0.785@60)
- `visibility-floor-boundary` (عقد): بقيا 8 بالضبط ⇒ نفي فوري رغم نقش pitch-30 صارخ؛ 9 على الهندسة نفسها تشعل عند 30 — الحد شامل مثبَّت من الجانبين
- `rows-before-columns` (عقد): صف pitch-40 يسبق عموداً كان سيشعل عند 16 ⇒ الجواب 40 يثبت ترتيب الصفوف-ثم-الأعمدة حتمياً
- `white-noise-never-ignites` / `pure-gradient-never-ignites` / `flat-never-ignites`: صفر إشعال زائف (بذور LCG ثابتة)
- `short-sequence-skip-and-min-lag` + `variance-guard` + `fundamental-period-not-harmonic` (يبلّغ الدورة الأساسية 24 لا التوافقية 12)

**تثبيت 12-13 (قيد lag-cap الموثق المدبَّل لا يُقرّ):**
- `lag-cap-12-13-pitch-above-64`: نقش pitch-100 حقيقي في صف 500 (AC(100) الافتراضي ≈0.8) **يعبر دون إشعال** — `periodic===false` معلناً كقيد
- `lag-cap-12-13-short-sequence`: pitch-60 في صف 100 (hi=50<60) يعبر؛ ويُثبَت الوجه المقابل داخل الاختبار نفسه (طبقة 60 في صف 306 تشعل عند 60) — القيد حدّي لا مطلق

**بقية العقد:** تثبيت حرفي لـ18 حداً بالمقاس + ENGINE_VERSION=1 + اتحادا المسار/الأكواد زمن-التصريف؛ الأكواد الاثنا عشر كلها (اصطلاح الغموض على maskDocumentId/الغياب على regionId/REGION_ID_ABSENT للمفتاح الحاضر الفارغ)، **انحراف P12 الموثق**: غياب method قانوني (METHOD_INVALID لا يصدر عند الغياب)، و`mode-invalid-reserved-seat` يثبت حجز MODE_INVALID (زمن-التصريف + تجاهل مفتاحي mode/fillMode سلوكياً + لا تفريع على نمط في المصدر)؛ fitBackgroundPlane بنسخ P10 كاملة (رفض مرحلتين، حدود 16/15 و0.4/21-من-51، شريط/نقطة/قطر بلا رمي، حد المدى 4/5، المدى فوق زوايا مدى العينات).

**القلب:** بوابات الأبعاد الأربع بصيغها الحرفية + MASK_EMPTY:zone؛ flat-fill (وسيط الناجين، قناع=المنطقة، الندبة مستبدلة، خارج المنطقة بتّي)؛ gradient-fill (محور a/b=(20,20)/(139,139)، from/to=120→180، بقايا ≤2/قناة — المقاس 1)؛ **الرفض الخمسة كلٌّ بعقده** (ring-insufficient: حلقة 12<16 بمنطقة 1×1 بزاوية اللوحة؛ ring-pattern: rf=72/552≈0.1304؛ ring-structured: ±20 شطرنج مع إثبات أن التصنيف يسبق 12-4؛ gradient-degenerate: منحدر عمودي فوق منطقة بسماكة بكسل ⇒ a≡b)؛ **الترتيب الملزم** `insufficient-before-pattern` (rf≈0.4638>0.4 مع 296 ناجياً وrf≥0.05 معاً ⇒ الفائز ring-insufficient)؛ **القانون 8** `protect-excludes-ring-samples` (rf قيس قبل 0.0725/بعد 0، والعينات 552→500)؛ شكل needs-cloud (نسخة معزولة الطفرة)؛ الحتمية sha256؛ regionType معلوماتي؛ صفر-شبكة (خنّاق fetch + مسح المصدر).

## الانحرافات المعلنة
1. **فرع حاجب التوافقية السالب** (AC(2L)<0.5 مع AC(L)>0.75 و2L≤hi): غير قابل للبناء تركيبياً فوق بقايا تشيبيشيف غير سالبة (سلاسل النبض تُسلسل إلى 2L بنسبة (k−2)/k لا تهبط 0.5 قبل هبوط AC(L) عن 0.75) — مثبَّت من جانبيه المشبَعين مع ملاحظة صدق موثقة داخل `ignition-law-comb-sides`.
2. **دلالة تخطي المتتاليات القصيرة**: ثبّتُّ الدلالة الفعلية للعقد (تخطٍّ iff ⌊len/2⌋<12 أي len≤23) لا الصياغة المفككة «أقصر من 12» — الاختبار 23-مقابل-60 يثبّتها حرفياً.
3. **`buildBackgroundZoneMask` غير مغطى في ملف القلب** — خارج قائمة التكليف (ساحة اختبار store-path).
4. **ملاحظة للمنسّق**: `npx tsc -p tsconfig.node.json --noEmit` يفشل حالياً بخطأ واحد في `tests/unit/cleaning-background-restoration-store-path.test.ts:427` — **ملف وكيل متوازٍ** (غير متتبَّع، ظهر أثناء جلستي؛ لست صاحبه ولم ألمسه). بوابة التكليف (`tsconfig.json`) صفر، وملفاي نظيفان تحت كلا المشروعين. كما ظهر `cleaning-background-restoration-golden.test.ts` من وكيل آخر — يلزم التسلسل/إزالة الازدواج عند دمج الطور.

---

# M09 — اختبارات مسار المخزن والذهبية لترميم الخلفية (FR-T5-003 · صف 12) (wave 3 · store-path+golden)

## الملفان الجديد (لم يُعدَّل أي ملف موجود — `git status` يؤكد: صفر تعديلات، إضافتان فقط)

| الملف | الأسطر | الاختبارات |
|---|---|---|
| `tests/unit/cleaning-background-restoration-store-path.test.ts` | 1384 | 24 `it` |
| `tests/unit/cleaning-background-restoration-golden.test.ts` | 594 | 6 `it` |

## النتائج: **30/30 أخضر** (تشغيلتان متتاليتان للتحقق من الاستقرار) — `npx eslint` على الملفين = **صفر** — `npx tsc -p tsconfig.json` = **صفر** — لا ساعة ولا RNG في أي ملف.

## ملف store-path (دورة الحياة الكاملة فوق مشروع حقيقي — مرآة P10/P11 حرفياً عبر `makeContext` + `ImportService`)
استيراد 4 صفحات عطلة حقيقية (BG-01/BG-02/BG-05/BG-21) ببصمات البيان، ومناطق من هندسة البيان حرفياً:
- **البوابات الدلالية كلها بعقدها الحرفي**: `REGION_NOT_FOUND` (غائب + منطقة صفحة أخرى) · `MASK_REGION_LOCKED` + `overrideLocked` وحده يجيز · `REGION_CHANGED_AT_DISPATCH` · `BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT` (معدوم + <3 رؤوس + مسح مصدر: لا `stampRect(`/`deriveDetectionPolygon(`، `stampPolygon(` وحده) · `ANCHOR_STALE` (بصمة/احتواء/قراءة) · `INPUT_DECODE_FAILED` (أصل غير PNG بمرساة صادقة) · `MASK_DIMS_MISMATCH` بصيغة `<w>x<h>vs<W>x<H>` (مستند + عمود صفحة) · `MASK_VERSION_NOT_FOUND` · `MASK_EMPTY` (v1 البِكر) · `PROTECTED_FULLLY` حرفية · رفض needs-cloud (BG-05: `ring-insufficient`) بلا مصنوع وaffectedPx=0 · قصّ الحماية الجزئي بمحاسبة بكسلية (إعادة تطبيق التعبئة، صفر تعبئة divergent).
- **TOCTOU**: القفل يُقرأ وقت التنفيذ (مرآة P11) + **طفرة المضلع بين القراءتين حرفياً**: زناد SQLite `AFTER INSERT ON cleanup_jobs` يطفّر المضلع وقت إنشاء صف المهمة (بين قراءة اللقطة وقراءة التنفيذ) — والاختبار يبرهن النافذة: اللقطة تحمل المضلع الأصلي وصف القاعدة يحمل الطافر.
- **قانون المرشّحين فقط**: `candidates-only-law` — كل مصنوع معلّق على مهمة CANDIDATE وصفر ACCEPTED قبل المراجعة؛ الأصل ثابت البصمة حتى في الفاشلة (NFR-T5-001).
- **J8b الموروث** (`review-supersede-j8b`): منطقتا BG-02 مقبولتان تباعاً ⇒ الأول `supersededBy=الثاني` وصف ACCEPTED حيّ واحد لنطاق (الصفحة، 'clean') — القيد موثّق لا يُصلَّح.
- **لقطة FR-T5-013** (`request-snapshot-frt5013`): requestMeta يُنشر أولاً والمحجوزة (engineVersion/zone) تغلبه، method المحلولة عند الغياب، cloudPrompt، و**طقم المفاتيح بالضبط** (لا حقول نواتج) + bounds{18} في المسار السعيد.
- **السحابة**: (أ) بلا مزود ⇒ `AI_CAPABILITY_MISSING` (الكل معطّل — صف 33)؛ (ب) بلا deps ⇒ رمي `CLOUD_DEPS_INVALID@deps` قبل أي صف مهمة؛ (ج) بلاطة واحدة: صدى بتّي **باباً-ببايت** + `mock:true` + التحذير الحرفي + دفتر `[pending, settled-ok]` بمعرفات `cj:<jobId>` و`<jobId>:<pageId>:<regionId>` + costUsd:null؛ (د) **BG-21 cloudPractice** (`cloud-mock-tiled-bg21`): تقطيع `planInpaintTiles(1800، 160)` = بلاطتا **480×1800 و480×360** بتداخل **160px حرفياً** (مشتقة من هندسة البيان)، مرساة كل بلاطة مثبتة عبر `imageHash` الدفتر بإعادة اشتقاق قصاصة sharp مستقلة (مرآة `extractTilePng`) + مفاتيح فريدة `cj:<jobId>:t0/t1` و`<jobId>:<pageId>:t0/t1` + **التركيب المرجّح ≡ الأصل بتّياً (فرق درز صفر)** — موثَّق كبرهان عدّة للتركيب لا جودة مزود + providerMeta `{route:'cloud-dispatch', tier:'large', tiles:{planned,sent,overlapPx:160, seamPolicy:'linear-weight-order-independent'}}` + CANDIDATE.
- **الإلغاء** (`cancellation`): `AiError AI_CANCELLED` من محاكٍ معتمد بعدّاد (دفتر يرمي عند pending البلاطة الثانية) ⇒ المهمة **CANCELLED** والناتج FAILED بأثر `AI_CANCELLED: …`، دفتر `[pending, settled-ok, pending]` — لا مصنوع جزئي.
- خناق fetch بعدّاد: صفر شبكة + الأصول الأربعة ببصماتها.

## ملف golden (مرآة اختبارات الذهبية P10/P11 + خصوصية مولّد P12: دورة الحياة الكاملة)
- إعادة حساب الـ22 منطقة (4 flat / 2 gradient / 16 needs-cloud) عبر `runBackgroundRestoration` الحي فوق قاعدة مشروع حقيقية لكل حالة (`schema.sql` حرفياً) بسلسلة الصورة المتطورّة وتشغيلتين لكل منطقة (deterministic) — **13 حقلاً + بصمة رأس كل حالة** مطابقة بتّياً.
- التأكيدات البنيوية: flat = صفر بقايا وصفر خارجية؛ gradient ≤ 0.5%؛ needs-cloud: `outSha=inSha` (تثبيت ثنائي الاتجاه) + affectedPx=0 + residual>0 (الحبر باقٍ) + الخطأ المصنَّف حرفياً + route/reason يطابقان البيان.
- **لدغات الطفر** (`mutation-verification`): تحوير بصمة مخرج رفض (BG-05:sfx) + بصمة رأس سلسلة (BG-03) + قلب `expectRoute` (BG-11→flat-fill وBG-01→needs-cloud) — كلها تُثبَت مفشِلة للمقارن الحي (`assert الإخفاق ذاته`).
- حوارس الإصدارات (engine/traditional/manifest/sharp/libvips tripwires) + ترتيب BG-01..BG-21 + ثبات بصمات أصول العطلة قبل وبعد.

## الانحرافات المعلنة
1. **مسار الملفات**: المطلوب `tests/unit/…` (بينما مرايا P10/P11 تسكن `tests/integration/`) — التزمت بالتكليف حرفياً؛ نمط المساعد `../helpers/context` يعمل من `tests/unit` كما هو.
2. **إلغاء بمحاكٍ يرمي**: مرايا P10/P11 store-path لا تختبر الإلغاء إطلاقاً (لا يوجد نمط جاهز)، والمزود الوهمي معفى من بوابتَي الموافقة/الميزانية فلا يمكن حقن الرمي عبر سجل المزودين — اخترت **دفتراً معتمداً بعدّاد نداء** (`CancellingLedger` يرمي `AiError AI_CANCELLED` عند pending البلاطة الثانية): أنظف نمط متاح بلا محاكاة وحدات (`vi.mock` غير مستخدم في المستودع كله)، وهو يعطي بالمناسبة أقوى صيغة للإلغاء (منتصف سلسلة التبليط: البلاطة الفاشلة توقف الإرسال).
3. **REGION_CHANGED_AT_DISPATCH ديناميكياً**: بدل الاكتفاء بمسح المصدر الساكن (نمط P11)، حقنت الطفرة بزناد SQLite يشعل فعلياً بين القراءتين — أقوى من المرآة وموثق داخل الاختبار.

---

# M10 — الوكيل العدائي للصف 12 (FR-T5-003 Background Restoration) — إعادة المحاولة (wave 4 · adversarial)

## حالة التسليم
البطارية العدائية `tests/unit/cleaning-background-restoration-adversarial.test.ts` (الهجمة على `src/shared/cleaning/backgroundRestoration.ts` + `src/main/services/cleaning/backgroundRestoration.ts` + `manifest.json` + التوأم) مكتملة ومثبَّتة، وجميع البوابات خضراء. لم يُعدَّل أي ملف موجود؛ مساحة العمل نظيفة (المصنوعات الـ15 غير المتتبَّعة هي حزمة الصف 12 كاملة كما استُلمت، منها ملفي حصراً كاختبار عدائي).

## الملف والأرقام
- **أسطر الملف:** 1641 سطراً
- **عدد الاختبارات:** 18 اختباراً في 9 كتل (A1–A9) — أخضر 18/18
- **الرامجات الثابتة:** SEED_MAIN=20261221، SEED_LOCK=20261222، SEED_FREE=20261223، SEED_FINE=20261224، SEED_COARSE=20261225 (mulberry32 — لا ساعة، لا Math.random)

## النسب المقيسة الحرفية (حتمية عبر التشغيلات)
| الهجمة | النتيجة المقيسة |
|---|---|
| A1 ضباب 320 تكراراً (+45 إعادة حتمية كل سابع) | flat=112 / gradient=66 / needs-cloud=142 (منها 22 رفض لوحة كاملة)؛ صفر رمي غير مصنَّف؛ الرفض بتّي غير ممسوس؛ fillMask ≡ zone؛ الأصل لم يُمسّ |
| A2 قفل الطور (12-4) | **90/90** اشتعال periodic عند lag === الطبقة حرفياً (42 طبقة مغطاة، إعادة اشتقاق التوأم مستقلة) — لا مهرب محظوظ |
| A2 الوجه المعاكس (غير مقفول) | إشعال 88/90 (**97.8%**) = periodic 9 + حرّاس 79 (ring-structured:79)؛ اختراقات التعبئة المسطحة فوق النقش الناعم: **2/90 (2.2%)** |
| A3 النطاق الناعم (طبقة ≤64) | **45/45** رفض دائماً: ring-structured=29، ring-pattern=1، ring-periodic=15 |
| A3 النطاق الخشن (طبقة >64) تحت lag-cap 12..64 | تعبئة مسطحة تمرّ **46/60 (76.7%)**؛ رفض 14/60 (ring-periodic=14)؛ الطبقة لا تُبلَّغ أبداً (كل اشتعال ≤64 و<الطبقة) — مقيَّد مدبَّل NOT endorsed |
| A6 الحواف | 2×2 بالزاوية ⇒ حلقة **16 بالضبط** (حد البوابة الشامل — تعمل)؛ 3×3 ⇒ **20** وتعمل؛ 1×1 ⇒ **12** < 16 ⇒ ring-insufficient صادقة؛ لوحة كاملة ⇒ حلقة فارغة (0) ⇒ ring-insufficient صادقة (قيد الصف 12 المثبَّت — عكس تحسين P11) |
| A8 الخناق | strangleCalls=0 — صفر نداء شبكي فعلي |
| A9 الاتساق الثلاثي | route/reason متطابق عبر المخطط ≡ الذهبية ≡ الدليل للـ22 منطقة (22=22=22)؛ التوزيع {flat-fill:4, gradient-fill:2, needs-cloud:16} في المصادر الثلاثة؛ سلسلة الإصدارات متطابقة |

كذلك: A4 صفر عتبات لوما في المصدرين (بقايا تشيبيشيف Math.max(dr,dg,db) حصراً + مسبار مموَّه اللوما السلوكي)، A5 صفر feather/edge-blend و`op:` حرفياً ∈ {solid-fill, gradient-fill} حصراً، A7 سباقا التزامن (إلغاء منتصف سلسلة التبليط على BG-21 + قفل TOCTOU بزناد SQLite حقيقي) كلاهما يستقر مصنَّفاً بلا رفض غير معالج والأصل محمي.

## البوابات
- **ملفي:** 18/18 ✓ (3839ms)
- **eslint على ملفي:** صفر (exit 0)
- **tsc المزدوج:** `tsconfig.node.json` = 0 أخطاء / `tsconfig.web.json` = 0 أخطاء (npm run typecheck exit 0)

## البطارية الكاملة (`npx vitest run`) — الأرقام الحرفية
```
Test Files  142 passed (142)
     Tests  2113 passed | 1 skipped (2114)
```

## الانحرافات المعلنة
1. **أرقام المهمة في A6 مقابل القياس:** نص المهمة قال 3×3 ⇒ 16 بالضبط و1×1 ⇒ 8؛ المقيس فعلياً 3×3 ⇒ 20 و1×1 ⇒ 12 (حساب الحلقة dilate(zone,3)∖dilate(zone,1) المقصوص). حد الـ16 بالضبط تملكه 2×2 بالزاوية، وقد ثُبِّتت هي كحد البوابة الشامل؛ كلا الانحرافين معلن في ترويسة الملف وجسم الاختبار، والسلوك المطلوب (sub-16 ⇒ ring-insufficient صادقة) محقق بالقياس لا بالتخمين.
2. **التوأم منسوخ لا مستورد:** `tests/helpers/backgroundZones.ts:51` يحمل أخطاء صرامة قائمة (TS18048 × 8 — تفكيك number[] تحت noUncheckedIndexedAccess) لا يستوردها أي اختبار؛ استيراده كان سيسقط بوابة tsc الصفرية، فنُسخت الدوال الأربع المطلوبة + TWIN_BOUNDS حرفياً (بأسمائها وقيمها وسلوكها) وفق عقيدة التوأم نفسها. تحققتُ بنفذاً من الادعاء: مسبار استيراد مؤقت أسقط tsc بـ8 أخطاء ثم أُزيل — البوابة عادت 0/0. [ملاحظة المنسّق بعد التسليم: عُولجت أخطاء TS18048 في التوأم نفسه بعد ذلك بإصلاح تفكيك المؤشر الصريح — فزالت علّة النسخ، وبقي الاختبار على النسخة الحرفية المقابلة للتوأم.]
3. **القيود المقيسة غير المقرَّة (أدبيات 11-19):** اختراق النقش الناعم 2/90 (2.2%) في الوجه الحر، ومرور النقش الخشن كتعبئة مسطحة 46/60 (76.7%) تحت lag-cap — كلاهما مقيس ومثبَّت بالبايت و«NOT endorsed» صراحة.

## الخطوة التالية
لا شيء عالق على M10: الملف أخضر، البوابات الأربع صفرية، البطارية الكاملة خضراء بالكامل. التسليم جاهز لدمج الصف 12 مع بقية أفراد اللوحة.

---

# خاتمة الأرشيف — التحقق المركزي (قلم المنسّق)

قرأ المنسّق بعينيه سطراً-سطراً: عقدي المحرك (626س) والمحرك نفسه (1744س) كاملين قبل أول تشغيل للذهبية، وكل ادعاءات L01-L05 الحاملة (حلقة P10 الداخلية الحرفية، صفر فرق المتجر بين 7370187↔ac02752، موت planInpaintTiles الإنتاجي وثوابت DEFAULT_INPAINT_BUDGET، اصطلاح assertImageSpace المرتكز على الأبعاد/البصمة)، وحسم انحرافات M06 الثلاثة عشر كلها مقبولة. لحظة الحقيقة (تشغيل الذهبي الأول) اصطادت الانزياح الدلالي بين حلقتين (ختم المضلع مقابل الهالات التحليلية) وقُيّدت الجذرياً كما وُثّق أعلاه. البطارية النهائية بيد المنسّق وحده: **142 ملفاً / 2114 اختباراً (2113 ناجحاً + تخطٍّ موروث)** = الأساس 2011 + 103 جديدة بالضبط. صفر أسرار، صفر عناصر نائبة، والالتزام موحد واحد.
