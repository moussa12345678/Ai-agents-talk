# PRE-LAYER-3 — PHASE 06: Electron & Windows Security Audit
**Status: PASSED (audit complete; Electron posture 7/10)** | Agents: P06-01 … P06-10

## الملخص التنفيذي
نواة عزل Electron **ممتازة** (contextIsolation+sandbox+nodeIntegration:false، قنوات ثابتة فقط، لا ثغرات XSS، لا تسريب مفاتيح عبر IPC). لكن الطبقة الثانية من الدفاعات **غائبة** (no window-open/navigate/permission handlers)، وثغرة جديدة جدية: **Drop-to-Navigate** — إفلات ملف HTML محلي على النافذة يجعله يُحمَّل ويشتغل مع جسر `window.zenith` كاملاً (providerSetKey, exportRun...) دون أي اختراق. كذلك: ملف Vault تالف = انهيار صامت للواجهة، لا دورة حياة إغلاق (وظائف يتيمة stuck running للأبد)، sourcemaps كاملة تُشحن في asar، وprojectRestore يمكنه الكتابة فوق قاعدة بيانات المشروع. التغليف سليم (N-API prebuilds تعمل على Windows فعلياً) وNSIS لم يُختبر قط.

## 1. Checklist Scorecard (P06-10, official 17-item checklist)
✅ COMPLIANT (11): loadFile-only, no webview, contextIsolation, sandbox, privileged-code-main-only, nodeIntegration off, remote N-A, webSecurity on, preload typed-wrappers-only (no shell/dialog/ipcRenderer leak), Electron 45.2.1, zip-hardened + server-generated IDs.
⚠️ PARTIAL (3): IPC validation (0 fully validated / 12 partial / 3 unvalidated of input-bearing handlers — P06-03 matrix); CSP (style-src unsafe-inline + img-src file: data:); input neutralization (no U+202E/bidi-control stripping).
❌ VIOLATION (3): no permission-request handler; no setWindowOpenHandler; no will-navigate blocker.
**Posture 7/10** — second-line controls presuppose renderer compromise, which is tightly constrained; real residuals are pre-renderer: decompression-bomb DoS (unzipSync inflates before caps) + native image-parser surface.

## 2. New Critical/High Findings
| ID | Sev | Finding | Evidence |
|---|---|---|---|
| PL3-065 | HIGH | **Drop-to-Navigate attack**: no dragover/drop preventDefault + no will-navigate → dropping a local HTML file navigates the window and runs hostile JS WITH the full zenith bridge (no compromise needed) | P06-04 #3; main.ts missing handlers |
| PL3-066 | MED | img-src `file:` + unvalidated DB `originalPath` → renderer renders arbitrary local files (existence/info oracle) | EditorWorkspace:104, index.html CSP |
| PL3-067 | HIGH | projectRestore can overwrite project `zenith.db` → poisons originalPath → chained FS writes in pipeline/export (extends PL3-029 into an exploitation chain) | P06-03 chain analysis |
| PL3-068 | MED | pageUpdateState upserts by row id with NO pageId-ownership check → cross-page overwrite | ipc.ts:239-255 |
| PL3-069 | HIGH | Corrupted vault file → raw "Failed to decrypt" escapes (not AiError); SettingsPage onClick has no catch → silent dead UI; no key re-entry guidance | providerRegistry.ts:142/161/171, gateway.ts:97 (live-proven P06-07) |
| PL3-070 | MED | MemoryVault silent degradation: Linux/headless → key gone after restart while DB hasKey=true; UI falsely says "stored securely"; backendName() dead | P06-07 F2 (live-proven) |
| PL3-071 | MED | No quit lifecycle: no before-quit (no job cancel / agent.stop / appDb.close); orphan jobs stuck 'running' forever (no startup sweep) | main.ts:96, runtime.ts |
| PL3-072 | MED | No render-process-gone handler (renderer crash = silent hang); uncaughtException dialog leaks full stack; NO unhandledRejection handler | main.ts:102 |
| PL3-073 | LOW | ZENITH_DEV=1 not gated on !app.isPackaged() → env var in user shell silently downgrades PACKAGED app to plaintext key storage; no warning UI | ipc.ts:82 (P06-09) |
| PL3-074 | LOW | Sourcemaps shipped in prod asar (main.cjs.map 4.1MB = full main source; 8.1MB total); no prod build mode (no minify) | build.mjs, electron-builder files |
| PL3-075 | LOW | appInfo version hardcoded '0.1.0-layer1'; devMockProvider setting is DEAD CODE (never consumed); dead .env.example vars (ZENITH_TEST_*, ZENITH_DEV_MOCK_PROVIDER); harfbuzz-subset.wasm 683KB dead weight | ipc.ts:167 (P06-05/09/06) |
| PL3-076 | INFO | No trustedDependencies allow-list; no prebuild-presence CI guard; renderer state hydration unvalidated (bidi U+202E spoofing, no shape caps) | P06-06/04 |

## 3. IPC Handler Matrix (P06-03, 33 handlers)
18 no-input (safe) · 15 input-bearing: 0 fully validated, 12 partial, 3 unvalidated. Riskiest: exportRun (CRIT, PL3-028), projectRestore (HIGH + PL3-067 chain), pageUpdateState (HIGH, PL3-026/068), pipelineRun (pageIds never checked vs DB — TypeError mid-run), providerUpsert (baseUrl arbitrary → key-bearing fetch), providerTest (raw e.message to renderer), historyPush (arbitrary JSON, no txn), projectSetMode (enums unvalidated), settingsSet (key whitelist missing). Cross-handler paths from renderer: restore `zip` ❌, export `targetDir` ❌, provider `baseUrl` ❌. projectDelete handler DOES NOT EXIST; projectClose is a no-op.

## 4. Packaging & Native Chain (P06-05/06) — VERDICT: production-ready
- asar:true + asarUnpack covers ALL natives (sharp/@img/better-sqlite3); better-sqlite3 13.0.3 ships ALL 8 prebuilds in-tarball (win32-x64.node present even on Linux install) — N-API v10, ABI-stable across Electron upgrades; npmRebuild:false therefore SAFE; Windows CI launch (PID 5904) proves the chain end-to-end.
- Fonts readable from asar (fs asar-transparent, HB reads bytes); sharp gets Buffers/userData paths only; DBs all in userData (nothing in asar).
- No updater (electron-updater absent) → statically safe; CSC empty = unsigned (documented user decision); `publish: never` not pinned.
- NSIS/portable targets configured but NEVER built (CI runs --dir only) — Phase 20 must add real NSIS evidence.
- Fixes: exclude `*.map` from files; version via app.getVersion(); drop subset wasm; harfbuzzjs unpack unnecessary.

## 5. Secrets-at-Rest (P06-07, live-proven experiments)
POSITIVE: no IPC returns keys (hasKey only); no key in api_usage/logs; per-request read (no cache); baseUrl/kind change drops key (anti-redirection, live-proven); .env ignored; no dotenv.
DEFECTS: PL3-069 (corrupt vault = crash not degrade), PL3-070 (silent MemoryVault degradation), DevFileVault 0600 plaintext by design (ZENITH_DEV), SafeStorageVault TOCTOU smell (builds plaintext Buffer before availability check), redact() leaks sk- first-8-chars by design, no rotation, AES-CBC (not AEAD) on Linux/macOS via oscrypt.

## 6. Lifecycle & Crash (P06-08)
Autosave de-facto per-keystroke (fire-and-forget, unordered, races); masks never persisted; WAL ON + FULL sync default (crash-safe at statement level) but NO transactions → torn multi-table writes; no before-quit/will-quit flush; no orphan-job recovery; macOS close-mid-pipeline chain: destroyed win → webContents.send throws → cascade.

## 7. Dev/Prod Parity (P06-09)
Single build for dev+prod (parity by construction); mock provider always seeded but clearly labeled ("وهمي — للاختبار") and never auto-enabled (devMockProvider setting dead); no isPackaged gating anywhere; 2 console.* in src (both redacted/error); 0 TODO/FIXME.

## 8. Adversarial Refutations (P06-10 — honest risk calibration)
CSP unsafe-inline = LOW (no HTML injection sink exists; React auto-escapes; connect-src falls back to self). exportRun bypass = MED-LOW (requires renderer RCE first; writes binary files with fixed names). baseUrl SSRF = LOW (user-configured desktop = self-inflicted; key dropped on change). This calibration matters for Phase 20 prioritization: **drop-to-navigate (PL3-065) and decompression-bomb (PL3-054) outrank all three.**

**GATE: PASSED — proceed to PHASE 07. Windows runtime claims limited to CI evidence (tests+packaging+12s-alive); GUI/NSIS/signed = UNPROVEN, honestly stated.**
