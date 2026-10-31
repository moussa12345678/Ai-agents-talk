# Subagent Report A2 — Architecture Agent

> تقرير وكيل التحليل A2. النطاق: الهندسة المعمارية للمستودعات الثلاثة. للقراءة فقط.
> أُنتج أثناء تحليل Layer 1 بتاريخ 2026-11-01. النص الأصلي بالإنجليزية كما سلّمه الوكيل.

Analysis of 3 reference repos at pinned commits. All claims cite repo-relative paths; tagged [VERIFIED] (code read), [DOC-ONLY] (docs read), or [MISSING] (not found).

---

## 1. KŌMA Studio (klaus-2) — React UI + Python FastAPI AI sidecar

**Runtime architecture [VERIFIED]** — Monorepo (Bun/Turborepo). Three processes:
- **Renderer/UI**: React 19 + TS shared by two shells: Electron v1 (`apps/electron`) and Tauri 2 v2 (`apps/tauri`); UI logic lives in `packages/interface`.
- **Local AI sidecar**: Python FastAPI "mini-backend" at `packages/mini-backend` (ONNX Runtime/PyTorch: detection, OCR, inpainting, translation — **local models**, plus cloud provider adapters: `packages/mini-backend/models/translation/providers/{openai_gpt,claude,gemini,google,microsoft,deepl,yandex}.py`).
- **Auth server** (optional, Express/Postgres/Redis): `apps/auth-server` [VERIFIED].

**Transports (exact files)**: UI→AI = plain HTTP `fetch` with FormData to `runtime.localApiUrl` in `packages/interface/src/aio-stages/transport.ts` (session header `x-koma-local-session` defined in `packages/types/src/desktop-api.ts:38`). UI→desktop shell = Tauri `invoke` commands (`apps/tauri/src-tauri/src/commands/*`) / Electron IPC equivalents; typed contracts in `packages/types/src/desktop-api.ts` (727 lines). No WebSocket for AI stages — synchronous request→response with long timeouts (transport.ts:6–17).

**End-to-end flow (Detect stage) [VERIFIED]**
1. User imports page in Dashboard → image held as `File` in React state (`packages/interface/src/components/dashboard/`).
2. `packages/interface/src/aio-stages/detectText.ts` builds FormData (file, model_key, language) — line 21–27.
3. `packages/interface/src/aio-stages/transport.ts:runStageForm()` POSTs to `{localApiUrl}/detect`, 90s timeout.
4. `packages/mini-backend/routers/detection.py:33` `detect_text()` receives upload, decodes RGB.
5. `packages/mini-backend/models/detection/factory.py:get_detector()` → `comic_text_detector/detector.py` runs ONNX inference (GPU w/ CPU fallback via `services/device_fallback.py`).
6. Response `DetectionResponse` (`packages/mini-backend/schemas/detection.py`) → parsed by `regionsFromDetectPayload` → `AioTextRegion[]` merged into workspace state (`aio-stages/merge.ts`).
7. Regions drawn on canvas preview: `packages/interface/src/components/dashboard/RenderTextPreview.tsx` + `render-text-preview/canvasDrawing.ts` (Canvas 2D overlay; editor is DOM/React + Canvas hybrid — no WebGL).
8. Save: workspace persisted as `.koma` document (versioned, version 1) with asset manifest + binary blobs, `packages/types/src/workspace.ts:1–25` (fflate in `apps/tauri/package.json:89` implies zipped container [VERIFIED dependency, format internals not read]).

**Engines**: Editor = React DOM + Canvas 2D overlays + Web Workers for stitch/split/watermark (`.../stitch/stitchWorker.ts` etc.). Typesetting/render-back done server-side in mini-backend (`packages/mini-backend/pipelines/export_pipeline.py`, `schemas/typography.py`). No central undo stack found in UI — per-tool state in zustand stores (`stores/`, zustand in package.json:104); **undo/redo architecture: [MISSING]**.

**Data models**: `WorkspaceLoadedImageDocument`, `WorkspaceAssetRef`, region overlays (aio-stages/types.ts); pages grouped by `chapterId` (workspace.ts:46–47). Text regions are UI-stage payloads, not a persistent layered document model.

**Extension points**: Cloud AI providers = factory + per-provider modules in `mini-backend/models/translation/providers/` (clean seam, pluggable); local models = registry in `models/manifests/model-assets.json`. AI is **decoupled from the editor** — entirely behind HTTP stage endpoints.

**Zenith classification (KŌMA)**

| Module | Verdict | Reason |
|---|---|---|
| Stage-based pipeline UX (aio-stages) | REUSABLE-WITH-ADAPTER | TS/React, matches Zenith stack; replace local models with cloud calls |
| Cloud translation providers (`providers/*.py`) | REFERENCE-ONLY | Python; reimplement in TS (prompt/batching logic worth porting) |
| Local detection/OCR/inpaint (`mini-backend/models/*`) | REWRITE-NEEDED (→ cloud) | Local-model dependency violates Zenith cloud-only policy |
| `.koma` workspace format idea | REUSABLE-WITH-ADAPTER | JSON+manifest+zip concept portable; define Zenith schema fresh |
| Canvas 2D region editor hooks | REUSABLE-WITH-ADAPTER | TS hooks, but built for preview panels not a full layered editor |

## 2. Koharu (mayocream) — Rust core + React/Next + WebGPU canvas

**Runtime architecture [VERIFIED + DOC-ONLY]** — Tauri 2 desktop app. Diagram + responsibilities in `packages/docs/development/architecture.mdx` [DOC-ONLY], verified against code:
- **Frontend**: `packages/koharu` (Next.js/React) — project browser, page rail, canvas, inspector, settings.
- **Native core**: `crates/koharu-app` (Tauri state, command serialization, jobs), `koharu-scene` (document), `koharu-storage` (persistence), `koharu-pipeline` (stages), `koharu-ml` (local ONNX/torch models), `koharu-translator` (local **and hosted** translation), `koharu-renderer`+`koharu-rasterizer` (rasterization), `koharu-canvas` (WASM WebGPU module).
- **IPC**: Tauri `invoke` + typed `Channel<T>` streams, code-generated into `packages/bridge/src/protocol.ts` (by `koharu-bindgen`). `subscribe()` opens 5 channels: canvas/job/download/resources/project (protocol.ts:15). **No HTTP from frontend**.

**End-to-end flow (edit text + process) [VERIFIED]**
1. `packages/koharu/lib/backend.ts:call()` wraps `commands.setTranslation(layer, text)` (protocol.ts:30) → Tauri invoke.
2. Rust command in `crates/koharu-app/src/commands/editing.rs` applies a patch to the scene.
3. `koharu-scene/src/change.rs`: edit recorded as a `Change {from_revision, to_revision, entities, components, relations}` — **revision-based patch log (command/patch hybrid)**, undo/redo = replay/rollback between revisions (protocol.ts:36–37 `undo/redo` commands).
4. Canvas invalidation → `commands.getCanvasPageManifest/getCanvasPageResource` (protocol.ts:50–51) ship tiled, content-hashed raster packets.
5. `packages/bridge/src/canvas.ts` `Canvas` interface (`stageManifest`, `installResource`, `activatePage(page, expectedRevision)`) drives `crates/koharu-canvas/src/web.rs` — wgpu + vello WebGPU compositor (web.rs:19–24), 512 MB resource cache (web.rs:34).
6. AI stage: `commands.process(scope, operation)` → `crates/koharu-app/src/commands/processing.rs` (`Job` w/ `JobState`, progress via channel) → `koharu-pipeline/src/stage.rs` `Stage::{Detection,Ocr,Translation,Inpainting}` → local models in `koharu-ml`, or hosted translation in `koharu-translator`.
7. Persistence: `crates/koharu-storage/src/lib.rs` — "filesystem-native project snapshots and immutable content-addressed blobs" (`BlobId`, `DocumentId`, `PatchId`, `Revision` in `ids.rs`).
8. Export: `commands.export(format)` (protocol.ts:40) → `koharu-app/src/commands/output.rs`; PSD write support in `crates/koharu-psd/src/writer.rs`.

**Engines**: Canvas = WebGPU (wgpu/vello) in webview via WASM; typesetting = `crates/koharu-renderer` (`layout.rs` `WritingMode`, `text_renderer.rs`, fonts, hyphenation — lib.rs:17–28). Image pipeline = `koharu-pipeline/src/{pipeline,stage_runner,scheduler}.rs` with model lifetime & VRAM management (`resources/vram.rs`).

**Data models [VERIFIED]** — ECS-style components per entity, `koharu-scene/src/schema.rs:44–63`: `Project, Page, Group, TextGroup, Geometry, RasterLayer, Visibility, SourceText, TextContent, TextLayout, OcrAnalysis, Translation, TextRole, Typography, Region, DetectionAnalysis, Assets, EntityOrigin`. Extension components are open-ended (schema.rs:36–39).

**Extension points**: Translation providers enum-config in `koharu-translator/src/provider.rs:40–46` — 12 providers incl. cloud (Claude, Gemini, OpenAI, DeepL, GoogleCloud, OpenRouter…) each a config struct in `remote/*.rs`; local LLM (llama.cpp) in `local/`. AI stages cleanly isolated in `koharu-pipeline`; scene/renderer know nothing about models.

**Zenith classification (Koharu)** — License: dual MIT/Apache-2.0 (`LICENSE-MIT`, `LICENSE-APACHE`).

| Module | Verdict | Reason |
|---|---|---|
| IPC protocol shape (typed commands + channels + codegen) | REUSABLE-WITH-ADAPTER | Best-in-class pattern; replicate over Electron IPC |
| Scene component schema + revision/patch undo | REUSABLE-WITH-ADAPTER | Model the Zenith document schema on it (rewrite in TS) |
| Canvas WebGPU tiling/manifest design | REFERENCE-ONLY | Rust/WASM; replicate concept in TS |
| `koharu-translator` remote providers | REUSABLE-WITH-ADAPTER (design) | Rust; port provider config taxonomy + prompt design to TS |
| `koharu-ml`, `koharu-runtime`, torch/llama crates | REWRITE-NEEDED (→ cloud) | Local-model dependency; excluded by policy |
| `koharu-storage` snapshots + blobs | REFERENCE-ONLY | Rust fs; adopt snapshot+blob concept |

## 3. BallonsTranslator (dmMaze) — PyQt desktop app

**Runtime architecture [VERIFIED]** — Single Python process, Qt (PyQt5/6/PySide via qtpy; `launch.py:14` `QT_APIS`). Entry `ballontranslator/__main__.py` → `launch.py:main()` builds QApplication (headless/offscreen mode supported, launch.py:31–39). AI modules run on Qt worker threads: `ui/module_manager.py:172` `ModuleThread(QThread)` with `Signal`-based progress (lines 185–188); IO import/export on `ui/io_thread.py`.

**Transports**: No IPC/HTTP boundary — direct in-process calls from UI to module registries. Cloud APIs called via `requests` inside translator/OCR modules (e.g., `modules/ocr/ocr_google_vision.py`, `modules/translators/base.py:4`).

**End-to-end flow (translate a page) [VERIFIED]**
1. Open images: `ui/mainwindow.py` (`MainWindow`, line 124) → `utils/proj_imgtrans.py:ProjImgTrans.load()` (line 189) reads `<proj_name>.json`.
2. Canvas: `ui/canvas.py` `QGraphicsScene` subclass shows pixmap + `TextBlkItem`s (`ui/text_engine/item.py`).
3. Run translate: mainwindow toolbar → `ModuleThread('translator', TRANSLATORS)` (`ui/module_manager.py:172`) resolves module from `modules/translators/__init__.py` registry (`Registry('translators')`, `translators/base.py:22`).
4. `BaseTranslator.translate()` → `_translate(src_list)` writes `TextBlock.translation` (`utils/textblock.py`).
5. Apply on canvas: `ui/drawing_commands.py:81` `RunBlkTransCommand(QUndoCommand)` pushes onto `QUndoStack` (canvas.py:14–16) — **command-pattern undo/redo**, also `StrokeItemUndoCommand`, `InpaintUndoCommand` (drawing_commands.py:18,43).
6. Text re-render: `ui/text_engine/` — glyph shaping via `QRawFont` (`layout.py:11,124`), painting via `QPainter`, vertical layout (`vertical_layout.py`), effects (`effects/`), grid/bend/sine transforms (`transforms/`).
7. Save: `ProjImgTrans.save()` (proj_imgtrans.py:1004) writes JSON; masks/inpainted images saved per-image (`save_mask`/`save_inpainted`, lines 1044–1047).

**Data models**: `TextBlock` (`utils/textblock.py`, 1149 lines — polygon geometry, `FontFormat`, color/stroke/shadow/gradient effects, alpha mask); layers: `ui/image_edit.py` `DrawingLayer`/`StrokeImgItem`. Project = **directory + JSON + sidecar images**, not a single file.

**Extension points**: Drop-in custom modules (`custom_modules/trans_<name>.py` with `@register_translator` decorator). Registries for all four stage types (`modules/textdetector/base.py:11` `TEXTDETECTORS`, translators, `modules/ocr/base.py`, `modules/inpaint/base.py`). Lazy metadata discovery without import (`modules/lazy_registry.py`). Cloud AI exists alongside local (Google Vision OCR, Stariver detector/OCR, LLM OCR/translation/inpaint: `modules/ocr/ocr_llm.py`, `modules/inpaint/inpaint_llm.py`, `modules/llm_image.py`). AI coupling is **moderate** — modules touch `ProjImgTrans` directly but not the canvas.

**Zenith classification (BallonsTranslator)** — License: **GPLv3** (`LICENSE`) → code cannot be copied into a proprietary Zenith app.

| Module | Verdict | Reason |
|---|---|---|
| Registry + lazy discovery + `params` UI schema | REFERENCE-ONLY | GPLv3 + Python; pattern worth copying |
| Text engine (vertical/RTL effects, transforms) | REFERENCE-ONLY | GPLv3; richest typesetting feature set — spec source |
| `TextBlock` data model | REFERENCE-ONLY | GPLv3; use as feature checklist for Zenith schema |
| Cloud modules (Google Vision, LLM OCR/inpaint) | REFERENCE-ONLY | GPLv3/Python; API payload patterns only |
| Local detectors/inpainters | REWRITE-NEEDED (→ cloud) | Local models + GPL |
| Undo command pattern | REUSABLE-WITH-ADAPTER | Pattern (not code); command-bus in TS |

## Zenith adapter boundaries (proposed TS interfaces)

```ts
interface DetectionProvider { detect(page: PageImage, opts?: DetectOpts): Promise<DetectedRegion[]> }
interface OcrProvider { recognize(page: PageImage, regions: Region[]): Promise<OcrResult[]> }
interface InpaintingProvider { inpaint(page: PageImage, mask: Mask): Promise<InpaintResult> }
interface TranslationProvider { translate(texts: string[], ctx: TranslationContext): Promise<string[]> }
interface VisionQcProvider { inspect(page: PageImage, regions: Region[]): Promise<QcReport[]> }
interface ProjectStore { open/save/new; snapshots + content-addressed blobs; revisions }
interface EditorCommandBus { execute(cmd: EditorCommand): Revision; undo(); redo(); }
interface CanvasRenderer { stageManifest(); installResource(); activatePage(page, expectedRevision) }
interface ProviderRegistry<T> { list(): ProviderMeta[]; resolve(id: string): T }
```

Key policy note: MODE A/B split maps cleanly — every provider interface is invoked only in MODE B; MODE A ships zero provider instances (koma's stage architecture and koharu's `process(scope, operation)` design both support this).

---

**FILES EXAMINED:**
koma-studio: README.md; package.json (apps/tauri); packages/types/src/{desktop-api.ts,workspace.ts}; packages/interface/src/aio-stages/{transport.ts,detectText.ts}; packages/interface/src/config/desktopClient.ts; packages/mini-backend/routers/detection.py
koharu: README.md (root); packages/docs/development/architecture.mdx; packages/bridge/src/{protocol.ts,canvas.ts}; packages/koharu/lib/backend.ts; crates/koharu-app/src/commands/processing.rs; crates/koharu-scene/src/{schema.rs,change.rs}; crates/koharu-storage/src/lib.rs; crates/koharu-translator/src/provider.rs; crates/koharu-pipeline/src/stage.rs; crates/koharu-canvas/src/web.rs; crates/koharu-renderer/src/lib.rs
BallonsTranslator: LICENSE; ballontranslator/{__main__.py,launch.py}; ui/{canvas.py,drawing_commands.py,module_manager.py,mainwindow.py(grep)}; utils/{textblock.py,io_utils.py,proj_imgtrans.py(grep)}; modules/{base.py,textdetector/base.py,translators/base.py}; doc/how_to_add_new_translator.md

**UNCERTAINTIES & GAPS:**
1. KŌMA Electron main-process IPC handlers and `.koma` zip internals not read (files exist: `apps/electron/electron/mini-backend-runtime-startup.ts`, `apps/electron/electron/model-manager.ts`); classification of undo/redo in KŌMA = [MISSING].
2. Koharu: did not read `koharu-app/src/commands/editing.rs` body, `koharu-storage/src/session.rs` (crash-recovery), or frontend store; undo semantics inferred from `change.rs` + protocol `undo/redo` commands [VERIFIED at signature level only].
3. BallonsTranslator: did not read `ui/mainwindow.py` in full (3,000+ lines) — exact signal wiring from toolbar to `ModuleThread` inferred from `module_manager.py` and doc.
4. No reference repo implements a dedicated "vision QC" pass; Zenith's QC provider has no direct precedent.
5. Arabic/RTL: none of the three has Arabic-first UI; koma has an `ar` locale file — RTL layout correctness must be designed fresh.
