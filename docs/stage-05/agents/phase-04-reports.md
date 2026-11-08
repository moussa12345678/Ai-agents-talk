# STAGE 05 — PHASE 04 AGENT REPORTS (VERBATIM ARCHIVE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Executed: 2026-11-09 · 10 real independent subagents (P05-D01..D10) in two parallel batches (D01–D05, then D06–D10; D10 adversarial, barred from siblings' reports — independence by construction). Reports concatenated verbatim by shell command; no rewriting. Main-Agent central verification adjudications recorded in `../providers/provider-capability-matrix.md` §6.

---

# P05-D01 — BallonsTranslator cleaning/redraw forensics

## 1 Mission & method
- Stage 05 / Phase 04 reference research: extract BT's cleaning/redraw mechanics from the in-tree audit corpus.
- Sources read in full: `docs/pre-layer-3/ballons/{architecture-inpaint, architecture-detection-ocr, architecture-ui-textengine, architecture-map, data-flow, call-graph, full-source-inventory, feature-implementation-evidence, behavioral-test-matrix}.md` (BT pin 7fe9979 / v1.5.20 — `architecture-map.md:2`), `phase-10/MASK_CLEANUP_REPORT.md`, `phase-15/BT_FORENSICS_REPORT.md`, `phase-15/REA_USAGE_REPORT.md`, and `docs/stage-05/requirements-freeze.md:44-62` (16 frozen FRs).
- Zenith cross-checked on head `6fa3652` (verified `git rev-parse HEAD`; tree clean): `src/main/services/editor/maskOps.ts` (21 exported functions), `src/main/services/ai/inpaintPolicy.ts`.
- Repo untouched (read-only); no mock success cited as provider success; FINDINGS vs HYPOTHESES separated below.

## 2 Findings (citations inline)

### 2.1 (a) Text-removal pipeline
- FINDING — mask origin: the page mask is **detector-derived, not user polygons**: CTD glyph prob-map refined by
  top-k-gray/Otsu color clustering + min-XOR connected-component merge, then **5×5 dilate** in inpaint mode
  (`architecture-detection-ocr.md:43`); per-detector "mask dilate size" param default **3 (ellipse 2k+1)**
  (`architecture-detection-ocr.md:45`); CTBD rect/hull masks via Canny-contour `get_inpaint_bboxes` → **dilate 4**
  (`architecture-detection-ocr.md:59`); YSG polygon masks dilate 2 (`architecture-detection-ocr.md:62`);
  cloud Stariver mask expanded by square kernel = 1% of min dim (`architecture-detection-ocr.md:65`).
- FINDING — manual strokes OR-merge into the persistent page mask; later erases/exports respect them
  (`architecture-inpaint.md:73`).
- FINDING — mask semantics: **white(≥128)=repaint**, binarized at 127 everywhere; compositing
  `out = inpainted*mask + original*(1-mask)` preserves outside-mask pixels (`architecture-inpaint.md:71`).
- FINDING — dilation/feathering: **no feathering anywhere in BT** — only hard dilation (rect-tool "Dilate slider
  0-100" → ellipse kernel 2k+1, `architecture-inpaint.md:83`).
- FINDING — engines: **7 registered** — `opencv-tela` (cv2.INPAINT_NS, classical), `patchmatch` (classical C++
  ctypes lib), `aot`, `lama_mpe`, `lama_large_512px` (**default**, config.py L90/270), `flux2-klein` (diffusion),
  `LLMInpaint` (**cloud**) — plus an implicit 8th flat-fill fast path (`architecture-inpaint.md:6-18`).
- FINDING — fallback chains: `check_need_inpaint` flat-fill shortcut before any model (`architecture-inpaint.md:46-67`);
  CUDA OOM → cache-clear retry → CPU fallback (`architecture-inpaint.md:24`).
- FINDING — exact flat-fill gate: `extract_ballon_mask` (GaussianBlur 3 → Canny 70/140 → 3×3 dilate → smallest contour
  enclosing the text-mask bbox) → per-channel median bg + std → **thresh = 7 if std(std_rgb)>1 else 10**
  (`architecture-inpaint.md:50-62`).
- FINDING — per-block dispatch: **1.7× crop inflation** then `mask[xyxy]=0` bookkeeping; rect-tool/user strokes use
  2.5× (`architecture-inpaint.md:74-75`).

### 2.2 (b) Bubble-fill strategy
- FINDING — NOT plain white-fill: median **background** color sampled from `non_text = balloon ∧ ¬text-mask`
  interior, applied only inside the balloon contour → borders structurally preserved (`architecture-inpaint.md:51-65`).
- FINDING — transparent-bubble support: 15×15-dilated ring median alpha <128 → inpainted pixels inherit that alpha
  (`architecture-inpaint.md:26`).
- FINDING — legacy `canny_flood`/`connected_canny_flood` produce `bub_dict{rgb, bground_rgb, inner_rect,
  need_inpaint}` with `need_inpaint = sd≥10` gate (`architecture-detection-ocr.md:127`).

### 2.3 (c) Manual redraw/repair tooling
- FINDING — inpaint brush (circle/rect/wand pen shapes, default width 30, wheel-scale, Shift+click straight lines,
  **Ctrl-accumulate** defers execution to Ctrl release), eraser = restore-original
  (`erased = m*inpainted + (1-m)*original`), magic wand (floodFill MASK_ONLY|FIXED_RANGE, tolerance 32, ellipse
  dilate/erode, 3 fill modes, async hover preview), rect tool (canny_flood/connected/existing-mask methods +
  dilate slider + auto-inpaint on release), shape-fill tool, stale-source guard, newer-request-replaces-older;
  undo via `InpaintUndoCommand` merges manual regions into the page mask (`architecture-inpaint.md:77-85`;
  `architecture-ui-textengine.md:37-43`).
- FINDING — **no clone-stamp/patch tool exists in BT** (absent from every tool census:
  `feature-implementation-evidence.md:41-49`, `behavioral-test-matrix.md:1-22`).

### 2.4 (d) Review/accept UX for cleaned results
- FINDING — essentially none: pipeline auto-saves `inpainted/<img>` with no candidate state; the only revert is
  undo/eraser-restore (`call-graph.md:82-91`; `data-flow.md:189-199`).
- FINDING — closest analogues: original/editing-layer **opacity sliders** (`architecture-ui-textengine.md:19`),
  dashed-border inpaint-mask preview PixmapItem (`architecture-inpaint.md:83`), progress dialogs and
  `check_inpaint_fin_timer` (`call-graph.md:114`). No side-by-side/difference view, no QC taxonomy, no accept/reject.

### 2.5 (e) Mechanism classification
- Local-AI (**FORBIDDEN for Zenith — reference-only**): CTD/CTBD/YSG detectors, AOT, LaMa-MPE, LaMa-large,
  FLUX.2-klein, all local OCR models (`architecture-detection-ocr.md:135-143`; `full-source-inventory.md:79-88`).
- Traditional image ops (**allowed**): cv2.INPAINT_NS/Telea, PatchMatch (classical, no learned weights), median
  flat-fill, Canny/floodFill balloon extraction, Otsu/top-k mask refinement, morphology, magic wand, alpha-ring
  heuristic, local mask-enforced compositing.
- Cloud-callable (**candidate**): the **LLMInpaint design pattern** — profile abstraction; mask binarized >127 sent
  as a **second PNG image** with an explicit in-prompt mask contract ("Image 2 is a mask: white marks the editable
  region…"); ≤1280px INTER_AREA downscale; routing across OpenAI-compat `/images/generations`, OpenRouter `/images`,
  Gemini `generateContent` IMAGE, codex Responses; retry 3×7s with `LLMUserActionRequiredError` never retried;
  global process-wide 5-rpm throttle shared with image-card generation; **local compositing enforces the mask**
  (`np.where(masked, result, img)`) (`architecture-inpaint.md:29-44`).
- FINDING — BT cloud cost model: one full image generation per request; per-block ⇒ 1 request/textblock
  (~12s+ per >5-block page at 5 rpm); no token accounting (`architecture-inpaint.md:42`).

### 2.6 (f) Zenith current state @6fa3652
- FINDING — `maskOps.ts` exports exactly **21 functions**: createMask:17, cloneMask:21, stampCircle:27, stampStroke:44, stampRect:62, stampEllipse:72, stampPolygon:91, magicWand:118, combineMask:186 (merge/subtract/replace), invertMask:198, morphBox:204 (PL3-117 fixed, OpenCV boundary semantics), countMaskPixels:244, applyStrokes:252, maskToPng:295 (**alpha=255=repaint — inverted vs OpenAI**, S5-004 at `requirements-freeze.md:81`), pngToRgba:309, analyzeFlatFill:329 (PL3-167 fixed: samples bbox∧¬mask background; default maxStd 10), planInpaintTiles:390 (maxSide 1800/overlap 160, richest-first), coverageRatio:431, associateRegionsToBubbles:444, extractBubbleRegion:467 (flood-fill, <32px → null), deriveDetectionPolygon:528 (24-vertex synthetic ellipse, 0.98 shrink).
- FINDING — production callers: only createMask/applyStrokes (engineDispatch.ts:25 → applyMaskStrokes:213) and deriveDetectionPolygon (runtime.ts:25, zenithAgent.ts:24) — **18/21 orphaned**, matching the 6fa3652 commit census ("21 fns / 3 production-called / 18 orphaned").
- FINDING — `inpaintPolicy.ts` decideInpaint:35 — perPageUsd $0.5, perTileUsd $0.04, maxTileSide 1800, overlap 160, minMaskPixelsPerTile 64, partial budget freeze richest-first; called from engineDispatch.ts:35 and runtime.ts:9.
- FINDING — Zenith **lacks**: feather op, any traditional fill/clone applier (cleanup = mock identity passthrough, S5-001 at `requirements-freeze.md:78`), adaptive flat-fill threshold, rpm throttle, resolution downscale, empty-mask no-call shortcut, mask-raster persistence (S5-005 at `requirements-freeze.md:82`).

## 3 Adopt / avoid for Stage 5
- **FR-T5-001 (text removal)** — ADOPT: BT's pipeline shape (region geometry → raster mask → small dilation →
  per-region context crop (BT 1.7×) → mask[region]=0 dedupe); flat-fill gate **before** any provider call;
  white≥128=repaint internal convention with 127 binarization. AVOID: all local detectors/inpainters (policy §1,
  `requirements-freeze.md:19-21`). Zenith gap vs BT: cleanup mask is bbox-only today (PL3-119,
  `phase-10/MASK_CLEANUP_REPORT.md:15`); polygon rasterization exists (deriveDetectionPolygon) but is unwired.
- **FR-T5-002 (bubble cleanup)** — ADOPT: balloon-interior gating (contour-verified interior — stronger than
  Zenith's analyzeFlatFill bbox∧¬mask sampling); adaptive **7/10** threshold (Zenith's 10 = uniform branch only —
  registered Phase-18 parity item, `phase-15/BT_FORENSICS_REPORT.md:23`); alpha-ring heuristic for transparent
  bubbles. AVOID: white-rectangle flattening (BT never does this; FR forbids it).
- **FR-T5-003 (background restoration)** — ADOPT: BT's implicit tiering — tier 0 flat-fill (traditional, free) →
  tier 1 cloud (LLMInpaint prompt-driven cleanup incl. SFX/watermarks via DEFAULT_INPAINT_PROMPT,
  `architecture-inpaint.md:37`). AVOID: local LaMa/Flux (forbidden). Tiering thresholds re-proven on Zenith's
  golden corpus (NFR-T5-007).
- **FR-T5-007 (mask editing)** — ADOPT from BT: eraser-restores-original semantics, Ctrl-accumulate deferred dispatch, tolerance wand with hover preview + generation counter, dilate slider UX, stale-source guard, newer-replaces-older queueing. Zenith already **exceeds BT breadth** (BT lacks lasso/polygon/invert/expand/shrink — PL3-128, `phase-10/MASK_CLEANUP_REPORT.md:24`); Zenith still lacks **feather** (BT has none either — design fresh for FR-T5-008 edge blending).
- **FR-T5-008 (traditional engine)** — ADOPT: median flat-fill + per-channel std gate (exact algorithm §2.1);
  document cv2.INPAINT_NS and PatchMatch as classical reference algorithms (allowed class, non-trivial port).
  Zenith has flat-fill *detection* (analyzeFlatFill) but **no applier** — the fill-and-commit step is the missing half.
- **FR-T5-014 (visual review)** — ADOPT (weak precedents): original-vs-edited opacity toggle, dashed-border mask
  preview, per-stage progress. AVOID copying BT's overall model: auto-save with no candidate state is exactly what
  Zenith's non-destructive Candidate lifecycle forbids (`requirements-freeze.md:13,59`); BT offers no
  accept/reject/retry UX to borrow — Zenith's review UI is greenfield.
- **Cloud adapter (FR-T5-004 context)** — ADOPT the LLMInpaint blueprint verbatim: mask-as-second-image +
  explicit in-prompt semantics + **local compositing enforces the mask** (sidesteps provider polarity — directly
  mitigates S5-004); 5-rpm global throttle; typed no-retry error class for auth/user-action; ≤1280px downscale.
  Zenith's tile budget (decideInpaint) is already a **superset** of BT's cost control (BT has none,
  `architecture-inpaint.md:42`). No provider counts as AVAILABLE until proven per policy §2 (phase-10 P10-08 cloud
  landscape explicitly KNOWLEDGE-BASED/unverified, `phase-10/MASK_CLEANUP_REPORT.md:31`).

## 4 Open questions & hypotheses
1. HYPOTHESIS: the adaptive 7-branch (std-spread switch) measurably reduces false "needs-inpaint" on tinted
   bubbles → golden-corpus A/B test; evidence so far is doc-level only.
2. HYPOTHESIS: a JS/WASM port of classical NS/Telea or PatchMatch fill is viable for FR-T5-008 offline mode; BT's patchmatch ships pinned native binaries (`architecture-inpaint.md:11`) — shipping native libs inside Electron is an engineering decision (allowed class: non-AI, but binary supply chain).
3. HYPOTHESIS: BT's LLMInpaint mask-optional mode (`use_mask=False` → whole rectangle replaced, `architecture-inpaint.md:72`) could serve FR-T5-003 "large/complex" tiers where no good mask exists — risky (full-rect generative replacement), must stay candidate-gated.
4. OPEN: does Zenith's Euclid-RGB wand tolerance (maskOps.ts:132) vs BT's per-channel loDiff floodFill
   (`phase-10/MASK_CLEANUP_REPORT.md:28`) matter for bubble interiors? Behavioral test needed.
5. OPEN: BT's `filter_mask_by_bboxes` (rotated-rect clip + 5×5 dilate, off by default — `architecture-inpaint.md:25`)
   becomes relevant only if Zenith produces rotated regions; today regions are axis-aligned bbox + synthetic polygon.
6. OUT OF SCOPE (correctly): which real cloud providers Zenith should wire — separate provider-research agents own
   endpoint/auth/pricing proof; nothing here may be read as provider availability.

## 5 Verdict (one paragraph)
BT's cleaning core is a well-evidenced three-layer design — (1) a **mask pipeline** (detector-derived, dilated,
white=repaint, hard edges only), (2) a **cost-saving traditional gate** (balloon-interior flat-fill at adaptive 7/10
std thresholds, applied only when the enclosing contour proves a flat background), and (3) an **engine registry**
where six of seven engines are local AI (forbidden for Zenith, reference-only) and exactly one — LLMInpaint — is a
cloud pattern whose profile abstraction, mask-as-second-image contract, local mask-enforced compositing, typed error
taxonomy, and global rate throttle map almost 1:1 onto Zenith's FR-T5-004 adapter needs. BT contributes essentially
nothing to review UX (auto-save + undo only) and nothing to feather/clone tooling, so Zenith's FR-T5-014 candidate
lifecycle and FR-T5-010 manual repair remain greenfield. Zenith @6fa3652 already owns the traditional substrate in
breadth (21 maskOps functions, exceeding BT's tool set; budget/tile policy beyond BT's nonexistent cost control) but
with 18/21 functions orphaned, no fill/apply applier, no feather, and adaptive thresholds/throttle patterns still
unimplemented — the highest-value BT imports are the exact flat-fill gate constants, the LLMInpaint cloud blueprint,
and the mask bookkeeping conventions (127 binarization, crop inflation, post-inpaint mask zeroing), all implementable
within the cloud-AI-only policy.

---

# P05-D02 — OSS/commercial cleaning landscape

Stage 5 / Phase 04 reference research — manga text-removal & inpainting tools and cloud APIs, current as of 2026-11-09.
Policies applied: cloud-AI-only (local LaMa/AOT/SD = reference-only, labeled); a capability counts only with a DOCUMENTED cloud API; every load-bearing claim fetched (not search-snippet).

## 1 Mission & method (URLs fetched listed)

Method: raw.githubusercontent / codeload tarballs (source-level inspection), GitHub atom feeds + search API (rate-limited, used sparingly), curl for static docs, headless browser (agent-browser) for JS/SPA pages (Stability, Picsart, Greasyfork). Search engines (Google/Bing/DDG) were bot-blocked; findings rely on direct fetches.

Key URLs actually fetched (evidence base):
- manga-image-translator (MIT): README main + LICENSE + server/main.py (raw.githubusercontent.com/zyddnys/manga-image-translator/main/…), releases.atom + commits/main.atom, full source tarball codeload.github.com/zyddnys/manga-image-translator/tar.gz/refs/heads/main (inspected: manga_translator/inpainting/__init__.py, mask_refinement/{__init__,text_mask_utils}.py, config in README).
- BallonsTranslator (BT): README master (raw), dev-branch source tarball codeload.github.com/dmMaze/BallonsTranslator/tar.gz/refs/heads/dev (inspected: modules/inpaint/{base,inpaint_llm,llm_image→../llm_image.py}.py, utils/{textblock_mask,proj_imgtrans}.py, modules/{image_generation,llm_profiles}.py, modules/textdetector/detector_stariver.py, doc/团子OCR说明.md, README_EN.md), releases.atom.
- ImageTrans: www.basiccat.org/imagetrans/ ; imagetrans.readthedocs.io/en/latest/{settings,textarea_detection_and_text_reinjection}.html ; raw …/xulihang/ImageTrans-docs/master/README.md.
- Clipdrop (Jasper): clipdrop.co/apis/docs/cleanup ; /apis/docs/remove-text ; /apis.
- cutout.pro: www.cutout.pro/api-document/ ; /api-document/image-retouch ; /api-document/image-edit ; /api-document/prices.
- Stability: platform.stability.ai/llms.txt ; docs.stability.ai/api-reference ; docs.stability.ai/api-reference/edit/{inpaint,erase,search-and-replace}.
- Replicate: replicate.com/stability-ai/stable-diffusion-inpainting (mask schema in page JSON); probed replicate.com/black-forest-labs/flux-kontext-pro (200) and several *lama* slugs (all 404).
- Cloudinary: cloudinary.com/documentation/generative_remove ; /documentation/llms.txt.
- Segmind: www.segmind.com/llms.txt (+ /models, /models/all/remove-anything-models) ; per-model llms.txt for magic-eraser, bria-eraser, bria-erase-foreground, flux-fill-pro, sdxl-inpaint, qwen-image-edit-plus-eraser.
- DeepAI: deepai.org/apis ; deepai.org/machine-learning-model/image-editor.
- Picsart: picsart.io/api-and-sdk (browser; nav lists API services).
- cotrans: api.github.com/search/repositories?q=cotrans ; raw …/VoileLabs/cotrans/main/{README.md, wk-gateway/src/index.ts}.
- IOPaint: raw …/Sanster/IOPaint/main/README.md. SickZil-Machine: api.github.com/search/repositories?q=SickZil.
- Starriver/Tuanzi: cloud.stariver.org.cn unreachable from sandbox (connection refused); API documented via fetched BT source/README (cited below).
- touhou.ai/imgtrans/ (MIT online demo): HTTP 200 on 2026-11-09.

## 2 Tool-by-tool findings (citations)

**(a) manga-image-translator** (zyddnys; GPL-3.0, fetched LICENSE; last main commit 2026-10-11 per commits.atom; release beta-0.3 2024-12-26 per releases.atom — actively maintained).
- Pipeline: detect → OCR → translate → inpaint → render; "Supports image repair (text removal) and typesetting" (README).
- Inpainters (source inpainting/__init__.py): `default`=AOT, `lama_large` (recommended in README), `lama_mpe`, `sd` (local Stable Diffusion, guided-LDM configs in repo), `none`, `original`. All are `OfflineInpainter` (local weights, auto-downloaded to ./models; Docker image ~15 GB). Config: inpainting_size 2048 default, bf16 precision (README config JSON).
- Mask derivation: `mask_refinement` module (details in §4) with `mask_dilation_offset` (default 30; README tip: "Set mask_dilation_offset to 10~30 to increase the mask coverage") and `kernel_size` (default 3, conv to clear residual text).
- Deployment: CLI `local`; web mode `server/main.py` (FastAPI, docs at /docs); "API Mode" `python -m manga_translator shared`; WebSocket mode. API endpoints (fetched server/main.py): POST /translate/{json,bytes,image}[+/stream], /translate/with-form/*, /translate/batch/{json,images}, /queue-size — image in → translated image out; NO mask input parameter (full pipeline server-side). Online demo https://touhou.ai/imgtrans/ alive (200) but free/undocumented (GCP restarts noted in README). Cleaning-only usage possible: `--prep-manual` ("outputting blanked, inpainted images") and `--translator none`.
- Cloud usage inside MIT: only translation/OCR LLM calls (chatgpt=GPT-6 Luna, deepseek, groq, gemini, atlascloud…, README translator table). Inpainting is 100 % local models.
- Verdict: **local-model-only (forbidden as Zenith provider; reference implementation for pipeline & mask logic). Self-hostable HTTP API exists (fetchable, documented) but serving it = Zenith running local AI — conflicts with cloud-only policy.**

**(b) BallonsTranslator** (dmMaze; GPL-3.0 fetched; default branch `dev`, releases v1.5.20 on 2026-10-18 — very active; master branch stale 2024-08).
- Local inpainters (source modules/inpaint/, registry): `opencv-tela`, `patchmatch` (PyPatchMatchInpaint — "PS修复画笔背后的算法", non-DL), `aot`, `lama_mpe`, `lama_large_512px` ("All lama* are finetuned using LaMa", README_EN.md), `flux2-klein` (local FLUX.2 Klein diffusion pipeline, Apache-2.0 headers in flux_inpaint_pipeline.py).
- **Cloud inpainter `LLMInpaint`** (modules/inpaint/inpaint_llm.py, `@register_inpainter("LLMInpaint")`): profile-backed "image cleanup using shared LLM image transport". Backends (utils/llm_profiles.py): OpenAI-compatible (default image_base_url https://api.openai.com/v1/images/edits), Gemini (generativelanguage.googleapis.com/v1beta/openai/, model `gemini-3.1-flash-lite-image`), OpenRouter (openrouter.ai/api/v1/images), and `codex` (ChatGPT sign-in subscription auth; image model `gpt-image-2`; reasoning `gpt-6-sol` per doctests). Release v1.5.17 (releases.atom): "Add Codex support with ChatGPT sign-in for translation, OCR, and image cleanup. Let drawing tools use a separate inpainter, with prompt overrides, optional masks, and GPT-assisted image editing."
- Mask transport for cloud: source+mask sent as two image references — prompt appended: "Image 1 is the source image. Image 2 is a mask: white marks the editable region and black marks pixels to preserve… Do not include the mask." (llm_image.py `_image_reference_bytes`); Responses API payload uses `{'type':'input_image','image_url':'data:image/png;base64…','detail':'high'}` + `tools:[{'type':'image_generation','model':…}]` (image_generation.py). Mask then enforced client-side: `np.where(masked, result, img)` (inpaint_llm.py). Direct `/images/edits` multipart path sends image+prompt (no mask file) — mask enforced only by compositing.
- Ops guardrails (LLM_IMAGE_REQUEST_PARAMS): 5 req/min, 0.5 s delay, 3 retries, 180 s timeout, max resolution 1280 (downscale before send), proxy support; 3:1 aspect-ratio padding with BORDER_REPLICATE; mask resized INTER_AREA.
- No public/hosted API for BT itself (desktop Qt app); manga-specific cloud services it *consumes*: **Starriver Cloud (Tuanzi Manga OCR)** — README_EN.md: "Support using text detection from Starriver Cloud (Tuanzi Manga OCR)… Username and password need to be filled in". Source detector_stariver.py: login POST https://capiv1.ap-sh.starivercs.cn/OCR/Admin/Login → Token; detection POST https://dl.ap-qz.starivercs.cn/v2/manga_trans/advanced/manga_ocr returns JSON: text_block list (coords, texts, language, is_vertical, text_size, foreground/background color) **plus base64 PNG glyph mask**; BT dilates returned mask by kernel = 1 % of min(H,W) (expand_ratio=0.01, odd kernel). Doc 团子OCR说明.md: built-in onomatopoeia filtering ("拟声词过滤"). Site cloud.stariver.org.cn unreachable from sandbox (likely CN-restricted).
- Verdict: **hybrid OSS reference: local inpainters = local-model-only (forbidden); its LLMInpaint cloud pattern (mask-as-second-image + client-side compositing + rate limiting) = adoptable pattern for Zenith; Starriver = manga-specific cloud detection (not inpainting).**

**(c) ImageTrans** (xulihang / basiccat.org; commercial closed-source desktop, Java; $10.99 personal / $299 commercial one-time via FastSpring, fetched homepage).
- Text removal (fetched homepage + readthedocs): "Binarization, PatchMatch, Lama Inpaint, and Gemini Nano Banana for clean text removal. Preserve screentones when erasing text." Docs (textarea_detection…html, "Source Text Removal"): precision mode = generate text mask → inpaint OR background-color cover; imprecision mode = rect + flat color; manual mask editor ("Edit->Generate/Edit mask", mask saved with suffix); "existing plug-ins are Sickzil-machine and Lama"; textless-original fallback when available.
- API: "Run as an API server to serve translation requests over HTTP" + CLI + "ImageTrans Skills" for LLM agents (homepage) — but that is its own local app serving HTTP (local inference), plus cloud keys for OCR (Google/Clova/Baidu/Tencent/Youdao/OCRSPACE/Azure — settings.html) and MT/LLM (ChatGPT, Gemini, DeepSeek).
- Verdict: **not-applicable as a Zenith provider (closed-source desktop app, self-hosted server = local inference); its Gemini-Nano-Banana cleaning path validates cloud image-edit models for manga cleanup.**

**(d) cotrans** (VoileLabs/cotrans — "collaborative online image/manga translation platform base on manga-image-translator", Cloudflare workers: wk-gateway/wk-image + userscript; README fetched): hosted instance **cotrans.touhou.ai** (referenced in wk-gateway/src/index.ts) — **no longer working** per manga-image-translator's own repo description ("https://cotrans.touhou.ai/ (no longer working)", fetched via api.github.com/search?q=cotrans). Repo dormant since 2024-02. Verdict: **not-applicable (defunct); precedent for hosted MIT pipeline.**

**(e) Commercial cloud APIs with documented object-removal / inpainting REST** (mask conventions in §4):
- **Clipdrop APIs (by Jasper.ai)** — CLEANUP: POST https://clipdrop-api.co/cleanup/v1, multipart image_file (≤16 MP, 30 MB) + mask_file (PNG, same resolution, strictly 0/255, 255=clean) + mode=fast|quality; REMOVE-TEXT: POST https://clipdrop-api.co/remove-text/v1 (image only — server detects text); auth: API key (request via contact@clipdrop.co); 1 credit/call, 100 free dev credits, 60 req/min default (both pages fetched).
- **Stability AI** — base https://api.stability.ai, Bearer key, "1 credit = $0.01, 25 free credits at signup" (platform llms.txt). POST /v2beta/stable-image/edit/inpaint: multipart image + mask + prompt; mask = B/W image (white=inpaint) or alpha channel (transparent=inpaint), auto-resized; **grow_mask: default 5 px, range 0–100** ("Grows the edges of the mask outward… expanded area will be blurred… Excessive growth may… merge nearby masked regions"). POST /edit/erase (mask-based erase), POST /edit/search-and-replace ("automatically segment the object and replace it with the object requested in the prompt"). All edit endpoints: "Flat rate of 5 credits per successful generation" (≈$0.05) (all three pages fetched).
- **Segmind** — "Base URL: https://api.segmind.com/v1/{model_slug}, Authentication: Bearer token (API key)" (llms.txt). Mask-inpaint models (per-model llms.txt, all fetched): `magic-eraser` — "**LaMa Object Removal**", image+mask ("part of the image to be removed"), ~$0.0027/run avg, $0.0043/GPU-s; `bria-eraser` — image+mask ("White areas are removed and refilled"), `mask_type` manual|automatic, $0.04/gen; `flux-fill-pro` (BFL, prompt+image+mask, ~$0.0625); `sdxl-inpaint` (Stability, prompt+image+mask, ~$0.0037); `bria-erase-foreground` (auto foreground erase, $0.04); `qwen-image-edit-plus-eraser` (Alibaba Qwen-Image-Edit + eraser LoRA, prompt-based, ~$0.073 avg). "Remove Anything" collection = 85 models (fetched /models/all/remove-anything-models).
- **Replicate** — stability-ai/stable-diffusion-inpainting ("Fill in masked parts of images with Stable Diffusion", 21.3 M runs): mask input = "Black and white image… White pixels are inpainted and black pixels are preserved" (page JSON); "costs approximately $0.0035 to run on Replicate… Nvidia A100" (fetched page); REST predictions API documented platform-wide. black-forest-labs/flux-kontext-pro exists (200) for prompt-based edit/remove. NOTE: I could NOT verify a hosted LaMa on Replicate (probed cjwbw/sandrolonz/zylim0702/lucataco/sczhou/konieshadow → all 404) — do not assume it.
- **cutout.pro** — Image Retouch: POST https://www.cutout.pro/api/v1/imageFix, JSON {base64 image, rectangles:[{x,y,width,height}]} — "Remove unwanted area and fill the hole… including… text"; **rectangle input, no pixel mask**; APIKEY header; 1 credit/successful call (prices page). Image Edit: POST /api/v1/image/edit, JSON {prompt, model:"gpt-image-2", imageUrl[…], aspectRatios, resolution} — prompt-edit wrapper (fetched pages).
- **Cloudinary** — delivery-URL effect `e_gen_remove`: natural-language prompt removal, **prompt_text removes all text**; region mode (x,y,w,h rects); multiple=true; remove-shadow; requires Cloudinary upload/delivery pipeline, add-on pricing (fetched /documentation/generative_remove).
- **DeepAI** — "Image Editing API — Edit and transform existing images with text instructions — inpainting, replacements and style changes" (deepai.org/apis, fetched); model page is a prompt playground (1–3 images + prompt); no mask-parameter endpoint found in fetched pages → mask support unverified.
- **Picsart** — API services list (fetched nav): Remove Background, Change Background, Upscale, Ultra Upscale, Ultra Enhance, Effects, Style Transfer, Texture Generator, Image Vectorizer, Video APIs; GenAI: Text2Image, Replace with AI, Copywriter; "AI Hub 100+ models". No mask-based inpainting/object-removal REST found → not-applicable for Zenith cleaning.
- **IOPaint** (Sanster; ex-LamaCleaner) — "free and open-source inpainting & outpainting tool… fully self-hosted" (LaMa/PowerPaint/AnyText) — **local-model-only (forbidden; reference)**. **SickZil-Machine** (szmc-team; manga text-segmentation+inpaint, "Manga/Comics Translation Helper Tool"; dormant 2023) — local-model-only; exists as an ImageTrans plugin.
- Providers encountered but covered by the two other agents: OpenAI (images/edits + Responses `image_generation` tool, gpt-image-2), Gemini/Nano Banana (gemini-3.1-flash-lite-image; nano-banana-2/pro on Segmind), OpenRouter images, Codex/ChatGPT subscription auth, BRIA, Alibaba Qwen-Image-Edit, Black Forest Labs FLUX Fill/Kontext.

## 3 Landscape table + cloud-API verdicts

| Tool/service | Text-removal approach | Inpaint models | Documented cloud API? | License | Verdict |
|---|---|---|---|---|---|
| manga-image-translator | detect→mask refinement→inpaint | AOT, LaMa-large, LaMa-MPE, SD (all local) | Self-host FastAPI only (no mask param); free demo touhou.ai (no SLA) | GPL-3.0 | **local-model-only** (reference) |
| BallonsTranslator | detector mask + per-block inpaint; flat-fill skip | local: AOT/LaMa*/patchmatch/opencv/flux2-klein; **cloud: LLMInpaint** | none for the app; consumes OpenAI/Gemini/OpenRouter/Codex + Starriver | GPL-3.0 | pattern-adopter (local models forbidden) |
| ImageTrans | binarization/PatchMatch/LaMa/Gemini Nano Banana; screentone-preserving | local LaMa + cloud Gemini image model | own local HTTP server only | proprietary ($) | not-applicable (validates cloud-Gemini path) |
| cotrans (VoileLabs) | hosted MIT pipeline | MIT's | was api at cotrans.touhou.ai — dead | GPL-3.0 | not-applicable (defunct) |
| Starriver/Tuanzi cloud | cloud detection+OCR **returns glyph mask** | n/a (no inpaint) | yes (login+POST, in BT source); CN-restricted | commercial (terms unknown) | adoptable for detection/mask (no cleaning) |
| Clipdrop (Jasper) | mask-based cleanup; maskless remove-text | proprietary (LaMa lineage) | **yes**: /cleanup/v1, /remove-text/v1, API key, 1 credit/call | commercial | **adoptable-via-cloud** |
| Stability AI | mask inpaint / erase / prompt SR3 | SD-family (SDXL/SD3.5) | **yes**: /v2beta/stable-image/edit/*, Bearer, 5 credits/gen | commercial | **adoptable-via-cloud** |
| Segmind | mask inpaint + auto erasers | **LaMa (magic-eraser)**, BRIA, FLUX-Fill, SDXL | **yes**: api.segmind.com/v1/{slug}, Bearer, per-run $ | commercial | **adoptable-via-cloud** |
| Replicate | mask inpaint / prompt edit | SD-inpainting ($0.0035), flux-kontext | **yes** (predictions API) | commercial | **adoptable-via-cloud** |
| cutout.pro | rect-based retouch; prompt edit | proprietary; gpt-image-2 wrapper | **yes**: /api/v1/imageFix (rects only), APIKEY | commercial | adoptable (rects, not pixel mask) |
| Cloudinary | prompt/region remove (e_gen_remove) | proprietary | **yes** (delivery URL + add-on) | commercial | adoptable (pipeline overhead) |
| DeepAI | prompt image editing | proprietary | partial (endpoint docs thin; no mask param found) | commercial | needs verification |
| Picsart | bg-removal/upscale/replace-with-AI | proprietary | yes for listed services; no mask-inpaint | commercial | not-applicable for cleaning |
| IOPaint / SickZil-Machine / LaMa / AOT / PyPatchMatch | local erase/inpaint | local | no (local server at most) | OSS | **local-model-only (forbidden)** |

## 4 Mask-derivation practices (with citations)

From manga-image-translator source (fetched):
1. Detector emits raw text mask + text regions; mask refinement `dispatch(method='fit_text')` default (mask_refinement/__init__.py).
2. Connected-component→textline assignment by shapely polygon overlap; fallback = nearest textline gated at distance < 0.5×font_size; CCs with area ≤ 9 px skipped (text_mask_utils.py `complete_mask`).
3. **Adaptive dilation: `dilate_size = max(((text_size + dilation_offset)*0.3)//2*2+1, 3)`** (per textline; ~0.3×glyph size); `mask_dilation_offset` default 30, README recommends 10–30 px; final global dilate with `kernel_size` (default 3) (same file + README "Other Options").
4. DenseCRF (pydensecrf) refinement of each CC against image colors (refine_mask) — tightens mask to actual glyph pixels.
5. Fallbacks: `complete_mask_fill` = plain AABB rect fill; empty mask when no valid CCs (detection miss → no inpaint); `ignore_bubble` contour check drops masks outside bubbles (threshold 1–50).
6. README quality tips: raise `inpainting_size` on high-res to avoid source-text leakage; `kernel_size` trades removal accuracy for larger receptive field.

From BallonsTranslator source (fetched):
7. `filter_mask_by_bboxes`: keep mask only inside text-block rects (rotated polygon fill + 5×5 rect dilation) — suppresses detector false positives (inpaint/base.py).
8. Per-block inpainting: crop each textblock enlarged ×1.7 (`enlarge_window` ratio 1.7) — context margin for inpainting (inpaint/base.py).
9. **Skip-inpaint-when-flat rule**: `extract_ballon_mask` (Canny contours → smallest contour enclosing the text = balloon) + background median/std; if std_max < 7–10 → fill with flat bg color instead of inpainting (textblock_mask.py; inpaint/base.py `check_need_inpaint`) — avoids artifacts on plain bubbles.
10. Merged text blocks: BT merges textlines into blocks and inpaints block-wise; rect tool docs advise drawing the box "稍大于需要抹除的文本块" (slightly larger than the text block) (README master).
11. ysg_ctd detector: YSG boxes + CTD **glyph masks**; "Lines missed by CTD keep their box masks; CTD inference failure falls back to YSG masks" (README_EN.md) — box-mask fallback when glyph masks fail.
12. Cloud-editor mask transport: mask as second PNG image + textual white/black semantics + **client-side re-compositing to enforce the mask**; ≤1280 px request images; rate limiting 5/min (inpaint_llm.py / llm_image.py).
13. Starriver cloud returns a glyph-level base64 mask; BT dilates it by kernel = 1 % of min image dimension (detector_stariver.py `expand_mask`).

From commercial API docs (fetched): Clipdrop cleanup requires strictly binary PNG mask (0/255, 255=remove), same resolution; Stability inpaint accepts white=inpaint mask OR alpha-channel (transparent=inpaint) and offers server-side `grow_mask` (default 5 px, blurred); Replicate SD-inpainting mask: white=inpaint; Segmind bria-eraser: white=removed-and-refilled, `mask_type` manual|automatic; Cloudinary e_gen_remove: no mask — prompt `text` or rect regions.

## 5 Open questions & hypotheses

- FINDING: no manga-specialized cloud *inpainting* API exists today (Starriver = detection/OCR only; cotrans dead; touhou.ai demo undocumented). HYPOTHESIS: Zenith's cleaner must be generic cloud inpaint/edit APIs + strong mask derivation (§4) + manga-aware heuristics (flat-fill skip, screentone-aware binarization reference from ImageTrans).
- HYPOTHESIS: BT's mask-as-second-image + local compositing pattern is the correct integration for LLM image editors (OpenAI/Gemini — other agents verify those endpoints); client-side compositing guarantees mask fidelity even when the model ignores the mask.
- HYPOTHESIS: Segmind `magic-eraser` gives LaMa-quality inpainting as a cloud API (~$0.0027/run) — attractive cost/quality, but untested on manga screentones; needs a live benchmark (this report documents, does not test).
- OPEN: Starriver terms/pricing/SLA and availability outside CN (site unreachable from sandbox); could supply glyph masks via cloud to fix detection misses.
- OPEN: exact DeepAI image-editing REST endpoint/mask support; Picsart "AI Hub" catalog behind login.
- OPEN: whether touhou.ai/imgtrans can be relied on (no auth/SLA; GCP restarts) — assume no.
- RISK: GPL-3.0 on MIT/BT — do NOT copy code into Zenith; reimplement practices only (practices/parameters are facts, code is GPL).

## 6 Verdict

1. **Adoptable-via-cloud (documented mask-based inpainting APIs, usable from a desktop app): Stability `/v2beta/stable-image/edit/inpaint|erase` ($0.05/gen, grow_mask), Segmind `magic-eraser`(LaMa)/`bria-eraser`/`flux-fill-pro`/`sdxl-inpaint`, Replicate `stability-ai/stable-diffusion-inpainting` (~$0.0035), Clipdrop `cleanup/v1` (+ maskless `remove-text/v1`), cutout.pro `imageFix` (rectangles only).** Prompt-based alternatives: Stability search-and-replace, Cloudinary e_gen_remove (`prompt_text`), Flux Kontext, cutout.pro image/edit, Qwen-Image-Edit-Plus-Eraser, Gemini Nano Banana (ImageTrans's choice; OpenAI/Gemini covered by other agents).
2. **Local-model-only (FORBIDDEN in Zenith, reference): LaMa, AOT, LaMa-MPE, LaMa-large, SD-inpainting run locally, PatchMatch, IOPaint, SickZil-Machine, manga-image-translator & BallonsTranslator inpainters, flux2-klein.** GPL-3.0 on the two OSS pipelines → reimplement practices, never code.
3. **Not-applicable: cotrans (dead), touhou.ai demo (no contract), Picsart (no cleaning endpoint found), ImageTrans/BT apps as providers.** Starriver = niche cloud detector/mask source, not a cleaner.
4. For Zenith Stage 5: build mask derivation per §4 (glyph masks + adaptive dilation ≈0.3×font+10–30 px + CC/CRF cleanup + rect-fill fallback + flat-fill skip), then call the cloud inpaint/edit APIs above; enforce masks client-side when using LLM image editors; per-block crops with ~1.7× margin; expect ~$0.003–$0.07 per cleaned region depending on provider.

---

# P05-D03 — KŌMA/Koharu cleaning-relevant audit

**Stage 5 / PHASE 04 · 2026-11-09 · repo `fresh-clone-s5` @ `6fa3652` (branch `stage-5/ai-cleaning-redrawing`, read-only).**
Scope: the CLEANING/REDRAW-relevant surface of KŌMA and Koharu only (masks/selections/manual repair, non-destructive patterns, review/accept workflow). Typesetting surfaces were consumed by Stage 4 and are NOT re-analyzed.

## 1 Mission & method

- Read completely: `docs/research/KOMA_AUDIT.md`, `docs/research/KOHARU_AUDIT.md`, `docs/roadmap/FEATURE_PARITY_MATRIX.md`, `docs/roadmap/FEATURE_ROADMAP.md`, `docs/research/subagent-reports/{A1-repository-research,A4-cloud-ai-api}.md`, `docs/stage-05/requirements-freeze.md` §1 (scope A–G).
- Cross-checked: `docs/research/CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md` §C; Phase-03 audits `docs/stage-05/audit/{existing-cleanup-inventory,current-defects,call-graph,data-flow}.md`.
- Zenith's current UI verified directly at `6fa3652`: full reads of `src/renderer/state/store.ts`, `src/renderer/editor/LayersPanel.tsx`, `src/renderer/editor/PropertiesPanel.tsx`, `src/renderer/app/EditorWorkspace.tsx` + greps over `src/renderer` and `src/main`.
- FINDINGS vs HYPOTHESES separated throughout. No repo files modified; only this report was written.

## 2 Findings (citations inline)

### 2.1 KŌMA — what it offers for masks/selections/manual repair

- **FINDING (negative, audit-corpus-bounded):** the KŌMA audit records **no mask/selection/manual-repair
  canvas tools** — no clone stamp, healing brush, or fill tools appear in `KOMA_AUDIT.md` §2 (lines 18–30)
  nor in A1's UI inventory (Dashboard/Settings/ModelRankings/ScanlationFeed/AIO/auth pages —
  `A1-repository-research.md:19`). KŌMA's repair surface is **pipeline-level, not editor-level**.
- **FINDING:** KŌMA cleaning = local inpainting models `models/inpainting/{lama,aot}` (excluded by
  Zenith's Cloud-Only policy — `KOMA_AUDIT.md:34-36`) **plus a real cloud cleaning service**:
  `packages/mini-backend/services/cloud_cleaning.py` — Gemini image + OpenAI-compatible, tiled ≤1800px
  edge, 1400px segments, 160px overlap, ≤2 concurrent segment calls, 32MB remote cap, retry on
  {429,500,502,503,504} (`A4-cloud-ai-api.md:48`; `KOMA_AUDIT.md:26` rates it "تصميم يُدرس" — a design
  to study for the inpainting phase). AIO stage pipeline: `packages/interface/src/aio-stages/{transport,detectText,merge}.ts`
  (`KOMA_AUDIT.md:22`).
- **FINDING (non-destructive patterns):** KŌMA project = ZIP container (manifest + binary assets,
  `packages/types/src/{workspace-package,workspace}.ts`) — adopted as an *idea* only (`KOMA_AUDIT.md:27`).
  **No central Undo/Redo exists in KŌMA** ("[MISSING] Undo/Redo مركزي" — `KOMA_AUDIT.md:42-43`), i.e.
  KŌMA is a weak non-destructive reference. The audit corpus also records **no review/accept/reject
  gate for automated operations** — the AIO flow (stage-transport → detect → merge) has no documented
  accept step (`KOMA_AUDIT.md:22`; `A1:13-19`); no before/after or candidate-acceptance UI documented.

### 2.2 Koharu — mask/selection/image-edit surface beyond typesetting (verify honestly)

- **FINDING (minimal, as expected):** Koharu's value table (`KOHARU_AUDIT.md:24-35`) contains **zero
  mask-editing/selection/manual-repair rows**. Cleaning-adjacent assets only: (a) `manga_text_mask`
  **local model** (`A4:23`; parity #41 "H: manga_text_mask (❌) → سحابي/هندسي", L2/P11); (b) local
  inpainting stack lama/aot/flux2_klein/rorem_mixed — ALL LOCAL, policy-excluded (`A4:26`); (c)
  `koharu-pipeline` stages detection→OCR→translation→inpainting (`A1:37`); (d) PSD layered writer —
  already consumed at L1/P21 (parity #71, `KOHARU_AUDIT.md:35`).
- **FINDING (non-destructive patterns — the real Koharu contribution):** ECS scene with components
  incl. `RasterLayer` + numbered `Change{from,to}` revisions (`koharu-scene/schema.rs:44-63`,
  `KOHARU_AUDIT.md:28`); immutable content-addressed blobs + two alternating full-state snapshots with
  BLAKE3 (`koharu-storage/format.rs`, `KOHARU_AUDIT.md:29`); in-memory-only undo as the documented
  defect Zenith fixed by persisting history to DB (`KOHARU_AUDIT.md:52-53`).
- **FINDING:** Koharu's editor internals were **enumerated but never read** (`A1:90`): components and
  canvas/editing commands are listed (`A1:37,39`) with no mask/repair detail — "minimal" is verified at
  audit depth only (see H-2).

### 2.3 What Zenith ALREADY adopted vs UN-adopted, per reference (audits + parity matrix)

| Reference | Adopted (cleaning-relevant) | Un-adopted for Stage-5 E/F/G |
|---|---|---|
| KŌMA | Tiled cloud-cleaning **pattern** designated L2/P11–12 (parity #37 "K: cloud_cleaning (سحابي ✓) — نمط payload", #39, #40 "نمط التقطيع"; `FEATURE_ROADMAP.md:48-51` "تقطيع مُبلط على نمط KŌMA"); Retry-After/backoff into Gateway (parity #98; `CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md:71`) | **Nothing exists to adopt** for mask editing (E), manual repair (F), review workflow (G) — KŌMA records no such surfaces (§2.1); tiling/retry themselves remain *design-adopted, not yet implemented* (S5-001: zero real providers, `existing-cleanup-inventory.md:19`) |
| Koharu | Non-destructive originals (parity #99 "جزئي (H blobs) — L1/P14", acceptance "الأصل يبقى سليماً"); revision-based undo → CommandStack + DB history (parity #62/#63; `KOHARU_AUDIT.md:28`); PSD export (parity #71) | Cloud-ported mask **generation** from `manga_text_mask` (parity #41, L2/P11 — not implemented); revision discipline **for masks/candidates specifically** (masks table polygon-only, `schema.sql:95-103`); no manual-repair/review surface exists in the audit corpus to adopt |

- **FINDING (key):** for scope **E/F/G the parity-matrix sources are B (BallonsTranslator), not K/H**:
  #42 Mask Editing, #43 Manual Repair Brush, #54 Masks data model (done, L1/P10), #55/#56/#57 brush/
  lasso/repair-brush, #36/#104 review-before-after — all sourced from B (`FEATURE_PARITY_MATRIX.md:54-57,66-69,104`).
  Zenith's own `maskOps.ts` engine was spec'd from BT (`maskOps.ts:1-5` cites
  `docs/layer-2/research/BT_PERCEPTION_RE.md` جدول 2). **Neither KŌMA nor Koharu is a reference for E/F/G.**

### 2.4 Zenith current UI surface at `6fa3652` — Phase-03 "expected ZERO" **CONFIRMED**

Per-file census (all lines verified by direct read at `6fa3652`):

| File | What exists (lines) | Mask/selection/review UI? |
|---|---|---|
| `store.ts` | `masks: Mask[]` read-only state (:41/:192/:308, set from `pageGet`); actions surface :53–77 (init/tabs/projects/pages/text-layer CRUD/zoom/import/export/undo/redo/edit-session) | **No** mask, selection, or cleanup action; `persistPage` omits masks (:106); mask-stroke undo no-ops — `applyInverse/applyForward` handle only layer/text kinds (:543–588) |
| `LayersPanel.tsx` | Layer list, selection, visibility toggle (:6–27) | **No** |
| `PropertiesPanel.tsx` | Text style/effects/digitPolicy/direction/export/import (:88–376) | **No** |
| `EditorWorkspace.tsx` | Toolbar zoom/fit/find-replace/import/pages/add-text (:124–200); dblclick→add text layer (:210–214); text layers (:225–241); FX preview (:245–254); canvas renders **original image only** (:217–224) | **No** brush, lasso, rect-select, mask, repair, or candidate-review tool |
| `ReviewListPanel.tsx` | job_events warnings + QC-thread summary (:1–31, toggle `EditorWorkspace.tsx:135-137`) | **Not candidate review** — pipeline warnings only |
| `AgentDashboard.tsx` | agent `reviewQueue` display (:97–101; state `store.ts:211`) | **Not visual cleanup review** — agent-state list |

- Grep of `src/renderer` for mask/cleanup/inpaint/candidate/accept/reject: only `store.ts` mask-state hits;
  **no `maskApplyStrokes` caller anywhere in the renderer**. The channel exists end-to-end main-side:
  contract `contracts/ipc.ts:79/:358`, handler `ipc.ts:363-368` (raw unvalidated req — S5-011), preload
  bridge `preload.ts:58`; the **sole caller is the agent** (`zenithAgent.ts:362`). This matches Phase-03
  exactly: "Renderer: zero mask/cleanup/review UI" (`existing-cleanup-inventory.md:20`; S5-006 in
  `current-defects.md:31-32`); the clean layer is invisible in the renderer (`TextLayerEditable.tsx:949-952`).
- Persistence: `masks` table polygon-JSON only — no raster column; **no candidate/accepted-artifact
  table** among the 20 tables (`schema.sql:95-103`; `existing-cleanup-inventory.md:21`); mask raster
  built then discarded (`data-flow.md:51`, S5-005/S5-019); clean PNG auto-accepted and overwritten every
  run (`runtime.ts:469-479` per `current-defects.md:28`). Stage-4 wired the editor family (find-replace →
  `FindReplacePanel.tsx:83/113`; layout → `TextLayerEditable.tsx:310`; effects → `PropertiesPanel.tsx:117`)
  — the **cleaning family remains unwired** (`existing-cleanup-inventory.md:20`).

## 3 Gap list for scope E/F/G

| # | Scope | Gap at `6fa3652` | Reference availability |
|---|---|---|---|
| E1 | Mask editing UI (brush/eraser/lasso/polygon/rect/wand per FR-T5-007) | Zero renderer UI; maskOps has 21 fns with **18 orphaned** incl. `invertMask`, `morphBox`, `maskToPng`, `planInpaintTiles` (`existing-cleanup-inventory.md:15`); channel unwired (`ipc.ts:363`) | **No K/H reference** — BT behavioral spec (parity #42) |
| E2 | Mask persistence/versioning (save/load, raster, feather/expand/shrink) | Polygon-only table (`schema.sql:95-103`); raster discarded (`data-flow.md:51`); `persistPage` omits masks (`store.ts:106`) | H revisions idea — adopted for undo, not yet for masks |
| E3 | Mask/repair undo | Renderer no-op (`store.ts:543-588`); two divergent undo systems; `history:apply` intentional no-op (`ipc.ts:464-470`; S5-009 in `current-defects.md:44`) | K: missing undo (avoid); H: revisions (adapted) |
| F1 | Manual repair tools (repair brush, clone, mask eraser, color sampling, local fill, region restore, patch replacement — zero AI, FR-T5-008/010) | Nothing: no engine applier, no UI; only `analyzeFlatFill`/`planInpaintTiles` orphans (`existing-cleanup-inventory.md:15`) | **No K/H reference** — BT paintmode (parity #43/#55/#57); Plan-B patch/clone in `CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md:38` |
| G1 | Visual review of candidates (side-by-side/overlay/diff/zoom, FR-T5-014) | Clean layer invisible (`TextLayerEditable.tsx:949-952`; canvas original-only `EditorWorkspace.tsx:217-224`); auto-accept by construction (`data-flow.md:48`) | **No K/H reference** — Z-native Candidate model (`requirements-freeze.md` §1) |
| G2 | Accept/reject/retry + restore original region | No candidate/artifact store (`schema.sql`, 20 tables, none candidate — `existing-cleanup-inventory.md:21`); restore-validate only in projectService (`current-defects.md:16`) | H non-destructive blobs (parity #99, partially adopted) |
| G3 | Cloud cleaning adapter sanity feeding review | Mock identity passthrough; zero real providers (S5-001, `existing-cleanup-inventory.md:19`); mask polarity inverted vs OpenAI (contract `maskOps.ts:13` vs encoder `maskOps.ts:295-307`; S5-004 in `current-defects.md:24`) | **KŌMA cloud_cleaning tiling + retry = the one strong K reference** (`KOMA_AUDIT.md:26`, `A4:48`) |

## 4 Recommendations

1. **Treat KŌMA `cloud_cleaning.py` as the L2/P11–12 tiling blueprint** (≤1800px tiles, 160px overlap,
   ≤2 concurrent, 32MB cap, 429/5xx retry) for Zenith's cloud inpainting adapter — `KOMA_AUDIT.md:26`, `A4:48`,
   parity #37/#40, `CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md:35`.
2. **Do NOT search K/H for E/F/G UX patterns — they don't have them.** Design E/F/G from Zenith FRs + BT
   behavioral spec (parity #42/#43/#55-57; `maskOps.ts:1-5`), reusing the stage-4 UI wiring pattern
   (sibling component + local state + guarded `Partial` bridge — `FindReplacePanel.tsx:7`, `ReviewListPanel.tsx:5-9`).
3. **Wire the existing mask channel first, then extend it**: renderer mask editor → `maskApplyStrokes`
   (`ipc.ts:363`, `preload.ts:58`) with input validation (S5-011 width/height unclamped — `current-defects.md:51-52`)
   and CommandStack integration so strokes undo properly (`store.ts:543-588` gap).
4. **Close mask persistence before UI polish**: add raster/version storage via the existing migration
   runner (`database.ts:83-100`, `existing-cleanup-inventory.md:21`) and include masks in `persistPage`
   (`store.ts:106`).
5. **Build G as a Candidate workflow** (statuses per FR-T5-005) with original-vs-candidate overlay/diff/
   zoom; render the clean layer (bbox-NULL invisibility — `TextLayerEditable.tsx:949-952`) and stop the
   auto-accept overwrite (`current-defects.md:28`).
6. **Adopt Koharu-style revision discipline for accepted artifacts** (Change{from,to} + content-addressed
   blobs — `KOHARU_AUDIT.md:28-29`) so "restore original region" (G) and history-never-destroyed (FR-T5-013) hold.
7. **Mask polarity conversion belongs in the provider adapter** (FR-T5-004; S5-004: Zenith alpha=255=repaint
   vs OpenAI alpha=0=edit — `maskOps.ts:13/:295-307`); `maskToPng`/`pngToRgba` orphans are the seam.
8. **Fix undo unification before F lands** (S5-009: consolidate renderer CommandStack + main history via
   a live `history:apply`, currently an intentional no-op at `ipc.ts:464-470`).

## 5 Open questions & hypotheses

- **HYPOTHESES H-1/H-2 (not verified):** KŌMA's `packages/interface` (14MB React src, `A1:15`) and
  Koharu's `packages/koharu/components/editor/*` + canvas/editing commands (`A1:37,39`) may contain
  selection/mask/manual tools not captured by the inventory-depth audits — A1 explicitly did not read
  the Koharu editor internals (`A1:90`); the corpus records none in either.
- **QUESTION Q-1:** does KŌMA `cloud_cleaning.py` accept a mask input or text-prompt-only? A4 catalogued
  payloads "via factory/imports; per-file request bodies not read line-by-line" (`A4:104`) — affects the Stage-5 adapter contract (scope D).
- **QUESTION Q-2:** what output geometry does a cloud port of `manga_text_mask` (parity #41) return —
  polygons or rasters? Determines whether it feeds scope E directly or needs the maskOps raster bridge.
- **QUESTION Q-3:** confirm BT clean-room discipline (GPL) remains documented for Stage-5 implementation phases following BT paintmode behavior (parity #42/#43 "سلوك").

## 6 Verdict

**CONFIRMED, honestly bounded:** KŌMA contributes exactly one strong cleaning-relevant pattern — the
**tiled cloud-cleaning service design** (plus retry/registry patterns) — and *nothing recorded* for
masks/selections/manual repair or review/accept (its central undo is even missing, `KOMA_AUDIT.md:42`).
Koharu contributes the **mask-generation model concept** (cloud-ported, L2/P11) and **non-destructive/
revision/storage patterns** (largely adopted: #62/#63/#71/#99), and *nothing recorded* for interactive
mask editing or manual repair (`A1:90`). For Stage-5 scopes **E/F/G the operative references are
BallonsTranslator (behavioral spec) and Zenith's own frozen FRs**. Zenith's UI at `6fa3652` **confirms
the Phase-03 expectation**: zero renderer mask/selection/cleanup-review surface; the engine/IPC
substrate is rich but orphaned/unwired, and the clean layer is invisible. Wire E→F→G on that substrate;
port KŌMA's tiling design into the cloud adapter.

---

# P05-D04 — OpenAI images/edits 10-axis proof + drift report

**Date:** 2026-11-09 (sandbox UTC 2026-11-08T21:2x) · **Repo (read-only):** `/home/z/my-project/fresh-clone-s5` @ `6fa3652`, branch `stage-5/ai-cleaning-redrawing`.
Zero code modified; this file is the only write.

---

## 1 Method (URLs fetched listed)

### 1.1 Network constraint (FINDING)

Every OpenAI-owned web domain is hard-blocked from this sandbox:

- `platform.openai.com/docs/api-reference/images/create-edit` → HTTP 403, Cloudflare "Sorry, you have been blocked" (curl with browser UA **and** headless Chromium via agent-browser — same hard block, not a solvable challenge).
- Same 403 for: `developers.openai.com/api/docs/guides/image-generation`, `.../api/docs/pricing`, `.../api/docs/guides/rate-limits`, `.../api/docs/guides/error-codes`, `.../api/docs/guides/data-usage-policies`, `openai.com/api/pricing/`, `api.openai.com`, `help.openai.com`, `cookbook.openai.com` (redirects → `developers.openai.com/cookbook` → 403).
- `web.archive.org` → connection timeout; `r.jina.ai` → 401; Bing/DDG → no usable doc snippets; GitHub API → unauthenticated rate-limit.

Per hard policy (2) I did **not** reconstruct page contents from memory. Live verification instead uses OpenAI's official machine artifacts — the **openai-openapi spec** and the **official openai-node / openai-python SDKs (master, refreshed 2026-11-08)** — which are the exact sources the platform API reference is generated from ("File generated from our OpenAPI spec", images.ts:1).

### 1.2 URLs actually FETCHED (all HTTP 200 via curl, 2026-11-08/09)

1. `https://raw.githubusercontent.com/openai/openai-openapi/master/openapi.yaml` — official OpenAPI contract (cited "YAML L####")
2. `https://raw.githubusercontent.com/openai/openai-node/master/src/resources/images.ts` — official TS SDK resource ("NODE L####")
3. `https://raw.githubusercontent.com/openai/openai-node/master/api.md`
4. `https://raw.githubusercontent.com/openai/openai-node/master/package.json` → version **7.53.0**
5. `https://github.com/openai/openai-node/commits.atom` → latest master commit **2026-11-08T16:11:13Z** (freshness proof)
6. `https://raw.githubusercontent.com/openai/openai-python/main/src/openai/resources/images.py` — official Python SDK (cross-check; identical mask wording at L222-225)
7. `https://raw.githubusercontent.com/openai/openai-node/master/src/internal/uploads.ts`
8. `https://raw.githubusercontent.com/openai/openai-node/master/src/client.ts`
9. `https://raw.githubusercontent.com/openai/openai-node/master/src/core/error.ts`
10. `https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json` — **community** pricing catalog, explicitly NON-official (cited "LITELLM")

---

## 2 Frozen spec (in-tree quotes)

- `docs/pre-layer-3/phase-14/PROVIDER_CAPABILITY_MATRIX.md` L2: "Zero real-API tests anywhere (no keys; user rule: no paid tests without consent+budget)".
- Same file, L9 — row 4 of the matrix, verbatim:
  > "| 4 | OpenAI images/edits (primary inpaint) | gpt-image-1 KB | POST /v1/images/edits | Bearer multipart | ❌ | ✅ image+mask | ✅ | ❌ | ❌ | n/a | n/a | ❌ | ❌ | KB tiered | KB ~$0.02–0.19/img | KB OpenAI terms | ❌ | SPEC-READY (P14-01) | SO |"
  → model `gpt-image-1`, endpoint `/v1/images/edits`, auth Bearer multipart, input image+mask, output images; **pricing "KB ~$0.02–0.19/img", limits "KB tiered", privacy "KB OpenAI terms" — all knowledge-based; test status SO (spec-only)**.
- `docs/pre-layer-3/phase-14/CLOUD_PROVIDERS_REPORT.md`:
  - L8: "OpenAI images/edits (SPEC-READY, multipart verified feasible)".
  - L5 (AR): "OpenAI images/edits للـ inpainting (الفجوة الصلبة الوحيدة — multipart مجرّب بنجاح في الـ Sandbox بدون أي dependency جديدة!)" — multipart sandbox-proven, zero new deps.
  - L15, **PL3-159 (MED)**: "maskToPng alpha semantics INVERTED vs OpenAI (alpha=mask-value vs alpha-0=edit) — mask normalization layer required before any inpaint adapter (internal format spec'd: grayscale 255=repaint + per-adapter converters ALPHA0_EDITS/WHITE_EDITS/NONE)".
  - L16, **PL3-160**: "OpenAI deltas (json_schema strict; Node-24 native FormData multipart — sandbox-proven, zero new deps…)".
  - L21: inpaint priority = "OpenAI images/edits first (mask-native multipart, verified endpoint shape, BT inpaint_llm precedent, ~4d)"; prerequisite `InpaintRequest{prompt, maskPng}` + local flat-fill fast path.
- `docs/research/CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md` (Phase 07, 2026-11-01) L35:
  > "OpenAI Images `/images/edits` (gpt-image) | تحرير صورة بقناع | ✅ (عقد جاهز من المرجع B `inpaint_llm.py`) | التقطيع المُبلط ضراري للصفحات الكبيرة (نمط KŌMA cloud_cleaning: ≤1800px بحدود)"
  → tiling ≤1800px deemed mandatory for large manga pages.

**Net:** "SPEC-READY" never verified mask semantics, pricing, limits, or retention against live docs — only endpoint shape + multipart feasibility were sandbox-proven.

---

## 3 Live 10-axis table (citation per cell)

| # | Axis | Live value (FINDINGS) | Citation |
|---|---|---|---|
| 1 | Endpoint / method / fields | `POST https://api.openai.com/v1/images/edits`; `multipart/form-data` **or** `application/json`; fields: `model, prompt, image[]` (≤16 binaries), `mask, markup, background, complexity, frame_count, frame_duration_ms, input_fidelity, n, output_compression, output_format, partial_images, quality, response_format (deprecated), safety_identifier, size, stream, user (deprecated)`. `/images/variations` **RETIRED** (410). | YAML L9494-9580, L51388-51462; NODE L57-93 |
| 2 | Auth | Bearer API key (`securitySchemes.ApiKeyAuth: type http, scheme bearer`); optional `OpenAI-Organization` / `OpenAI-Project` scoping headers; X509 workload-identity option exists in SDK | YAML L124718-124724; client.ts L791-796, L674 |
| 3 | Input formats / limits / mask | image: `png` / `webp` / `jpg`, **<50MB each, up to 16**; prompt ≤**32000** chars; **`mask` still exists and is accepted today**: valid PNG, **<4MB**, same dimensions as `image`, applied to the **first** image; JSON mode accepts mask via URL / data-URL / file_id | YAML L48282-48299, L48305-48312, L51450-51462; NODE L651-662, L721-727 |
| 4 | MASK SEMANTICS | "An additional image whose **fully transparent areas (e.g. where alpha is zero) indicate where `image` should be edited**" — alpha=0 ⇒ edited. Identical wording in the TS and Python SDKs. | YAML L48306-48310; NODE L722-725; PY L222-225 |
| 5 | Output | `b64_json` by default; `response_format` **deprecated — "Unsupported for GPT image models, which always return base64-encoded images"**; sizes `1024x1024 / 1536x1024 / 1024x1536 / auto` **+ arbitrary `WIDTHxHEIGHT`** (both dims ÷16, aspect 1:3–3:1, >2560×1440 experimental, max 3840×2160); quality `low/medium/high` (+`xhigh`/`max` on the 2.5 family), default `auto`; `n` 1–10; `output_format` png (default) / jpeg / webp / gif (svg in the response enum); **streaming edits** (`partial_images` 0–3) — NEW | NODE L136-152, L770-781, L793-806, L744; YAML L48408-48430, L48441-48452 |
| 6 | Error taxonomy | 400 invalid image request (params/input); **403 "project does not have access to the requested model"**; **410 retired DALL-E endpoint**; 429 `rate_limit_error` / `slow_down` + `Retry-After`; 500 "image could not be generated or processed"; 503 `server_is_overloaded` + `Retry-After`. Official error-code enum incl. `invalid_image, invalid_image_format, image_too_large, image_too_small, image_parse_error, image_content_policy_violation, image_file_too_large, unsupported_image_media_type, empty_image_file, failed_to_download_image, image_file_not_found`; SDK error classes 400/401/403/404/409/422/429/5xx | YAML L9551-9579, L124666-124717, L118920-118941, L73420-73441; error.ts L70-100 |
| 7 | Pricing | Official pricing page **UNREACHABLE** (403). Community catalog: gpt-image-2 / -2.5 / -2.6 family = **$8/1M input image-tokens + $30/1M output image-tokens**; gpt-image-1.5 $8/$32; gpt-image-1-mini $2.5/$8; dead gpt-image-1 was $10/$40 with per-image table (1024²: $0.011 low / $0.042 med / $0.167 high; 1536²: $0.016 / $0.063 / $0.25). Responses return `usage.input_tokens_details.image_tokens` + `output_tokens` ⇒ exact post-hoc billing is possible | LITELLM (fetched); usage shape NODE L213-250, YAML L5477-5608 |
| 8 | Rate limits | Official tier table **UNREACHABLE** → values unknown. Contract facts only: 429 + `Retry-After` header (integer, min 1s), `slow_down` code; SDK retries 429/5xx honoring Retry-After | YAML L124666-124691 |
| 9 | Retention / training | Official terms/policies page **UNREACHABLE** → **UNCERTAIN**. Related verified fact: requests carry `safety_identifier` "used for safety monitoring and abuse detection" (replaces deprecated `user`) | NODE L783-791; YAML L51461+ |
| 10 | Windows / Electron | Pure HTTPS multipart on the **platform/global `FormData` / `Blob` / `File`** (undici) — the SDK probes the fetch implementation's global-FormData support and ships **no native deps**; Zenith's existing adapter already uses global `fetch` inside Electron-main (openaiCompat.ts:36). Confirms PL3-160's sandbox result | uploads.ts L295-300, L353-367; repo openaiCompat.ts:30-46 |

**Model landscape (critical FINDING — NODE L451-473 / YAML L48354-48377):**

- `gpt-image-1` — **"GPT Image 1 was shut down on October 23, 2026. Use gpt-image-2.5-sunburst or gpt-image-2.5-flare instead."**
- `dall-e-2`, `dall-e-3` — "retired on May 12, 2026".
- Current edit-capable models: `gpt-image-1-mini` (still alive, input-fidelity `low` only), `gpt-image-1.5` (+`2025-12-16`), `gpt-image-2` (+`2026-04-21`), `gpt-image-2.5-sunburst` / `-flare` (+`2026-09-08` snapshots), `gpt-image-2.6-sunburst` / `-flare`, `chatgpt-image-latest`.
- Documented default for JSON-body edits = **`gpt-image-2.5-sunburst`** (YAML L51431).

---

## 4 Drift report (BREAKING / NON-BREAKING / UNCERTAIN)

| Axis | Frozen (phase-14, ~Oct 2026) | Live (2026-11-08 artifacts) | Class |
|---|---|---|---|
| Model | `gpt-image-1` (KB) | gpt-image-1 **shut down 2026-10-23** — 17 days after the spec froze on it | **BREAKING** — re-base adapter onto `gpt-image-2.5-sunburst` (default) or `gpt-image-1.5` |
| dall-e-2 / dall-e-3 | never spec'd | retired 2026-05-12; `/images/variations` answers 410 | NON-BREAKING (never relied on) |
| Endpoint | POST /v1/images/edits, multipart | path/method unchanged; **+ JSON body mode** (images by URL/data-URL/file_id, mask too) | NON-BREAKING (additive) |
| Input limits | unspecified | png/webp/jpg <50MB ×16; prompt 32k; **mask PNG <4MB, same dims** | NON-BREAKING (fills hole; mask-4MB ⇒ KŌMA tiling ≤~1800px still required — Phase-07 finding stands) |
| Mask semantics | "INVERTED vs OpenAI" (PL3-159) | unchanged: alpha=0 = edited | NO DRIFT — **S5-004 confirmed still live** (§5) |
| Mask scope / markup | mask on the image | mask applies to **first** image only; NEW `markup` overlay (GPT Image 2.5 only; **mutually exclusive with mask**) | NON-BREAKING (+ capability; adapter must send exactly one of mask/markup) |
| Output format | unspecified (b64/url era implied) | **b64_json only** for GPT image models; `response_format` deprecated/unsupported; output_format png/jpeg/webp/gif | **BREAKING if adapter sends `response_format`**; else NON-BREAKING — parse `data[0].b64_json` only |
| Sizes | unspecified | 3 standards + `auto` retained; **arbitrary WIDTHxHEIGHT** (÷16, 1:3–3:1, ≤3840×2160) | NON-BREAKING (extension; closer-to-native page ratios possible) |
| Quality | unspecified | low/medium/high + **xhigh / max** (2.5+); default `auto` | NON-BREAKING (new knobs) |
| n / streaming | unspecified | n 1–10; **streaming edits with partial images (0–3) — NEW** | NON-BREAKING (optional UX win) |
| Error set | none documented | 400/403/410/429(+Retry-After)/500/503 + rich image error-code enum | NON-BREAKING (fills hole; maps 1:1 onto Zenith's 12-code AI_* taxonomy) |
| Pricing | "KB ~$0.02–0.19/img" | official page unreachable; community: $8/1M in + $30/1M out image-tokens (2.x family ≈ 25–75% cheaper per equivalent image vs dead gpt-image-1's $10/$40) | **UNCERTAIN** — live-key probe; frozen range stale for the new family |
| Rate limits | "KB tiered" | tier values unreachable | **UNCERTAIN** — live-key probe (Phase 09/10) |
| Retention / training | "KB OpenAI terms" | terms page unreachable | **UNCERTAIN** — live-key probe; Zenith privacy copy must stay honest until then |
| Windows / FormData | sandbox-proven native FormData | confirmed: global FormData/Blob, zero native deps | NO DRIFT (axis 10 VERIFIED) |

---

## 5 Mask-semantics detail for S5-004

- **OpenAI live wording (verbatim):** "An additional image whose fully transparent areas (e.g. where alpha is zero) indicate where `image` should be edited. If there are multiple images provided, the mask will be applied on the first image. Must be a valid PNG file, less than 4MB, and have the same dimensions as `image`." (YAML L48306-48310; identical NODE L722-725, PY L222-225.)
- **Zenith today (`src/main/services/editor/maskOps.ts:295-307`):** `maskToPng` writes `rgba[i*4+3] = m.data[i]` with RGB=255 — i.e. **alpha=255 inside the mask = repaint area; alpha=0 outside** (`MaskBuffer` contract, maskOps.ts:13: "0 = خارج القناع، 255 = داخل").
- **Consequence:** fed to OpenAI untranslated, every request inpaints the **complement** of each bubble — the mask covers the art while the dirty hole is preserved. This is a silent quality catastrophe, not an HTTP error, so it would pass a naive "200 OK" smoke test.
- **Confirmed fix (already planned in-tree — PL3-159; `docs/stage-05/requirements-freeze.md:49`; `docs/stage-05/audit/current-defects.md:24`):** polarity conversion is the Adapter's job — Zenith internal grayscale (255=repaint) → OpenAI mask requires **alpha inversion** (`alpha = 255 - value`; the `ALPHA0_EDITS` converter). Newly proven constraints to add to the adapter spec: mask **PNG <4MB**, dimensions **equal to the first image** (post-orientation), mask binds to the first image only, and `markup` must never accompany `mask`.

---

## 6 Open questions (HYPOTHESES — need live-key probe in Phase 09/10)

1. Exact HTTP status/code for `model=gpt-image-1` today (400? 404? deprecation message?) — the spec defines no code for shut-down models.
2. Do `gpt-image-2.6-sunburst/-flare` share the 50MB/16-image input contract? They are in the model **enum** (YAML L48366-48367) but absent from the `image` param's model list (L48287-48299) — doc lag or genuinely different constraints?
3. Official per-image token table (output tokens per size/quality) for the 2.5/2.6 family — needed for pre-call cost estimates; until verified, bill from response `usage` (verified present in the schema).
4. Is a deprecated `response_format` on a GPT image model ignored or rejected with 400? (SDK types it deprecated; docs say "unsupported".)
5. Rate-limit tiers per org/project for images endpoints; current data-retention / abuse-monitoring window wording (all pages blocked from this sandbox).
6. Functional (non-doc) question: real inpaint quality of 2.5-sunburst vs 2.5-flare on manga screentone and bubble interiors.

---

## 7 Verdict

**OpenAI images/edits remains the right first inpainting provider — but the frozen phase-14 "SPEC-READY" tag is now PARTIALLY STALE.**

- **Proven today (7/10 axes, official artifacts):** endpoint+fields, auth, input+mask formats/limits, mask semantics, output contract, error taxonomy, Windows/Electron compatibility.
- **Unprovable from this sandbox (3/10 axes):** pricing, rate limits, retention — every official OpenAI web page is Cloudflare-blocked here; only a community pricing catalog was fetchable. Per hard policy (1) these axes are **UNCERTAIN, NOT "available"**, until the Phase 09/10 live-key probe.
- **Single BREAKING drift:** the model axis — `gpt-image-1` was **shut down 2026-10-23**, seventeen days after the frozen spec froze on it. Zenith's adapter spec must re-base onto `gpt-image-2.5-sunburst` (documented default) / `gpt-image-1.5`, drop `response_format`, and parse `data[0].b64_json` only.
- **Mask semantics did NOT drift:** alpha-zero-edits is still the rule ⇒ Zenith risk **S5-004 / PL3-159 stands exactly as filed** — the polarity-inverting converter (`ALPHA0_EDITS`) is mandatory before any live call.

**Next actions for Phase 09/10:** (a) update FR-T5-004 provider spec to the 2.5 family + JSON-or-multipart contract; (b) implement the alpha-inversion converter + mask-4MB/first-image assertions in the adapter; (c) live probe: one $-capped call to measure error codes for dead-model requests, `response_format` behavior, 2.6 input contract, usage-token math, and rate-limit headers; (d) re-fetch the official pricing/rate-limit/retention pages from an unblocked network before publishing any Zenith cost or privacy claims.

---

# P05-D05 — Non-OpenAI cloud provider landscape

Date: 2026-11-09 · Scope: mask-based inpainting providers (image + mask in → repaired image out) for Zenith FR-T5-004.
Repo read-only; no code changes. All claims below verified by direct fetch (curl) of the cited official page.

## 1 Method (URLs fetched listed)

- Stability AI: https://docs.stability.ai/llms.txt, /api-reference/edit/inpaint.md, /api-reference/edit/erase.md, /api-reference/index.md, /pricing.md, /faq.md
- Replicate: model pages https://replicate.com/allenhooo/lama, /twn39/lama, /stability-ai/stable-diffusion-inpainting, /lucataco/sdxl-inpainting, /black-forest-labs/flux-fill-dev; docs https://replicate.com/docs/reference/http.md, /docs/get-started/nodejs.md, /docs/topics/predictions.md (+ /rate-limits.md, /data-retention.md, /input-files.md), /docs/topics/billing.md, /docs/reference/error-codes.md, https://replicate.com/pricing
- fal.ai: https://fal.ai/models/fal-ai/lama (+ /api, /llms.txt), https://fal.ai/models/fal-ai/flux-pro/v1/fill/api, /llms.txt of flux-pro/v1/fill and flux-lora-fill, https://fal.ai/llms.txt, https://fal.ai/pricing.md, https://fal.ai/docs/documentation/setting-up/authentication.md, .../model-apis/faq.md, .../model-apis/pricing.md
- Google: https://ai.google.dev/gemini-api/docs/image-generation, https://ai.google.dev/gemini-api/docs/models
- Azure: https://learn.microsoft.com/en-us/azure/ai-services/openai/how-to/dall-e, .../openai/reference, .../openai/concepts/models, https://azure.microsoft.com/en-us/pricing/details/cognitive-services/openai-service/
- Commercial: https://clipdrop.co/apis/docs/cleanup, https://clipdrop.co/apis/pricing, https://cleanup.pictures/developer, https://www.cutout.pro/api-document/image-retouch, .../prices, .../error-code, https://www.remove.bg/api, https://deepai.org/apis, https://deepai.org/machine-learning-model/image-editor, https://picsart.io/api (+ /developers, sitemap)

## 2 Provider-by-provider 10-axis proofs

### (a) Stability AI — AVAILABLE (documented mask-based inpainting)
1. **Endpoint**: `POST https://api.stability.ai/v2beta/stable-image/edit/inpaint`; siblings: `/edit/erase` (mask-based object removal), `/edit/outpaint`, `/edit/search-and-replace` (prompt-segmented, maskless). No SDXL-inpaint or SD3.x-inpaint REST endpoint exists in the current surface.
2. **Auth**: `Authorization: Bearer <key>`; keys at platform.stability.ai/dashboard/api-keys; 401 on missing/invalid (api-reference/index.md).
3. **Input formats + MASK semantics**: multipart/form-data; required `image` + `prompt`; optional `mask` (binary file), `negative_prompt`, `seed`, `output_format`, `style_preset`, `grow_mask` (0–100, default 5). Mask = B/W image, "completely black = no inpainting strength, completely white = maximum strength"; auto-resized if size differs; alpha-channel alternative (transparent = inpaint, mask takes precedence) (edit/inpaint.md).
4. **Dims + output**: output always 4 megapixels; `output_format` png/jpeg/webp (default png); `Accept: image/*` (raw bytes) or `application/json` (base64 + seed/finish_reason).
5. **Errors**: 400/401/402/403/413/422/429/500, JSON `{id, name, errors[]}`; `finish-reason: CONTENT_FILTERED` blurs output.
6. **Pricing**: Inpaint 5 credits / successful generation, Erase 5, Outpaint 4, Search&Replace 5; 1 credit = $0.01 → **$0.05 per inpaint call**; failed generations not charged (pricing.md).
7. **Rate limits**: 150 requests / 10 s; over-limit → 429 + 60 s block (api-reference/index.md, faq.md).
8. **Retention**: async results stored 24 h (inpaint is synchronous, N/A); privacy governed by ToS/AUP/Privacy links in faq.md — no explicit "we never train on your images" statement found on fetched pages → axis partially UNCERTAIN.
9. **Windows-from-Node**: official Node sample uses `fs.createReadStream("./mask.png")` + plain multipart HTTPS (edit/inpaint.md) — no OS-specific caveats documented; works on Windows.

### (b) Replicate — AVAILABLE (five documented mask models + platform)
1. **Endpoints**: `POST https://api.replicate.com/v1/predictions` (version) or `POST https://api.replicate.com/v1/models/{owner}/{name}/predictions`; `Prefer: wait` for sync (docs/reference/http.md). Models (all fetched): `allenhooo/lama`, `twn39/lama`, `stability-ai/stable-diffusion-inpainting`, `lucataco/sdxl-inpainting`, `black-forest-labs/flux-fill-dev`. `zhiqw2002/lama` = 404 (stale slug). No official `stability-ai/sdxl-inpainting` (404); community `lucataco/sdxl-inpainting` exists.
2. **Auth**: `Authorization: Bearer r8_...`; tokens at replicate.com/account/api-tokens (docs/reference/http.md).
3. **Input formats + MASK semantics**: JSON `{"input": {...}}`; images as URL, local file (SDK uploads), or base64 data URI (input-files.md). Documented masks: flux-fill-dev — "black-and-white image … Black areas preserved, white areas inpainted"; stable-diffusion-inpainting — "White pixels are inpainted and black pixels are preserved"; lucataco/sdxl-inpainting — mask "same size as the input image"; LaMa — `image` + `mask` (URI) both documented in page schema.
4. **Dims + output**: flux-fill-dev: image scaled to multiple of 32, max 1440×1440; `output_format` webp/jpg/png (default webp), `output_quality` 0–100; steps 1–50 (default 28); SD-inpainting: width/height enum 64–1024. Output = file URI(s) in prediction object (predict_time, status lifecycle).
5. **Errors**: HTTP 429 JSON `{"detail":"Request was throttled..."}`; prediction-level `E####` codes (E1000 unknown, E1001 OOM, E9243 invalid input, E9825 upload failure…) in error-codes.md.
6. **Pricing**: per-second by hardware, model-page stated: flux-fill-dev **$0.001525/s**; allenhooo/lama ≈ **$0.00022/run** (4545 runs/$1); stability-ai/stable-diffusion-inpainting ≈ $0.0035/run; lucataco/sdxl-inpainting ≈ $0.031/run; twn39/lama ≈ $0.044/run. Prepaid credit or monthly arrears (billing.md).
7. **Rate limits**: 600 predictions/min, 3000 req/min other endpoints; stronger limits near $0 balance (rate-limits.md).
8. **Retention**: API prediction inputs/outputs/output files/logs auto-removed **after 1 hour**; web-UI predictions kept indefinitely; manual delete available (data-retention.md).
9. **Windows-from-Node**: official Node.js guide (docs/get-started/nodejs.md): Node ≥ 16, `npm install replicate`, local-file inputs — pure JS HTTP client, no OS caveats documented.
10. **License note**: flux-fill-dev page links `licenses/LICENSE-FLUX1-dev` (FLUX.1 dev non-commercial license) — commercial use needs a BFL license.

### (c) fal.ai — AVAILABLE (documented mask endpoints)
1. **Endpoints**: `https://fal.run/fal-ai/lama` (sync) / `https://queue.fal.run/<endpoint-id>` (queue) — fal-ai/llms.txt; `fal-ai/flux-pro/v1/fill`, `fal-ai/flux-lora-fill` (FLUX.1 [dev] Fill + LoRA), `fal-ai/flux-pro/v1/fill-finetuned`. Standalone `fal-ai/flux/dev/fill` → **404** (not offered today).
2. **Auth**: `FAL_KEY` env; `Authorization: Key $FAL_KEY` header; keys with presets/scopes at fal.ai/dashboard/keys (authentication.md); docs show PowerShell `$env:FAL_KEY`.
3. **Input formats + MASK semantics**: lama: `image_url` + `mask_image_url` (both required, URL strings; upload via fal CDN); flux-pro/v1/fill: `prompt`, `image_url`, `mask_url` (required; "Needs to match the dimensions of the input image"), `num_images` 1–4, `output_format` jpeg/png, `safety_tolerance` 1–6, `seed`, `sync_mode` (returns data URI). **Mask polarity (white vs black) NOT documented** on these pages → axis partially UNCERTAIN.
4. **Dims + output**: output objects `{url, content_type, width, height}`; lama example 1024×1024 PNG; dims must match image/mask.
5. **Errors**: HTTP 500+ never charged; 422 client errors may be charged if GPU time spent; `content_policy_violation` = non-retryable 422 (faq.md).
6. **Pricing**: flux-pro/v1/fill **$0.05 per megapixel**; flux-lora-fill $0.035/MP; lama "$0 per compute seconds" (documented in its llms.txt); prepaid credits; queue time free (pricing.md, model llms.txt).
7. **Rate limits**: concurrency model — new accounts 2 concurrent requests, auto-raise to 40 with credit purchases; excess queued (faq.md).
8. **Retention**: generated files on fal CDN ≥ 7 days default; `X-Fal-Object-Lifecycle-Preference` header to control; download for long-term (faq.md, media-expiration doc referenced).
9. **Windows-from-Node**: `npm install @fal-ai/client`, `fal.subscribe()`; PowerShell env-var sample in docs — Windows-friendly, no caveats documented.

### (d) Google Gemini image models — NOT AVAILABLE for mask-based inpainting
Fetched ai.google.dev/gemini-api/docs/image-generation: input items are `{"type":"text"}` and `{"type":"image"}` only — **no mask parameter exists**. The page's only "mask" mentions are the section "2. Inpainting (Semantic masking)": "Conversationally define a 'mask' to edit a specific part of an image" — i.e., natural-language region description, not a mask image input. Models listed (docs/models): gemini-2.5-flash-image (Nano Banana), gemini-3-pro-image, gemini-3.1-flash-image, gemini-3.1-flash-lite-image; `response_format` controls aspect_ratio/image_size (1K/2K/4K); token-based billing (incl. thinking tokens). **Verdict: whole-image / conversational editing is a different capability — does NOT satisfy FR-T5-004.**

### (e) Azure OpenAI images API — AVAILABLE (OpenAI surface + alpha-mask documented)
1. **Endpoint**: `POST https://{resource}.openai.azure.com/openai/deployments/{deployment-id}/images/edits?api-version=2025-04-01` (GPT-image series); GA reference also documents `/images/generations?api-version=2024-10-21` (DALL-E).
2. **Auth**: `Api-Key` header (data-plane key) or Microsoft Entra ID (reference.md).
3. **Input formats + MASK semantics**: multipart; `image` (up to 16 files, each <50 MB PNG/JPG) + optional `mask`: "uses the same type as the main image input … defines the area … using fully transparent pixels (alpha of zero) … must be a PNG file and have the same dimensions as the input image" (how-to/dall-e) — i.e., RGBA mask, transparent = edit area (same semantics as OpenAI platform).
4. **Dims + output**: 1024×1024 / 1024×1536 / 1536×1024; newer models: arbitrary resolutions, edges multiple of 16 px, long edge ≤ 3840; n=1–10; `output_format`, `background: transparent`, `output_compression`, streaming partial images; `input_fidelity` (not on gpt-image-1-mini).
5. **Errors**: standard HTTP; detailed code list not extracted from fetched pages → partially UNCERTAIN.
6. **Pricing (Azure terms)**: GPT-Image series priced **per token** (Input Text / Cached / Input Image / Output Text / Output Image) with Global, Regional, Data-Zone deployment types and 50% Batch discount (azure pricing page fetched) — but exact $ values are JS-rendered placeholders ("$-") → **price values UNCERTAIN**, structure documented.
7. **Rate limits**: per-deployment quota tiers (concepts/models mentions limited access/quotas); not extracted → UNCERTAIN.
8. **Retention**: Azure AI services content-filtering/abuse-monitoring defaults — not verified on fetched pages → UNCERTAIN.
9. **Windows-from-Node**: plain HTTPS multipart + `Api-Key`; Python/PowerShell samples on how-to page; no OS caveats.

### (f) Commercial photo-edit APIs
- **Clipdrop Cleanup API (cleanup.pictures' API, by Jasper)** — AVAILABLE as mask API: `POST https://clipdrop-api.co/cleanup/v1`, multipart `image_file` (JPG/PNG ≤16 MP, ≤30 MB) + `mask_file` (PNG, same resolution, pure B/W: 0 = keep, 255 = clean up) + `mode` fast|quality; output = PNG same dims; `x-remaining-credits`/`x-credits-consumed` headers; auth `x-api-key` (request via contact@clipdrop.co); 1 call = 1 credit, 100 free dev credits; 60 req/min default; JSON errors `{"error": ...}`; curl/JS/Python/Swift/Kotlin samples. Caveats: "Clipdrop is part of Jasper now" banner; per-credit $ price client-rendered (clipdrop.co/apis/pricing shell) → price value UNCERTAIN.
- **cutout.pro Image Retouch** — PARTIAL / NOT a mask API: `POST https://www.cutout.pro/api/v1/imageFix`, JSON `{base64, rectangles[{x,y,width,height}]}`, `APIKEY` header; **rectangles only, no free-form mask input** → fails MASK axis of FR-T5-004; 1 credit/successful call; error codes 0/1001/1002(>15 MB)/4001/4002/5002/5003; credit→$ not documented on fetched page.
- **Picsart** — UNREACHABLE: picsart.io/api and /developers return bot-protection (202 sgcaptcha / 520); sitemap shows only remove-background / ultra-upscale API marketing pages, no inpainting API page → all axes UNCERTAIN; no evidence of a mask-inpainting API on the public surface.
- **deepai** — NOT AVAILABLE: /apis catalog lists background-remover, colorizer, image-editor, text2img, torch-srgan; no inpainting API; "mask" strings on image-editor page are CSS/app-UI only. Failing axes: endpoint + mask input.
- **remove.bg** — NOT inpainting (background removal only): `POST https://api.remove.bg/v1.0.0/removebg`, 1 credit/image (50 MP tier); the "white = foreground" text on the page describes the OUTPUT alpha.png in ZIP, not an input mask. **Warning: page announces "Starting December 1, 2026, background removal moves to Leonardo.Ai (part of Canva)"** — deprecation/migration in 3 weeks.

## 3 Landscape verdict table

| Provider | Mask input? | 10-axis docs | Price transparency | Verdict |
|---|---|---|---|---|
| Stability AI | B/W mask + grow_mask, alpha alt | complete | $0.05/call flat, public | REAL candidate |
| Replicate (flux-fill-dev, LaMa, sdxl-inpainting) | mask param documented per model | complete | per-second, per-model public | REAL candidate |
| fal.ai (flux-pro/v1/fill, lama, flux-lora-fill) | mask URL documented (polarity unstated) | complete except mask polarity | $/MP and $/s public | REAL candidate |
| Google Gemini image | NO mask param (semantic-masking prompt) | complete | token-based | NOT AVAILABLE (FR-T5-004) |
| Azure OpenAI images/edits | RGBA alpha-zero mask documented | pricing values opaque | per-token, JS-rendered | REAL candidate (Azure-friction) |
| Clipdrop Cleanup | B/W 0/255 mask documented | complete | credit model, $ hidden | REAL candidate (maintenance risk) |
| cutout.pro Retouch | rectangles only | complete | 1 credit/call | NOT for FR-T5-004 (no mask) |
| Picsart | unverifiable (bot-wall) | unreachable | unreachable | UNCERTAIN |
| deepai | none in catalog | n/a | n/a | NOT AVAILABLE |
| remove.bg | n/a (segmentation only) | complete | credit model | Not-inpainting (by design) |

## 4 Ranked candidates for FR-T5-004

1. **Stability AI edit/inpaint + edit/erase** — best documentation×price clarity; explicit B/W mask semantics with `grow_mask` for seam control; prompt-guided (fits "redraw" half of FR-T5-004, riskier for pure line-art preservation).
2. **Replicate (composite)** — `allenhooo/lama` (~$0.00022/run) is the best mask-inpaint fit for manga dust/defect removal (non-generative, line-art preserving); `black-forest-labs/flux-fill-dev` for generative redraw (non-commercial license caveat); `lucataco/sdxl-inpainting` as SDXL alternative; 1-hour data removal is privacy-friendly.
3. **fal.ai** — `fal-ai/lama` (documented $0/compute-second) + `flux-pro/v1/fill` ($0.05/MP, commercial-friendly pro model); loses points for undocumented mask polarity.
4. **Azure OpenAI images/edits** — documented alpha-mask; regional/gateway + deployment friction and opaque per-token prices rank it lower.
5. **Clipdrop Cleanup** — clean true-mask API and deterministic removal (good for dust), but Jasper migration banner + hidden credit price = maintenance/price risk.

## 5 Open questions & hypotheses

- FINDING: FLUX.1 Fill [dev] standalone is absent from fal.ai (`fal-ai/flux/dev/fill` 404) but present on Replicate; fal offers `flux-lora-fill` ($0.035/MP) and `flux-pro/v1/fill` instead. HYPOTHESIS: fal retired the dev-fill endpoint when Flux 2/3 editing launched — verify via fal changelog before integration.
- HYPOTHESIS: fal's LaMa "$0 per compute seconds" is effectively free-tier pricing for a CPU-class model; verify with a live call + balance check before relying on it.
- UNCERTAIN: fal mask polarity (white vs black inpaint) — needs an empirical probe or a support question; Replicate/Stability/Clipdrop/Azure all document polarity explicitly.
- UNCERTAIN: Azure GPT-Image per-token $ values (JS-rendered); Replicate cold-boot latency for LaMa on shared hardware (billing.md mentions cold boots); Stability data-retention/training policy wording.
- HYPOTHESIS: Gemini semantic-masking could still serve FR-T5-004's "redrawing" sub-task via multi-image composite prompting, but it cannot accept a pixel mask, so it stays out of the mask-inpainting shortlist.
- WATCH: remove.bg → Leonardo.Ai migration on 2026-12-01 signals consolidation in photo-API space; Clipdrop/Jasper relationship may similarly shift endpoint ownership.

## 6 Verdict

Real, documented mask-based inpainting providers for Zenith FR-T5-004 today: **Stability AI, Replicate, fal.ai, Azure OpenAI (images/edits), Clipdrop Cleanup** — with Replicate offering the widest model choice (LaMa for line-art-safe cleanup + FLUX Fill for redrawing) and Stability AI the cleanest single-endpoint contract at a flat $0.05/call. Gemini (no mask param), cutout.pro (rectangles only), deepai (no such API) and remove.bg (not inpainting) are honestly excluded; Picsart is unverifiable from this environment. Recommended engineering order: Replicate LaMa + FLUX Fill behind a provider abstraction, with Stability inpaint/erase as the documented fallback and fal.ai as price-competitive third path.

---

# P05-D06 — Mask polarity contract across providers

Repo read at `stage-5/ai-cleaning-redrawing` @ `6fa3652` (read-only; nothing modified). All live-doc claims below were fetched 2026-11-09 via HTTP (curl, browser UA; no WebFetch tool exists in this sandbox); quotes are verbatim from the fetched bytes cached in /tmp.

## 1 Method (URLs fetched listed)
- **OpenAI (machine artifacts per policy — OpenAI web domains are Cloudflare-blocked):**
  - `https://raw.githubusercontent.com/openai/openai-openapi/master/openapi.yaml` (4,331,436 B; `CreateImageEditRequest.mask` block, spec line ~48306)
  - `https://raw.githubusercontent.com/openai/openai-node/master/src/resources/images.ts` (`mask?: Uploadable` doc comment)
- **Stability AI:**
  - `https://docs.stability.ai/api-reference/edit/inpaint` (server-rendered RSC payload contains the field schema: `mask`, `grow_mask`)
  - `https://docs.stability.ai/api-reference/edit/erase` (same, plus image validation rules)
  - Note: `platform.stability.ai/docs/api-reference` is a redirect shell → docs.stability.ai; `/openapi.json` returns the SPA shell, so the endpoint pages are the fetchable source of truth.
- **Replicate (model pages; each embeds per-version OpenAPI input schemas + `latest_version` id):**
  - `https://replicate.com/allenhooo/lama` · `https://replicate.com/twn39/lama` · `https://replicate.com/lucataco/sdxl-inpainting` · `https://replicate.com/stability-ai/stable-diffusion-inpainting` · `https://replicate.com/black-forest-labs/flux-fill-dev`
- **fal.ai (API schema pages):**
  - `https://fal.ai/models/fal-ai/lama/api` · `https://fal.ai/models/fal-ai/flux-pro/v1/fill/api` · `https://fal.ai/models/fal-ai/flux-lora-fill/api`
- **Azure:** `https://learn.microsoft.com/en-us/azure/ai-services/openai/how-to/dall-e` ("Mask" section); also `https://learn.microsoft.com/en-us/azure/ai-services/openai/reference` (image+audio REST ref — contains **no** mask parameter at all).
- **Reference conventions (community, clearly labeled):**
  - `https://raw.githubusercontent.com/wiki/AUTOMATIC1111/stable-diffusion-webui/Features.md`
  - `https://raw.githubusercontent.com/advimman/lama/main/saicinpainting/training/data/masks.py`
  - `https://huggingface.co/docs/diffusers/en/using-diffusers/inpaint`
- **UNREACHABLE:** all Clipdrop doc candidates (`clipdrop-api.co/docs/cleanup`, `/docs`, `/`, `/apis/cleanup/v1`, `www.` variant, …) → 404 `{"error":"Unknown url"}` → that axis is UNCERTAIN, not guessed.

## 2 Zenith's current convention (in-tree quotes)
- `MaskBuffer` comment: `0 = خارج القناع، 255 = داخل — قناة واحدة` (`src/main/services/editor/maskOps.ts:13`) — **255 = inside mask = area to repaint**; all stamps write strictly binary 0/255 (`maskOps.ts:38,68,85,112,145`).
- `maskToPng` (`maskOps.ts:295-307`): RGBA buffer with RGB=255,255,255 (`:300-302`) and `rgba[i*4+3] = m.data[i]!` (`:303`) → **PNG = white-opaque inside the repaint area, fully transparent outside** ("alpha=255 ⟺ repaint", dual-encoded luminance+alpha).
- `InpaintRequest` (`src/shared/contracts/ai.ts:103-107`): `{ image: ImageRef; maskPolygon: number[][]; crop?: BBox }` — **confirmed: no `prompt`, no `maskPng`**.
- Tiling/budget: `planInpaintTiles` maxSide 1800 / overlap 160 (`maskOps.ts:390-417`); `DEFAULT_INPAINT_BUDGET` perPageUsd 0.5 / perTileUsd 0.04 / minMaskPixelsPerTile 64 (`src/main/services/ai/inpaintPolicy.ts:19-25`).
- Providers today: mock inpaint = identity passthrough + warning `نتيجة وهمية — لم يتم تنظيف فعلي` (`src/main/services/ai/providers/mock.ts:59-63`); `openaiCompat.ts` implements only translate/analyze/detect (`openaiCompat.ts:93-208`).
- **FINDING (mission-expectation mismatch): there is NO commented-out images-edits code in `openaiCompat.ts` at this HEAD.** Grep `images/edits|images-edits|multipart|gpt-image|dall-e` over `src/` matches only the forward-looking comments `ai.ts:20` and `providerRegistry.ts:40` ('images-edits' as a future L2 kind); `KIND_FACTORIES` registers only mock / openai-compat / openrouter (`providerRegistry.ts:29-34`). Gateway maps `inpainting → inpaint` (`src/main/services/ai/gateway.ts:74`).
- No mask-semantics conversion exists anywhere; `invertMask` (`maskOps.ts:198-201`) is a user editing op. Only test coverage is PNG-validity/dims (`tests/unit/l2-mask-ops.test.ts:169-172`) — zero polarity assertions. Seed wording: S5-004 `docs/stage-05/requirements-freeze.md:81`; FR-T5-004 "mask-semantics conversion is the Adapter's job" (`requirements-freeze.md:49`).

## 3 Provider polarity table (citation per row)
| # | Provider / endpoint | Mask field (required?) | Pixels that get edited | Format / dims constraints | Citation (fetched) |
|---|---|---|---|---|---|
| 1 | OpenAI `POST /v1/images/edits` | `mask` (multipart file) | **fully transparent (alpha=0)** | PNG only; <4MB; same dims as `image`; applied to first image if several | openai-openapi `CreateImageEditRequest.mask` + openai-node `images.ts` |
| 2 | Azure OpenAI image edit | `mask` | **fully transparent (alpha of zero)** | PNG; same dims as input image (no 4MB statement on page) | learn.microsoft.com/.../how-to/dall-e, "Mask" section |
| 3 | Stability `stable-image/edit/inpaint` | `mask` (file) | **grayscale strength: white=max, black=none**; alt path: image alpha (transparent=inpaint) when no mask sent | B/W image; auto-resized if dims differ; `grow_mask` 0–100, default 5 | docs.stability.ai/api-reference/edit/inpaint |
| 4 | Stability `stable-image/edit/erase` | `mask` (file) | same as #3 | same; `grow_mask` 0–20, default 5; image ≥64px/side, 4,096–9,437,184 px | docs.stability.ai/api-reference/edit/erase |
| 5 | Replicate `allenhooo/lama` | `mask` (uri, required) | **UNDOCUMENTED** ("Mask image") | — | replicate.com/allenhooo/lama |
| 6 | Replicate `twn39/lama` | `mask` (uri, required) | **UNDOCUMENTED** ("Mask input image") | — | replicate.com/twn39/lama |
| 7 | Replicate `lucataco/sdxl-inpainting` | `mask` (uri, required) | **UNDOCUMENTED** | "make sure it's the same size as the input image" | replicate.com/lucataco/sdxl-inpainting |
| 8 | Replicate `stability-ai/stable-diffusion-inpainting` | `mask` (uri, required) | latest ver `95b72231` (2024-02-14): **white=inpaint**; old ver `e5a34f91`: **black=inpaint** → documented polarity flip between versions of the same model | B/W | replicate.com/stability-ai/stable-diffusion-inpainting (both version schemas embedded) |
| 9 | Replicate `black-forest-labs/flux-fill-dev` | `mask` (uri, optional; required=[prompt,image]) | **white areas inpainted, black preserved**; alt: "alpha mask in the original image" | "Must have the same size as image"; image auto-scaled to multiples of 32, ≤1440×1440 | replicate.com/black-forest-labs/flux-fill-dev |
| 10 | fal.ai `fal-ai/lama` | `mask_image_url` (required; with `image_url`) | **UNDOCUMENTED** ("Mask image to remove objects from the input image.") | — | fal.ai/models/fal-ai/lama/api |
| 11 | fal.ai `fal-ai/flux-pro/v1/fill` | `mask_url` (required; with prompt+image_url) | **UNDOCUMENTED** | "Needs to match the dimensions of the input image." (example mask is `mask_knight.jpeg` ⇒ JPEG has no alpha ⇒ B/W luminance implied) | fal.ai/models/fal-ai/flux-pro/v1/fill/api |
| 12 | fal.ai `fal-ai/flux-lora-fill` | `mask_url` (required) | **UNDOCUMENTED** ("The mask to area to Inpaint in.") | — | fal.ai/models/fal-ai/flux-lora-fill/api |
| 13 | Clipdrop `cleanup/v1` | — | **UNREACHABLE → UNCERTAIN** | — | attempted URLs listed §1 |
| R1 | *[reference convention]* SD WebUI | upload-mask mode | **white=inpaint** (B/W mode); alpha mode: "Any even slightly transparent areas will become part of the mask" | community | AUTOMATIC1111 wiki Features.md :186,192-193 |
| R2 | *[reference convention]* Diffusers | mask | "area to inpaint is represented by white pixels … keep … black pixels" | community | huggingface.co/docs/diffusers/en/using-diffusers/inpaint |
| R3 | *[reference convention]* LaMa | mask | mask array: zeros background; strokes/rects set `1.0` = hole (⇒ white in grayscale PNG) | community code | advimman/lama `saicinpainting/training/data/masks.py` |

Key verbatim quotes (proof anchors):
- OpenAI: "An additional image whose fully transparent areas (e.g. where alpha is zero) indicate where `image` should be edited … Must be a valid PNG file, less than 4MB, and have the same dimensions as `image`." (openai-openapi YAML)
- Azure: "It defines the area of the image that you want the model to edit, using fully transparent pixels (alpha of zero) in those areas. The mask must be a PNG file and have the same dimensions as the input image." (how-to/dall-e)
- Stability: "Completely black pixels represent no inpainting strength while completely white pixels represent maximum strength." + `grow_mask`: "Grows the edges of the mask outward … " (0–100 default 5 inpaint / 0–20 default 5 erase).
- flux-fill-dev: "Black areas will be preserved while white areas will be inpainted. Must have the same size as image. Optional if you provide an alpha mask in the original image."
- SD-2-inpainting v`95b72231`: "White pixels are inpainted and black pixels are preserved." vs v`e5a34f91`: "Black pixels are inpainted and white pixels are preserved".

**FINDINGS:** rows 1–4, 8–9 (and R1–R3, labeled reference conventions) are documented exactly as quoted. **HYPOTHESES:** hosted LaMa masks (rows 5–6, 10) follow the LaMa repo white=hole convention (R3); fal fill masks (rows 11–12) are B/W white=inpaint (inferred from the JPEG example + flux-fill-dev row 9) — both unproven for those hostings.

## 4 Adapter conversion spec (S5-004 fix design — pure design, no code)
- **Contract:** `maskToProviderPng(zenithMaskPng: Uint8Array, spec: MaskPolaritySpec, imageDims: {width,height}) → { png: Uint8Array; polarity: MaskPolarity }`.
  - `MaskPolarity = 'alpha-transparent-edits' | 'lum-white-edits' | 'lum-black-edits' | 'undocumented'`
  - `MaskPolaritySpec` carries the polarity **plus the pinned model-version id** (row 8 proves polarity is a per-version property, not a per-model one).
- **Algorithms** (common pre-step: decode via sharp `ensureAlpha().raw()` — same semantics as `pngToRgba` `maskOps.ts:309-314`; if mask dims ≠ imageDims → resize `kernel:'nearest'` before conversion; output always PNG):
  - `alpha-transparent-edits` (OpenAI #1, Azure #2): threshold `m = α≥128 ? 255 : 0`; emit RGB=0x00, **A = 255−m** (transparent where Zenith repaints); hard-assert dims === imageDims and encoded size <4MB — fail before upload, never send a 4xx-prone payload.
  - `lum-white-edits` (Stability #3/#4, SD-2-inpainting latest #8, flux-fill #9, [hypothesis] fal #10–12): emit R=G=B=α (grayscale strength, white=inpaint), **A=255 opaque** — so Stability's "no-mask alpha fallback" (transparent=inpaint) can never double-fire on our mask.
  - `lum-black-edits` (only if a legacy version like `e5a34f91` is explicitly pinned): R=G=B=255−α, A=255.
  - `undocumented`: **no converter ships**; the capability resolves to NOT AVAILABLE until the live probe (§5 P-C) registers a version-pinned polarity — per FR-T5-004 "real documented providers only … all proven or capability = NOT AVAILABLE" (`requirements-freeze.md:49`).
- **Architecture (where each converter lives):** per FR-T5-004, conversion is the Adapter's job — each provider file `src/main/services/ai/providers/<name>.ts` owns its call and its polarity constant; shared pure helpers go in one new module `src/main/services/ai/providers/maskPolarity.ts` (no imports from `src/main/services/editor/`; `maskOps.ts` stays provider-agnostic and untouched). Gateway stays dumb: an extended `InpaintRequest` (add `prompt: string` and `maskPng: ImageRef`, keep `maskPolygon` for provenance — `ai.ts:103-107` today) is passed through (`gateway.ts:74`). `grow_mask` is an adapter config knob validated per endpoint (0–100 inpaint / 0–20 erase).

## 5 Edge cases & verification probes
- **Edge cases:**
  - (a) *Partial alpha / anti-aliased edges:* Zenith buffers are binary by construction (§2), but converters must still define behavior — preserve grayscale for `lum-*` (Stability documents per-pixel strength); threshold ≥128 for OpenAI (its partial-alpha semantics are undocumented).
  - (b) *Mask dims ≠ image dims:* OpenAI/Azure/fal-fill/flux-fill/sdxl require equality (hard 4xx) → adapter always resizes (nearest; no invented mid-values; never letterbox); Stability auto-resizes (documented) but we resize anyway for determinism.
  - (c) *Non-PNG input* (ImageRef path/data with any mimeType): decode via sharp auto-detect → RGBA → always re-emit PNG.
  - (d) *<4MB:* post-encode assert (tile ≤1800² masks are ~KBs, but the assert guards regressions).
  - (e) *Version drift:* Replicate polarity is pinned per version id (row 8 flip) — a version bump ⇒ re-probe before release.
  - (f) *flux-fill alpha-in-image path:* unused — Zenith always sends the separate mask field (one code path).
  - (g) *Multiple images (OpenAI):* mask applies to the first image — Zenith sends exactly one.
- **Verification probes (design for Phase 09/10):**
  - **P-A offline byte round-trip:** canonical 8×8 Zenith `MaskBuffer` (cols 0–3 = 255, 4–7 = 0, plus one 127 pixel) → `maskToPng` → `maskToProviderPng` → decode output and assert exact bytes: `alpha-transparent-edits` ⇒ left α=0x00 / right α=0xFF; `lum-white-edits` ⇒ left RGB=0xFF,0xFF,0xFF / right 0x00,0x00,0x00, all α=0xFF, 127→0x7F; `lum-black-edits` ⇒ inverse. Golden fixtures with SHA-256 pins (PNG encode is deterministic for fixed input).
  - **P-B resize probe:** 6×9 mask + 12×18 image ⇒ output mask 12×18 with correct 2× nearest blocks and unchanged polarity values.
  - **P-C live polarity probe (undocumented rows only, budgeted via `decideInpaint` `inpaintPolicy.ts:35`):** one paid call — 64×64 image (black square centered on white), mask covering the left half; classify: only-left changed ⇒ white=inpaint; only-right ⇒ black=inpaint; everything ⇒ grayscale/alpha misread. Persist into a version-pinned polarity registry; capability flips to AVAILABLE only after a registered result.
  - **P-D adapter assertion:** each adapter's unit test asserts its polarity constant matches the registry entry for its pinned version, and that request-build calls `maskToProviderPng` — no raw Zenith mask ever crosses the adapter boundary.

## 6 Open questions
1. OpenAI: do partially transparent pixels (0<α<255) get edited, or only α=0? Undocumented — threshold ≥128 chosen provisionally (P-A pins it; revisit if OpenAI ever documents partial alpha).
2. Clipdrop cleanup mask format: docs unreachable from this sandbox → axis UNCERTAIN; needs a re-fetch from another egress or vendor confirmation before any Clipdrop adapter work.
3. fal.ai fill/lama + Replicate LaMa polarity: undocumented on schema pages; white=inpaint is a HYPOTHESIS (R3/R1 analogies) — must be settled by probe P-C, not assumed.
4. Does Stability read the mask PNG's own alpha channel (docs describe a B/W image only)? Moot for us (we emit opaque grayscale) but unresolved in general.
5. Azure page states PNG + same dims but no size limit — unknown whether OpenAI's 4MB limit applies transitively; assert conservative <4MB anyway.
6. Mission STEP 1 expected commented-out images-edits code in `openaiCompat.ts` — absent at `6fa3652` (§2); Phase-03 audit agrees nothing exists, so Phase 05 builds the adapter from scratch (not "uncomment").

## 7 Verdict
S5-004 is confirmed and now precisely mapped into **three distinct failure modes of an untranslated Zenith mask** (white-opaque / alpha=255 inside repaint):
1. OpenAI/Azure (alpha-transparent-edits): region inverted — the provider edits the **complement** (silent wrong-region wipe).
2. Stability v2beta (B/W strength): mask degenerates to all-white ⇒ **full-image repaint at max strength**.
3. Replicate B/W models (white-edits): same all-white degeneracy ⇒ whole-tile repaint.

The authoritative table (§3) shows exactly two documented production polarities (alpha-transparent-edits; B/W white-edits), one documented black-edits legacy version, and a proven intra-model version flip (row 8) that makes version pinning + probes mandatory. The adapter-side converter contract (§4) and the byte-level round-trip + live probes (§5) are specified and ready for Phase 09/10 implementation; undocumented/unreachable providers (Clipdrop, fal, hosted LaMa) must start as NOT AVAILABLE per FR-T5-004.

---

# P05-D07 — Traditional zero-AI processing feasibility with sharp

Date 2026-11-09 · repo `fresh-clone-s5` @ `stage-5/ai-cleaning-redrawing` `6fa3652` (read-only; no git ops).
Scope: FR-T5-008 traditional (zero-AI) engine on sharp/libvips; determinism per NFR-T5-002.

## 1 Method (docs URLs fetched)

Fetched live (HTTP 200, content banner "v0.35.5 - 27th September 2026" = current latest):
- https://sharp.pixelplumbing.com/api-composite/ (composite, 28 blend modes, top/left, raw/create overlays)
- https://sharp.pixelplumbing.com/api-operation/ (rotate, sharpen, median, blur, **dilate, erode**, flatten, negate, normalise, clahe, convolve, threshold, boolean, linear, recomb, modulate)
- https://sharp.pixelplumbing.com/api-colour/ (tint, greyscale, toColourspace)
- https://sharp.pixelplumbing.com/api-channel/ (removeAlpha, ensureAlpha, extractChannel, joinChannel, bandbool)
- https://sharp.pixelplumbing.com/api-resize/ (resize, extend, extract)
- https://sharp.pixelplumbing.com/api-output/ (raw, toBuffer `{resolveWithObject:true}`, png, withMetadata)
- https://sharp.pixelplumbing.com/api-constructor/ (raw input 1–4 ch, create)
- https://sharp.pixelplumbing.com/api-utility/ (cache, concurrency, versions)
- https://sharp.pixelplumbing.com/api-input/ (stats: min/max/mean/stdev/dominant)
- Changelogs: /changelog/v0.35.5/ (sharp-libvips v1.3.4), /changelog/v0.35.0/ ("Upgrade to libvips v8.18.3"), /changelog/v0.34.0/ ("Expose erode and dilate operations. #4243").

Note: `sharp.pixelcrunch.com` did not resolve from this sandbox (curl exit 6, DNS); `sharp.pixelplumbing.com` serves the identical current v0.35.5 docs (same nav/version list) — all citations below use the URLs actually fetched.
Empirical tests were run against the repo's installed sharp (see §5) — scripts in `/tmp`, repo untouched.

## 2 maskOps inventory (21 fns)

`src/main/services/editor/maskOps.ts` (539 lines, 21 exported fns + `MaskBuffer` :10-15 + 2 consts :522-523; private helpers `colorMatches` :167-182, `polygonBBox` :422-428).

| # | fn | lines | class |
|---|----|-------|-------|
| 1 | createMask | :17-19 | **production** (engineDispatch.ts:226) |
| 2 | cloneMask | :21-23 | orphan (transitively live via applyStrokes) |
| 3 | stampCircle | :27-41 | orphan (transitively live) |
| 4 | stampStroke | :44-60 | orphan (transitively live) |
| 5 | stampRect | :62-70 | orphan (transitively live) |
| 6 | stampEllipse | :72-88 | orphan (transitively live) |
| 7 | stampPolygon | :91-115 | orphan (transitively live; scanline even-odd) |
| 8 | magicWand | :118-165 | orphan (transitively live; scanline flood fill, zero-AI) |
| 9 | combineMask | :186-196 | orphan (transitively live; merge/subtract/replace) |
| 10 | invertMask | :198-201 | orphan — fully unreachable |
| 11 | morphBox | :204-242 | orphan — fully unreachable (separable box dilate/erode, OpenCV-like border semantics) |
| 12 | countMaskPixels | :244-248 | orphan — fully unreachable |
| 13 | applyStrokes | :252-291 | **production** (engineDispatch.ts:227, via applyMaskStrokes :213; IPC-reachable) |
| 14 | maskToPng | :295-307 | orphan — fully unreachable (white RGB, alpha=mask, via `import('sharp')` :296) |
| 15 | pngToRgba | :309-314 | orphan — fully unreachable (sharp ensureAlpha+raw, :312) |
| 16 | analyzeFlatFill | :329-382 | orphan — fully unreachable (median background colour + std, BT check_need_inpaint) |
| 17 | planInpaintTiles | :390-417 | orphan — fully unreachable (≤1800px tiles, 160 overlap; comment-only ref inpaintPolicy.ts:42) |
| 18 | coverageRatio | :431-438 | orphan — fully unreachable |
| 19 | associateRegionsToBubbles | :444-464 | orphan — fully unreachable |
| 20 | extractBubbleRegion | :467-513 | orphan — fully unreachable (flood-fill bubble cavity) |
| 21 | deriveDetectionPolygon | :528-539 | **production** (runtime.ts:268, zenithAgent.ts:198) |

3 production-called / 18 orphaned; 10 dead even transitively. Tests cover 17+ fns (tests/unit/l2-mask-ops.test.ts:4-22; p20-regressions.test.ts:9; p23-pipeline-regressions.test.ts:238) — a well-tested primitive library, not a wired engine.

Composite path (`exportService.ts`): `composite()` :252-265 = `sharp(base).composite(positioned).png().toBuffer()` with base = `cleanBuffer ?? originalBuffer` (:253), layers rasterized per-page at {0,0} via mapLimit 4 (:259-263, mapLimit :90-102). `rasterizeTextLayer` :118-247 (SVG → sharp PNG :165; transparent canvas via `create` :150-154; fx via compositeEffects :246). `rasterLayer` :409-419 and PSD path :338-341 use `ensureAlpha().raw().toBuffer({resolveWithObject:true})`. `inpaintPolicy.ts` = pure cost gate (`decideInpaint` :35-61; DEFAULT_INPAINT_BUDGET :19-25: maxTileSide 1800, overlap 160, $0.5/page) — no pixels.

Deps (package.json / package-lock.json): **sharp ^0.35.5 → locked 0.35.5** (lock :6597-6600); prebuilt `@img/sharp-win32-x64` 0.35.5 (lock :1773-1781, self-contained) + `@img/sharp-libvips-*` 1.3.4 (lock :1316+) = **libvips 8.18.7** (runtime `sharp.versions` on this machine; 0.35.x baseline 8.18.3 per changelog). fflate ^0.8.3 (:26) used ONLY for zip/CBZ archives (exportService.ts:8, projectService.ts:15, importService.ts:5) — **not** for masks. No pngjs/jimp/canvas. Masks serialize via sharp PNG only (maskOps.ts:296, :311); production persists polygon JSON only (projectService.ts:374-381; raster discarded after `paintedPx` count, engineDispatch.ts:226-229).

## 3 sharp primitive audit (all verified against fetched docs; ✔ = also run empirically)

- `composite([{input, blend, top, left, tile, raw, create}])` — 28 blend modes incl. `over`, `dest-in`, `dest-out`, `multiply`, `xor`; overlay must be ≤ base size; ordered list. ✔ (over/multiply/dest-in)
- `extract({left, top, width, height})` — pre/post-resize crop, integral px. ✔
- `blur([sigma 0.3–1000])` — box blur w/o sigma, Gaussian with; blurs **all 4 bands incl. alpha** (empirical: mask alpha ramp 212,166,112,61,24,4,0). ✔
- `dilate([width])` / `erode([width])` — native morphology, since sharp 0.34.0 (#4243), width-bounded in 0.35.2. ✔ on alpha-channel masks
- `convolve({width, height, kernel, scale, offset})` — arbitrary kernels (feather/Sobel approximations). ✔ (Sobel example in docs)
- `median([size])`, `tint(color)`, `linear(a,b)` (per-channel arrays), `modulate({brightness, saturation, hue, lightness})`, `flatten({background})`, `threshold([t],{grayscale})`, `negate()`, `recomb(matrix)`. ✔ (modulate)
- `ensureAlpha([alpha])` / `removeAlpha()` / `extractChannel(n|'alpha')` (→ b-w 1-ch) / `joinChannel(images,{raw})` (build RGBA from separated channels) / `bandbool('and'|'or'|'eor')`. ✔ (extractChannel)
- `boolean(operand, 'and'|'or'|'eor', {raw})` — bitwise raster ops between images. ✔
- raw I/O: input `sharp(buf,{raw:{width,height,channels:1-4}})`; output `.raw().toBuffer({resolveWithObject:true})` (info w/h/channels; "left-to-right, top-to-bottom, without padding"). ✔
- `resize`, `rotate`, `extend` (padding), `stats()` (per-channel min/max/mean/stdev + `dominant` colour), `create` (blank overlay w/ background+alpha).
- Global: `sharp.cache(false)` disables libvips op cache; `sharp.concurrency(n)` thread cap; `sharp.versions.vips` runtime pin check. ✔
- NOT exposed by sharp: gradients, flood fill/wand, content-aware/healing fill, circular structuring elements, per-pixel JS callbacks (raw buffer round-trip required).

## 4 FR-T5-008 feasibility matrix

Status legend: **A** = already in maskOps (unwired) · **S** = implementable with sharp primitives · **R** = needs raw-buffer math · **N** = not cleanly feasible (cloud tier).

| op | status | primitive chain | citation / repo evidence |
|---|--------|-----------------|---------------------------|
| 1 solid fill | S (sampler A) | `sharp({create:{w,h,channels:4,background:{r,g,b,alpha}}})` → `composite(over)` masked by `dest-in` | api-constructor, api-composite; ✔ empirically |
| 2 sampled fill | A+S | `pngToRgba` raw (:309) → `analyzeFlatFill` median (:329-382, exists, orphan) or `stats().dominant` → create overlay → dest-in → over | maskOps.ts:329; api-input/stats |
| 3 gradient fill | R (or S-via-SVG) | pure-JS lerp into `Buffer` → `sharp(buf,{raw:{w,h,channels:4}})` (✔ 20×20 grad→PNG) ; alternative SVG linearGradient rasterized like exportService.ts:164-165 (librsvg — UNCERTAIN byte-stability) | api-constructor raw; no gradient primitive in any fetched page |
| 4 local colour correction | S | `extract` region → `modulate`/`linear`/`tint` (+`median`, `clahe`) → composite back via dest-in+over | api-operation, api-colour, api-resize; ✔ modulate |
| 5 alpha compositing | S | `composite([{input, blend:'over'}])` — the export path already does exactly this | api-composite; exportService.ts:264 ✔ |
| 6 edge blending / feather | S | `maskToPng` RGBA (alpha=mask) → `blur(sigma)` (blurs alpha ✔) → `dest-in` on fill/effect → `over` on base. Empirical soft ramp: alpha 212→0, result R 221→230, byte-identical rerun | maskOps.ts:295-307; api-operation blur ✔ |
| 7 basic clone stamp | S | `extract({src rect})` → `composite([{input, left, top}])`; overlay ≤ base | api-resize extract, api-composite ✔ |
| 8 masked blending | S | `composite([{input: effect, blend:'dest-in'},{input: maskPngRGBA}])` then `over`; hard masks additionally `boolean`/`threshold` | api-composite, api-operation ✔ |
| 9 region crop | S | `extract({left, top, width, height})` (pre/post-resize semantics documented) | api-resize ✔ |
| 10 patching (multi-step) | S | ordered `composite([...])` array; multi-pipeline steps serialized via mapLimit(4) as in exportService.ts:259 | api-composite ("ordered list") ✔ |
| 11 mask morphology: invert/merge/subtract/expand/shrink | A **and** S | today pure-JS: `invertMask` :198, `combineMask` :186, `morphBox` :204 (binary, separable box, OpenCV-like borders). sharp route: `dilate(w)`/`erode(w)` ✔, `negate()`=invert, `boolean('and'/'or'/'eor')`=merge/subtract/XOR, `threshold`=binarize; `joinChannel`/`extractChannel` to move between b-w and RGBA | maskOps.ts:186-242; api-operation (dilate/erode/boolean/threshold), api-channel; changelog v0.34.0 #4243 ✔ |
| 12 colour sampling | A | `pngToRgba` (:309-314) raw index `data[(y*w+x)*4+c]` ✔ (read 208,190,181,255); `stats()` for region statistics | api-output raw, api-input stats |
| — texture-preserving content-aware fill | **N** | no sharp primitive (needs synthesis) → cloud inpaint tier per FR-T5-003; trigger when `analyzeFlatFill.isFlat=false` and std high | honest assessment |
| — healing-style synthesis | **N** | sharp gives only clone+feather+blur approximations (visible seam risk on textured manga BG) → cloud tier | honest assessment |

## 5 Determinism notes (NFR-T5-002)

**FINDINGS (empirical, this sandbox: sharp 0.35.5, libvips 8.18.7 prebuilt, Node 24.22.2, Linux x64):**
- Repeated identical pipelines (blur 1.4/3.0 + composite over/multiply + modulate + PNG encode) → byte-identical (sha256 equal).
- `dilate(3)`, `erode(1)`, `threshold(128)`, `boolean('and')`, clone-stamp, feather chain → byte-identical across reruns.
- **Concurrency 1 vs 2 vs 4 → byte-identical**; `sharp.cache(false)` vs default cache → byte-identical.
- Default output strips metadata (withMetadata is opt-in, api-output) → no timestamps/EXIF in bytes; fixed PNG params → deterministic encode.

**FINDINGS (code):** maskOps pure-JS ops use integer/rounded arithmetic only (no Date.now/random; median via sort) → deterministic by construction. Lockfile pins sharp 0.35.5 + platform binaries 0.35.5/1.3.4 → same libvips per OS/arch across installs.

**UNCERTAIN (docs silent — flagged honestly):** sharp/libvips docs make **no** byte-identical guarantee anywhere. Cross-version (libvips 8.18.x → 8.19+) and cross-platform/CPU (SIMD paths, e.g. `highway` in versions) byte-identity is NOT documented; float-intermediate ops (blur/modulate) could round differently on other builds. Raw-buffer ops (gradients, mask math) are bit-exact by construction and are the safest core. Recommended guards: golden byte-hash tests per traditional op (repo already has l2-golden-corpus pattern), assert `sharp.versions.vips === '8.18.7'` at startup, fix all png()/encode options explicitly, keep `sharp.concurrency` untouched (proven irrelevant empirically) and `sharp.cache(false)` for purity parity.

## 6 Gaps & recommendations

1. **The traditional engine is 90% primitives, 0% wiring**: 18 orphaned fns incl. the full mask serialization pair (`maskToPng`/`pngToRgba`) and flat-fill analyzer. Build a `traditionalEngine` applier that composes: mask (applyStrokes) → maskToPng → optional blur feather → fill/clone/colour layer (create/extract) → dest-in → over → toPng. Every link verified above. Adoption, not new code.
2. **Feather gap**: maskOps emits binary masks only (:38, :220, :233) — FR-T5-007 feather must be render-time `blur(sigma)` on the mask PNG (empirically validated chain, §4 op 6).
3. **Morphology decision**: keep `morphBox` (JS, zero PNG round-trips, binary) for expand/shrink of user masks; use sharp `dilate/erode` when already inside a sharp pipeline or for feathered masks; `boolean`+`threshold` for raster combos.
4. **Gradient fill**: prefer raw-buffer lerp (bit-exact) over SVG/librsvg (undocumented stability).
5. **Cloud tier boundary (FR-T5-003)**: content-aware/healing fill stays cloud-side; traditional tier routes there via `analyzeFlatFill` verdict + `decideInpaint` budget (inpaintPolicy.ts:35) + `planInpaintTiles` tiling — all three already exist, orphaned.
6. **Mask persistence**: raster survives nowhere (polygon JSON only, projectService.ts:374-381) — FR-T5-005 raster asset needed before the engine can re-apply/undo edits.
7. Determinism guards per §5; also pin `sharp` exactly (drop `^`) to freeze libvips.

## 7 Verdict

**FEASIBLE — GO.** All 12 FR-T5-008 ops are implementable with zero AI, deterministic-in-practice, entirely from already-pinned sharp 0.35.5 primitives plus the existing (orphaned) maskOps library: 9/12 cleanly with sharp primitives (incl. native `dilate`/`erode` morphology and blur-alpha feathering, both empirically validated), 1 (gradient fill) via trivial bit-exact raw-buffer math, 2 (solid/sampled fill) already half-built (analyzer exists, applier missing). Not cleanly feasible — and honestly reserved for the cloud tier per FR-T5-003 — are texture-preserving content-aware fill and healing-style synthesis. Main engineering risk is not capability but determinism *guarantees*: empirical byte-identity is solid (incl. across concurrency/cache settings), yet undocumented cross-version — mitigate with version-pinning + golden-hash tests.

---

# P05-D08 — Golden corpus & visual QA methodology

Phase 04 research · 2026-11-09 · repo `fresh-clone-s5` @ `6fa3652` (branch `stage-5/ai-cleaning-redrawing`, read-only; `git status` clean after my session — only this report file was written, outside the repo). Mission: the Phase-20 golden-corpus & visual-QA design skeleton (acceptance-matrix rows 10/11/12/25; NFR-T5-007).

## 1 Method

1. In-tree (STEP 1): read `docs/stage-05/requirements-freeze.md` (scope A–G, FR/NFR), `docs/stage-05/acceptance-matrix.md` (rows 10/11/12/15/25), `tests/fixtures/corpus/` (3 PNGs + `golden.json` — structure and entry counts), the stage-4 Phase-20 visual-regression precedent (`docs/PROGRESS/STAGE_04_PROGRESS.md:597-605`, `docs/stage-04/agents/phase-20-reports.md:25-27`, `docs/architecture/adr/ADR-0022-widthaty-visual-qc.md:60-64`, `tests/unit/visual-regression.test.ts`, `scripts/gen-visual-golden.mjs`), and the corpus/evidence generators (`scripts/gen-corpus.mjs`, `scripts/visual-evidence.mjs`, `scripts/l2-visual-evidence.mjs`), plus `tests/integration/l2-golden-corpus.test.ts` and `package.json`.
2. Enumeration hunt (STEP 2): rg-swept `docs/` (and repo-wide) for "25 categor…", "categories 1-25", per-number references — result in §3.
3. Web (STEP 3): fetched today — manga-image-translator README, arXiv abstracts 1801.03924 (LPIPS), 2109.07161 (LaMa), 2306.04114 (Manga Rescreening), 2203.03396 (Screentone-Preserved Manga Retargeting), ImageTrans English docs + the ImageTrans-Benchmark repo tree and one workflow JSON. Semantic Scholar was rate-limited (429) — noted, not used.
4. FINDINGS vs HYPOTHESES separated throughout; §3 is explicitly split into a finding (partial mapping quoted) and a labeled reconstruction.

## 2 In-tree substrate (fixtures + stage-4 harness)

**Existing owned corpus — 3 synthetic pages, `tests/fixtures/corpus/` (4 files):**

- `manga-flat.png` 1200×1800, 72,521 B: flat #c8c8c8 background, 2 bordered ellipse bubbles (seeds [320,300]/[850,760] with expected polygons), narration box, SFX polygon, wand target (`golden.json:5-86`).
- `complex-bg.png` 1200×1800, 130,263 B: diagonal SVG gradient (`url(#g)`), 1 bubble — `backgroundFlat: null` (`golden.json:87-120`).
- `webtoon-tall.png` 800×2400, 76,083 B: 3 bubbles + tiling contract `maxSide 1800 / overlap 160 / expectMinTiles 2` (`golden.json:122-188`).
- `golden.json`: `{version:1, owned:true, pages{…}}` — 3 page entries, 6 bubble entries total, each with `seed`/`expectPolygon`/`flatFill`; byte-size pins per page.

Generation machinery: `scripts/gen-corpus.mjs` (125 lines) composes SVG primitives — `textLines` (rects as text, `:11-20`), `bubble` (ellipse + `stroke #222 width 3`, `:22-27`), `pageSvg` (gradient defs, `:29-39`), SFX jagged path (`:50-51`) — then `sharp(Buffer.from(svg)).png()` and writes PNG + golden.json (`:41-45,81-123`). Fully deterministic; Arabic comments declare full project ownership (no copyrighted material, `:1-4`).

**Behavioral test precedent (`tests/integration/l2-golden-corpus.test.ts`, 8 its):** byte-size/dims determinism (`:39-47`); flat-fill policy — glyph-mask inside flat bubble ⇒ `isFlat` + white fill vs gradient ⇒ inpaint needed (`:49-82`); bubble extraction from seed within ±4px of expected polygon (`:84-135`); magic-wand flood ≥500k px (`:137-144`); webtoon tiling ≥2 tiles ≤maxSide with maskPixels>0 (`:146-162`); region→bubble association (`:165-184`). Phase-02 audit verdict on it: "Real pixel-derived, but NO golden-image visual diff" (`docs/stage-05/agents/phase-02-reports.md:129`) and "No golden visual regression with pixel diff/SSIM; no OCR/QC assertion on cleaning completeness (residual-ink)" (`:140`). This is the gap Phase 20 must close.

**Stage-4 Phase-20 visual harness — the pattern to mirror** (`docs/PROGRESS/STAGE_04_PROGRESS.md:601`; `docs/stage-04/agents/phase-20-reports.md:25-27`; `ADR-0022:60-64`):

- 16 golden cases (9 tier3 `T3-43/49/50/51..56` + 7 tier1 `T1-19..25@layout`), rendered through the REAL engine.
- Fingerprints per case, all deterministic: `svgBytes` · `svgSha256` · `glyphCount` · `firstGlyph [x,y]` — plus `rasterSha256/rasterBytes` for 5 representative cases via `sharp(Buffer.from(svg)).png()` (`visual-regression.test.ts:23-30`; `gen-visual-golden.mjs:14-25`).
- Drift detection: (1) determinism ×2 — two passes with a fresh engine per pass must be bit-identical, raster ×3 (repeat + cross-pass) (`visual-regression.test.ts:332-344`); (2) the GENERATOR refuses to write golden on any pass mismatch (`gen-visual-golden.mjs:155-165`) and raster ×3 before pinning (`:167-183`); (3) golden pinned to corpus version 9 + `ENGINE_VERSION stage4-1.6.0` so a legitimate upgrade forces regeneration (`visual-regression.test.ts:320-324`); (4) structural (non-text) visual assertions — glyph containment/ink extent and pinned tofu counts (`:388-423`). "Drift detection proven live (deliberate tampering fails the relevant test)" (`STAGE_04_PROGRESS.md:601`; phase-20-reports `:26`).
- Honest-limitation note: rasterization was the slow path, hence fingerprints for only 5/16 cases — a cost policy Phase 20 should copy.

**Metric dependencies:** `package.json` has NO image-metric package (runtime deps: sharp, fflate, harfbuzzjs, pdf-lib, better-sqlite3, react/react-dom, zustand, bidi-js, @cto.af/linebreak — `package.json:21-33`). PSNR/SSIM/pixel-diff must therefore be pure-JS on sharp raw buffers, or new dependencies (dep-policy context: planned candidates list keeps sharp/fflate only, LaMa/AOT/FLUX are research references — `docs/stage-05/prerequisites-and-dependencies.md:39`).

**Policy anchors for the design:** FR-T5-014 — visual review with side-by-side/overlay/difference/zoom, issue taxonomy, "no auto-accept of visibly defective results; provider confidence is not visual quality proof" (`requirements-freeze.md:59`). NFR-T5-007 — corpus owned/synthetic/licensed, "Pixel Diff/PSNR/SSIM as auxiliary metrics only, never the sole judge of artistic preservation" (`:71`). Row 15 — "dimension/alpha/crop/region-mapping tests + outside-region diff guard" (`acceptance-matrix.md:24`). Row 25 — deliverables `testing/cleanup-golden-corpus.md` + `testing/visual-regression-results.md` (`acceptance-matrix.md:34`). Stage-5 Phase 20 = "Golden corpus & functional regression" (`docs/PROGRESS/STAGE_05_PROGRESS.md:16`); corpus "to be built in Phase 20" (`prerequisites-and-dependencies.md:41`).

## 3 The 25 categories (quoted or reconstructed — labeled)

**FINDING — the full enumeration does NOT exist in-tree.** rg over the whole repo finds exactly four references: NFR-T5-007 "25 categories from the brief" (`requirements-freeze.md:71` — the brief itself is external, not in the repo); "25-category corpus to be built in Phase 20" (`prerequisites-and-dependencies.md:41`); row 25 "25-category owned corpus" (`acceptance-matrix.md:34`); and the three scope mappings in rows 10/11/12 (`acceptance-matrix.md:19-21`), which together account for **21 of 25**:

- **QUOTED:** categories **1–5** ⇒ bubble cleanup (row 11, "categories 1–5 + border-preservation assertions").
- **QUOTED:** categories **6–9, 18–19** ⇒ text removal (row 10, "golden corpus categories 6–9, 18–19 + regression").
- **QUOTED:** categories **10–16, 20–22** ⇒ background restoration (row 12).
- **FINDING:** categories **17, 23, 24, 25 are referenced by NO acceptance-matrix row** — their identity lives only in the owner's external brief.

**HYPOTHESIS (reconstruction from scope A–G at `requirements-freeze.md:17` + FR-T5-003 tiering at `:48`):**

- 1–5 = bubble variants — bordered speech / irregular-burst shapes / tailed / thought-cloud / shaded-halftone interiors (scope B lists exactly five preservation aspects: border·shape·tail·shading·halftones).
- 6–9 = dialogue-in-bubble / narration box / panel caption / SFX (the four text kinds named first in scope A; three already exist as fixture primitives).
- 18–19 = vertical text / multi-region (incl. small) text. Ambiguity flagged: scope A names 8 subtypes for 6 row-10 slots — "small text" most plausibly folds into 19, and "text on complex backgrounds" overlaps category 11 (gradient) coverage.
- 10–16 = the FR-T5-003 tiers + scope C specifics: flat / gradient / pattern / texture-crosshatch / line-art / screentone / motion-speed-lines.
- 20–22 = character-art restoration: clothing folds / hair & faces / large-area (big masks).
- 17/23/24/25 = format & adversarial edges: webtoon-tall tiling (already a fixture with a tiling contract) / manhwa color pages / degraded scans (noise, moiré, JPEG) / compound full-page cases.

Every assignment within the quoted ranges, and the entire 17/23/24/25 block, is a hypothesis to confirm against the owner's brief before the Phase-20 corpus freezes.

## 4 External evaluation practices (citations — all fetched 2026-11-09)

1. **manga-image-translator** (README, https://raw.githubusercontent.com/zyddnys/manga-image-translator/main/README.md): the largest OSS manga text-removal deployment ships **no automated quality metric at all** — quality guidance is user-facing judgment: "Tips to Improve Translation Quality" (≈lines 377-388) = change inpainter, raise `inpainting_size` (text-leakage fix), tune `kernel_size`; leakage attributed to inpainting only when source/translated text are consistent. Inpainter options (≈1048-1052) are model/size/precision knobs, no scores. Future plans (≈1478): diffusion inpainting "much slower" — a cost/quality tradeoff handled by user choice. Default inpainter `lama_large` (line 373).
2. **LPIPS** — Zhang et al., "The Unreasonable Effectiveness of Deep Features as a Perceptual Metric" (https://arxiv.org/abs/1801.03924): "the most widely used perceptual metrics today, such as PSNR and SSIM, are simple, shallow functions, and fail to account for many nuances of human perception" — the canonical academic backing for NFR-T5-007's auxiliary-only rule.
3. **LaMa** (https://arxiv.org/abs/2109.07161): state-of-the-art large-mask inpainting; argues pixel losses lack effective receptive field and introduces a high-receptive-field perceptual loss — even the leading inpainting method does not trust pixel fidelity alone.
4. **Manga Rescreening with Interpretable Screentone Representation** (https://arxiv.org/abs/2306.04114): manga-specific synthesis evaluated through an interpretable representation that disentangles screentone intensity and type — domain-structure-aware evaluation rather than raw PSNR.
5. **Screentone-Preserved Manga Retargeting** (https://arxiv.org/abs/2203.03396): screentones are the fragile element (aliasing/blurriness after resampling); preservation reasoned region-wise via original↔target screentone correspondences — supports per-region, structure-aware assertions for categories 5/15.
6. **ImageTrans** (https://github.com/xulihang/ImageTrans-Benchmark; https://raw.githubusercontent.com/xulihang/ImageTrans-docs_en/master/source/intro.rst): the benchmark repo is **real images organized manga / manhua / cg**, each with a recorded workflow JSON (e.g. `manga/ja2enzh.json`: per-step `duration_ms` logs — text detection, direction, merge, sort, translate) — a category-organized replay/regression corpus with **no image-quality metric protocol and no synthetic fixtures**. English docs claim only "text area detection and text erasing designed for comic translation". **FINDING (absence): ImageTrans screentone-preservation TESTING claims were not found in any reachable source** — the claim is absent, not refuted.

## 5 Phase-20 corpus plan skeleton

**(a) 25-category corpus — extend `gen-corpus.mjs` (SVG → sharp PNG, deterministic, `owned:true`), proposed generators & counts:**

| Categories (mapping) | Content | Cases/page-count | Generator approach |
|---|---|---|---|
| 1–5 (row 11, QUOTED) | bordered speech · irregular/burst · tailed · thought-cloud · shaded/halftone-interior bubbles | 2+2+2+2+2 | SVG ellipse/polygon/path + dot `<pattern>` screens; `bubble()` already emits stroke-bordered ellipses (`gen-corpus.mjs:22-27`) — add tails (path), scalloped clouds, patterned interiors |
| 6–9 (row 10, QUOTED) | dialogue · narration · caption · SFX | 3+2+2+3 | existing `textLines`/narration-rect/SFX-path primitives (`gen-corpus.mjs:11-27,50-60`) |
| 18–19 (row 10, QUOTED) | vertical text · multi-region/small text | 2+2 | vertical `textLines` column stacks; pages with many small rect regions |
| 10–16 (row 12, QUOTED) | flat · gradient · pattern · texture/hatch · line-art · screentone · speed-lines | 2+2+2+2+2+3+2 | existing flat/gradient; SVG `<pattern>` motifs; crosshatch stroke groups; bezier line-art; dot-grid screens with pitch as a generator parameter (enables pitch-preservation asserts); radial converging strokes |
| 20–22 (row 12, QUOTED) | clothing folds · hair/faces · large-area | 2+2+2 | bezier figure art with known control points; large masks exercising `planInpaintTiles` (`maskOps.ts:390`) |
| 17/23/24/25 (HYPOTHESIS) | webtoon-tall · manhwa color · degraded scan · compound full page | 2+2+2+2 | existing tiling fixture; flat-color art; seeded-LCG noise on sharp raw buffers + sinusoidal moiré overlay; one page mixing all primitives |

Total ≈ 75 pages; every case carries `seed`/`expectPolygon`/assertion metadata in a versioned `golden.json` (same schema family as today's). Slow-path policy copied from stage-4: raster fingerprints for a representative subset, structural assertions for all 25 categories.

**(b) Metric policy (NFR-T5-007, `requirements-freeze.md:71`):** human review FIRST per FR-T5-014 (`:59`) — each category's acceptance evidence is reviewer verdicts archived in `testing/visual-regression-results.md` (row-25 artifact, `acceptance-matrix.md:34`), never a metric threshold. Auxiliary metrics computed but non-dispositive, implemented **pure-JS with zero new dependencies**: sharp `.raw()` buffers → (i) Pixel Diff (per-pixel absolute delta, mask-zone aware); (ii) PSNR from MSE on raw luma; (iii) SSIM over 8×8 Gaussian-weighted windows on grayscale. Deterministic, unit-testable, Windows-safe. No `ssim`/`pixelmatch`/`image-diff` packages exist today (`package.json:21-33`) and none are needed.

**(c) Regression mechanism — mirror stage-4 exactly:** a `gen-cleanup-golden.mjs` modeled on `gen-visual-golden.mjs` writes per-case fingerprints `{inputSha256, outBytes, outSha256(raster), regionStats}`; two-pass bit-identical determinism gate that REFUSES to write golden on drift (`gen-visual-golden.mjs:155-165`), raster ×3 for pinned cases (`:167-183`); the test battery recomputes fingerprints and compares bit-wise + structural assertions (`visual-regression.test.ts:347-385`); golden pinned to corpus version + engine version so legitimate upgrades force regeneration (`:320-324`). Fingerprints apply to the deterministic path only (traditional engine + compositing); cloud candidates are recorded per-run (provider/model/params per NFR-T5-002, `requirements-freeze.md:66`) and judged by review — never fingerprint-pinned (mock≠real discipline, `acceptance-matrix.md:42`).

**(d) Per-scope assertions:**

- **A / text removal (row 10):** residual-ink ≈ 0 inside the mask (tolerance band); gradient continuity across the filled region (variance band) for text-on-complex-background; multi-region cases assert per-region independence.
- **B / bubble cleanup (row 11 — border-preservation assertions):** border-ring pixels unchanged (sampled ring at border ± tolerance); tail polygon intact; interior flat & white; an explicit anti-flattening assert — pixels outside the ellipse but inside its bbox must be unchanged (catches the white-rectangle regression FR-T5-002 forbids, `requirements-freeze.md:47`).
- **C / background restoration (row 12):** screentone pitch preserved (generator knows the dot pitch → periodicity check on the restored region); line-art stroke continuity (ink presence along known control paths); speed-line direction field intact; large-area cases assert tile-seam invisibility (overlap-160 path).
- **Outside-region-diff guard (row 15, `acceptance-matrix.md:24`):** `diff(candidate, original)` outside ∪(mask, feather) must be exactly 0 for traditional/PNG paths and ≤ small ε per channel for any lossy re-encode path — asserted in every compositing test, alongside dimension/alpha/crop/region-mapping checks.
- **NFR-T5-001 invariant:** originals' sha256 unchanged through every operation including failures (`requirements-freeze.md:65`).

## 6 Open questions

1. The owner's external brief holds the authoritative 25-category list — Phase 20 must reconcile it with §3's reconstruction BEFORE freezing (hypothesis labels stand until then).
2. Identity of categories 17/23/24/25 (format edges vs adversarial vs compound) — owner decision required; my assignment is one plausible reading.
3. ε for the outside-region guard on lossy provider round-trips (JPEG re-encode shifts pixels globally) — needs a measured per-provider baseline in Phase 13, or restrict the exact-zero guard to pixel-lossless paths.
4. SSIM window size / optional downscaling for 1200×1800 pages (runtime cost vs sensitivity) — decide during pure-JS metric implementation.
5. Whether cloud-candidate cases carry any auxiliary metric at all (per-run variance makes PSNR noisy) or are review-only evidence.
6. Whether to add a residual-ink OCR-free completeness check beyond pixel thresholds (Phase-02 audit flagged its absence, `phase-02-reports.md:140`).

## 7 Verdict

The substrate is strong and directly reusable: stage-4's 16-case harness provides a proven drift-detection pattern (determinism gates ×2/×3, refuse-to-write golden, corpus+engine version pinning, live-proven tamper detection), and `gen-corpus.mjs` + the 3 owned fixtures generalize to the 25-category corpus with new SVG generators (borders/tails/thought-clouds, halftone screens with known pitch, speed-lines, patterns, degraded scans). The 25-category enumeration itself is NOT in-tree — acceptance rows map only 21 of 25 (1–5, 6–9, 18–19, 10–16, 20–22 quoted above), and categories 17/23/24/25 are unreferenced; my reconstruction is labeled hypothesis throughout. External practice corroborates the frozen policy: neither manga-image-translator nor ImageTrans ships PSNR/SSIM as a judge (human judgment / replay corpora instead), and academia (LPIPS, LaMa) treats PSNR/SSIM as perceptually inadequate while manga-specific work adds structure-aware, region-wise measures — exactly matching NFR-T5-007's human-first, auxiliary-only rule. Pure-JS Pixel-Diff/PSNR/SSIM on sharp raw buffers with zero new dependencies is the correct auxiliary path, and the report above constitutes the Phase-20 skeleton requested.

---

# P05-D09 — Cost/budget/rate-limit landscape

Phase 04 · Stage 5 (AI Cleaning & Redrawing Engine). Tree `stage-5/ai-cleaning-redrawing` @ `6fa3652` (read-only). Feeds FR-T5-015, FR-T5-013 and the S5-003 budget-defaults fix design. All web claims below were fetched 2026-11-09 (curl + headless-browser render; no WebFetch tool exists in this sandbox — provenance is identical: URL + fetched artifact on disk).

## 1 Method (URLs fetched)

- Stability: `https://platform.stability.ai/pricing` → `https://docs.stability.ai/pricing` (states "1 credit equals $0.01"; page dateModified 2026-11-05); API references `https://docs.stability.ai/api-reference/edit/inpaint` and `.../edit/erase`. The dedicated rate-limits page (`https://docs.stability.ai/rate-limits`) sits behind a sign-in wall → tier numbers UNCERTAIN.
- Replicate: model pages `https://replicate.com/stability-ai/stable-diffusion-inpainting`, `https://replicate.com/black-forest-labs/flux-fill-dev`; docs `https://replicate.com/docs/topics/predictions/rate-limits`, `https://replicate.com/docs/topics/billing`. LaMa slugs probed (`sczhou/lama`, `raidavid/lama`, `cjwbw/lama`, `lucataco/lama`, `kyujinpy/lama`, `.../search?q=lama`) → all 404 / JS-404; API search needs auth (401) → community LaMa hosting appears removed; UNCERTAIN.
- fal.ai (client-rendered; fetched via headless browser): `https://fal.ai/models/bria/fibo-2/edit`, `.../fal-ai/nano-banana-pro/edit`, `.../fal-ai/flux-2-flex`, `.../openai/gpt-image-2`; docs `https://docs.fal.ai/docs/documentation/model-apis/pricing`, `.../model-apis/concurrency-limits`. Note: `fal-ai/flux-fill/dev` now 404 — FLUX.1 Fill is delisted from fal.
- Clipdrop: `https://clipdrop.co/apis/docs/cleanup` (full API text captured). The API-pricing page is now a Jasper contact form — no public USD/credit → price UNCERTAIN.
- OpenAI: openai.com/platform.openai.com Cloudflare-blocked per policy. Community catalog: LiteLLM `https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json` (fetched; labeled NON-OFFICIAL). Azure quota tiers: `https://learn.microsoft.com/en-us/azure/ai-services/openai/quotas-limits`.
- Segmind: `segmind.co` / `www.segmind.co` → DNS NXDOMAIN from this sandbox → UNREACHABLE; all Segmind numbers UNCERTAIN.

## 2 In-tree cost substrate (quotes + arithmetic) — FINDINGS

Throughout: **FINDINGS** = directly quoted repo lines or fetched URLs; **HYPOTHESES/ESTIMATE** = my derivations and recommendations.

- `src/main/services/ai/inpaintPolicy.ts:19-25` — `DEFAULT_INPAINT_BUDGET = { perPageUsd: 0.5, perTileUsd: 0.04, maxTileSide: 1800, tileOverlapPx: 160, minMaskPixelsPerTile: 64 }`; cost at `:37` `const cost = Number((useful.length * cfg.perTileUsd).toFixed(4))`; freeze at `:41` `if (cfg.perPageUsd !== null && spentUsd + cost > cfg.perPageUsd)` with richest-first partial freeze `:42-58`. `:9-10`: per-tile price is explicitly a placeholder ("يُضبط حسب تسعيرة المزود المعتمد" — set per the approved provider's tariff).
- **Page→tiles math re-derived**: stride = maxTileSide − tileOverlapPx = 1800 − 160 = **1640 px**; tiles per axis of length L = ceil((L − 160)/1640). 1800×2600 page → x: ceil(1640/1640)=1, y: ceil(2440/1640)=2 → **2 tiles**. 2400×3400 double spread → 2×2 = **4 tiles**. Budget cap: floor(0.50/0.04) = **12 tiles/page** (12×$0.04 = $0.48 ≤ $0.50; the 13th tile trips partial freeze). `planInpaintTiles` implements exactly this stride (`src/main/services/editor/maskOps.ts:400` `const step = Math.max(1, maxSide - overlap)`; comment :387 names the KŌMA pattern).
- **S5-003 defect (budgets default OFF)**: `src/main/services/settings/settingsService.ts:8-9` — `budgetUsd: null, maxRequestsPerRun: null`; null ⇒ both caps skipped in `src/main/services/ai/gateway.ts:59-67` (`assertBudget`), invoked at `:94` and per-attempt at `:120`.
- **Gateway enforcement today**: `gateway.ts:36` default `GatewayConfig = { timeoutMs: 60000, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null }`; `:61-66` throws non-retryable `AI_BUDGET_EXCEEDED` on requests-cap or cost-cap; retry backoff `:151` `delay = aiErr.retryAfterMs ?? Math.min(1000 * 2 ** (attempt - 1), 8000)`; usage cost prefers server-reported `result.usage.cost` (`:199-203`) and only estimates local cost on success (`:203-208`).
- **12-code taxonomy**: `src/shared/contracts/ai.ts:197-209` — AI_TIMEOUT, AI_RATE_LIMITED, AI_QUOTA, AI_AUTH, AI_BAD_RESPONSE, AI_NETWORK, AI_CAPABILITY_MISSING, AI_BUDGET_EXCEEDED, AI_CANCELLED, AI_PROVIDER_ERROR, AI_VAULT_ERROR, MODE_A_NO_AI. HTTP classifier `src/main/services/ai/errors.ts:47-60`: 429 → AI_RATE_LIMITED (retryable); 500 → NOT retryable (KŌMA lesson, `:58`).
- **Cost-control defect rows** (`docs/stage-05/audit/current-defects.md`): S5-003 budgets OFF / no consent `:19-21`; S5-014 auto-accept `:63-65`; S5-017 dead project-DB `api_usage` — no FR-T5-013 substrate `:75-77`; S5-022 — `spentUsd` resets every run (`src/main/services/pipeline/runtime.ts:432`), policy consulted with a FAKE single tile per region (`:434` `maskPixels = Math.max(1, Math.round(r.bbox.w * r.bbox.h))`), no reconciliation `:95-97`.
- **KŌMA tiling precedent**: `docs/research/subagent-reports/A4-cloud-ai-api.md:48` — "image tiling (≤1800px edge, 1400px segments, 160px overlap), ≤2 concurrent segment calls, 32 MB remote cap" (in `services/cloud_cleaning.py`); `docs/research/KOMA_AUDIT.md:26` — "تقطيع ≤1800px، تداخل 160px، ≤2 متزامن".
- **Mask-polarity cross-check (feeds S5-004)** — from the same fetched pages: Stability explicit mask = white repaints / black preserves (docs.stability.ai/api-reference/edit/inpaint, "Completely black pixels represent no inpainting strength while completely white pixels represent maximum strength"; alpha-derived = transparent repaints); Clipdrop = 0 keep / 255 cleanup; Replicate flux-fill = "Black areas will be preserved while white areas will be inpainted"; fal BRIA fibo-2 = white regenerate / black preserve. All four match Zenith's internal convention (maskOps.ts:13, 0=outside/255=inside); OpenAI images/edits (alpha=0=edit) remains the lone inverted convention.

## 3 Live pricing table (provenance labeled) — FINDINGS unless labeled ESTIMATE/UNCERTAIN

| Provider / endpoint | Billing unit | Price (fetched) | Provenance |
|---|---|---|---|
| Stability `stable-image/edit/inpaint` & `/edit/erase` | flat per successful call | **5 credits = $0.05**; output fixed 4 MP; "You will not be charged for failed generations" | OFFICIAL (docs.stability.ai pricing + api-reference) |
| Replicate `stability-ai/stable-diffusion-inpainting` | per-second compute (A100 80GB) | **$0.0014/s**; p50 **$0.0035/run** ("285 runs per $1 … varies depending on your inputs") | OFFICIAL model page |
| Replicate `black-forest-labs/flux-fill-dev` | per output image (tier) | **$0.04/output image** ("or 25 images for $1"); hardware $0.001525/s, p50 $0.018/run; input scaled to fit 1440×1440, multiples of 32 | OFFICIAL model page |
| fal `bria/fibo-2/edit` | per edited image | **$0.04/image**; mask supported (white=regenerate, black=preserve); output keeps source dims + original pixels outside mask | OFFICIAL fal page |
| fal `fal-ai/nano-banana-pro/edit` | per image | **$0.15/image** (4K = 2×; web-search +$0.015); original Nano Banana $0.039/edit | OFFICIAL fal page |
| fal `fal-ai/flux-2-flex` | per megapixel, rounded up, "on both input and output side" | **$0.05/MP** (1024² T2I = $0.05; 1920×1080 = $0.10) | OFFICIAL fal page (both-sides accounting ambiguous → ESTIMATE when applied to img2img) |
| fal `openai/gpt-image-2` | per token + size×quality table | text $5/M in; image $8/M in, $30/M out; 1024²: $0.006 low / $0.053 med / $0.211 high; edit endpoint takes `mask_image_url`; BYOK supported | OFFICIAL **fal marketplace** (non-official for OpenAI-direct pricing) |
| OpenAI gpt-image-1 / -mini / -2 direct | per token | gpt-image-1: image in $10/M, text in $5/M, image out $40/M; mini: $2.5/M in, $8/M out; gpt-2: $8/M in, $30/M out | COMMUNITY catalog (LiteLLM raw.githubusercontent JSON) — NON-OFFICIAL, UNCERTAIN until live probe |
| Clipdrop cleanup (`POST https://clipdrop-api.co/cleanup/v1`) | 1 credit per successful call | credit USD price **not published** (Jasper contact-sales); response headers `x-credits-consumed` / `x-remaining-credits`; input ≤16 MP / 30 MB; mask binary 0=keep / 255=cleanup; `mode: fast|quality` | OFFICIAL docs; USD UNCERTAIN |
| Segmind magic-eraser / bria-eraser | per run | unreachable (DNS NXDOMAIN) | UNVERIFIED |

## 4 Cost-per-page model (A vs B strategies, arithmetic shown)

Typical page = **1800×2600 px = 4.68 MP with 5 text regions**. Strategy A = 5 calls (bbox crop + region mask each); B = 1 whole-page call with merged mask. Ranges below marked ESTIMATE where runtime-dependent or derivation-based.

| Provider | A: 5 region calls | B: 1 page call | Dimension / pricing-unit interactions |
|---|---|---|---|
| Stability inpaint/erase | 5 × $0.05 = **$0.25** | 1 × $0.05 = **$0.05** | Flat per call ⇒ B is 5× cheaper; B output is fixed 4 MP vs 4.68 MP input → resize-back + S5-008 dimension guard; input file ≤10 MiB |
| Replicate sdxl-inpainting | 5 × ($0.0014/s × 1.5–4 s) = **$0.011–0.028** (ESTIMATE) | p50-based **$0.0035–0.015** (ESTIMATE) | Per-second; runtime varies with input size and queue load — bounded honestly |
| Replicate flux-fill-dev | 5 × $0.04 = **$0.20** | 1 × $0.04 = **$0.04** | Tier price per output image; whole page auto-scaled to fit 1440×1440 (→ 997×1440) → B loses resolution ⇒ tiling still needed for fidelity |
| fal bria/fibo-2/edit | 5 × $0.04 = **$0.20** | 1 × $0.04 = **$0.04** | Best B fit: keeps source dimensions and untouched pixels outside the mask (no S5-008 drift) |
| fal nano-banana-pro/edit | 5 × $0.15 = **$0.75** (4K: $1.50) | **$0.15** (4K: $0.30) | Semantic natural-language edit, mask-free |
| fal flux-2-flex | 5 × (~1 MP in + ~1 MP out) × $0.05 = **$0.50** if both sides billed; $0.25 if single-sided (ESTIMATE — wording ambiguous) | 4.68 MP → rounds to 5 MP ⇒ **$0.25–0.50** (ESTIMATE) | MP rounded up per side |
| OpenAI gpt-image-2 (via fal) | 5 × ($0.011 in + $0.053 med out) ≈ **$0.32**; high: ≈ $1.11 | 1 × ($0.074 in + $0.053–$0.211 out) ≈ **$0.13–0.28** | 1024² tile math: input tokens ≈ 1024·1024/750 ≈ 1398 tok × $8/M = $0.011; output from size×quality table; full-page input 4.68 MP ≈ 9300 tok ≈ $0.074 |
| OpenAI gpt-image-1 (catalog) | 5 × (1398 × $10/M + 4160 × $40/M) ≈ 5 × $0.18 = **$0.90** (UNCERTAIN) | out 1536×1024 high ≈ 6240 tok × $40/M = $0.25 + in ≈ 8320 tok × $10/M = $0.083 ⇒ **$0.33** (UNCERTAIN) | Token counts from widely reproduced OpenAI doc math; OpenAI domains blocked from sandbox |
| Clipdrop cleanup | 5 credits/page | 1 credit/page | Same-res mask + same-res output (no drift); USD unknown — historical ~$0.03–0.10/credit ⇒ $0.05–0.50/page (UNCERTAIN) |

Large-page handling (KŌMA precedent): any segment >1800 px edge is tiled — 1400 px segments, 160 px overlap, ≤2 concurrent, 32 MB remote cap (A4:48; KOMA_AUDIT:26). A 4-tile double-spread at $0.04/tile ≈ **$0.16/page** (BRIA / flux-fill tier) — comfortably inside the $0.50/page policy cap (max 12 tiles = $0.48).

## 5 Budget-defaults & no-double-spend design (spec, no code) — HYPOTHESES/recommendations

**(a) Budget-defaults-ON for S5-003** (recommendation for Phase 13, not a commitment):
- `budgetUsd` default: **$1.00** (instead of null). Justification from the cost model above: at the cheapest verified real per-page cost ($0.04/page — Strategy B on fal BRIA fibo-2 or Replicate flux-fill-dev) $1.00 covers **25 pages**; at Stability Strategy A ($0.25/page) it covers 4 pages; even premium semantic-edit pages ($0.50–0.90) get 1–2 pages before freeze. Worst-case accidental egress is bounded at $1. A $2.00 alternative suits explicit batch runs (50 cheap pages) — keep as a knob, default conservative.
- `maxRequestsPerRun` default: **60** = 12 pages × 5 regions — mirrors the 12-tile / $0.48 ≤ $0.50 page-cap arithmetic of `DEFAULT_INPAINT_BUDGET`.
- Replace the synthetic `perTileUsd: 0.04` with the provider's real per-call price injected from `provider_configs.pricing` (substrate already exists post-P23/PL3-048, `providerRegistry.ts:90-97`); keep `perPageUsd: 0.50`.
- Consent gate: first enable of a production provider must surface provider identity, per-call price, retention policy, and the default budget before any upload (S5-003's consent requirement).
- Fix `spentUsd` per-run reset (runtime.ts:432) by moving the accumulator into the persistent ledger (S5-022).

**(b) Retry / no-double-spend**: **no candidate provider documents billing idempotency keys** in any page I fetched (Stability, Replicate, fal, Clipdrop — checked; OpenAI official docs unreachable; expected NO for all). Partial guarantees providers DO publish: Stability — "You will not be charged for failed generations"; fal — "billed for successfully generated outputs … never charged for server errors or time spent waiting in the queue"; Replicate — "if a run fails, we don't charge you", BUT "if you cancel a run for an official model, you may still be charged … for the time it ran". The residual double-spend vector is **timeout-then-retry** (the server may have succeeded while the client saw a timeout; the gateway currently retries `AI_TIMEOUT`, gateway.ts:139-140). Mitigation spec:
1. Job-state **single-flight**: one in-flight call per (runId, pageId, regionId); a second dispatch while one is pending is rejected locally.
2. Cost ledger row written **BEFORE send** — status `pending`, estimated cost reserved against the budget — and settled **AFTER** with real usage where the provider returns it (Clipdrop `x-credits-consumed` header; Replicate prediction `metrics`; fal per-output billing; server cost already preferred at gateway.ts:199-203).
3. **Cancel-before-send budget re-check** inside the single-flight lock (extends the per-attempt `assertBudget` at gateway.ts:120).
4. On `AI_TIMEOUT` for billable image calls: do NOT auto-retry — mark ledger row `ambiguous` and surface to the user (same philosophy as the no-retry-on-500 lesson, errors.ts:58).
5. Retry classification alignment: only auto-retry where the fetched docs guarantee no charge on failure (Stability failed generations, fal 5xx, Replicate failed runs); treat user-cancel mid-flight as possibly-billed (Replicate) and settle from the response if one arrives.

**(c) Rate-limit table** (from fetched docs): Replicate — create-prediction **600 RPM**; other endpoints 3000 RPM; low-credit throttling (1 req/s, max 6/min when on granted credit without payment method); 429 body `"Request was throttled. Your rate limit resets in ~30s."`. fal — global **concurrency** limit on IN_PROGRESS requests, scaling with credit-purchase history; IN_QUEUE submissions unlimited; requests never rejected for concurrency (numeric default unpublished → UNCERTAIN). Clipdrop — **60 requests/min** per API key (default, raisable on request). Stability — tiers behind sign-in; API-reference error example shows `"rate limit of 150 requests within a 10 second period … timed out for 60 seconds"` (default tier numbers UNCERTAIN). OpenAI/Azure (MS Learn quota table) — gpt-image-1 **9 RPM** (GlobalStandard), gpt-image-1-mini 12 RPM, gpt-image-2 **6 RPM**, gpt-image-2.5 **2 RPM**. Segmind — UNREACHABLE. Gateway's Retry-After-aware exponential backoff (1 s → 2 s, cap 8 s; gateway.ts:151) is compatible with all of these; add a per-provider client-side concurrency semaphore (KŌMA ≤2 precedent).

**(d) Per-run usage recording spec (FR-T5-013)**: the current `UsageRecord` (`src/shared/contracts/ai.ts:211-224`) lacks input hash, params, outputs, cost provenance, and page/region linkage. Spec: add `inputHash` (sha-256 over canonical image bytes + mask bytes + prompt), `params` (redacted JSON), `outputRefs` (artifact ids/paths), `costSource: 'server' | 'tier' | 'estimate'`, `pageId`/`regionId`, `sentAt`/`settledAt` timestamps, `attempt` count — and persist to the **project DB** (reviving the dead `api_usage` fork, S5-017) for per-project cost attribution.

## 6 Open questions

1. Stability per-tier rate limits (sign-in wall) and Clipdrop USD-per-credit (Jasper sales contact) — both need a live probe with a real key in Phase 13.
2. OpenAI-direct gpt-image pricing: LiteLLM and the fal marketplace independently agree on gpt-image-2 token rates ($5/$8/$30 per M) but both are NON-OFFICIAL; needs live probe.
3. fal `flux-2-flex` "both input and output side" MP accounting — T2I example prices a single side; my img2img arithmetic is an ESTIMATE.
4. Whether Replicate still hosts any LaMa-family model at all (all probed slugs 404) — affects the "lama variants" row of the Phase-04 provider landscape.
5. Ledger persistence scope for `spentUsd` (per-run vs per-page vs per-project) — Phase 13 design decision tied to (a)/(b).

## 7 Verdict

The in-tree cost substrate is a sound skeleton — per-attempt budget assert, server-cost precedence, a 12-code error taxonomy, and KŌMA-derived tiling constants (1800/160) — but it runs on **synthetic prices with caps defaulted OFF** (S5-003/S5-022). Live pricing reveals a **10× strategy gap**: whole-page single calls cost $0.04–$0.05 (fal BRIA fibo-2, Replicate flux-fill-dev tier, Stability) versus $0.20–$0.90 for per-region fan-out, and premium semantic editors (nano-banana-pro $0.15/image; OpenAI high-quality ≈ $0.21+/image) are 3–5× the cheap tier again. Recommendation: default budget **$1.00/run + 60 requests/run**, provider-derived per-tile pricing, ledger-before-send with single-flight and no-auto-retry-on-timeout — no provider offers billing idempotency, so client-side discipline is the only real guard against double spend. **BRIA fibo-2/edit ($0.04/call, mask-in, source-dimensions-out, licensed training data) is the strongest cost/fidelity candidate for manga cleanup; Stability erase ($0.05 flat) is the simplest fallback with a documented no-charge-on-failure guarantee.**

---

# P05-D10 — Adversarial review (independent derivation)

**Date:** 2026-11-09 · **Repo:** `/home/z/my-project/fresh-clone-s5` @ `6fa3652`, branch `stage-5/ai-cleaning-redrawing`
**Mode:** read-only audit — zero repo modifications (git status clean after run).

## 1 Method & independence statement

- All conclusions derived from primary sources, fetched/read by me on 2026-11-09:
  - In-repo frozen docs + code at commit `6fa3652` (paths cited inline).
  - Official machine artifacts: `openai/openai-openapi` master `openapi.yaml` (spec version 2.3.0, 4,331,436 B, HTTP 200 via raw.githubusercontent.com); `openai/openai-node` master `src/resources/images.ts` + `CHANGELOG.md`; vendored sharp/libvips inside `node_modules/`.
  - Provider surfaces fetched directly: replicate.com sitemaps + model pages; fal.ai model pages (+ example artifacts); docs.stability.ai `.md` API references; clipdrop.co docs pages; segmind.com sitemap; api.stability.ai endpoint probes.
  - LiteLLM `model_prices_and_context_window.json` — community catalog, used ONLY for pricing provenance, explicitly labeled.
- **Independence:** I never listed or read anything under `/home/z/my-project/phase04-reports/`; no sibling-agent outputs were consulted; every verdict below was derived before the report was drafted.
- OpenAI's own web domains are blocked from this sandbox (per brief) — OpenAI facts come exclusively from the spec YAML and SDK sources above.
- General web search (DDG/Bing/Mojeek/Jina) was blocked or useless from this sandbox; provider discovery therefore used site-native machine artifacts (sitemaps, rendered pages, endpoint probes) — stronger than search snippets, and all fetches are reproducible.

## 2 Attack 1: SPEC-READY verdict + evidence

**What the frozen spec targeted:**
- `docs/pre-layer-3/phase-14/PROVIDER_CAPABILITY_MATRIX.md:9` (row 4): model **`gpt-image-1` (KB)** · `POST /v1/images/edits` · Bearer multipart · image+mask in, image out · pricing "KB ~$0.02–0.19/img" · adapter "SPEC-READY (P14-01)" · test "SO".
- `docs/pre-layer-3/phase-14/CLOUD_PROVIDERS_REPORT.md:8,21,26` — "multipart verified feasible… zero new dependency"; ~5–7 dev-days; "the only hard capability gap (PL3-121)".
- `docs/stage-05/prerequisites-and-dependencies.md:22` — future work includes "multipart, **b64_json/url parsing**" and "per-adapter mask polarity converters".

**Current official artifacts (fetched 2026-11-09):**

- **(a) Model — SHUT DOWN.** `openapi.yaml` `CreateImageEditRequest.model` enum deprecations (lines 48372–48377):
  - "`gpt-image-1`: GPT Image 1 was **shut down on October 23, 2026**. Use gpt-image-2.5-sunburst or gpt-image-2.5-flare instead."
  - "`dall-e-2`: This model was **retired on May 12, 2026**. Use a GPT image model instead."
  - openai-node `ImageModel` JSDoc repeats both (images.ts:454–457; `dall-e-3` also retired 2026-05-12); CHANGELOG line 171: "gpt-image-1 was shut down on October 23, 2026… The documented default for Responses image-generation tools is now `gpt-image-2`."
  - Today is 2026-11-09 → **the frozen target has been dead for 17 days.**
  - Live enum (spec 48359–48370): `gpt-image-1.5`, `gpt-image-2`, `gpt-image-2-2026-04-21`, `gpt-image-2.5-sunburst` (+`-2026-09-08`), `gpt-image-2.5-flare` (+`-2026-09-08`), `gpt-image-2.6-sunburst`, `gpt-image-2.6-flare`, `gpt-image-1-mini`, `chatgpt-image-latest`, (deprecated: `gpt-image-1`, `dall-e-2`).
  - LiteLLM catalog adds deprecation dates **2026-12-01 for `gpt-image-1-mini` AND `gpt-image-1.5`** → even the budget/current-default picks die in 3 weeks; the re-freeze should target the gpt-image-2/2.5/2.6 family.
- **(b) mask — STILL ACCEPTED, semantics UNCHANGED.** Exact wording (spec 48305–48310, verbatim in SDK): "An additional image whose **fully transparent areas (e.g. where alpha is zero) indicate where `image` should be edited**. If there are multiple images provided, the mask will be applied on the first image. Must be a valid PNG file, less than 4MB, and have the same dimensions as `image`." → S5-004/PL3-159's polarity-inversion finding remains valid.
- **(c) response_format / sizes / quality / input formats — CHANGED.**
  - `response_format` is `deprecated: true`: "Legacy response format parameter for retired image models. **Unsupported for GPT image models, which always return base64-encoded images.**" (48441–48452). `Image.url`: "Unsupported for GPT image models" (55108–55113) → the prerequisites doc's "**url parsing**" is stale.
  - Sizes (48408–48440): `256x256`/`512x512` are legacy (dall-e-2-only); gpt-image-2/2.5 accept **arbitrary `WIDTHxHEIGHT`** with both sides divisible by 16, aspect 1:3–3:1, >2560x1440 experimental, max **3840x2160**; standard 1024²/1536x1024/1024x1536 + `auto`.
  - Inputs (48273–48299): up to **16 images**, each `png`/`webp`/`jpg` < **50MB** (dall-e-2 was PNG-only).
  - Quality (48527–48550): `low|medium|high|xhigh|max|auto` (xhigh/max on 2.5; `standard` deprecated "only supported by retired DALL·E models").
  - New optional surface absent from the frozen spec: `stream` + `partial_images` (SSE partial images; stream completion events carry token usage), JSON request body with `image_url`/`file_id` (`EditImageBodyJsonParam`), `input_fidelity`, `background`, `output_format` (png/jpeg/webp/gif/svg) + `output_compression`, `markup` (GPT Image 2.5, "Cannot be combined with mask"), `safety_identifier`, 32,000-char prompt cap.
  - Endpoint retirements: `/images/variations` "retired and no longer available" (410; spec 9942–9946); DALL·E image endpoints return **410 "retired"** (9563–9565).
- **(d) Pricing — TOKEN-BASED, not per-image flat.** `ImagesResponse.usage` = `ImageGenUsage` ("Token usage information for image generation with GPT Image models": input_tokens/output_tokens/total_tokens + details; 88210–88233). LiteLLM (community provenance, fetched 2026-11-09): openai-direct gpt-image-2/2.5/2.6 = $5e-06 per input token; gpt-image-1.5 = $5e-06 in / $1e-05 out; gpt-image-1 per-quality entries ≈ $0.011 (low/1024²)…$0.167 (high/1024²) — i.e., the frozen "~$0.02–0.19/img" was an honest per-image derivation **of the now-dead gpt-image-1's token pricing**. Flat per-image pricing described only the retired DALL·E models.

**VERDICT: REFUTED (as carried).** "SPEC-READY" does not hold TODAY: the targeted model is shut down, the price basis is dead, and `url` response parsing is unsupported. Stale spec fields to re-freeze: model identity; pricing model (token-based, size/quality-dependent); response parsing (b64_json only); sizes/limits (arbitrary ÷16 up to 3840x2160; mask <4MB; image <50MB; ≤16 images); plus the new optional fields above. The **endpoint path and mask semantics survive verbatim** — this is a one-adapter-spec re-freeze, not a redesign.

## 3 Attack 2: cloud-LaMa verdict + evidence

Independently probed (all fetched 2026-11-09):

- **fal.ai — the one TRUE cloud LaMa found.** `https://fal.ai/models/fal-ai/lama` (HTTP 200; title "Lama API on fal"; "Lama API served by fal.ai"):
  - REST endpoint `fal.run/fal-ai/lama` (sync) — plain HTTPS.
  - `InputModel` **requires `image_url` + `mask_image_url`**: "Input image to remove objects from." / "Mask image to remove objects from the input image." (optional `enable_safety_checker`). Explicit MASK input → category (a) true mask-in API.
  - Example artifacts under `.../model_tests/LaMa/` — I fetched `mask_1.png` (256×256, values {0,255}; white region = 7.1% of pixels, a vertical strip covering a bright object on a dark background) → **consistent with the standard LaMa white=hole convention (inference from artifacts; the page itself does not document polarity — labeled)**.
  - Billing: `"billing_unit":"compute seconds"`; anonymous page metadata shows `price:0` — **exact per-second rate is not publicly extractable without an account (labeled: uncertain)**.
- **Replicate — NO discoverable LaMa today.** `sitemap-models.xml` (6,157 model URLs, lastmod 2026-11-08) contains **zero** `lama`/`inpaint` slugs; direct probes of `zsxkib/simple-lama`, `cjbrooks/simple-lama-inpainting`, `lucataco/lama`, `piddamd/simple-lama` → **404**. Mask-in diffusion survives: `black-forest-labs/flux-fill-dev` — mask input "A black-and-white image that describes the part of the image to inpaint. **Black areas will be preserved while white areas will be inpainted**"; image "Can contain alpha mask… if dimensions don't fit within **1440x1440**, it will be scaled down to fit"; pricing `"$0.001525 per second"`, p50 `"$0.018"`, or `"$0.04"` per output image ("or 25 images for $1"). Also `andreasjansson/stable-diffusion-inpainting` (SD 1.x, HTTP 200). The manga-specific `ogkalu/comic-text-and-bubble-remover` slug → **404** (and absent from the sitemap).
- **Stability — documented mask-in, SD 3.5-class (not LaMa).** `docs.stability.ai/api-reference/edit/inpaint.md`: "The 'mask' is provided in one of two ways: 1. Explicitly passing in a separate image via the `mask` parameter 2. Derived from the alpha channel of the `image` parameter"; the mask is "a black and white image that represents, at any pixel, the strength of inpainting based on how dark or light the given pixel is"; "Transparent pixels will be inpainted while opaque pixels will be preserved"; "Flat rate of **5 credits** per successful generation"; output 4 megapixels. `/edit/erase` = mask-based object removal without prompt. Endpoint probes: `POST api.stability.ai/v2beta/stable-image/edit/{inpaint,erase,search-and-replace}` → 401 (routes live; auth required).
- **Clipdrop — mask-in removal, maintenance-flagged.** `clipdrop.co/apis/docs/cleanup` (HTTP 200): endpoint `https://clipdrop-api.co/cleanup/v1`, header `x-api-key`, multipart `image_file` (JPG/PNG ≤16MP/30MB) + `mask_file` (PNG, same resolution, "defining the areas that need to be removed"); "1 successful cleanup API call = 1 credit"; **"Clipdrop is part of Jasper now. For more up to date image models and credits please contact Jasper's team."** The old prompt+mask **inpainting page → 404**; `remove-text` (mask-based) also 1 credit/call.
- **Segmind — diffusion/proprietary only.** Sitemap (2,839 URLs): no lama (all "llama" hits are LLMs); mask-in family = `flux-fill-pro/dev`, `flux-inpaint`, `sdxl-inpaint`, `sd1.5-inpainting`, `focus-inpaint`, `bria-eraser`, `magic-eraser` (+ pixelflow `ai-text-remover-from-images`), each with `/api` and `/pricing` pages.

**VERDICT: SURVIVED-WITH-CORRECTIONS.**
- (a) True mask-in APIs: **yes, ≥5 providers** (OpenAI images/edits; Stability inpaint+erase; fal LaMa; Replicate flux-fill; Clipdrop cleanup; Segmind fill family).
- (b) Prompt-only/whole-image editors also exist (Stability search-and-replace; qwen-edit variants) — separate category, not mask-in.
- (c) Rect/object removal without prompt: Clipdrop cleanup, Stability erase — closest to "text removal" semantics among big vendors.
- **Actual LaMa with explicit mask input: exactly ONE — fal.ai `fal-ai/lama`. AOT: nowhere. Replicate's LaMa (implied by matrix row 11 "flux-fill, lama KB" and the report's "then fal/LaMa" priority) is gone today.**
- **Quality story for manga line art is NOT credible per current source evidence:** no provider documents any line-art/screentone quality claim; the repo's own evidence (`docs/pre-layer-3/phase-18/PERCEPTION_PARITY_REPORT.md:23`: flat-fill MAE 114/92 on screentone/detailed art; "cv2-NS smears 103 → need lama-class or cloud") says diffusion-class inpainting is the weaker-for-line-art mainstream. Corrected narrative: "LaMa exists on fal.ai (no documented line-art quality, no public price); diffusion mask-in is everywhere; AOT is cloud-absent."

## 4 Attack 3: FR-T5-008 verdict + evidence

FR-T5-008 (`docs/stage-05/requirements-freeze.md:53`): "solid/sampled/gradient fill, local color correction, alpha compositing, edge blending, basic clone, masked blending, region crop, patching; deterministic; zero network."

- Stack: `package.json:31` `"sharp": "^0.35.5"`; installed 0.35.5; vendored **libvips 8.18.7** (`@img/sharp-libvips-linux-x64` 1.3.4, `libvips-cpp.so.8.18.7`).
- sharp 0.35.5 API surface (`node_modules/sharp/lib/index.d.ts`): affine, bandbool, blur, boolean, clahe, clone, composite, convolve, ensureAlpha, extract, extractChannel, flatten, gamma, joinChannel, linear, median, modulate, negate, normalise, recomb, removeAlpha, resize, rotate, sharpen, stats, threshold, tint, trim.
- **Binary probe of the vendored libvips for `vips_inpaint`/`VipsInpaint`/`vips_heal`/`VipsHeal`: ZERO occurrences** (control probe found `VipsComposite`/`vips_median`/`VipsSmartcrop` → method is sound). **No healing/inpaint op exists at either the sharp or vendored-libvips level.**
- Cleanly implementable with sharp primitives:
  - solid fill → composite a solid buffer; sampled fill → median sampling already exists in-repo (`maskOps.ts:329-382` `analyzeFlatFill`) then composite;
  - alpha compositing & masked blending → `composite` (+ mask channel);
  - region crop → `extract`; basic clone → `extract` + `composite` at offset (no texture-aware source search — honest for "basic");
  - patching → `extract` + `resize` + `composite`.
- Approximation-tier only (documented limitation needed): local color correction → `linear`/`modulate`/`tint`/`clahe` + masked composite; edge blending → mask feather (blur) + `over` composite.
- **NOT cleanly implementable:** (1) content-aware/healing-style fill — no primitive at either layer; (2) texture-preserving exemplar clone (PatchMatch-class) — a hand-rolled research-grade JS implementation, not a primitive; (3) gradient fill as gradient-aware reconstruction — no gradient-fitting primitive; only manual JS interpolation (deterministic but hand-rolled).
- The repo already concedes this ceiling in-tree: `docs/pre-layer-3/phase-18/PERCEPTION_PARITY_REPORT.md:23` (traditional fill fails on screentone/detailed art; "need lama-class or cloud"); `maskOps.ts:5` confirms the zero-network invariant ("traditional paths never call any API").

**VERDICT: SURVIVED-WITH-CORRECTIONS.** "Fully implementable" overstates. The corrected wording proposed in the brief is right and should be adopted verbatim: "implementable with documented limitations — flat/sampled/gradient/clone/blend yes (gradient via manual JS); healing-quality synthesis no — that's cloud territory." Sharp's `median`/`blur`/`convolve` additionally allow a deterministic *smear-tier* between flat-fill and healing (the repo's own "cv2-NS smears" tier) which FR-T5-008 could name explicitly rather than implying synthesis.

## 5 Spot-checks (commit 6fa3652)

1. `src/main/services/ai/providers/mock.ts:59-63` — **MATCH.** `:61` `const data = req.image.data ?? new Uint8Array([0]);` → `:62` returns `image: data` **unchanged** with `warnings: ['نتيجة وهمية — لم يتم تنظيف فعلي']` — identity passthrough + explicit fake-result warning.
2. `src/main/services/editor/maskOps.ts:295-307` — **MATCH.** `maskToPng` writes RGB=255 (`:300-302`) with `rgba[i * 4 + 3] = m.data[i]!` (`:303`) → alpha=255 ⟺ in-mask ⟺ repaint; still inverted vs OpenAI alpha=0=edit (§2b).
3. `src/main/services/settings/settingsService.ts:8-9` — **MATCH.** `budgetUsd: null,` (`:8`) and `maxRequestsPerRun: null,` (`:9`) — budget defaults to null (NFR-T5-003's premise confirmed).
4. `src/main/services/ai/providers/openaiCompat.ts` "(commented images-edits block)" — **MISMATCH.** All 267 lines read: **no commented images-edits block exists in this file**; repo-wide `src/` grep for `images/edits` = 0 hits. The commented `images-edits` mention actually lives at `src/main/services/ai/providerRegistry.ts:40` (inside KIND_LABELS: "// L2 (documented in the capability matrix): gemini, google-vision, mistral-ocr, ms-translator, images-edits"). Re-point the citation.

## 6 New findings (independent derivation)

1. **`gpt-image-1-mini` and `gpt-image-1.5` carry deprecation date 2026-12-01** (LiteLLM catalog) — any adapter or `inpaintPolicy` cost table pinned to the "mini/budget" or 1.5 models dies in 3 weeks; re-freeze should default to gpt-image-2/2.5/2.6 (openai-node CHANGELOG: Responses image-tool default is now gpt-image-2).
2. **The mask-polarity zoo is wider than PL3-159 records** — OpenAI alpha=0=edit; Stability BW-mask white=inpainted (grayscale = strength) *or* alpha-derived (transparent = inpainted); Replicate flux-fill white=inpaint/black=preserve **with a 1440x1440 cap that silently downscales larger inputs**. Zenith's `planInpaintTiles` `maxSide=1800` (`maskOps.ts:393`) exceeds flux-fill's cap — per-provider size caps must join the adapter contract; the planned ALPHA0_EDITS/WHITE_EDITS/NONE converter set is validated as necessary.
3. **Multi-image (≤16), JSON-body (`image_url`/`file_id`), streaming partial images, `input_fidelity`, and `markup` (mutually exclusive with mask) now exist on /images/edits** — the planned single-image-multipart adapter is the legacy path; reference-image inputs could materially help bubble-border preservation.
4. **Clipdrop is Jasper-owned with a "contact Jasper" notice; its prompt+mask inpainting page is 404 while mask-only `cleanup/v1` survives (1 credit/call)** — an unstudied prompt-free mask-removal candidate. Conversely **Replicate's LaMa and comic-text/bubble-remover models are gone** (404s + absent from the 6,157-URL sitemap) — matrix row 11 ("flux-fill, lama KB") is half-stale: flux-fill yes, lama no.
5. **sharp 0.35.5 vendors libvips 8.18.7 with no inpaint/heal op (binary-probe evidence)**, while `median`/`blur`/`convolve`/`clahe` enable a deterministic smear-tier between flat-fill and healing — FR-T5-008 could name that tier explicitly; `analyzeFlatFill`'s ¬mask background sampling (`maskOps.ts:357-366`) is the right T1 fast path and needs only an applier (in-tree phase-18 design already says so).

## 7 Overall verdict

- **Attack 1 — REFUTED (as carried):** phase-14's "SPEC-READY" is stale as of 2026-10-23 (gpt-image-1 shut down; dall-e-2/3 retired 2026-05-12; `/images/variations` 410; `response_format`/`url` deprecated). Endpoint + mask semantics survive verbatim → re-freeze the adapter spec (model, token-based pricing, b64_json-only responses, new sizes/limits/fields) BEFORE Phase-10 implementation or costing.
- **Attack 2 — SURVIVED-WITH-CORRECTIONS:** mask-based cloud inpainting via documented HTTPS APIs is real and plural; **actual LaMa exists in exactly one place (fal.ai `fal-ai/lama`, price not anonymously verifiable)**; AOT nowhere; Replicate's LaMa gone; no provider documents line-art quality — SD/FLUX diffusion inpainting remains the only mainstream (weaker-for-line-art) option.
- **Attack 3 — SURVIVED-WITH-CORRECTIONS:** adopt "implementable with documented limitations" (gradient fill = manual JS; local color/edge blending = approximation-tier; healing-quality synthesis = cloud territory). In-repo phase-18 evidence already concedes the screentone ceiling.
- **Spot-checks: 3 MATCH, 1 MISMATCH** (the "commented images-edits block" lives in `providerRegistry.ts:40`, not `openaiCompat.ts`).
- Net: no finding invalidates the stage architecture — the gateway/adapter/mask-normalization design is *more* validated than before (three live mask conventions confirmed) — but the phase-14 carry-over requires an immediate factual refresh before any images-edits adapter is specced or costed.

---

