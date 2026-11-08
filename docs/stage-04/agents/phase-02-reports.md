# STAGE 04 — PHASE 02 AGENT REPORTS (verbatim archive)

10 real, independently launched subagents (P02-A01..P02-A10), parallel execution on 2026-11-02,
verifying the repository download and immutable baseline (`main @ 5f3f0e5`). Read-only; local git +
pre-captured GitHub API snapshots (`/home/z/my-project/stage4-workspace/gh-api/`). Token-usage footers
removed; content verbatim.

---

## P02-A01 — Commit-History Archaeology — VERDICT: sound as immutable baseline

**COMMANDS RUN (key results)**: `git log --oneline main | wc -l` → **44 commits**; `git log --merges --oneline main` → 4 merges: `5f3f0e5`, `b391722`, `a12ae17`, `23ece58`; `git cat-file -p` on each → all **2-parent**; PR merges #1/#2/#3 committed by `GitHub <noreply@github.com>` with **GPG web-flow signatures**; second parents exactly match surviving remote branch heads: `origin/layer-2/independent-audit`=bcebb5e, `origin/pre-layer-3/full-hardening`=c546193, `origin/pre-layer-3/gate-closure`=25aa2d5 ✓; `git merge-base --is-ancestor` → 23ece58∈main (exit 0), a12ae17∈main (exit 0). Tag types: `layer-1/baseline`=**annotated tag** (obj 0c13211 → 23ece58, "LAYER 1 immutable reference snapshot"); `pre-layer-3/baseline-input`=**lightweight tag** → a12ae17; `git fsck --full --no-dangling` → **clean, exit 0**; `git rev-parse --is-shallow-repository` → false; `git replace -l` → empty; no `.git/info/grafts`; `git rev-parse main origin/main` → both = 5f3f0e571bf9… ✓.

**FINDINGS (verified)**:

| Stage | # | First (oldest) | Last | Merge |
|---|---|---|---|---|
| Repo init (empty, author "wipe") | 1 | 1e1d9bd | — | — |
| Layer-1 mainline | 4 | 4d09c8c | 61cddbd | 23ece58 (61cddbd + 1e1d9bd) |
| Layer-2, PR #1 branch | 5 | e1aa8cf | bcebb5e | a12ae17 |
| Pre-L3 P01–P22, PR #2 branch | 24 | 87dca76 (P01) | c546193 (P22) | b391722 |
| Pre-L3 P23 gate-closure, PR #3 branch | 6 | 3e8fb46 (R1) | 25aa2d5 (R5) | 5f3f0e5 (main HEAD) |
| Merge commits | 4 | — | — | — |

Total 44 = 1+4+5+24+6+4 ✓. Author census: Zenith Hardening Agent (21), moussa12345678 (13), Pre-L3 Main Agent (9), wipe (1). Author-date = committer-date on **43/44** commits (rebase/cherry-pick would break this); sole mismatch `4e5a8d9` is a benign **19-second** skew. One apparent date inversion (a12ae17 vs 87dca76) is a topological-walk display artifact, not rewriting. `main`==`origin/main`; stage-4 branch = `67b5397` = main + exactly **1 docs-only commit** (5 files, +673 lines, all `docs/stage-04/`) ✓.

**HYPOTHESES/LIMITATIONS**: Reflog covers only the fresh clone (2026-11-02 15:19 UTC, then checkout + 1 commit) — **pre-clone remote rewrites are undetectable locally**. GitHub GPG sigs unverifiable offline (`Can't check signature: No public key`, key B5690EEEBB952194); presence consistent with authentic UI merges, authenticity unconfirmed.

**RISKS**: (1) Pre-clone force-push on remote cannot be excluded — mitigated (not proven) by signed GitHub merges + matching branch refs + clean date consistency. (2) Both tags **unsigned** — re-pointable by anyone with write access; immutability rests on GitHub remote state, not crypto. (3) Root commit authored by third-party "wipe" — benign (empty init) but noted provenance fact. (4) Stray `origin/comms` branch exists outside main (irrelevant to baseline).

**VERDICT**: main @ 5f3f0e5's history is structurally complete (44/44, 4 well-formed merges), integrity-clean (fsck pass), internally consistent, and tag-anchored — **sound as the immutable Stage-4 baseline**, subject only to the documented pre-clone reflog blind spot.

---

## P02-A02 — Branch Topology — VERDICT: main@5f3f0e5 correct; cherry-pick layer-3 docs

**COMMANDS RUN** (all read-only): `git branch -a`, `git remote -v`, `merge-base` + bidirectional `log --oneline ...| wc -l` per branch, `diff --stat main..stage-4`, `rev-parse/log --format='%P'`, `merge-base --is-ancestor`, `diff-tree`, `ls-tree`, `cat-file -e`, `for-each-ref`, `fsck --dangling`, `merge-tree --write-tree` (simulation only).

**FINDINGS — Topology table** (ahead = commits branch has that main lacks; behind = reverse):

| Branch | Tip | merge-base w/ main | ahead | behind | Verdict |
|---|---|---|---|---|---|
| origin/main | 5f3f0e5 | 5f3f0e5 | 0 | 0 | **Baseline** |
| origin/layer-3/cloud-arabic-translation | a2f9fe8 | 25aa2d5 | 1 | 1 | **Only branch with unique content** |
| origin/pre-layer-3/gate-closure | 25aa2d5 | 25aa2d5 | 0 | 1 | Fully merged (main's 2nd parent); stale |
| origin/pre-layer-3/full-hardening | c546193 | c546193 | 0 | 8 | Fully merged; stale |
| origin/layer-2/independent-audit | bcebb5e | bcebb5e | 0 | 33 | Fully merged; stale |
| origin/comms | 72b5875 | **none (orphan)** | 6* | 44* | Disjoint data-only bus; never merge |

*Comms counts misleading — zero common ancestor; 6 swarm-message JSON commits; genesis self-labels "data-only orphan — never merge."

**Stage-4 verification** ✓: diff vs main = 5 files, +673/−0, all under `docs/` (docs-only confirmed). Parent of 67b5397 = exactly `5f3f0e5`. Local main = origin/main = 5f3f0e5.

**Layer-3 (critical)**: a2f9fe8 = exactly 1 commit (docs layer-3/P01 requirements freeze) atop 25aa2d5, adding only `docs/layer-3/requirements/TRANSLATION_REQUIREMENTS.md` (115 lines) + `docs/PROGRESS/LAYER_3_PROGRESS.md` (33 lines). **Not an ancestor of main** (exit 1); neither file exists in main; `merge-tree` simulation = clean, conflict-free. Stage-4's `phase-01-reports.md` already references these docs.

**Refs hygiene**: single remote (origin); all 7 remote-tracking refs map to it — none orphaned. 2 local branches (main, stage-4), 2 tags (`layer-1/baseline`@0c13211, `pre-layer-3/baseline-input`@a12ae17) — both ancestors of main. No dangling objects, no stashes. Caveat: no network, so remote-side branch deletions on GitHub can't be verified.

**HYPOTHESES**: (1) Layer-3 branch was created from 25aa2d5 just before the PR#3 merge; main never received its docs commit — likely intentional deferral of Layer-3 kickoff. (2) Comms is an inter-agent mailbox (Zenith swarm bus), not code.

**RISKS**: (a) Stage-4 specs live only on an unmerged side branch — if origin/layer-3 is deleted/force-pushed, the referenced specs are lost (single-copy risk). (b) Accidentally merging comms would graft a disjoint history. (c) Three stale merged branches invite confusion but are harmless ancestors.

**Layer-3 docs policy**: leave unmerged (pro: baseline untouched; con: specs invisible to main-cloners, deletion risk) vs merge into main (pro: durable; con: breaks the frozen main@5f3f0e5 baseline mid-stage) vs **cherry-pick a2f9fe8 onto stage-4 branch (recommended)** — pro: specs in-repo for Stage 4, main stays immutable at 5f3f0e5, merge is trivially clean and docs-only; con: duplicate SHA, needs provenance note citing a2f9fe8.

**VERDICT**: main@5f3f0e5 is the correct single immutable code baseline (all real work merged; stage-4 is a clean docs-only child of it); cherry-pick a2f9fe8's two layer-3 spec files into the stage-4 branch with a provenance note — do not merge into main, do not merge comms.

---

## P02-A03 — PR Audit — VERDICT: PR history fully consistent with accepted baseline

**COMMANDS/PARSING RUN**: `python3` parse of `gh-api/{prs,runs,repo,branches,tags}.json` · `git log --merges --oneline main` · `git cat-file -p` on a12ae17/b391722/5f3f0e5/a2f9fe8 · `git merge-base --is-ancestor` · `git rev-parse`/`for-each-ref` · epoch→UTC conversions.

**FINDINGS** — *PR table (prs.json — exactly 3, all `state=closed`, `draft=false`, all `merged_at` set; none open/draft ✓)*:

| # | head→base | head SHA | created | merged_at | merge SHA |
|---|---|---|---|---|---|
| 1 | layer-2/independent-audit→main | bcebb5e | 10-31T23:59:08Z | 11-01T09:31:52Z | a12ae17 |
| 2 | pre-layer-3/full-hardening→main | c546193 | 11-01T18:32:56Z | 11-01T22:12:22Z | b391722 |
| 3 | pre-layer-3/gate-closure→main | 25aa2d5 | 11-02T00:09:52Z | 11-02T14:44:35Z | 5f3f0e5 |

All authored by moussa12345678; bases chain linearly (23ece58→a12ae17→b391722); no overlaps.

*Merge-commit verification (local)*: main shows exactly 4 merges = 3 PR merges + initial-import merge 23ece58. `cat-file` confirms **each merge commit has exactly 2 parents**, parent-1 = PR's base SHA, parent-2 = PR's head SHA = current remote branch tip: **PR#2 merged c546193 ✓** (b391722 = a12ae17 + c546193); **PR#3 merged 25aa2d5 ✓** (5f3f0e5 = b391722 + 25aa2d5). All committer="GitHub", GPG-signed. API `merge_commit_sha` values match local SHAs exactly.

*Ordering anomaly*: a2f9fe8 (layer-3/cloud-arabic-translation tip, 00:19:17Z) is **NOT in main** (`--is-ancestor` fails; only that branch contains it) — explained because the layer-3 branch was cut from gate-closure tip 25aa2d5 (00:09:28Z) and committed its P01 docs ~14.4h **before** PR#3 merged that same tip into main at 14:44:35Z, leaving layer-3 as normal unmerged WIP 1 commit ahead of main.

*CI (runs.json, 59 runs captured)*: CI#33 @b391722 success, CI#37 @5f3f0e5 success, Windows#13 @b391722 success, Windows#17 @5f3f0e5 success ✓ (also CI#9/Win#8 green @a12ae17). Only 2 failures in history — both on intermediate branch pushes (Win#3 @e1aa8cf, CI#29 @81edd56), both superseded by green runs; none at merge SHAs.

**LIMITATIONS**: (1) Snapshot PR objects omit `merged`/`merged_by`/`comments`/`review_comments`/`commits`/`additions` keys entirely → merge status inferred from `merged_at`+`merge_commit_sha`+local commits; **review/comment counts unverifiable**. (2) **Force-push evidence unavailable** in this snapshot (no events/timeline data) — cannot be confirmed or ruled out; intermediate SHAs in run history look like normal iterative pushes. (3) GPG signatures unverifiable offline. (4) Briefing said 50 runs; file holds 59. (5) Minor: PR#1's merge-commit epoch (08:31:52Z) is 1h earlier than API `merged_at` (09:31:52Z); PRs #2/#3 match within ≤1s — benign, likely a merge-time minting artifact.

**RISKS** — Low: single-author self-merges, zero branch protection, no evidence of independent review (consistent with PR#3's own "PASSED WITH DOCUMENTED LIMITATIONS" framing, but a governance weakness); unmerged layer-3/stage-4 WIP ahead of baseline must not be confused with main content.

**VERDICT** — ✅ PR history is fully consistent with an accepted baseline at main @ 5f3f0e5 (3/3 PRs closed+merged, parents and branch tips verified locally, merge-SHA CI green on Linux and Windows).

---

## P02-A04 — CI/Workflows Audit — VERDICT: green at baseline; Windows stage-4 push gap

**COMMANDS RUN** (all read-only): `git show main:.github/workflows/{ci.yml,windows-build.yml}` (incl. `sed -n l` + `od -c` raw-byte check of trigger blocks — display artifact hid `[m`; od confirms exact patterns); `git diff main stage-4/arabic-rtl-typesetting -- .github/workflows/` (empty = identical); `git ls-tree` on main (tests/); `git show main:package.json`; Python parse of `gh-api/runs.json` (59 total, 50 listed).

**FINDINGS — CI (`ci.yml`)**: Triggers: `push` to `['**']` (all branches) + all `pull_request`s. Runner ubuntu-latest, Node 24 (satisfies `engines: node >=22`). Steps: checkout → setup-node (no cache) → `npm ci` → typecheck (2× tsc) → lint (eslint) → build → `npm test` (vitest: 242 tests incl. typography-corpus + l2-golden-corpus) → secrets scan (fail-closed grep, 10 extensions) → local-AI package scan (cloud-only policy). **No artifact upload, no matrix, no timeout, no cache.**

**FINDINGS — windows-build.yml**: Triggers: push to `[main, 'layer-**', 'pre-layer-3/**']` (od-verified); PRs to `[main]` only; `workflow_dispatch`. Runner windows-latest, Node 24, Electron binary downloaded (no skip env). Steps: `npm ci` → typecheck+build → `npm test` → electron-builder `--dir` (unsigned, CSC_* blank) → PowerShell smoke test (`scripts/windows-smoke-test.ps1`, hard-fail) → upload `release/win-unpacked` artifact (`if-no-files-found: warn`). No timeout/cache; run #1–2 absent from history (list starts #3).

**RUNS**: Baseline confirmed — CI **#37** main push @ `5f3f0e5` success (2026-11-02T14:44:39Z); Windows **#17** main push @ `5f3f0e5` success. Failures: CI **#29** @ `81edd56` (pre-layer-3/full-hardening) → fixed by `9a4dd97` (#30 success); Windows **#3** @ `e1aa8cf` (layer-2) → green from #4 @ `2baf498`. Note: Windows #9 passed on `81edd56` while Linux CI #29 failed → Linux-specific failure.

**CI-TRIGGER PREDICTION for `stage-4/arabic-rtl-typesetting`**: Linux CI fires on **every push** (`branches: ['**']` — no path/branch exclusion) and on any PR. Windows does **NOT** fire on push: `stage-4/...` matches neither `main`, `layer-**` (prefix must be `layer-`), nor `pre-layer-3/**` — corroborated by runs.json (all 17 Windows runs are on main/layer-*/pre-layer-3/* branches). Windows coverage begins only when a PR **targeting main** is opened (or manual dispatch). Workflows are unchanged on the stage-4 branch, so pushing it alters nothing.

**GAPS** (Stage-4 need → covered today? → what to add later):

| Stage-4 CI need | Covered today? | What to add later |
|---|---|---|
| Typography corpus tests | ✅ Inside `npm test` | Extend corpus; per-stage job split |
| Render/golden-image regression | ❌ Data-driven only; no pixel/screenshot diff | Headless render job + image artifacts |
| Linux test-evidence artifacts | ❌ No upload step | Upload JUnit/coverage + evidence bundle |
| Windows on stage-4 pushes | ❌ Push not triggered (pattern gap) | Add `'stage-4/**'` to push filter |
| Node/engine alignment | ✅ Node 24 ≥ engines 22 | Keep pinned; consider `engines` check step |
| Matrix | ❌ Single OS per workflow | OS×Node matrix |
| Timeout policy | ❌ Default 360 min | `timeout-minutes: 15–30` |
| Caching | ❌ No `cache: npm` | setup-node `cache: npm` |

**VERDICT**: Baseline CI is genuinely green (Linux #37 + Windows #17 @ 5f3f0e5 confirmed) but Windows builds will silently skip `stage-4/**` pushes until a PR to main — the one pattern gap to close before Stage-4 iteration begins.

---

## P02-A05 — Docs Census & Claims — VERDICT: docs trustworthy as Stage-4 reference base

**COMMANDS RUN** (all read-only, at main @ 5f3f0e5): `git ls-tree -r --name-only main -- docs/` (+ per-dir aggregation); `git show main:<doc>` tails for 3 progress ledgers, GATE_CLOSURE, PRE_LAYER_3_FINAL_AUDIT, LAYER_2_FINAL_REPORT; `git grep` over main for claims (242/6 engines/39 entries) and code (`engineDispatch.ts`, `ipc.ts`, `zenithAgent.ts`, `shared/contracts/ipc.ts`); `git grep -o "\b(it|test)\(" main -- tests/`; `corpus.json` parsed via python3 json.

**FINDINGS** — *1. Census (docs/ at main — 88 files total)*: pre-layer-3 47 · layer-2 13 · research 10 · reports 6 · architecture 4 · PROGRESS/roadmap/requirements 2 each · legal 1 · docs root 1.

*2. Final verdict lines*: **Layer 1**: "النتيجة النهائية بعد الإصلاحات: 88/88 tests (14 files), typecheck ✅, lint 0 errors, build ✅" — all P01–P22 PASSED. **Layer 2** (LAYER_2_PROGRESS.md, 61 lines): last table row P22 **"IN PROGRESS"** (references LAYER_2_FINAL_REPORT.md + PR); final section = documented environment constraints; P21 "PASSED — 177/177 (23 files)". L2 merged to main. **Pre-layer-3** (PROGRESS.md + PRE_LAYER_3_FINAL_AUDIT_REPORT §22): "Stage verdict: **PASSED WITH DOCUMENTED LIMITATIONS**"; "Layer-3 start gate: **BLOCKED** — CRITICAL 0, HIGH 24 + 1 partial". **P23 gate closure** (phase-23/GATE_CLOSURE_REPORT.md): "قرار البوابة: **PASSED WITH DOCUMENTED LIMITATIONS**" — 24/24 HIGH VERIFIED via V1–V4 (conf. 0.93–0.96), 242/242, orphan engines all have real importers; merged to main as PR #3 (5f3f0e5).

*3. Claim spot-checks*: **(a) 6 engines + IPC + intents — VERIFIED.** engineDispatch.ts wires textOps, maskOps, regionOps, effects, contextEngine, inpaintPolicy. ipc.ts:265–296 registers **8 channels**: text:find-replace, text:batch-format, text:export, text:import-file, mask:apply-strokes, region:edit, effects:validate, context:estimate-tokens (constants at shared/contracts/ipc.ts:41–48). zenithAgent.executeCommand executes **7 intents** (284–384): find-replace, batch-format, mask-op, bubble-fit, region-edit, proofread, review-alternatives. Matches DEFECT_REGISTRY PL3-002 exactly. (regionOps via dispatch covers move/resize/associate; rotate/lock/group honestly return RENDERER_SIDE.) **(b) 242 tests — CORROBORATED (±2).** 29 test files ✓. Static count: 230 `it(`/`test(` sites + `it.each(cases)`×14 (agent.test.ts) → derived 244 vs claimed 242 (Δ 0.8%; no skip/only, no comment false-positives). Claim backed by two independent live replays + stage-4 re-derivation. **(c) Corpus — VERIFIED exactly.** corpus.json v2: tier1Bidi 12 + tier2Shaping 12 + tier3Layout 15 = **39 entries, 3 tiers**, 39 unique IDs ✓ (PL3-105).

**CONTRADICTIONS** (minor, none code-level at main): (1) LAYER_2_PROGRESS.md P22 row stale ("IN PROGRESS") though L2 final report exists and stage was merged — ledger never closed. (2) LAYER_2_FINAL_REPORT.md originally carried 3 premature claims (§12 engines "available", §6 agent commands parse-only, §16 mask IPC) — real doc-vs-code contradiction at publication, honestly self-corrected in-tree via appended P23 erratum; now consistent with code. (3) 244-derived vs 242-claimed tests (Δ2) — observation, not contradiction.

**VERDICT**: Docs are trustworthy as Stage-4 reference base — claims spot-check 3/3 (one within 0.8% tolerance), contradictions are stale-ledger/historical and self-documented via erratum; all Stage-4 references exist at main (ARABIC_TYPOGRAPHY_REPORT, GATE_CLOSURE_REPORT, DEFECT_REGISTRY, 3 sets of license docs).

---

## P02-A06 — Test Census — VERDICT: adequate regression baseline; visual/caret/AN-EN absent

**COMMANDS RUN**: `git diff main HEAD -- tests/ vitest.config.ts` (empty → working tree ≡ baseline) · per-file Grep counts of `it(`/`test(` (228 lines) · `it.each` case count in agent.test.ts (14) · full reads of bidi/shaping/autofit/typography-corpus/export/editing-only-flow/l2-golden-corpus/app.test.tsx/r4 + headers of the rest + vitest.config.ts, package.json, p20/p23 wiring blocks.

**FINDINGS — CENSUS**: **29 test files = 228 `it/test` lines + 14 `it.each` expansions = 242 ✓** (22 unit, 6 integration, 1 ui; helpers/context.ts = shared tmp-project fixture, 0 tests). Unit (count·topic): bidi 8·UAX#9-lite R/L/N runs+wrap · shaping 4·HarfBuzz joining/RTL order/tashkeel/PNG proof · autofit 4·shrink-to-fit/overflow/RTL align · typography-corpus 1·39-entry battery ×2, digest-identical, ≥200 asserts · r4 7·Arabic-Indic ٣٤ order/brackets/neutrals/align · l2-text-ops 12·find-replace/batch-format/txt+json · p23-textops 6·ReDoS rejection/roundtrip · l2-effects 9·SVG effect stack on fake glyph paths · l2-mask-ops 12·brush/rect/polygon/wand/tiling · l2-region-ops 12·bubble/region ops · l2-context-engine 18·translation prompts · l2-inpaint-policy 5·cost cap · l2-provider-detect 3·strict detect schema · gateway 7·timeout/retry/budget · core 7·i18n parity+CommandStack · import 13·safe archives · export 5·real PNG/JPG/PDF/CBZ/ZIP/PSD · schema-mirror 1·ts==sql · p20 21·delete-diff/tx/ReDoS (inline-SQL copy) · p23-security 20·symlink/bomb/pricing · p23-wiring 11·6 engines via engineDispatch + real applyPageState · p23-pipeline 6·concurrency/stale-snapshot. Integration: editing-only-flow 2·zero-AI-calls via Proxy spy + MODE_A_NO_AI rejection · pipeline 3·translation+cancel/retry · project-roundtrip 4·torn-write recovery · agent 6 lines (19 instances)·Arabic NLU router · l2-golden-corpus 8·synthetic PNG corpus (manga-flat/complex-bg/webtoon-tall): bytes-vs-golden.json, flat-fill, bubble polygon ±4px, wand, tiling — editor/mask goldens, **not** typography goldens · l2-agent-extended 10·intents/locks. UI: app.test.tsx 3·shell only: dir=rtl, nav tabs, i18n key render — no canvas/editor interaction.

**Config**: env `node` (jsdom only via docblock in app.test.tsx; jsdom installed), include `tests/**/*.test.{ts,tsx}`, pool threads, `fileParallelism:false` (sequential files → deterministic, slower), no setup files, 30s/90s timeouts. New Stage-4 tests auto-included; visual/jsdom tests need per-file docblock; no global setup hook.

**COVERAGE MAP**: Bidi **THIN** (8+12 tier1; UAX#9-lite — no AN/EN, digits all 'L', no mirroring) · Shaping **COVERED** · Layout/autofit **COVERED** · Corpus determinism **COVERED** · Export **PARTIAL** (real files, non-blank only — no visual correctness; PSD Photoshop-open unverified) · Editing-only isolation **COVERED** (strong) · Golden corpus **COVERED** (mask/editor only) · Text ops **COVERED** · Editor UI **THIN**.

**ABSENT**: Render/pixel-parity (no pixelmatch/SSIM/reference goldens) · caret/cursor · vertical text (only a detect-schema field) · mixed AN+EN numerals · UI text-editing interaction · second font (Sans VF) untested.

**RISKS**: (1) Structural-not-visual assertions dominate (export asserts dimensions/layer-names); only shaping.test.ts rasterizes. (2) p20-regressions PL3-026/081 still tests an **inline SQL copy**, not the handler — superseded by p23 M2 real-handler test, but the stale copy-test remains. (3) AN/EN numeral work starts with no safety net. (4) typography-corpus = one giant `it()` — single failure aborts all 39 entries, poor granularity.

**VERDICT**: Adequate regression baseline to start Stage 4 for bidi/shaping/layout/export engines (deterministic, replayed 242/242), but visual-parity, caret, vertical, and AN+EN tests must be built early — the baseline cannot catch RTL visual regressions.

---

## P02-A07 — DB Schema & Migration — VERDICT: ready except missing migration runner (add before Phase 10)

**COMMANDS RUN**: Read `src/main/db/{schema.sql,schema.ts,database.ts}`, `projectService.ts` (712 L), `types.ts`, `commandStack.ts`, `store.ts:355–389`, `schema-mirror.test.ts`; greps for `foreign_keys|user_version|ALTER TABLE`, `font_profiles`; `git log` (stage-4 @ 67b5397, baseline main @ 5f3f0e5); empirical FK-cascade probe (in /tmp, cleaned up).

**FINDINGS**: **Two DB tiers** (better-sqlite3, WAL): App DB (`project_index/provider_configs/app_settings`) via `openAppDb`; per-project `<dir>/zenith.db` via `openProjectDb` — `quick_check` corruption gate → `db.exec(SCHEMA)` → stamp `user_version=1` only if 0 (never downgraded; P20/PL3-091). **Versioning:** `PRAGMA user_version` only — **no migration table, no runner**. All DDL is `CREATE TABLE/INDEX IF NOT EXISTS`. Existing DBs: new tables are created; **added/changed columns on existing tables are silently never applied** (no ALTER path exists despite the "migrations" comment, database.ts:47). **Stage-4 table map:** `regions` already has `direction, script, orientation, language, bubble_id, locked, edit_status, proc_status`; `text_blocks(id, layer_id, region_id[soft], text, style[JSON], rendered_at)` — TextStyle JSON = 13 keys (fontFamily, fontSize, bold, italic, align, color, outlineColor, outlineWidth, lineHeight, letterSpacing, direction, autofit, minFontSize); `bubbles(id, page_id, kind, polygon)`; `layers(+origin,bbox)`; `history(id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)` — one row per command, revision=MAX+1 (ipc.ts:358), `listHistory` caps 500 (undo persists across close; S4-006 basis). `font_profiles(id, name, family, size, fallback_chain)` is **dormant — zero readers/writers in src**. Plus translations, ocr_results, masks, chapters/pages (+`idx_pages_chapter`), jobs, api_usage.

**SCHEMA-DRIFT**: `schema-mirror.test.ts` only asserts schema.ts ≡ schema.sql (CRLF-normalized) — **does not compare types.ts ↔ SQL**. Types carry `projectId` on FontProfile/Character/HistoryEntry/JobRecord with no SQL column (implicit per-project DB — benign, untested). `FontProfile.projectId` vs 4-column table will bite Phase 10. FK cascades rely on better-sqlite3's build default (`openProjectDb` sets no pragma) — probe confirmed cascade works.

**STAGE-4 MIGRATION NEEDS**: (1) Intake/persistence (05/18): covered by `regions.bubble_id` + `text_blocks.region_id` + style JSON — **no DDL**, service code only. (2) Bidi/shaping/layout/effects (06–15): all fit inside schemaless `style` JSON; old rows need default-merge on read. **No DDL.** (3) Fonts (10, S4-004): `font_profiles` activation needs CRUD + likely new columns (script/weight/active) → **ALTER required** (table empty in practice → safe). (4) Layout cache (FR-T4-016): **new table** (CREATE IF NOT EXISTS = zero-risk on old DBs); invalidate via `rendered_at`. (5) Undo coalescing (S4-006, 16/18): `kind/label/ts/revision` suffice — merge at push time; **no DDL**.

**Safest pattern**: prefer new tables over ALTERs; when ALTER is unavoidable, gate idempotent `ALTER TABLE ADD COLUMN` (duplicate-column tolerant) on `user_version < N` inside a transaction, then stamp N; never rewrite `text_blocks.text/style`; snapshot via existing `backup()` zip first; update schema.sql+schema.ts atomically (mirror test enforces).

**VERDICT**: Schema is largely Stage-4-ready (RTL columns + JSON style blob absorb most evolution), but with no real migration mechanism column additions silently skip existing project DBs — a minimal `user_version`-gated migration runner must be added before Phase 10 (font_profiles activation).

---

## P02-A08 — Layer-3 Branch Content — VERDICT: Stage 4 can freeze intake contract now

**COMMANDS RUN** (all read-only): `git ls-tree -r --name-only origin/layer-3/cloud-arabic-translation -- docs/`; `git diff --stat main...origin/layer-3/cloud-arabic-translation`; `git show` on both new docs (read fully); Read of main code: `contextEngine.ts`, `contracts/ai.ts`, `domain/types.ts`, `db/schema.sql`, `editor/ballon.ts`. Branch tip confirmed `a2f9fe8`; vs main it adds **only 2 files (+148 lines)**: `docs/layer-3/requirements/TRANSLATION_REQUIREMENTS.md` (115L) and `docs/PROGRESS/LAYER_3_PROGRESS.md` (33L). No code changes.

**FINDINGS — Layer-3 P01 frozen contract (Arabic doc)**: **Languages**: source ja/ko/zh/en/mixed → target **ar only**; other sources = explicit rejection. **Styles (4)**: Fluent Modern (default), Classical/Formal, White Arabic, User-Defined; per-request field; style change demotes TM matches to "needs review". **8 text types** (on RegionType): dialogue (speaker-style), narration, caption, thought, **sfx (Arabized onomatopoeia, original kept in source data)**, small-text (shorter), outside-bubble (translated), **signature (literal transfer, NO Arabization)**. **Honorifics**: per-project policy (semantic vs transliteration+glossary; defaults: translit/manga, semantic/manhwa). **Names**: approved Arabic name mandatory, never re-invented. **Pronouns**: gender only from Character Memory evidence; ambiguity preserved + "needs review". **QA**: alternatives **1–2/segment**; states **READY/APPROVED/NEEDS REVIEW/REJECTED/FAILED**; deterministic checks + optional cloud proofread. **Glossary/TM**: glossary enforced in prompt; TM reuse only on text+context+style match. Out-of-scope: source text is sacred, no silent replacement of approved translations.

**Code carriers at main**: ✅ RegionType (all 8), TextLanguage (incl. `mixed`), regions cols `direction/script/orientation/language/bubble_id`; translations cols `source_text/arabic_text/status(alternatives JSON)/provider_id/model`; `TranslationRequest{segments, sourceLang, targetLang:'ar', glossary, characterHints, maxCharsPerSegment}`; `StrictTranslationPayload{items{id,text,alternatives}, pageSummary}`; `Character{name,names,gender,speechStyle}`, `GlossaryEntry`, full `TextStyle` on TextBlock. ❌ **No carrier**: style field (prompt hardcodes Fluent Modern), 5-state QA (main has only 3: draft/approved/rejected), per-segment speaker ID, honorifics setting, TM tables, SFX/signature policy metadata, story memory.

**Ledger confirmed**: P00 gate PASSED w/ limitations; P01 freeze PASSED; **P02–P22 all NOT STARTED**.

**COMPATIBILITY RISKS**: (1) QA enum divergence — Stage-4 must accept 5-state superset with mapping to main's 3. (2) Signature type carries non-Arabic content in arabic_text → LTR-in-RTL edge case for typesetting. (3) Style/speaker/honorifics fields are spec'd but unimplemented — must be optional/versioned in the intake contract. (4) `maxCharsPerSegment` is the only length hint; per-type length policies (small-text/sfx) are future.

**VERDICT**: Yes — Stage 4 can safely freeze FR-T4-018 now: languages, 8 types + SFX/signature policies, 4 styles (Fluent Modern default), 1–2 alternatives, and 5 QA states are all frozen in Layer-3 P01; treat speaker ID, honorifics setting, TM metadata, and review-reason as optional forward-compatible fields until Layer-3 phases 02+ land.

---

## P02-A09 — Golden Corpus & Fixtures — VERDICT: 10/24 categories covered; v3 expansion required

**COMMANDS RUN**: Read `corpus.json`, `typography-corpus.test.ts`, `l2-golden-corpus.test.ts`, `golden.json`, `.gitattributes`, `requirements-freeze.md` (FR-T4-017); `stat` on fixtures (PNG bytes 72521/130263/76083 — match golden.json exactly); `git log` corpus (born in P23 commit 0381d11).

**FINDINGS** — *Corpus map (verified 12+12+15=39; test asserts counts, L308-311)*: **T1 bidi (12):** T1-01 pure AR; 02 pure LTR; 03/04 AN digits ٫٬ [PL3-092]; 05/06 parens+mixed [PL3-093]; 07 AR+EN digits; 08 Latin prefix $5; 09 guillemets «»; 10 123ABC; 11 dashes; 12 AR parens. Asserts: run structure + no-loss concat + visual reversal (3 ticks each). **T2 shaping (12):** basicArabic, latinLtrClusters, mixedMeasure=Σruns ×2 [PL3-095, untagged in fixture — drift], digitsClusters ×2 [PL3-092, R4-setDirection], spaceMonotonic, singleChar, longWordMonotonic, determinism (gid+xAdvance), upperLatin, bufferPool [PL3-176 — zero new hb.Buffer allocs]. **T3 layout (15):** shrinkToFit ×5 [PL3-092+094, 094], noShrinkNeeded, overflowFlagged, multiLineWrap, rtlSpillLeft, ltrEndSpillLeft, svgClip [PL3-094], svgNoClipByDefault, layoutDeterminism, lineHeightRespected, mixedSegments [PL3-093].

*Determinism*: whole battery runs **twice**; `JSON.stringify(d2)===d1` literal digest equality; per-entry digests recorded; assertion counter floor **≥200** (orig spec 205); 60s timeout. Defect tags in fixture: PL3-092 ×4, 093 ×2, 094 ×4, 176 ×1, R4 ×1; 095 only in test comments.

*L2 corpus*: classical editor ops (not OCR/perception): flat-fill detection/check-need-inpaint [PL3-167], seed→bubble extraction, magic wand, webtoon tiling (1800/160/≥2 tiles), region association. `golden.json` = owned:true; per-page size, byte-length, backgroundFlat, bubbles{seed, expectPolygon±4px, flatFill}, tiling. Deterministic via pinned PNG byte-lengths.

*.gitattributes (994B)*: `* text=auto eol=lf` + explicit LF for source types; png/jpg/webp/psd/pdf/zip/cbz/ttf/ico/woff = `binary` (no conversion). No LFS, no diff/merge drivers.

*24-category gap (FR-T4-017)*: **PRESENT(10):** multi-line T3-08; AN digits T1-03/04·T2-04/10·T3-04; EN digits T1-07/10; parens T1-05/06/12·T3-15; quotes T1-09; mixed AR/EN ×7; Latin terms T1-02·T2-02/09; sizes 16–33+×2; overflow T3-07/09/10/11. **PARTIAL(8):** isolated (T2-06 single و); connected (T2-01, no forms matrix); tanween incidental (ريالاً، أبداً); hamza incidental (إ); lam-alef incidental (لا in مرحبا — no ligature assertion); long words (T2-07 = ا×24, not real); narrow "bubbles" (w=40 rects, no geometry); all-joining-states. **ABSENT(7):** harakat/shadda/sukun marks (ties to S4-002 yOffset), question marks ؟/?, EN paragraph inside AR, fallback fonts (Naskh only; Sans-VF unused), vertical text (ADR-0006 deferred), irregular bubbles (all rects).

**CORPUS EXPANSION RECOMMENDATION (Phase 20)**: Extend `corpus.json` v3, not new formats: T1 += punctuation set (؟ ? ، ؛ …); T2 += per-letter 4-form joining matrix, marks suite (harakat/shadda/sukun/stacks — assert mark cluster+yOffset, blocks S4-002), lam-alef ligature set (لا لأ لإ لآ), hamza carriers, real long words, `fontProfile` field + fallback entries (reuse `resources/fonts/NotoSansArabic-VF.ttf`), EN-paragraph-in-AR; T3 += geometry via **new bubble-geometry fixture** (JSON polygons: ellipse/starburst/tailed/irregular). Add **render-output goldens**: canonical `layoutToSvg` snapshots or pixel-digest hashes (deterministic, CI-safe) to satisfy FR-T4-017 "visual, not text-only". Keep double-run digest + raise floor to ≥400; tag PL3-095 on T2-03/11 (fix drift). Vertical text: separate subset in Phase 15 per acceptance-matrix #14.

**VERDICT**: Corpus is exemplary for determinism/regression coverage (39/39 verified, defects pinned) but fully covers only 10/24 Phase-20 categories — marks, joining states, punctuation, fallback, geometry and visual goldens are the required expansion.

---

## P02-A10 — Baseline Integrity & Recommendation — VERDICT: all 7 PASS; adopt + tag

**COMMANDS RUN (results)**: `git rev-parse main` → `5f3f0e57…d80a425`; `git rev-parse origin/<branch>` for all 6 branches (full SHAs) vs `gh-api/branches.json` + `repo.json`; `git status --porcelain` (stage-4 branch) → empty; `git fsck --full` → exit 0, zero output; `git cat-file -t/-p` on both tags; `git merge-base --is-ancestor <tag-target> main`; `test -f .gitmodules`; `git show main:.gitattributes`; `git ls-tree -r -l main | sort -k4 -n -r | head -10`; `git grep -E 'github_pat_|ghp_…|AKIA…|sk-…' main`; parsed `runs.json`/`prs.json`/`tags.json`; verified `main..stage-4` diff scope.

**FINDINGS (each PASS/FAIL)**:
1. **Local main == remote main: PASS.** branches.json main = `5f3f0e571bf963372b53b69958ee97036d80a425` = local main. All 5 other branches match local remote-tracking refs exactly (comms `72b58750e2…`, layer-2/independent-audit `bcebb5e4fc…`, layer-3/cloud-arabic-translation `a2f9fe8761…`, pre-layer-3/full-hardening `c546193067…`, pre-layer-3/gate-closure `25aa2d5653…`). Zero drift — snapshot is fresh. Remote tags match local too.
2. **Working tree & integrity: PASS.** Porcelain clean on stage-4@67b5397 (docs committed); fsck full — no dangling/corrupt objects.
3. **Tags: PASS.** `layer-1/baseline` — **annotated** (tagger present) → 23ece583, ancestor of main ✓. `pre-layer-3/baseline-input` — **lightweight** → a12ae179 (PR#1 merge), ancestor of main ✓.
4. **Submodules/LFS: PASS.** `.gitmodules` absent. No LFS in `.gitattributes`; policy = LF-eol for text, `binary` no-conversion for ttf/otf/png/psd/zip/woff — fixtures/fonts commit directly (fine at ~3.3MB tree; no LFS needed).
5. **Size census: PASS — no surprises.** NotoSansArabic-VF.ttf 844,676B; NotoNaskhArabic-VF.ttf 307,592B (fonts as expected); package-lock 258,789B; fixture PNGs 130/76/72KB; evidence PSD 115KB; largest code file runtime.ts 28KB. Total tracked 3,462,735B.
6. **Secrets: PASS — zero real secrets.** 5 grep hits, all false positives: ci.yml:31 (CI's own detection regex), errors.ts:68 (`github_pat_` redaction pattern), 3 audit docs describing that rule — previously double-verified by L2 independent audit. No ghp_/AKIA/sk- tokens.

**BASELINE RECOMMENDATION**: **SHA: `5f3f0e571bf963372b53b69958ee97036d80a425` (main).** Justification: reached exclusively via 3 owner-merged PRs; CI green at SHA (Linux #37 + Windows #17, push, success, 2026-11-02); local replay green (typecheck/lint/242×242 ×2). **Excluded:** unmerged layer-3 P01 docs (branch a2f9fe8, no PR) — policy: baseline contains only owner-merged main content; layer-3 contracts are *planned-only* references. **Stage-4 policy:** branch already correctly based on main (1 doc-only commit, +673/5 files, clean). **Recommend: YES** — create **annotated** tag `stage-4/baseline-input` on 5f3f0e5 (annotated preferred over lightweight: tagger/date/message provenance). Never force-push; never edit main directly (owner merges via PR only); never move/delete tags.

**VERDICT**: **Baseline immutable and sound — all 7 verifications PASS; adopt main@5f3f0e5 and tag it `stage-4/baseline-input` (annotated).**
