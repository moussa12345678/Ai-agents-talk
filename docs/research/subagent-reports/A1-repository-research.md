# Subagent Report A1 — Repository Research Agent

> تقرير وكيل التحليل A1 (أحد وكلاء التحليل الستة المطلوبين بالبروتوكول).
> النطاق: جرد كامل للمستودعات الثلاثة. للقراءة فقط، دون أي تعديل.
> أُنتج أثناء تحليل Layer 1 بتاريخ 2026-11-01. النص الأصلي بالإنجليزية كما سلّمه الوكيل.

All three repos inspected read-only at the given HEAD commits. Tag legend: **[V]** = verified by reading code, **[D]** = doc-only claim, **[M]** = missing/absent.

---

## 1. KŌMA Studio (`koma-studio`) — 9f07faf

**Stack [V]** — Bun 1.4 + Turborepo 2.5 monorepo (`package.json`, `turbo.json`); TypeScript (~1,190 .ts/.tsx files) + Python (346 files). v1 desktop: Electron 44 + Vite 6 + React 19 + Tailwind 4 + Radix/shadcn + zustand 5 + TanStack Query 5 + electron-builder 26. v2 desktop (WIP): Tauri 2, Rust edition 2024 (`apps/tauri/src-tauri/Cargo.toml`). AI sidecar: Python 3.12 FastAPI 0.115/uvicorn, onnxruntime 1.22, torch ≥2.5, ctranslate2, llama-cpp-python (`packages/mini-backend/requirements.txt`). Also: Express + Better Auth 1.6 + Drizzle + Postgres/Redis auth server; Next.js 16 landing; Python Discord bot.

**Directory map [V]** — `apps/electron` v1 desktop shell (React UI + Electron main + 78 MB media resources); `apps/tauri` v2 Tauri shell + Playwright e2e; `apps/landing` Next.js site; `apps/auth-server` hosted auth API; `apps/tools/koma-build-tool` maintainer release tool; `apps/discord-support-bot` Python RAG bot; `packages/interface` the single shared React UI (14 MB src); `packages/mini-backend` Python AI sidecar (models/, routers/, pipelines/, schemas/); `packages/{ui,types,config,auth}` shared TS libs; `docs/` promo media + third-party notices.

**Entry points [V]** — `apps/electron/electron/main.ts` (Electron main; `app.setName("koma-studio")`; spawns/hardens the Python mini-backend via `electron/mini-backend-runtime*.ts`, cert pinning, updater); `apps/electron/main.tsx` React root; `packages/mini-backend/app.py` (FastAPI local server, "always runs on user machine", CORS); `apps/auth-server/src/index.ts` (Express); `apps/tauri/src-tauri/src/main.rs` (v2).

**UI layer [V]** — React 19 views in `packages/interface/src/pages` (Dashboard, Settings, ModelRankings, ScanlationFeed, AIO pipeline pages, auth pages) + `features/`, `components/dashboard`. i18n: 14 locales in `packages/interface/src/i18n/langs` **including `ar.ts` (Arabic)**.

**Data & storage [V]** — Project = ZIP package: `manifest.json` + binary assets via fflate (`packages/types/src/workspace-package.ts`). Models cached per-id under `%APPDATA%/koma-studio/models/` with JSON manifests (`apps/electron/electron/model-manager/manifests.ts`). Auth DB: Drizzle schema + 14 SQL migrations (`apps/auth-server/src/db/`).

**AI/ML map [V]** — Routers: `mini-backend/routers/{detection,ocr,translation,inpainting,segmentation,enhance,export,model_install,...}.py`. Models (code adapters only; **zero weights committed** — downloaded at runtime): detection `comic_text_detector` + `pp_doclayout_v3` + font-style ResNet; OCR: `manga_ocr`, `paddleocr`, `easyocr`, `paddleocr_vl_manga`, `glm_ocr_onnx`, `transformers_vlm`, `meiki`, vendored `pororo`/brainOCR (~4,750 lines); inpainting: `lama`, `aot`; translation: local (ctranslate2/transformers/GGUF) **plus cloud providers `openai_gpt, claude, gemini, google, microsoft, deepl, yandex, custom`** (`models/translation/providers/`); cloud services `services/{cloud_ocr,cloud_cleaning,openai_compatible}.py`.

**Tests [V]** — 141 vitest files, 92 pytest files (`mini-backend/tests/`, offline-by-default with `slow` marker), `node --test` for electron main, Playwright e2e for tauri. **CI/CD [V]** — `.github/workflows/{ci,release-desktop,runtime-artifacts,react-doctor}.yml`; electron-builder + PyInstaller (`mini-backend/build.spec`) + NSIS (`resources/installer.nsh`).

**License [V]** — MIT (`LICENSE`); `docs/THIRD-PARTY-NOTICES.md` flags GPL-3.0 comic-text-detector (runtime-downloaded weights), LGPL py7zr, MPL-2.0 dev deps, Apache-2.0 vendored Pororo. **No Git LFS** (`.gitattributes` has no `filter=lfs`).

**Size [V]** — 257 MB = **106 MB `.git` pack** (single shallow pack) + **78 MB `apps/electron/resources`** (login/background MP4s 8–14 MB each, webp logos) + 19 MB tauri e2e `probe-out` fixtures + 14 MB `docs/media` promo + 14 MB interface src. Not models, not fonts, not binaries.

---

## 2. Koharu (`koharu`) — cba6e46

**Stack [V]** — Rust workspace, edition 2024, v0.83.5, 21 crates, 408 .rs files ≈ 179 K LOC; Tauri pinned to git rev with **`tauri-runtime-cef`** (CEF/Chromium, v3-alpha); frontend: Next.js 16 + React 19 + Tailwind 4 + TanStack Query + zustand + i18next (Bun workspaces); inference: forked **tch-rs (LibTorch 2.13.0)**, **llama.cpp** (`koharu-llama-sys` w/ ggml headers), **stable-diffusion.cpp** (`koharu-diffusion-sys`); hf-hub, keyring, criterion, sentry, specta (Rust→TS bindings).

**Directory map [V]** — `crates/koharu` (shell: main, sentry, panic) · `koharu-app` (Tauri commands: canvas, project, import zip/pdf/rar, editing, processing, fonts, output, agent) · `koharu-ml` (23 model modules + 19 criterion benches) · `koharu-runtime` (CUDA/ROCm/Vulkan/Metal discovery + runtime package downloads from PyPI/HF) · `koharu-pipeline` (detection→OCR→translation→inpainting stages, scheduler, VRAM budgeting) · `koharu-translator` (13 remote providers + local GGUF catalog) · `koharu-scene` (ECS-ish document/undo) · `koharu-storage` (project format) · `koharu-renderer`/`koharu-rasterizer`/`koharu-canvas` (text shaping w/ harfrust/skrifa/icu/**unicode-bidi**, vello/WebGPU) · `koharu-psd` (layered PSD export) · `koharu-agent` (Codex agent) · `koharu-{torch,llama,diffusion}-sys`, `koharu-bindgen`, `koharu-config`, `koharu-secrets`, `koharu-desktop` · `packages/koharu` (Next.js app), `packages/ui`, `packages/bridge` (specta-generated TS protocol), `packages/docs` (Mintlify docs in en/zh/ja).

**Entry [V]** — `crates/koharu/src/main.rs`: `#[tokio::main] #[tauri_runtime_cef::cef_entry_point]`, sentry + tracing init, `koharu_app::run(generate_context!())`. **UI [V]** — single frameless window (`tauri.conf.json`); components in `packages/koharu/components/{app,controls,editor,preferences,start}`; locales include **`ar`** plus en/es/fr/ja/ko/pt-BR/ru/tr/wuu.

**Data & storage [V]** — `project.khrproj/` directory: two alternating full-state snapshots `state-{a,b}.khr` (magic `KHRSTATE`, revision, BLAKE3 checksum, postcard payload), immutable content-addressed `blobs/<hash>` (memmap-backed), `project.lock` (`crates/koharu-storage/{README.md,src/format.rs}`).

**AI/ML map [V]** — `koharu-ml/src`: comic_text_detector, pp_doclayout_v3, manga_ocr (ViT/BERT), paddle_ocr_vl(+quantized), pp_ocr_v6 det/rec, hayai_ocr, baberu_ocr, lama, aot_inpainting, manga_text_mask, speech_bubble_yolo11n/yolov8m, comic_text_bubble_detector, comic_layout_yolo26s, koharu_layout_rfdetr_seg_2xl, comic_onomatopoeia (det+rec), rorem_mixed, font_detector, flux2_klein (diffusion), llm. Translation: local GGUF catalog (LFM2.5-1.2B, Ministral 3 8B, Gemma 4 E2B→31B) + remote openai/claude/gemini/grok/deepseek/minimax/openrouter/lm_studio/deepl/google_cloud/caiyun/openai_compatible. All inference is **local-first** (README "runs its vision models and LLMs locally") — opposite of Zenith's cloud-only policy.

**Tests/CI [V]** — inline Rust `#[cfg(test)]` suites (`koharu-{storage,scene,pipeline}/src/tests.rs`), 19 criterion benches, 12 vitest files in `packages/koharu/tests`; workflows: build, test, lint, release, release-pr, sponsors. **License [V]** — MIT OR Apache-2.0 dual (`LICENSE-MIT`, `LICENSE-APACHE`); vendored tch-rs keeps its dual license. **No .gitattributes → no LFS [V]**. **Size [V]** — 74 MB = 36 MB `packages` (frontend + docs incl. screenshot) + 27 MB `.git` + 12 MB `crates` (source only).

---

## 3. BallonsTranslator (`BallonsTranslator`) — 7fe9979

**Stack [V]** — Python ≥3.8,<3.13, v1.5.20, PyQt6 (PyQt5 fallback via qtpy); core deps: opencv, numpy, numba, shapely, pyclipper, networkx, httpx, websockets, keyring, py7zr, spacy-pkuseg (`requirements.txt`); heavyweight ML backends installed **on demand** by in-app package manager (`utils/py_package_manager.py`) [D+V]. setuptools build.

**Directory map [V]** — `ballontranslator/ui/` (mainwindow 2,722 lines, canvas 1,959 lines, text_engine/ with layout, effects, transforms, custom_widget/) · `ballontranslator/modules/` (textdetector, ocr, translators, inpaint, context/, llm_*) · `ballontranslator/utils/` (config, proj_imgtrans, font_registry, secret_store…) · `resources/` (SVG icons, themes.json, Qt .ts/.qm translations) · `tests/` (93 pytest files) · `scripts/` (install, `build_win_minimal.ps1`, Photoshop bridge JSX) · `doc/` (READMEs in 10 languages, deep UI docs) · `data/`, `fonts/` (placeholder), `custom_modules/` (user extension point).

**Entry [V]** — `ballontranslator/launch.py:main()` via `__main__.py` / console script `ballontranslator=ballontranslator.launch:main` (`pyproject.toml`); supports headless `-platform offscreen` and Windows GDI font backend.

**UI [V]** — pure Qt Widgets; frameless-window helpers per OS; bottom toolbar modes textedit/textblock/ocr/translate/paintmode (icons list); module config panel generated from module params.

**Data & storage [V]** — `config/config.json` beside program (`utils/shared.py:36` `CONFIG_PATH`); project = folder of images + `<projname>.json` (TextBlock serialization, `NumpyEncoder`), saved masks/inpainted images, Word docx import/export, raster asset budgets (`utils/proj_imgtrans.py`); secrets in OS keyring.

**AI/ML map [V]** — textdetector: ctd, ysg, ctbd, stariver (cloud API), yolov5; OCR: ppv6 onnx, manga_ocr, mit48px(+ctc), hayai, **google_vision (cloud)**, stariver (cloud), windows OCR, macos OCR, screen_ai, paddleVL(+manga), LLM OCR; translators: google, deepl, baidu, yandex, papago, caiyun, sakura, sugoi, m2m100 (local), eztrans, **trans_llm (OpenAI Responses, DeepSeek-style context/history/glossary)**; inpaint: lama, aot, patch_match, ffc, flux pipeline, LLM inpaint. Weights **not committed**; runtime download w/ HF mirror rewriting (`utils/network_mirrors.py`).

**Tests/CI [V]** — 93 pytest files (text engine, effects, transforms, LLM translation, codex, canvas, fonts); single workflow `.github/workflows/release.yml` (tag → windows-latest → PS1 build → zip → GitHub release). **License [V]** — **GPL-3.0-or-later** (`LICENSE`, `pyproject.toml`). `.gitattributes` = EOL only, **no LFS**. **Size [V]** — 15 MB working tree: 5.2 MB code, 3 MB resources, 2.7 MB tests, 648 KB `data/` (pkuseg scores, font demo cache); nothing large — no weights, no fonts.

---

## Cross-repo comparison

| | koma-studio | koharu | BallonsTranslator |
|---|---|---|---|
| Stack | Electron 44 + React 19 + TS + Python FastAPI sidecar (+Tauri v2 WIP) | Tauri (CEF, pinned rev) + Rust + Next.js 16 / React 19 | Python + PyQt6 Widgets |
| Primary language | TypeScript (1,190 files) + Python (346) | Rust (408 files, ~179 KLOC) | Python (374 files, ~181 KLOC) |
| License | MIT (GPL-3.0 flagged deps) | MIT OR Apache-2.0 | **GPL-3.0-or-later (copyleft)** |
| Clone size | 257 MB (git pack + marketing MP4s) | 74 MB | 15 MB |
| Last commit | 2026-10-31 (9f07faf) | 2026-10-30 (cba6e46) | 2026-10-31 (7fe9979) |
| AI posture | Local sidecar **+ 8 cloud translation providers** | Fully local (LibTorch/llama.cpp) + 13 cloud LLM providers | Local DL + several cloud OCR/translate APIs |
| Arabic | UI locale `ar.ts` [V] | UI locale `ar` [V] | Qt translations: no `ar` .ts among 9 locales [V] |
| Test/CI maturity | 141 vitest + 92 pytest + e2e; 4 workflows | inline tests + 19 benches + 12 vitest; 6 workflows | 93 pytest; 1 release-only workflow |
| **Role for Zenith** | Closest architecture twin: Electron+React+TS shell, cloud-API translation layer, workspace ZIP format, model-manager UX, Arabic UI — primary blueprint | Best-in-class pipeline/scene/storage engineering + provider matrix + bidi/ICU/harfbuzz text stack — mine for project-format, PSD export, cloud client design | Deepest editor/typesetting domain logic (effects, transforms, vertical text, font registry) — use as behavioral spec only; GPL forbids code reuse in a closed product |

---

### FILES EXAMINED:
koma-studio: `README.md`, `package.json`, `turbo.json`, `LICENSE`, `.gitattributes`, `docs/THIRD-PARTY-NOTICES.md`, `apps/electron/package.json`, `apps/electron/electron/main.ts`, `apps/electron/electron/model-manager/manifests.ts`, `packages/mini-backend/{app.py,pyproject.toml,requirements.txt,requirements-windows-nvidia.txt}`, `packages/types/src/workspace-package.ts`, `packages/interface/src/i18n/langs/`, `apps/tauri/README.md`, `apps/tauri/src-tauri/Cargo.toml`, `.github/workflows/ci.yml` · koharu: `Cargo.toml`, `package.json`, `README.md`, `crates/koharu/{tauri.conf.json,src/main.rs}`, `crates/koharu-storage/{README.md,src/format.rs}`, `crates/koharu-ml/{Cargo.toml,src/lib.rs,src/manga_ocr/config.rs}`, `crates/koharu-translator/src/local/catalog.rs`, `crates/koharu-runtime/src/lib.rs`, `crates/koharu-torch/README.md`, `packages/koharu/package.json` · BallonsTranslator: `pyproject.toml`, `requirements.txt`, `LICENSE`, `README_EN.md`, `.gitattributes`, `.github/workflows/release.yml`, `ballontranslator/{__main__.py,launch.py,modules/__init__.py}`, `ballontranslator/utils/{config.py,proj_imgtrans.py,shared.py,download_util.py}` · plus directory enumerations and `git log -1` for all three.

### UNCERTAINTIES & GAPS:
1. **Shallow clones (HEAD only)**: no commit-history depth, contributor counts, or release cadence could be measured; last-commit dates are reported exactly as `git log` returns.
2. **Model weight sizes on disk**: unknowable in all three repos — no weights are committed; all are runtime downloads.
3. **Deep functional behavior** (API payloads, pipeline quality, RTL correctness) intentionally not assessed — inventory scope.
4. Koharu frontend editor internals (`packages/koharu/components/editor/*`) only enumerated, not read file-by-file.
5. BallonsTranslator's optional on-demand ML dependency list lives in generated package metadata not fully enumerated.
6. Whether koma's Tauri v2 shell reuses the identical mini-backend launch path is claimed by README [D] — the equivalent scripts were verified for the Electron shell only.
