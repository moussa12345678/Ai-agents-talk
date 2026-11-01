# PRE-LAYER-3 — PHASE 18: BT Detection, OCR & Cleaning Parity
**Status: PASSED (28-row matrix: 0 FULL / 11 PARTIAL / 10 MISSING / 5 BROKEN)** | Agents: P18-01 … P18-10 | Runtime evidence: 6-page diverse suite (124/124 checks), BT-code-executed mask comparison, measured over-mask ratios

## الملخص التنفيذي
سلسلة الإدراك (detect/OCR/cleanup) **صفر FULL-PARITY**: الوحيد الحقيقي هو translate+detect عبر openaiCompat — واكتُشف أن **الكشف الحقيقي غير صالح هندسياً**: mock يرسل bbox بالبكسل بينما openaiCompat.detect يرسله **كنسبة 0-100%** بلا تحويل — منطقة 38% تُخزَّن كـ38 بكسل! كذلك **analyzeFlatFill معكوس دلالياً**: يعاين بكسلات الحبر (داخل القناع) بدل الخلفية → الفقاعة المسطحة تُرفض (std 137.7 مقابل 0.0 في BT) وfillColor = لون النص (سيدمل بالأسود) — المسار السريع المجاني (~80% من الفقاعات) **مكسور عند طبقة القرار نفسها**. قياس كارثة القناع المستطيل: **12.4× مساحة الغليف + تدمير 51,877 بكسل رسم حقيقي (21.3%)**. وفي المقابل: **نموذج أولي لقناع غليفي v1 بُني وحُقّق بـIoU 0.866 مقابل BT الحقيقي على 130ms/صفحة** بمكوّنات Zenith الموجودة! وأخطر اكتشاف تشغيلي: **بَيبلاين الترجمة لا يمكن أن يكتمل بمزودين حقيقيين فقط** (OCR يفشل قبل الترجمة) — المسار الأخضر الوحيد = البيانات الوهمية للـ mock.

## 1. New Defects
| ID | Sev | Defect |
|---|---|---|
| PL3-166 | HIGH | **Dual bbox units**: mock emits pixels, openaiCompat.detect emits 0-100 PERCENT — no normalization anywhere; BBox unit undefined in contract → real-provider detection geometry unusable (live-proven: 38% → 38px sliver, fontSize collapsed 18→10) |
| PL3-167 | HIGH | **analyzeFlatFill semantic inversion**: samples mask/ink pixels instead of non-text background → flat bubble REJECTED (std 137.7 glyph vs BT 0.0), fillColor = TEXT color (10,10,12) → would fill black; adaptive 7/10 branch missing (hardcoded 10); the ~80% $0 fast-path broken at decision layer |
| PL3-168 | MED | Detection hallucination unguarded: invented 96% region @0.99 stored as-is (no anti-hallucination prompt clause, confidence never gates anything); regions outside canvas accepted (2/3 OOB in probe A), export silently clips |
| PL3-169 | MED | No reading order: regions stored in LLM-emission order (no reading_order column, no RTL band-sort — BT's sort_regions y-band+RTL algorithm extracted); bubble_id doubly dangling (never written + can never update); context reads insertion order |
| PL3-170 | INFO+ | FALSE-CLAIMS surfaces: SettingsPage claims 6 capabilities (2-3 real); SYSTEM_ARCHITECTURE cites 7 adapter kinds (2 exist) + nonexistent qc/ dir; **translation pipeline UNREACHABLE with real-only providers** (OCR AI_CAPABILITY_MISSING hard-fails pre-translation; only mock's fake data goes green); mock claims inpainting capability → identity "cleaned" layer poisons DB. Glyph-mask v1 PROTOTYPE BUILT: IoU 0.866 vs real BT mask, 0 art px, 130ms/page, existing primitives only. Measured: bbox-rect over-masks 12.4× glyph area, destroys 21.3% real art. |

## 2. Honest Capability Statement (P18-10, verbatim)
Today Zenith's perception stack is proven plumbing plus exactly one real path. Gateway, registry, pipelines, and persistence work end-to-end, but no provider ships enabled; translation is real only via user-configured openai-compat, with documented defects (usage/cost silently dropped, empty translations accepted). Detection has real vision code but no provider template exposes it; OCR exists only as mock fake text; cleanup exists only as mock identity — no inpainting endpoint anywhere. Everything is cloud-only by design; nothing runs locally. After Phase 20, per specs: an OpenRouter adapter delivers detection, translation, and page-level LLM OCR in one integration; OpenAI images/edits delivers real inpainting with a flat-fill fast path (~80% of flat bubbles = $0), cleanup gated on OCR completeness, glyph masks v1, and UI presets making it reachable. It will never match BT's local precision — CTD glyph masks, manga_ocr vertical-SOTA, seven offline inpainters, free offline runs. That is the documented trade-off: zero-install, always-current models, genuine ja→ar quality at $9–60/chapter. This product is not for offline-only or privacy-constrained scanlators.

## 3. Diverse-Page Runtime Results (P18-08, 124/124 checks, mock-honest)
P1 flat: clean 9/9 ✓ (ocr_result_id NULL, edit_status stuck) · P2 overlaps: locked preserved, OCR-on-locked waste, +2 orphan drafts · **P3 SFX+injected-partial-OCR: job completed, cleanup inpainted ungated, art 45,375px→0, export = blank void, zero warnings (PL3-118 re-proven)** · P4 vertical: typeset HORIZONTALLY (orientation ignored — artifact confirmed) · P5 dense: 3/12 coverage (mock limit — detection recall untestable) · P6 near-blank: 3 texts invented, QC silent pass. Real-LLM acceptance script for Phase 22 written.

## 4. Quality Ladder Comparison (P18-05, measured)
BT flat-fill = pixel-perfect on flat bubbles (MAE 0.0, 29ms, $0). Screentone/detailed-art = the hard cases (flat-fill MAE 114/92; cv2-NS smears 103) → need lama-class or cloud. **3-tier Phase-20 design**: T1 local flat-fill (fix ¬mask sampling + applier, adaptive 7/10, ~30ms, $0) → T2 cloud images/edits (1.7× crop, budget-gated, completeness-gated, sharp-validated) → T3 manual mask fallback.

## 5. Key Parity Facts
- BT ysg labels = SHAPE classes (balloon/qipao/shuqing...), NOT speech-acts; neither BT nor Zenith maps type→typography (Zenith OPPORTUNITY: Arabic style presets via region types: thought→lighter, shout→bold weight).
- BT reading order = geometric sort_regions (y-band + RTL-if-any-vertical) + optional LLM order array; Zenith = insertion order (spec delivered).
- Zenith RegionType enum (8 semantic values) RICHER than BT's 3 — but dead downstream (typesetting hardcodes uniform style).
- OCR Phase-20 path: BT-LLMOCR page-level numbered-box pattern (1 call/page, reading order free, reuses detect vision infra).

**GATE: PASSED — proceed to PHASE 19.**
