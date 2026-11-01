# PHASE 16 — BT↔Zenith Feature-by-Feature EDITOR PARITY MATRIX (P16-09 master deliverable)

- **BT pin:** 7fe9979 v1.5.20 (`/home/z/my-project/reference/BallonsTranslator`, READ-ONLY). Evidence: `docs/pre-layer-3/ballons/*` (P15) + `/tmp/p15/*`.
- **Zenith pin:** df0d4c6 (`/home/z/my-project/zenith-repo`, READ-ONLY). Evidence: phase reports 04/08/09/10/11/12/15, `DEFECT_REGISTRY.md` (PL3-xxx), live source re-verification (this agent).
- **Method:** every BT row cites `file:class/function` from P15 forensics; every Zenith row cites `file:line` re-verified at df0d4c6 or a registry/test ID. Status discipline (user's rule):
  - **FULL-PARITY** — Zenith has LIVE TEST evidence (phases 04/08/09/10/12) covering the exact claim.
  - **PARTIAL-PARITY** — engine/path exists but unwired, scoped, or with non-fatal defects.
  - **BROKEN** — present but fails (registry PL3-ID cited).
  - **MISSING** — no Zenith equivalent at all.
  - **NEEDS-EVIDENCE** — exists but headless sandbox cannot GUI-test; no live test coverage.
  - **NOT-APPLICABLE** — BT has no such feature (Zenith-only).
- **Arabic-compat (AR):** ✓ = Arabic verified/benign · ✗ = Arabic-impairing · — = n/a.

---

## THE MATRIX (55 rows)

### A. Canvas & Viewport

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| A1 | Page navigation (list + prev/next, PageUp/Down, A/D keys) | mainwindow.py:279 pageList; setupShortcuts mw.py:1031-1036 | Prev/Next toolbar buttons + page counter | EditorWorkspace.tsx:66-85 (no keyboard page keys) | NEEDS-EVIDENCE | ✓ | Add A/D + PageUp/PageDown bindings |
| A2 | Zoom (Ctrl+wheel, Ctrl+±) & pan & fit | canvas.py:79 CustomGV wheel zoom; mw.py:1030 Ctrl+± | +/- keys, zoom/fit buttons, scrollbar pan | EditorWorkspace.tsx:27-30,58-63,90 | NEEDS-EVIDENCE | ✓ | Add Ctrl+wheel zoom + middle-drag pan |
| A3 | Single block selection w/ primary anchor | canvas.py:1288 `_primary_selected_text_item`; item.py:170 TextBlkItem | Click-to-select single layer | store.ts:56 selectLayer; EditorWorkspace.tsx:131-134 | NEEDS-EVIDENCE | ✓ | Add hover outline + keyboard Tab cycling |
| A4 | Rubber-band multi-select (+ grid-handle targets) | canvas.py:1541 `_begin_rubber_band`, 1588 `_select_scene_items_in_rect` | NONE (single-selection only) | store.ts (no multi-select state) | MISSING | — | Shift-click + rubber-band in store |
| A5 | Original/editing-layer opacity sliders | mainwindow.py BottomBar sliders (setupUi 250-396) | NONE | — | MISSING | — | Two range inputs over `<img>` opacity |
| A6 | Dark mode + 8 UI locales (no Arabic) | mainwindowbars.py:338-392 View menu | ar/en toggle only; ~40 hardcoded AR strings break EN | store.ts setLocale; PL3-046 | PARTIAL | ✓(AR-only) | Complete i18n extraction; Arabic = Zenith-only edge |

### B. Text Block Creation & Editing

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| B1 | Create text block (right-drag rect / RectTool) | canvas.py:1325/1451 `end_create_textblock` → manager.py | Dbl-click canvas / "+ text layer" button (fixed default box, no drag-size) | EditorWorkspace.tsx:86-88,95-100; store.ts:52 addTextLayer; upsert live P09-07 (1.0ms) | PARTIAL | ✓ | Drag-to-size creation rect |
| B2 | Edit text content (typed into block) | QGraphicsTextItem + TransPairWidget sync (editing/manager.py:367) | Side-panel textarea + per-keystroke auto-persist | PropertiesPanel.tsx:26-31; store.ts:69-73 persistPage; live 0.74ms/keystroke P09-07; storm+silent drops PL3-111 | PARTIAL | ✓ | Debounced persist + error surfacing |
| B3 | In-canvas caret / text selection / IME | text_engine/item.py:244 inputMethodEvent; 356-424 vertical cursor | NONE (no in-canvas editing; textarea only) | EditorWorkspace.tsx (no contenteditable) | MISSING | ✗(no IME) | contenteditable overlay per block |
| B4 | Per-span rich text (bold/italic/underline/size/family spans, HTML persistence) | TextBlock.rich_text + QTextCharFormat; annotations.py:3008 | NONE — block-level style only; bold = preview-only lie; italic/underline dead fields | PL3-100 (bold ignored in export); P09-08 (italic, letterSpacing, outlineColor/Width DEAD) | MISSING | ✗ | Persist spans; wire export to spans |
| B5 | Font family selection (system+completion) | formatting/panel.py:674 font combo | 5-font dropdown — cosmetic; export hardcodes NotoNaskhArabic | PropertiesPanel.tsx:5,35; PL3-010 (ipc.ts:154, runtime.ts:365, exportService.ts:82) | BROKEN | ✗ | Load real font list from fontsDir; honor choice in typeset+export |
| B6 | Font size + line/letter spacing controls (dual-mode) | panel.py:465/508 size, 906 line spacing, 958 letter spacing | Size number-input works (live E2E P09-10); lineHeight engine-measured P08-07; letterSpacing dead; fontSize 0/NaN persistable; typeset rewrites 13-key hardcoded style | PropertiesPanel.tsx:46-51; PL3-115; P09-08 style clobber | PARTIAL | ✓ | Validate size; preserve user style on typeset |
| B7 | Alignment L/C/R per block | formatting/panel.py:129 AlignmentBtnGroup | start/center/end select; RTL flush-right verified in export Δ2px; LTR preview align-map wrong | PropertiesPanel.tsx:54-59; P12-05 live; PL3-100 axis 5 | PARTIAL | ✓ | Fix LTR map; expose per-block vertical align |
| B8 | Text color picker | formatting/panel.py color pickers | `<input type=color>`; export fill path not pixel-tested for block color | PropertiesPanel.tsx:63 | NEEDS-EVIDENCE | ✓ | Add color to export pixel regression |

### C. Transforms

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| C1 | Move block (mouse drag + arrow keys) | MoveBlkItemsCommand (commands.py:280), MoveByKeyCommand:326 | Arrow-key nudge ±8px ONLY — no drag | EditorWorkspace.tsx:31-38; store.ts:54; P09-10 "transform (nudge only)" | PARTIAL | ✓ | onMouseDown drag with bbox live update |
| C2 | Resize (8 handles w/ per-handle cursors) | shape_control.py:307 TextBlkShapeControl + ReshapeItemCommand:423 | NONE | — | MISSING | — | 8-handle overlay; persist bbox via layer patch |
| C3 | Free rotation (angle label) + projective/bend/sine/grid warps + squeeze/auto-layout/reset-angle | shape_control.py:914/923 rotate; transforms/* (registry.py, mapping.py 721 ln, numba grid); commands.py:480-531 | NONE (no angle field, no warp engine) | — (PL3-116 documents gap) | MISSING | — | Rotation first (θ in layer bbox); warps later |

### D. Typography Engine

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| D1 | Arabic glyph shaping (positional forms, lam-alef, mark anchoring) | Qt-native QTextLayout/HarfBuzz (rendering/glyph.py:33-45; architecture-ui-textengine.md §3) | HarfBuzz WASM shaping core — positional forms 27/27, lam-alef rlig ×4, GPOS marks 48/51 geometrically verified vs Chromium | shaping.ts; LIVE: P08-01/02/07 + shaping.test.ts ×4 replayed phase 04 | **FULL-PARITY** | ✓ | Add features param + VF axes (PL3-102) |
| D2 | Full UAX#9 bidi (Qt internal) | QTextDocument/QTextLayout bidi; horizontal_layout.py:297,339 | bidi-lite: 11/12 strict UAX#9, 27/33 vs Chromium; ٫٬ classed R → "٣٫١٤" reads 14.3; line-initial neutrals swallow parens; ، ٪ misclassed; W2/AN missing | bidi.ts:12-111; LIVE: P08-03/04/05; PL3-092/093/096/097 | PARTIAL | ✗ | Vendor bidi-js or full W-rules (spec ready, P08 §4) |
| D3 | Auto font-size (area+width driven) + width-accurate measurement + overflow clipping | SceneTextManager.layout_textblk manager.py:877; calculate_line_spacing layout.py:349 | AutoFit fits() width-blind (fs33 where fs8-10 fit); mixed-dir measure in ONE buffer (+7.06% width, wrong forms); overflow unclipped / spills wrong side RTL | layout.ts:108-111; LIVE: P08-05 gid comparison, P08-06 box probes; PL3-094/095/099 | BROKEN | ✗ | fits() per-line width check + clip path + per-run shaping |
| D4 | Word wrap & line breaking (CJK-aware, vertical-capable) | SceneTextLayout + horizontal/vertical_layout.py | Wrap works (line-final punct visual-left correct); newline destroyed in export wrap; multi-space/tab/NBSP collapsed | LIVE P08-06 wrap probes; PL3-114 (newline), PL3-104 (whitespace) | PARTIAL | ✓ | Preserve \n + whitespace in export wrap |
| D5 | Vertical text layout (JP, tate-chu-yoko, ruby) | vertical_layout.py:332 (617 LOC); tate_chu_yoko.py:15 | NONE | PL3-104 | MISSING | — | Out of scope until CJK fonts exist (D6) |
| D6 | Font fallback chain (any script renders) | Qt automatic fallback runs (glyph.py) | NONE — CJK/Greek/Cyrillic/emoji = visible tofu (manga source is Japanese!) | PL3-098 (cmap probe: CJK 0/20992); SansArabic bundled but identical | MISSING | ✗ | Bundle Noto Sans JP + per-run fallback in shape() |
| D7 | WYSIWYG: preview IS export engine | QGraphicsScene.render scale 1.0 (render_result_img) — by construction | Preview = DOM/Chromium shaping; export = HarfBuzz+bundle fonts; 7 measured divergence axes (font +15%, autofit absent in preview, bbox source layer-vs-region…) | PL3-004, PL3-100 (7 axes), PL3-101 (nudge moves preview not export) | BROKEN | ✗ | previewRasterize IPC reusing rasterizeTextLayer (spec P08 §4.4) |

### E. Effects

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| E1 | Effects stack: outline/stroke, shadow (drop/long/inner), glow, hollow — movable cards | effects/renderer.py:157 TextEffectRenderer (5022 ln, 176 methods) | 5-kind engine, ORPHANED (zero UI/IPC) — shadow/glow/outline/hollow pixel-verified real render (ring 1808 px, halo 5-11px); w=0/hollow-only → blank text; esc() identity = SVG injection CONFIRMED (95% canvas control) | effects.ts (216 ln); PL3-002 orphan, PL3-030, PL3-108; LIVE: P09-03 real-render | PARTIAL | ✓ | Wire validateEffectStack + real esc(); expose 5 kinds in PropertiesPanel |
| E2 | Gradient paint + interactive gradient editor | effects cards; gradient_editor.py | Gradient renders SOLID (objectBoundingBox + Y-flip) | effects.ts; PL3-107 (only ever mock-tested pre-P09) | BROKEN | ✗ | Fix units/flip; add golden render test |
| E3 | Filter plugins (noise, grain, gaussian_blur, bloom, glitch, ink_brush) + alpha-mask eraser on text | effects/filters/* FILTER_META registry:338; alpha_mask.py + SetTextAlphaMaskCommand:232 | NONE | — | MISSING | — | Filter pipeline post-shape; eraser = alpha channel editor |

### F. Mask & Cleanup (editor-side)

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| F1 | Manual mask tools: pen (wheel-scale, Ctrl-accumulate), eraser (restore original), magic wand (tol 32, ±range, 3 fill modes, hover preview), rect (canny_flood + dilate slider), shape-fill | drawingpanel.py; image_edit.py:98 StrokeImgItem; canvas.py wand hover | Engine breadth EXCEEDS BT (brush B+, wand A− pixel-exact, rect A, ellipse B, lasso/polygon/invert BT lacks) — 100% ORPHANED: no mask-write IPC, no UI | maskOps.ts; PL3-002/078; LIVE: P10-01/02; crashes PL3-123 | PARTIAL | ✓ | upsertMask IPC + DrawingPanel equivalent (spec PL3-129) |
| F2 | Mask dilate post-process (cv2.dilate slider) | drawingpanel.py:651 post_process_mask | morphBox catastrophically broken: dilate(1px)→full mask; erode(full 4000×2400)→4px | maskOps.ts; PL3-117 (shipped test asserts only ≤) | BROKEN | ✓ | Rewrite window min/max; monotonicity test |
| F3 | Mask persistence (grayscale PNG per page, mask/ sidecar) | proj_imgtrans.py save; 4 sidecar dirs | masks table read-only; NO write API anywhere | PL3-078; PL3-129 spec ready (polygon-JSON + gray-PNG BLOB) | MISSING | ✓ | Implement PL3-129 spec |
| F4 | Inpaint execution: 7 engines (opencv-tela/patchmatch/aot/lama_mpe/lama_large_512px/flux2-klein/LLMInpaint-cloud) + flat-fill fast path | inpaint/*; inpaint_llm.py | Cleanup capability = ZERO today: mock = identity (sha-equal), openaiCompat throws, local = analysis-only; cleanup ungated on partial OCR (destroys art, PL3-118); mask = bbox only (PL3-119); inpaintPolicy dead code (PL3-085) | PL3-121/118/119/085; LIVE: P10-06/08/09 | MISSING | ✓ | ImageEditProvider spec (P10-08) → Phase 13/20 |
| F5 | check_need_inpaint (flat-bg std<7/10 → median fill, no model) | inpaint/base.py; textblock_mask.py extract_ballon_mask | analyzeFlatFill NOT-ready (6.4s, 3 sorts of 5.2M); inpaintPolicy.decideInpaint dead (tests only) | maskOps/regionOps; P10-01; PL3-085 | PARTIAL | ✓ | Optimize flatfill; wire decideInpaint into pipeline |

### G. Undo / Search / History

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| G1 | Undo/redo: 3 QUndoStacks + 28 command classes (text, strokes, inpaint, transforms, effects, paste, rearrange…) | drawing_commands.py; editing/commands.py ×20; editing/manager.py ×5 | CommandStack 5 kinds; 200 consecutive redos live-proven; 7-cmd round-trip symmetry passes; openPage wipes stack; no coalescing; 200-cap silent | commandStack.ts (95 ln); store.ts:315-334; LIVE: P09-05; PL3-040 residuals | PARTIAL | ✓ | Command per gesture kind; stack survives page switch |
| G2 | Clean-state save accounting (undo→unsaved indicator) | canvas.py:1877 `_update_history_save_state` | history table PERSISTED-BUT-INERT: zero readers; historyApply = empty stub; undo-after-restart impossible | ipc.ts:318-321; PL3-089 | BROKEN | ✓ | Implement historyApply or drop table (ADR-0007 false) |
| G3 | Find & replace, page scope (case/word/regex, replace one/all) | page_search_widget.py:184 (Ctrl+F) | planFindReplace engine (page/chapter/project scopes) — ORPHANED + 4 live-proven bugs: `$&` leak, capitalize CORRUPTS Arabic (prepends alef), lossy txt round-trip, ReDoS 5.9s freeze | textOps.ts:54,173; PL3-109; LIVE: P09-02 | PARTIAL | ✗ | Fix 4 bugs, then wire Ctrl+F panel |
| G4 | Global search & replace across project + jump-to-page | global_search_widget.py:294 (Ctrl+G); GlobalReplaceThead | NONE | — | MISSING | ✓ | Reuse planFindReplace scope:'project' + results list |

### H. Persistence & Project Management

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| H1 | Project save/reopen round-trip; ATOMIC save (.tmp + os.replace + optional .backup) | proj_imgtrans.py:1004 save | Round-trip works (roundtrip + editing-only-flow integration tests; live S1-S8 P09-07); SQLite, ZERO transactions → torn writes proven (kill -9) but txn fix also proven | projectService.ts; tests/integration/project-roundtrip.test.ts; PL3-035/081 | PARTIAL | ✓ | Wrap pageUpdateState in txn (fix already proven P07-03) |
| H2 | Delete persistence (blocks/layers/regions/pages) | DeleteBlkItemsCommand; JSON rewrite | pageUpdateState upsert-ONLY: deleted blocks+layers RESURRECT on reopen (live); deleteTextBlock 0 callers | ipc.ts:239-255; projectService.ts:328; PL3-026/078; LIVE: P04-06 | BROKEN | ✓ | Delete-diff in pageUpdateState or delete APIs |
| H3 | Page add/delete/reorder (folder-driven: add images, reveal-in-explorer; no in-app delete) | proj_imgtrans.py load/openDir; PageListView ctx menu | NONE: no page/chapter add/delete/reorder IPC or UI (pages born only via image import (unwired) / textImport) | PL3-078; IPC surface ipc.ts:166-442 has no page CRUD | MISSING | ✓ | pageAdd/pageDelete/pageReorder IPC + PagesPanel |
| H4 | Backup (.backup JSON) / restore | proj_imgtrans.py save | projectBackup zip works BUT >64MB silent skip, non-atomic (torn db = unopenable), no WAL checkpoint; projectRestore channel registered but NOT in preload (dead) | projectService.ts:496-507; PL3-084/009; PL3-067 chain | PARTIAL | ✓ | temp+rename, checkpoint, expose restore, size toast |
| H5 | Single-writer safety n/a (all edits on GUI thread); editor lock during pipeline | modal progress + page-tagged failure dialog (ImgtransThread) | NO editor lock during pipeline (both clobber paths proven); stale-snapshot typeset clobber live-proven; no optimistic versioning; no page:updated event | runtime.ts:414-426; store.ts:69-73; PL3-077/110/039 | BROKEN | ✓ | version column + job-state gate in store mutators |

### I. Import / Export (editor-adjacent)

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| I1 | Open image folder / multi-image project (zip/cbz/psd too) | mainwindow.py OpenProj; io_thread.py ImportThread | ImportService engine 7/10 (png/jpg/webp/zip/cbz/psd, caps, traversal guards) but NOT WIRED: no IPC channel, no renderer UI | importService.ts; PL3-001; phase-11 report; bomb PL3-130; wiring spec PL3-138 | PARTIAL | ✓ | Ship PL3-138 wiring spec (dialog+progress+cancel) |
| I2 | Import translation TXT/MD | mainwindowbars.py:119-177 Import from Doc | textImport (JSON entries) wired end-to-end; off-by-one page index (0- and 1-based both accepted, lands one page early); txt/md importers orphan engines | ipc.ts:256-295; PropertiesPanel.tsx:84-95; PL3-079; textOps.ts:141 | PARTIAL | ✓ | Fix off-by-one; expose txt/md formats |
| I3 | Typeset image export fidelity (WYSIWYG render) | Canvas.render_result_img scale 1.0 | Per-layer geometry fidelity LIVE-VERIFIED across ALL formats: Δ≤3px, RTL flush-right 2px, autofit faithful 36→35; PNG ink Δ2px + AA ramp + alpha; PDF bit-exact vs PNG (0.46/255); PSD layer raster bit-exact; 5/5 export tests green ×3 replays | exportService.ts; LIVE: P12-05 pixel forensics + phase-04 replay | **FULL-PARITY** | ✓ | Add multi-layer z-order pinning (see I4) |
| I4 | Deterministic composite & z-order (scene order) | QGraphicsScene z-order deterministic | Z-order UNDEFINED in export (no ORDER BY; 4 orderings across app; order=10+len collisions); multi-chapter numbering collision (ch2 overwrites ch1); PSD composite 100% black | PL3-112/142/140/148; LIVE: P12-02/05/08 | BROKEN | ✗ | ORDER BY layer.order + per-chapter numbering + composite fix (proven) |
| I5 | Export quality controls (webp lossless>100, jxl effort, quality params) | io_utils.imwrite + quality params | JPG works but q92 HARDCODED, 4:2:0 red desat ~35%, transparent→black flatten; zero user options | PL3-143; LIVE: P12-02/05 (PSNR 29.4dB) | PARTIAL | ✓ | Quality/DPI/scale/matte options in export dialog |
| I6 | (BT N/A) — BT uses Photoshop bridge instead | ps_bridge_dialog.py JSX round-trip | Layered PSD export attempt: composite black (psd.imageData never passed — shipped evidence PSD is black too); >30000px crash; text layers rasterized | PL3-140/141; LIVE: P12-01/05, 3 independent parsers | BROKEN | ✓ | Apply proven fix `psd.imageData = composite(spec)` |
| I7 | DOCX export (bubcuts+metadata), TXT/MD source+translation | proj_imgtrans.py:1166 dump_doc, 1207 dump_txt | exportTextsTxt/Json engines ORPHANED (no UI/IPC); no DOCX at all | textOps.ts:130/160; PL3-002 | PARTIAL | ✓ | Wire exporters + add DOCX (BT feature) |
| I8 | webp/jxl/bmp output formats | io_utils.imwrite | NONE (webp animated import conflicting; export absent) | PL3-135/139 | MISSING | — | sharp format list + options per I5 |

### J. Pipeline / Agent / LLM Context (editor integration)

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| J1 | Run pipeline (F5) w/ progress, page-tagged failure dialog, stop | module_manager.py:741 ImgtransThread; RunPipelineDialog | pipelineRun + jobs:progress exist BUT editing step parks unconditionally → run() never returns; renderer never calls pipelineControl; stop() lies; restart-only recovery | runtime.ts:194-195; orchestrator.ts:173-175; PL3-025; LIVE: P04-08 5 probes | BROKEN | ✓(Arabic NLU rigid PL3-052) | Autonomy config + renderer resume/cancel wiring |
| J2 | Per-block context menu: translate / OCR / OCR+translate / inpaint / retranslate selection (run_blktrans modes −1..3) | canvas.py:1693-1767 ctx menu; module_manager.py:2146 | NONE (no per-block action surface; only whole-pipeline) | — | MISSING | ✓ | Selection-scoped pipeline step trigger |
| J3 | LLM context editor dock (editable rolling memory + page summaries, persisted) | llm_context_editor.py:76 LLMContextEditor(QSplitter) | NONE — contextEngine engine orphaned (tests only); agent context not user-visible/editable | translation/contextEngine.ts; PL3-002 | MISSING | ✓(Arabic-first) | Context drawer editing agent memory table |
| J4 | (BT has no agent) | — | Agent command center: 20 intents, 12 parse-only; lock/unlock-region REAL (SQL UPDATE); wrong-region lock bug; agent state UI | zenithAgent.ts; PL3-017/122/033; LIVE: P10-05 | NOT-APPLICABLE | ✗(PL3-122 lies in Arabic) | Fix regionId extraction; execute 7 stub intents |

### K. Shortcuts & Clipboard

| # | BT Feature | BT Evidence | Zenith Equivalent | Zenith Evidence | Status | AR | Proposed improvement |
|---|---|---|---|---|---|---|---|
| K1 | ~25 shortcuts: Ctrl+Z/Y, Ctrl+F/G, Ctrl+B/I/U/Q, Ctrl+D, Ctrl+A, Ctrl+C/V, A/D/PageUp/Down, W, P, T, H/R/J/B, F5, Ctrl+O, Ctrl+Shift+M/P, Esc, Space, Delete | mw.py:1003-1078 setupShortcuts; mainwindowbars.py | 7 bindings: Ctrl+Z/Y, +/−, arrows (nudge), Delete; Ctrl+Shift+Z fires UNDO; 7 menu:* accelerators dead (zero listeners) | EditorWorkspace.tsx:15-45; PL3-113/034 | PARTIAL | ✓ | shiftKey check + shortcut registry table |
| K2 | Block clipboard: copy/paste source & translation, multi-paste across blocks, capitalize (Ctrl+Q) | canvas.py:778 keyPressEvent; MultiPasteCommand:890; CapitalizeTextItemsCommand:811 | NONE (no clipboard layer ops; transformCase corrupts Arabic) | PL3-109 | MISSING | ✗ | Clipboard buffer in store; fix capitalize first |

---

## TALLY (55 rows; 54 comparable after 1 NOT-APPLICABLE)

| Status | Count | % of 54 | Rows |
|---|---|---|---|
| **FULL-PARITY** | **2** | **3.7%** | D1 Arabic shaping, I3 per-layer export fidelity |
| PARTIAL-PARITY | 20 | 37.0% | A6, B1, B2, B6, B7, C1, D2, D4, E1, F1, F5, G1, G3, H1, H4, I1, I2, I5, I7, K1 |
| MISSING | 17 | 31.5% | A4, A5, B3, B4, C2, C3, D5, D6, E3, F3, F4, G4, H3, I8, J2, J3, K2 |
| BROKEN | 11 | 20.4% | B5, D3, D7, E2, F2, G2, H2, H5, I4, I6, J1 |
| NEEDS-EVIDENCE | 4 | 7.4% | A1, A2, A3, B8 |
| NOT-APPLICABLE | 1 | — | J4 |

**Honest parity: 2/54 = 3.7% FULL-PARITY.** Functional-partial-or-better: 22/54 = 40.7%. Missing+broken: 28/54 = 51.9%. (No row was promoted to FULL without live test evidence; the two FULL rows cite P08 live shaping experiments and P12-05 independent pixel forensics + phase-04 replay.)

## Notable rows
- **Only 2 FULL-PARITY rows** — both deep-engine (HarfBuzz shaping core; per-layer export geometry). Every user-facing editing surface is PARTIAL or worse.
- **11 BROKEN rows**, of which 5 are data-loss-class: H2 (deletes resurrect), H5 (stale clobber), I4 (z-order/collision/black composite), J1 (pipeline deadlock), D3 (autofit overflow).
- **Biggest single parity chasm:** C2/C3 (8-handle resize, rotation, warps) + B3/B4 (in-canvas rich editing) — BT's entire direct-manipulation editing model absent; Zenith = panel-form editor with nudge.
- **Inverted parity:** F1 mask tools (Zenith engine superset, zero wiring) and I6 PSD (BT has none; Zenith's is broken) — Zenith builds capabilities BT lacks but can't reach them from the UI.
- **Arabic:** 12 rows carry ✗ AR impact (bidi digits, autofit, WYSIWYG, fonts, rich text, capitalize, agent lock) despite Arabic-first positioning.

## Status-discipline notes
- P09-10 assessed 8/22 editing capabilities as full-E2E, but pure-GUI behaviors (A1-A3, B8) have no automatable test in a headless sandbox → held at NEEDS-EVIDENCE per user's rule, not promoted.
- Rows citing "LIVE:" were proven by runtime probes in phases 04/07/08/09/10/12 (177/177 suite replayed 3× in phase 04).
- Sibling P16-01…P16-08 outputs were not yet present in /tmp/p16 at build time; this matrix consolidates directly from the canonical phase reports, the defect registry, and independent source re-verification at df0d4c6 — it is therefore self-contained.
