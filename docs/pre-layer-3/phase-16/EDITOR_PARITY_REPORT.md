# PRE-LAYER-3 — PHASE 16: BallonsTranslator Editor Parity Audit
**Status: PASSED (55-row matrix; honest parity: 3.7% FULL / 40.7% partial-or-better / 51.9% missing+broken)** | Agents: P16-01 … P16-10 | Deliverable: EDITOR_PARITY_MATRIX.md (153 lines, 11 domains)

## الملخص التنفيذي
مصفوفة تكافؤ المحرر (55 صفاً عبر 11 مجالاً) بمنهجية صارمة: **FULL-PARITY فقط لصفين (3.7%)** — نواة تشكيل HarfBuzz العربية (متختبرة حية 27/27 مقابل Chromium) وإخلاص هندسة التصدير لكل طبقة (Δ≤3px). 20 جزئي (37%) معظمها محركات يتيمة مختبرة، 17 مفقود (31.5%) أبرزها التحجيم بالثمانية مقابض والتدوير وin-canvas caret والنص الغني لكل مقطع وfallback الخطوط والبحث الشامل، و11 مكسور (20.4%) منها 5 من فئة فقدان البيانات. **الجواب الصادق على سؤال المستخدم §5**: نعم — مترجم مانجا سيفتقد اليوم: استيراد الصور (غير موصول!)، الحذف الثابت (يُبعث!)، find&replace، مقابض التدوير/التحجيم، النص الغني لكل حرف، والتأثيرات — الأربعة الأخيرة **محركاتها موجودة ومختبرة لكن غير موصولة** (انتهاك §5 بفجوات توصيل لا بقرارات مصفوفة). تصحيحات خصومية مهمة: "multi-select موجود ✗" كان ادعاء Layer-1 خاطئاً (فردي فقط)، "usage tracking ✗" ادعاء كاذب (PL3-151)، حذف/إعادة ترتيب الصفحات غائب في **كليهما** (فجوة توازي لا تراجع).

## 1. Tally (54 comparable rows)
FULL-PARITY 2 (3.7%) · PARTIAL 20 (37.0%) · MISSING 17 (31.5%) · BROKEN 11 (20.4%) · NEEDS-EVIDENCE 4 (GUI-untestable headless) · N-A 1 (Zenith-only agent center). AR-impairing: 12 rows.

## 2. The Two FULL-PARITY Rows (with test evidence)
D1 Arabic HarfBuzz shaping core — P08 live: positional 27/27, lam-alef rlig, GPOS marks verified vs Chromium. I3 Per-layer export geometry — P12-05 pixel forensics Δ≤3px across PNG/PDF/PSD, 5/5 tests ×3 replays. (Everything else stays honestly below FULL per the user's no-FULL-without-testing rule.)

## 3. Adversarial Corrections (P16-10)
- L1 parity matrix claimed "multi-select+rubber-band EXISTS ✅" → **CORRECTED: single-selection only** (store.ts:36 selectedLayerId singular).
- L1 claimed "usage tracking ✅" → **FALSE** (no usage field in contracts — PL3-151).
- "BT has no justify" CONFIRMED (enum L/C/R only) — so no Zenith regression there.
- BT page delete/reorder: absent in BT too (pageList menu = Reveal only) — parity hole, not regression.
- Z-order broken CONFIRMED at SQL level (no ORDER BY in getTextBlocks join; layers DO have ORDER BY — only text_blocks/regions undefined).

## 4. The Orphan Census (cheap wins — engines exist, wired = nothing)
importService ~80% ready · textOps ~75% (4 bugs) · maskOps ~70% (breadth EXCEEDS BT; morphBox broken) · effects ~75% (gradient solid; esc() injection) · contextEngine ~90% · inpaintPolicy 100% code / 0% wired · projectRestore+fontsDir = 3-line preload exposure each.

## 5. Phase-20 Editor Top-10 (value × cheapness; P16-10)
① Import wiring (prereq for everything) ② Delete persistence PL3-026/078 (editor trust) ③ ORDER BY z-order (one-line SQL; export prereq) ④ projectRestore/fontsDir exposure ⑤ textOps fix+wire ⑥ effects fix+wire ⑦ inpaintPolicy pipeline wiring ⑧ contextEngine activation ⑨ maskOps brush+persistence ⑩ multi-select. ②③④ are prerequisites for ⑤-⑩.

## 6. Arabic-Compat Highlights (P16-08)
BT letter-spacing default 1.15 = **footgun for Arabic** (breaks joining — Zenith should gate per-script, default 1.0 for AR). BT ligature controls never expose rlig (safe). Vertical layout/TCY/ruby/emphasis = CJK-oriented → N-A for Arabic (skip). Zenith advantages: Arabic-first UI (BT has no Arabic locale), agent center. Zenith must build: full bidi (BT gets it free from Qt), caret model, font fallback chain.

## 7. BT Moat (largest effort — Layer 3 scoping)
The Qt direct-manipulation model: 8-handle resize+rotate, projective/bend/sine/grid warps, in-canvas caret/IME rich text, rubber-band multi-select — the parity moat. Zenith's counter-moat: cloud-only AI, Arabic-first, agent automation, PSD/PDF/CBZ export.

**GATE: PASSED — proceed to PHASE 17.**
