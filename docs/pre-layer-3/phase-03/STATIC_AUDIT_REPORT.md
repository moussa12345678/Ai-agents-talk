# PRE-LAYER-3 — PHASE 03: Full Static Code Audit
**Status: PASSED (audit complete; 23 new defects registered for Phase 20)** | Agents: P03-01 … P03-10

## الملخص التنفيذي
Toolchain حقيقي: **Typecheck ✓ (strict) | Lint ✓ (0 errors / 108 any-warnings) | Build ✓ | Tests 177/177 ✓** — أكدها وكيل مستقل بإعادة التشغيل مرتين (deterministic). لا توجد اعتماديات دائرية (طريقتان مستقلتان). لكن التحليل الساكن العميق كشف **عيوباً خطيرة مخفية تحت الاختبارات الخضراء**: تجمّد خط الأنابيب عند AwaitingUserError مع أوامر تحكم معطلة، حذفٌ لا يُثبَّت في قاعدة البيانات (upsert-only)، OR REPLACE يحذف كاسكادياً كتل النص، صفر Transactions، مسار تصدير قابل للالتفاف (PoC محقق)، وحقن SVG في effects. كل عيب موثق بملف:سطر في السجل المركزي.

## 1. Toolchain Ground Truth (main agent + P03-10 independent re-run)
| Check | Result | Independent confirmation |
|---|---|---|
| `npm run typecheck` | exit 0 (strict + noUncheckedIndexedAccess both configs) | ✓ exit 0, 5.90s, both projects clean |
| `npm run lint` | exit 0 — 0 errors, 108 warnings (all no-explicit-any) | ✓ exact 108; +1 cosmetic Node MODULE_TYPELESS_PACKAGE_JSON warning |
| `npm run build` | exit 0 — main.cjs 2.24MB, renderer.js 752.5KB, preload.cjs | ✓ byte-exact |
| `npx vitest run` | **177/177 passed, 23 files, 8.54s** | ✓ 177/177 twice (7.81s, 9.26s) — deterministic, resolves PL3-014 → CLOSED (claim TRUE) |
| Working tree | clean after all runs | ✓ 0 entries |

## 2. Structural Results
- **P03-01 Circular dependencies: NONE** (madge with alias-aware tsconfig: 48 files, 0 cycles + custom Tarjan SCC: 47 files/117 edges, 0 cycles, 0 boundary violations). Pitfall: madge silently skips 6 @shared modules with root tsconfig → CI must use paths-aware config.
- **P03-02 Dead code: 168/282 exports (60%) have zero src importers.** 6 orphan engines (65 exports) + ballon.ts transitively orphaned (7-module subtree, 93 exports unreachable) = deferred-L3-wiring class; 18 truly-dead symbols + mockTypes.ts dead file + 5 stray re-exports (incl. debug `readFileSync` main.ts:107) = leftover class.
- **P03-03 Type safety:** 49 `as any` in src; ~90 non-null `!` (mostly guarded); 0 ts-ignore/eslint-disable. **5 dangerous holes:** `getPageById(...)!` ×6 on unvalidated pageIds (runtime.ts:72→234/283/332/366/434/488 — stale ID = null-deref mid-pipeline); `style: jsonParse(r.style, {} as any)` (projectService.ts:315 — silent typesetting corruption); `json: any` in openaiCompat.ts:53 (error payload → empty translation stored); `shaper: null as any` + deps mutation (ipc.ts:138/332/365); `getMeta(id)!` (ipc.ts:192, store.ts:186).
- **P03-05 Contract drift (4-way matrix, 30/36 aligned):** handled-not-exposed: projectRestore+fontsDir; **7 menu:* channels broadcast with ZERO listeners (menu accelerators dead)**; preload `on()` silently mis-routes unknown events to eventUsage; fake zenith missing `historyPush` (latent TypeError) + `page:{}` invalid + fully `any`-typed (invisible drift); exportRun handler returns `as any` hiding `files` ∉ ExportJob; 12 exposed channels never called by renderer.

## 3. Critical Defects Discovered (full list → DEFECT_REGISTRY.md PL3-025…047)
| ID | Sev | Defect | Evidence |
|---|---|---|---|
| PL3-025 | CRITICAL* | Pipeline AwaitingUserError deadlock: autonomy hardcoded 'manual', orchestrator parks on promise only resolvable via control(resume); agentControl pause/resume/stop are no-ops while parked (currentJobId set after run returns); ipcMain.handle promise + jobs entry leak; agent stuck running:true | runtime.ts:195, orchestrator.ts:173-175, zenithAgent.ts:249/265 (*runtime repro scheduled Phase 09/21) |
| PL3-026 | HIGH | pageUpdateState is upsert-only — deleted layers/textBlocks never removed from DB; resurrect on page switch/restart; deleteTextBlock (projectService.ts:328) never called; undo of layer:add also resurrects | ipc.ts:239-255 |
| PL3-027 | HIGH | `INSERT OR REPLACE INTO layers` = delete+reinsert → FK cascade deletes child text_blocks during pipeline typesetting | runtime.ts:356 + schema.ts:68 |
| PL3-028 | HIGH | exportRun startsWith prefix-bypass — **PoC verified**: sibling dir + traversal pass; arbitrary mkdir + fixed-name writes anywhere | ipc.ts:388, exportService.ts:111 (P03-08) |
| PL3-029 | MED | projectRestore: renderer-supplied absolute zipFile → arbitrary file read attempt, entry-name oracle, no limits | ipc.ts:202, projectService.ts:510 |
| PL3-030 | MED | effects.ts esc() is identity (entity replace broken) → SVG XML injection into sharp rasterizer | effects.ts:25-27 vs layout.ts:167 |
| PL3-031 | MED | Destroyed-window webContents.send throws → misclassified AI_NETWORK (retryable = billed retries) + jobs-map leak; runtime.run lacks try/finally | main.ts:63, ipc.ts:158/120/142/147 |
| PL3-032 | MED | Abort/timeout misclassification: fetch aborts as Error('TIMEOUT'/'CANCELLED') not AbortError → cancel retried, timeout mislabeled; backoff sleep ignores signal | openaiCompat.ts:34-41, gateway.ts:154 |
| PL3-033 | MED | Agent detect state leak: editing-mode early return BEFORE try/finally → agent permanently busy | zenithAgent.ts:137-142 |
| PL3-034 | MED | 7 menu:* accelerator channels dead (no listener); preload on() unknown-event fallback = mis-subscription hazard | main.ts broadcasts, preload.ts |
| PL3-035 | MED | ZERO SQL transactions (import loop, pageUpdateState upserts, OCR/translation/typesetting loops) + no migration path (user_version=1 unconditional) + missing page_id/region_id indexes on hot paths | P03-06 |
| PL3-036 | MED | Schema-mirror test covers PROJECT_SCHEMA only; APP_SCHEMA + api_usage DDL triplicated (ipc.ts:125) untested | database.ts:6-34, ipc.ts:125 |
| PL3-037 | MED | No uniform IPC error envelope: raw Error strings to renderer; redact() covers secrets not paths (absolute paths leak to toasts/dialog); job.error never rendered; retry-step/re-run NO-OPs (runtime.ts:151-153); AiError.toJSON/userMessage dead; 14 i18n error.* keys unused | P03-07 |
| PL3-038 | MED | No pixel-count cap (12000×20000 passes); PSD export rasterizes every layer full-size ≈960MB/layer (OOM); no downscale before gateway upload | importService.ts:17, exportService.ts:175-184, runtime.ts:341 |
| PL3-039 | MED | Renderer/agent DB clobber: no version field; full stale snapshot upsert overwrites concurrent pipeline writes; no page:updated event → stale canvas post-agent | store.ts:69-73 |
| PL3-040 | LOW | Undo system: redo depth capped at 1; openPage clears stack (not per-page); CommandStack 200-cap silent; historyApply/restore dead — "history persists" claim false in practice | commandStack.ts:56/81, store.ts:320-334/179 |
| PL3-041 | LOW | StrictMode double-init leaks api().on listeners; ErrorBoundary auto-reload never fires | store.ts:136, App.tsx:22 |
| PL3-042 | LOW | 60% dead exports; mockTypes.ts dead; debug re-exports; 18 dead symbols | P03-02 |
| PL3-043 | LOW | Unvalidated pageIds → `!` null-deref ×6; style jsonParse any-corruption; openaiCompat json any → '' translations | P03-03 |
| PL3-044 | LOW | UI-test fake drift (missing historyPush, invalid page:{}, any-typed) — type it `ZenithApi` | P03-05 |
| PL3-045 | INFO | Dead tables: bubbles/characters/font_profiles never written; regions.edit_status stuck 'new'; translations.ocr_result_id always NULL; glossary/meta never written | P03-06 |
| PL3-046 | INFO | ~40 hardcoded Arabic strings bypass i18n (~30% of UI) | App/store/SettingsPage/AgentDashboard |
| PL3-047 | INFO | Node MODULE_TYPELESS_PACKAGE_JSON warning (package.json lacks "type":"module" for ESM eslint config) | P03-10 |

## 4. Verified-Clean Areas
SQL 100% parameterized (one ${table} = whitelist ternary); no exec/spawn anywhere; no prototype pollution; no dangerouslySetInnerHTML/eval; no ReDoS (quadratic only, opt-in raw RegExp is user's own); no uncaught secrets; CSP present; sandbox+contextIsolation on; safeEntryName strong; gateway timeout cleared; signal reaches fetch.

**GATE: PASSED (audit objective met — defects registered). The discovered CRITICAL/HIGH defects are now the primary input to Phase 20 repair. Proceed to PHASE 04.**
