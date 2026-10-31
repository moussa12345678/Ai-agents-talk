# Subagent Report A6 — QA & Compatibility Agent

> تقرير وكيل التحليل A6. النطاق: واقع الاختبارات، أنماط الأخطاء، سجل المخاطر، خطة اختبارات Layer 1.
> للقراءة فقط. أُنتج أثناء تحليل Layer 1 بتاريخ 2026-11-01. النص الأصلي بالإنجليزية كما سلّمه الوكيل.

## 1. Testing Reality Inventory

**KŌMA Studio** — 5 test harnesses [VERIFIED]:
- Vitest (jsdom) for `packages/interface`: 96 co-located test files (163 repo-wide); coverage thresholds 90/85/90/90 at `apps/tauri/vitest.config.ts:29-34`.
- node:test for Electron main (`apps/electron/package.json`).
- pytest for `packages/mini-backend/tests/` (~40+ files, offline-by-default).
- cargo test for Tauri Rust.
- Playwright e2e (`apps/tauri/e2e/specs/*.spec.ts`).
- CI `.github/workflows/ci.yml` per-area jobs, path-filtered.
- Representative: `dashboardWorkspace.serialization.roundtrip.test.ts` (694 lines: capture→restore workspace doc incl. images/downloads/watermark blobs); `dashboardWorkspace.history.roundtrip.test.ts` (undo snapshots); export only in e2e (`e2e/flows/exports.ts`: zip/cbz/cb7/pdf/psd with retries).

**Koharu** — best-engineered core [VERIFIED]:
- cargo test in CI (`test.yml:38`); 74+ `#[test]` in 40+ first-party files; criterion benches.
- Vitest for UI: 12 files.
- Representative: `koharu-storage/src/tests.rs` — save→reopen→blob mapping; **corrupt newest state falls back to previous slot** (torn-write tolerance, lines 44-67); missing-blob rollback; project lock scoping. `koharu-pipeline/src/tests.rs` — StopToken yields `RunStatus::Stopped` with `completed:1,total:2` partial progress; unknown config fields ignored. `koharu-app/src/commands/import/zip.rs:121-158` — natural ordering (page2<page10), `__MACOSX`/`Thumbs.db` skip, unicode names, empty-archive rejection. `koharu-psd/src/writer.rs` — 3 PSD writer unit tests.
- Gap: **zero tests and zero retry logic in `koharu-translator`** [VERIFIED absence].

**BallonsTranslator** [VERIFIED]:
- pytest ~100 files; CI: **none** (release-only workflow).
- Representative: `tests/test_module_run_errors.py` — fake OCR/detector raising errors, asserting module-thread error surfacing; `tests/test_llm_translator.py` — mocked `httpx` transports, provider error payloads → mapped exceptions; `tests/test_text_transform_undo.py`, `test_canvas_save_state.py`; vertical-layout suite. No tests for export/PSD/CBZ, no model-inference tests.

## 2. Error-Handling Patterns

- **KŌMA**: session-log IPC with trusted-sender assert (`apps/electron/electron/modules/logging.ts`); renderer-crash auto-reload (`main.ts:601-611`), GPU-crash recovery (`main.ts:886`); auth error code→i18n-key normalization (`apps/auth-server/src/auth/error-normalization.ts:4-20`).
- **Koharu**: global panic hook → tracing + Sentry flush + native dialog + exit(1) (`crates/koharu/src/panic.rs:3-36`); per-crate `thiserror` enums (`QuotaExceeded`, `Api{status}`, …); UI toasts.
- **BT**: `create_error_dialog` dedupes repeated exception types, HEADLESS-aware (`utils/message.py:8-37`); auto pip-install + single retry on missing deps; cancellable downloads with HF-mirror rewriting.

## 3. Fragility Signals

- TODO/FIXME/HACK: BT 9; Koharu 45 total but 39 in vendored sys crates → ~6 first-party; KŌMA 7. Low debt.
- Runtime model downloads: all three violate a cloud-only, offline-capable Mode A.
- Platform branches: BT `framelesswindow/{win,mac,linux}_*.py`, `ocr_macos.py`, `ocr_windows.py`; koharu `hardware/hip/{windows,linux}.rs`; koma `src-tauri/src/win32.rs`.
- Hardcoded paths/time bombs: none material.

## 4. Risk Register (Zenith = Electron+TS, cloud-only, Arabic-first, Windows-first)

| # | Risk | Severity | Mitigation |
|---|------|----------|------------|
| R1 | **GPL-3.0** BallonsTranslator (`LICENSE`; `pyproject.toml:11`) — copying code infects Zenith | High | Treat as spec only; clean-room reimplementation; record provenance per feature |
| R2 | KŌMA MIT, Koharu MIT/Apache-2.0 — compatible | Low | Attribution + notices |
| R3 | Stack mismatch: Python/Qt and Rust/Tauri vs Node/Electron | High | Port algorithms (segmentation, autofit, natural sort); harfbuzzjs in TS |
| R4 | **Arabic/RTL gaps**: koharu-scene text component has no direction field; koma `renderText` Latin-hyphenation only; BT relies on Qt bidi | High | Add `direction`/`script` to text schema day 1; harfbuzzjs + bidi in TS; test presentation forms (U+FE70–FEFF) |
| R5 | Local-AI runtimes (koma mini-backend, koharu llama/diffusion/torch) conflict with cloud-only policy | High | Exclude entirely; AI gateway + mock provider; Mode-A purity test |
| R6 | KŌMA UI assumes auth-server session | Med | Strip auth; gateway-guard interface |
| R7 | Data-model conflicts (BT TextBlock JSON vs koharu ECS vs koma workspace doc) | Med | Canonical Zenith schema first; per-format import adapters + round-trip tests |
| R8 | Undo persistence: koharu history is in-memory session-only (`crates/koharu-scene/src/session.rs:18-26`) | Med | Persist history log in project store; test |
| R9 | **No translator retry/backoff anywhere** (koharu grep: 0) | Med | Implement in Zenith gateway with tests |
| R10 | Windows gaps: untested unicode/Arabic file paths | Med | Smoke on windows-latest; reuse koharu unicode-name zip test pattern |
| R11 | jsdom fragility (koma roundtrip tests polyfill Blob.arrayBuffer manually) | Low | Run storage tests in Node env, not jsdom |

## 5. Zenith Layer-1 Acceptance Test Plan (Vitest)

**(a) Project storage**
1. `project-roundtrip-preserves-doc` — integration. Arrange: ProjectStore.open(tmp); add 3 pages, layers, text blocks, 2 history entries. Act: save, close, reopen. Assert: page order/ids, layer tree, text payloads, history replayable, blob hashes equal.
2. `project-recovers-from-torn-write` — integration: corrupt newest state file, reopen, assert previous revision loads.

**(b) Import safety**
3. `import-folder-natural-order` — files `page2,page10,Page1` → numeric-aware order, case-folded.
4. `import-detects-duplicates-by-hash` — same bytes under 2 names → 1 page + warning entry.
5. `import-reports-missing-pages` — gap in numeric sequence → gap report.
6. `zip-rejects-path-traversal` — archive with `../../evil.png` and absolute entries → rejected, nothing written outside tmp.
7. `zip-skips-junk-and-preserves-unicode-names` — `__MACOSX/._x`, `Thumbs.db` skipped; `مجلد/صفحة.png` preserved.
8. `import-rejects-corrupt-and-oversize` — truncated PNG → per-file error; oversized file → size-limit error; import continues for valid files.

**(c) Editing-Only purity**
9. `mode-a-makes-zero-ai-calls` — spy AI-gateway; run full Mode-A pipeline. Assert zero translate/OCR/detect calls.

**(d) AI gateway**
10. `gateway-timeout-normalizes-error` — fake fetch never resolves; AbortSignal timeout → error code `AI_TIMEOUT`.
11. `gateway-retries-with-backoff` — fake fetch fails 2× with 500/429 (with `Retry-After`) then succeeds; assert 3 calls, backoff delays, result OK.
12. `gateway-budget-guard` — usage ≥ budget → next call refused with `AI_BUDGET_EXCEEDED` before fetch.
13. `gateway-usage-tracking` — N calls → N usage rows persisted.
14. `mock-provider-labeled` — metadata `id:"mock"`, `production:false`; UI banner string asserted.

**(e) Pipeline control**
15. `pipeline-stops-partial-success` — cancel token after page 1 of 2 → status `stopped`, completed=1, progress events in order.
16. `pipeline-skips-optional-steps-and-retries-single-step` — OCR disabled → no OCR stage; failing translation retried once; job history row persisted.

**(f) Export integrity**
17. `export-png-jpg-non-blank` — decode, assert ≥1 distinct pixel color and correct dimensions.
18. `export-cbz-ordered` — unzip, assert entry order matches page order.
19. `export-pdf-opens` — parse, assert page count.
20. `export-psd-layered` — write PSD, re-read layers (ag-psd), assert layer names/count match doc.

**(g) Arabic shaping/bidi**
21. `harfbuzz-joins-arabic` — shape `"سلام"` → glyph ids for medial/initial/final forms (not isolated codepoints); assert cluster mapping.
22. `bidi-rtl-line-order` — 2-line mixed `عربيabc 123` → visual order reversed per UAX#9; digits LTR runs preserved.
23. `autofit-shrinks-to-fit` — long Arabic string in small box → font size decreases until measured width ≤ box; no clipped glyphs.

**(h) Undo history persistence**
24. `history-save-restore` — 3 edits, save, close, reopen, undo×3 → original state; redo works; history survives reopen.

**(i) Windows build smoke (outline)**
25. CI job `windows-latest`: `npm ci && npm run build && npm test`; launch packaged exe via Playwright `_electron`, assert window visible, create project, add text, export PNG, assert file exists and non-blank; assert app functions with locale `ar-SA` and RTL UI.

**FILES EXAMINED:**
koma-studio: `LICENSE`, `package.json`, `.github/workflows/ci.yml`, `apps/tauri/vitest.config.ts`, `apps/electron/package.json`, `packages/interface/vitest.config.ts`, `packages/interface/src/workspace/dashboardWorkspace.serialization.roundtrip.test.ts`, `.../dashboardWorkspace.history.roundtrip.test.ts`, `src/pages/dashboard/lib/dropped-folders.test.ts`, `apps/electron/electron/{main.ts, modules/logging.ts, modules/session-log.ts}`, `apps/auth-server/src/auth/error-normalization.ts`, `apps/tauri/e2e/flows/exports.ts`, `packages/interface/src/i18n/langs/ar.ts`
koharu: `LICENSE-MIT`, `LICENSE-APACHE`, `.github/workflows/test.yml`, `crates/koharu-storage/src/tests.rs`, `crates/koharu-pipeline/src/tests.rs`, `crates/koharu-app/src/commands/import/zip.rs`, `crates/koharu-renderer/tests/rendering.rs`, `crates/koharu-translator/src/error.rs`, `crates/koharu-scene/src/session.rs`, `crates/koharu-psd/src/writer.rs`, `packages/koharu/tests/`
BallonsTranslator: `LICENSE`, `pyproject.toml`, `.github/workflows/release.yml`, `tests/test_module_run_errors.py`, `tests/test_llm_translator.py`, `ballontranslator/utils/message.py`, `ballontranslator/utils/download_util.py`, `ballontranslator/ui/module_manager.py`, `ballontranslator/ui/text_engine/horizontal_layout.py`, `ballontranslator/modules/translators/constants.py`

**UNCERTAINTIES & GAPS:**
- Shallow clones without installed dependencies: **no test suite was executed**; all claims are static analysis.
- BT's ~100 test files were sampled (5 read + listings), not exhaustively read.
- Whether BT/Qt Arabic rendering is visually correct was not verified at runtime.
- KŌMA e2e suite requires auth-server + mini-backend; pass/fail status unknown.
