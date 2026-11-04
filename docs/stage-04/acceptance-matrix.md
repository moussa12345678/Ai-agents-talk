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
| 11 | AutoFit never unreadable | Phase 13: min-size floor + review-flag tests | **IN PROGRESS** (P12 landed: ink‑true fits — `visualOverflow`/`inkBottomPx` على TextLayoutResult + `fits: inkHeight ≤ box.h` [B01 VERDICT (د)+(ب)]؛ autofit يقصّ أقل فعلاً — بقعة S4‑013: Sans LH1.6 fs32 → بحث ينزل 32→24 بدل قصّ 16.38px بصمت والعلم يقول «يلائم»؛ قرار الوكيل على الحبري: requiredScale من inkHeight وreviewQueue يرى visualOverflow [B01 §4.3]؛ measure‑fallback parity F4 مقفلة — زوال الانكماش الكاذب (25/181 فيضاً كاذباً كان يصغّر بلا داعٍ) [C06/F06]؛ padding داخل الشريط الكتابي في autofit [B03/G03]. دليل المقاييس: line‑metrics 15 it [G02] يثبّت البقعة والحدّية والرتابة والحتمية. REMAINDER → 13: min‑size floor + review‑flag tests؛ قائمة مراجعة المحرر → 19) |
| 12 | No silent bubble overflow | Phase 13: overflow reported on ALL paths incl. pipeline (S4-007 fix) | **IN PROGRESS** (P12 landed — نصف المحرك والوكيل: `overflow` الهندسي على الشريط الكتابي ww/wh [B03] · **`visualOverflow`/`inkBottomPx` معلَنان** بحقين اختياريين بنمط `tofu`/`fontWarnings` [B01 §4.1] · **padding honored on every path incl. pipeline — بند FR‑T4‑009 يتحقق في 12**: استهلاك هندسي (ww/wh/خط الأساس/المحاذاة/العلم) + حقن bubble‑fit + تدفق pipeline/export بلا تغيير كود + بوابات `PADDING_INVALID`/`PADDING_EXCEEDS_BOX` + هوية صفرية بالبت [B03 + G03 padding‑geometry 15 + corpus T3‑26..28 (G04)] · القصّ = شبكة أمان صلبة غير مشروطة على الصندوق الكامل (عقد ADR‑0014) — وبرهان عدم قصّ أسطر الضبط (السطر ≤ ww ⊆ clip) · لا فيض كاذب تحت الضبط (width=ww ⊆ box → overflow:false) [G01 §1 وصف 7]. REMAINDER كما خططت المصفوفة نفسها: خيط warn في pipeline → 13 · قصّ المعاينة + الشارات → 17 · قائمة مراجعة المحرر → 19 [H07 §1 جدول استهلاك العلم]) |
| 13 | Rich text effects work | Phase 14: effects tests + rendered in preview AND export (S4-010 fix) | PENDING |
| 14 | Vertical text works where approved | Phase 15: vertical corpus subset | PENDING |
| 15 | Cursor & selection on mixed text | Phase 16: cluster-map caret/hit-test tests | PENDING |
| 16 | Undo/Redo sound | Phase 16/18: coalescing + 200-op stress replay (existing stress data re-run) | PENDING |
| 17 | Save/Load sound | Phase 18: round-trip + crash-recovery + migration tests | PENDING |
| 18 | Rendering matches layout | Phase 17: geometry consistency tests (model↔canvas↔page) | **IN PROGRESS** (P12 landed: **مصدر القياس الواحد مقفل** — regionOps المتقاعد بالحذف الكامل (−249 سطراً src · صفر استيرادات · سلسلة القياس الثانية lineHeight‑1.6/margin/`/\s+/` ماتت) [C07 + G06 diffs] + `measure()` = العرض المرسوم **بالبِت** عبر سلسلة ResolvedShaping المشتركة [C06/F06: measure‑parity 7 — 22/181 كسوراً مغايرة و25/181 فيضاً كاذباً قبله]؛ **lineHeight:'normal'** — تطابق صندوق السطر تلقائياً في المعاينة للخطين المقيدين (USE_TYPO_METRICS=1 وsTypo==hhea ⟵ normal = 1.703em/2.112em = عامل المحرك `resolveLineHeightEm`) [B02 VERDICT + B07/H07 probe‑B01‑os2]؛ إحداثية واحدة fit=save=export (حقن padding بدل inner=bbox−8) [B03]. DECLARED DEFERRED (خريطة H07 §1): justify/padding في DOM + قصّ المعاينة + الشارات → 17 · جسر engine‑SVG + عقد `text:layout` IPC → 16/17 · **3 انحرافات معلنة دائمة** (كاشيدا فوق حد التكافؤ `gap ≤ N×(0.5×adv(SP))` · NBSP غراء · لا انهيار فراغات)) |
| 19 | Export does not move text | Phase 19: parity harness (preview vs export glyph positions) | **IN PROGRESS** (P12 landed: justify/الكاشيدا يتدفق إلى **المسارات الستة كلها بصفر تغيير كود تصدير** — هندسة واحدة PositionedGlyph→layoutToSvg تستهلكها PNG/JPG/PDF/CBZ/ZIP/PSD (نقطي محروق من نفس SVG) [B06 §5]؛ الملاءمة والحفظ والتصدير من مصدر إحداثي واحد (حقن padding يغلق «انحراف الإحداثين» inner مقابل bbox) [B03 §0/§4‑5]؛ عقد clip مثبَّت: مستطيل الصندوق الكامل غير مشروط — **لا يقصّ أسطر الضبط أبداً** (برهان ADR‑0014) [B06 قرار 1]؛ autofit الحبري يقلّص القصّ الفعلي (S4‑013: بتر 5.9px صامت → معلَن + تصغير) [B01/G02]. REMAINDER: الـparity harness نفسه = 19 كما خططت المصفوفة) |
| 20 | Editing-Only never calls Translation API | Regression: `editing-only-flow.test.ts` + gateway spy stays green | MET-TODAY (must hold at every phase) |
| 21 | No local AI models | Dependency census + grep battery (P01-A10: zero hits today) | MET-TODAY (must hold) |
| 22 | No open CRITICAL defects | Phase 03 registry + per-phase updates; Phase 22 final parse | PENDING (1 known CRITICAL seed: S4-001 → must be fixed in-stage) |
| 23 | No unresolved HIGH defects | Same as above (S4-002..008 must close) | PENDING (HIGH ledger بعد P12: S4‑002/003/004/008 CLOSED · S4‑005 نصف (→16) · S4‑006 (→16/18) · **S4‑007 شريط padding يُشطب في P12** — الباقي inscribed geometry → 13 وoverflow threading → 13/19 [B03 §6‑6/C07 §3‑8]) |
| 24 | All required tests pass | CI per commit + Phase 21 full battery (242 stage baseline; 455 at P11 gate; **51 files / 599 tests after P12** — V03 re-count pending) | PENDING (interim بعد P12: **51 ملفاً / 599 اختباراً في تشغيلة واحدة** — 597 ناجحاً + تخطيان موثقان (كسر الخطية يحتاج خطاً مصطنعاً · MP‑5b)؛ من 45/455 (بعد التقاعد 44/447 ثم البطاريات: kashida 68 + kashida‑justify 35 + line‑metrics 15 + padding‑geometry 15 + measure‑parity 7 + zero‑identity 7 + kashida‑fallback‑interaction 5 + إضافات الملفات القائمة) · البطارية النهائية = Phase 21 كما خططت المصفوفة) |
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
| F12‑د | **WYSIWYG** (المصفوفة #12/#18/#19 بحسب H07) | #12/#18/#19 | **IN PROGRESS** (بمعجم المصفوفة) | **خريطة H07 §1**: 5 بنود تتحسن في 12 (منها lineHeight:'normal' في جهة المعاينة نفسها) · 6 تتأخر معلنة (المستودع الغالب 17) · **3 انحرافات معلنة دائمة لا يغلقها الجسر** | يكتمل **17/19** (#18→17 · #19→19 · #12→13 مع شارات 17 وقائمة 19) |
| F12‑هـ | **مصدر قياس واحد** (FR‑T4‑014 · مبدأ ADR‑0013) | #18/#19 | **MET** | C07 (الحذف الكامل: regionOps −249 سطراً · −12 اختباراً +4 مرحّلة إلى maskOps · grep نظافة صفر مطابقات في src/tests/scripts) + G06 (diffs حرفية) + F4: C06/F06 (measure عبر السلسلة المحلولة — Δ=0 بالبت؛ measure‑parity 7) + دبوس تقارب الوكيل agent.test:272 | 12 |

**تحوط للمدققين (المرحلة 22):** كل حالة أعلاه بدليل منفذ مقيس من الكود الهابط (رأس عمل المرحلة 12)؛ الأحكام
النهائية تبقى في 22 وحدها. #22 غير ممسوس في 12 (خلية «seed» فيها أقدم من قرار ADR‑0008 وتُترك لتحرير
المدققين).
