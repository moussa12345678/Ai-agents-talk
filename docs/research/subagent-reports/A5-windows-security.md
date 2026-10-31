# Subagent Report A5 — Windows Desktop & Security Agent

> تقرير وكيل التحليل A5. النطاق: توافق Windows والتغليف والأمان. للقراءة فقط.
> أُنتج أثناء تحليل Layer 1 بتاريخ 2026-11-01. النص الأصلي بالإنجليزية كما سلّمه الوكيل.

## 1. How each repo targets Windows

| | KŌMA Studio | Koharu | BallonsTranslator (BT) |
|---|---|---|---|
| **Windows artifact** | NSIS web-installer + portable zip via **electron-builder** [VERIFIED: `apps/electron/package.json` `build.win.target`, `build.nsis`]; Tauri shell also bundles MSI+NSIS [VERIFIED: `apps/tauri/src-tauri/tauri.conf.json`] | Tauri bundle "all" targets → NSIS setup.exe + MSI [VERIFIED: `crates/koharu/tauri.conf.json`] | **Portable zip only** (no installer) [VERIFIED: `scripts/build_win_minimal.ps1`] |
| **CI Windows job** | **MISSING** — `release-desktop.yml` builds Linux/macOS only; Windows built locally [VERIFIED] | **YES** — `windows-latest` in `.github/workflows/release.yml` + winget publish [VERIFIED] | **YES** — `windows-latest` runs `build_win_minimal.ps1` [VERIFIED] |
| **Code signing** | electron-builder `forceCodeSigning:true`; CSC_LINK env; `apps/tauri/scripts/sign-windows.ps1` (signtool SHA256) [VERIFIED] | SignPath cloud signing via `tauri.windows.conf.json` [VERIFIED] | **MISSING** — unsigned zip [VERIFIED] |
| **Auto-update** | `electron-updater@^6.8.1` declared but **never imported** in source [VERIFIED]; actual: GitHub Releases check + git-pull "source-sync" bridge [VERIFIED: `apps/electron/electron/preload.ts:688`]; runtime artifacts Ed25519-verified [VERIFIED: `electron/main.ts:209`] | Tauri updater plugin, minisign pubkey + `latest.json`, quiet install on Windows [VERIFIED: `crates/koharu/tauri.conf.json`, `packages/koharu/components/app/Updater.tsx`] | In-app self-updater: GitHub API → zip → `_safe_extract` → replace [VERIFIED: `ballontranslator/utils/updater.py:433-439`] |

Other Windows-specifics: KŌMA NSIS `installer.nsh` defaults INSTDIR to `D:\KŌMA Studio`, taskkills exe on uninstall. KŌMA hardens Electron with fuses (`runAsNode:false`, `enableEmbeddedAsarIntegrityValidation:true`, `onlyLoadAppFromAsar:true`, cookie encryption) and bytenode `.jsc` [VERIFIED: `apps/electron/package.json`].

## 2. User data storage paths

| | Path construction | Location on Windows |
|---|---|---|
| KŌMA (Tauri) | `app.path().app_data_dir()` [VERIFIED: `apps/tauri/src-tauri/src/services/api_client.rs:301-309`] → `secure-store/`, `fonts/`, `models/`, `workspace/` | `%APPDATA%\com.komastudio.desktop\…` |
| KŌMA (Electron) | `app.getPath("userData")` + `secure-store/` [VERIFIED: `apps/electron/electron/modules/llm-profiles.ts:44`] | `%APPDATA%\KŌMA Studio\secure-store` |
| Koharu | config: `~/.koharu/config.toml` [VERIFIED: `crates/koharu-config/src/lib.rs:34-35`]; projects: `Documents/Koharu/*.khrproj` A/B state files [VERIFIED: `crates/koharu-app/src/commands/project.rs:184-212`]; ML packages: `%LOCALAPPDATA%\koharu\packages` [VERIFIED] | dotfile + Documents + LocalCache |
| BT | `PROGRAM_PATH`-relative `config/config.json` [VERIFIED: `ballontranslator/utils/shared.py:36`] | **All inside install dir** (portable); breaks under `C:\Program Files` without admin |

KŌMA writes JSON atomically (temp → `replace_file`, private permissions, fsync) [VERIFIED: `api_client.rs:347-391`]; Koharu uses `atomicwrites` [VERIFIED].

## 3. Secrets handling (API keys)

- **KŌMA Tauri** — OS keyring (Windows Credential Manager), service `com.komastudio.desktop`, `Zeroizing` wrappers, Debug prints `[REDACTED]`; LLM keys addressed by (scope, profile-id), **never written to disk** — JSON profile files carry only `has_api_key` [VERIFIED: `services/secret_store.rs`, `services/llm.rs:1-4,194-197`].
- **KŌMA Electron** — `safeStorage.encryptString()` (DPAPI on Windows) → base64 envelope in `userData/secure-store`; reports `secureStorage.isEncryptionAvailable` [VERIFIED: `apps/electron/electron/modules/llm-profiles.ts:148-195,269`]. **This is the model to copy for Zenith.**
- **Koharu** — `koharu-secrets` crate: keyring service `"koharu"`, `SecretString` zeroize-on-drop, serde as `"[REDACTED]"` [VERIFIED: `crates/koharu-secrets/src/lib.rs:48-55`]. Keys fetched at call time; Codex OAuth tokens chunked into keyring.
- **BT** — LLM keys in `config/config.json` as XOR-obfuscated dicts using a **hardcoded app key**; own docstring: "This is not a secure password vault" [VERIFIED: `utils/secret_store.py:14-16,59-109`]. Profile **export writes the plaintext key** into the exported JSON [VERIFIED: `utils/llm_profiles.py:450`].
- **Committed keys scan** — no `sk-…` secrets in any repo. BT hardcodes a **Google Lens web-frontend API key** (`AIzaSyDr2…`) [VERIFIED: `modules/ocr/ocr_lens_proto.py:254`] — Google's public client key, not a project secret, but still a committed third-party credential. KŌMA/Koharu pin only public updater keys — correct practice.
- **Log leakage** — KŌMA redacts SecretString Debug; no `api_key` logging found. BT: keys sit in config.json and exports (exposure path exists regardless of logs).

## 4. File/archive handling security

- **KŌMA** — hand-rolled zip reader with `resolveSafeZipEntryTarget`: rejects empty, >400 chars, `\`, NUL, leading `/`, and any `""`/`.`/`..` segment [VERIFIED: `apps/electron/electron/modules/mini-backend-runtime-parts.ts:183-198,225-323`]; downloads checksummed, extracted to temp then atomically renamed [VERIFIED]; runtime manifests Ed25519-verified; deletions symlink/junction-safe with a Windows `is_symlink_dir` branch [VERIFIED: `apps/tauri/src-tauri/src/commands/desktop/paths.rs:28-51`]. No shell-outs to 7z/ImageMagick.
- **Koharu** — imports (zip/cbz/rar/pdf) extracted **to memory buffers**, never to disk → no traversal surface; junk files filtered (`__MACOSX`, `Thumbs.db`) [VERIFIED: `crates/koharu-app/src/commands/import/{mod,zip,rar}.rs`]. Runtime package install uses `enclosed_name()` (None on escaping paths) and contained tar unpack [VERIFIED: `crates/koharu-runtime/src/source/archive.rs:26-52`].
- **BT** — `shutil.unpack_archive` with **no explicit traversal check** (relies on CPython zipfile sanitization) [VERIFIED: `utils/download_util.py:480-526`]; updater `_safe_extract` does resolve+parents check but no symlink refusal. **Shell-out risk**: `subprocess.Popen("explorer.exe /select,"+p, shell=True)` — string concat with `shell=True` is a command-injection surface for crafted filenames [VERIFIED: `ui/mainwindow.py:2425`]; similar in `ui/ps_bridge_dialog.py:647-649`. In-app **pip/uv package installation at runtime** executes downloaded code — large trust surface.

## 5. Native dependencies & Windows x64 prebuilts

- **KŌMA** — Node side: only `electron`, `electron-winstaller`, `esbuild`, `msw` need postinstall binaries (all ship Windows prebuilts, `trustedDependencies`) [VERIFIED]; heavy ML in Python sidecar via `extraResources`.
- **Koharu** — Rust workspace incl. `tauri-runtime-cef` (very large native CEF binary); libtorch DLLs downloaded at runtime from PyPI wheels [VERIFIED: `crates/koharu-runtime/src/runtime/packages/torch.rs:24-49`]. JS UI has no native npm modules.
- **BT** — pure-Python wheels with Windows markers (`pywin32`, PyQt6, numba, opencv) [VERIFIED]; heavy ML installed on demand.

## 6. Recommendations for ZENITH

**(a) Packaging pipeline.** Follow KŌMA, not BT. `electron-builder` with `win.target: ["nsis","portable"]` (prefer classic `nsis` over `nsis-web`), `oneClick:false`, `allowToChangeInstallationDirectory:true`, `perMachine:false` by default. Keep KŌMA's fuse set. Add a GitHub Actions `windows-latest` job (KŌMA lacks one) producing NSIS exe + portable zip + `latest.yml`, with signing hooks left as documented env (`CSC_LINK`/`CSC_KEY_PASSWORD`); never disable signing silently. For updates, actually wire `electron-updater` against a signed `latest.yml`, or drop the dependency.

**(b) Data layout.** Single root: `%APPDATA%\ZenithAIMangaStudio\` (Electron `app.getPath("userData")`), subdirs `projects/`, `db/`, `logs/`, `fonts/`, `cache/`, `secure-store/`. Never write to the install dir (BT's fatal flaw). Write JSON/DB atomically (temp file + rename).

**(c) API key storage.** Copy KŌMA Electron exactly: `safeStorage.encryptString()` (DPAPI-backed on Windows) → base64 envelope in `userData/secure-store`; keys never in project files, never in exports (BT exports plaintext keys — forbid: exports contain only profile metadata + `has_key`), never in logs (scrub `Authorization` headers). UI shows masked `…last4`. Fallback UX if DPAPI unavailable: refuse to persist rather than plaintext. Mode B resolves keys at request time in the main process only — renderer never receives the raw key.

**(d) Safe archive extraction (CBZ/ZIP import).** Enforce: entry-name validation (reject absolute, `\`, NUL, >400 chars, `..`/`.`/empty segments — KŌMA's `resolveSafeZipEntryTarget` is a ready-made spec), per-entry and total size caps, symlink/junction refusal, extraction into `cache/` temp then atomic move, accept only store/deflate, cap entry count, verify checksums for downloads.

**(e) Windows acceptance-test pitfalls.** Encode tests for: (1) long paths >260 chars; (2) UNC/network paths + OneDrive placeholders; (3) file locking (save while Explorer preview locks image); (4) AV false positives on unpacked Electron dirs; (5) per-user vs per-machine install + upgrade-in-place over a running app; (6) reserved filenames (`CON`, `NUL`, Arabic-only filenames, RTL-marked names in zip entries); (7) unsigned-installer SmartScreen warning flow; (8) `explorer.exe /select` with special chars via argument-list spawn (never `shell:true`); (9) DPAPI unavailability → graceful key-store failure; (10) app data migration when `%APPDATA%` is redirected (roaming profiles).

---

**FILES EXAMINED:**
koma-studio: `apps/electron/package.json`; `apps/electron/resources/installer.nsh`; `apps/electron/electron/{main.ts, preload.ts}`; `apps/electron/electron/modules/{llm-profiles.ts, mini-backend-runtime-parts.ts, mini-backend-runtime-install.ts, session-log.ts}`; `apps/tauri/src-tauri/{tauri.conf.json, src/services/{secret_store.rs, llm.rs, api_client.rs, fonts.rs}, src/commands/desktop/paths.rs, src/win32.rs}`; `apps/tauri/scripts/sign-windows.ps1`; `.github/workflows/{release-desktop.yml, ci.yml}`
koharu: `crates/koharu/{tauri.conf.json, tauri.windows.conf.json, Cargo.toml}`; `crates/{koharu-secrets/src/lib.rs, koharu-config/src/lib.rs, koharu-app/src/commands/{import/*.rs, project.rs, lifecycle.rs}, koharu-runtime/src/{store.rs, source/archive.rs, runtime/packages/torch.rs}, koharu-agent/src/codex/token_store.rs}`; `packages/koharu/components/app/Updater.tsx`; `.github/workflows/release.yml`
BallonsTranslator: `.github/workflows/release.yml`; `scripts/build_win_minimal.ps1`; `ballontranslator/utils/{shared.py, config.py, secret_store.py, llm_profiles.py, updater.py, download_util.py, logger.py(جزئي)}`; `ballontranslator/modules/llm_chat.py`; `ballontranslator/modules/ocr/ocr_lens_proto.py`; `ballontranslator/ui/{mainwindow.py, ps_bridge_dialog.py}`

**UNCERTAINTIES & GAPS:**
1. KŌMA CI has **no Windows runner** [VERIFIED in-repo]; the local Windows build path is unverified by CI and could not be run (read-only mandate).
2. Shallow clones omit history/branches; artifacts not downloadable for inspection.
3. BT log-leak audit was grep-based, not exhaustive.
4. KŌMA "source-sync" updater security controls not traced end-to-end.
5. Koharu CEF provenance/version pinning on Windows not analyzed.
6. Behavior claims (fuses, Defender false positives) are config-level inferences, not runtime-tested.
