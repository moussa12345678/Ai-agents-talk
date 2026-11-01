# PRE-LAYER-3 — PHASE 08: Arabic Typography & Rendering Audit
**Status: PASSED (audit; engine verdict: NOT publication-quality today — 4/10 overall)** | Agents: P08-01 … P08-10 (all with real-engine experiments, Chromium ground-truth cross-checks, bidi-js/UAX#9 reference)

## الملخص التنفيذي
التشكيل عبر HarfBuzz الحقيقي **سليم أساساً** (أشكال موضعية 27/27، لام-ألف rlig، الحركات بمراسي GPOS صحيحة، مرآة الأقواس على مستوى الغليف — كلها تحققت بتجارب حية ومعيار Chromium). لكن الطبقات فوقه تُفسد النص العربي في سيناريوهات واقعية موثقة: **الأرقام العربية العشرية تنعكس** (٫ U+066B مصنفة R → "٣٫١٤" تُقرأ ١٤٫٣)، **الأقواس الافتتاحية قبل نص غريب الاتجاه تختفي/تتضاعف**، **AutoFit أعمى عن العرض** (يرجع حجماً أكبر مما يحتمل الصندوق بعوامل)، **القياس يشكّل النص المختلط في اتجاه واحد فيأتي بأشكال حروف خاطئة وخطأ عرض حتى +7%**، لا سلسلة fallback (اليابانية = صناديق Tofu مرئية — والمصدر مانجا يابانية!)، والمعاينة تختلف عن التصدير في **7 محاور مقاسة** (الخط +15%، AutoFit غائب في المعاينة، خريطة محاذاة LTR خاطئة، Basline أخفض 0.26em…). النتيجة الصادقة المطلوبة: **4/10 — ليس جاهزاً للنشر اليوم**، مع مواصفات إصلاح كاملة وتقديرات جهد جاهزة للمرحلة 20.

## 1. Scores (P08-10, adversarially cross-checked)
| Axis | Score | Key evidence |
|---|---|---|
| Shaping (HarfBuzz) | 7/10 | positional forms 27/27, lam-alef rlig ✓, marks GPOS ✓, hamza ccmp ✓; minus: VF dead, no features param, لإ font GPOS gap |
| Bidi | 5/10 | 11/12 strict UAX#9, 27/33 vs Chromium; missing W1/W2/W5/N0/L2-LTR; digits classed L (works mostly, breaks ٫٬) |
| Layout/AutoFit | 5/10 | fits() width-blind CONFIRMED; overflow unclipped+wrong side; lineH not metrics |
| Fonts | 4/10 | Arabic+Latin full ✓; CJK/Greek/Cyrillic/emoji 0% → visible tofu; SansArabic pointless; VF/bold dead |
| WYSIWYG | 2/10 | 7 divergence axes measured |
| **Overall** | **4/10** | NOT publication-quality today |

## 2. NEW Defects (all live-proven with repro strings)
| ID | Sev | Defect | Repro |
|---|---|---|---|
| PL3-092 | HIGH | Arabic decimal/group separators ٫U+066B/٬U+066C classed R (blanket Arabic block) → **numbers corrupted**: "٣٫١٤" renders "١٤٫٣" (reads 14.3); "١٬٢٣٤٬٥٦٧" → reversed groups | P08-03/04/10 |
| PL3-093 | HIGH | Line-initial neutrals take first-strong direction (N2 violation) → "(mixed) نص" renders "صن ((mixed" — **close-paren vanishes**; "[TODO] مهم", "«OK» نعم" same | P08-04/05 |
| PL3-094 | HIGH | AutoFit fits() is height-only/width-blind: box 150×120 → returns fs33 (overflow=true) while fs8–10 fit fully; long word spills 86px unclipped; RTL overflow clamps x→0 → spills RIGHT (wrong side); export has no clip | P08-06 confirmed |
| PL3-095 | HIGH | measure()/AutoFit shapes whole mixed text in ONE guessed-direction buffer → wrong glyph forms (init vs fina) + width error +7.06% → wrong autofit sizes/overflow | P08-05 (gids compared) |
| PL3-096 | MED | W2/AN missing: "الإصدار 2.0 Beta جاهز" renders "Beta 2.0" swapped (Chromium: "2.0 Beta"); root cause of the classic sandwich case | P08-05 (1/10 wrong) |
| PL3-097 | MED | U+060C ، classed R (really CS): "Hello ، World" → word order reversed; ٪ U+066A same | P08-04 |
| PL3-098 | MED | No fallback chain: CJK 0/20992, Greek 0/144, Cyrillic 0/256, emoji, JP-punct → visible tofu boxes (gid 0 has outline, 21px advance) — manga SOURCE text is Japanese; SansArabic bundled-but-identical (zero value); CJK font not bundled | P08-07 |
| PL3-099 | MED | Baseline 0.8·lineH < font descender (634/1000 upem): ink overflows box bottom ~0.31em EVERY block; diacritics collide 6.2px @lh=1.0; ascender clip @1.0 | P08-07 |
| PL3-100 | MED | WYSIWYG 7 axes quantified: font (Naskh vs CSS→Segoe +11.6–15% width, wrap-point changes), bidi (percent wrong side in export), autofit (preview 26px/5 lines vs export 17px/2 lines!), baseline (−0.2625em), LTR align map wrong (start→center), bold ignored in export, **box source: preview=layer.bbox vs export=region.bbox** | P08-09 |
| PL3-101 | MED | Nudging agent-created (region-bound) layers moves preview but NOT export (bbox source mismatch) | P08-09 axis 7 |
| PL3-102 | LOW | VF axes dead (setVariations never called; bold = preview-only lie); shape() no features param; font GPOS gap: لإ hamza-below unattached on uni0627.fina.rlig (font issue); orphan leading mark floats | P08-01/07 |
| PL3-103 | LOW | UI-RTL: compound Latin numbers visually reversed ("1 / 24"→"24 / 1", needs dir=ltr isolation ×3 files); 17 hardcoded Arabic strings break EN mode; text layers keyboard-INACCESSIBLE (outline:none, no tabindex — mouse-only editing); toasts lack aria-live; numeral system inconsistent | P08-10 |
| PL3-104 | LOW | Whitespace fidelity: multi-space collapsed, tabs collapsed, NBSP collapsed AND breakable; vertical text: zero support (BT has vertical_layout.py — parity gap); kashida/justify absent (deferred ADR-0006) | P08-06 |
| PL3-105 | INFO+ | **Golden corpus BUILT & READY**: 39 entries / 14 categories / 205 semantic assertions (0 failures) / fully deterministic (79/79 sha identical ×2) / 1.8MB; 3-tier comparison spec (semantic → svgSha256 byte-exact → png pinned-matrix+SSIM); commit target: tests/fixtures/typography-corpus/ + tests/integration/typography-golden-corpus.test.ts | P08-08 |
| PL3-106 | INFO | Intentional UAX#9 divergences (documented, arguably better UX): "10-20" not reversed, phone groups kept LTR, "-50" — need product decision to codify | P08-03 |

## 3. Verified-SOUND (honest positives — the engine core is real)
HarfBuzz 15.0.0 via harfbuzzjs 1.6.4 WASM: positional forms (22 dual-joiners + 5 right-joiners fallback logic correct), lam-alef ×4 via 2-glyph rlig components (fontTools-verified GSUB), الله→uniFDF2, marks xAdvance=0 + xOffset≠0 (GPOS anchors geometrically verified — 48/51), shadda+harakat ccmp ligature, misordered marks canonically reordered, hamza seats via ccmp, tatweel/ZWJ/ZWNJ correct, presentation forms pass-through, HB glyph-level bracket mirroring (gids identical), Arabic punctuation ،؛؟ correct, guillemets/quotes/dates/times correct, wrap puts line-final punctuation at visual LEFT correctly, "٣٤" digit fix from e2fa5e8 verified real + regression test non-vacuous, mixed AR/Latin 9/10 exact Chromium match, RTL right-anchor + all 3 alignments implemented, UI root dir="rtl" + locale-switches-direction + logical CSS.

## 4. Fix Specifications Ready for Phase 20 (from agents, with effort)
1. **Bidi**: (A) in-house full UAX#9 W1-W7/N0-N2/I-L2 with real classes (EN/AN/AL/ON/CS/ES/WS) ~200-300 LOC, 1.5-2.5 days; or (B) vendor bidi-js (ICU4C port) 0.5-1 day + review. Both + measure() per-visual-run widths (+2-4h). Kills PL3-092/093/096/097.
2. **AutoFit**: fits() must check every line width ≤ box.w; add clip path in export SVG; RTL overflow anchor fix; metric lineH from font asc/desc. Kills PL3-094/099.
3. **Fallback chain**: bundle Noto Sans JP (+ consider Latin secondary); per-run fontPath fallback in shape(); expose real font list in PropertiesPanel. Kills PL3-098/010.
4. **WYSIWYG**: new IPC previewRasterize reusing rasterizeTextLayer (debounce+hash cache) + <img> overlay = kills axes 1-6 of PL3-100 (true WYSIWYG); alternative approximate path documented.
5. **Golden corpus**: commit PL3-105 artifacts + test (regression net for all above).

**GATE: PASSED (audit objective met; defects registered with repro strings + fix specs). Proceed to PHASE 09.**
