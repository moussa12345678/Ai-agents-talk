# PRE-LAYER-3 — Central Defect Registry
Living document. Every defect requires: evidence, reproduction, root cause, surgical fix, regression test, before/after proof. Status lifecycle: OPEN → ROOT-CAUSED → FIXED → VERIFIED (or BLOCKED with reason).

## Severity Scale
CRITICAL (data loss/security/core function broken) · HIGH (major feature missing/broken vs claims) · MEDIUM (incorrect behavior, latent risk) · LOW (minor bug/hygiene) · INFO (documentation/policy)

---

## Registry

| ID | Sev | Module | Summary | Evidence | Found | Root Cause | Status |
|---|---|---|---|---|---|---|---|
| PL3-001 | HIGH | import | ImportService not wired to any IPC channel or renderer UI — no user-reachable image import path | ipc.ts:11,446 (import only re-exported); renderer has no import UI (P01-02) | P01 | TBD | OPEN |
| PL3-002 | HIGH | editor engines | 6 Layer-2 engines (textOps, maskOps, regionOps, contextEngine, inpaintPolicy, effects) are orphaned: never wired into IPC/agent/UI; L2 report presented them as delivered | P01-02 orphan scan (zero src importers) | P01 | TBD | OPEN |
| PL3-003 | HIGH | ai gateway | No OpenRouter-specific integration: generic openai-compat only; no /models discovery, no runtime capability detection, no streaming, no cross-provider fallback, no OpenRouter headers; defaults point to api.openai.com + gpt-4o-mini | providerRegistry.ts:27-36, openaiCompat.ts:23-31 (P01-06) | P01 | TBD | OPEN |
| PL3-004 | MEDIUM | renderer/editor | WYSIWYG divergence: renderer canvas text uses DOM/Chromium shaping+fonts while export uses HarfBuzz+bundle fonts — editor preview can differ from final output | EditorWorkspace.tsx:110-137 vs shaping.ts (P01-05) | P01 | TBD | OPEN |
| PL3-005 | MEDIUM | security/export | exportRun guard `req.targetDir.startsWith(projectsRoot)` — prefix bypass without separator/`..` normalization | ipc.ts:388 (P01-07) | P01 | TBD | OPEN |
| PL3-006 | MEDIUM | typesetting/bidi | bidi-lite lacks AN/EN classes, embedding controls (RLE/RLI/FSI/PDI), W4–W7; no UAX#9 conformance corpus | bidi.ts:12-111 (P01-05) | P01 | TBD | OPEN |
| PL3-007 | MEDIUM | security/restore | projectService.restore() has no archive size/entry limits (zip-bomb) and unvalidated zipFile path; latent (channel registered but not exposed in preload) | projectService.ts:510 (P01-07) | P01 | TBD | OPEN |
| PL3-008 | LOW | ai/errors | HTTP 501 classified retryable; KŌMA reference policy retries only 429/502/503/504 | errors.ts:56 (P01-04) | P01 | TBD | OPEN |
| PL3-009 | LOW | ipc | Dead IPC channels: projectRestore & fontsDir handled in main but not exposed in preload/ZenithApi | ipc.ts:202,442 (P01-02) | P01 | TBD | OPEN |
| PL3-010 | LOW | typesetting/fonts | Font fallback hardcoded to NotoNaskhArabic; NotoSansArabic bundled but never loaded; PropertiesPanel font list (Amiri/Cairo/Tajawal) cosmetic only | ipc.ts:154, runtime.ts:365, exportService.ts:82, PropertiesPanel.tsx:5 (P01-05) | P01 | TBD | OPEN |
| PL3-011 | LOW | ai/errors | Duplicate error classifiers: classifyHttpStatus (errors.ts:46) dead code vs private classify() in openaiCompat — drift risk | P01-06 | P01 | TBD | OPEN |
| PL3-012 | INFO | legal | No root LICENSE; package.json "UNLICENSEED" private — deliberate deferral, must be decided before any distribution | LICENSE_COMPATIBILITY_MATRIX.md §6.1 (P01-07) | P01 | TBD | OPEN (policy) |
| PL3-013 | INFO | security | CSP style-src 'unsafe-inline'; no setWindowOpenHandler/will-navigate guard | index.html:5, main.ts (P01-07) | P01 | TBD | OPEN |
| PL3-014 | INFO | tests | Static test-count discrepancy between two independent counters (176 vs 177); live run to resolve in Phase 04 | P01-09 vs P01-10 | P01 | TBD | OPEN |
| PL3-015 | INFO | repo hygiene | comms branch = 6 orphan swarm-bus commits (data-only, "never merge"); old local clone had 145 mode-bit-only dirty files (sandbox artifact) | git log origin/comms | P01 | n/a | DOCUMENTED |
| PL3-016 | HIGH | docs integrity | L2 final report overclaims: §12 "commands available to agent+IPC+tests" false (engines test-only); §6 "7 new Arabic agent commands" = parse-only regex; §16 "mask tools via existing IPC" false (no mask-write IPC) | L2_FINAL_REPORT §12/§6/§16 vs import graph (P02-05) | P02 | TBD | OPEN |
| PL3-017 | MEDIUM | agent | 7 new agent intents have NO executor — CORRECTED P10-05: lock/unlock-region DO have real executors (UPDATE regions SET locked); remaining parse-only: cleanup/review/typeset/fix-formatting/apply-font/set-mode-translation + mask-op (silent note) | zenithAgent.ts (P02-05, P10-05) | P02/P10 | refined | OPEN (narrowed) |
| PL3-018 | MEDIUM | multiple | L1-declared defects ALL still open: providerTest bypasses gateway (ipc.ts:329); OCR no dedupe (runtime.ts:249); usage store no eviction; backup >64MB silent skip (projectService.ts:496); hardcoded Arabic App.tsx:22; `any` lint warnings | P02-04 cross-check | P02 | TBD | OPEN |
| PL3-019 | LOW | CI | Secret scan: 3 prefixes only, misses .md/.env.example/.ps1/.sql/root; local-AI scan only exact quoted package names | ci.yml:27-40 (P02-06) | P02 | TBD | OPEN |
| PL3-020 | LOW | git hygiene | .gitignore missing `*.db`, `*.sqlite`, `*.sqlite3`, `*.tsbuildinfo` | P02-09 | P02 | TBD | OPEN |
| PL3-021 | INFO | packaging | NSIS installer never built — only win-unpacked dir; dist:win target not in workflow | P02-03/P02-06 | P02 | TBD | OPEN |
| PL3-022 | INFO | CI | No coverage threshold; eslint warnings pass CI (no --max-warnings=0) | P02-06 | P02 | TBD | OPEN |
| PL3-023 | INFO | CI | No BOM-regression guard (BOM was a real past defect) | P02-06 | P02 | TBD | OPEN |
| PL3-024 | INFO | docs/commits | Cosmetic overstatements: L1 gateway "8"→7, "104 files"→108; 4d09c8c mislabeled docs (contains fonts/CI); e2fa5e8 "agent shaper injection" unverifiable | P02-02/03/04 | P02 | n/a | DOCUMENTED |
| PL3-025 | CRITICAL | pipeline/agent | AwaitingUserError deadlock RUNTIME-CONFIRMED: editing step parks unconditionally (autonomy 'manual' hardcoded); run() never returns; renderer calls pipelineControl 0× and jobId invisible until too late; stop() lies (state→idle while parked); jobs-map leak. Restart-only recovery | runtime.ts:194-195, orchestrator.ts:173-175, zenithAgent.ts:249/265; P04-08 runtime proof (5 probes) | P03/P04 | root cause sharpened | OPEN |
| PL3-026 | HIGH | ipc/db | pageUpdateState upsert-only: deletes never persist — RUNTIME-PROVEN (deleted block+layer resurrect on reopen); deleteTextBlock never called | ipc.ts:239-255, projectService.ts:328; P04-06 live proof | P03/P04 | mechanism proven | OPEN |
| PL3-027 | HIGH | pipeline/db | OR-REPLACE + FK cascade wipes child text_blocks — CORRECTED: dangerous path is `cleanup` (id ':clean'), NOT typesetting (safe ON CONFLICT); live-proven 1→0 wipe | runtime.ts:356 + schema.ts:68; P04-06 runtime proof | P03/P04 | mechanism proven | OPEN (label corrected) |
| PL3-028 | HIGH | security/export | exportRun startsWith prefix-bypass — PoC VERIFIED (sibling dir + traversal); arbitrary mkdir+write | ipc.ts:388, exportService.ts:111 (P03-08) | P03 | TBD | OPEN (upgrades PL3-005) |
| PL3-029 | MEDIUM | security/restore | projectRestore: unvalidated absolute zipFile → arbitrary read oracle; no size/entry limits | ipc.ts:202, projectService.ts:510 (P03-08) | P03 | TBD | OPEN (upgrades PL3-007) |
| PL3-030 | MEDIUM | security/effects | effects.ts esc() identity — SVG XML injection into sharp (user-controlled colors) | effects.ts:25-27 (P03-08) | P03 | TBD | OPEN |
| PL3-031 | MEDIUM | ipc | Destroyed-window send throws → misclassified AI_NETWORK retryable (billed) + jobs leak; run() lacks try/finally | main.ts:63, ipc.ts:120/142/147/158 (P03-04) | P03 | TBD | OPEN |
| PL3-032 | MEDIUM | ai gateway | Abort/timeout misclassification (Error('TIMEOUT') ≠ AbortError → retried); backoff sleep ignores signal | openaiCompat.ts:34-41, gateway.ts:154 (P03-04) | P03 | TBD | OPEN |
| PL3-033 | MEDIUM | agent | Agent detect state leak: early return before try/finally → permanently busy | zenithAgent.ts:137-142 (P03-04) | P03 | TBD | OPEN |
| PL3-034 | MEDIUM | ipc/menu | 7 menu:* accelerators dead (broadcast, zero listeners); preload on() unknown→eventUsage mis-route | main.ts, preload.ts (P03-05) | P03 | TBD | OPEN |
| PL3-035 | MEDIUM | db | Zero transactions (torn writes); no migration path; missing page_id/region_id indexes | P03-06 | P03 | TBD | OPEN |
| PL3-036 | MEDIUM | db/tests | Schema-mirror covers PROJECT_SCHEMA only; APP_SCHEMA + api_usage DDL ×3 untested | database.ts:6-34, ipc.ts:125 (P03-06) | P03 | TBD | OPEN |
| PL3-037 | MEDIUM | errors/UX | No IPC error envelope; path leakage to UI; job.error never rendered; retry-step/re-run NO-OPs; AiError.toJSON dead; i18n error.* unused | P03-07 | P03 | TBD | OPEN |
| PL3-038 | MEDIUM | perf | No pixel-count cap; PSD ~960MB/layer OOM; no downscale before cloud upload | importService.ts:17, exportService.ts:175-184, runtime.ts:341 (P03-07) | P03 | TBD | OPEN |
| PL3-039 | MEDIUM | renderer/db | No optimistic-concurrency version; stale full-snapshot upsert clobbers pipeline writes; no page:updated event | store.ts:69-73 (P03-09) | P03 | TBD | OPEN |
| PL3-040 | LOW | undo | P09-05 CORRECTED: redo is functionally UNBOUNDED (200 redos proven) — "redoLen=1" was display-only ternary; true residuals: openPage wipes stack, restore() never called, historyApply empty stub, no coalescing (1 cmd/keystroke), 200-cap silent | commandStack.ts, store.ts:320-334 (P09-05 live) | P03/P09 | corrected | OPEN (residuals) |
| PL3-041 | LOW | renderer | StrictMode listener leak; ErrorBoundary reload never fires | store.ts:136, App.tsx:22 (P03-09) | P03 | TBD | OPEN |
| PL3-042 | LOW | dead code | 60% exports dead; mockTypes.ts; debug readFileSync re-export; 18 dead symbols | P03-02 | P03 | TBD | OPEN |
| PL3-043 | LOW | typesafety | Unvalidated pageIds → `!` deref ×6; style any-corruption; provider json any → '' translations | P03-03 | P03 | TBD | OPEN |
| PL3-044 | LOW | tests/ui | Fake zenith drift (no historyPush, page:{}, any-typed) — enforce `const fake: ZenithApi` | P03-05 | P03 | TBD | OPEN |
| PL3-045 | INFO | db schema | Dead tables bubbles/characters/font_profiles; edit_status stuck; ocr_result_id always NULL; glossary/meta never written | P03-06 | P03 | TBD | OPEN |
| PL3-046 | INFO | i18n | ~40 hardcoded Arabic strings (~30% UI bypasses i18n) | P03-09 | P03 | TBD | OPEN |
| PL3-047 | INFO | toolchain | Node MODULE_TYPELESS_PACKAGE_JSON warning (cosmetic) | P03-10 | P03 | n/a | DOCUMENTED |
| PL3-048 | HIGH | ai gateway | Provider pricing hardcoded NULL in upsert → budgetUsd enforcement UNREACHABLE in production (only requests-cap works) | providerRegistry/ipc upsert, P04-03 V-probe | P04 | TBD | OPEN |
| PL3-049 | MEDIUM | ai provider | PL3-049 CORRECTED by P13-02/10: silent hole = items[].text:"" (empty-text validation absent → empty translations + empty text_blocks typeset); literal content:"" burns 3 retries | openaiCompat (P13 live) | P04/P13 | mechanism corrected | OPEN (reworded) |
| PL3-050 | MEDIUM | ai provider | 200-OK HTML body → res.json() throws → misclassified AI_NETWORK retryable → 3 burned retries | openaiCompat.ts:53, P04-03 V4 live | P04 | TBD | OPEN |
| PL3-051 | LOW | ai provider | Chat request body lacks max_tokens/response_format; auth+body shape unpinned by tests | P04-03 V5 | P04 | TBD | OPEN |
| PL3-151 | HIGH | ai usage | Usage dropped entirely: TranslationResponse has NO usage field → all api_usage rows tokens+cost NULL; server usage.cost never read; budget-by-USD dead at 2 layers | openaiCompat/gateway contracts (P13-01/02/10 live) | P13 | root cause found | OPEN (compounds PL3-048) |
| PL3-152 | HIGH | ai validation | Empty-text validation absent: items[].text:"" → empty translation stored + region 'translated' + empty text_block typeset | runtime.ts:308-325 (P13-10 live) | P13 | TBD | OPEN (replaces PL3-049 mechanism) |
| PL3-153 | MEDIUM | ai errors | 408 non-retryable (should retry); abort-during-backoff sleeps full Retry-After; SSE error frames discard code; 403-moderation indistinguishable; X-RateLimit-Reset ignored | P13-06 (40-scenario matrix) | P13 | corrected spec ready | OPEN |
| PL3-154 | MEDIUM | ai provider | Reasoning models unusable (content:null→AI_BAD_RESPONSE×3); finish_reason:"length" silent truncation accepted | P13-02 V4/V5b | P13 | TBD | OPEN |
| PL3-155 | MEDIUM | ai vision | No detail param (33× cost variance); PNG-only inflates tokens 2-3×; zero vision tests | P13-02 | P13 | TBD | OPEN |
| PL3-156 | MEDIUM | ai registry | testConnection bypasses gateway: 0 usage rows, no budget/retry, empty-text 200 = ok:true (broken provider passes) | ipc.ts:329 (P13-10 live) | P13 | TBD | OPEN (extends PL3-018) |
| PL3-157 | INFO+ | ai specs | 8 implementation-ready specs: capability detection (452-model live catalog; inpainting=12 models only), SSE streaming, 2-layer fallback+circuit breaker, error taxonomy, usage ledger, budget UX, privacy mitigations, OpenRouter adapter | P13-03..10 | P13 | specs ready | READY-FOR-P20 |
| PL3-052 | LOW | agent NLU | Arabic router rigid: diacritics (اِكْتَشِف), lexical variants (اقتل النص), unanchored stop (توقف الآن) all → unknown; ambiguity untested | P04-04 live probes | P04 | TBD | OPEN |
| PL3-053 | LOW | tests/typography | Assertion traps: rlig-kill escapes shaping tests (lam-alef length===4 coincidental); autofit no-maximality; overlap test misses x-accumulation removal | P04-01 probes | P04 | TBD | OPEN |
| PL3-054 | INFO | import | unzipSync decompresses fully BEFORE entry-count check (guard order fragile — zip-bomb window) | P04-02 | P04 | TBD | OPEN |
| PL3-055 | INFO | tests hygiene | tests/tmp accumulates (22 dirs) — no cleanup between runs | P04-02 | P04 | TBD | OPEN |
| PL3-056 | HIGH | CI/windows | Windows workflow triggers main/layer-** only → PR #1 merged with ZERO Windows check; pre-layer-3 branch cannot be Windows-verified pre-merge | windows-build.yml triggers (P05-03/P05-10) | P05 | TBD | OPEN |
| PL3-057 | MEDIUM | CI | Secrets scan fails OPEN (2>/dev/null); misses sk-proj-/*.yaml/*.cjs/*.md/.env*; local-AI scan package.json-only | ci.yml scan steps (P05-01) | P05 | TBD | OPEN |
| PL3-058 | MEDIUM | CI/windows | pwsh "Typecheck + Build" swallows typecheck failure ($ErrorActionPreference=Continue; esbuild doesn't typecheck) | windows-build.yml (P05-05) | P05 | TBD | OPEN |
| PL3-059 | MEDIUM | CI | if-no-files-found:warn + smoke silent dev-electron fallback + stale-exe → green-with-zero-artifact possible | windows-build.yml + ps1 (P05-04) | P05 | TBD | OPEN |
| PL3-060 | LOW | CI | No permissions block; mutable major-tag action pinning; no concurrency group; no timeout-minutes | P05-05 | P05 | TBD | OPEN |
| PL3-061 | INFO | repo history | 5 failed "Publish to npm" runs (Oct29) on deleted v3.1.0 branch, SHAs absent from repo — remote re-seeded pre-L1; current code untouched | all-runs.json (P05-03/07/10) | P05 | n/a | DOCUMENTED |
| PL3-062 | INFO | deps | 24 npm audit moderate vulns; implicit-publish v27 break warning; deprecations | win-job.log (P05-02) | P05 | TBD | OPEN |
| PL3-063 | INFO | CI | 5/12 main SHAs never CI-covered (batch-push semantics): 80/80 & 88/88 claims first CI-proven at 23ece58, not at their commits | P05-03 | P05 | n/a | DOCUMENTED |
| PL3-064 | INFO | repo admin | Branch protection state UNKNOWN (403); direct pushes to main occurred → leans none. USER ACTION: require CI+Windows checks | P05-05/10 | P05 | n/a | USER-ACTION |
| PL3-065 | HIGH | electron | Drop-to-Navigate: no drop preventDefault + no will-navigate/setWindowOpenHandler → dropped local HTML runs WITH full zenith bridge (no compromise needed) | P06-04; main.ts | P06 | TBD | OPEN |
| PL3-066 | MEDIUM | renderer/CSP | img-src file: + unvalidated DB originalPath → arbitrary local-file render oracle | EditorWorkspace:104 + CSP | P06 | TBD | OPEN |
| PL3-067 | HIGH | security/restore | projectRestore can overwrite project zenith.db → poisons originalPath → chained FS writes (exploitation chain extending PL3-029) | P06-03 | P06 | TBD | OPEN |
| PL3-068 | MEDIUM | ipc/db | pageUpdateState: no pageId-ownership check → cross-page overwrite possible | ipc.ts:239-255 (P06-03) | P06 | TBD | OPEN |
| PL3-069 | HIGH | secrets | Corrupted vault file → raw non-AiError escapes → providerTest dead UI (no catch); no re-entry guidance | providerRegistry.ts:142/161/171 (P06-07 live) | P06 | TBD | OPEN |
| PL3-070 | MEDIUM | secrets | MemoryVault silent degradation: key gone after restart while hasKey=true; UI falsely claims secure; backendName dead | P06-07 F2 (live) | P06 | TBD | OPEN |
| PL3-071 | MEDIUM | lifecycle | No before-quit (no job-cancel/agent.stop/appDb.close); orphan jobs stuck 'running' forever; no startup sweep | main.ts:96 (P06-08) | P06 | TBD | OPEN |
| PL3-072 | MEDIUM | lifecycle | No render-process-gone handler; uncaughtException dialog leaks stack; NO unhandledRejection handler | main.ts:102 (P06-01/08) | P06 | TBD | OPEN |
| PL3-073 | LOW | dev/prod | ZENITH_DEV=1 not gated on !isPackaged → packaged app can silently downgrade to plaintext vault; no warning | ipc.ts:82 (P06-09) | P06 | TBD | OPEN |
| PL3-074 | LOW | packaging | Sourcemaps shipped in prod asar (8.1MB, main source disclosure); no prod build mode/minify | build.mjs + builder files (P06-05/09) | P06 | TBD | OPEN |
| PL3-075 | LOW | dead code | Version hardcoded '0.1.0-layer1'; devMockProvider setting dead; dead .env vars; subset wasm 683KB unused | ipc.ts:167 etc. (P06-05/09/06) | P06 | TBD | OPEN |
| PL3-076 | INFO | supply chain | No trustedDependencies allow-list; no prebuild-presence CI guard; renderer state hydration unvalidated (U+202E spoofing) | P06-06/04 | P06 | TBD | OPEN |
| PL3-077 | HIGH | pipeline | Typesetting stale-snapshot clobber RUNTIME-PROVEN: full stale objects written back after layout await — user text typed meanwhile silently lost | runtime.ts:414-426 (P07-05 live) | P07 | mechanism proven | OPEN (proves PL3-039) |
| PL3-078 | HIGH | services | No delete APIs (layer/region/page/chapter); deleteTextBlock 0 callers; Mask has NO write API at all | P07-02 CRUD matrix | P07 | TBD | OPEN |
| PL3-079 | MEDIUM | ipc/textImport | textImport off-by-one: accepts 0-based and 1-based (0-based lands one page early); out-of-range silently skipped | ipc.ts:256-295 (P07-09 static verify) | P07 | TBD | OPEN |
| PL3-080 | MEDIUM | services | Silent-ignore update gaps: text_blocks drops region_id/layer_id; regions drops language/direction/script; upsertRegion can never update edit_status/locked | projectService.ts:358 (P07-02/05) | P07 | TBD | OPEN |
| PL3-081 | HIGH | ipc/db | Torn pageUpdateState RUNTIME-PROVEN (layer moved + old text kept = user text lost); transaction wrapper = zero loss (fix proven) | ipc.ts:239-255 (P07-03 kill -9) | P07 | mechanism+fix proven | OPEN |
| PL3-082 | MEDIUM | pipeline | Rerun duplicates + oldest-draft-wins materialization; orphan ocr_results invisible | runtime.ts (P07-03) | P07 | TBD | OPEN |
| PL3-083 | MEDIUM | export | Export non-atomic: partial files (torn PDF 69/300MB), job row only on success, no target cleanup | exportService (P07-03) | P07 | TBD | OPEN |
| PL3-084 | MEDIUM | backup | Backup non-atomic (no temp+rename); no WAL checkpoint pre-zip; >64MB silent skip (strict <, no notify); torn zenith.db = project permanently unopenable | projectService.ts:496-507 (P07-03/04) | P07 | TBD | OPEN |
| PL3-085 | HIGH | ai pipeline | inpaintPolicy.decideInpaint/perPageUsd = DEAD CODE (tests only); pipeline cleanup bypasses per-page cap entirely | P07-08 live | P07 | TBD | OPEN |
| PL3-086 | MEDIUM | ai budget | Budget bugs: cost charged on error/cancelled attempts; pre-call check only; per-runId bypass; in-memory restart replenish; negative budget locks gateway | gateway/ipc (P07-08 live) | P07 | TBD | OPEN |
| PL3-087 | MEDIUM | db schema | Zero CHECK constraints (24 tables); 8 dangling FK cols (orphan vectors); 1 secondary index only; newId non-crypto | P07-01 live probes | P07 | TBD | OPEN |
| PL3-088 | MEDIUM | restore | No entry/total size caps (10k entries + bomb accepted); C:/x keys accepted; `..` substring false-rejects | projectService (P07-04) | P07 | TBD | OPEN |
| PL3-089 | MEDIUM | history | History PERSISTED-BUT-INERT: zero readers; historyApply empty stub; ADR-0007 undoability claim false; undo-after-restart impossible | P07-07 | P07 | TBD | OPEN |
| PL3-090 | LOW | db | busy_timeout implicit 5s = main-thread freeze on contention; DEFERRED txn BUSY_SNAPSHOT hazard | P07-05/10 | P07 | TBD | OPEN |
| PL3-091 | INFO | db | user_version=1 stamped unconditionally → downgrades v2 DBs (migration blocker; remove first) | database.ts:42/53 (P07-10 live) | P07 | TBD | OPEN |
| PL3-092 | HIGH | bidi | Arabic decimal separators ٫/٬ classed R → numbers CORRUPTED ("٣٫١٤" renders "١٤٫٣" = reads 14.3) | P08-03/04/10 live | P08 | class bug found | OPEN |
| PL3-093 | HIGH | bidi | Line-initial neutrals take first-strong dir (N2 violation) → "(mixed) نص" renders "صن ((mixed" — close-paren vanishes | P08-04/05 live | P08 | TBD | OPEN |
| PL3-094 | HIGH | layout | AutoFit fits() width-blind (returns fs33 for box where fs8-10 fit); overflow unclipped in export; RTL overflow spills wrong side | layout.ts:108-111 (P08-06 confirmed) | P08 | TBD | OPEN |
| PL3-095 | HIGH | layout | measure() shapes mixed text in ONE direction buffer → wrong glyph forms + width error +7.06% → wrong autofit | P08-05 gid comparison | P08 | TBD | OPEN |
| PL3-096 | MEDIUM | bidi | W2/AN missing: "2.0 Beta" order swap in RTL context (Chromium mismatch) | P08-05 (1/10 wrong) | P08 | TBD | OPEN |
| PL3-097 | MEDIUM | bidi | U+060C ، / U+066A ٪ classed R (really CS/ET) → Latin word order reversed around Arabic comma | P08-04 | P08 | TBD | OPEN |
| PL3-098 | MEDIUM | fonts | No fallback chain: CJK/Greek/Cyrillic/emoji = visible tofu (manga SOURCE is Japanese!); SansArabic identical coverage (useless); CJK font not bundled | P08-07 cmap probe | P08 | TBD | OPEN |
| PL3-099 | MEDIUM | layout | Baseline vs descender — P12-05 RE-SCOPED: real descent 0.26em (not 0.31em); lh1.6 safe; lh≤1.1 only +1.2px; mechanism (autofit ignores ink extents) real | layout.ts (P08-07/P12-05) | P08/P12 | re-scoped | OPEN (narrowed) |
| PL3-100 | MEDIUM | WYSIWYG | 7 measured divergence axes preview-vs-export (font +15%, bidi, autofit none in preview, baseline, LTR align map, bold ignored, bbox source) | P08-09 | P08 | quantified | OPEN |
| PL3-101 | MEDIUM | WYSIWYG | Preview uses layer.bbox, export prefers region.bbox → nudging agent layers moves preview not export | ipc.ts:417 vs EditorWorkspace (P08-09) | P08 | TBD | OPEN |
| PL3-102 | LOW | shaping/fonts | VF axes dead (bold preview-only); no features param; لإ GPOS font gap; orphan leading mark floats | P08-01/07 | P08 | TBD | OPEN |
| PL3-103 | LOW | UI-RTL | Compound Latin numbers reversed (no dir=ltr isolation); 17 hardcoded AR strings break EN; text layers keyboard-inaccessible; no aria-live; numeral inconsistency | P08-10 | P08 | TBD | OPEN |
| PL3-104 | LOW | layout | Whitespace collapsed (multi-space/tab/NBSP); vertical text absent (BT parity gap); kashida absent (deferred) | P08-06 | P08 | TBD | OPEN |
| PL3-105 | INFO+ | tests | GOLDEN CORPUS BUILT: 39 entries, 205 assertions, deterministic ×2, 3-tier spec — commit in Phase 20 to tests/fixtures/typography-corpus/ | P08-08 /tmp/p08-corpus | P08 | ready | READY-TO-COMMIT |
| PL3-106 | INFO | bidi | Intentional UAX#9 divergences (10-20, phone groups, -50) — product decision needed to codify | P08-03 | P08 | n/a | DOCUMENTED |
| PL3-107 | HIGH | effects | Gradient effect renders SOLID color (objectBoundingBox units + Y-flip) — only ever mock-tested | effects.ts (P09-03 real-render) | P09 | root cause found | OPEN |
| PL3-108 | MEDIUM | effects | outline w=0 / hollow w<0 sole effect → BLANK text; dup kinds last-wins; validateEffectStack never called in render path | P09-03 | P09 | TBD | OPEN |
| PL3-109 | HIGH | textOps | 4 proven bugs: literal $& leak; capitalize CORRUPTS Arabic (prepends alef); txt round-trip lossy; ReDoS 5.9s main freeze | textOps.ts (P09-02 live) | P09 | TBD | OPEN |
| PL3-110 | MEDIUM | editor | No editor lock during pipeline (both clobber paths proven UI-side); no page reload after job:progress | P09-09 | P09 | TBD | OPEN |
| PL3-111 | MEDIUM | renderer | Persist storm: per-keystroke full-snapshot IPC + historyPush + all-projects scan per save; silent void-persist drops | P09-09 | P09 | TBD | OPEN |
| PL3-112 | MEDIUM | export | Z-order undefined in export (no ORDER BY); 4 different orderings across app; order=10+len collisions | P09-09 | P09 | TBD | OPEN |
| PL3-113 | LOW | shortcuts | Ctrl+Shift+Z = undo (not redo); menu accelerators may intercept hardware Ctrl+Z in packaged app | P09-05 | P09 | TBD | OPEN |
| PL3-114 | LOW | editor | Newline destroyed in export wrap (DOM keeps — WYSIWYG break); ms layer-ID collisions; stale selection no-op pollution | P09-09 | P09 | TBD | OPEN |
| PL3-115 | LOW | editor | fontSize 0/NaN persistable; empty text kept as empty layer | P09-01 | P09 | TBD | OPEN |
| PL3-116 | INFO | parity | BT HAS find&replace + full affine transforms (angle, 8 handles, projective) — Zenith zero | P09-02/04 | P09 | n/a | DOCUMENTED |
| PL3-117 | HIGH | maskOps | morphBox catastrophically broken: dilate(1px)→full mask; erode(full 4000×2400)→4px; clamped-window phantom init; test asserts only ≤ | maskOps.ts (P10-01/02/04) | P10 | root cause found | OPEN |
| PL3-118 | HIGH | pipeline | Cleanup UNGATED on OCR/translation completeness: partial provider response → job completed + inpaint anyway → original art destroyed with no replacement text | runtime.ts (P10-09 live) | P10 | TBD | OPEN |
| PL3-119 | HIGH | pipeline | Cleanup mask = region bbox only; text beyond bbox never cleaned; polygon column WIPED to NULL by re-detection | runtime.ts (P10-09 live) | P10 | TBD | OPEN |
| PL3-120 | HIGH | pipeline | Same-ms ID collision (ctx_<ms>/tr_<ms>_<i>) → multi-page batch UNIQUE constraint crash | runtime.ts (P10-09 frozen-clock proof) | P10 | TBD | OPEN |
| PL3-121 | MEDIUM | cleanup | Cleanup capability = ZERO today (mock=identity sha-equal, provider throws, local analysis-only); full page re-sent per region (N× cost); mock warning dropped | P10-06/08 live | P10 | TBD | OPEN |
| PL3-122 | MEDIUM | agent/lock | Wrong-region lock bug: renderer hardcodes regionId:null → "unlock region 3" unlocks #1; router lacks unlock phrasing; success-note lies on no-op | AgentDashboard.tsx:22 (P10-05 live) | P10 | TBD | OPEN |
| PL3-123 | MEDIUM | maskOps | Crash/hang inventory: RangeError, infinite loops (Infinity), NaN passes all guards, wand dim-mismatch garbage, invert kills soft masks — validateMaskInput needed | P10-02 | P10 | guard list ready | OPEN |
| PL3-124 | MEDIUM | maskOps | Polygon +1px/row over-cover (triangle +36%); no holes; eraser-order wart (brush→erase→brush=0); group-undo no-op; reorder-undo corrupts | P10-01/04 | P10 | TBD | OPEN |
| PL3-125 | MEDIUM | regionOps | fitText binary-search non-monotone miss (14 vs 19); direction/vertical ignored; requiredScale +25% pessimism | P10-04 | P10 | TBD | OPEN |
| PL3-126 | LOW | pipeline | QC inspects ORIGINAL untranslated image (false positives); OCR on locked regions (wasted charge); context reads ALL project OCR unscoped | P10-09 | P10 | TBD | OPEN |
| PL3-127 | INFO | refutations | Locks/multi-region/multi-page REFUTED as defect risks (all runtime-proven OK) | P10-05/09 | P10 | n/a | DOCUMENTED |
| PL3-128 | INFO | parity | Zenith maskOps EXCEEDS BT breadth (BT lacks lasso/polygon/invert); BT has 7 real inpainters vs Zenith zero; BT masks = grayscale PNG per page | P10-07 | P10 | n/a | DOCUMENTED |
| PL3-129 | INFO | masks | Mask-persistence spec READY (hybrid polygon-JSON+gray-PNG BLOB; measured sizes; caps; undo full-copy; migration ALTER; effort M) | P10-03 | P10 | spec ready | READY-FOR-P20 |
| PL3-130 | HIGH | import/archive | Archive-bomb ROOT CAUSE: fflate preallocates declared-size buffers (subarray views defeat caps — 2GB passes 100MB cap); 4GB claim=RangeError uncaught; 3MB→3GB=OOM kill pre-guards; no cumulative-uncompressed cap | fflate 0.8.3 L2691 (P11-04 measured) | P11 | root cause found | OPEN |
| PL3-131 | MEDIUM | import | Non-zip archives (7z/PDF/PSD/corrupt) → raw uncaught throw, no envelope/filename; corrupt-CD-name → silent 0/0 | importService (P11-02) | P11 | TBD | OPEN |
| PL3-132 | MEDIUM | import | basename >255B → ENAMETOOLONG crash, whole import dies, tmp leaks | P11-03 | P11 | TBD | OPEN |
| PL3-133 | MEDIUM | import | Concurrent imports cross-contaminate (shared fixed tmpDir + index names; 15/15 proven) | P11-03 | P11 | TBD | OPEN |
| PL3-134 | MEDIUM | import | Lazy validation: corrupt pixel bodies import OK then throw later in pipeline; fflate never verifies CRC | P11-02 | P11 | TBD | OPEN |
| PL3-135 | MEDIUM | import/export | EXIF-rotated JPEG dims un-rotated; WEBP export absent (BT has); animated-webp behavior CONFLICTING (1 vs 3 pages — resolve P20) | P11-01/08 | P11 | TBD | OPEN |
| PL3-136 | LOW | import | Dedupe: cross-chapter blocks legit reuse; same-name-diff-content silently duplicated; delete+reimport forgets + orphans; dup-name zip entries last-wins | P11-06 | P11 | TBD | OPEN |
| PL3-137 | LOW | import | Silent skips (no feedback); false missing-page detection; ADS names accepted; extension gate cosmetic | P11-01/03 | P11 | TBD | OPEN |
| PL3-138 | INFO | import/tests | Comment claims tested jpg/webp/cbz but tests are PNG-only; import wiring spec READY (dialog+token+progress+cancel; M; first P20 deliverable) | P11-08/09 | P11 | spec ready | READY-FOR-P20 |
| PL3-139 | INFO | parity | Zenith export = strict superset of BT (PSD/PDF/CBZ/ZIP); gaps: folder-open unwired, BMP/JXL, webp export, docx/txt/md | P11-07 | P11 | n/a | DOCUMENTED |
| PL3-140 | HIGH | export/psd | PSD composite 100% BLACK (psd.imageData never passed; shipped evidence PSD black too); fix proven live | exportService + ag-psd (P12-01/05, 3 independent parsers) | P12 | root cause + fix proven | OPEN |
| PL3-141 | MEDIUM | export/psd | PSD >30000px uncaught throw; no PSB/ICC/resolution; text layers rasterized (not editable); prod readPsd +28%; 3× metadata | P12-01 | P12 | TBD | OPEN |
| PL3-142 | HIGH | export | Multi-chapter collision: per-chapter order but global numbering → ch2 overwrites ch1's 0001.png (proven) | importService:174 + exportService (P12-02) | P12 | root cause found | OPEN |
| PL3-143 | MEDIUM | export/jpg | q92 hardcoded; 4:2:0 red desaturation ~35%; transparent→BLACK flatten (JPG+CBZ); zero user options | P12-02/05 | P12 | TBD | OPEN |
| PL3-144 | MEDIUM | export/pdf | Text raster-only (no select/search/accessibility); pixelated zoom; producer leak; 0-page→blank A4; px=pt >14400pt; no sort guard | P12-03 | P12 | TBD | OPEN |
| PL3-145 | HIGH | export | 3k layers→SIGKILL (unbounded Promise.all); dup order→silent loss; format:'exe'→false success; symlink/traversal escape 5/5; no zip64 >4GB; locked regions exported unfiltered | P12-08 | P12 | TBD | OPEN |
| PL3-146 | MEDIUM | export | CBZ deflate-on-JPEG larger+slower; silent clobber; unsorted entries; PSD +276MB/page retained; concurrent exports both "succeed"; same-ms job IDs | P12-04/06/08 | P12 | TBD | OPEN |
| PL3-147 | INFO | refutation | PL3-099 magnitude refuted (0.26em real descent; lh1.6 safe) — registry re-scoped | P12-05 | P12 | n/a | DOCUMENTED |
| PL3-148 | INFO | fidelity | Per-layer geometry GOOD (Δ≤3px all formats); composite promise broken (region-teleport, z-order contradiction, PSD/CBZ black) | P12-05 | P12 | n/a | DOCUMENTED |
| PL3-149 | INFO | parity | BT = WYSIWYG by construction + 4 sidecar artifacts + quality controls + DOCX/TXT/MD + PS-bridge; Zenith superset on containers | P12-07 | P12 | n/a | DOCUMENTED |
| PL3-150 | INFO | perf | Export budget table + quick wins (jpg-embed 86×, parallel 1.69×, drop prod readPsd, 118 shape calls/region) | P12-09 | P12 | n/a | DOCUMENTED |

---
*Updated by each phase. Phase 20 triages, root-causes and repairs; Phase 21 stress-tests fixes; Phase 22 validates independently.*
| PL3-158 | HIGH | ai settings UI | SettingsPage cannot configure ANY provider: no baseUrl/model inputs (read-only spans); add-button hardcodes api.openai.com/gpt-4o-mini — DeepSeek/Mistral/xAI unreachable from UI despite IPC-level support | SettingsPage.tsx:72-91 (P14-04) | P14 | TBD | OPEN |
| PL3-159 | MEDIUM | masks/providers | maskToPng alpha semantics INVERTED vs OpenAI (alpha=mask-value vs alpha-0=edit) — normalization layer needed (internal: grayscale 255=repaint + per-adapter converters) | maskOps (P14-06) | P14 | spec ready | OPEN |
| PL3-160 | INFO+ | ai specs | Phase-14 specs: OpenAI deltas (json_schema strict; Node-24 FormData multipart sandbox-proven zero-deps), Gemini native, Anthropic deferred, abstraction upgrade (additive ~5d), mock-matrix oracle, MT deferral rationale | P14-01..10 | P14 | specs ready | READY-FOR-P20 |
| PL3-161 | HIGH | pipeline/mode-a | Mode-A VIOLATION: agent editing-pipeline default runCleanup:true attempts gateway.call('inpainting') in editing-mode projects (guard checks page.mode not project mode); configured provider = real API call | runtime.ts cleanup guard (P17-07 runtime-proven) | P17 | root cause found | OPEN |
| PL3-162 | MEDIUM | ipc/mode | setMode accepts arbitrary strings ('banana' verified) → invalid mode silently disables Mode-A guard | P17-07 A5 | P17 | TBD | OPEN |
| PL3-163 | MEDIUM | agent scope | Translation pipeline runs FIRST CHAPTER ONLY when pageId absent (no chapter/range selection) | runtime.ts:64-69 (P17-06) | P17 | TBD | OPEN |
| PL3-164 | MEDIUM | translation | Glossary: 3 divergent injection formats; note dropped; characterHints never passed; analyze() characters discarded | runtime.ts:294 + openaiCompat:73 (P17-04) | P17 | TBD | OPEN |
| PL3-165 | INFO+ | translation | CORRECTION: story_context IS written (P07-08 claim false now) but wrong scope; activation specs ready (contextEngine wiring + glossary/characters CRUD ≈2d); Arabic-aware prompt v2 delivered | P17-02/03/04 | P17 | specs ready | READY-FOR-P20 |
| PL3-166 | HIGH | ai detect | Dual bbox units: mock=px vs openaiCompat.detect=0-100% — no normalization; real detection geometry unusable (38%→38px sliver, fontSize 18→10 collapse) | openaiCompat + runtime (P18-01 live) | P18 | root cause found | OPEN |
| PL3-167 | HIGH | cleanup | analyzeFlatFill SEMANTIC INVERSION: samples ink not background → flat bubble rejected (std 137.7 vs BT 0.0), fillColor=TEXT color (fill black); adaptive 7/10 branch missing; $0 fast-path broken at decision layer | inpaintPolicy.ts (P18-05 measured) | P18 | root cause found | OPEN |
| PL3-168 | MEDIUM | ai detect | Hallucination unguarded: invented region @0.99 stored; confidence never gates; OOB regions accepted + silently clipped in export | openaiCompat prompt + runtime (P18-01/08) | P18 | TBD | OPEN |
| PL3-169 | MEDIUM | pipeline | No reading order (insertion order; no reading_order column; RTL band-sort absent — BT algorithm extracted); bubble_id doubly dangling | runtime.ts (P18-06) | P18 | spec ready | OPEN |
| PL3-170 | INFO+ | claims | FALSE-CLAIMS: SettingsPage 6-cap list (2-3 real); SYSTEM_ARCHITECTURE 7 kinds (2 exist) + phantom qc/ dir; translation pipeline UNREACHABLE real-only (OCR hard-fail pre-translation); mock inpaint identity poisons DB. Glyph-mask v1 prototype PROVEN (IoU 0.866, 130ms/page); bbox-rect over-masks 12.4×, destroys 21.3% art | P18-04/07/09 | P18 | prototype ready | OPEN |
| PL3-171 | INFO+ | legal | LICENSE DECISION: keep clean-room Option B; at-distribution license choice (all options open — zero GPL deps); rewrite-list = 1 cosmetic (estimateTokens echo); never copy BT code (v1 glyph mask from behavior spec; IoU-0.866 comparison permitted) | P19-02/04/05/10 | P19 | decision made | DOCUMENTED |
| PL3-172 | MEDIUM | packaging/legal | @img/sharp-win32-x64 + libvips-win32 prebuilds NOT installed → dist:win from Linux ships Linux binaries (functional + license blocker) | lockfile (P19-03) | P19 | TBD | OPEN |
| PL3-173 | INFO | legal | 8 errata to L1 license matrix (libvips LGPL-3.0 not 2.1; typescript-eslint MIT; CI license-check claim nonexistent; shipped-set 52 not 10; notices = distribution blockers); THIRD_PARTY_NOTICES absent; OFL ships ✓ (verified) | P19-03/06/08/10 | P19 | TBD | OPEN |
| PL3-174 | INFO+ | legal | 3 required legal docs delivered (gpl-reuse-analysis, third-party-license-inventory, reuse-strategy + errata); 17-row per-module reuse strategy; 6 binding process rules; 10-step distribution checklist | P19-06/09 | P19 | docs delivered | DONE (docs) |
