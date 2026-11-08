# STAGE 04 — REQUIREMENTS FREEZE (PHASE 01)

**ZENITH AI MANGA STUDIO — Arabic RTL Typesetting Engine (Stage 4 of 8)**

- Frozen: 2026-11-02 · Baseline: `main @ 5f3f0e5` (full SHA `5f3f0e571bf963372b53b69958ee97036d80a425`)
- Working branch: `stage-4/arabic-rtl-typesetting` (created from the baseline; main untouched)
- Produced by the Main Agent from 10 real independent subagents (P01-A01..A10 — verbatim reports in
  `docs/stage-04/agents/phase-01-reports.md`) plus its own gate replay. Every claim below is backed by a
  command, a file path, or an agent citation. Honest-status vocabulary: PASSED / PASSED WITH
  DOCUMENTED LIMITATIONS / BLOCKED / FAILED.

---

## 1. Stage identity and scope lock

Stage 04 builds **one professional Arabic RTL typesetting engine inside the existing Zenith app**. It is
not a text editor rebuild and not a re-implementation of earlier stages.

**IN scope (18 capabilities, locked):**

1. Arabic shaping (HarfBuzz-driven, contextual joining forms) 2. Unicode processing (grapheme clusters,
combining marks, normalization policy) 3. Bidirectional text (UAX #9-grade) 4. HarfBuzz integration
5. OpenType features (feature detection + application) 6. RTL paragraph layout 7. Mixed Arabic/English
layout 8. Font management (discovery, profiles, fallback, coverage) 9. Automatic line breaking
10. Automatic text fitting 11. Bubble-aware layout 12. Text metrics 13. Arabic typography rules
14. Text effects 15. Vertical text support (where approved) 16. Rendering integration
17. Editable text geometry 18. Screen/export rendering consistency (parity).

**OUT of scope (locked):** new translation engine · Story Memory rebuild · OCR · text detection ·
inpainting · image-editor rebuild · new AI-agent system · local AI models or weights ·
hiring/accounts/payments. Linking to Stage-3 *outputs* is allowed via contracts only; Stage-3
responsibilities are never re-implemented here.

**Cloud-AI policy:** typesetting is local programmatic processing (Unicode/HarfBuzz/OpenType/Bidi/
fonts/layout/canvas). It must function with **zero** AI API calls. Mode A (Editing-Only) must remain
AI-call-free (verified today — see §2 item 7).

## 2. Entry-gate verification results (all executed 2026-11-02)

| # | Gate check | Result | Evidence |
|---|---|---|---|
| 1 | Remote repo state | **VERIFIED** — private repo, default branch `main`, HEAD `5f3f0e5` = merge of PR #3 | GitHub API (token used in-memory only; zero residue in `.git`) |
| 2 | Previous audit PR | **VERIFIED** — PR #2 (`pre-layer-3/full-hardening`) MERGED 2026-11-01T22:12:22Z; PR #3 (`pre-layer-3/gate-closure`, P23 — 24/24 HIGH closed) MERGED 2026-11-02T14:44:35Z; no open PRs | `gh-api/prs.json` |
| 3 | Last accepted baseline | **VERIFIED** — `main @ 5f3f0e5`: owner-merged, Linux CI run #37 `success` + Windows Build & Smoke run #17 `success` at that exact SHA (2026-11-02T14:44:39Z) | `gh-api/runs.json` |
| 4 | Layer 3 status | **VERIFIED INCOMPLETE** — only Phase 01 (requirements freeze) on branch `layer-3/cloud-arabic-translation` @ `a2f9fe8` (CI green, **unmerged**). No translation execution code exists (contextEngine = prompt/context seed only). Stage 4 must not create a runtime dependency on it | P01-A01 (git show of branch docs + ledger) |
| 5 | Translation data contracts | **PARTIAL** — planned contracts documented in Layer-3 P01 (4 styles, 8 text types mapped 1:1 onto `RegionType`, 1–2 alternatives/segment, QA states); code-wise only `translations` table + `StrictTranslationPayload`. Stage 4 defines its own intake contract (FR-T4-018) | P01-A01 |
| 6 | Intake interface for typesetting | **GAP → Stage 4 Phase 05 deliverable** — no explicit intake interface today; pipeline `typesetting` step (runtime.ts:440–516) hardcodes style+font | P01-A01 |
| 7 | Editing-Only mode independence | **VERIFIED** — `MODE_A_NO_AI` guard (runtime.ts:55–57), per-step guards, agent refuses `meta.mode==='editing'` (zenithAgent.ts:376–378), 8 editing IPC channels pure-local, integration test spies gateway (0 calls, empty `api_usage`) | P01-A10 (re-derived) |
| 8 | Current Bidi engine | **AUDITED** — `bidi.ts` (147 L) "UAX#9-lite": run-level, no X-rules/isolates/N0/L1, EN/AN collapsed; PL3-092/093 fixes verified in code (bidi.ts:34–42, 71–78) | P01-A04 |
| 9 | Current HarfBuzz integration | **AUDITED** — `shaping.ts` (143 L): lazy WASM, pooled buffer (PL3-176 fix verified, shaping.ts:39–52), clusters preserved but run-relative; script/lang/VF/features not controlled | P01-A05 |
| 10 | Current Text layout | **AUDITED** — `layout.ts` (203 L): shaped-width greedy wrap, bounded binary-search autofit (floor `max(4,…)`), RTL spill side correct; bbox-only fitting, no padding in pipeline path | P01-A07 |
| 11 | Rendering pipeline | **AUDITED — CRITICAL GAP** — screen preview is DOM/CSS (Chromium shapes text; EditorWorkspace.tsx:134–171, no `<canvas>`/`fillText` anywhere); export is HarfBuzz→SVG→sharp. **Two independent layout engines = WYSIWYG parity broken** (corroborated independently by A01, A04, A05, A08, A09) | P01-A09 |
| 12 | Export pipeline | **AUDITED** — 6 formats real (PSD/PNG/JPG/PDF/CBZ/ZIP); PL3-094 export-clip + PL3-145 (mapLimit 4, format validation, zip64 guard) verified in code | P01-A09 |
| 13 | Tests & golden corpus | **REPLAYED GREEN** — typecheck exit 0; lint exit 0 (0 errors/161 warnings); **242/242 tests, 29 files** (~12.8 s), reproduced independently by P01-A10 (12.25 s, identical counts); corpus = 39 entries (12 bidi / 12 shaping / 15 layout), deterministic ×2, ≥200 assertions | Main agent logs + P01-A10 |

**Phase-01 gate verdict: PASSED WITH DOCUMENTED LIMITATIONS → Stage 4 is authorized to start.**
Overall agent verdict: **GO-WITH-RISKS** (A01: GO; A02–A10: GO-WITH-RISKS). Risks are registered in §5
and become the Phase-03 defect-registry seed.

## 3. Frozen functional requirements

IDs `FR-T4-xxx`. "Shaped truth" = measurements from HarfBuzz glyph advances/offsets, never character counts.

- **FR-T4-001 Arabic shaping** — all Arabic text is shaped by HarfBuzz with correct joining/contextual
  forms; no presentation-form substitution; no manual mirroring (HarfBuzz mirrors).
- **FR-T4-002 Unicode processing** — code-point-safe iteration; grapheme-cluster boundaries respected in
  selection/delete/copy/paste/measure/break; combining marks + Arabic diacritics never separated from
  bases; ZWJ/ZWNJ/tatweel handled; non-destructive normalization policy (NFC at ingestion, original
  string preserved); surrogates + invalid input safe.
- **FR-T4-003 Bidi engine** — paragraph direction resolution, run splitting with EN/AN distinction,
  neutrals resolution incl. line-initial (PL3-093), paired brackets (N0), isolates/embedding controls
  (X-rules) or a documented deviation ADR per item; logical order is never lost; no manual reversal
  (run-array reordering only).
- **FR-T4-004 HarfBuzz integration** — pooled buffers (no leak regression of PL3-176), cluster→source
  mapping with **absolute** text indices (caret/hit-testing enabler), explicit script/language/direction,
  verified buffer lifecycle.
- **FR-T4-005 OpenType features** — per-font feature detection (query what the font supports); apply
  kern/mark/mkmk/liga as supported; **mark y-offsets honored** (fixes dropped `yOffset`); font-variation
  support where the font provides axes.
- **FR-T4-006 Font management** — discovery (bundled + user fonts), font profiles (family/weight/style/
  size), family→file registry replacing the hardcoded Naskh path, glyph-coverage detection, fallback
  chain (no silent tofu), per-run font selection, metrics surface; **no font bundled before license
  verification** (OFL verified for the 2 bundled Noto fonts).
- **FR-T4-007 Line breaking** — grapheme-safe; punctuation/diacritics/numbers/mixed-run aware;
  UAX#14-informed; never splits a cluster or separates a mark; long-word strategy beyond space-split;
  width from shaped truth.
- **FR-T4-008 Paragraph layout** — alignment (start/center/end/**justify** with an explicit kashida
  decision), font-metric baselines (replace magic 0.8), line height/spacing, **letter spacing consumed**
  (currently dead), padding, indentation, per-run styles, rotation, scaling, multi-paragraph support.
  - *Status:* ✓ **justify + the explicit kashida decision — implemented in Phase 12**: U+0640 inserted
    in a justified copy inside `layoutLine` only (after wrap/size freeze), with an absCluster
    compensation map (decision A03; strategy C01–C05; pure unit `kashida.ts` — 68 tests, D07;
    integration `kashida-justify` 35 it — تستوعب justify-para-end وjustify-warnings); `align:'justify'`
    + caps `kashidaMaxPerWord` [1,8]/`kashidaMaxPerLine` [1,64] (F01/F02); browser parity up to
    `gap ≤ N × 0.5 × adv(SP)` then declared kashida above it — ADR-0014. ✓ line height/spacing
    policy: `lineHeight:'normal'` = full hhea extent (asc+gap+|desc|)/upem — lineGap consumed through
    'normal' only (CSS-exact; numeric path byte-identical) — B02/B07/E06 `resolveLineHeightEm`.
    ✓ padding consumed geometrically (B03). ✓ letterSpacing consumed + multi-paragraph (P11,
    ADR-0013); ✓ font-metric baselines (P08). Remaining: indentation / per-run styles / rotation /
    scaling → later phases (§7).
- **FR-T4-009 Bubble-aware fitting** — writable area from **inscribed geometry** (ellipse/polygon/
  irregular), padding honored on every path (incl. pipeline), min/max font size with readability floor,
  bounded autofit, overflow detection **reported on every path** (pipeline must not swallow `overflow`),
  review flag when unfit.
  - *Status:* ✓ **padding honored on every path (incl. pipeline) — implemented in Phase 12**:
    `TypesetStyle.padding` consumed by `layout()` (wrap width `ww`, first baseline `+pad.top`,
    alignment origin `+pad.left`, overflow flag on `ww/wh` — B03); flows through pipeline/export/agent
    with zero code change (F07); bubble-fit injects explicit padding {4,4,4,4} replacing the manual
    `inner` shrink → fit/save/export on one coordinate source (FR-T4-014); gates
    `PADDING_INVALID`/`PADDING_EXCEEDS_BOX` (F02); `padding-geometry.test.ts` (15) + corpus v5
    T3-26..28 (G03/G04). ✓ ink-honest `fits()` + `visualOverflow`/`inkBottomPx` declared on the
    result (B01/B04/E06) — descent-spill no longer silently "fits" (S4-013 remainder closed).
    ✓ **inscribed geometry — implemented in Phase 13**: writable area = **computed quad padding on
    box=bbox** (no second `writableBox` coordinate source) — `inscribedPadding()` in the pure unit
    `src/shared/typesetting/bubbleShape.ts` (337 lines — C01 §1/C07); type priors ellipse 0.707 · cloud 0.63 ·
    star8 0.37 · rect identity (A04) close the measured 115.9px bbox escape (A06); the derived pad
    is **never persisted** — re-derived transiently at every layout call-site so fit=save=export
    share one coordinate source (C01 §1-د/C07 §2); polygon raster-inscribed path (A02/A03/A05) +
    `insc:v1` shape cache (1024 soft FIFO — F04/H06); **synthetic ellipse-24 detection polygon**
    stored at detection (`deriveDetectionPolygon` — D05/E07) with vertex gate **≤512 after DP**
    (`SHAPE_INVALID:TOO_MANY_VERTICES` — H04) and bbox-shift staleness zeroed by the CASE-3 NULL
    branch (engineDispatch untouched — vertex translation deferred 14+).
    ✓ **polygon storage — implemented in Phase 13**: 4-branch `CASE` in `upsertRegion` ON CONFLICT
    (locked→preserved · different incoming polygon→wins · bbox moved w/o new polygon→NULL zeroing ·
    else→preserved — E04, probe matrix 8/8; zero DB migration). ✓ **overflow threading —
    implemented in Phase 13**: `OVERFLOW_GEO:`/`OVERFLOW_INK:` pushed into `invalidWarnings` →
    `job_events('warn')` with stable prefixes contracted to Phase 20 (C01 §3/E03); agent review
    flags typed `BubbleFlagCode` (`FLOOR_REACHED`/`OVERFLOW_GEO`/`OVERFLOW_INK`/`SHAPE_INVALID`)
    on reviewQueue (C05/E07-S19) — the pipeline no longer swallows `overflow`.
    ✓ **readability floor 10 — implemented in Phase 13**: `MIN_READABLE_FONT_PX = 10` in `bubbleShape.ts:44`
    (C03 §7 — the value already declared in both contracts; supersedes the early 12 draft),
    injected as `Math.max(style.minFontSize ?? 0, 10)` replacing the hard-coded 8 (E02/E05);
    measured at failure: fs=10 exactly with fits=false + overflow=true (G02). ✓ **bounded autofit
    — the binary search stays**: monotonicity is structurally preserved under the inscribed
    rectangle (0 Koharu spots/165, optimum matched 3/3, ≤7 probes — B04/C02); no `maxFontSize`
    field — fontSize is the caller ceiling (C04). Remaining: per-line `widthAtY` writable width →
    ✓ **CLOSED-20** (ADR-0022 — the registered C02 contract landed verbatim: `widthAtY` by
    min-ink (WritableInterval chord/widest-run) + descending scan −1px capped
    `AUTOFIT_MAX_PROBES=64` + monotonicity canary pinned in the R1 battery + `shapeProfile`
    in cacheKey as data (model.ts ...core) — measured recovery: agent bubble-fit 18→24
    (+6px/+33%), corpus pair T3-51 13→14; legacy path bit-identical (v8-digest proof) ·
    unified editor review list → ✓ landed in Phase 19 · geometric width consumed by the
    preview renderer → ✓ landed in Phase 17.
- **FR-T4-010 Rich text & effects** — bold/italic/family/size/color/outline/shadow/opacity/alignment/
  spacing/rotation/gradient; effects bound to shaped-glyph geometry; rendered **both** in preview and
  export; no clipping of letter edges/harakat by effect bounds.
- **FR-T4-011 Mixed script** — AR/EN/Western digits/Arabic-Indic digits/symbols/CJK in one block; no
  automatic digit-system conversion without explicit user setting; isolate support for opposing-direction
  segments; mixed AN+EN ordering pinned by corpus + ADR (conforms to UAX#9 via bidi-js 1.1.0 —
  pinned by corpus T1-13..18 + T1-19..21 + ADR-0017 — sentence updated in Phase 15; see S4-009).
  - *Status:* ✓ **AR/EN/digits/symbols/CJK in one block — implemented in Phase 15**: default CJK
    fallback chain `DEFAULT_RUN_FALLBACKS = ['Noto Sans SC']` grafted at the single shaping funnel
    `resolveShaping` (layout.ts:223 — the one point all six production channels pass through:
    pipeline runtime · zenithAgent · bubble-fit · both export paths); tofu 4/4 → **0/16 measured**
    (P15-A02 — «你好世界» was silent gid-0 in every channel; whole-font swap is corrupt 12/13 so
    per-run distribution via the chain is the measured solution); explicit user chain stays
    governing (`??` never displaces — fallback-coverage/MP-3/4/5); `NotoSansSC-Regular.ttf` bundled
    whole (10,595,936 B — RFN «Source» forbids subsetting) + `OFL-SC.txt` + one `KNOWN_FAMILIES`
    line (licensed breach of ADR-0016:270) + fonts-manifest guard; Hangul 5/5 tofu **declared**
    (KR decision deferred — S4-004 «no silent tofu» honored). ✓ **no automatic digit conversion
    without explicit setting — implemented in Phase 15**: `digitPolicy` with 'preserve' default
    (absence ≡ preserve **bit-proven on full SVG export** [P15-H05: A1≡A2 `1bcb0bd1…`]; the
    embodied-'preserve' is the forbidden instantiation trap `52cfbe4c` vs `c79bc61b`); pure unit
    `src/shared/domain/digits.ts` (93 lines · 211/211 — 1:1 length-preserving map · separators
    never converted · Persian/fullwidth identity · everything else untouched); graft at
    layout.ts:902 **before** `normalizeTextSource` (commutation proven `NFC(apply(x)) ≡
    apply(NFC(x))` — P15-A04) — **stored text is never touched** (conversion at typesetting only);
    settings stamped **conditionally at block creation only** (style ≡ DEFAULT bit-exact at
    preserve — runtime:506 · ipc:363 · store:205; old rows read back preserving `c79bc61b`);
    gate `DIGIT_POLICY_INVALID` rejects the block (C01-9); i18n 10 dotted keys ×2; preview
    converts display-only (ج2/ج3/ج6 — store stays raw). Declared deviations (ADR-0017): Latin
    swelling («Windows 10» ⇒ «١٠ Windows» visually) · hybrid separator («١٢٣٫٤٥» western ⇒
    «123٫45»). ✓ **isolate support — proven and regression-locked (P15-A05)**: isolates invisible
    (gid=3 · xAdvance=0 · Δwidth=0.000) with intact absCluster map — pinned by corpus T1-24
    (nested levels 1..4) + T2-31 (zero-advance + `tofu === undefined` inside the handler — closes
    A05-خطر-1); the producer + balance gate are deferred with registered defect NEW-15-C01-01 →
    16/18. ✓ **mixed AN+EN ordering — pinned by corpus + ADR in Phase 15**: the engine conforms
    to UAX#9 via bidi-js 1.1.0 — measured **19/19** (A01 · `visualRuns ≡ getReorderedIndices`
    auto-checked) · **14/14** (A06 vs hand-derived UAX#9) · **35/35** (C03) with **zero lines
    changed in bidi.ts**; pinned by corpus T1-13..18 + T1-19..21 + **ADR-0017** (the I2/I1
    embedding-level equality theorem); permanent wrapper invariant canary
    `bidi-l2-invariant.test.ts` (23 it — C07 added it over C01's plan). ✓ (adjacent contract
    fields) `orientation?: TextOrientation` + `ORIENTATION_INVALID` gate with **zero writers** —
    vertical is **contract-frozen documented** (decision 6): corpus T3-48 measured (horizontal
    output 60×260 + gate pass + fingerprint `d8bd74bd`); the actual tategaki engine is the
    FR-T4-012 bridge for later phases. Corpus **v8**: +20 = **110 entries** (T1-19..25 ·
    T2-31..35 · T3-43..50 · assertionCount **943** — every value ground-measured before locking).
    Remaining (documented, never silently dropped): preview font parity — @font-face registration
    → **17** (the family-name CSS stack landed as `pvfont:v1`) · mixed-run visual regression →
    **20** · isolate producer + balance gate → **16/18** · Hangul (KR decision) · import-path
    defects NEW-15-B06-01/02/03 → **16+**.
- **FR-T4-012 Vertical text** — supported where approved by contract (`ballon.ts` orientation contract
  exists); horizontal RTL/LTR/mixed are the priority.
- **FR-T4-013 Editor interaction** — in-canvas text editing with cluster-aware caret (logical↔visual
  mapping via absolute cluster map), selection across mixed runs, hit-testing, IME input, undo/redo with
  **coalescing** (fixes per-keystroke command + per-char DB write), per-block direction toggle; no
  second editor — the existing store/CommandStack substrate is extended.
  - *Status:* ✓ (landed, Phase 16) **in-canvas editing on the engine's absolute cluster map — the
    FR-T4-013 core delivered**: seven new code units (caretModel 642L · hitTest 428L · selection 440L ·
    offsetBridge 103L — the logical↔original reconciliation · isolates 96L @domain · computeTextLayout
    239L — unified box solver · TextLayerEditable 888L — Monaco-pattern transparent textarea +
    caret/sel/preedit overlays) + the `text:layout` IPC channel (**47→48 handles** · union request ·
    response `{layout, box, padding, source, engineVersion}` — no caretAnchors, derivation 19.10µs) +
    S3R coalescing measured **68 ops ⇒ 12 commands · undo clicks 66⇒10 · DB txns 136⇒18** with crash
    window ≤500ms (max-wait) and announced eviction (onEvict → toast) · IME joins the open run (48
    events ⇒ 5 store calls · **cancels=0**) · per-block direction toggle (i18n +17 keys ×2, 142→159)
    · side textarea demoted to raw readonly (second editor killed) · tests 66/913 → **78/1102** (12
    new files) · gates: typecheck 0/0 · lint 0/191 · build ✓ · **ALL-GATES 6/6** with v8 zero-shift
    `69efb49c` (baseline ≡ grafted ≡ rehearsal, bit-exact) + ×3-process fingerprint `5239427e`
    (148,349B) + **absence ≡ presence** (PNG bit-exact 21,526B with a non-empty control) + **22/26
    mutations killed** · literal evidence: T1-23 caret walk 24/24 · selection [3,11)⇒3 rects ·
    210-op stress replay ⇒ 55 units. Deferred → **18**: undo across sessions (`historyApply` hollow ·
    `openPage` clears the stack) · isolate balance-gate advisory wiring · find-replace UI
    (NEW-15-B06-03 — P16-C07 decision); fx:v1 contract documented → 17.
  - *P18 (2026-11-08):* **كل المؤجل هبط** — undo-عبر-الجلسات عبر استعادة openPage من historyList
    (تصفية pageId → cmdStack.restore؛ historyApply يبقى no-op توثيقياً بقرار D4/ADR-0020 — لا مسار
    تطبيق مزدوج) + عائلة NEW-16-F02 كلها (سباق openPage برمز جيل · redo/restore يختمان · serialize
    عميق · init الثاني · null العدائي) + isolates advisory موصولة (runtime: invalidWarnings ·
    zenithAgent: reviewQueue) + FindReplacePanel (22 مفتاح i18n×2 · صفر main-side). **موجتا الحلّال
    (wave-2)**: runtime:535/:786 وzenithAgent:252 → resolveTextBox — إغلاق H05-M2 النهائي (ADR-0020).
- **FR-T4-014 Rendering integration** — **single source of layout truth**: preview and export consume
  the same layout result; coordinates consistent across text model/layout/editor canvas/rendered page;
  DPI/zoom/rotation do not move text.
  - *Status:* ✓ (scoped, Phase 12) **F4 measure-fallback parity closed**: `measure()` shapes through
    the shared `shapeRun` core with the resolved fallback chain (`ResolvedShaping.fallbacks`) —
    a silent mirror, no tofu collector; `measure-parity.test.ts` (7 it — 6 فعالة + تخطٍ موثق MP-5b)
    pins Δ=0 (C06/F06; was P11-A09 F4 — 25/181 false-overflow results). ✓ fit=save=export single
    coordinate source (bubble-fit padding injection — B03 §4 row 5 / F05). Preview/export single-truth
    remains Phase 16/17 (bridge B, ADR-0008) with declared deviations in ADR-0014 (H07).
  - *P17 (2026-11-07):* **bridge B landed staged** — قناة `fx:v1` (fxRender: كتلة/تنضيد حر → PNG المحرك عبر
    structured-clone) + قناتا `fonts:list`/`fonts:read` مع @font-face فوري للعربيّين وكسول لSC + CSP
    `blob:` + تحييد body + FxPreviewLayer فوق تقريب CSS (fallback محافظ) + **توحيد حلّال الصناديق**
    (موجة 0 قفل 37×2 SHA مزدوج · موجة 1 ipc.ts→resolveTextBox — انزياح F4 حتى +300% ارتفاعاً أُغلق) +
    MV-01..20 بقفل مزدوج · بوابات 85/1166 (صفر انحدار) · ALL-GATES 6/6 (V8 الطبقة ب بالبت — ADR-0019).
- **FR-T4-015 Export parity** — PNG/JPG/PSD/PDF/CBZ preserve glyph positions, line breaks, font size,
  direction, alignment, effects, clipping vs preview; parity proven by a comparison harness, not
  assertion.
  - *Status:* ✓ (harness evidence, Phase 19) **parity-harness.test.ts (14 it)**: 293 موضع غليف عبر 8
    حالات (نسخ بحركات · مختلط عربي-لاتيني · CJK بالسلسلة · justify · أرقام هندية · autofit مقلّص ·
    LTR · فقرات) — تفكيك SVG التصدير بالتعبير النمطي لمخرج layoutToSvg حرفياً ومطابقة كل موضع مع
    المحرك مباشرة (**Δx الأقصى 0.0034px · Δy 0.005px** — تقريب toFixed(2) حصراً؛ عتبة Δ≤3px مقيسة
    لا مفترضة — إغلاق S4-014)؛ توقيع قناة text:layout (جهة المعاينة) **هوية بالبت** مع نداء المحرك
    المباشر ×8؛ حتمية قمع rasterizeTextLayer بايتاً ببايت (كومة محايدة ≡ غائبة 6,971B)؛
    **fx:v1 ≡ قمع التصدير بايتاً ببايت** عند الهندسة المتطابقة (SVG ثم PNG) مع انحراف كانفس الواقعية
    موثقاً مقيساً (إزاحة +40,+40 نقية · صفر بكسل معاينة بلا نظير تصدير)؛ وإغلاق NEW-15-C01-02:
    التصدير اليدوي عبر effectAwareQuad (مرآة runtime) بدل inscribedPadding الخام — القناتان
    بالتطابق على مصفوفة 32 تركيبة + دبوس مصدر ضد الارتداد (export-channel-parity 12 it — الحكم
    النهائي في 22).
- **FR-T4-016 Persistence** — logical Unicode text is the source of truth (never reversed strings, never
  glyph IDs); style/direction/font-profile/bubble-association persist; caches rebuildable with keys
  (text+font+settings+engine version); schema migrations never lose text or styles.
  - *Status:* ✓ (evidence, Phase 18) **persistence-soundness.test.ts (4 it)**: round-trip موسّع
    (نص مختلط AR/EN/أرقام/CJK بنمط 13 حقلاً + طبقتان + منطقة بمضلع ⇒ JSON حرفي عبر مثيل خدمة
    جديد) + **crash-recovery حقيقي** (عملية ابنة تلتزم ثم SIGKILL بلا close ⇒ الاسترداد عبر
    openProject يظهر الالتزام كاملاً — WAL) + **migration preservation** (user_version 2→1→2 عبر
    المشغّل ⇒ النص/النمط بالبايت) + history durability (3 دفعات ⇒ الصفوف كاملة زمنياً بعد إغلاق/فتح)
    — دليل صف القبول #17 (الحكم النهائي في 22).
- **FR-T4-017 Golden corpus** — expand to ≥ the 24 categories of the Stage-4 spec (incl. lam-alef
  ligatures, hamza carriers, tanween, shadda stacks, mixed AN+EN, quotes «», narrow/irregular bubbles);
  visual verification, not text assertions only.
  - *Status:* ✓ (increment, Phase 12) corpus **v5**: +T3-26 `paddingWrap` · T3-27 `paddingBaseline`
    · T3-28 `paddingOverflowFlag` · T3-29 `justifyDeterminism` (landed atomically with the justify
    implementation — G04 verdict 2); counters tier3 25→29, total 73→**77**; `corpus.json` version 4→5 —
    every value probe-measured, none estimated (G04; `corpus-v5-additions.json`).
    ✓ (increment, Phase 13) corpus **v6**: +T3-30..35 — inscribed six-pack (diamond/cloud/ellipse/
    floorReached/noPolygonIdentity/collapseInvalid) measured live on the real engine (G04);
    counters tier3 29→**35**, total 77→**83**, `corpus.json` version 6 — every value probe-measured
    (G04/G05/IMPL-13b: 71 newly pinned expectations; collapse case pins the real
    `PADDING_EXCEEDS_BOX` gate ⇒ kind='invalid').
    ✓ (increment, Phase 20) corpus **v9**: +T3-51..56 — the widthAtY six-pack measured live on
    the real engine (ADR-0022): the recovery pair (fsQuad 13 vs fsProfile 14 — the horizontal
    reclaim, agent case 18→24/+33%) · honest floor (33 words: 5 wide lines + overflow=true —
    no grapheme shatter) · irregular polygon + narrow bubble (the two FR-T4-017 named
    categories) · **legacy-identity canary T3-55** (T3-30's exact inputs sans profile ⇒ its
    pinned output bit-identical) · scan-probe ceiling (63 ≤ 64 over a 503-wide range);
    counters tier3 35→**56**, total 83→**116**, `corpus.json` version 9 — every value
    probe-measured; **visual verification** delivered by the P20 visual-regression harness
    (16 golden cases — SVG+raster fingerprints over the mixed corpus — ADR-0022 §D7).
- **FR-T4-018 Stage-3 intake contract** — a typed intake interface for translated segments (text, style,
  text type, direction, region association, alternatives) that is **implemented and tested against
  fixtures**, independent of Layer-3 runtime (which does not exist yet); compatible with Layer-3 P01
  planned contracts.

## 4. Frozen non-functional requirements

- **NFR-T4-001 Determinism** — same (text, font, settings, engine version) → byte-identical layout;
  documented Windows/Linux differences only.
  - *Status:* ✓ (Phase 21 practice — the strongest proof yet) the glyph cache landed **enabled by
    default** and the **entire 1,315-test suite stayed green without touching a single test**
    (K6 SHA-1 `6e791344` + the 16 golden SVG fingerprints + the behavioral digest
    `4,286B/116d7650` all held with the cache active) + cold ≡ warm **byte-identical through all
    three render channels** (layoutToSvg / renderEffectsSvg / fx:v1 — two cold instances ⇒ two
    byte-identical renders; ADR-0023 D2/D4). ENGINE_VERSION stays `stage4-1.6.0`: memoization
    shifts no output under an existing key, so the raise criterion (ADR-0017 §F02-4) is unmet.
- **NFR-T4-002 Editability preservation** — the separation Original Text / Logical Text / Bidi Runs /
  Shaped Glyphs / Layout / Render is never collapsed.
- **NFR-T4-003 Measured performance** — benchmarks measured before targets are set; no invented numbers;
  regressions tracked against the measured baseline.
  - *Status:* ✓ (Phase 12 practice) H03 measured the baseline before the gates:
    `probe-H03.baseline.json` (measure 121/708 · shape 132/714 — bit-reproducible counters) →
    deterministic gates G1/G2/G3 (Δmedian ≤ +2% pure-Arabic · ≤ +25% justified + ≤ 0.12 ms/line ·
    autofit attempts Δ=0) — no invented numbers.
  - *Status:* ✓ (Phase 21) the deferred performance promises landed **measured** (ADR-0023):
    glyph-cache:v1 (FIFO 4096, contract ADR-0016 §21) with per-call hit/miss counters
    (R1: 39 it) and channel-level byte-identity + warm-render hit accounting (R4: 14 it);
    **widthAtY live-polygon budget** {64..4096} vertices: 512-gon **2.57µs/call** (matches the
    P20-R1 anchor ~3µs) · 4096-gon **19.66µs/call** · measured scaling **7.64×** (theoretically
    linear 8×) ⇒ decision **D10: no wty cache — the budget holds without it** (bubbleShape.ts
    stays pure); RSS eviction policy for renderer lazy fonts (LRU retention 1 — the SC 10.6MiB
    permanent-RSS remainder closed, R2: 15 it).
- **NFR-T4-004 Security** — all text from OCR/translation/import is untrusted input (prompt-injection
  safe by construction: typesetting never interprets text); no new IPC surface without contract types.
- **NFR-T4-005 CI** — typecheck/lint/tests/build green on Linux + Windows per existing workflows; runs
  recorded (ID + SHA + conclusion); **no auto-merge**; no direct main edits.
- **NFR-T4-006 Licensing** — no font or code bundled without verified redistribution rights; GPL code
  never copied (clean-room rule); font license inventory maintained.
- **NFR-T4-007 Cloud-AI compliance** — zero AI calls from typesetting; zero local AI models anywhere.
- **NFR-T4-008 Honesty** — every status claim cites evidence; unsolved items stay BLOCKED/documented,
  never silently dropped.

## 5. Stage-4 defect seed register (Phase-01 findings → formalized in Phase 03)

| ID | Sev | Finding (evidence) | Source |
|---|---|---|---|
| S4-001 | CRITICAL | Dual layout engines: preview = Chromium DOM/CSS (EditorWorkspace.tsx:134–171), export = HarfBuzz→SVG (exportService.ts:95–120). Different line breaks, widths, baselines, fonts, clipping → WYSIWYG parity unattainable today | A01/A04/A05/A08/A09 |
| S4-002 | HIGH | `yOffset` dropped in layout (layout.ts:88) — GPOS mark vertical offsets ignored; harakat can overlap/detach; no test asserts mark placement | A05 |
| S4-003 | HIGH | Export hardcodes `NotoNaskhArabic-VF.ttf` (exportService.ts:101); `style.fontFamily` + bold ignored on export path; 3 of 5 UI font families unshipped | A05/A06/A09 |
| S4-004 | HIGH | No font fallback/coverage detection; one font per engine; missing glyphs → silent `.notdef` (tofu); `NotoSansArabic-VF` bundled but dormant; `font_profiles` table + `fallbackChain` vestigial | A03/A06 |
| S4-005 | HIGH | No in-canvas editing: side-panel `<textarea>` only; no caret/selection/hit-test infrastructure; cluster indices run-relative, `BidiRun.start` discarded (layout.ts:70) → no absolute text↔glyph map | A03/A05/A08 |
| S4-006 | HIGH | Undo granularity per keystroke + DB write per character (store.ts:363–381) — explodes on canvas typing | A08 |
| S4-007 | HIGH | Bubble fitting uses bbox only (no inscribed area; polygon discarded `void polygon` zenithAgent.ts:332–339); ~~no padding in pipeline path (runtime.ts:495)~~ — **padding half CLOSED in Phase 12** (`TypesetStyle.padding` consumed by `layout()` on wrap/baseline/alignment/overflow — B03; gates PADDING_INVALID/PADDING_EXCEEDS_BOX — F02; corpus v5 T3-26..28 — G04); ~~pipeline typesetting step ignores `res.overflow`~~ — **remainder CLOSED in Phase 13** (inscribed quad padding via `bubbleShape.ts` + type priors 0.707/0.63/0.37 closing the measured 115.9px bbox escape — C01/A06; synthetic ellipse-24 detection polygon stored through the 4-branch CASE upsert, zero migration — D05/E04; `OVERFLOW_GEO:`/`OVERFLOW_INK:` threaded to `job_events('warn')` + typed review flags `BubbleFlagCode` — E03/C05/E07; readability floor 10 — C03/E05/G02) — live tracker: current-defects.md:18 + Phase-13 update → CLOSED-13 (E07-CP6) | A07 |
| S4-008 | HIGH | Arabic linguistic test net thin: no committed tests for lam-alef (لا/لأ/لإ/لآ), hamza carriers, tanween, shadda+haraka stacking; harakat test asserts length>0 only | A02 |
| S4-009 | MEDIUM | Bidi gaps: no X-rules/isolates/N0/L1; EN/AN collapsed to `L` (I-rules impossible); **mixed AN+EN ordering diverges from UAX#9** (live probe: "السعر ١٢٣٫٤٥ / 123.45"); U+060C ، classed R (PL3-097 OPEN); Latin combining marks can split from base at run boundaries | A03/A04/A10 |
| S4-010 | MEDIUM | Effects (outline/shadow/glow/gradient, effects.ts) rendered in **neither** preview nor export | A09 |
| S4-011 | MEDIUM | `letterSpacing` dead (types.ts:110 never consumed); no justify/kashida; multi-paragraph collapses (newlines → spaces, layout.ts:104); lineHeight hardcoded 1.6 in two call sites — **all four clauses CLOSED (P11 + P12)**: letterSpacing consumed (P11/ADR-0013); justify/kashida implemented (P12 — kashida.ts + kashida-justify 35 it); multi-paragraph restored (P05/P11); lineHeight hardcodes dead (P12 — regionOps retired C07 + `lineHeight:'normal'` B02). Live tracker: current-defects.md:126 | A07 |
| S4-012 | MEDIUM | No normalization policy (zero `.normalize()` in src); composed/decomposed diverge in match/bidi | A03 |
| S4-013 | MEDIUM | Baseline = magic 0.8 × lineH (layout.ts:158) vs CSS half-leading; clipping diverges (export clips, preview has no overflow:hidden) | A07/A09 |
| S4-014 | MEDIUM | No render-parity harness; export.test.ts checks structure only, no glyph-position comparisons | A09 |
| S4-015 | LOW | Duplicate wrap implementations (layout.ts vs regionOps.ts) — **wrap-duplication clause CLOSED in Phase 12: regionOps.ts deleted (P12-C07/G06), second measurement chain (lineHeight 1.6 · margin · `/\s+/`) removed from the tree**; dead `fonts:dir` IPC (PL3-009); textarea `dir` hardcoded; panel ignores per-block direction (→ later phases). Live tracker: current-defects.md:127 | A06/A07/A08 |
| S4-016 | LOW | `(this.pipelineRuntime as any).deps.shaper` casts (ipc.ts:408,422); `shape()` without direction reports 'rtl' always; `setScale` shared-mutable-state fragility | A01/A05 |
| S4-017 | INFO | Corpus lacks mixed AN+EN entry (unpinned behavior — cheap to close); 161 lint warnings (all `no-explicit-any`) | A10 |

## 6. Baseline and branch decision (frozen)

- **Baseline**: `main @ 5f3f0e5` — the latest **owner-accepted** state (PRs #1+#2+#3 merged), carrying all
  Arabic typesetting gate-closure fixes (PL3-092/093/094/095/105/176 …), with Linux+Windows CI green at
  the exact SHA and a locally replayed 242/242.
- **Branch**: `stage-4/arabic-rtl-typesetting` from that baseline. Not the `layer-3/*` branch (another
  stage's WIP; Stage 4 does not build on unmerged Layer-3 work).
- **PR policy**: PR created only at stage completion; never auto-merged.

## 7. Requirements → phase traceability

| Requirement | Phases that implement/verify it |
|---|---|
| FR-T4-002/003 (Unicode, Bidi) | 06, 07, 20, 21 |
| FR-T4-001/004/005 (Shaping, HarfBuzz, OpenType) | 08, 09, 20, 21 |
| FR-T4-006 (Fonts) | 10, 20 |
| FR-T4-007/008 (Breaking, Layout) | 11, 12, 20 |
| FR-T4-009 (Bubble fitting) | 13, 20 |
| FR-T4-010/011/012 (Effects, Mixed, Vertical) | 14, 15, 20 |
| FR-T4-013 (Editor interaction) | 16, 18 |
| FR-T4-014/015 (Rendering, Export parity) | 17, 19, 20 |
| FR-T4-016 (Persistence) | 18 |
| FR-T4-017 (Golden corpus) | 20, 21 |
| FR-T4-018 (Stage-3 intake contract) | 05, 22 |
| NFR-T4-001..008 | all phases; 21 (perf/adversarial), 22 (final validation) |

## 8. ختام المرحلة (P22 — 2026-11-09)

أُغلقت المرحلة الرابعة بحكمها النهائي: **PASSED WITH DOCUMENTED LIMITATIONS** — الأحكام النهائية للصفوف الـ26 كاملة بمفردات §11 (14 PASSED · 11 PASSED WITH DOCUMENTED LIMITATIONS · 1 FAILED عند حالة الحكم ومعالجته في نفس المرحلة) في `acceptance-matrix.md`؛ الدليل الكامل في `STAGE_4_FINAL_REPORT.md` و`agents/phase-22-reports.md` (لوحة الوكلاء العشرة + التوطيد V00) وADR-0024. الاندماج إلى main عبر **PR إلى main** ببوابة عدّاء ويندوز. سجل القيود الصادق (§5 من التقرير النهائي) جزء لا يتجزأ من هذا التجميد: كل بند مؤجل مسند بقراره ونافذته — لا يُنتحل أيٌّ منها.
