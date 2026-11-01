# PRE-LAYER-3 — PHASE 05: GitHub Actions & Workspace Audit
**Status: PASSED (9/10 first-pass + 1 retry; P05-09 initial attempt context-timeout — retried successfully)** | Agents: P05-01 … P05-10

## الملخص التنفيذي
أدلة CI حقيقية مُستخرجة من GitHub API: **Windows أثبت فعلياً 177/177 اختباراً (26.31 ث) على windows-latest + التغليف + التشغيل ("PID 5904 alive")**، وكل ادعاءات Windows في تقارير الطبقات السابقة صادقة. لكن اكتُشفت ثغرات خطيرة في بوابة CI نفسها: **PR #1 دُمج بدون أي فحص Windows** (workflow لا يُشغَّل على PRs ولا على فرع العمل الحالي `pre-layer-3/**`)، فحص الأسرار **يفشل مفتوحاً** (2>/dev/null)، خطوة Typecheck على Windows **تبتلع فشل Typecheck** (pwsh دون ErrorActionPreference)، ورفع Artifact يسمح بنجاح أخضر مع صفر ملفات (warn + fallback صامت إلى dev-electron). كما وُجدت 5 تشغيلات npm فاشلة على SHAs غير موجودة في المستودع (دليل إعادة بذر التاريخ البعيد قبل Layer 1) — لا تمس كدنا الحالي لكنها تُوثَّق.

## 1. Real CI Evidence (fetched via API)
- 26 total runs, 3 workflows historical (CI, Windows Build & Smoke, "Publish to npm" — deleted). All run_attempt=1 — **zero re-runs, no green-by-retry**.
- Main @ a12ae17: CI quality 9/9 steps green (56s); Windows 12/12 steps green: npm ci → typecheck+build → **vitest 177/177 @ 26.31s** → electron-builder (electron 45.2.1, win-unpacked, asar integrity, unsigned) → smoke ("App process is alive (PID 5904)" → PASSED) → artifact zenith-windows-unpacked (339 files, 192,515,075 B, SHA-256 6fe4e063…, downloadable, 90d default retention).
- Windows failures history = environmental only (CRLF schema-mirror @23ece58 — mechanism empirically confirmed: esbuild normalizes CRLF inside template literals; ps1 BOM @e1aa8cf — PS5.1 parses BOM-less UTF-8 as cp1252). **No logic failure on Windows ever.**
- Local replay (P05-08): VALID stand-in for ci.yml quality job — lockfile sha256-identical, node_modules/.package-lock.json byte-identical, no install-script side effects (electron 45.2.1 has no postinstall), linux-x64 prebuilds present, replay #4 = 177/177 @7.27s. Windows workflow has NO local equivalence (win32 binaries/ps1/packaging).

## 2. CI Gate Integrity Defects (new)
| ID | Sev | Finding |
|---|---|---|
| PL3-056 | HIGH | Windows workflow triggers only `main`/`layer-**` → **PR #1 merged with ZERO Windows check**; pre-layer-3 fixes currently cannot be Windows-verified pre-merge |
| PL3-057 | MED | Secrets scan **fails open** (`2>/dev/null` swallows grep exit 2); misses `sk-proj-` pattern, *.yaml/*.cjs/*.md/.env*; local-AI scan = package.json only (transitive invisible) |
| PL3-058 | MED | Windows "Typecheck + Build" pwsh step: default $ErrorActionPreference=Continue — **typecheck failure swallowed if build succeeds** (esbuild doesn't typecheck) |
| PL3-059 | MED | Artifact upload `if-no-files-found: warn` + smoke's silent dev-electron fallback + stale-exe (dir not cleaned) → green-with-zero-artifact possible |
| PL3-060 | LOW | No permissions block (default token perms); actions pinned to mutable major tags; no concurrency group (4 duplicate runs), no timeout-minutes |
| PL3-061 | INFO | 5 failed "Publish to npm" runs (Oct 29) on branch v3.1.0 with SHAs absent from repo — remote history re-seeded pre-Layer-1; 5th workflow deleted; does not touch current code; documented |
| PL3-062 | INFO | 24 npm audit moderate vulns; electron-builder v27 implicit-publish break warning; Node-20/punycode deprecations |
| PL3-063 | INFO | Only 7/12 main SHAs CI-covered (batch-push semantics): 1b7e64e (80/80 claim) & e2fa5e8 (88/88 claim) never ran CI at their own commits — first CI-proven at 23ece58 |
| PL3-064 | INFO | Branch protection state UNKNOWN (API 403 = token lacks admin:read OR none configured); direct pushes to main occurred → leans none. **USER ACTION REQUIRED**: require CI+Windows checks on main |

## 3. What "Green" Proves / Does NOT Prove (definitive)
PROVEN on Windows: strict typecheck (when not swallowed), full suite logic, packaging, process-launch, 12s liveness.
NOT PROVEN: window/renderer content (no MainWindowHandle/title/Responding/console assertions — a blank window or JS error dialog PASSES), NSIS installer (never built), signed builds (deferred), on-screen Arabic font rendering, Photoshop PSD compatibility, interactive GUI.
Structurally CI-blind (P05-06): all seam defects (IPC/store), runtime hangs, delete-persistence, provider protocol edge-cases, budget math, export guard — because the suite is service-level-green (42% mutation kill-rate).

## 4. Windows Claims Honesty Audit (P05-09)
All L1/L2 Windows claims: HONEST or HONEST-WITH-LIMITS, **zero OVERSTATED**. L1 honestly deferred 2 items (resolved later: launch smoke ✓; NSIS still unbuilt). L2's "first time green" framing matches real run history. Only slightly-strong wording: "Windows: بلا مخاطر مفتوحة" (§13.3).

## 5. Phase-20 CI Upgrade Plan (P05-06, prioritized by defects-caught/effort)
1. (S) IPC contract test — catches PL3-001/009/016/034 class. 2. (S) DB delete→reopen test — PL3-026/027. 3. (S) Adversarial guard tests (exportRun/restore/esc) — PL3-028/029/030. 4. (XS) BOM grep gate — PL3-023. 5. (M) Gateway fetch-level fakes + pricing assert — PL3-008/032/048/049/050/051. 6. (M) Pipeline liveness test — PL3-025/033. 7. (S) `--max-warnings=0` after burn-down. 8. (M) coverage-v8 thresholds on critical modules. 9. (XS) fail-closed secrets scan + junit reporter + retention-days. 10. (M) knip orphan gate (baseline). 11. (L, optional) stryker on 2 modules.
Plus workflow fixes: triggers to include PRs + `pre-layer-3/**`; concurrency+timeout; permissions: contents: read; SHA-pin actions; split Windows typecheck/build; `--publish never`; smoke window-assertions (MainWindowHandle≠0, title, Responding) + stdout capture + screenshot artifact; `if-no-files-found: error`.
NOT for CI: real provider calls, full stryker, pixel-diff visual tests, ubuntu electron-launch e2e.

## 6. Note on Anomalies
Log timestamps 1h before run created_at (author TZ +0100 vs UTC) — explained by timezone, not fabrication; 87dca76 run-id/created-order inversion noted (GitHub ordering quirk) — no re-run/retry anywhere. comms branch structurally cannot trigger CI (no .github in its root).

**GATE: PASSED — proceed to PHASE 06.**
