# STAGE 04 — ACCEPTANCE MATRIX (PHASE 01)

**ZENITH AI MANGA STUDIO — Arabic RTL Typesetting Engine (Stage 4 of 8)**
Baseline `main @ 5f3f0e5` · Frozen 2026-11-02. Status values: PENDING / IN PROGRESS / MET / NOT MET /
BLOCKED(documented). This matrix is the single acceptance tracker for the stage; final verdicts are
issued only in Phase 22 with evidence.

## Definition of Done (26 items) — verification method and status

| # | Criterion (stage brief §11) | Verification method (planned) | Status |
|---|---|---|---|
| 1 | Arabic shaping correct | Phase 08/20: shaping tests incl. all joining forms + lam-alef + golden render diff | PENDING |
| 2 | Text direction correct | Phase 07/20: bidi test matrix (UAX#9 cases) + corpus | PENDING |
| 3 | Mixed RTL/LTR correct | Phase 07/15/20: mixed-run corpus + visual regression | PENDING |
| 4 | Numbers & punctuation sound | Phase 07/15/20: EN/AN/mixed-digit corpus (incl. S4-009 pin) + ، ؛ ؟ «» cases | PENDING |
| 5 | Harakat never separate from bases | Phase 06/08/20: cluster tests + mark-placement pixel checks (S4-002 fix) | PENDING |
| 6 | HarfBuzz integration proven by test | Phase 08: shaping tests against real WASM (already 17/17 today — extend) | PENDING |
| 7 | OpenType features per font support | Phase 09: feature-detection tests (query + apply kern/mark/mkmk) | PENDING |
| 8 | Font fallback works | Phase 10: coverage/fallback tests (missing glyph → chain, no tofu) | PENDING |
| 9 | Font profiles persisted | Phase 10/18: save/load + `font_profiles` wired + migration test | PENDING |
| 10 | Line breaking correct | Phase 11: break test battery (grapheme/punctuation/long words/mixed); Phase 12: justify/kashida + measure parity (FR-T4-008 alignment clause · S4-011 remainder · F4) | **MET** (P11-A10: battery 30 its + corpus 14 entries + 19,346/19,346 LineBreakTest + kinsoku/harakat/emergency sweeps 0 violations · **P12 extension (landed)**: justify/kashida landed — kashida 68 [D07] + kashida-justify 35 [G01] + measure-parity 7 [F06] + zero-identity canary 7 [G05]; announcements `KASHIDA_JUSTIFIED_LINE`/`_DEFICIT`/`JUSTIFY_LINE_UNEXPANDABLE` بصيغة `CODE:<n>`; wrap truth bit-exact under fallback chains [C06/F06]) |
| 11 | AutoFit never unreadable | Phase 13: min-size floor + review-flag tests | **MET** (P13 landed: **أرضية 10 مقيسة على المحرك الحقيقي** — `MIN_READABLE_FONT_PX=10` في bubbleShape.ts:44 (C03 §7/E05 §1-ج) والحقن `Math.max(style.minFontSize ?? 0, MIN_READABLE_FONT_PX)` بديل الـ8 الصمّاء zenithAgent.ts:379 (E02 §3) ⇒ عند الفشل **fs=10 بالضبط مع overflow=true** — لا نزول تحت 10: TEXT100 (101 كلمة/495 محرفاً) في 150×100 ⇒ **fs=10 · 15 سطراً · heightPx=240** · inkBottomPx=245.030 · طوارئ=false (فشل ارتفاعي صرف — maxW=142 ≤ ww)؛ الفارق عن P12 مقيس لا مفترض: min=8 القديم ينزل فعلاً إلى 8 (12 سطراً · heightPx=153.6)؛ حضيض المستخدم محفوظ: min=14 ⇒ fs=14 (21 سطراً · 470.4 — الحقن max لا MIN_ وحدها)؛ الحد الفاصل h*=58 (fs=10 يلائم بالضبط — لا علم) وجاره 57 (فيض حبري بحت — انحراف القناتين الموثق: وكيل OVERFLOW_INK/أنابيب علم أرضية)؛ حتمية البحث (نداءان متطابقان — NFR-T4-001). **FLOOR_REACHED معلن**: الوكيل `reviewQueue` بعلم FLOOR_REACHED (zenithAgent.ts:423 — autofit∧overflow — E02 §4) والأنابيب خيط warn `MINFONT_FLOOR:` (fs≤10∧(overflow∨visual) — ≡FLOOR_REACHED، runtime.ts:593). الدليل: **`floor-autofit.test.ts` — 13 it هابطة كلها خضراء** (مرآتا القناتين على القرار المنفَّذ + دبوس القيمة `MIN_READABLE_FONT_PX === 10` مُفعَّل — G02/IMPL-13b) + كوربوس v6 **T3-33** (المقعّر L: fs=10=الأرضية · 16 سطراً · heightPx=240 · overflow+visualOverflow صادقان بلا طوارئ — G04) + المعادلة الجامعة H05 §3: «اتّساع فوق الأرضية ∨ إعلان عند الأرضية — بلا حالة ثالثة». REMAINDER مسجّل: قائمة مراجعة المحرر → 19) |
| 12 | No silent bubble overflow | Phase 13: overflow reported on ALL paths incl. pipeline (S4-007 fix) | **MET** (P13 landed — النصف المفقود من P12 (خيط pipeline) هبط: **خيط الفيض في قناة job_events عبر invalidWarnings** — البادئات `OVERFLOW_GEO:`/`OVERFLOW_INK:`/`MINFONT_FLOOR:`/`SHAPE_INVALID:` تُدفع في `addJobEvent('warn')` بقوالب عربية مغلقة (runtime.ts:583-597 → :607 — E03 §4 + C05 §5) وقراءة SQL مباشرة (فخ onEvent الموثق B06 §3)؛ و**inscribed يقيس الفيض على الشريط الحقيقي** — الحشية الرباعية المشتقة من شكل الفقاعة (`classifyRegionShape`→`inscribedPadding` — bubbleShape.ts) تُضيّق ww/wh فتُغلق هروب **115.9px/جهة** المقيس (A06 §4.2: fs 20→16 وهروب 0px — H07 §2 صنف أ) وكل هروب متبقٍّ محاصر بclip غير مشروط عند bbox (ADR-0014) — «فيض صامت مستحيل بالبناء» (H05 §3: البوابات :437/:589/:1013/:1016-1018 + قناتا E02/E03). الدليل: **p23-pipeline-regressions +9 it هابطة خضراء** (G03 — قوالب حرفية مقيسة: GEO «حجم 40px — ارتفاع النص 80px في شريط كتابي 76px» · INK «حبر النص ينزل حتى 67.6px وقاع الشريط الكتابي 51px» · FLOOR «أرضية أصغر حجم مقروء (10px) — ارتفاع 16px في شريط 15px» · SHAPE «TOO_FEW_VERTICES — 2 < 3 رؤوس مفيدة … (300×90px)» + سلبية mock نقية: صفر أحداث warn + استقلالية المعرفات + سحابة D03 تقلب الملاءمة) + أعلام الوكيل reviewQueue بأنواع BubbleFlagCode الأربعة (zenithAgent.ts:415-423 — E02 §4) + مرايا القناتين في floor-autofit (IMPL-13b §1-أ-3) + كوربوس v6 T3-30..35 (G04 — 71 توقعاً مقفلاً) + الدبوس المعاد agent.test.ts:272. عقد مؤجل مسجّل: **خيوط QC الكاملة → 20** · **قائمة مراجعة المحرر → 19** · شارات المعاينة → 17) |
| 13 | Rich text effects work | Phase 14: effects tests + rendered in preview AND export (S4-010 fix) | **MET** (P14 landed: **المزدوج مقيساً** — التصدير عبر القمع الواحد بعد إنقاذ PL3-094 (إصلاح P23 نفسه كان معطوباً: clip على `<path>` متحوّل يقصّ 100% من الحبر — اكتشاف P14-A06: alphaPx **0→2,906** + changed=5,641/240,000 + greenPx=1,495 + فارغة≡غائبة بالبت) والكومة تعبر الأزقة الست (fx-mode + compositeEffects + طبقة PSD `:fx` قبل الحبر + ensureAlpha يغلق PL3-146) · المعاينة `effectsCss` تقريب CSS معلن فوق div النص (إحياء `effects:validate` بأول مستدعٍ إنتاجي + إصلاح NEW-03-04 + letterSpacing/italic) · **بوابة V2 المصنّعة** (validateEffectStackV2: 9 أكواد عربية + نطاقات مبررة قياسياً + سقف 32) · **effectPad** (hollow=w/2 تصحيح مؤسِّس · تناظر مضاد T⁻¹ للدوران · الدمج قبل inscribed — هوية بلا كومة بالبت) · **خيط EFFECTS_INVALID** بقناتين (job_events بقوالب B04 + reviewQueue) + إصلاح محو batch-format [P0] (B03: after لكل كتلة) · بطاريات: effects-contract 36 + effect-pad 12 + l2-effects-render 13 + export-effects 9 + effects-preview 8 + jsdom 3 + كوربوس v7 (T3-36..42 = **90 مدخلاً**) · 59 ملفاً/787 اختباراً (786✓+تخطٍّ موثق) · typecheck 0/0 · lint 0/166 · build ✓ · حتمية SHA-1 عابرة للنداءين (70,922B/ebeec54c بعد إزالة 0.85 المصلّدة — تنبؤ J03 −15B مثالي)) REMAINDER: تكافؤ البكسل الكامل معاينة/تصدير → 17 (انحراف معلن) · قائمة مراجعة المحرر → 19 |
| 14 | Vertical text works where approved | Phase 15: vertical corpus subset | PENDING |
| 15 | Cursor & selection on mixed text | Phase 16: cluster-map caret/hit-test tests | PENDING |
| 16 | Undo/Redo sound | Phase 16/18: coalescing + 200-op stress replay (existing stress data re-run) | PENDING |
| 17 | Save/Load sound | Phase 18: round-trip + crash-recovery + migration tests | PENDING |
| 18 | Rendering matches layout | Phase 17: geometry consistency tests (model↔canvas↔page) | **IN PROGRESS** (P12 landed: **مصدر القياس الواحد مقفل** — regionOps المتقاعد بالحذف الكامل (−249 سطراً src · صفر استيرادات · سلسلة القياس الثانية lineHeight‑1.6/margin/`/\s+/` ماتت) [C07 + G06 diffs] + `measure()` = العرض المرسوم **بالبِت** عبر سلسلة ResolvedShaping المشتركة [C06/F06: measure‑parity 7 — 22/181 كسوراً مغايرة و25/181 فيضاً كاذباً قبله]؛ **lineHeight:'normal'** — تطابق صندوق السطر تلقائياً في المعاينة للخطين المقيدين (USE_TYPO_METRICS=1 وsTypo==hhea ⟵ normal = 1.703em/2.112em = عامل المحرك `resolveLineHeightEm`) [B02 VERDICT + B07/H07 probe‑B01‑os2]؛ إحداثية واحدة fit=save=export (حقن padding بدل inner=bbox−8) [B03]. DECLARED DEFERRED (خريطة H07 §1): justify/padding في DOM + قصّ المعاينة + الشارات → 17 · جسر engine‑SVG + عقد `text:layout` IPC → 16/17 · **3 انحرافات معلنة دائمة** (كاشيدا فوق حد التكافؤ `gap ≤ N×(0.5×adv(SP))` · NBSP غراء · لا انهيار فراغات)) · **P13: انحراف معلن جديد** — قيم fontSize النهائية أصغر حيث يوجد شكل منحنٍ (inscribed يزاح الأسطر داخل الشريط المنقوش: 20→16 حالة A06، والنص الأطول 20→15) — تغير قيمي معلَن عبر الأعلام + خيط OVERFLOW_GEO/INK/MINFONT_FLOOR (H07 §2 صنف ج)؛ صنف rect-prior = هوية بالبت مع P12/1.3.0 (صنف ب)؛ المعاينة تلتقط الحجم الأصغر تلقائياً عبر style.fontSize المحفوظ حصراً — هندسة inscribed لا تصل المعاينة (عقد text:layout IPC + overflow:hidden يظل 17) · **P14: انحراف معلن جديد** — تأثيرات النص في المعاينة تقريب CSS فوق div النص نفسه (Chromium يبقى مشكِّل النص كما اليوم): جدول تحويل موثّد `TextEffectStack→CSS` في وحدة نقية (effectsCss.ts — fxcss:v1): outline→`-webkit-text-stroke`+paint-order · shadow→text-shadow بσ مطابق · glow→ظلان صفريا الإزاحة · gradient→linear-gradient(+90°)+background-clip:text · hollow→شفاف+حد · rotation/scale→transform حول 50% 50% · opacity→سمة — بمصدر الحقيقة الواحد ذاته (TextEffectStack). الانحرافات المعلنة تحت العنوان: محركا raster مختلفان (Chromium×librsvg) · background-clip يرسم التدرج تحت الظل (عكس المحرك) · هندسة التدرج على صندوق النص لا كانفس الصفحة · خانة حد واحدة (hollow تطغى على outline) · italic معاينةً فقط (NEW-14-G1: تصديرها فجوة مسجلة) · أثر ::selection الشفاف. حد السمك الغالب: حد سميك فوق غليفات صغيرة يبتلع التدرج عمداً (تشخيص CP4 مقيس: 4px⇒warm=0 · 1px⇒658 — والمرآة الكرومية نفسها). العقد: الجدول يُستبدل بطبقة PNG من المحرك عبر قناة effects:render عند جسر 16/17 (تصميم B02 محفوظ) — صفر قنوات IPC جديدة في 14 |
| 19 | Export does not move text | Phase 19: parity harness (preview vs export glyph positions) | **IN PROGRESS** (P12 landed: justify/الكاشيدا يتدفق إلى **المسارات الستة كلها بصفر تغيير كود تصدير** — هندسة واحدة PositionedGlyph→layoutToSvg تستهلكها PNG/JPG/PDF/CBZ/ZIP/PSD (نقطي محروق من نفس SVG) [B06 §5]؛ الملاءمة والحفظ والتصدير من مصدر إحداثي واحد (حقن padding يغلق «انحراف الإحداثين» inner مقابل bbox) [B03 §0/§4‑5]؛ عقد clip مثبَّت: مستطيل الصندوق الكامل غير مشروط — **لا يقصّ أسطر الضبط أبداً** (برهان ADR‑0014) [B06 قرار 1]؛ autofit الحبري يقلّص القصّ الفعلي (S4‑013: بتر 5.9px صامت → معلَن + تصغير) [B01/G02]. REMAINDER: الـparity harness نفسه = 19 كما خططت المصفوفة) · **P13: صفر تغيير كود تصدير** — سطران عابران فقط (ipc.ts:501 · runtime.ts:695: `style: {...b.style, padding: quad}` اشتقاقاً عابراً لا يُحفظ) والستة مسارات تحرق بكسلاتها من **نفس SVG** عبر القمع الواحد rasterizeTextLayer (H07 §1/§6 — صفر انزياح داخلي بين PNG/PDF/JPG/CBZ/ZIP/PSD) · تكافؤ fit=export على quad مشتقة طازجة في الموقعين (S15/S16 + inscribed-identity أ‑٤) · Z13-توافقية: مشاريع ما قبل 13 (polygon=null كله) تُصدَّر **بالبِت** كما كانت (C07 §5) · صفر دبابيس تصدير تنكسر (H07 §4) |
| 20 | Editing-Only never calls Translation API | Regression: `editing-only-flow.test.ts` + gateway spy stays green | MET-TODAY (must hold at every phase) |
| 21 | No local AI models | Dependency census + grep battery (P01-A10: zero hits today) | MET-TODAY (must hold) |
| 22 | No open CRITICAL defects | Phase 03 registry + per-phase updates; Phase 22 final parse | PENDING (1 known CRITICAL seed: S4-001 → must be fixed in-stage) |
| 23 | No unresolved HIGH defects | Same as above (S4-002..008 must close) | PENDING (HIGH ledger بعد P13: **S4-007 CLOSED-13** — inscribed geometry + تخزين المضلع (وقف null-writes) + خيط الفيض الأنبوبي (E07 §2-CP6: current-defects.md:18 → CLOSED-13 + ملحق المرحلة 13)؛ مسجّل → 19: قائمة مراجعة المحرر) ⇒ المغلق **S4-002/003/004/007/008 = 5 من 7** HIGH · الباقي: S4-005 نصف (→16) · S4-006 (→16/18) · عيب HIGH واحد جديد في 13: **S4-018** فجوة أرضية fit@8/export@10 — اكتُشف (C03) وأُغلق في 13 نفسها (حقن max — دفتر I02)، فلا HIGH مفتوحاً جديداً · الحكم النهائي في 22 بعد إغلاق 16/18) |
| 24 | All required tests pass | CI per commit + Phase 21 full battery (242 stage baseline; 455 at P11 gate; 51 files / 599 tests after P12; **54 files / 703 tests after P13** — V03 re-count pending) | PENDING (interim بعد P13 (مقيس عند الهبوط): **54 ملفاً / 703 اختبارات في تشغيلة واحدة — 702 ناجحاً + تخطٍّ موثق واحد** (Liberation على لينكس — قائم قبل 13)؛ من 51/599: +بطاريات 13 (bubbleShape 64 + floor‑autofit 13 + inscribed‑identity 4 + خيط الفيض +9 + تخزين CASE +9 + padding‑geometry +2) + كوربوس v6 (T3 29→35 = 83 مدخلاً + 71 توقعاً) + دبابيس معادة (agent:272 · p23 PL3-119) · typecheck 0/0 · lint 0 أخطاء/165 تحذيراً (+1 عن أساس 164) · build ✓ · دفتر G07 توقّع 693 والانزياح موثق (V03 يعيد القياس مستقلاً ويصالح) · البطارية النهائية = Phase 21 كما خططت المصفوفة) |
| 25 | Windows CI green | `windows-build.yml` runs on the stage branch (runner-verified, never simulated) | PENDING |
| 26 | Independent review complete | Phase 22: 10 independent agents re-derive claims, re-run tests, re-compare corpus | PENDING |

## Acceptance verdicts available (stage brief §11)

`PASSED` (evidence-backed only) · `PASSED WITH DOCUMENTED LIMITATIONS` · `BLOCKED` · `FAILED`.
Percentages may only be quoted with explicit scope + the actual test list backing them.

## Interim status after PHASE 01

- **PHASE 01: PASSED WITH DOCUMENTED LIMITATIONS** — gate verified green (§2 of requirements-freeze);
  limitations = contract gaps (items 5/6 of prerequisites) owned by Stage 4 Phase 05, plus the S4-001
  dual-engine parity risk that Phase 05 must decide first.
- Overall stage status: **IN PROGRESS — Phases 02…22 pending** (see `docs/PROGRESS/STAGE_04_PROGRESS.md`).

## Interim status after PHASE 12 (2026-11-03, session 6)

- الصفوف الممسوسة (7): **#10** MET ثابتاً بدليل ممدود (justify/kashida + F4) · **#11/#12/#18/#19** PENDING →
  **IN PROGRESS** (هندسة المرحلة هبطت؛ تكملتها المسندة 13/17/19 بنص المصفوفة) · **#23/#24** PENDING بتعليق
  تقدم موثق. #20/#21 (MET-TODAY «must hold») صمدا في تشغيلة 12 (51/599) و#22 غير ممسوس (جسر S4-001 =
  16/17). رصيد MET بعد 12: 1 غير مشروط (#10) + 2 شرطيين (#20/#21) من 26 · 4 IN PROGRESS · 19 PENDING —
  **المرحلة 12 لا تقلب أي صف PENDING إلى MET كامل** لأن كل صفوفها المسندة تُكمل في 13/17/19 بحكم نص
  المصفوفة نفسها؛ مكسبها الحقيقي على مستوى الميزة: 4 MET + 1 IN PROGRESS من 5 (السجل الفرعي أدناه).
  *(«PARTIAL» ليست في معجم المصفوفة — صيغت IN PROGRESS: التدرج مقصود بالتصميم، عمود الطرق يسند كل
  بند لمرحلته والأحكام النهائية في 22 حصراً.)*
- العدّان بعد 12 (مقيس، لا متوقع): 45/455 → تقاعد regionOps 44/447 → **51 ملفاً / 599 اختباراً** (597 ناجحاً +
  تخطيان موثقان) في تشغيلة واحدة. V03 «العادّ» يعيد القياس مستقلاً عند لوحة التحقق ويصالح أي تفاوت.

### السجل الفرعي — معايير ميزة المرحلة 12 (طراز المصفوفة؛ لا تمس الـ26 المجمدة)

> معايير الميزة الخمسة بلا صفوف DoD مخصصة في المصفوفة؛ هذا السجل الفرعي (F12‑x) يعطيها بيتاً بنفس الطراز
> (معيار × حالة × دليل × مرحلة الإكمال) بحيث لا تسقط صامتاً (NFR‑T4‑008). الترقيم داخلي لهذا السجل.
> إسناد justify إلى #10 حكم ربط (مجموعة FR‑T4‑007/008 في §7 — لا صف آخر فيها)؛ إن أعاد مدققو 22 التحبير
> فهذا السجل هو البيت البديل الدائم.

| # | معيار الميزة (الربط) | الصفوف الحاملة | الحالة بعد 12 (منفذ) | الدليل | الإكمال |
|---|---|---|---|---|---|
| F12‑أ | **justify/الكاشيدا** (FR‑T4‑008 · بقية S4‑011) | #10 (+ انعكاسات #12/#18/#19) | **MET** | بطارية G01 kashida‑justify **35 it** (7 describe: البوابة/هوية الصفر · الشريحة 1 · الحبري/الشريحة 2 · الحارس الجمعي/الحتمية · absCluster · الإعلانات/الطوارئ · سيناريوهات H05) + D07 kashida 68 + **الإعلانات**: `KASHIDA_JUSTIFIED_LINE`/`_DEFICIT`/`JUSTIFY_LINE_UNEXPANDABLE` بصيغة `CODE:<n>` + عقد Σ‑exactness (TOL=0.001) ونطاق التكافؤ H‑M3 + هوية الصفر G05 (7) + styleHash/DB (F04) | 12 (محرك+تصدير)؛ justify في DOM = 17 **بانحراف معلن** (فراغات فقط بلا كاشيدا) |
| F12‑ب | **padding على كل مسار** (بند FR‑T4‑009 · شريط S4‑007) | #11/#12 | **MET** | G03 padding‑geometry 15 it (الكناري الثلاثي بالبت · عرض اللف 81/80 · خط الأساس 38.208 · جدول محاذاة 12 خلية · فيض RTL −86 · البوابات بمستويين · styleHash `b6364abd≠264305c5` · دبوس 1.4.0) + corpus T3‑26..28 (G04 — الكوربوس v5: T3=29/الإجمالي=77) + البوابتان + طفرة «الغائب≠الصفر» تقتل 5 اختبارات (أنياب مثبتة) | 12 (محرك)؛ padding في DOM = 17 |
| F12‑ج | **مقاييس الأسطر/القصّ** (بقية S4‑013 المسندة للمرحلة 12) | #11/#12 (+ #18/#19 للانحراف المعلن) | **MET** | G02 line‑metrics 15 it/64 توكيداً (الدبابيس 34.208/43.968/54.496/67.584 · **بقعة S4‑013**: overflow=false ∧ visualOverflow=true ∧ inkBottomPx=67.584 · الحزام [0.5,8] · 'normal' 1.703/2.112 · دبوس baselineY متعدد الفقرات) + VERDICTs B01/B02 + عقد clip في ADR‑0014 | 12 — عدا قصّ المعاينة الذي وعد ADR‑0010 نفسه بـ17/19 (لا يُنقل إلى 12) |
| F12‑د | **WYSIWYG** (المصفوفة #12/#18/#19 بحسب H07) | #12/#18/#19 | **IN PROGRESS** (بمعجم المصفوفة) | **خريطة H07 §1**: 5 بنود تتحسن في 12 (منها lineHeight:'normal' في جهة المعاينة نفسها) · 6 تتأخر معلنة (المستودع الغالب 17) · **3 انحرافات معلنة دائمة لا يغلقها الجسر** | يكتمل **17/19** (#18→17 · #19→19 · #12→13 مع شارات 17 وقائمة 19) — **تحديث 13: بند #12→13 تمّ** (خيط job_events عبر invalidWarnings + inscribed على الشريط الحقيقي — G03/H07)؛ بقية F12‑د كما هي: شارات المعاينة وقصّها → 17 · قائمة مراجعة المحرر → 19 · خيوط QC الكاملة → 20 |
| F12‑هـ | **مصدر قياس واحد** (FR‑T4‑014 · مبدأ ADR‑0013) | #18/#19 | **MET** | C07 (الحذف الكامل: regionOps −249 سطراً · −12 اختباراً +4 مرحّلة إلى maskOps · grep نظافة صفر مطابقات في src/tests/scripts) + G06 (diffs حرفية) + F4: C06/F06 (measure عبر السلسلة المحلولة — Δ=0 بالبت؛ measure‑parity 7) + دبوس تقارب الوكيل agent.test:272 | 12 |

**تحوط للمدققين (المرحلة 22):** كل حالة أعلاه بدليل منفذ مقيس من الكود الهابط (رأس عمل المرحلة 12)؛ الأحكام
النهائية تبقى في 22 وحدها. #22 غير ممسوس في 12 (خلية «seed» فيها أقدم من قرار ADR‑0008 وتُترك لتحرير
المدققين).

## Interim status after PHASE 13 (2026-11-05, session P13)

- الصفوف الممسوسة (6): **#11/#12** IN PROGRESS → **MET** (الأرضية 10 المقيسة + FLOOR_REACHED معلَناً في القناتين —
  G02: floor-autofit 13 it؛ والخيط OVERFLOW_GEO/INK/MINFONT_FLOOR/SHAPE_INVALID في job_events عبر invalidWarnings
  مع inscribed يقيس على الشريط الحقيقي — G03: 9 it · إغلاق هروب 115.9px [A06/H07]) · **#18/#19** IN PROGRESS
  ثابتين بانحراف معلن جديد (قيم fontSize أصغر عند inscribed عبر القمع الواحد — صفر كود تصدير [H07 §2]) ·
  **#23** PENDING بدفتر 5/7 HIGH مغلقة (S4-007 CLOSED-13 + S4-018 HIGH مكتشف ومغلق معاً في 13 — دفتر I02) · **#24** PENDING بعدّاد مقيس
  54/703 (702✓ + تخطٍ موثق واحد) [G07/IMPL]. #20/#21 (MET-TODAY) صمدا في تشغيلة 13 (سلبية mock نقية: صفر أحداث warn — G03 it-1).
- رصيد MET بعد 13: **3 غير مشروط (#10/#11/#12) + 2 شرطيين (#20/#21) من 26** · 2 IN PROGRESS · 19 PENDING —
  المرحلة 13 تقلب أول صفين منذ 12 (صفوفها المسندة أُكملت في 13 نفسها بنص المصفوفة: min-size floor + خيط pipeline).
- العدّان بعد 13 (مقيس عند الهبوط لا متوقع): 51 → **54 ملفاً** · 599 → **703 اختبارات** (702 ناجحاً + تخطٍ موثق واحد —
  Liberation/لينكس، قائم قبل 13)؛ دفتر G07 توقّع 693 — الانزياح (+10) موثق ببطاريات أوسع (bubbleShape 64 لا 56 [G01] · تخزين 9 لا 8
  [+حالة 513 رأساً — IMPL-13a])؛ V03 «العادّ» يعيد القياس مستقلاً عند لوحة التحقق ويصالح أي تفاوت.
- البوابات المقيسة عند الهبوط: typecheck 0/0 · lint 0 أخطاء/165 تحذيراً (+1 فقط عن أساس 164) · build ✓ · محرك التخطيط
  وexportService وvalidation صفر تعديل (شهادة git diff فارغة) · كوربوس v6 (T3 29→35 = 83 مدخلاً + 71 توقعاً).
- *(الأحكام النهائية في 22 حصراً؛ السجل الفرعي F12‑د «WYSIWYG» يُعلّق مكتمله: #12→13 تمّت · شارات 17 · قائمة 19 · خيوط 20.)*
