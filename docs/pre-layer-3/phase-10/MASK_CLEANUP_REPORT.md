# PRE-LAYER-3 — PHASE 10: Mask, Selection & Image Repair Audit
**Status: PASSED (mask subsystem: 1/15 user-reachable, 12/15 engine-ready, overall 2/10)** | Agents: P10-01 … P10-10

## الملخص التنفيذي
مخاوف المستخدم المحددة **فُنّدت بالتجربة** (P10-05/09: الأقفال تُحترم وتصمد، كل المناطق غير المقفلة تُعالج — وليست الأخيرة فقط — والدفعات متعددة الصفحات سليمة). محرك الأقنعة **يتجاوز BallonsTranslator اتساعاً** (BT نفسه لا يملك lasso/polygon/invert!) لكنه **يتيم 100%**: لا كتابة أقنعة في DB إطلاقاً، لا UI، لا IPC. ثلاثة اكتشافات HIGH خطيرة: **morphology مكسور كارثياً** (erode للقناع الكامل = 4 بكسل!)، **التنظيف غير مُبوَّب**: استجابة مزود ناقصة → المهمة "مكتملة" + inpaint يُنفَّذ على أي حال → **تدمير الرسم الأصلي بلا نص بديل**، و**تصادم معرّفات بنفس الملّي ثانية** يكسر دفعات متعددة الصفحات بخطأ UNIQUE. وقدرة التنظيف اليوم = **صفر فعلياً** (Mock يعيد الصورة نفسها بتطابق sha!).

## 1. User's Core Concerns — REFUTED (runtime-proven, P10-05/P10-09)
✅ Locked regions excluded from translation (0 rows for 2 locked of 5) · ✅ ALL unlocked processed (7/7, not last-only) · ✅ Locks survive reopen/page-switch/re-runs/re-detection · ✅ Cleanup respects locks · ✅ 3-page batch: all pages processed, correct interleave, no state leakage · ✅ Non-destructive: originals byte-identical after runs. **PL3-017 refinement: lock/unlock have REAL executors (not parse-only) — registry corrected.**

## 2. New Defects
| ID | Sev | Defect |
|---|---|---|
| PL3-117 | HIGH | morphBox catastrophically broken: dilate(1 corner px)→full 10,000px mask; erode(full 4000×2400)→4px; clamped-window phantom init never removed; shipped test asserts only `≤ before` — escaped |
| PL3-118 | HIGH | Cleanup UNGATED on OCR/translation completeness: provider response missing 1 segment → job "completed" + region stuck 'ocr' + cleanup inpaints anyway → **original art destroyed with no replacement text** |
| PL3-119 | HIGH | Cleanup mask = region bbox ONLY: text beyond bbox never cleaned; regions.polygon column ignored AND wiped to NULL by re-detection upsert |
| PL3-120 | HIGH | Same-ms ID collision (ctx_<ms>, tr_<ms>_<i>): multi-page batch → UNIQUE constraint crash (frozen-clock proven; hits fast/mock providers) |
| PL3-121 | MED | Cleanup capability = ZERO today: mock = identity passthrough (sha-identical, text NOT removed; warning silently dropped), openaiCompat throws AI_CAPABILITY_MISSING, local algorithms return analysis-only (no applier); FULL page PNG re-sent per region (N× cost explosion) |
| PL3-122 | MED | Region-lock wrong-region bug: renderer hardcodes regionId:null → "أزل قفل المنطقة 3" unlocks region #1 (proven); router lacks unlock phrasing + region-number extraction; success-note lies on no-op |
| PL3-123 | MED | maskOps crash/hang inventory: createMask(-1/1e9)→RangeError uncaught; Infinity stroke→INFINITE LOOP; morphBox r=1e9 hang; NaN passes all comparison-based guards; wand dim-mismatch→misaligned garbage; invert kills soft masks |
| PL3-124 | MED | Polygon +1px/row exit-edge over-cover (triangle +36%); no holes/donut support; applyStrokes eraser-order wart (brush→erase→brush = 0px); group-undo = no-op; reorder-undo CORRUPTS order; ellipse/polygon sampling conventions inconsistent |
| PL3-125 | MED | fitText: binary search misses max font under non-monotone wrap (returns 14, true max 19); direction/vertical ignored; requiredScale +25% pessimism; dead `void m` + duplicate fits(hi) |
| PL3-126 | LOW | QC inspects ORIGINAL untranslated image (false positives on locked); OCR runs on locked regions (wasted charge, proc_status mutated); context step reads ALL project OCR unscoped |
| PL3-127 | INFO | Refutations recorded (locks/multi-region/multi-page OK) |
| PL3-128 | INFO | BT parity: Zenith maskOps EXCEEDS BT breadth (BT lacks lasso/polygon/invert) but zero UI/persistence/auto-mask; BT has 7 real inpainters (opencv-tela/patchmatch/aot/lama_mpe/lama_large_512px/flux2-klein/LLMInpaint-cloud) vs Zenith zero |
| PL3-129 | INFO | Mask-persistence spec READY (hybrid polygon-JSON + gray-PNG BLOB; measured: RGBA 4.3× wasteful; caps + undo full-copy ≈600KB/200-deep; migration ALTER; effort M) |

## 3. Engine Quality Detail (P10-01/02/04)
wand A− (pixel-exact vs independent BFS ground-truth; Euclid-RGB tolerance semantics — deviates from BT per-channel loDiff; 4-conn only) · rect A · ellipse B · brush B+ (126ms/1000pts; gapless) · polygon C · dilate A · **erode F** · combine A · invert OK (binary) · tiling A (full-coverage verified) · analyzeFlatFill NOT-ready (6.4s, array-push+3 sorts of 5.2M) · perf all engine-ready except FlatFill. **validateMaskInput guard list delivered (Phase 20 ready).**

## 4. Inpaint Capability Truth (P10-08)
Code truth: NO image-edit endpoint anywhere (zero images/edits, zero multipart); openaiCompat = translate/analyze/detect only; OpenRouter = chat/vision only — **user's rule validated: gateway ≠ image processing**. `ImageEditProvider` interface spec delivered for Phase 13 (editImage{image, mask-raster, prompt, crop} → image; capability 'inpainting' routed; polygon→raster via maskToPng; pre-gate = tiling+budget [fixes PL3-085]; post-validate via sharp). Cloud landscape (KNOWLEDGE-BASED, marked unverified): OpenAI images/edits gpt-image-1 = best first target (mask-native); Gemini = no native mask; Stability stable-image/edit; Replicate/fal Flux-Fill/LaMa hosted.

## 5. BT Comparison Highlights (P10-07)
BT canvas: pen/inpaint-brush (Ctrl-accumulate)/wand (tolerance+range+fill-modes+hover-preview+erase-restore)/rect (dilate slider, canny_flood seg methods, auto-inpaint)/shape-fill; masks persisted as grayscale PNG per page; detector-mask ∪ existing; check_need_inpaint = flat-bg std<7/10 → median fill (no model). Zenith engine superset in breadth; ZERO of it wired.

**GATE: PASSED — proceed to PHASE 11.**
