# PRE-LAYER-3 — PHASE 17: BallonsTranslator Translation & Context Parity
**Status: PASSED (36-row matrix: 0 FULL / 18 PARTIAL / 12 MISSING / 3 BROKEN; quality verdict: BT-ahead today, Zenith-ahead-after-fixes)** | Agents: P17-01 … P17-10 | Deliverables: TRANSLATION_PARITY_MATRIX.md + TRANSLATION_PROVIDERS_PARITY.md

## الملخص التنفيذي
مصفوفة الترجمة والسياق (36 صفاً): **صفر FULL-PARITY** لأن المسار الحي الوحيد (openaiCompat.translate) لا اختبارات مباشرة عليه، وكل عيوبه الحية (PL3-151/152/154) تجلس في مسارات الاستجابات المشوهة. **اكتشاف خطير جديد (PL3-161)**: البَيبلاين التحريري الافتراضي للوكيل (`runCleanup:true` لأمر "حرر الفصل دون ترجمة") **يحاول نداء AI inpainting حتى في مشاريع "تحرير فقط"** — الحارس يفحص page.mode لا mode المشروع → مع مزود مُعدّ = نداء API حقيقي ينتهك وعد "بدون ترجمة". كذلك `setMode('banana')` مقبول ويعطّل الحارس بصمت. **الحكم النهائي للجودة (JP→AR)**: BT متقدم اليوم (ذاكرة متدحرجة + ملخصات + عقد محصّن)؛ Zenith **يتفوق بعد الإصلاحات** (وصول OpenRouter لأي نموذج + contextEngine أوسع — أساليب شخصيات + إثباتات/بدائل + مطابقة مسرد عربية-مُطبَّعة تتفوق على BT — لكن كله غير موصول). التكلفة السحابية الواقعية: 9-60$ للفصل → 100-500$/شهر لمُتفرغ — **ممكنة مشروطاً**.

## 1. New Defects
| ID | Sev | Defect |
|---|---|---|
| PL3-161 | HIGH | **Mode-A violation**: agent editing-pipeline default `runCleanup:true` attempts `gateway.call('inpainting')` in editing-mode projects — cleanup guard checks `page.mode==='editing'` (null for imported pages) not project meta.mode; with a configured provider = real API call breaking the no-AI promise (P17-07 A2, runtime-proven) |
| PL3-162 | MED | `setMode` accepts arbitrary strings ('banana' verified) → invalid mode silently DISABLES the Mode-A guard; projectSetMode enums unvalidated (extends PL3-018) |
| PL3-163 | MED | Agent translation scope: pageId absent → **first chapter only** (ORDER BY sort_order LIMIT 1) — no multi-chapter/range batch (P17-06) |
| PL3-164 | MED | Glossary injection: 3 DIVERGENT formats (contextEngine system-JSON vs openaiCompat bullet-lines vs contract) + note field dropped + characterHints never passed + analyze() characters DISCARDED (P17-04) |
| PL3-165 | INFO+ | CORRECTION: story_context IS written (P07-08's "never written" now false) but wrong scope (global latest-row, chapter_id NULL); activation specs ready: contextEngine wiring + glossary/characters CRUD ≈2 days total (P17-03/04) |

## 2. Editing-Only — The Separate Test (user requirement)
**PURE-BUT-UNREACHABLE**: Purity re-proven adversarially (create→import→text→typeset→save→reopen→export = 0 AI calls, 0 usage rows, export OK with 0 translations; textImport pure; autofit local) — EXCEPT the new PL3-161 cleanup hole. setMode-invalid bypass (PL3-162). UI reachability = NO (import unwired PL3-001 + no addChapter UI → 0 pages → nothing editable). BT comparison: BT = zero-friction always-optional (no modes, manual run buttons); Zenith = explicit enforced purity (advantage in principle). Unlock = import wiring only (export already translation-free).

## 3. Quality Comparison (P17-02/10)
BT prompt moat (live): exact-ID discipline, anti-injection firewalls (4 clauses), real translated-history turns, json_schema strict native, honorifics/tone instructions, vision reading-order, context-length recovery. Zenith live: Arabic-native prompt + MSA directive but loose JSON, placeholder history turns, no schema enforcement, glossary-always-all.
Zenith code-only advantages: character speech styles (BT has NONE — verified), proofread/alternatives builders, Arabic-fold glossary matching (superset), maxChars budget (never sent).
**Neither** handles: SFX/onomatopoeia policy, Arabic diacritics-for-typesetting policy, dialect/register per character — **prompt v2 delivered (P17-02)** covering all three.
Verdict: **BT-ahead today; Zenith-ahead after: ① wire contextEngine (one-call fix, promotes ~6 rows) ② characters persistence loop ③ Arabic post-translation normalization (neither has any) ④ maxChars+reading-order ⑤ glossary matching mode.**

## 4. Local→Cloud Replacement Map (P17-08 — the user's substitution rule)
13 local models → 3 cloud paths: CTD/RT-DETR/YSG → LLM-vision detect (only option; loses glyph-mask precision — feeds PL3-119); mit48px/manga_ocr/PaddleVL → LLM-OCR page-level (vertical/SFX weaker; ja→ar translation repairs noise); Sakura/Sugoi/m2m100/ezTrans → cloud LLM (**none targets Arabic — real loss ≈ 0 for the Arabic scanlator**); lama×2/flux2/tela/patchmatch/aot → OpenAI images/edits + analyzeFlatFill fast-path (~80% flat bubbles = $0).
**Ledger**: LOSE offline use, GPU-free→cost, glyph masks, vertical-OCR precision. GAIN zero-install, always-latest, real ja→ar quality. **$9–60/chapter; $100–500/mo scanlator — conditionally viable** (conditions: PL3-151/152/158 fixed + images/edits adapter + mask normalization PL3-159 + FlatFill perf fix).

## 5. Batch Flow (P17-06)
Region batching = PARITY (both 1 request/page with all regions). Divergences: Zenith first-chapter-only scope (PL3-163); step-major vs BT page-major; BT parallel-translate QThread vs Zenith sequential; BT stop-on-stage-fail+continue-on-translate-fail vs Zenith abort-all; **retry-page misroutes to editing pipeline → hits the PL3-025 deadlock**; resume = no-op (P13-05 spec covers).

## 6. Memory/History/Review (P17-05)
NEITHER has true TM (shared Layer-3 gap — segment cache keyed on source hash). BT commit_history_window commits only after successful parse; Zenith re-run duplicates (PL3-082). reviewQueue = in-memory ephemeral (lost on restart); alternatives = write-only. Charged-on-error re-confirmed.

**GATE: PASSED — proceed to PHASE 18.**
