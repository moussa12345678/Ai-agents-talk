# BallonsTranslator — Full Source Inventory (P15-01)

**Reference (READ-ONLY):** `/home/z/my-project/reference/BallonsTranslator`
**Purpose:** deliverable content for `docs/pre-layer-3/ballons/full-source-inventory.md`

---

## 1. Pinned Version Verification

| Item | Value | Status |
|---|---|---|
| `git rev-parse HEAD` | `7fe9979f1233eb8edb5f431c060d2493efbc995b` | ✅ matches pin |
| Last commit | 2026-10-31 "Merge pull request #1375 from lanseningfeng/feat/ink-brush-filter" | |
| `pyproject.toml` version | `1.5.20` | ✅ matches expected |
| `APP_VERSION` (`utils/version.py`) | resolved dynamically from `pyproject.toml` → `1.5.20` | ✅ |
| `requires-python` | `>=3.8,<3.13` | |

## 2. File Census (582 tracked files, 248,348 total LOC)

| Group | Files | LOC | Notes |
|---|---:|---:|---|
| `modules/textdetector/` | 17 | 4,851 | CTD + YSG + CTBD + Stariver detectors, yolov5 vendored |
| `modules/ocr/` | 22 | 6,752 | 12+ OCR backends (manga, mit, hayai, ppv6, LLM, OS-native…) |
| `modules/translators/` | 19 | 5,010 | LLM, DeepL, Sakura, Sugoi, M2M100, ezTrans… |
| `modules/inpaint/` | 9 | 3,087 | SD/LaMa default + LLM inpaint + PatchMatch |
| `modules/context/` | 6 | 1,338 | context bank for LLM translation |
| `modules/` (root) | 13 | 5,137 | base.py, lazy_registry, llm_chat/vision/image, codex, openai_responses |
| `ui/` | 144 | 76,966 | **largest subsystem** (text_engine 71f/46,583L; top-level 42f/24,384L; framelesswindow 17f; custom_widget 12f; _generated 2f) |
| `utils/` | 38 | 17,231 | config, proj_imgtrans, textblock, fontformat, text_layout… |
| `ballontranslator/` (root py) | 6 | 571 | launch.py, __init__, __main__ + ttf/txt/md assets |
| `custom_modules/` | 1 | 0 | user drop-in placeholder |
| `data/` | 3 | 19,264 | huge .txt (19,264L model list/dict), bin, json |
| `doc/` | 21 | 3,720 | 19 md + 2 CJK-named md |
| `fonts/` | 1 | 0 | placeholder |
| `resources/` | 153 | 41,369 | 123 svg, 12 png, 8 Qt-Linguist .ts (38,270L), 7 .qm, css (3,099L), json |
| `scripts/` | 12 | 2,407 | 4 py, ps1, jsx (font tools), bat/sh launchers |
| `tests/` | 99 | 59,451 | 93 top-level `test_*.py` + 5 `tests/ui/` + 1 support helper |
| root/other | 18 | 1,194 | README×2, AGENTS.md, pyproject, requirements, LICENSE, CI yml, launchers |
| **TOTAL** | **582** | **248,348** | 374 .py (≈180,939 py LOC), 123 svg, 27 md, 12 png, 8 ts, 7 qm |

Full per-file listing (path → LOC, 582 rows): `/tmp/p15/per_file_loc.txt`.

## 3. Fingerprints

- **Tree SHA:** `289b0cab0db093526033f026cc866a493dd061fb`
- **Tracked files:** 582
- **Repo size:** 15 MB total (2.5 MB `.git`, ~12.5 MB worktree)

### Top-20 Critical Module Fingerprints (sha256 first 8)

| # | Module | Path | LOC | sha256[:8] |
|---|---|---|---:|---|
| 1 | launch | `ballontranslator/launch.py` | 460 | `c21d2b71` |
| 2 | mainwindow | `ballontranslator/ui/mainwindow.py` | 2,722 | `4a308ba8` |
| 3 | canvas | `ballontranslator/ui/canvas.py` | 1,959 | `baf099a0` |
| 4 | text_engine pkg | `ballontranslator/ui/text_engine/__init__.py` | 1 | `42769595` |
| 5 | te item | `ballontranslator/ui/text_engine/item.py` | 2,329 | `b865a8c9` |
| 6 | te layout | `ballontranslator/ui/text_engine/layout.py` | 565 | `fc5b955b` |
| 7 | td base | `ballontranslator/modules/textdetector/base.py` | 53 | `136bbadd` |
| 8 | detector_ctd | `ballontranslator/modules/textdetector/detector_ctd.py` | 102 | `2c7ee3ae` |
| 9 | ctd inference | `ballontranslator/modules/textdetector/ctd/inference.py` | 354 | `e851e2f3` |
| 10 | ocr base | `ballontranslator/modules/ocr/base.py` | 158 | `13f94166` |
| 11 | translator base | `ballontranslator/modules/translators/base.py` | 394 | `749a6dff` |
| 12 | inpaint base | `ballontranslator/modules/inpaint/base.py` | 211 | `6eab46ff` |
| 13 | textblock | `ballontranslator/utils/textblock.py` | 1,148 | `ab421e73` |
| 14 | fontformat | `ballontranslator/utils/fontformat.py` | 990 | `06132393` |
| 15 | proj_imgtrans | `ballontranslator/utils/proj_imgtrans.py` | 1,342 | `dab8a88a` |
| 16 | config | `ballontranslator/utils/config.py` | 743 | `323671e7` |
| 17 | text_layout | `ballontranslator/utils/text_layout.py` | 476 | `ef12f9ed` |
| 18 | imgproc_utils | `ballontranslator/utils/imgproc_utils.py` | 562 | `9ed907d0` |
| 19 | structures | `ballontranslator/utils/structures.py` | 94 | `c819bf21` |
| 20 | merger | `ballontranslator/utils/merger.py` | 521 | `5c0e9083` |

## 4. Dependencies

### Core (requirements.txt — launch + shared logic; NO torch/onnx)
PyQt6-Qt6>=6.11.1 / PyQt6>=6.11.0 (py>3.8) or PyQt5 fallback (py<=3.8), qtpy, packaging, numpy>=1.22, numba>=0.58.1, einops, opencv-python>=4.8.1.78, pillow-jxl-plugin>=1.3.4, requests>=2.32.4, httpx[socks,brotli], websockets>=15, keyring, cryptography, tqdm>=4.66.3, py7zr, shapely, pyclipper, networkx, python-docx, docx2txt, piexif, natsort, ordered-set, opencc-python-reimplemented, colorama, spacy-pkuseg + platform extras (pywin32, pyobjc-*). Core import probes enforced in `utils/core_requirements.py`; AI backends install on demand (`utils/py_package_manager.py`, `modules/lazy_registry.py`).

### On-demand backend deps (per-module `dependencies` attr)

**LOCAL-AI / heavy (relevant to Zenith cloud-only rule):**
- torch / torchvision / einops — CTD detector, YSG detectors, manga-OCR, MIT OCR, PPv6 OCR, SD inpaint (inpaint_default `TORCH_DEPENDENCIES=['torch']`), PaddleVL
- ultralytics>=8.4.14 — YSG / YSG-CTD detectors
- transformers==4.57.6 (PINNED) — manga-ocr, hayai OCR, PaddleVL, M2M100
- onnxruntime(-gpu) — CTBD detector, PPv6 OCR
- ctranslate2 + sentencepiece — Sugoi & M2M100 local translators
- OS-local: pyobjc-framework-vision (macOS OCR), winsdk (Windows OCR), pyobjc-framework-coreml (ScreenAI)

**Cloud/API (pattern Zenith follows):** openai>=2.8.1, httpx[socks,brotli], deepl>=1.16.0, tiktoken>=0.7.0, betterproto (Lens), msl-loadlib (ezTrans bridge).

## 5. Test Inventory (99 tracked .py files under tests/, 59,451 LOC)

93 top-level `test_*.py` + 5 in `tests/ui/` + 1 `_llm_translation_test_support.py`. Coverage categories:
- **LLM translation** (~14 test_llm* + openai/sakura/translator-glossary): LLM chat, responses API, glossary, prompt handling
- **Text-engine rendering** (~13 test_text* + ruby/emphasis/typed/filters/effects): glyph raster, layout, effects, filters, undo/transform
- **Fonts (8):** font detection, registry, format, family, refresh
- **Codex (7):** cloud account/sign-in/translation-service integration
- **Vertical text (6):** CJK vertical layout, punctuation, hangul, roman alignment
- **Canvas & image (~8):** canvas lifecycle/cursor/brush, imgproc, alpha masks
- **Module framework (2):** lazy registry / module loading
- **Misc singletons:** updater, update dialog, spellcheck, Photoshop export, project save/load, torch-install helper, YSG-CTD detector, tests/ui native render fixtures (emphasis, ruby furigana, vertical roman overflow)

---

*Generated by P15-01 subagent; per-file LOC listing at /tmp/p15/per_file_loc.txt. Reference repo untouched (read-only analysis only).*
