# PRE-LAYER-3 — PHASE 04: Full Test Suite Replay & Test-Quality Audit
**Status: PASSED (replay + quality audit complete)** | Agents: P04-01 … P04-10 | Live evidence: 177/177 ×3 runs, deterministic

## الملخص التنفيذي
الادعاء "177/177" **حقيقي وأُعيد إنتاجه ثلاث مرات** (8.54s / 7.81s / 9.26s) — يُغلق PL3-014. لكن تدقيق جودة الاختبارات نفسها كشف أن المجموعة "خضراء على مستوى الخدمات بتصميم": **صفر اختبارات تعبر دروز IPC/الوكيل/العارض**، 26/30 من اختبارات الوكيل parse-only فقط، ومعدل قتل الطفرات على المنطق الحرج **42% فقط** (5/12). أهم إثباتات تشغيلية: Deadlock خط الأنابيب مؤكد حياً (كل تحرير pipeline يتجمد للأبد بلا استعادة من الواجهة)، الحذف لا يُثبَّت (الطبقات المحذوفة تُبعث بعد إعادة الفتح)، و`text:""` يُخزَّن كترجمة ناجحة فارغة. عيب جديد حرج: **تسعير المزودين NULL دائماً → فرض الميزانية بالدولار لا يعمل إطلاقاً في الإنتاج**.

## 1. Replay Ground Truth
| Run | Result |
|---|---|
| Main agent | 177/177, 23 files, 8.54s |
| P03-10 (×2) | 177/177, 7.81s + 9.26s |
| P04-10 final stamp @7ce9251 | 177/177, 23 files |
**Claim "177/177 Layer 2" = TRUE. Layer-1 claims 80/80@1b7e64e and 88/88@61cddbd statically corroborated (P01-10).**

## 2. Runtime-Proven Defects (highest-value evidence of this phase)
- **PL3-025 DEADLOCK-CONFIRMED** (P04-08, real ProjectService/DB/Orchestrator/Agent, 5 probes): `editing` step throws AwaitingUserError unconditionally (autonomy:'manual' hardcoded, runtime.ts:194-195); orchestrator parks (orchestrator.ts:173-175); run() never returns (>2.5s measured); **pipelineControl IS functional while parked (static claim refined) but renderer calls it 0× and jobId only becomes visible via job:progress** → production editing/retry-page runs hang forever, restart-only; stop() lies (state→idle while job stays parked; jobs-map leak). Test suite avoided it via in-process `runtime.lastJobId` + explicit `control('resume')` — a mock-replaces-real blind spot.
- **PL3-026 PROVEN LIVE** (P04-06): replaying pageUpdateState semantics verbatim — deleted text_block AND layer resurrect on reopen. Zero existing tests delete anything.
- **PL3-027 PROVEN LIVE, label corrected**: OR REPLACE + FK cascade wiped child text_blocks 1→0 live. **Correction:** dangerous path is `cleanup` (id `:clean`), NOT typesetting (which uses safe ON CONFLICT upserts). Registry updated.
- **PL3-032 CONFIRMED LIVE** (P04-03 V7): realistic Node24 abort (Error('CANCELLED')) misclassified AI_NETWORK → 1 error usage row + ignored signal. Also V4: 200-OK HTML → res.json() throws → misclassified AI_NETWORK, 3 burned retries. V3: `text:""` → **silent empty translation success** (new PL3-049).

## 3. Mutation Kill-Rate: 5/12 ≈ 42% (P04-09)
CAUGHT: bidi reversal, setDirection removal, autofit floor, undo/redo swap, inpaint cap.
MISSED → mandatory Phase-20 regressions: **M4** default maxAttempts 3→1 (all tests pass explicit values), **M5** backoff→0s, **M6** budget-check inversion (budgetUsd never set in tests), **M8** `..`-check removal (masked by hidden-file check; reason-code unpinned), **M9** export containment removal (exportRun handler never tested), **M10** pageUpdateState skips textBlocks, **M11** cost=units (zero costUsd assertions).

## 4. Per-Suite Quality Verdicts
| Suite | Tests | Verdict | Key gaps |
|---|---|---|---|
| core | 7 | STRONG | — |
| shaping | 4 | ADEQUATE | mark offsets unpinned; rlig-kill escapes (lam-alef length===4 coincidental) |
| bidi | 8 | ADEQUATE | digits-in-RTL-run untested; empty text untested (safe by probe); test asserts ٣='L' — codifies AN-class defect |
| autofit | 4 | WEAK | no maximality (best=lo mutation passes; true max 15); floor-4px untested; fits() ignores line width |
| r4-regressions | 7 | ADEQUATE | "no overlap" asserts only gids (x+=run.width removal passes); trapdoor `?? 999` |
| import | 13 | STRONG on traversal/negatives | ZERO tests: zip-bomb, TOO_MANY_ENTRIES, ARCHIVE_TOO_LARGE, DIMENSIONS_TOO_LARGE; PL3-038 confirmed (12000×20000 passes) |
| export | 5 | WEAK-adequate | same-lib round-trips only (ag-psd writes+reads, pdf-lib writes+reads); no pixel assertions; no independent PSD reader |
| gateway | 7 | ADEQUATE-weak | Retry-After only '0'; timeout test fabricates idealized AbortError; obfuscated assertion :172 |
| provider-detect | 3 | WEAK | 3rd test asserts data-URL prefix only; "unknown type normalized" unobservable |
| inpaint-policy | 5 | ADEQUATE | honest golden pinning |
| agent | 20 | **26/30 parse-only** (with l2-agent-extended) | 12 intents zero execution coverage; Arabic NLU rigid: diacritics "اِكْتَشِف"→unknown, "اقتل النص…"→unknown, "توقف الآن"→unknown (stop rule anchored ^$), ambiguity untested; PL3-033 has NO catching test |
| l2 engines (5 files) | 63 | mostly hand-derivable, NOT tautological | effects NOT certifiable: real-shaper Y-flip untested, scale≠1 never tested, mock hides glyph semantics; zero edge-case tests (zero-area/NaN/overflow) repo-wide |
| integration (4 files) | 17 | editing-only-flow genuine e2e | export verified by existsSync only; golden-corpus pins byte-sizes (no sha256, sharp-version-brittle); pipeline cancel test either-or weak; no failure→resume |
| ui | 3 | minimal | fake drift: 7 TS2322 shape errors + missing historyPush + fake never emits events/never rejects; typed fake would catch instantly |

## 5. "Why Tests Missed It" Aggregate (P04-10)
mock-replaces-real: 2 (deadlock fake runner; idealized abort mocks) · happy-path-only: 3 (deletes, OR-REPLACE, stub intents) · unwired-untestable: 2 (import, engines) · assertion-weak: 2 (redo depth, bidi AN oracle) · no-test-in-area: 3 (ipc.ts/preload 0 coverage, store concurrency, export guard). Zero tests import ipc.ts/preload.ts/store internals — every defect crossing a seam is invisible. Highest-leverage fixes: IPC-surface contract test + typed UI fake + non-idealized network mocks.

## 6. New Registry Entries
PL3-048 (HIGH: pricing=NULL hardcoded in provider upsert → budgetUsd enforcement unreachable in production), PL3-049 (MED: empty-content 200-OK → silent empty translation success), PL3-050 (MED: 200-OK HTML → misclassified AI_NETWORK + 3 burned retries), PL3-051 (LOW: request body lacks max_tokens/response_format), PL3-052 (LOW: Arabic NLU rigidity — diacritics/variants/stop-phrases unknown), PL3-053 (LOW: typography assertion traps — rlig-kill, autofit maximality, overlap-x accumulation), PL3-054 (INFO: unzip decompresses before entry-count check — guard order fragile), PL3-055 (INFO: tests/tmp accumulates 22 dirs).

## 7. Suite Limitations (honest scope)
Never catchable by this suite regardless of fixes: real Electron runtime (ipcMain serialization, safeStorage/DPAPI, window lifecycle, menu accelerators, destroyed-window sends), real network/undici behavior, real Windows rendering (DirectWrite, Photoshop, NSIS), human-timing races, native win32 binaries. These require Phase 05 (CI/Windows evidence) + Phase 21 (stress) + the Windows runner.

**GATE: PASSED — proceed to PHASE 05.**
