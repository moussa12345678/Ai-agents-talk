# PRE-LAYER-3 — PHASE 09: Advanced Text Editing Audit
**Status: PASSED (editing maturity: 3/10 — 11/22 user-reachable, 8/22 full-E2E)** | Agents: P09-01 … P09-10

## الملخص التنفيذي
القلب (الخدمات الحقيقية: إنشاء/تنضيد/تصدير/تخزين) **يعمل فعلاً وبسرعة ممتازة** (تنضيد 5.2ms، حفظ لكل ضغطة 0.74ms، تصدير PNG 44ms — مثبت بسيناريو E2E كامل عبر خدمات حقيقية بلا Mock). لكن **طبقة محرر المستخدم شبه غائبة**: لا سحب/تحجيم/تدوير إطلاقاً (تحريك بالأسهم ±8px فقط)، حذف = شبح (لا يُثبَّت)، التأثيرات الخمسة محرك يتيم يعمل حقيقةً (أربعة منها متحققة بالبكسل!) لكن **Gradient مكسور** (يرسم لوناً صلباً) و**حقن SVG مؤكد حقيقة** (95% من الكانفس اخضرّ بحمولة مهاجم)، ومحرر Find&Replace كامل في BT لكن يتيم هنا بـ4 علل مثبتة (منها إفساد capitalize للعربية بإضافة ألف!). **تفنيد مهم**: عمق Redo غير محدود فعلياً (ادعاء PL3-040 كان عرضياً/تجميلياً فقط) — سجل العيوب صُحّح.

## 1. Scorecard (P09-10, adversarially verified)
WORKS (8): canvas interaction, zoom-pan (scrollbars), page nav, single-selection, multi text blocks, font size, alignment, basic text box.
PARTIAL (3): transform (nudge only), text-fit (export-only; preview blind), font settings (UI-lie: 5 fonts, export hardcodes Naskh).
ENGINE-ONLY orphans: text styling (bold/italic), line spacing, rotation, scaling, effects, outline, shadow, bubble association.
ABSENT: caret/in-canvas text selection, rich text, letter spacing (dead field).
**Reachable 11/22 · full E2E 8/22 · maturity 3/10.**

## 2. REFUTATIONS & CORRECTIONS (honest science)
- **PL3-040 "redo depth capped at 1" → REFUTED functionally**: real CommandStack = 200 consecutive redos proven; root cause of claim = `redoLen: canRedo ? 1 : 0` display ternary (store.ts:320/328/334). Registry corrected. True residuals: openPage wipes stack, restore() never called, historyApply = empty stub.
- All 5 command kinds PASS deep-equal symmetry (incl. interleaved 7-cmd round-trip) — the e2fa5e8 fix generalized correctly.
- Effects Y-flip risk (P04-05) → CLEARED: alif ink sits on baseline correctly in real render.

## 3. New Defects
| ID | Sev | Defect |
|---|---|---|
| PL3-107 | HIGH | Gradient effect renders SOLID color (objectBoundingBox units + Y-flip invert axis) — only ever mock-tested |
| PL3-108 | MED | outline width=0 / hollow width<0 as sole effect → BLANK text render; duplicate effect kinds last-wins silently; validateEffectStack never called in render path |
| PL3-109 | HIGH | textOps 4 proven bugs: literal replace leaks `$&` ("قطار"→"قطارقطار"); transformCase.capitalize CORRUPTS Arabic (prepends alef: 'امرحبا'); txt round-trip lossy (\n collision, @@page truncation); ReDoS `(a+)+b` n=26 → 5.9s main-process freeze (regex runs twice/block) |
| PL3-110 | MED | No editor lock during pipeline run — both clobber paths proven UI-side (typeset await window + no page reload after job:progress); textarea/add/delete never check job/agent state |
| PL3-111 | MED | Persist storm: per-keystroke = full-snapshot IPC + historyPush + handler opens ALL project DBs (listProjects scan); 50 keys ≈ 514KB + 100 IPC; silent void-persist drops |
| PL3-112 | MED | Z-order undefined: canvas=DOM array order, LayersPanel=sort_order DESC, DB read=ASC, **export has NO ORDER BY (undefined stacking)**; order=10+len collisions proven |
| PL3-113 | LOW | Ctrl+Shift+Z fires UNDO not redo (no shiftKey check); menu accelerators (registerAccelerator default) may INTERCEPT hardware Ctrl+Z in packaged app → keyboard undo possibly dead in production |
| PL3-114 | LOW | Newline destroyed by export wrap (DOM pre-wrap keeps → WYSIWYG break); ms-resolution layer IDs collide on rapid adds; stale selection → no-op layer:delete pollutes history |
| PL3-115 | LOW | fontSize 0/NaN persistable from UI (Number('')); empty text kept as empty layer |
| PL3-116 | INFO | BT parity gaps: BT HAS find&replace (Page+Global search widgets) + full per-block affine transforms (free angle, 8 resize handles, projective) — Zenith zero |

## 4. Real-Engine E2E Proof (P09-07 — the positive core)
S1-S8 ALL PASS with real services: import 2.2ms; upsert 1.0ms; typeset 5.2ms; outline effect pixel-verified (1487 fill + 7050 ring px on all 4 sides); exports PNG/PSD/PDF/CBZ all valid sizes (33-148ms); per-keystroke persist avg 0.74ms; HarfBuzz init 10.7ms. **The engine core is fast and correct — the gap is the editing UX layer + wiring.**

## 5. Property Matrix (P09-08): FULL 3 · UI-LIE 1 (fontFamily) · PREVIEW-LIE 1 (bold) · ENGINE-ONLY 3 (lineHeight/direction/minFontSize) · DEAD 4 (italic, letterSpacing, outlineColor/Width) · ORPHAN-SUBSYSTEM 1 (effects). Typeset step rewrites full 13-key hardcoded style (value clobber confirmed).

## 6. Effects Real-Render Verdicts (P09-03)
shadow ✓ WORKS-REAL (centroid Δ12.1,10.4) · glow ✓ (halo 5-11px) · outline ✓ (1808 ring px) · hollow ✓ (0 fill, 2514 stroke) · **gradient ✗ BROKEN** · esc() SVG injection **CONFIRMED REAL** (attacker payload → 95.1% canvas control; sharp throws on naive payload) · perf fine (145ms/273 glyphs; SVG 1.3MB could shrink 3× with `<use>`).

## 7. Phase-20 Wiring Spec (P09-06 — implementation-ready)
Substrate first (error envelope + validators) → textOps find-replace (M; fix 4 bugs first) → inpaintPolicy routing (M; needs api_usage page-attribution migration) → contextEngine (M) → maskOps+regionOps (L; needs upsertMask API first) → effects (L; fix esc+gradient first; needs deleteLayer). NOT wiring (Layer 3): polygon vertex UI, gradient richness editor, real inpaint provider (Phase 13 decides), PSD effect export.

**GATE: PASSED — proceed to PHASE 10.**
