# STAGE 05 — PHASE 06 AGENT REPORTS (VERBATIM ARCHIVE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Phase 06 (Mask Geometry & Coordinates · FR-T5-006 · acceptance-matrix rows 5/6) · 2026-11-09.
10 real Task-tool subagents (P06-E01..E10) in four waves: E01..E05 parallel read-only forensics/design → E06 geometry ∥ E07 providerSpace → E08 golden probes ∥ E09 raster integration → E10 unit tests. Main Agent = sole committer, central verifier, integrator (owner's standing directive, ledger session-5).

Archive notes (honesty register): reports are archived as received, trimmed only of Task-tool boilerplate ("Sub-agent result / ID / Type / Model / Tokens / Resume" lines) which carries no findings. **E08's first launch exceeded the subagent context budget** (it read the huge visual-regression golden fixture files) and produced NO report before dying; it was relaunched with a strict read budget — the RETRY report below is the archived one. The retry found non-conforming stub files of the same 4 filenames left by the crashed attempt, removed them, and rewrote from scratch per spec. All other reports are first-launch verbatim.

---

## P06-E01 — تقريع جنائي شامل لهندسة الإحداثيات (READ-ONLY · @ ff85c8e · شجرة نظيفة)

**منهجية**: Read/Grep/Glob + git log فقط. صفر تعديل، صفر إنشاء ملفات، صفر commits. كل ادعاء أدناه له file:line على HEAD ff85c8e.

### §1 — تحويل display→image (الاقتباس الحرفي)

**الموقع الأساسي (الموثق في prerequisites-and-dependencies.md:23 «dblclick `/zoom`»)** — `src/renderer/app/EditorWorkspace.tsx:210-215`:
```tsx
onDoubleClick={(e) => {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const x = ((e.clientX - rect.left) / zoom) | 0;
  const y = ((e.clientY - rect.top) / zoom) | 0;
  void addTextLayer(x, y);
}}
```
**الموقع الثاني (منسي في ادعاء «تحويل واحد»)** — `src/renderer/editor/TextLayerEditable.tsx:431-446` (و Y بالنمط نفسه `:448-456`):
```ts
const z = useStore.getState().zoom;                                    // :438
let left = 0;
if (el) { const rect = el.getBoundingClientRect();
  left = rect.width !== 0 ? rect.left : (layer.bbox?.x ?? 0) * z; }     // :443
return (clientX - left) / z;                                            // :445
```
**حكم**: قاعدة «تحويل display→image واحد بالضبط» (P05-A06/متطلب الصف) **متقادمة رسمياً** — phase-03-reports.md:543 حسمها: *"now two consistent inverse sites (EditorWorkspace.tsx:212-213; TextLayerEditable.tsx:445,456); same /zoom semantics, no conflict, but the singular claim is stale. 'No DPR' remains true."* العكس (image→display) بالضرب: TextLayerEditable.tsx:959-962/965/988-990/1004-1007/1022-1024/1052 · FxPreviewLayer.tsx:169-172. (بحث `/zoom|/ z` على كل src/ = هذه المواقع الأربعة فقط.)

### §2 — حالة العرض / DPR / كانفس

- **zoom**: حقل UI صرف `zoom: number` — store.ts:46، افتراضي `0.6` — store.ts:196، قصّ `setZoom`: `Math.min(4, Math.max(0.08, zoom))` — store.ts:446-447. التعليق store.ts:43-44: بلا أمر/DB/تاريخ. القراءة لحظة الحدث (إصلاح P16-CP1): TextLayerEditable.tsx:438/449 + اختباره new16-regressions.test.ts:622-656.
- **pan**: **لا حقول panX/panY إطلاقاً** — البان أصلياً عبر حاوية تمرير `.canvas-scroll` (EditorWorkspace.tsx:205 `ref={scrollRef}`؛ styles.css:105 `overflow:auto; place-items:center`). fit-to-width: EditorWorkspace.tsx:127 `setZoom(Math.min(1, scrollRef.current?.clientWidth / page.width))`.
- **DPR: صفر** — grep `devicePixelRatio|dpr` على src/ كامل = **0 مطابقة** (عيوب مسجلة S5-013..022 «DPR zero» في phase-03).
- **لا `<canvas>` في ال renderer أصلاً**: لا `getContext` في src/renderer؛ الصفحة `<img>` بسمات HTML `width={page.width*zoom} height={page.height*zoom}` — EditorWorkspace.tsx:217-224، والحاضنة `.page-canvas` بحجم `page.width*zoom` — :209 (styles.css:106). لا منطق CSS-vs-bitmap — الحجم السمتي هو الوحيد. (كانفس ag-psd في exportService.ts:13-34 shim رئيسي بلا رسم فعلي.)

### §3 — مواقع الأبعاد: crop/resize/export (اقتباسات حرفية)

- **استيراد**: importService.ts:197-201 — `const meta = await sharp(c.sourcePath).metadata(); if (!meta.width || !meta.height) throw new Error('INVALID_IMAGE'); if (meta.width > LIMITS.maxImageSidePx || ...) → 'DIMENSIONS_TOO_LARGE'`؛ تخزين `width: meta.width, height: meta.height` — :216-217 (المصدر الوحيد لأبعاد pages).
- **imageService.ts**: decodeMeta — :10-13 (`width ?? 0`)؛ `resize(input, width)` — :23-25 (**بالعرض فقط**، بلا حفاظ نسب صريح)؛ compose بأسطح `left/top` بكسل أساس — :27-35.
- **S5-008 (الحارس الغائب) — الموقع الفعلي في HEAD ليس L124-128** (تلك سطور معامل fxWarnings في rasterizeTextLayer) بل **composite()** — exportService.ts:252-257:
```ts
const base = spec.cleanBuffer ?? spec.originalBuffer;          // :253
if (spec.textLayers.length === 0) return toPng(base);
const meta = await sharp(base).metadata();
const w = meta.width ?? 0;  const h = meta.height ?? 0;        // :256-257
```
  الأبعاد **تُقرأ من أيّ من نظيف/أصل بلا أي مطابقة بينهما**؛ طبقات النص تُرسم على كانفس w×h من القاعدة ذاتها — :260/:151. فرع PSD: أبعاد المستند من **الأصل** — :326-327، بينما طبقة `'clean'` تُرستر من أبعاد buffer الخاص بها عبر rasterLayer — :349 + :409-419 (`info.width/height`) ⇒ cleanBuffer بأبعاد مغايرة = طبقة PSD منزاحة بلا أي إنذار.
- **منبع النظيف بلا تحقق**: runtime.ts:467 `cleanBuffer = Buffer.from(result.image);` — نتيجة المزود تُقبل كما هي (نمط `any`!)، ثم :473 `writeFileSync(out, cleanBuffer)` إلى `work/clean/<pageId>.png` + صف طبقة clean — :474-479. egress لاحق: ipc.ts:571 و runtime.ts:806 يقرآن الملف من القرص للتصدير.
- **الحارس موجود عقدياً فقط (غير موصول)**: contracts/cleaning.ts:76-77 `targetWidth/targetHeight // حارس الأبعاد S5-008: النتيجة MUST تطابق`، :93 `width // المستدعي يطابق مع targetWidth/Height`؛ MaskSpec `bbox: BBox // بكسل الصورة المصدر — أبداً إحداثيات واجهة` — :51 + `sourceWidth/Height` — :52-53.

### §4 — جرد maskOps.ts الهندسي (كلها بفضاء بكسل الصورة/القناع)

`MaskBuffer {width,height,data:Uint8Array 0|255}` — :10-15 (الدليل الفضائي: كل الفهرسة `y*m.width+x` مقابل width/height المُنشأة عند الإنشاء):

| الدالة | السطر | التوقيع المختصر | الفضاء (دليل) |
|---|---|---|---|
| createMask | :17-19 | `(width,height)→MaskBuffer` | أبعاد الصورة المصدر (المستدعي ينشئ بأبعاد الصفحة) |
| stampRect | :62-70 | `(m, box:BBox, on)` | بكسل قناع؛ قصّ لحدود m.width/height :63-66 |
| stampPolygon | :91-115 | `(m, polygon:number[][], on)` | scanline even-odd؛ رؤوس ببكسل القناع :93-95 |
| stampCircle/stampStroke/stampEllipse | :27-41/:44-60/:72-88 | — | بكسل قناع (hypot ضد r) |
| magicWand | :118-165 | `(image{w,h,rgba}, seed, tolerance, out)` | بكسل صورة مفكوكة (pngToRgba) |
| morphBox | :204-242 | `(m, radius, dilate)` | مرفولوجيا صندوقية قابلة للفصل؛ دلالات حدود OpenCV (PL3-117) :207-211 |
| applyStrokes | :252-291 | `(base, strokes:MaskStroke[], combine, image?)` | توزيع الأدوات بفضاء بكسل القناع :258-290 |
| maskToPng | :295-307 | `(m)→Uint8Array` | RGBA أبيض + alpha=قيمة القناع، raw w×h :305 |
| pngToRgba | :309-314 | `(png)→{width,height,rgba}` | يستخرج أبعاد حقيقية من sharp :312-313 |
| planInpaintTiles | :390-417 | `(mask, box, maxSide=1800, overlap=160)→InpaintTilePlan[]` | بكسل قناع/صورة؛ step=maxSide-overlap :400، عدّ maskPixels مع قصّ حدود القناع :409، غني-أولاً :415 |
| deriveDetectionPolygon | :528-539 | `(bbox:BBox)→number[][]` | **«ببكسل الصفحة مباشرة (بلا تحويل نسب)»** — التعليق الحرفي :517؛ ثوابت :522-523 |
| مساعدات هندسية | polygonBBox :422-428 · coverageRatio :431-438 · associateRegionsToBubbles :444-464 · extractBubbleRegion :467-513 | — | بكسل صورة (إحداثيات min/max للموجة الفيضانية :483-504) |

**تحذير DEPS**: maskOps.ts:7 يستورد `BBox/SpeechBubble/TextRegion` من `@shared/domain/types` — ملف **مدبوس** (§6).

### §5 — ثوابت inpaintPolicy.ts

`src/main/services/ai/inpaintPolicy.ts:19-25`:
```ts
export const DEFAULT_INPAINT_BUDGET: InpaintBudgetConfig = {
  perPageUsd: 0.5, perTileUsd: 0.04, maxTileSide: 1800,
  tileOverlapPx: 160, minMaskPixelsPerTile: 64,
};
```
تطابق التوقع (0.5/0.04/1800/160 + 64). decideInpaint مع تجميد جزئي — :35-61. المستدعي الإنتاجي الوحيد: runtime.ts:435-439 بقسمة اصطناعية واحدة `[{box: r.bbox, maskPixels: Math.max(1, round(w·h))}]` — runtime.ts:434 (phase-03-reports.md:161) — **ليس planInpaintTiles** (مهجور من مسار الإنتاج).

### §6 — قيود بوابة DEPS (ما يجب أن تتجنبه ملفات Phase-06 الجديدة)

من scripts/p16-gates/gate-lib.ts + deps-ok.ts + v8-source-pin.json:
1. **DEPS_PIN_FILES** (gate-lib.ts:82-88، دبوس git حرفي ضد 0db1552 — deps-ok.ts:40-49 + شجرة نظيفة :36-38): `src/shared/domain/types.ts` · `digits.ts` · `unicode.ts` · `validation.ts` · `src/shared/editor/ballon.ts`.
2. **إغلاق بنيوي**: استيرادات src/shared/domain/** لا تخرج من @shared (deps-ok.ts:64-116).
3. **حارس المحرك**: شجرة typesetting تستورد من domain/editor ⊆ الخمسة المدبوسة حصراً (deps-ok.ts:119-160).
4. **CHANNEL_PIN_FILES** (gate-lib.ts:91-94، CHANNELS-OK — لا لمس): `src/main/services/pipeline/runtime.ts` · `src/main/services/export/exportService.ts`.
5. **AGENT_PIN_PATHS** (gate-lib.ts:97-100): `src/main/services/agent/` · `src/main/services/editor/engineDispatch.ts`.
6. **v8-source-pin.json**: 19 ملفاً ببصمات sha (:8-26: كل typesetting الرئيسية/المشتركة + ملفات domain/editor الخمسة + corpus.json) + additionsPin: `computeEffectsRender.ts`/`computeTextLayout.ts` (:34-38) + CORPUS_FILE (gate-lib.ts:103).
⇒ ملف Phase-06 جديد (مثل `src/shared/cleaning/geometry.ts`) **لا يلمس أياً منها** إن كان ملفاً جديداً خالصاً داخل shared/cleaning.

### §7 — اختبارات تُدبّس سلوك الإحداثيات + توقع الكسر

| ملف | ما يدبّنه |
|---|---|
| tests/unit/hit-test.test.ts (23 it) | hitTest/caretRectAt — خريطة نقرة→موضع منطقي بأرقام مسبار B06 حرفية (فضاء تخطيط غير مكبّر) |
| tests/unit/padding-geometry.test.ts (17 it) | ww/wh/baselineY/pad.left — هندسة padding بفضاء بكسل التخطيط |
| tests/unit/mv-matrix.test.ts (20 حالة) | بصمات sha لـ PNG عبر قناة fx عند 72dpi — حساسة لأي انزياح محرك |
| tests/unit/export.test.ts (5 it) | أبعاد الخرج = أبعاد الأصل: `meta.width.toBe(400)` :51-52 (يدبّن ضمنياً غياب تحجيم في composite) |
| tests/unit/l2-mask-ops.test.ts (16 it) | morphBox دلالات الحدود :90-92 · planInpaintTiles على 4000×2400 بـ(1800,160): كل قسمة ≤1800 :154-161 |
| tests/unit/l2-inpaint-policy.test.ts (5 it) | أرقام DEFAULT_INPAINT_BUDGET (0.12 لثلاث قسمات …) |
| tests/unit/import.test.ts | `p.width===600 && p.height===900` — :55 |
| tests/unit/new16-regressions.test.ts | قراءة zoom لحظة الحدث: تحديد [16,23) لا [2,23) — :622-656 |
| tests/ui/fx-bridge.test.tsx | معادلة موقع الطبقة ×zoom — :194-205 |
| tests/unit/cleaning-model.test.ts + cleaning-contracts.test.ts | عقود P05 (استيراد @shared/cleaning/model|validation و @shared/contracts/cleaning فقط) |

**توقع الكسر عند إضافة src/shared/cleaning/geometry.ts (+ اختباره): صفر — إضافي خالص**. الأدلة: (أ) grep `cleaning/geometry` على المستودع = **0 مطابقة** — لا أحد يستورد مساراً سننشؤه؛ (ب) مستوردو shared/cleaning/* الوحيدون: cleanupStore.ts:25-36 والاختبارين أعلاه؛ (ج) لا اختبار يدبّن عدد ملفات/اختبارات عاماً (grep `1417|107 files|readdirSync` في tests/ = فقط fonts-manifest.test.ts:52 لقائمة خطوط — غير معنيّ)؛ (د) عدادات p20 «stamps 99» داخلية على ذلك الملف نفسه. **شرط البقاء صفراً**: لا تعديل على DEPS_PIN/CHANNEL_PIN/AGENT_PIN/v8-pin (§6)، ولا تصدير من geometry.ts يتطلب react/electron (يبقى @shared نقياً).

### فصل النتائج عن الفرضيات

**نتائج (مقيسة)**: كل §§1-7 أعلاه ب file:line؛ وجود موقعي قسمة /zoom؛ صفر DPR؛ صفر كانفس renderer؛ غياب حارس أبعاد S5-008 في composite():253-257 و runtime.ts:467؛ القيم 0.5/0.04/1800/160/64؛ قوائم الدبابيس؛ صفر مستوردين لمسار geometry.

**فرضيات (تحتاج تحققاً لاحقاً)**: (1) هامش القصّ `| 0` في EditorWorkspace.tsx:212-213 قد يزحزح بكسلاً عند zoom≠1 — قابل للقياس بمسبار ذهبي في P06 لاحقاً (FR: probes display↔image↔provider — acceptance-matrix.md:15 NOT STARTED). (2) انزياح طبقة PSD عند cleanBuffer بأبعاد مغايرة متنبَّع نظرياً من :326-349 — لم أُجرِ تجربة (قراءة فقط). (3) «stamps 99» عدّاد داخلي — استنتاج من رسالة commit 2224b92 دون قراءة كاملة للملف.

**الخطوة التالية المقترحة للوحة**: إنزال `src/shared/cleaning/geometry.ts` كوحدة نقية (تحويلات display↔image↔provider على نمط offsetBridge.ts:47-52 «pure @shared bridge, clamp-never-throw» — التوصية الحرفية phase-03-reports.md:531) + مسبارات ذهبية تُغلق فجوة «subpixel-correct/DPR» (prerequisites-and-dependencies.md:23) — كل ذلك إضافي بلا مسّ الملفات المدبوسة.

— نهاية تقرير P06-E01 (تعديلات: لا شيء · commits: لا شيء · ملفات منشأة: لا شيء).

---

## P06-E02 — 7-Space Coordinate Algebra Design (READ-ONLY; repo untouched @ ff85c8e)

**Legend:** [F]=verified code fact · [D]=design proposal. `model.ts` = src/shared/cleaning/model.ts; `validation.ts` = src/shared/cleaning/validation.ts.

### §1 The seven spaces (model.ts:45 `CoordinateSpace`)

| Space | Origin | Units | Axis | Int/Float | Valid when | Owner |
|---|---|---|---|---|---|---|
| **page** | top-left (0,0) of page's ORIGINAL bitmap | source px (int dims) | x→right, y→down | floats in geometry; ints at bbox/dims | page imported | domain `Page.width/height` (types.ts:49-60), set from sharp metadata (importService.ts:197,216-217; persisted projectService.ts:220-222) |
| **image** | top-left (0,0) of ONE `ImageVersionRef` bitmap | px of that version | x→right, y→down | as page | version bitmap exists on disk | cleaning model (model.ts:50-57 carries own width/height) |
| **display** | top-left of `.page-canvas` div | CSS px | y→down | float always | page open in editor | renderer (EditorWorkspace.tsx:209 sizes div `page.width*zoom`; img :220-221) |
| **canvas** | top-left of canvas backing store | device px = display×dpr | y→down | float in math; int backing store | real `<canvas>` painted (mask UI, future) | renderer canvas layer — **[F] no `<canvas>`/`getContext`/`devicePixelRatio` exists in renderer today; DPR handling = zero (grep: 0 hits)** |
| **zoom** | *not a point space* — scalar of display↔image transform | dimensionless | — | float, clamped **[0.08,4]** (store.ts:447) | viewport live | store (store.ts:46 field, :196 default 0.6, :447 clamp) — adjudicated: stays in union per frozen FR text but modeled as scalar (phase-05-reports.md:335) |
| **crop** | top-left of crop BBox (rect-relative) | source px | y→down | float | a crop/tile plan exists | geometry lib — **[F] `InpaintRequest.crop` is dead today (ai.ts:106, no consumer); tiling precedent `planInpaintTiles` maskOps.ts:390-417 (maxSide=1800, overlap=160, step=maxSide−overlap)** |
| **provider** | provider wire origin (per-provider) | normalized: **percent 0-100** (detection) or provider-native px (inpaint) | y→down | float | inside adapter boundary only, never persisted | adapter — **[F] detection contract is % 0-100, converted once via `Math.round((r/100)*page.width)` (runtime.ts:251-258); MaskSpec.bbox MUST be source px, never UI coords (contracts/cleaning.ts:51); dims guard fields targetWidth/Height (:76-77) + result width/height (:93-94)** |

**page vs image [F]:** today page ≡ image for `lineage:'original'`, `version:0` — page dims come from the imported bitmap itself. They diverge once clean/repair versions with own dims exist: that is exactly the "clean/original/page mismatch would silently misalign all overlays" hazard FR-T5-006 names (requirements-freeze.md:51). `MaskGeometry.sourceWidth/Height` (model.ts:62-63) + `ImageVersionRef.width/height` (model.ts:56-57) are the anchor pair; **persistent masks must be `space:'page'`** (model.ts:64; enforced `PERSISTED_MASK_NOT_PAGE_SPACE` validation.ts:361-363).

### §2 ViewportState [D] — matches actual renderer fields

```ts
export interface ViewportState {
  zoom: number;                 // store.ts:46 (field), :196 (default 0.6), :447 clamp [0.08,4]
  panX: number; panY: number;   // [F] ABSENT in store — pan is CSS scroll of .canvas-scroll
                                //     (styles.css:105 overflow:auto). [D] add fields when pan lands;
                                //     meanwhile pass scrollLeft/scrollTop of the scroll container.
  dpr: number;                  // [F] 1 implicitly — no devicePixelRatio anywhere. [D] window.devicePixelRatio when canvas lands.
  viewportWidth: number; viewportHeight: number; // client box of .canvas-scroll
  imageWidth: number; imageHeight: number;       // dims of the CURRENT ImageVersionRef
}
export const ZOOM_MIN = 0.08, ZOOM_MAX = 4, ZOOM_DEFAULT = 0.6;   // store.ts:196,447
```

### §3 geometry.ts function signatures [D]

| Function | Signature |
|---|---|
| point image↔display | `imageToDisplay(p: Pt, vp: ViewportState): Pt` / `displayToImage(p: Pt, vp: ViewportState): Pt` |
| box image↔display | `imageToDisplayBox(b: BBox, vp): BBox` / `displayToImageBox(b: BBox, vp): BBox` (replaces the two ad-hoc `/zoom` sites EditorWorkspace.tsx:212-213, TextLayerEditable.tsx:445/456) |
| display↔canvas (DPR) | `displayToCanvas(p: Pt, dpr: number): Pt` / `canvasToDisplay(p: Pt, dpr: number): Pt` |
| chained | `imageToCanvasBox(b: BBox, vp): BBox` / `canvasToImageBox(b: BBox, vp): BBox` |
| page↔image | `pageToImage(p: Pt, anchor: ImageVersionRef, tf?: VersionTransform): Pt` — identity iff `lineage:'original' && version===0` (§1 evidence); `imageToPage` mirror. `VersionTransform = { kind:'identity' } \| { kind:'resize', sx, sy } \| { kind:'crop', crop: BBox }` |
| crop-space | `imageToCrop(p: Pt, crop: BBox): Pt` (pure translate `p−crop.xy`) / `cropToImage(p: Pt, crop: BBox): Pt` / `cropBoxToImageBox`, `imageBoxToCropBox` |
| provider (pure part only) | `imageBoxToProviderPercent(b: BBox, w: number, h: number): BBox` / `providerPercentToImageBox(b: BBox, w: number, h: number): BBox` (rounds per §4; mirrors runtime.ts:254-257) |
| tiling plan numbers | `planCropTiles(box: BBox, maxSide = 1800, overlap = 160): BBox[]` — replicates maskOps.ts:400-415 stepping (no mask pixels — that needs the raster, belongs to main) |
| dims policy | `providerDimsCheck(expected: {width;height}, received: {width;height}): { dimsMatch: boolean; issue: null \| 'wrong-dims' }` (feeds `InpaintingResultEntity.dimsMatch` model.ts:169 + `CleanupIssueKind 'wrong-dims'` model.ts:196) |
| zoom stability | `isZoomInvariant(geo: MaskGeometry, vpA: ViewportState, vpB: ViewportState, eps=ROUNDTRIP_EPS_PX): boolean` |
| re-anchor resize | `reAnchorOnResize(geo: MaskGeometry, next: ImageVersionRef, fx: number, fy: number): MaskGeometry` — proportional rescale of bbox+polygon; **MUST receive a NEW ImageVersionRef (new version+contentHash) per model.ts:53 semantics** |
| re-anchor crop | `reAnchorOnCrop(geo: MaskGeometry, next: ImageVersionRef, crop: BBox): MaskGeometry \| null` — translate `(−crop.x,−crop.y)` then clip to `[0,crop.w]×[0,crop.h]`; null ⇒ fully outside (caller rejects, see §5-7) |
| helpers | `bboxFromPolygon(poly: number[][]): BBox` · `polygonFromBBox(b: BBox): number[][]` · `clipBoxToSource(b: BBox, w, h): BBox \| null` · `snapPoint(p): Pt` · `snapBox(b): BBox` · `shoelaceArea(poly): number` |
| guards | `assertValidViewport(vp): void` (zoom finite >0 ≤ZOOM_MAX; dims int >0 ≤12000 — importService.ts:16-18 `maxImageSidePx`) |

`Pt = { x: number; y: number }` local type (domain has no Point — [F] only `BBox` types.ts:22-27). No rotation/shear anywhere in app [F] — scale+translate only.

### §4 Rounding policy + error bounds [D, grounded]

- **ONE rule: round-half-up snap, `snapPixel = (v) => Math.floor(v + 0.5)`**, applied ONLY at the last step (persist/raster); all intermediate math stays float. Equivalent to `Math.round` (JS spec) except −0; choose floor+0.5 for explicitness. Precedent [F]: `Math.round` %→px (runtime.ts:254-257); mask stamping samples pixel centers `y+0.5` (maskOps.ts:97) and uses `floor(x)..ceil(x+w)−1` (maskOps.ts:63-66) — center-sampling convention.
- **Integer invariants:** `sourceWidth/Height`, `ImageVersionRef.width/height`, `paintedPx`, `maskPixels`, `viewportWidth/Height` are ints; polygon verts floats (≤3 decimals precedent `toFixed(3)` maskOps.ts:536).
- **ε definitions [D]:** `SNAP_EPS_PX = 0.5`; `ROUNDTRIP_EPS_PX = 1`. Verified by exhaustive `node -e`: image→display→image worst |err| = **1 px** for any zoom ∈ [0.08,4]; **exactly 0 when zoom (×dpr) is an integer and coordinates are pixel centers** ((x+0.5)·z /z). display↔canvas: exact for integer dpr; ≤1 canvas px fractional.
- **Area bound [D, verified]:** after snap, `|A′ − A·f²| ≤ w·f + h·f + 1` px² (exhaustive check passed for f ∈ {1/3,0.5,0.75,1.25,1.5,1.7,2.5}).

### §5 Invariants (each → one test) [D]

1. `displayToImage(imageToDisplay(p))` ≈ p within 1 px; **exact** for integer zoom (§4).
2. `canvasToDisplay(displayToCanvas(p))` exact for dpr ∈ ℕ; ≤1 px else.
3. `pageToImage` = identity iff anchor is original/v0 with dims == page dims (§1).
4. `cropToImage(imageToCrop(p))` = p **exactly** (pure translate, no snap inside).
5. Zoom/pan stability: mask bbox/polygon in image space byte-identical under any two ViewportStates; `isZoomInvariant` true.
6. Resize: bbox scales by f within 1 px/side; area within `wf+hf+1` px².
7. Crop re-anchor: output within `[0,crop.w]×[0,crop.h]`; fully-outside ⇒ null (never negative dims).
8. No producer returns `w≤0 ∨ h≤0` — reject (aligns `BBOX_NON_POSITIVE` validation.ts:313-315).
9. Degenerate polygon: `|shoelaceArea| < MASK_MIN_POLYGON_AREA_PX (=1, validation.ts:86)` ⇒ reject `POLYGON_DEGENERATE` (validation.ts:344-346).
10. OOB: bbox beyond source ±`BBOX_BOUNDS_EPS_PX (=1, validation.ts:88)` ⇒ `BBOX_OUT_OF_BOUNDS` (validation.ts:317-324); polygon vert outside `[0,srcW]×[0,srcH]` ⇒ `POLYGON_OUT_OF_BOUNDS` (validation.ts:347-354).
11. Provider purity: no function taking `ViewportState` may appear in any provider-space signature (type-level test).
12. `providerDimsCheck` mismatch ⇒ `{dimsMatch:false, issue:'wrong-dims'}`; match ⇒ null issue.
13. Purity: module imports exactly `../domain/types` + `./model` (type-only); outputs structuredClone-safe.
14. Winding agnosticism: CW and CCW same polygon produce identical bbox/area/coverage (evidence §6).

### §6 Edge cases

| Case | Resolution |
|---|---|
| DPR 1.25 | display 4px → canvas 5px exact; reverse snaps ±1 canvas px; snap only at commit [D] |
| zoom → 0 | store clamps to 0.08 [F store.ts:447]; `assertValidViewport` rejects zoom ≤ 0 (guard div-by-0) [D] |
| zoom → ∞ | clamped to 4 [F]; ≥1 no special case |
| pan beyond edges | display→image may yield coords outside image — legal transient; persisted geometry must pass invariant 10; consumers clip [D] |
| crop origin negative (post-crop translate) | clip FIRST to `[0,W]×[0,H]`, then translate; empty ⇒ null + caller rejects with `BBOX_NON_POSITIVE`-family code [D] (verified: `clip({x:-10,y:5,w:20,h:20},{0,0,15,30}) = {0,5,10,20}`) |
| polygon winding | **Does not matter [F]:** `stampPolygon` is even-odd scanline at centers y+0.5 (maskOps.ts:91-115); validation uses `Math.abs` shoelace (validation.ts:337-344) — "CW/CCW ليس فساداً" |
| bbox edge convention | **HALF-OPEN `[x, x+w) × [y, y+h)`** — pixel index range `[floor(x), ceil(x+w)−1]`, matching stampRect (maskOps.ts:63-66) and the `x+w ≤ srcW(+eps)` bound check (validation.ts:317-324, eps=1 admits detector overshoot only) |

### §7 File / import plan [D]

- **Create** `src/shared/cleaning/geometry.ts`: header doc-comment (Arabic, house style per model.ts:1-2); `import type { BBox } from '../domain/types'; import type { CoordinateSpace, ImageVersionRef, MaskGeometry } from './model';` — **nothing else** (no sharp, no node builtins, no validation.ts import; runs in renderer). Local constants: `ZOOM_MIN/ZOOM_MAX/ZOOM_DEFAULT` (store.ts values), `SNAP_EPS_PX=0.5`, `ROUNDTRIP_EPS_PX=1`, `GEOMETRY_BOUNDS_EPS_PX=1` (value-aligned with validation.ts:88 but independently declared — import closure stays 2 files; a test pins `GEOMETRY_BOUNDS_EPS_PX === BBOX_BOUNDS_EPS_PX`).
- **Tests** `src/shared/cleaning/geometry.test.ts` (vitest — `npm test` = `vitest run`, package.json): invariants §5 as 14 `describe` blocks; property loops over zoom grid 0.08…4 and dpr ∈ {1, 1.25, 2, 3}; fixtures reuse polygon forms from maskOps.ts:507-512 and deriveDetectionPolygon (maskOps.ts:528-539).
- **Later consumers (out of Phase-06 scope, noted):** EditorWorkspace.tsx:212-213 + TextLayerEditable.tsx:445/456 swap to `displayToImage`; runtime.ts:253-258 swaps to `providerPercentToImageBox`; `InpaintRequest.crop` (ai.ts:106) revived via `imageBoxToCropBox` or replaced by CleaningInpaintRequest (contracts/cleaning.ts:69-79).
- **No modifications made** — design only; pure-math checks run via `node -e` (no repo files touched).

**Next actions:** E06/E07 implement geometry.ts + tests from §3/§5; coordinate with mask-raster owner (maskOps lives in main — geometry.ts must NOT import it; tiling numbers duplicated deliberately and pinned by a parity test).

---

## P06-E03 REPORT — Provider-Space Discipline + Dimension Guards + Raster-Geometry Bridge (READ-ONLY design)

Convention: **[F]** = verified finding in existing code/docs (file:line quoted) · **[P]** = proposal (nothing modified; pure-math checks via `node -e` only). Repo `/home/z/my-project/fresh-clone-s5p06` @ ff85c8e, clean.

### §1 Constants inventory (quotes)

**[F]** `src/main/services/ai/inpaintPolicy.ts:19-25` — `DEFAULT_INPAINT_BUDGET = { perPageUsd: 0.5, perTileUsd: 0.04, maxTileSide: 1800, tileOverlapPx: 160, minMaskPixelsPerTile: 64 }`; consumed at `pipeline/runtime.ts:435-438` and `editor/engineDispatch.ts:310-311` (re-export).
**[F]** `src/main/services/editor/maskOps.ts:390-395` — `planInpaintTiles(mask, box, maxSide = 1800, overlap = 160)`; step = `maxSide - overlap` (`:400`). **Already a second source of truth for 1800/160** (default params, not the inpaintPolicy constant).
**[F]** `docs/stage-05/references/reference-analysis.md:56` — KŌMA `cloud_cleaning.py`: "**≤1800 px cap, 1400 px segments, 160 px overlap, ≤2 concurrent, 32 MB cap, 429/5xx retry** (P05-D03 §2a)"; adoption row A5 at `:69`; `:38` cites inpaintPolicy 1800/160.
**[F]** `docs/stage-05/providers/provider-capability-matrix.md` dims policies: OpenAI **§2.1/:25,:38** — "3 standards + arbitrary WIDTHxHEIGHT (÷16, 1:3–3:1, ≤3840×2160)", "mask PNG <4 MB, same dims as first image" (:22,:38,:42); Stability **§2.2/:42** — "output fixed at **4 MP**", "auto-resize on dims mismatch", `:98` "output fixed 4 MP ⇒ resize-back needed"; Replicate **§2.3/:46** — flux-fill-dev "image ≤1440×1440", `:84` "downscale guard (page maxSide 1800 > 1440 cap)"; fal **§2.4/:50** — flux-pro/v1/fill "dims must match"; Clipdrop **§2.6/:58** — "output PNG same dims", input ≤16 MP ≤30 MB.
**[F]** Freeze: FR-T5-006 `requirements-freeze.md:51` ("provider inputs never use UI coordinates; dimension validation on every provider response"); S5-008 `:85` — "Dimension guard absent: provider-returned resized image silently misaligns every overlay at export (`exportService.ts:124-128`)".
**[F]** S5-008 site (line drift — freeze cites a stale path/lines): actual file is `src/main/services/export/exportService.ts`; the silent trust is `composite()` `:252-257` — `const base = spec.cleanBuffer ?? spec.originalBuffer; const meta = await sharp(base).metadata(); const w = meta.width ?? 0; const h = meta.height ?? 0;` then text layers rasterized at `w,h` (`:259-264`) — **cleanBuffer dims never compared to originalBuffer/page dims**. Secondary trust: PSD path `:343-355`. Lines 124-128 today are an fxWarnings doc comment.
**[F]** Contracts Phase-05: `contracts/cleaning.ts:48-56` MaskSpec (bbox "بكسل الصورة المصدر — أبداً إحداثيات واجهة", sourceWidth/Height, imageHash, maskVersion); `:76-77` targetWidth/Height "النتيجة MUST تطابق"; `:90-101` result width/height unpacked; `:38` `MaskConversionSpec.dimsMismatch: 'reject' | 'resize-to-image'` (input-side hook already exists); `:44` converter takes `imageDims`.
**[F]** `cleaning/model.ts:45` CoordinateSpace incl. `'provider'`; `:50-57` ImageVersionRef (contentHash+width+height); `:59-65` MaskGeometry with `:64` comment "القناع المثابر يجب أن يكون 'page'"; `:169` `dimsMatch: boolean | null`; `:196` CleanupIssueKind `'wrong-dims'` (review taxonomy).
**[F]** `cleaning/validation.ts:28-69` — the 41-code closed union; `:53` `PERSISTED_MASK_NOT_PAGE_SPACE` (emitted `:361-363` via `validateMaskGeometry(g,{enforcePageSpace:true})`, `:293-365`); `:45` `IMAGE_DIMS_INVALID` = positive-int shape check only (`checkDim :218-222`); `validateInpaintingResultEntity :524-557` type-guards `dimsMatch` boolean|null (`:551-554`) but performs **no semantic comparison** against any target.
**[F]** `maskOps.ts:10-15` MaskBuffer 0/255; `:17-19` createMask; `:62-70` stampRect; `:91-115` stampPolygon (scanline even-odd, image-px); `:295-307` maskToPng (white RGB, **alpha = mask value**, opaque-inside) — all main-only (sharp import `:296`).
**[F]** `ai/providers/mock.ts:59-63` inpaint = identity passthrough + explicit fake warning; `contracts/ai.ts:103-107` legacy InpaintRequest carries no dims; `providerRegistry.ts:40` images-edits pre-declared, not implemented.
**[F]** `providers/provider-validation.md:25` — V2 probe already asserts "dims match the sent image (the S5-008 dimension guard)"; `:56` dims parity recorded in verdict.

Pure-math checks (node -e, verified this session): page 1800×2600 → Zenith tiling (1800/160, step 1640) = **4 tiles incl. two 160-px slivers** `[[0,0,1800,1800],[1640,0,160,1800],[0,1640,1800,960],[1640,1640,160,960]]`; KŌMA-literal (1400/160, step 1240) = **6 uniform tiles**. ÷16 floor: 1800×2600 → **1792×2592**, ratio 0.6914 (≥⅓ OK). flux-fill 1440 cap: scale **0.5538** → 997×1440, upscale-back ×1.8056. Stability 4 MP aspect-fit ≈ **1704×2461**. Overlap band = 11.4% of a 1400-px segment, 8.9% of 1800.

### §2 ProviderDimsPlan + derivation (`src/shared/cleaning/providerSpace.ts`, proposed)

**[P] Constants decision — new shared block, NOT reuse of inpaintPolicy:** shared/ cannot import main/ (direction is main→shared; `inpaintPolicy.ts` itself imports `@shared/editor/ballon`, so it is main-layer). inpaintPolicy fuses budget semantics (USD) with geometry; provider caps (4 MB mask, 1440, 3840×2160, ÷16) live nowhere in-tree. And 1800/160 is **already duplicated** (§1: inpaintPolicy `:22-23` vs maskOps `:393-394`) — a shared block becomes the ONE source; wiring phases later alias `DEFAULT_INPAINT_BUDGET.maxTileSide/tileOverlapPx` and `planInpaintTiles` defaults to it (import direction: `main → @shared/cleaning/providerSpace`; providerSpace imports only `./model`, `../domain/types`, `../contracts/cleaning` types — all shared-internal).

**[P] Shared constants:** `KOMA_MAX_TILE_DIM=1800`, `KOMA_SEGMENT=1400`, `KOMA_OVERLAP_PX=160`, `KOMA_MAX_CONCURRENT=2`, `KOMA_MAX_PAYLOAD_BYTES=32MB` (reference-analysis.md:56/A5:69); `OPENAI_SIZE_MULTIPLE=16`, `OPENAI_MAX={3840,2160}`, `OPENAI_ASPECT_MIN=1/3, MAX=3`, `OPENAI_MASK_MAX_BYTES=4MB`; `FLUX_FILL_MAX_SIDE=1440`; `STABILITY_FIXED_MP=4`; `CLIPDROP_MAX_MP=16`.

**[P] Types (pure, no sharp):**
```ts
type ProviderFamily = 'openai-images'|'stability-edit'|'replicate-mask'|'fal-mask';
interface ProviderDimsPolicy { family; sizeMultiple: number|null; aspect: [min,max]|null;
  maxOutput: {width,height}|null; maxInputSide: number|null; maxMaskBytes: number|null;
  outputDims: 'exact-input'|'fixed-mp'|'expected-after-plan';
  onInputOverflow: 'tile'|'downscale'|'reject'; resizeBack: 'none'|'required'; }
interface ProviderDimsPlan { strategy: 'direct'|'downscale-roundtrip'|'tiled'|'tiled-downscale';
  requestWidth/Height: number;       // what we send (post snap/scale/tile)
  targetWidth/Height: number;        // what caller must end with (== source; S5-008)
  snap: 'none'|'floor-multiple-16';  scale: {num,den}|null;   // exact rational, invertible
  tiles: { box: BBox; requestWidth/Height: number }[];        // boxes in SOURCE-image px
  joinOverlapPx: number; maxConcurrent: number; rationale: string; }
deriveProviderDimsPlan(input: { sourceWidth; sourceHeight; maskPngBytes: number|null; policy }): ProviderDimsPlan
```
**[P] Per-family derivation:** openai-images: snap W,H to floor(÷16) **client-side, image AND mask through the same affine** (deterministic, testable; provider-side resample is opaque — matrix §2.1:25); tile per KŌMA when mask ≥4 MB (matrix :22) or side >1800; ratio/3840×2160 checked, else reject. stability-edit: `outputDims:'fixed-mp'` → strategy always `downscale-roundtrip` with `resizeBack:'required'` (matrix :42,:98). replicate flux-fill: `maxInputSide:1440` → uniform downscale (0.5538 for 1800×2600) + exact upscale-back ×den/num (matrix :46,:84); LaMa models: exact-input. fal: exact-input, optional MP-economizing scale flagged but default off (matrix :50). Clipdrop: exact-input, input ≤16 MP (matrix :58). Tiling: emit KŌMA-literal **1400-px segments with 160-px overlap** (6 uniform tiles vs today's 4-with-slivers — sliver tiles still pass `minMaskPixelsPerTile: 64` only when painted); reassembly joinery = linear feather 0→1 across the 160-px band (main-side composite), max 2 concurrent tiles in flight.

### §3 UI-coords enforcement (provider inputs NEVER display/canvas/zoom coords)

**[F]** Space reconciliation — 'page' vs 'image': `model.ts:64` + `validation.ts:53,361-363` define **'page' as the persistent mask space** = source bitmap pixels of the anchored page version (dims = `ImageVersionRef.width/height`, `model.ts:50-57`); 'image' is the space of a *derived raster* (tile/crop/working image); 'provider' (`model.ts:45`) is the post-derivation request space that must exist **only transiently inside the adapter** (carried by ProviderDimsPlan), never persisted. MaskSpec.bbox "source-image pixels" (contracts :51) == the 'page' anchor; S5-008 overlays align against the page, so the provider path consumes page-space geometry and converts via the explicit invertible transform in the plan.

**[P] Recommended combination (a)+(b)+(c), single choke point each layer:**
- (a) keep type-level: MaskSpec forces sourceWidth/Height+imageHash (contracts :48-56) — a renderer cannot express UI coords without lying about dims.
- (b) `assertImageSpace(spec: MaskSpec, anchor: ImageVersionRef): CleanupValidationIssue[]` in providerSpace.ts — wraps `validateMaskGeometry({...spec-shaped}, { enforcePageSpace: true })` (reuses validation.ts:293-365 verbatim; yields BBOX_*/POLYGON_*/PERSISTED_MASK_NOT_PAGE_SPACE) **plus** two new equality checks: `spec.imageHash === anchor.contentHash` and `spec.sourceWidth/Height === anchor.width/height` (anchoring, FR-T5-006). Called as first line of `InpaintingAdapter.inpaint` (contracts :190-196) — the only door provider traffic has.
- (c) probe-level: `assertDisplayImageConsistency(rect: BBox, viewport: {scale,panX,panY}, imageDims): {ok, driftPx}` — pure round-trip `displayToImage(imageToDisplay(rect))` must equal rect within 0.5 px; wired at the renderer→main IPC boundary in a later phase ("stable under zoom/pan/resize", freeze :51) and re-asserted inside V2 probe fixtures (provider-validation.md:25).

### §4 Response dimension guard

**[P]** `validateProviderResultDims(resultDims: {width,height}, targetDims: {width,height}, policy: ProviderDimsPolicy): { ok: boolean; dimsMatch: boolean; reason: string }` (shared, pure):
- `outputDims:'exact-input'` (OpenAI exact-size path, Replicate LaMa, fal, Clipdrop): ok ⇔ result == target **exactly** — the S5-008 default; any mismatch "would silently misalign every overlay" (freeze :51,:85).
- `'expected-after-plan'` (flux-fill downscale): result must equal `plan.requestWidth/Height` exactly; the deterministic upscale-back (exact rational from §2) then restores target; guard re-invoked on the resized buffer ⇒ dimsMatch.
- `'fixed-mp'` (Stability): ok ⇔ aspect within ±1% of target AND area within [3.5,4.5] MP (exact pixels undocumented — matrix :42); `resizeBack:'required'` executes aspect-fit resize to target, then exact-match re-check.
- Reject path: `ok=false` ⇒ adapter records `InpaintingResultEntity.dimsMatch = false` (model.ts:169 — the field exists with null="لم يُفحص") and emits **one new code `PROVIDER_DIMS_MISMATCH`** appended to the 41-code union (validation.ts:28-69).
- **[F→P] Code justification:** `IMAGE_DIMS_INVALID` (validation.ts:45, used :533-534,:553) means shape-corruptness (non-positive-int), not provider disagreement — reuse would erase the distinction S5-008 itself names; `CleanupIssueKind 'wrong-dims'` (model.ts:196; ISSUE_KINDS validation.ts:121-125) is the **human-review** taxonomy (FR-T5-014), so the mapping is: machine code `PROVIDER_DIMS_MISMATCH` (new, validation layer) → auto-review issue `kind:'wrong-dims', severity:'error'` (existing) → status REVIEW_REQUIRED (model.ts:23). The union's own header ("لا كود خارج القائمة يُصدر أبداً", validation.ts:27) makes this a deliberate freeze amendment — appropriate because Phase 06 owns FR-T5-006.
- **[P] Export-side guard (design now, wire later):** `assertExportBaseDims(spec: { originalDims, cleanDims: {width,height}|null }): { ok, base: 'original'|'clean', reason }` — composite() (exportService.ts:252-265) must take page dims from **originalBuffer** (the page anchor) and hard-fail (or fall back to original + warn) when `cleanDims` ≠ original dims; PSD path (:343-355) calls the same helper. Later phases just call it; S5-008's `124-128` citation is stale (actual :252-257, §1).

### §5 Shared/main layer split — raster-geometry bridge

**[P] shared/cleaning/geometry.ts (pure, raster-agnostic):** `polygonBBox(p): BBox` (promote the private `maskOps.ts:422-428`); `polygonArea(p)` + `polygonCentroid(p)` (shoelace currently inline at validation.ts:337-346 — promote); `clipPolygonToBBox(p, box): number[][]` (Sutherland–Hodgman vs rect — needed to cut polygon masks into KŌMA tiles); `bboxCoverageRatio(p, box): number` — **[F]** existing `coverageRatio` (maskOps.ts:431-438) intersects only the polygon's *bbox*, not the polygon (name overstates precision; keep main version for bubble-association, add exact shared one for masks); `pointInPolygon(p, pt)`; `translatePolygon/scalePolygon(p, dx,dy | num,den)` (the provider-space round-trip affine); `planTileGeometry(box, {segment, overlap, cap}): BBox[]` (§2 tiling core).
**[P] main-only (sharp/Buffer):** `rasterizeMaskGeometry(g: MaskGeometry): MaskBuffer` (createMask `maskOps.ts:17-19` + stampRect `:62-70` / stampPolygon `:91-115` — image-px space preserved); `maskToPng :295-307`; `resizeMaskNearest(m, w, h): MaskBuffer` (nearest-neighbor — mask never bilinear); PNG encode/decode; tile reassembly feather-composite.
**[P] Anchoring chain (FR-T5-006):** `MaskGeometry + ImageVersionRef` (model.ts:50-65) → `assertImageSpace` (§3b) → main builds `MaskSpec` (contracts :48-56: rasterPng ← MaskAsset.path read, polygon, bbox, sourceWidth/Height ← ImageVersionRef, imageHash ← contentHash, maskVersion ← MaskVersion.version) → main asserts `rasterPng dims == sourceWidth/Height` → `deriveProviderDimsPlan` (§2) → adapter `MaskConverter.convert` (contracts :43-45, imageDims = requestWidth/Height) → send → `validateProviderResultDims` (§4). Signatures for both layers as above; `planInpaintTiles` (maskOps.ts:390-417) survives for the main raster path but its constants/tile math delegate to `planTileGeometry`.

### §6 Policy decision list (reject / resize / tile — with citations)

| # | Decision | Citation |
|---|---|---|
| D1 | Exact match required by default on every provider response | S5-008 freeze:85; FR-T5-006 freeze:51; contracts cleaning.ts:76-77 |
| D2 | OpenAI ÷16 snap done client-side on image+mask (same affine), not provider-side | matrix §2.1:25,§1:22; S5-008 determinism |
| D3 | Mask ≥4 MB (OpenAI/Azure) ⇒ KŌMA tiling, never send oversize | matrix :22,:42; reference-analysis:56 |
| D4 | Stability fixed-4 MP ⇒ aspect-only acceptance + mandatory resize-back | matrix §2.2:42, §4:98 |
| D5 | flux-fill ≤1440 ⇒ uniform downscale round-trip (0.5538 @1800×2600) | matrix §2.3:46, §3:84 |
| D6 | fal flux-pro-fill: exact dims; no default downscale | matrix §2.4:50 |
| D7 | Clipdrop/LaMa: exact-input, reject on mismatch | matrix §2.6:58, §2.3:46 |
| D8 | Tiling = 1800 cap / 1400 segments / 160 overlap / ≤2 concurrent / 32 MB; constants live once in shared providerSpace; main aliases later (main→shared only) | reference-analysis:56,:69; dedup of inpaintPolicy.ts:22-23 vs maskOps.ts:393-394 |
| D9 | Adapter entry asserts page-space + hash/dims anchor (enforcePageSpace:true) | model.ts:64; validation.ts:53,361-363; FR-T5-006 freeze:51 |
| D10 | New code PROVIDER_DIMS_MISMATCH + existing review kind 'wrong-dims'; dimsMatch=false on reject | validation.ts:27-69; model.ts:169,196 |
| D11 | Export guard takes dims from originalBuffer; cleanBuffer mismatch ⇒ fail/fallback (design now, wire later) | exportService.ts:252-265,343-355; S5-008 freeze:85 |
| D12 | 'provider' CoordinateSpace is adapter-transient only, never persisted | model.ts:45; contracts :190-196 |

**Next actions (for implementing agents):** Phase-06 impl creates `shared/cleaning/providerSpace.ts` + `shared/cleaning/geometry.ts` per §2/§5; amend validation.ts union with `PROVIDER_DIMS_MISMATCH`; wire `assertImageSpace` at adapter entry and `validateProviderResultDims` at every result decode; later wiring phase fixes exportService composite with `assertExportBaseDims`; V2 probe gains display/image round-trip fixture. No files were modified by this agent.

---

## P06-E04 — Golden-Probe Methodology for Coordinate Alignment (Row 6) — DESIGN, READ-ONLY

**Repo:** `fresh-clone-s5p06` @ `ff85c8e`, clean · Row 6 = "Coordinate mapping sound — golden alignment probes display↔image↔provider" (acceptance-matrix.md:15); Row 5 verification = "coordinate-space tests (zoom/pan/resize/crop/export alignment)" (:14). Evidence artifacts planned: `docs/stage-05/masks/mask-geometry.md` + `masks/coordinate-system.md` — **both absent today** (docs/stage-05/ has no `masks/`).

### FINDINGS (facts, cited — not proposals)

- **F1.** No coordinate-transform code exists anywhere: `rg toDisplay|toImage|displayToImage|spaceToSpace|geometryProbe src/ tests/` → zero hits. The 7 spaces are types only (model.ts:45); `MaskGeometry` (model.ts:59-65), `ImageVersionRef` (model.ts:50-57), `MaskSpec.bbox` "source-image pixels, never UI coords" (contracts/cleaning.ts:48-56), `targetWidth/Height` dims guard (contracts/cleaning.ts:76-78, 90-101). Phase 06 must build the transform module; this design defines its test-side golden contract **first** (test-first, matching how gen-visual-golden.mjs + golden.json pre-exist as the lock).
- **F2.** Renderer `zoom` is UI-only state (store.ts:43-46, default 0.6 at :196, clamped [0.08, 4] at :446-447); zoom steps are ×1.2 / ÷1.2 (EditorWorkspace.tsx:91-93). **No pan state, no dpr handling exists yet** — viewport type is a design gap the probe harness must pin.
- **F3.** Tiling constants already frozen: `planInpaintTiles(mask, box, maxSide=1800, overlap=160)` (maskOps.ts:390-404; corpus golden.json:183-187 webtoon 800×2400 expects ≥2 tiles).
- **F4.** Validation already ships a named snap-style eps precedent: `BBOX_BOUNDS_EPS_PX = 1` (validation.ts:87-88) applied at validation.ts:316-323 — tolerance constants must be exported+named, never magic numbers.
- **F5.** Phase-05 house test style: Arabic `describe`/`it` names, assertions by classified codes not strings (`codes()` helper, cleaning-model.test.ts:11-13), numbered negatives (سالب 1/2/3, :93-107); contracts test freezes source imports by reading the file (cleaning-contracts.test.ts:16-29).
- **F6.** `tests/helpers/` exists with exactly one module (`context.ts`) — visual-regression.test.ts:52 already imports from it. Harness belongs at `tests/helpers/geometryProbes.ts`.

### §1 House patterns to reuse (file:line)

| Pattern | Cite | What we take |
|---|---|---|
| Golden JSON shape: `{version, generatedAt(fixed stamp), cases:{key:{…}}}` | golden.json:1-4; visual-regression.test.ts:126-130 | geometry golden file skeleton |
| Fixed stamp, no live clock; test pins it verbatim | visual-regression.test.ts:57-58 + :324; gen-visual-golden.mjs:47 | `GENERATED_AT` const mirrored in test+generator |
| Determinism ×2 **before** golden compare | visual-regression.test.ts:332-344; generator refuses to write on drift, gen-visual-golden.mjs:155-165 | every probe family: two-pass bit-identical check gates the golden diff |
| Generator mirrors test selection bit-for-bit + key-order lock `JSON.stringify(keys)` | test :77-79,:326-328 ≡ gen :50-51 | case-id selection regex/ids duplicated; ordering asserted |
| Version pins force legit regeneration | test :320-324 (`corpus.version` 9, `ENGINE_VERSION`) | pin `CLEANUP_MODEL_VERSION` 'clean:v1' (model.ts:5) + new transform-module version const |
| Structural scan → `violations: string[]` → `expect([])` full dump | visual-regression.test.ts:182-230 | probe verdict aggregation shape |
| Real mask rasters built in-test (`createMask`+`stampRect`+`maskToPng`) | cleanup-persistence-roundtrip.test.ts:44-49, :89 | raster probes need **zero committed PNGs** |
| Seeded deterministic owned corpus | gen-corpus.mjs:1-4; context.ts:38-39 (`generateSamplePage(600,900,seed)`) | LCG stress-case precedent |
| Import-frozen purity test | cleaning-contracts.test.ts:16-29 | transform module must import only `./model` — same freeze test |
| Cached battery (one expensive setup) | visual-regression.test.ts:248-312 | optional; transforms are cheap |

### §2 Fixture schema + generation strategy

**Decision: NO committed binary PNGs for pure transforms.** Rationale (F1, F6): display↔image↔provider algebra is double arithmetic; visual-regression needed PNGs only for raster fingerprints. One in-test raster (maskOps) covers the raster-dims probe. Golden = `tests/fixtures/geometry/golden.json`, pure JSON:

```json
{ "version": 1, "generatedAt": "P06 fixed-stamp: deterministic regeneration (no live clock)",
  "modelVersion": "clean:v1", "transformVersion": "coord:v1",
  "seed": 20261109, "lcg": { "mulberry32": [1814248701, 2654435761, 1, 0] },
  "stressCount": 200,
  "cases": {
    "H-01": {
      "op": "zoom|pan|resize|crop|export|provider-tile|provider-dims|identity",
      "spaces": ["image", "display"],
      "viewport": { "zoom": 2, "panX": 40, "panY": -17, "dpr": 1, "canvasW": 800, "canvasH": 600 },
      "source": { "width": 1200, "height": 1800, "contentHash": "…" },
      "input":  { "bbox": {"x":20,"y":30,"w":200,"h":150}, "polygon": [[..]] | null },
      "expected": { "display": { "bbox": …, "polygon": … | null }, "provider": { "bbox": … } },
      "tolerance": "exact | math | snap-1px", "chain": 1
    },
    "S-0001": { …same shape, LCG-generated… } }
}
```

- **Hand cases (H-01..H-~24):** identity; integer zoom {2,3,4}; store default 0.6; ×1.2^n chains (F2); dpr {1,1.25,1.5,2,3}; origin-corner & full-page bbox; 3–8-vertex polygons; crop at bbox edges (eps boundary, F4); webtoon 800×2400 tiling; ≤1280 downscale case; negative pan.
- **Stress cases (S-0001..S-0200):** seeded mulberry32 LCG, fixed seed 20261109, constants in-file; zoom log-sampled in [0.08,4] (F2 clamp), pan ∈ [−srcW, srcW], polygon vertices quantized to 0.01px.
- **Generator:** `scripts/gen-geometry-golden.mjs` mirroring gen-visual-golden.mjs structure — but pure-math: imports the transform module via the esbuild-stdin trick (gen-visual-golden.mjs:83-153) only if needed; simpler path is direct `vitest --mode golden-update` — **recommend the standalone script** (house precedent, F/§1) with internal pass1≡pass2 refusal (gen:155-165). Expected values serialized **rounded to 9 decimals** (see §4).
- **Byte-identical in CI:** keyed map, fixed stamp, LCG constants duplicated verbatim, key-order assertion at test time, rounding kills JSON-repr divergence across Node/Windows.

### §3 Harness API — `tests/helpers/geometryProbes.ts` (follows `tests/helpers/context.ts` location, F6)

```ts
export interface Viewport { zoom: number; panX: number; panY: number; dpr: number; canvasW: number; canvasH: number }
export interface Rect { x: number; y: number; w: number; h: number }
export type Geom = { bbox: Rect; polygon: number[][] | null };

export interface ProbeVerdict {          // structural-scan pattern, §1
  probe: string; caseId: string; op: string;
  spaces: CoordinateSpace[]; chain: number;
  tolerance: { kind: 'exact' | 'math' | 'snap-1px'; epsAbs: number; epsRel: number };
  maxAbsErr: number; maxRelErr: number; ok: boolean; violations: string[];
}

export function probeRoundTrip(a: CoordinateSpace, b: CoordinateSpace, g: Geom, vp: Viewport): ProbeVerdict;
//   toA(toB(g)) ≡ g under tolerance by op class; chain=2
export function probeOneWay(from: CoordinateSpace, to: CoordinateSpace, g: Geom, vp: Viewport): { value: Geom; verdict: ProbeVerdict };
export function probeProviderNeverUi(imageCase: Geom, displayCase: Geom, vp: Viewport): ProbeVerdict;
//   provider input derived from imageCase must be byte-identical whatever displayCase/vp is fed — row-6 core
export function probeStabilityUnderViewport(g: Geom, viewports: readonly Viewport[]): ProbeVerdict;
//   image-space anchor invariant across every vp (FR-T5-006 "stable under zoom/pan")
export function probeResizeReanchor(src: {width;height}, dst: {width;height}, g: Geom): ProbeVerdict; // + ImageVersionRef re-anchor
export function probeCropReanchor(crop: Rect, g: Geom, src: {width;height}): ProbeVerdict;           // translate+clip, loud reject on empty
export function probeProviderTiling(g: Geom, src: {width;height}, maxSide = 1800, overlap = 160): ProbeVerdict; // F3 constants
export function probeDimsGuard(target: {width;height}, result: {width;height}): ProbeVerdict;        // contracts/cleaning.ts:76-93
export function assertProbeVerdict(v: ProbeVerdict): void;   // throws with FULL violations dump (no first-only)
export function assertGoldenCase(golden: GoldenGeom, caseId: string, actual: Geom): void; // tolerance-rule dispatch
export const GEOMETRY_EPS = { mathAbs: 2e-9, mathRel: 1e-9, perChainHop: 1e-9, snapPx: 1 } as const; // F4 named-const precedent
```

Harness imports the **future** `src/shared/cleaning/coordinates.ts` directly (real-engine import precedent, visual-regression.test.ts:47-48) so regressions break golden loudly; an import-freeze test (§1, cleaning-contracts style) constrains it to `./model` + `../domain/types` only.

### §4 Tolerance rules — math vs snap, precisely

- **Exact (no ε):** integer zoom k, dpr=1, integer pan ⇒ affine `x' = k·x + t` with all-integer k,t·x; assert `===`. Strongest probe — catches accidental float rounding in what must stay exact. Hand cases only.
- **Math ε (pure transforms, pre-snap):** doubles: ulp at 10⁴px ≈ 1.8e-12; a ≤4-op affine hop ≈ 4 ulp ≈ 7e-12. Serialization rounding to 9 decimals adds ≤5e-10. **ε_math = 2e-9 absolute + 1e-9 relative** (≈280× headroom over the 7e-12 bound; 5×10⁵× smaller than 1px — cannot mask a real bug). **Per chain length k: ε(k) = (k+1)·1e-9 abs** (k hops + serialization); round-trips are k=2 ⇒ 3e-9. Justification is mechanical, not eyeballed.
- **Snap ε (post-snapping only):** pixel snapping introduces ±1px **by design**. Rule: output must be `Number.isInteger` AND `|a − expected_snapped| ≤ 1` AND expected_snapped comes from the golden (so a snap-policy change — floor vs round-half-up vs round-half-even — breaks the golden loudly and forces intentional regeneration). Snap probes never mix with math probes in one verdict (`tolerance.kind` separates them). `BBOX_BOUNDS_EPS_PX=1` (F4) stays the validation-layer precedent.
- **Dims/tiling:** exact integers (tile offsets, targetWidth/Height — these are counts, never floats).

### §5 Probe catalog (3 families, 21 probes — target 15-25 ✓)

| # | Probe | Spaces | Op | Assertion | Fixture |
|---|---|---|---|---|---|
| A1 | `rt-identity` | image↔display | identity | exact both ways | H |
| A2 | `rt-integer-zoom-pan` | image↔display | zoom+pan | exact (===), k∈{2,3,4} | H |
| A3 | `rt-fractional-zoom` | image↔display | zoom 0.6 & ×1.2ⁿ | math ε(2) | H |
| A4 | `rt-dpr` | display↔canvas | dpr {1.25,1.5,2,3} | math ε(2); CSS-vs-device px separated | H |
| A5 | `rt-stress-200` | image↔display | zoom+pan+dpr | `toImage∘toDisplay ≡ id`, ε(2), 200 LCG vp's | S |
| A6 | `viewport-stability-anchor` | image↔display | pan/zoom vary | image-space Geom unchanged ∀ vp (probeStabilityUnderViewport) | H+S |
| A7 | `zoom-domain-clamp` | display | zoom domain | accepts [0.08,4] (store.ts:447); beyond ⇒ loud classified reject | H |
| B1 | `provider-never-ui` | image↔provider vs display | provider | MaskSpec from imageCase **byte-identical** ∀ displayCase/vp (probeProviderNeverUi) — ROW-6 CORE | H+S |
| B2 | `provider-dims-guard` | image↔provider | provider | target W/H ≡ imageVersion dims; mismatched result ⇒ `dimsMatch:false` (contracts:76-101) | H |
| B3 | `provider-tiling` | image↔provider | provider-tile | 800×2400 → ≥2 tiles, side ≤1800, overlap 160, all tile bboxes image-space, union ⊇ bbox (maskOps:390-404; corpus golden:183-187) | H |
| B4 | `provider-mask-raster-dims` | image↔provider | provider | in-test maskOps raster at sourceWidth/Height, never canvas dims (roundtrip-test:44-49 pattern) | in-test |
| B5 | `provider-tile-roundtrip` | provider↔image | provider-tile | tile-local → image exact (integer offsets) | H |
| B6 | `provider-downscale` | image↔provider | resize | ≤1280 ÷16-multiple mapping + back-scale, math ε then snap-1px on final | H |
| C1 | `page-image-relation` | page↔image | identity/offset | pinned: identity OR frozen documented offset — golden decides, no silent drift | H |
| C2 | `crop-reanchor` | crop↔image | crop | bbox translate+clip, vertices covariant, empty ⇒ loud reject | H+S |
| C3 | `export-alignment` | image↔export | export | bbox scales by s=outW/srcW; snap-1px post-snap only | H+S |
| C4 | `resize-reanchor` | image↔image' | resize | bbox/polygon rescaled + re-anchored to new ImageVersionRef {contentHash,w,h} (model.ts:50-57) | H+S |
| C5 | `crop-then-export` | crop↔export | chain | combined chain=2 ⇒ ε(3) | H |
| C6 | `polygon-vertex-covariance` | all | any | every 3-8 vertices round-trip within same ε as bbox center | H+S |
| X1 | `golden-self-lock` | — | — | key-set ≡ derived, ordering, version pins, stamp (§1 pattern) | meta |

Plus one import-freeze `it` (contracts-style) for the transform module = 22 `it` blocks across ~3 files (`tests/unit/coordinate-golden.test.ts` families A/C, `tests/unit/provider-coordinate-probes.test.ts` family B, or one file — recommend **one file per family** for failure-domain clarity).

### §6 CI determinism guarantees

1. **No `Date.now`/`Math.random`:** fixed stamp string (§1 cite) + mulberry32 with in-file constants `[1814248701, 2654435761, 1, 0]`, seed 20261109 — identical in generator and helper (bit-mirror enforced by key-order + count assertions).
2. **Two-pass refusal:** generator throws on pass1≠pass2 before writing (gen-visual-golden.mjs:155-165 pattern); test-side determinism `it` runs the same double-pass (visual-regression.test.ts:332).
3. **Ordering-independent:** keyed-map golden; iteration order asserted once (JSON.stringify keys ≡ derived); probes are pure functions, zero shared mutable state; no cross-file coupling.
4. **Fast:** pure arithmetic — 200 stress cases ≪ 1s; single sharp raster (B4) ~0.3s (l2-golden-corpus precedent). Family total < 5s budget. Fits existing vitest.config.ts (`include tests/**/*.test.{ts,tsx}`, node env, threads pool, fileParallelism:false) — **zero new deps** (vitest + node:crypto only).
5. **Windows parity (row 28):** IEEE-754 doubles are bit-identical cross-platform; 9-decimal serialization removes JSON-repr risk; no fonts/rasters in math families ⇒ green on Windows runner by construction.
6. **Version pins:** `modelVersion` ≡ `CLEANUP_MODEL_VERSION` and `transformVersion` ≡ module const — any legit semantic change forces deliberate regeneration, exactly like ENGINE_VERSION (visual-regression.test.ts:320-324).

### §7 Complementarity vs visual-regression goldens (one paragraph)

Visual-regression goldens (svgSha256/rasterSha256, visual-regression.test.ts:347-385) lock **rendered pixels** and fire on any raster drift, but they cannot isolate *why* — and they are blind to compensating errors (e.g., display-mapping and inverse-mapping both wrong in opposite directions renders identically at zoom=1 yet misaligns at zoom=2.67/dpr=2; or a provider receiving UI coordinates that coincidentally equals image coordinates at display scale 1). Geometry goldens lock the **coordinate algebra as numbers** across the exact row-6 triangle display↔image↔provider with per-chain ε discipline — they catch mapping bugs pixels can't isolate, at zero raster cost. Conversely, geometry green + visual red proves the fault is rendering, not mapping — the two families bisect the failure domain. Row 5 (coordinate-space tests) is this math layer; row 25 (visual corpus) is the pixel layer; **row 6 probes are the bridge proving both layers describe the same physical ink region.**

**Next actions (for Phase-06 implementation agents, not me):** (1) land `src/shared/cleaning/coordinates.ts` (pure, imports `./model` only) exporting the transform functions + `coord:v1` version const + snap policy; (2) land `scripts/gen-geometry-golden.mjs` + `tests/fixtures/geometry/golden.json` (hand H-01..~24 + S-0001..0200); (3) land `tests/helpers/geometryProbes.ts` + the ~3 test files per §5; (4) write `docs/stage-05/masks/mask-geometry.md` + `coordinate-system.md` citing this catalog. **No files were modified by P06-E04.**

---

## P06-E05 REPORT — Test Plan · Gate Analysis · Adversarial Pre-Mortem (READ-ONLY; nothing modified)

Repo verified: `stage-5/ai-cleaning-redrawing` @ `ff85c8e`, work tree clean. Gates replayed live during this session: **ALL-GATES-OK 6/6**. Findings = **F**; proposals = **P**.

### §1 Six-gate machinery (scripts/p16-gates/)

Runner `all-gates.sh:15-22` executes 6 gates in order (frozen→deps→channels→agent→v8-shift→determinism), `cd` to tree root (:13), exit 0 iff all OK (:60-66); each gate via `npx tsx`.

| Gate | What it checks | Path scope (file:line) | Our new paths (`src/shared/cleaning/geometry.ts`, `providerSpace.ts`, `tests/unit/*`, `tests/fixtures/cleaning/`, `docs/stage-05/masks/`) |
|---|---|---|---|
| **FROZEN** | Zero unauthorized changes in typesetting trees, work tree **and** merged since baseline `0db1552` | scope `FROZEN_PATHS` gate-lib.ts:37-40 (`src/main/services/typesetting/`, `src/shared/typesetting/`); allowed adds gate-lib.ts:45-48 (computeTextLayout/computeEffectsRender only); allowed mods gate-lib.ts:70-79 (fontRegistry/layout/model/bubbleShape/effectPad/shaping); enforcement frozen.ts:71-82 (wt), :86-106 (merged) | **BLIND** — cleaning not in scope |
| **DEPS** | (1) bit-pin of 5 domain files; (2) transitive import closure of `src/shared/domain/*.ts` cannot escape `@shared`; (3) typesetting engine imports from `@shared/domain\|editor` ⊆ pinned 5 | `DEPS_PIN_FILES` gate-lib.ts:82-88 (`domain/{types,digits,unicode,validation}.ts`, `editor/ballon.ts`); pin deps-ok.ts:36-49; closure BFS deps-ok.ts:64-116; engine guard deps-ok.ts:119-160 | **BLIND** (new files never enter closure — seeds are domain files only). Constraint: geometry.ts must not require edits to the 5 pinned files |
| **CHANNELS** | runtime.ts mod-window (P18/ADR-0019); **exportService.ts strict bit-pin**; new-channel bridge registration (contracts/ipc.ts + main/ipc.ts + preload.ts) only if bridge touched | `CHANNEL_PIN_FILES` gate-lib.ts:91-94; window channels-ok.ts:43-45; strict pin channels-ok.ts:93-104 (`diff --quiet 0db1552..HEAD`); bridge files channels-ok.ts:109-142 | **BLIND** — ⚠ but any Phase-06 edit to `exportService.ts` (S5-008 guard wiring) ⇒ **CHANNELS-FAIL**. Guard must stay pure in `providerSpace.ts`; wiring into export needs a documented relock window |
| **AGENT** | agent path zero-change; zenithAgent.ts sole mod-window (P18), file-level merged comparison (P19 fix) | `AGENT_PIN_PATHS` gate-lib.ts:97-100 (`services/agent/`, `engineDispatch.ts`); window agent-ok.ts:44-46; merged rows agent-ok.ts:83-99 | **BLIND** |
| **V8-ZERO-SHIFT** | (a) source pin: sha256 composite over **19 files** (both typesetting trees + 5 DEPS + corpus.json) vs `v8-source-pin.json`; (b) behavior digest: v8-digest-core.ts replays the typography-corpus battery (116 entries, t1=25/t2=35/t3=56) → 4286B/sha `116d7650…`; (c) additions pin over the 2 allowed adds | file list v8-shift.ts:50-60 (ls-tree @ baseline); pin check :75-123; behavior pin `V8_BEHAVIOR_PIN` gate-lib.ts:31-34, checks v8-shift.ts:151-168; additions pin :204-261 | **BLIND** — new files aren't in the 19-file pin, the additions pin, or the corpus path |
| **DETERMINISM** | (a) corpus digest in 2 separate node processes, bit-identical; (b) vitest wing ×2, JSON normalized (time fields stripped, arrays sorted), bit-identical | cross-process determinism.ts:122-142; `DEFAULT_WING` determinism.ts:33-37 = typography-corpus + bidi-l2-invariant + text-layout-channel; `--tests` extension :39-46 | **BLIND by default** — new cleaning tests are NOT in the wing. P: extend at landing via `--tests tests/unit/cleaning-geometry.test.ts,…` (central-driver authority, NEW-16-F05-01 precedent) |

**Verdict:** all 6 gates police typesetting/domain-pins/channel/agent paths only. Phase-06 quality enforcement rests entirely on tsc (both configs), eslint, and the vitest include — not the gates. The single gate-relevant hazard is `exportService.ts` (strict pin, S5-008 wiring deferred).

### §2 Toolchain invocation facts (F)

- `test` = `vitest run` (package.json:15). Include **`tests/**/*.test.{ts,tsx}`** (vitest.config.ts:15) — new test files auto-join, zero config change. Env node, pool threads, `fileParallelism:false`, timeouts 30s/90s (vitest.config.ts:16-22). Aliases `@shared/@main/@renderer` (vitest.config.ts:8-12).
- `typecheck` = `tsc -p tsconfig.node.json --noEmit && tsc -p tsconfig.web.json --noEmit` (package.json:11). **node** covers `src/main/**`, `src/shared/**`, `tests/unit/**/*.ts`, `tests/integration/**/*.ts` (tsconfig.node.json:25); **web** covers `src/renderer/**`, `src/shared/**`, `tests/ui/**` (tsconfig.web.json:24). ⇒ `src/shared/cleaning/**` is compiled by **BOTH** (must be lib-agnostic: no `node:` imports, no DOM-only types — precedent model.ts:3 imports types only); new unit/integration tests must be **`.ts`** (the 3 existing `tests/unit/*.tsx` are typed by *neither* config — a known blind spot to avoid).
- `lint` = `eslint .` (package.json:12), flat config (eslint.config.js:5-15); ignores only dist/release/node_modules/coverage/tests/tmp (:6); `no-explicit-any`=warn, unused-vars=error. Baseline 0 err/213 warn — new code should add 0 errors and ~0 warns.
- `build` = esbuild, 3 entry bundles `src/main/main.ts`, `src/main/preload.ts`, `src/renderer/main.tsx` (scripts/build.mjs:14-54) — additive unreferenced files change nothing.
- No test pins total file/test counts (grep for 1417/107 across tests/ = 0 matches) — Phase-06 needs no count/version-assert updates (no schema change ⇒ no font-profiles-style stamp bump).

### §3 House test style guide (from the 4 Phase-05 files — F)

1. **Header**: 2–6 Arabic comment lines = module purpose + `STAGE 05 · PHASE 06` + FR IDs (cleaning-model.test.ts:1-3).
2. **Imports**: vitest primitives first; SUT via `@shared/...` alias (cleaning-model.test.ts:4-8); node built-ins + `better-sqlite3` only in integration.
3. **Naming**: `describe` in Arabic with colon topic (`نموذج التنظيف: …`); `it` = **kebab-English label + Arabic clause** (`cleanup-statuses-frozen: القائمة التسعة…`). Phase-06 continues this (e.g. `geometry-zoom-anchor: …`).
4. **Assertions**: freeze literal tables with `toEqual` on exact arrays/objects (cleaning-model.test.ts:17-37); exhaustive loops over the frozen table with per-item `expect(x, label)` (cleaning-contracts.test.ts:136); negatives assert **classified codes, never messages**: `toContainEqual({ code, field })` (cleaning-model.test.ts:97,102,107).
5. **Helpers**: local `codes()` extractor (cleaning-model.test.ts:11-13); factory functions `makeMeta()/withBrokenAxis()` (cleaning-contracts.test.ts:57-131); shared integration helpers `makeContext/makeProjectWithPages` (tests/helpers/context.ts:20,27).
6. **Positive-control discipline**: any regex/guard test must first prove the pattern fires (roundtrip :246-249: `BASE64_RUN.test('A'.repeat(600))===true`, `.repeat(511)===false`).
7. **Type-level proofs**: array saturating a union so drift fails tsc (cleaning-contracts.test.ts:36-45, 148-155) — apply to the 7-space union (model.ts:45).
8. **Source-freeze test**: read SUT source, pin import specifiers (cleaning-contracts.test.ts:16-29) — apply to geometry.ts/providerSpace.ts import discipline.
9. **Integration shape**: tmpdir + real services + one **dense `it()` per acceptance case**, numbered stage comments `(1)…(5)`, `finally` DB close, negatives `toThrow(/LOUD_CODE/)` + bytes-unchanged rollback proof (roundtrip :194-210), snapshot JSON string equality (:176).
10. **Fixtures**: JSON via `readFileSync`+`JSON.parse` with `process.cwd()`-rooted path (visual-regression.test.ts:55; l2-golden-corpus.test.ts:20) — keeps fixture outside the tsc program; `golden.version`/`generatedAt` pinned (:323-325).

### §4 Test matrix → file layout → census (P)

Matrix = 7 spaces (model.ts:45) × ops {zoom, pan, resize, crop, export, provider-derivation}. 42 cells; loops per house style collapse them into ~36 `it()` blocks across 4 files + 1 fixture (Phase-05 = 22; same magnitude, justified by 7-space breadth).

| File (new) | ~it() | Covers (matrix cells) |
|---|---|---|
| `tests/unit/cleaning-geometry.test.ts` | ~19 | spaces-lattice frozen (type-saturation of 7-space union); identity per space; page↔image anchor @ version 0; image↔display @ zoom=1/pan=0; display↔canvas DPR {1, 1.25, 2}; zoom-to-top-left vs zoom-around-cursor anchor invariant; zoom clamp 0.08–4 + NaN guard (parity store.ts:447); fractional zoom 0.6 round-trip policy; pan∘zoom composition order; crop→image / image→crop sign both directions; crop+zoom+pan associativity; resize re-anchor; re-anchor after `ImageVersionRef` bump (old sourceWidth ⇒ flagged, never silently rescaled); bbox edge policy vs `stampRect` ceil-inclusive (maskOps.ts:62-66) + `BBOX_BOUNDS_EPS_PX=1` (validation.ts:88); polygon linear transform (winding preserved, shoelace × sx·sy); degenerate-after-downscale (`MASK_MIN_POLYGON_AREA_PX=1`); extremes 1e-6/100× round-trip; non-finite rejection; zero/negative dims; huge-dims safety |
| `tests/unit/cleaning-provider-space.test.ts` | ~11 | provider dims policy (÷16 grid, ≤3840×2160 per provider-capability-matrix); non-integer ÷16 rounding pinned; provider↔image exact rational scale-back; provider frame never receives UI coords (display-origin values rejected); **S5-008 dims guard**: response≠request ⇒ reject (`dimsMismatch:'reject'\|'resize-to-image'` contracts/cleaning.ts:38); equal-dims identity pass; non-positive/NaN dims reject; `maskMustMatchImageDims` (contracts/cleaning.ts:122); `outputDimsPolicy`/`maxOutputDims` (:131-132); aspect-distortion detection; crop sub-rect derivation without crop-origin leak; `dimsMatch` tri-state set true/false, never left `null` (model.ts:169) |
| `tests/unit/golden-alignment-probes.test.ts` | ~8 | reads `tests/fixtures/cleaning/geometry-golden.json` (~25 rows): golden schema/version pin; derived keys ≡ golden keys in order; display↔image probes (0.6 zoom, 1.25 DPR, pan offsets); image↔provider probes; **export alignment probes** (image bbox ≡ export frame ≡ page frame); composite display→image→provider single golden numbers; adversarial sentinel rows (y-flip-breaking, right/bottom off-by-one boundary); double-compute determinism |
| `tests/integration/cleaning-geometry-raster.test.ts` | ~4 | real `maskOps` cross-check: `stampRect` vs geometry coverage formula on real `MaskBuffer`; `stampPolygon` even-odd (maskOps.ts:91-115) winding-invariance; rasterized page-dims mask + `ImageVersionRef` anchor stays aligned under zoom/pan of sample points; crop sub-rect raster ≡ geometry crop |
| `tests/fixtures/cleaning/geometry-golden.json` | — | golden probe rows (display↔image↔provider + export), versioned, `generatedAt` deterministic |

**Mapping to acceptance wording** (docs/stage-05/acceptance-matrix.md:14-15):
- Row 5 "coordinate-space tests (**zoom**/pan/resize/crop/**export alignment**)" → cleaning-geometry.test.ts (zoom: its 6-8/17; pan: 9; resize: 12-13; crop: 10-11; **export alignment**: golden file's export probes + geometry edge-policy it 14) + raster integration file. Every word of the row has ≥1 test.
- Row 6 "**golden alignment probes display↔image↔provider**" → golden-alignment-probes.test.ts + fixture (evidence "same + tests" → all 4 files). Evidence artifacts `docs/stage-05/masks/mask-geometry.md` + `masks/coordinate-system.md` (named in rows 5/6) **do not exist yet** (docs/stage-05/ has no masks/ dir — F) → Phase 06 must author both.
- FR-T5-006 last clause "dimension validation on every provider response" (S5-008) → provider-space guard its (pure function; exportService wiring deferred — §1 CHANNELS).

### §5 Breakage forecast (F, additive-only ⇒ zero breakage)

- Grep `src/`+`tests/` for `./geometry` / `providerSpace` / proposed export names (`displayToImage`, `providerDims`, `clampZoom`…): **0 matches**. No `src/**/geometry*.ts` exists (Glob empty). Proposed test basenames unique among the 107 files (86 unit + 13 integration + 8 ui — counted; only `padding-geometry.test.ts` shares the "geometry" infix, different basename).
- vitest include auto-covers new tests (vitest.config.ts:15); tsconfig.node include covers `tests/unit/**/*.ts` + `src/shared/**` (tsconfig.node.json:25), web covers `src/shared/**` (tsconfig.web.json:24) — keep new shared files pure ES (both-lib safe), keep tests `.ts`.
- Fixture JSON read via readFileSync (house pattern) → outside tsc program; no tsconfig/vitest/eslint config edits needed.
- Gates: pinned paths (§1) all disjoint from planned adds; live replay = 6/6 OK. Only failure modes: touching exportService.ts / 5 DEPS files / typesetting trees — none planned.
- No count/version asserts to update (§2). Determinism wing unaffected (optionally extended).

### §6 Adversarial pre-mortem (defect → catching test)

| # | Subtle defect | Catching test |
|---|---|---|
| 1 | y-axis inversion display vs image (both y-down, but flip sneaks into export/PDF y-up composites) | golden sentinel row whose expected values break under y↦H−y (golden file it 7) |
| 2 | zoom-around-cursor implemented as zoom-to-top-left | geometry it 6: anchor point display-coordinate invariant across ×1.2 step |
| 3 | DPR 1.25 double-rounding (display→canvas→display drifts 1px) | geometry it 5: integer lattice exact at DPR {1,1.25,2}; round-trip within 0 error |
| 4 | crop origin/translate sign error (+ vs −) | geometry it 10: both directions + raster integration it 4 (raster crop ≡ geometry crop) |
| 5 | bbox right/bottom inclusive vs exclusive off-by-one — **real asymmetry exists**: `stampRect` ceil-inclusive (maskOps.ts:62-66: fractional bbox {x:0.5,w:10} paints 11px) vs validation `x+w>srcW+eps` (validation.ts:318-321) vs polygon `px>srcW` inclusive (:349) | geometry it 14 pins the documented rule + raster it 1 asserts painted-px count formula |
| 6 | polygon winding affecting coverage — `stampPolygon` is even-odd scanline (maskOps.ts:96-113), validation takes abs(shoelace) (:337-344), but a nonzero-winding rasterizer would differ on self-touching polys | raster it 2: CW and CCW windings ⇒ identical coverage; geometry it 15 winding preserved under transform |
| 7 | integer overflow / negative dims (2^31 dims, w≤0 before division ⇒ Infinity/NaN coverage) | geometry its 18-20: non-finite + zero/negative + huge-dims ⇒ classified codes, no NaN leakage |
| 8 | provider downscale non-integer dims (÷16) mismatch — round vs floor changes scale-back ratio | provider-space its 1-3: exact expected provider px + exact rational scale-back |
| 9 | resize re-anchor using OLD sourceWidth after image version bump (mask silently rescaled) | geometry it 13: version-bumped `ImageVersionRef` ⇒ rebind/flag, old dims never reused |
| 10 | round-trip identity fails at zoom extremes (1e-6, 100×; also clamp 0.08–4, store.ts:447) | geometry it 17: identity at extremes; it 7 clamp/NaN parity with store |
| 11 (new) | truncation `| 0` vs round: the only live display→image transform floors (EditorWorkspace.tsx:212 `((clientX−rect.left)/zoom)\|0`) — fractional zoom 0.6 (default, store.ts:196) makes floor-vs-round visibly differ | geometry it 8 + golden display↔image rows at zoom 0.6 pin the rounding policy |
| 12 (new) | NaN zoom passes clamp (`Math.min(NaN,4)=NaN`) into every transform | geometry it 7 NaN guard |
| 13 (new) | `dimsMatch` left `null` ("unchecked", model.ts:169) after a guard ran — silent pass-through of a resized provider image | provider-space it 11: tri-state forced to true/false |
| 14 (new) | aspect-ratio distortion (provider returns same-area but different W:H) passes a naive area check | provider-space it 10: aspect equality, not area |
| 15 (new) | crop-region provider leak: crop origin added into provider-space coords | provider-space it 11: provider frame receives crop-local coords only |

**Next actions for the implementation panel:** land `geometry.ts` + `providerSpace.ts` as pure `@shared/cleaning` modules (import discipline frozen by a source-freeze test per house style); author the 4 test files + golden fixture + `docs/stage-05/masks/{mask-geometry,coordinate-system}.md`; do NOT touch `exportService.ts` (CHANNELS strict pin) — S5-008 wiring requires a documented relock; extend the determinism wing at landing; keep all new tests `.ts`.

---

## P06-E06 IMPLEMENTATION REPORT — `src/shared/cleaning/geometry.ts` (FR-T5-006)

**Scope kept:** exactly ONE new file created (`src/shared/cleaning/geometry.ts`, 518 lines). No commits, no barrels, no other file touched. (Sibling agents concurrently produced `providerSpace.ts` and a `validation.ts` edit in the shared worktree — not my writes; my footprint is the single untracked `geometry.ts`.)

### Implemented surface (export census, line numbers)
- **Module identity:** `GEOMETRY_VERSION='coord:v1'` (L12); `Pt` (L15); `ViewportState` (L22)
- **Constants:** `ZOOM_MIN=0.08`/`ZOOM_MAX=4`/`ZOOM_DEFAULT=0.6` (L31/33/35 — store parity), `SNAP_EPS_PX=0.5` (L37), `ROUNDTRIP_EPS_PX=1` (L39), `GEOMETRY_BOUNDS_EPS_PX=1` (L41 — value parity with validation `BBOX_BOUNDS_EPS_PX`), `MAX_IMAGE_SIDE_PX=12000` (L43)
- **image↔display↔canvas:** `imageToDisplay` L48, `displayToImage` L53, `imageToDisplayBox` L58, `displayToImageBox` L68, `displayToCanvas` L78, `canvasToDisplay` L83, `imageToCanvasBox` L88, `canvasToImageBox` L98 — pure float math, no snapping, no viewport asserts inside
- **page↔image:** `VersionTransform` union L110; `pageToImage` L125, `imageToPage` L138 — identity iff `lineage==='original' && version===0` (documented: page = persistent mask space anchored to page source bitmap; image = derived raster space)
- **Crop space:** `imageToCrop` L153, `cropToImage` L158, `imageBoxToCropBox` L163, `cropBoxToImageBox` L168 — exact pure translate
- **Provider percent:** `imageBoxToProviderPercent` L175, `providerPercentToImageBox` L181 (snapPixel on px side — literal parity with `runtime.ts:253-258`)
- **Snap policy:** `snapPixel` L193 (`floor(v+0.5)`), `snapPoint` L198, `snapBox` L203
- **Polygons:** `bboxFromPolygon` L210, `polygonFromBBox` L226 (CCW, +ve shoelace), `polygonArea` L237 (signed), `polygonCentroid` L250 (degenerate→vertex mean), `translatePolygon` L276, `scalePolygon` L281, `clipPolygonToBBox` L311 (Sutherland–Hodgman, 4 half-planes, may return []), `pointInPolygon` L321 (even-odd ray cast)
- **Guards:** `clipBoxToSource` L350 (clip-then-caller-translates, null when empty/non-finite), `assertValidViewport` L359 (isFinite **before** clamp comparisons — NaN cannot leak), `isZoomInvariant` L399 (literal deep-compare of image-space bbox/polygon under both viewports), `assertDisplayImageConsistency` L417 (round-trip ≤ 0.5px + in-bounds vs imageDims)
- **Re-anchor:** `reAnchorOnResize` L442 (proportional bbox+polygon, source←next, space unchanged; Arabic note: caller bumps version+contentHash, never mutates old ref), `reAnchorOnCrop` L457 (clip to crop∩source first, then translate −crop.x/−crop.y; null ⇒ fully outside; polygon via clipPolygonToBBox)
- **Tiling (KŌMA-literal):** `planTileGeometry` L505 — all 4 params required; whole-box if w,h ≤ maxSide; per-axis spans step `segment−overlap`, len `min(segment, extent−s)`, stop at `s+segment ≥ extent`; y-outer × x-inner cross product

Internal (non-exported): `resolveVersionTransform`, `clipAxis`, `clipBoxToBox`, `maskImageBox`, `maskImagePolygon`, `planAxisSpans`, `AxisSpan`.

### Verification (verbatim)
1. `npx tsc -p tsconfig.node.json --noEmit` → **0 errors** · `npx tsc -p tsconfig.web.json --noEmit` → **0 errors**
2. `npx eslint src/shared/cleaning/geometry.ts` → **0 errors 0 warnings** (exit 0; only the repo-wide `MODULE_TYPELESS_PACKAGE_JSON` Node warning that every eslint run here emits — not a lint finding)
3. Smoke via `npx -y tsx -e "…"` → **`ALL_SMOKE_OK (83 checks, 0 failures)`**. Highlights:
   - Integer-zoom round-trip **EXACT** for the (x+0.5)·k/k pattern, k∈{1,2,3,4}, incl. integer pan (pan=40/−7, pan=11)
   - Fractional 0.6 zoom round-trip worst drift `1.1368683772161603e-13` ≤ 1px
   - `planTileGeometry(1800×2600, seg=1400, ov=160, max=1800)` → **`[{0,0,1800,1400},{0,1240,1800,1360}]` EXACT**; 800×2400 → **2 tiles** `[{0,0,800,1400},{0,1240,800,1160}]`; 1000×1000 → **1 tile** (the box itself); 3000×3500 → 9 tiles, all sides ≤ 1800, spans step exactly 1240, no sliver < 160, union covers box
   - `clipPolygonToBBox` triangle [[0,0],[10,0],[5,10]] vs {2,0,4,10} → pentagon `2,0|2,4|5,10|6,0|6,8`, area 30 (hand-verified); fully-outside → []
   - `assertValidViewport({zoom:NaN,…})` **THROWS** `geometry: تكبير إطار عرض غير صالح (zoom=NaN)`; also throws on ∞/0/>4 zoom, dpr≤0, NaN pan; 0.05 zoom (<ZOOM_MIN, >0) correctly does NOT throw
   - Extras all green: provider% ↔ Math.round((r/100)·dim) parity across a value grid; page↔image identity/resize/crop + derived-without-tf throws; reAnchor resize/crop-inside/crop-partial/crop-outside-null; page-space mask zoom-invariant vs display-space not; structuredClone-safe outputs
4. `git status --porcelain` → my footprint = **exactly one new file**: `?? src/shared/cleaning/geometry.ts` (plus sibling-produced `?? src/shared/cleaning/providerSpace.ts` and ` M src/shared/cleaning/validation.ts` — written by other panel agents, never by me)

### REAL value found
`MAX_IMAGE_SIDE_PX = 12000` — read from `src/main/services/import/importService.ts` L18 (`LIMITS.maxImageSidePx: 12000`).

### Deviations from spec (justified)
1. **`pageToImage`/`imageToPage` throw** (Arabic Error) when `tf` omitted AND anchor is derived — spec defines "Identity iff original+v0" but is silent on derived-without-tf; house doctrine (validation.ts header: loud rejection, never a silently-wrong answer) mandates the throw over guessing identity.
2. **`snapBox`** snaps each field independently (x/y/w/h) — spec gave no edge-linking semantics; most literal reading of "snapBox(b)" given `snapPixel`/`snapPoint`, documented in JSDoc.
3. **`assertValidViewport`** does not reject zoom < ZOOM_MIN (only non-finite/≤0/>ZOOM_MAX) — exactly the spec's condition list; Arabic comment records that ZOOM_MIN is a store-clamp policy, not a validity predicate.
4. **`planAxisSpans` infinite-loop guard**: `segment−overlap ≤ 0` → single full span (degenerate policy constants only; unreachable for sane policy where segment > overlap).
5. **`isZoomInvariant`** implements the "literal deep-compare" as deep-compare of the mask's image-space projection under each viewport (display/canvas route through the viewport, so display-space masks correctly return false; page/image/crop/provider are viewport-independent → byte-identical, trivially true by construction for persisted 'page' masks). 'zoom' space has no defined viewport transform in this module → treated as anchored (documented).
6. **`assertDisplayImageConsistency`**: `ok` = round-trip drift ≤ SNAP_EPS_PX (0.5, exactly the spec's "within 0.5px") AND rect within imageDims + GEOMETRY_BOUNDS_EPS_PX — the only meaningful role of the `imageDims` parameter.
7. Smoke used `npx -y tsx -e` — tsx is not a project devDependency; npx resolved it from its own cache without touching project node_modules.

**Next actions:** central test-suite can pin `GEOMETRY_BOUNDS_EPS_PX === BBOX_BOUNDS_EPS_PX`, the three worked tiling examples, and the provider% parity invariant; policy module should pass `(segment=1400, overlap=160, maxSide=1800)` with `segment ≤ maxSide` guaranteed on its side. No commits made.

---

## P06-E07 REPORT — providerSpace.ts + validation.ts amendment

### 1. Implementation census — `src/shared/cleaning/providerSpace.ts` (NEW, 504 lines)

| Export | Line | Notes |
|---|---|---|
| `KOMA_MAX_TILE_DIM/SEGMENT/OVERLAP_PX/MAX_CONCURRENT/MAX_PAYLOAD_BYTES` | 22/24/26/28/30 | 1800/1400/160/2/32MB — main-layer `inpaintPolicy.ts` NOT imported (documented) |
| `OPENAI_SIZE_MULTIPLE/MAX_WIDTH/MAX_HEIGHT/ASPECT_MIN/ASPECT_MAX/MASK_MAX_BYTES` | 34–40 | 16/3840/2160/1÷3/3/4MB |
| `FLUX_FILL_MAX_SIDE/STABILITY_FIXED_MP/AREA_MP_TOLERANCE/ASPECT_TOLERANCE/CLIPDROP_MAX_MP` | 44–52 | 1440/4/0.5/0.01/16 |
| `PROVIDER_SPACE_VERSION` | 55 | `'pspace:v1'` |
| `type ProviderFamily` | 58 | six families verbatim |
| `interface ProviderDimsPolicy` | 63 | frozen shape |
| `PROVIDER_DIMS_POLICIES` | 84 | frozen per-family table (openai ÷16/[1÷3,3]/3840×2160/null/4MB/exact-input/tile/required; stability fixed-mp/downscale/required; flux-fill expected-after-plan/maxInputSide 1440/tile/required; lama+fal+clipdrop exact-input/tile/none) |
| `interface ProviderDimsPlan` | 162 | structuredClone-safe (plain objects; verified by smoke x3) |
| `deriveProviderDimsPlan` | 378 | universal tiler: maxSide>1800 ∨ mask>policy.maxMaskBytes; tiled = `geometry.planTileGeometry(box,1400,160,1800)` + per-tile family adjustment; direct: openai ÷16-floor snap + raw scale {snapped/src} (D2 affine); flux uniform rational downscale (gcd-reduced per-axis); stability roundtrip scale=null; lama/fal/clipdrop direct; clipdrop >16MP throws Arabic; openai aspect/3840×2160 asserted AFTER snap (per-tile too), loud Arabic throws |
| `validateProviderResultDims` | 412 | exact-input/expected-after-plan ⇒ ok ⇔ result==request (tile plans documented); fixed-mp ⇒ relative ±1% aspect + area∈[3.5,4.5]MP; invalid dims ⇒ `'invalid-dims'`; Arabic doc: CALLER maps ok=false ⇒ `dimsMatch=false` + review kind `'wrong-dims'` (entity write not implemented, per spec) |
| `validateResizedBackDims` | 441 | exact equality with targetWidth/Height |
| `assertImageSpace` | 461 | `validateMaskGeometry(…, {enforcePageSpace:true})` on spec-shaped geometry + existing codes `HASH_INVALID`/`IMAGE_DIMS_INVALID` anchor checks — adapter-entry door FR-T5-006 |
| `assertExportBaseDims` | 492 | S5-008 pure guard: null⇒original/`'no-clean-dims'`; mismatch⇒{ok:false,base:'original',reason:`'clean-dims-mismatch'`}; match⇒clean; exportService.ts untouched (CHANNELS-pinned, wiring later) |

Internal (unexported): `gcdInt` :188, `reduceRatio` :200, `floorToMultiple` :207, `assertPolicyRequestDims` :212, `deriveTiledPlan` :232, `deriveDirectPlan` :277. Imports: `./geometry` (runtime `planTileGeometry`), `./model`+`../domain/types`+`./validation` type-only + `validateMaskGeometry`, `import type { MaskSpec }` from `../contracts/cleaning`.

Sibling `geometry.ts` landed at 15:39 during my run; its actual signature `planTileGeometry(box: BBox, segment, overlap, maxSide): BBox[]` matched my coded import surface exactly — zero adaptation needed; I never wrote to it.

### 2. Amendment diff hunk — `src/shared/cleaning/validation.ts` (only change in that file)

```diff
@@ -66,7 +66,9 @@ export type CleanupValidationIssueCode =
   | 'LATENCY_INVALID'
   | 'IDEMPOTENCY_KEY_INVALID'
   | 'ACTOR_INVALID'
-  | 'NOT_CLONABLE';
+  | 'NOT_CLONABLE'
+  // [الطور 06 · FR-T5-006] الكود 42: أبعاد ردّ المزوّد تخالف خطة فضاء المزوّد — يقابلها آلياً نوع المراجعة 'wrong-dims'.
+  | 'PROVIDER_DIMS_MISMATCH';
```

### 3. Verification (verbatim)

**tsc**: `npx tsc -p tsconfig.node.json --noEmit` → exit 0; `npx tsc -p tsconfig.web.json --noEmit` → exit 0 (lib-agnostic, run after geometry.ts landed).

**eslint** `npx eslint src/shared/cleaning/providerSpace.ts src/shared/cleaning/validation.ts` → exit 0, no rule output (only Node's unrelated `MODULE_TYPELESS_PACKAGE_JSON` notice from eslint's own config load). 0 errors / 0 warnings.

**vitest** (3 files): `Test Files 3 passed (3)` · `Tests 17 passed (17)` (cleaning-model 11, cleaning-contracts 4, cleanup-schema 2).

**smoke** (`npx tsx`, script outside repo at `/home/z/p06e07-smoke.ts`):
- (a) 1800×2600 openai ⇒ `strategy:"tiled"`, 2 tiles: `{box:0,0,1800,1400, req:[1792,1392]}`, `{box:0,1240,1800,1360, req:[1792,1360]}` (1400→1392, 1360 stays, untiled 1800→1792), joinOverlapPx 160, maxConcurrent 2, target [1800,2600]
- (b) 800×2400 openai ⇒ `tiled`, 2 tiles (800×1392, 800×1152)
- (c) 1000×1000 openai ⇒ `downscale-roundtrip` request [992,992] scale `{numX:992,denX:1000,numY:992,denY:1000}`
- (d) 1800×2600 flux-fill ⇒ `tiled` (tiles exact 1800×1400 / 1800×1360, no downscale)
- (e) 1000×1000 flux ⇒ `direct` · (f) 1000×1000 stability ⇒ `downscale-roundtrip`, scale null
- (g) 992×991 vs plan 992×992 ⇒ `{"ok":false,"dimsMatch":false,"reason":"result-dims-mismatch"}`; (g3) stability 2000×2000=4MP ⇒ `{"ok":true,"dimsMatch":false,"reason":"fixed-mp-ok"}`; (g4) resizedBack 1000×1000 ⇒ ok
- (h) mismatch ⇒ `{"ok":false,"base":"original","reason":"clean-dims-mismatch"}`; null ⇒ original/`no-clean-dims`; match ⇒ clean
- extras: tile-plan response 1792×1392 ⇒ ok; `assertImageSpace` hash mismatch ⇒ `[{"code":"HASH_INVALID","field":"imageHash"}]`; structuredClone roundtrip ⇒ true

**git status --porcelain**:
```
 M src/shared/cleaning/validation.ts
?? src/shared/cleaning/geometry.ts
?? src/shared/cleaning/providerSpace.ts
```
My footprint is EXACTLY two files (one new `providerSpace.ts`, one modified `validation.ts`). The third untracked entry `geometry.ts` is the SIBLING agent's file, landed concurrently in the shared working tree — read-only for me, never touched (its git diff is empty). No commits made.

### 4. Deviations from spec (justified)

1. **Flux tiled path performs no per-tile 1440 check**: the untiled axis may carry tiles up to 1800 wide (smoke (d) tiles are 1800×1400). The frozen smoke mandates `strategy:'tiled'` there, so I followed it; `'tiled-downscale'` stays declared-but-reserved. Rationale string honestly states "المحور المقطّع ≤1400 والمحور الكامل ≤1800".
2. **Flux scale pairs stored gcd-reduced** (contract example 1440/2600 ⇒ 36/65; 997/1800 unchanged) per the explicit "compute via integer reduction" clause, read as ratio-equality; OpenAI scale stays raw (992/1000) per its field-assignment clause + smoke (c). Not smoke-pinned (d/e never hit the flux downscale branch).
3. **Loud source-dims sanity guard** in `deriveProviderDimsPlan` (non-finite/non-positive ⇒ Arabic throw) — house discipline; spec silent.
4. **OpenAI limit assertions applied per-tile as well as per-plan** (every actual request guarded) — "validate AFTER snap" read at request granularity.
5. **Reason strings for the two ok branches of `assertExportBaseDims`** (`'no-clean-dims'`/`'clean-dims-match'`) self-chosen; spec pinned only `'clean-dims-mismatch'` and `'invalid-dims'`.
6. **Stability aspect tolerance is relative** (|aspect−target| ≤ 0.01·target) — "±1% of target aspect".
7. **Tiled-plan `requestWidth/Height` = source envelope** (documented in interface comment); actual request dims live in `tiles[]`.

Next actions (later phases, not mine): wire `PROVIDER_DIMS_MISMATCH` emission + `wrong-dims` review mapping in the adapter layer; wire `assertExportBaseDims` into exportService (CHANNELS-pinned); main-layer alias constants.

**[Central-adjudication addendum (Main Agent, logged at integration): deviation 1 above was ruled a REAL defect — an 1800-wide tile exceeds flux-fill's documented 1440 cap. Central fix 06-2: `deriveTiledPlan` now uses `tileCap = min(KOMA_MAX_TILE_DIM, policy.maxInputSide)` + a defensive `assertPolicyRequestDims` maxInputSide guard. Post-fix probe: flux 1800×2600 ⇒ 4 tiles, every side ≤1440; openai/lama tilings unchanged. E07's smoke line (d) above is the PRE-fix behavior — archived as received.]**

---

## P06-E08 (RETRY) — GOLDEN ALIGNMENT PROBES — FINAL REPORT

Branch stage-5/ai-cleaning-redrawing @ ff85c8e · acceptance-matrix row 6 · no commits made. [Archive note: the FIRST E08 launch died on a subagent context deadline (it read the huge visual-regression golden fixtures against instructions) and produced no report; it was relaunched with a strict read budget. This is the retry's report as received.]

### FILE CENSUS (exactly 4 new files; nothing else touched)
- tests/helpers/geometryProbes.ts — 413 lines (plain functions, NO vitest import)
- scripts/gen-geometry-golden.mjs — 221 lines (self-contained ES module, no TS import inside)
- tests/fixtures/cleaning/geometry-golden.json — 241,647 bytes · 168 cases (18 hand + 150 stress)
- tests/unit/golden-alignment-probes.test.ts — 347 lines (8 dense its, house style: Arabic describe + kebab-English it + Arabic clause; @shared alias imports; fixture via readFileSync + process.cwd()-rooted path)

NOTE: the crashed first attempt had left non-conforming stubs of these same 4 filenames (helper 1549 lines; fixture with 200 stress cases, arrow-op vocabulary, no tiles). They were removed and rewritten from scratch per spec. Pre-existing untracked (NOT mine, never touched): geometry.ts, providerSpace.ts, cleaning-geometry-raster.test.ts, validation.ts (M).

### GENERATOR MECHANISM (the tsx-eval choice — why)

Read of item 6 showed gen-visual-golden.mjs is NOT self-contained math: it bundles the real TS via esbuild + createRequire. tsx resolves locally (npx tsx → tsx v4.23.15, zero new deps), so gen-geometry-golden.mjs is self-contained JS that computes INPUTS with an in-file mulberry32 (constants [1814248701, 2654435761, 1, 0] as add-step/seed-xor/mul-1|a/start-offset around the standard scramble; verified uniform: min 0.000966, max 0.999759, mean 0.4809 over 150 draws) and REIMPLEMENTED NOTHING: expected values come from ONE inline TS eval (template string living inside the .mjs) spawned via node:child_process execFileSync('npx', ['tsx', '-e', EVAL_TS]) which imports the REAL src/shared/cleaning/{geometry,providerSpace,model}.ts through file:// URLs, receives the case inputs as an embedded JSON literal, and prints round9'd expected values plus the live version constants. Two-pass verification: the eval runs TWICE, stdout strings must be byte-identical or nothing is written. No Date.now/Math.random anywhere; stamp 'P06 fixed-stamp (deterministic — no live clock)'; regeneration is byte-stable (sha256 fa273ffe41391bf5 before == after a fresh run).

### H-CASE CENSUS (H-01..H-18, all mandated items present)

H-01 identity(zoom1/pan0) exact · H-02 zoom2 exact · H-03 zoom3(+int pan) exact · H-04 store-default zoom0.6 math · H-05 dpr1.25 export math · H-06 dpr2 export math · H-07 negative pan math · H-08 crop-at-bbox-edge exact (bbox 300..500 straddles crop edge 400 → clipped w=100) · H-09 crop-outside⇒null exact · H-10 percent roundtrip snap-1px · H-11 resize-reanchor 1200×1600→600×800 math+area-bound · H-12 openai 800×2400 → 2 tiles [800×1392, 800×1152] · H-13 openai 1800×2600 → 2 tiles [1792×1392, 1792×1360] · H-14 flux 1800×2600 → 4 tiles all ≤1440 (central fix 06-2) · H-15 openai 1000×1000 → 992×992 · H-16 flux 1600×1000 → 1440×900 · H-17 stability fixed-4MP (request 1024×1024) · H-18 right/bottom off-by-one boundary sentinel (x+w=999=W, y+h=997=H; y-asymmetric so y↦H−y breaks it).

S-CENSUS: S-0001..S-0150; ops cycled (zoom 19, pan 19, export 19, identity 19, crop 19, percent 19, resize 18, provider-dims 18); zoom log-sampled [0.0815, 3.8849]; pan∈[−W,W]; polygons 3-8 verts quantized 0.01px; dpr {1,1.25,2}; sources 608..2200 aspect∈[0.5,2]; all 6 provider families ×3; plan strategies tiled 5 / downscale 6 / direct 7. Tolerances: exact 11 · math 156 · snap-1px 1. Expected coverage: display 84, crop 21, percent 20, reanchor 19, provider 24.

### VERIFICATION (verbatim)

```
$ npx tsc -p tsconfig.node.json --noEmit && npx tsc -p tsconfig.web.json --noEmit
TSC_NODE_OK
TSC_WEB_OK
$ npx eslint tests/helpers/geometryProbes.ts tests/unit/golden-alignment-probes.test.ts scripts/gen-geometry-golden.mjs
(no output) ESLINT_EXIT=0        → 0 errors / 0 warnings
$ node scripts/gen-geometry-golden.mjs
✓ تمريرتا tsx-eval بتّياً متطابقتان (39400 بايت لكل تمريرة)
✓ كُتب /home/z/my-project/fresh-clone-s5p06/tests/fixtures/cleaning/geometry-golden.json — 168 حالة (18 يدوية + 150 إجهاد) · seed=20261109 · lcg=[1814248701,2654435761,1,0]
✓ الإصدارات من الوحدات الحية: model=clean:v1 · geometry=coord:v1 · providerSpace=pspace:v1
$ npx vitest run tests/unit/golden-alignment-probes.test.ts
Test Files  1 passed (1)
     Tests  8 passed (8)   [schema-version-pins · golden-key-set-frozen · display-image-probes
                            · image-provider-probes · crop-percent-reanchor-probes ·
                            adversarial-sentinels-positive-control · determinism-double-pass ·
                            import-freeze-geometry-providerspace]
Duration  161ms (tests 40%)  → far under the 5s budget
$ git status --porcelain
 M src/shared/cleaning/validation.ts          (pre-existing, not mine)
?? scripts/gen-geometry-golden.mjs            (mine)
?? src/shared/cleaning/geometry.ts            (pre-existing, not mine)
?? src/shared/cleaning/providerSpace.ts       (pre-existing, not mine)
?? tests/fixtures/cleaning/                   (mine — geometry-golden.json only)
?? tests/helpers/geometryProbes.ts            (mine)
?? tests/integration/cleaning-geometry-raster.test.ts  (sibling's, never touched)
?? tests/unit/golden-alignment-probes.test.ts (mine)
```

### DEVIATIONS (justified)

1. Helper is 413 lines vs the ~150-220 guide: it carries all 7 mandated probes with full Arabic violation dumps (ProbeVerdict contract), the deep golden comparator, and strict-mode non-null plumbing; only 19 comment + 21 blank lines. Substance > cap.
2. probeProviderNeverUi(imageDims, displayCase, vp, policy, maskPngBytes?, caseId?): policy param added — deriveProviderDimsPlan requires one; display numbers still never enter the call (JSON.stringify equality of both plans + request dims never exceed source and equal source on tiled/direct paths).
3. snap-1px = Number.isInteger(actual) && |a−e| ≤ 1 (the snapped side integral): stress percent roundtrips have fractional originals; H-10 satisfies the both-integer reading. Percent EXPECTED objects compare at math tolerance; the case's snap-1px governs the percent→image roundtrip, per "percent conversion roundtrip (snap-1px)".
4. Test (7) uses the allowed OR-branch (direct import double-pass) instead of re-spawning tsx — keeps runtime <5s — and ADDITIONALLY asserts round9(recomputed) ≡ golden bit-identically for every case (stronger than plain determinism).
5. Generator rounds ALL serialized numbers to 9 decimals (inputs before the eval, expected inside it) so in-test re-derivation is bit-identical; input carries optional crop/resize/family fields (beyond the sketch's bbox+polygon) so the test can recompute crop/resize/provider expected from the fixture; contentHash = sha256('p06-geom:WxH')[:16].
6. Stress sources constrained to aspect [0.5,2] so OpenAI's 1:3-3:1 post-snap guard never rejects a generated case; an independent family counter avoids the op-cycle(8)∧family(6) parity trap that had starved 3 of 6 families.
7. tsconfig.node.json include does NOT list tests/helpers/ directly, but geometryProbes.ts is typechecked transitively via the test import — tsc 0/0 on both programs proves it.

Next actions: Main Agent commits the 4 files; rerun generator only via `node scripts/gen-geometry-golden.mjs` (byte-stable).

---

## P06-E09 (IMPLEMENTATION) — raster integration test — FINAL REPORT

Repo: /home/z/my-project/fresh-clone-s5p06 @ ff85c8e (branch stage-5/ai-cleaning-redrawing).
Deliverable: tests/integration/cleaning-geometry-raster.test.ts — ONE new file, 608 lines, 6 dense it() blocks (one per acceptance case), Arabic describe + kebab-English it labels, numbered stage comments (1)…(n), tmpdir + real services + finally-cleanup, negatives assert classified codes/throws. NO existing file modified, NO new deps, NO commits.

### CASE CENSUS (6/6 green)

1. **stamp-rect-geometry-parity** — 6 fractional bboxes over 64×48 (interior {0.5,0.5,10,10}, {10.2,5.7,20.5,12.3}; edge-clipped {60,40,9.75,9.5}; origin-overflow {−3.5,−2.25,…}; full-page {0,0,64,48}; fully-outside {70.5,50.25,…}): countMaskPixels === pure-algebra half-open count [floor(x)..ceil(x+w)−1] clipped to dims, per-box expect message; plus corner-pixel painted/unpainted probes; bboxFromPolygon(polygonFromBBox(b)) ≈ b ≤1e-9 (4 fields).
2. **polygon-winding-invariance** — fractional 5-vertex P vs reverse(P): stampPolygon buffers byte-identical (samePaintedSet), |polygonArea| equal + signed exact negation (closeTo 9), pointInPolygon agrees on 192-probe grid with inside>0 and outside>0 sanity.
3. **zoom-pan-anchor-invariance** — 120×160 page, synthetic ImageVersionRef {original,v0,'deadbeef'×4} passes validateImageVersionRef; real mask (rect+pentagon); vpA {0.6,40,−17,1} vs vpB {2,0,0,2}: 90 pixel-center samples × both vps — displayToImage(imageToDisplay(p,vp)) AND canvas roundtrip AND canvasToImageBox-route (unit pixel-box imageToCanvasBox→canvasToImageBox) all map to the identical mask pixel index; stamped-box roundtrips ≤1e-9 per field both routes; isZoomInvariant(page-geo)===true, isZoomInvariant(display-geo)===false.
4. **crop-subrect-raster-parity** — pentagon mask 120×160, C={40,20,50,35}: reAnchorOnCrop bbox === imageBoxToCropBox(bbox∩C) ≤1e-9, polygon === translatePolygon(clipPolygonToBBox(P,C)) exact; raster sub-rect extract vs fresh re-raster: symmetric difference = 0px (788 painted both sides) — honest ≤1px edge-band fallback (distToSegments, count in expect message) in place and exercised by design; negative: C outside ⇒ reAnchorOnCrop null + extract all-zero.
5. **cleanup-store-anchor-roundtrip** — real tmp project via makeContext/makeProjectWithPages (roundtrip-test setup verbatim); insertMaskDocument + insertMaskVersion v1 (strokes carry MaskGeometry + full ImageVersionRef anchor) + reAnchorOnResize onto v1 anchor (contentHash bumped, ½ dims) persisted as v2; close→saveProject→reopen fresh connection: (a) strokes JSON byte-equal v1+v2; (b) all six anchor fields exact + toEqual + doc-level original-v0 anchor valid; asset row path/sha256/dims exact; (c) geoV1 unmutated (purity), v1 strokes byte-equal, page original sha256 unchanged (NFR-T5-001); (d) negative: space 'display' ⇒ exactly [{PERSISTED_MASK_NOT_PAGE_SPACE@space}] + INVALID_INPUT throw mirror.
6. **provider-tiling-parity** — 800×2400 webtoon mask (long rect + quad): deriveProviderDimsPlan (openai policy) ⇒ strategy 'tiled', exactly 2 tiles, joinOverlapPx=160, maxConcurrent=2, target 800×2400 (S5-008); per tile: sides ≤1800, tiled axis ≤1400, request dims ÷16 and ≤ box, extracted sub-region painted>0, clipBoxToSource non-null, consecutive overlap=160 exact; painted bbox (scanned from raster: {100,300,551,2050}) covered per-row AND per-col by tile intervals + union-bounds containment.

### THE STORE'S REAL PERSISTENCE SURFACE (feeds phase docs)

- Geometry lives INSIDE mask_versions.strokes as opaque JSON: written JSON.stringify(row.strokes) at cleanupStore.ts:459 (INSERT mask_versions :454-461), read back via jsonParse at :249 (mapMaskVersion). There is NO geometry/space column — strokes: unknown[] (model.ts:131).
- Mask bitmap: write-once assets/masks/<docId>/v<N>.png (maskAssetPath :135-137, writeOnce :177-181 called :440); asset row sha256/dims/bytes in mask_assets INSERT :449-452.
- Document anchor: insertMaskDocument DERIVES ImageVersionRef {original, v0, contentHash=imageHash, width, height} from inputs (:374-383) persisted as mask_documents.image_hash/width/height (:389-393) — lineage/version are implicit, not columns.
- Version source anchor: source_image_hash/source_width/source_height (:454-461), validated as original-v0 ref shape (:423-428). Store rejection pattern: requireValid ⇒ INVALID_INPUT:<CODE>@<field> (:149-151).
- Page-space gate for persisted masks = validateMaskGeometry(…, {enforcePageSpace:true}) → PERSISTED_MASK_NOT_PAGE_SPACE (validation.ts:363-364) — see Deviation 1.

### VERIFICATION (verbatim)

```
(1) $ npx tsc -p tsconfig.node.json --noEmit && npx tsc -p tsconfig.web.json --noEmit
    → "TSC 0/0 BOTH" (exit 0; no diagnostics)
(2) $ npx eslint tests/integration/cleaning-geometry-raster.test.ts
    → exit 0, no output (0 errors / 0 warnings; stderr only Node MODULE_TYPELESS_PACKAGE_JSON
       config-load notice, pre-existing repo-wide)
(3) $ npx vitest run tests/integration/cleaning-geometry-raster.test.ts
    → " ✓ tests/integration/cleaning-geometry-raster.test.ts (6 tests) 130ms"
       " Test Files  1 passed (1)" / "      Tests  6 passed (6)"
    (rerun: 6 tests 105ms, duration 320ms — stable)
(4) $ git status --porcelain
    →  M src/shared/cleaning/validation.ts
       ?? src/shared/cleaning/geometry.ts
       ?? src/shared/cleaning/providerSpace.ts
       ?? tests/integration/cleaning-geometry-raster.test.ts
    My footprint = exactly the last line; the other three are the pre-existing Phase-06
    landed state (others' work, untouched).
```

### HONEST QUANTIFIED EDGE-BAND FINDING (case 4)

Independent probe against the real modules: symmetric difference between the raster sub-rect extraction and the freshly rasterized reAnchorOnCrop geometry = 0 pixels EXACTLY (788 painted pixels on both sides; max center-to-edge distance 0). The ≤1px boundary-band fallback (Sutherland–Hodgman continuous clip vs center-sampling scanline) is implemented and would report the exact count in the expect message, but for integer vertices + integer crop offsets the two paths agree to the pixel — no residual band exists. Case 2 winding: buffers byte-identical, 1086 painted pixels, area negation exact to 9 decimals.

### DEVIATIONS (justified)

1. Case 5(d): cleanupStore has NO space gate on strokes (opaque unknown[]) — a store-level throw for space≠'page' does not exist in the real API. The test therefore asserts the actual persistence-space gate, validateMaskGeometry({enforcePageSpace:true}) → exactly one issue PERSISTED_MASK_NOT_PAGE_SPACE@space, AND mirrors the store's own requireValid throw pattern (cleanupStore.ts:149-151) with toThrow(/PERSISTED_MASK_NOT_PAGE_SPACE/) so the classified code is exercised end-to-end. This is the FR-T5-006 enforcement point; documented rather than fabricated.
2. Case 3 samples pixel CENTERS (i+0.5): floor() is stable against sub-ulp float drift of the ×0.6/÷0.6 roundtrip at exact pixel boundaries; the box-route assertion covers the boundary-adjacent geometry separately at 1e-9 field tolerance.
3. Case 6 asserts the SEGMENTED axis (y, webtoon) ≤ KOMA_SEGMENT=1400 in addition to the universal ≤1800 cap — the x axis is a single 800px span by planTileGeometry's design.

Next actions (owner): none required from E09; no commits made. Suggested wiring follow-ups for later phases: adapter entry should call validateMaskGeometry(enforcePageSpace) before insertMaskVersion so the PERSISTED_MASK_NOT_PAGE_SPACE gate becomes store-enforced, not caller-enforced.

---

## P06-E10 — FINAL REPORT (pure unit layer, acceptance-matrix row 5)

**Mission:** create exactly 2 new test files for the Phase-06 coordinate-space algebra, run full battery. **Status: COMPLETE — all gates green.**

### Verification battery (verbatim)

1. `npx tsc -p tsconfig.node.json --noEmit && npx tsc -p tsconfig.web.json --noEmit` → **0/0 errors** (both configs clean)
2. `npx eslint tests/unit/cleaning-geometry.test.ts tests/unit/cleaning-provider-space.test.ts` → **0 errors, 0 warnings** (exit 0; only the repo-wide `MODULE_TYPELESS_PACKAGE_JSON` node warning about eslint.config.js, present for every file)
3. `npx vitest run tests/unit/cleaning-geometry.test.ts tests/unit/cleaning-provider-space.test.ts` → **2 files / 32 tests passed (0 failed)**
4. `npx vitest run` (FULL suite) → **Test Files 111 passed (111) · Tests 1463 passed | 1 skipped (1464)** — matches the expected ~1461+1-inherited-skip profile (my 32 included)
5. `git status --porcelain` → my footprint is **EXACTLY 2 new files**; all other entries (validation.ts amendment, geometry.ts, providerSpace.ts, sibling tests/fixtures/helpers, gen script) were inherited Phase-06 landings untouched by me. **No commits made.**

### (A) tests/unit/cleaning-geometry.test.ts — 664 lines, 20 its → coverage map

| # | it (kebab label) | Required coverage |
|---|---|---|
| 1 | geometry-constants-parity | (1) ZOOM 0.08/4/0.6 + store.ts readFileSync pin (`zoom: 0.6` + `Math.min(4, Math.max(0.08, zoom))`) · GEOMETRY_BOUNDS_EPS_PX === BBOX_BOUNDS_EPS_PX · MAX_IMAGE_SIDE_PX 12000 + importService source pin |
| 2 | coordinate-spaces-saturation | (2) 7 spaces: `as const satisfies readonly CoordinateSpace[]` + `Record<CoordinateSpace,true>` literal (both-direction tsc drift) + runtime count/uniqueness |
| 3 | image-display-roundtrip-integer-exact | (3) zoom {2,3,4} + integer pan: point & box round-trips byte-exact |
| 4 | image-display-roundtrip-fractional-eps | (3) zoom 0.6 & 0.6×1.2ⁿ table + negative pan + 5-hop chain, all ≤ ROUNDTRIP_EPS_PX |
| 5 | display-canvas-dpr-roundtrip | (4) dpr {1,2,3} exact · 1.25/1.5 ≤1px · chained image→canvas→image exact/ε |
| 6 | page-image-transforms | (5) identity v0 · resize & crop both directions · derived-anchor-without-tf throws /بلا تحويل صريح/ (incl. original v3) |
| 7 | crop-space-exact | (6) both directions exact + sign-cancellation identity loop + box pairs |
| 8 | provider-percent-snap-parity | (7) round values exact · floor(v+0.5) snap case (185/408/600/1733) · Math.round parity on 12-value × 2-dims grid, per-field |
| 9 | snap-policy-half-up | (8) snapPixel(0.5)=1, (0.4999)=0, (−0.5)=0, (2.5)=3, (−2.5)=−2 · snapPoint/snapBox field-wise, no edge-linking |
| 10 | polygon-core-helpers | (9) bbox∘polygonFromBBox identity table · signed area CW/CCW · unit-square centroid (0.5,0.5) · degenerate centroid = vertex mean · translate/scale exact + non-mutation |
| 11 | clip-polygon-pentagon | (9) hand-computed pentagon [[1,1],[1,0.5],[4,0.5],[4,2],[3,3]] · fully-inside identity w/ fresh arrays · fully-outside → [] |
| 12 | point-in-polygon-even-odd | (9) inside/outside/boundary-adjacent ±1e-9 · concave L-shape · empty → false |
| 13 | clip-box-to-source | (10) 12-case frozen table: interior/edge/partial×2/outside×2/NaN/∞/bad-source×4 |
| 14 | assert-valid-viewport | (11) NaN/∞/0/−1/>ZOOM_MAX throw /تكبير إطار عرض غير صالح/ · **Math.min(NaN,4)=NaN leak proof** · 0.05 does NOT throw · dpr & pan guards throw Arabic |
| 15 | is-zoom-invariant | (12) page mask true across extreme viewports (0.08/dpr1 ↔ 4/dpr3) · all 5 anchored spaces true · display/canvas/polygon false when vps differ, true when same |
| 16 | assert-display-image-consistency | (13) ok + driftPx≤0.5 · integer-zoom drift exactly 0 · exceeds imageDims+eps → false · NaN drift → false |
| 17 | re-anchor-on-resize | (14) proportional bbox/polygon (dyadic exact + 1.2/0.9 closeTo) · dims ← next ref · old geo/next NOT mutated (structuredClone snapshot + JSON deep-compare) · area within wf+hf+1 |
| 18 | re-anchor-on-crop | (15) inside exact translate · partial clip (bbox AND Sutherland–Hodgman polygon) · fully-outside → null (±polygon) · <3-verts → null · crop clipped-to-source first (w=50 not 80 proof) · crop outside source → null |
| 19 | plan-tile-geometry-examples-and-invariants | (16) 4 EXACT worked examples (1800×2600→2, 800×2400→2, 1000×1000→[box], 3000×3500→9 full list) · 7-case grid invariants: sides ≤max, spans ≥overlap, adjacent overlap exactly 160 (rows+cols), coverage sampling, stop-condition reach=extent, offset origin |
| 20 | extremes-and-clone-safety | (17)+(18) zoom 1e-6 valid+ε round-trip · zoom 4 exact · 1e9 coords finite exact · 16-family structuredClone table (JSON+toEqual+not.toBe) |

### (B) tests/unit/cleaning-provider-space.test.ts — 513 lines, 12 its → coverage map

| # | it (kebab label) | Required coverage |
|---|---|---|
| 1 | provider-families-and-policies-frozen | (1) 6 families `satisfies` + Record (tsc drift) · Object.keys sorted · frozen per-family values (openai 16/[1/3,3]/3840×2160/4MB/exact-input/tile/required; flux 1440/expected-after-plan; stability fixed-mp; lama/fal/clipdrop exact-input/none) |
| 2 | provider-space-constants-pinned | (2) KOMA 1800/1400/160/2/32MB · OPENAI 16/3840/2160/1⁄3/3/4MB · FLUX 1440 · STABILITY 4±0.5MP/±1% · CLIPDROP 16 · pspace:v1 |
| 3 | derive-openai-plan-cases | (3) 1000×1000→992×992 scale {992,1000,992,1000} · 1800×2600→2 tiles (1792×1392, 1792×1360) · 800×2400→2 tiles (800×1392, 800×1152) · mask 5MB→tiled 1 tile + rationale mentions القناع/5242880 |
| 4 | derive-flux-plan-cases | (3) 1800×2600→tiled 4 tiles, every box AND request side ≤1440 (central E07 fix, exact tile list) · 1600×1000→1440×900 scale {9,10,9,10} · 1000×1000→direct |
| 5 | derive-stability-lama-fal-plans | (3) stability request=source scale null (incl. 1800×1800 boundary) · lama 1800×2600→2 unsnapped tiles · lama/fal/clipdrop direct |
| 6 | derive-negatives-reject-loud | (3) clipdrop 4000×4200 throws /تتجاوز السقف/ · 16MP boundary no-throw (16 tiles ≤1800) · openai 540×1600 post-snap 528×1600=0.330<1⁄3 throws /خارج المدى/ · 800×2600 honest no-throw doc · NaN/∞/0/−5 source throws |
| 7 | provider-result-and-resized-guards | (4)+(5) exact/mismatch/invalid · flux expected-after-plan · stability 2048×2048 fixed-mp-ok · 2000×2200 aspect-out-of-tolerance · 1500×1500 & 2600×2600 area-out-of-range · resized-back exact/mismatch/invalid + tiled-plan target |
| 8 | assert-image-space | (6) valid → [] · HASH_INVALID@imageHash · IMAGE_DIMS_INVALID@sourceWidth/Height · BBOX_OUT_OF_BOUNDS/POLYGON_DEGENERATE/POLYGON_OUT_OF_BOUNDS driven through validateMaskGeometry · 3-issue accumulation |
| 9 | assert-export-base-dims | (7) null→original/no-clean-dims · mismatch→false/original/clean-dims-mismatch · match→clean |
| 10 | issue-codes-union-42 | (8) all 42 `as const satisfies` + `Record<...>` literal (two-way tsc drift) · length 42 · unique · PROVIDER_DIMS_MISMATCH at index 41, NOT_CLONABLE at 40 |
| 11 | plans-clone-safe-rationale-arabic | (9)+(10) 11 derivation cases: structuredClone JSON/toEqual/not.toBe · JSON round-trip · rationale non-empty + Arabic range regex |
| 12 | provider-space-import-freeze | (11) readFileSync: exactly 6 import lines, 5 unique allowed specifiers · contracts/cleaning is `import type` · no `node:` |

### Failures & honest analysis

- **Zero failures in final state.** During authoring I hit and fixed 2 failures in MY OWN tests (no other file touched): (a) my "inside crop" fixture was actually outside the crop (bbox [100,150] vs crop [200,600]) → corrected to bbox at (250,250); (b) clipdrop 4000×4000 boundary tiles = 16 (4 axis spans: 1400/1400/1400/280), not my initially miscounted 4.

### Deviations (justified)

1. **Aspect-throw example substituted:** mission suggested 800×2600 (snap→800×2592, ratio 0.3086 → throw), but in the landed code 800×2600 has maxSide 2600 > KOMA 1800 → routes to the TILED path whose per-tile requests (800×1392, 800×1152) stay in [1/3,3] — it cannot throw. Used **540×1600** (direct path; pre-snap 0.3375 in-range, post-snap 528×1600 = 0.330 < 1/3 → throws), and kept an honest counter-assertion documenting 800×2600's real tiled behavior.
2. **reAnchorOnCrop `<3-remaining-verts`:** Sutherland–Hodgman output for a closed polygon vs an axis-aligned box is provably length 0 or ≥3 when the bbox intersects (in→out transitions pair with out→in). Reached the branch via length 0: a MaskGeometry whose bbox intersects the crop while its (independent) polygon lies fully outside → `clipped.length (0) < 3` → null. This is the only reachable route; asserted as such.
3. **File B it-count 12** (mission "~11-13"): merged validateProviderResultDims+validateResizedBackDims into one dense guard `it`, merged clone-safety+rationale — keeps density high without losing any required case.
4. House style kept: Arabic headers with STAGE 05 · PHASE 06 (FR-T5-006 [+ S5-008 for B]), @shared imports, Arabic describe + kebab it + Arabic clause, frozen-table loops with per-item `expect(…, label)`, negatives classified by throw-fragment/null/codes — never message strings.

**Next actions:** none — panel complete; Phase-06 pure unit layer landed green with the full 111-file suite.

---

*End of Phase-06 verbatim archive — 10 agent reports (E01..E10; E08 = retry after first-launch context-deadline crash, crash note in the archive header). Main-Agent central acts this phase: consolidated spec + adjudications 06-1/06-2 (tiling) + central fix 06-2 applied to providerSpace.ts and proven active by direct probe; sole committer of the unified Phase-06 commit.*
