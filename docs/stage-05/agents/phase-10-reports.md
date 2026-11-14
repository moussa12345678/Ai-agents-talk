# STAGE 05 · PHASE 10 — VERBATIM AGENT REPORTS (I01..I10)

Panel: 10 real Task-tool subagents in FOUR waves, per the owner's standing directive (session-5 amendment): wave 1 read-only forensics (I01..I05), wave 2 executors on distinct files with a frozen surface contract (I06 engine ∥ I07 corpus/metrics/evidence), wave 3 test authors (I08 unit/contract+offline ∥ I09 store-path+golden), wave 4 adversarial + full battery (I10). Main Agent: central verification (both engine modules + corpus artifacts read line-by-line), adjudications 10-1..10-24, sole committer.

**Infra honesty register:** (1) I06's report channel died on a subagent context deadline AFTER its files landed (contract 451 L + engine 1166 L + store +17 L) — the coordinator performed the recovery verification pass personally (line-by-line read of both modules, gates run by hand, probe via the evidence generator's first run which surfaced the 10-24 defect) in lieu of the lost report; the I06 section below records the coordinator's verification evidence. (2) I09's mid-run "full battery" number (1849) was a write-race artifact (it ran while I08's files were still landing); the authoritative full-battery numbers were re-measured centrally: 131/1899+1 before I10, 132/1916+1 after. (3) The evidence script's tsx-eval needed TSX_TSCONFIG_PATH (env var) rather than the --tsconfig CLI flag, which hangs in this environment — fixed centrally and documented in the script.

---

# I01 — GOVERNANCE FORENSIC REPORT — Phase 10 (Text Removal Engine, FR-T5-001, row 10)

Repo verified: `/home/z/my-project/fresh-clone-s5p10`, branch `stage-5/ai-cleaning-redrawing`, HEAD `f67703b`, clean tree. Read-only mission honored (zero writes, zero git mutations).

**Discrepancies found vs the brief (gold, reported up front):**
1. **D-1 (cosmetic):** `requirements-freeze.md` §4 has a duplicate list number — both NFR-T5-006 and NFR-T5-007 are numbered "6." (`requirements-freeze.md:70-71`). IDs themselves are correct.
2. **D-2 (cosmetic):** `providers/provider-validation.md` numbering jumps §6 → §8 (no §7; line 70 → line 78). The Phase-09 amendment is §8 as the brief said; there is simply no §7.
3. **D-3 (substantive nuance):** The freeze's gate-check table says "polygons/bubbles never produced (rect-only masks)" (`requirements-freeze.md:31`), but Phase 03 CORRECTED this: synthetic 24-vertex polygons ARE produced since Stage-4 P13 (`audit/current-defects.md:47-49`; `runtime.ts:268`; `maskOps.ts:571-583`). Real contours and bubbles remain unproduced. "Polygon when produced" therefore means *synthetic inscribed ellipses (shrink 0.98, 24 vertices — `maskOps.ts:565-566`) today, real contours never*.
4. Everything else the brief assumed checked out exactly (P05-D08 starts at line 889 verbatim; session-9 pinned-file list matches; rows 9/13 phrasing as expected).

## A. THE FROZEN PHASE-10 REQUIREMENT LIST (literal quotes + file:line)

### A.1 The acceptance row itself
> "**Text removal works | golden corpus categories 6–9, 18–19 + regression | `cleaning/text-removal.md` + visual evidence | NOT STARTED (gate cleared Phase 03)**" — `docs/stage-05/acceptance-matrix.md:19`

Status vocabulary (binding): "Final verdicts are issued ONLY in Phase 22 by independent reviewers — never by the Main Agent alone, never before the evidence exists." — `acceptance-matrix.md:4`. Closing rule: "No percentage claims without scope. No mock-success citation. No 'it renders' as proof." — `acceptance-matrix.md:51`.

### A.2 The functional requirement (FR-T5-001)
> "**FR-T5-001 Text Removal Engine** — consume Region geometry (bbox today; polygon when produced) + masks; support all 8 RegionTypes; undoable and re-executable; never touch locked/protected regions without explicit user action." — `requirements-freeze.md:46`

Decomposed into binding sub-requirements:
- **Region geometry consumption (bbox today / polygon when produced):** bbox is universal (`regions` table, pixel bbox, stable `${pageId}:${id}` IDs — `prerequisites-and-dependencies.md:20`); polygons are synthetic 24-vertex inscribed ellipses from detection (`runtime.ts:268`, `maskOps.ts:571-583`; S5-010 CORRECTED — `audit/current-defects.md:47-49`). Geometry must live in source-image pixel space: "geometry and rasters live exclusively in source-image pixel space (`space: 'page'`, validator-enforced for persisted masks); the seven frozen coordinate spaces are typed (`CoordinateSpace`); provider inputs never use UI coordinates." — `architecture/cleanup-data-model.md:82`. Raster primitives exist and are parity-proven: `stampRect` half-open convention and `stampPolygon` even-odd/winding-agnostic discipline (`masks/mask-geometry.md:26-27`; `maskOps.ts:62-70, 91-115`).
- **All 8 RegionTypes:** `'dialogue' | 'narration' | 'caption' | 'thought' | 'sfx' | 'small-text' | 'outside-bubble' | 'signature'` — `src/shared/domain/types.ts:8-16` (domain/types.ts is DEPS-gate pinned — see C.1). The cleaning model snapshots it: `regionType` "لقطة من أنواع المناطق الثمانية" — `src/shared/cleaning/model.ts:72`; validator whitelist at `src/shared/cleaning/validation.ts:103-104`.
- **Undoable + re-executable:** retry doctrine is frozen: "Terminals are terminal. Retry mints a NEW job — the orchestrator doctrine" — `architecture/cleanup-data-model.md:38`. Replay data recordable today: "per-op detail rides the typed op envelope in `providerMeta`/`request` JSON … FR-T5-013's replay trio input-hash+params+output is therefore recordable today" — `architecture/non-destructive-pipeline.md:57`. Undo substrate status: "CommandStack undo not integrated (restore is the mechanism)" — `masks/mask-editing.md:80`; "History integration is type-level — cleanup transitions do not yet write `history` rows (undo phase)" — `architecture/cleanup-data-model.md:109`. Row 19 (undo/redo) is NOT STARTED — `acceptance-matrix.md:28`.
- **Locked/protected policy:** "never touch locked/protected regions without explicit user action" (`requirements-freeze.md:46`). Precedents to honor: legacy pipeline filters `!r.locked` (`runtime.ts:408`); P07 engine enforces `MASK_REGION_LOCKED:<regionId>` throw-code unless `overrideLocked:true`, invert always rejected on locked, restore allowed (`masks/mask-editing.md:47`; `src/main/services/cleaning/maskEditor.ts:346`); protect-masks subtracted AFTER op, BEFORE persist ("stored asset has zero painted px in the protected zone" — `masks/mask-editing.md:46`). Protection auto-derivation is impossible today: "the `bubbles` table is write-dead (0 INSERTs across src/ — verified) and no face/hair/artwork detection exists in-tree" — `masks/mask-editing.md:48`.

### A.3 Scope A (the text-removal scope lock)
> "**A. Text Removal** (dialogue, narration, captions, SFX, vertical text, small text, multi-region, text on complex backgrounds — consuming existing Detection/OCR data when available; manual selection otherwise)" — `requirements-freeze.md:17`

> "**OUT of scope (locked):** rebuilding OCR / Text Detection / Bubble Detection · … · **any local AI models, weights, ONNX/TensorFlow/PyTorch inference, GPU AI**." — `requirements-freeze.md:19`

> "**Cloud-AI policy:** all AI inference through cloud APIs via the existing `AiGateway`. Traditional local processing (crop/resize/alpha-compositing/color-sampling/mask rasterization/morphology/blur/threshold/clone/blending/format conversion) is allowed and is NOT local AI." — `requirements-freeze.md:21`

### A.4 Detection/OCR data consumption (where regions come from today)
- "Detection/OCR region data (exists, cloud-vision real for detection; OCR mock-only)" — `prerequisites-and-dependencies.md:41`.
- Detection writes the `regions` table: gateway `detection` call → percent→pixel bbox conversion → `upsertRegion` with `polygon: deriveDetectionPolygon(bbox)`, `locked:false`, `editStatus:'new'`, `procStatus:'pending'` — `runtime.ts:241-280` (bbox conversion 254-259, polygon :268).
- Known defect feeding Phase 10: "provider region IDs positional & unstable across re-runs (`openaiCompat.ts:195`)" — `audit/current-defects.md:48`.
- Legacy cleanup consumer gating (pipeline policy, NOT engine law): cleanup skips locked regions (`runtime.ts:408`), requires all regions `procStatus==='translated'` (`runtime.ts:411`), and is disabled in editing-mode projects (`runtime.ts:404-408`).

### A.5 The engine substrates Phase 10 builds on (frozen, tested)
- **Traditional engine (P08):** 10 verbs + `decideFlatFill`/`fillFlatIfFlat` gate, bytes→bytes purity, polarity law (255=modify, alpha-channel-only), dims law, copy-on-write, `ensureDeterministicSharp()` concurrency(1)+cache(false), classifier totality — `architecture/non-destructive-pipeline.md:10-35`. Deferral register names Phase 10's composition work: "engineDispatch/CleanupJob orchestration + merge checklist (FR-T5-009) … bubble-fill orchestration of gate+applier (FR-T5-002/A6)" — `non-destructive-pipeline.md:104-106`.
- **Mask engine (P07):** versioned write-once mask documents; `MASK_REGION_LOCKED` policy; protection clip — `masks/mask-editing.md:39-48`.
- **Cloud orchestrator (P09):** "consent gate default-closed (FR-T5-016), fail-closed budget (S5-003 …), synchronous single-flight (FR-T5-015), pending→settled call ledger, ONE attempt — no auto-retry on billable timeout …, egress containment via realpath `isPathInside` (S5-002)" — `providers/provider-capability-matrix.md:140`.
- **Store (P05):** status machine `PENDING → READY → RUNNING → CANDIDATE → REVIEW_REQUIRED → ACCEPTED/REJECTED/FAILED/CANCELLED` with frozen transitions (`cleanup-data-model.md:23-34`; `model.ts:19`); write-once assets — candidates `assets/cleanup/candidates/<jobId>/<pageId>.png` with `CANDIDATE_EXISTS` guard, accepted copy-on-write with `ACCEPTED_EXISTS` (`cleanup-data-model.md:67-70`; `cleanupStore.ts:499, 579`); `CleanupIntent` includes `'text-removal'` (`model.ts:77`); `CleanupMethod = 'traditional' | 'cloud-inpainting' | 'manual'` (`model.ts:82`); "Acceptance only through REVIEW_REQUIRED — `CANDIDATE→ACCEPTED` direct edge rejected (FR-T5-009 no-auto-accept)" (`cleanup-data-model.md:40`).

### A.6 Golden corpus categories 6–9 + 18–19 (counts, generators, assertions)
From P05-D08 (the frozen Phase-20 skeleton Phase 10 draws its regression subset from — `agents/phase-04-reports.md:889-991`):
- Identity (HYPOTHESIS-labeled reconstruction): "6–9 = dialogue-in-bubble / narration box / panel caption / SFX (the four text kinds named first in scope A …)" and "18–19 = vertical text / multi-region (incl. small) text. Ambiguity flagged: scope A names 8 subtypes for 6 row-10 slots — 'small text' most plausibly folds into 19, and 'text on complex backgrounds' overlaps category 11 (gradient) coverage." — `phase-04-reports.md:936-937`.
- Proposed counts & generators: "6–9 (row 10, QUOTED) | dialogue · narration · caption · SFX | 3+2+2+3 | existing `textLines`/narration-rect/SFX-path primitives (`gen-corpus.mjs:11-27,50-60`)" and "18–19 (row 10, QUOTED) | vertical text · multi-region/small text | 2+2 | vertical `textLines` column stacks; pages with many small rect regions" — `phase-04-reports.md:960-961`. (= 14 proposed row-10 cases; ≈75 pages total across all 25 categories — :966.)
- Per-case assertion kinds for scope A: "**A / text removal (row 10):** residual-ink ≈ 0 inside the mask (tolerance band); gradient continuity across the filled region (variance band) for text-on-complex-background; multi-region cases assert per-region independence." — `phase-04-reports.md:974`. Plus the row-15 guard: "diff(candidate, original) outside ∪(mask, feather) must be exactly 0 for traditional/PNG paths" — `phase-04-reports.md:977`; and the NFR-T5-001 originals-sha256 invariant — :978.
- Metric policy: "human review FIRST per FR-T5-014 … never a metric threshold. Auxiliary metrics … pure-JS with zero new dependencies: sharp `.raw()` buffers → (i) Pixel Diff …; (ii) PSNR …; (iii) SSIM …" — `phase-04-reports.md:968`.

### A.7 Regression mechanism (frozen)
> "mirror stage-4 exactly: a `gen-cleanup-golden.mjs` modeled on `gen-visual-golden.mjs` writes per-case fingerprints `{inputSha256, outBytes, outSha256(raster), regionStats}`; two-pass bit-identical determinism gate that REFUSES to write golden on drift …, raster ×3 for pinned cases …; golden pinned to corpus version + engine version so legitimate upgrades force regeneration … Fingerprints apply to the deterministic path only (traditional engine + compositing); cloud candidates are recorded per-run (provider/model/params per NFR-T5-002 …) and judged by review — never fingerprint-pinned (mock≠real discipline …)." — `phase-04-reports.md:970`

Per-phase golden precedent already landed 3× (P06 geometry 168 cases, P08 traditional 28 raw-pixel-sha256 cases seed 20261208, P09 inpaint 24 cases seed 20261210 — `docs/PROGRESS/STAGE_05_PROGRESS.md:16,18,19`; fixtures at `tests/fixtures/cleaning/{geometry,tradtional,inpaint}-golden.json` — note: the file is `traditional-golden.json`, verified on disk).

### A.8 Evidence artifact
Row 10 planned artifact: "`cleaning/text-removal.md` + visual evidence" — `acceptance-matrix.md:19` (relative to `docs/stage-05/`; neither `docs/stage-05/cleaning/` nor `docs/stage-05/testing/` exists yet — verified on disk). "Visual evidence" appears nowhere else in stage-5 docs; the stage-4 precedent is script-generated PNG + pixel-analysis JSON archived in-tree (`scripts/visual-evidence.mjs` → `docs/reports/evidence/{arabic-layout-proof.png, page-with-arabic-text.png, evidence.json}`; `scripts/l2-visual-evidence.mjs` → `docs/layer-2/evidence/` — verified on disk; referenced from `phase-04-reports.md:895`).

### A.9 NFRs binding the engine
- **NFR-T5-001:** "Originals absolutely preserved (P05-A02 verified nothing can touch `originals/` today — this invariant must remain)." — `requirements-freeze.md:65`.
- **NFR-T5-002:** "Determinism: identical inputs + settings + engine version → identical traditional results (cloud results recorded per-run with provider/model/params)." — `requirements-freeze.md:66`. P08 honesty scope to inherit: raw-buffer ops bit-exact cross-platform; sharp-routed ops per-run-stable only, excluded from goldens — `non-destructive-pipeline.md:72-75`.
- **NFR-T5-007:** "Golden corpus owned/synthetic/licensed (25 categories from the brief); Pixel Diff/PSNR/SSIM as auxiliary metrics only, never the sole judge of artistic preservation." — `requirements-freeze.md:71`.
- **NFR-T5-008:** "Every phase: 10 real independent subagents; verbatim archives; findings separated from hypotheses; no fabricated claims; main agent alone writes code/docs/commits." — `requirements-freeze.md:72` (amended by owner directive session 5: implementation drafting delegated to panel, Main Agent sole committer — `STAGE_05_PROGRESS.md:36`).

### A.10 Risks feeding Phase 10
- **S5-001 (HIGH, feeds 09, 10):** "No real inpaint provider anywhere; cleanup output today = mock identity passthrough (`mock.ts:59-62` …)" — `requirements-freeze.md:78`; re-confirmed CONFIRMED at `audit/current-defects.md:11-13`.
- **S5-004 (HIGH, feeds 10):** "Mask polarity inversion risk: Zenith PNG alpha=255=repaint vs OpenAI alpha=0=edit (`maskOps.ts:295-307`) — silent wrong-region wipe if untranslated" — `requirements-freeze.md:81`. (P09 landed the converter substrate; the LIVE polarity probe V2 remains unexecuted — `provider-validation.md:87`.)

### A.11 Provider state for any cloud text-removal path
- "**Tier-2** (`INPAINT_VALIDATION_VERDICTS`): the ONLY consumer-facing availability signal → **all 7 `not-available`**: live probes V1–V7 were NOT EXECUTED (no provider credentials exist in this environment; the protocol §6 consented-budget line item was **not obtained at Phase-09 entry** — recorded). No probe, no upgrade." — `provider-capability-matrix.md:161`.
- Live-probe discipline: "Probes are paid tests: **owner consent + explicit budget first**" — `provider-validation.md:72`. V-probes applicable to a text-removal cloud path: V1 (auth), V2 (mask-polarity byte probe — the S5-004 killer probe, `provider-validation.md:21-22`), V3 (contract round-trip incl. S5-008 dims guard), V4 (error injection FR-T5-015), V5–V8 — `provider-validation.md:18-40`. Priority order §5 — `provider-validation.md:68`.

## B. ROW 10 "IMPLEMENTATION AT SUBSTRATE LEVEL" vs PHASE-22 FINAL VERDICT

**The governing rule** (`acceptance-matrix.md:4`): final verdicts only in Phase 22, never by the Main Agent alone, never before evidence exists. Status vocabulary includes IMPLEMENTATION as a working state distinct from PASSED/PASSED WITH DOCUMENTED LIMITATIONS (final states, "Acceptance states (final, Phase 22 only)" — `acceptance-matrix.md:44-49`).

**Precedent phrasing — row 9** (`acceptance-matrix.md:18`): opens "**IMPLEMENTATION (Phase 08 2026-11-10: 10 real subagents G01..G10 + central verification — the pure bytes→bytes traditional engine landed: all 10 freeze verbs engine-level tested; …**" and closes "**— final verdict only at Phase 22)**".

**Precedent phrasing — row 13** (`acceptance-matrix.md:22`): opens "**IMPLEMENTATION (Phase 09 2026-11-10: 10 real subagents H01..H10 + central verification — the adapter substrate landed (…) + the capability matrix ENCODED in-tree …; the row's disjunction satisfied via the EXPLICITLY-NOT-AVAILABLE branch: live probes V1–V7 NOT EXECUTED (no credentials …) ⇒ all 7 Tier-2 validation verdicts not-available … while the adapter/converter/orchestrator logic itself IS actually tested offline (229 tests …); no shipped artifact citable as provider success; AVAILABLE verdicts require owner keys + consented budget → V1–V8 per protocol; final verdict only at Phase 22)**".

**What this means for row 10:** Phase 10 may flip row 10 to **IMPLEMENTATION** when the text-removal engine substrate lands with engine-level tests over its frozen scope (FR-T5-001 + row-10 verification method), with every cloud-path limitation honestly recorded (all providers not-available; mock never cited as success per row 33) and UI/undo/batch/corpus-freeze explicitly deferred to their owning phases (16/18-19/12-or-14/20). The row is NOT "PASSED" — row 10's full Definition of Done ("Text removal works") reaches its verdict only at Phase 22, exactly as rows 7/9/13 did.

**Skeleton status sentence for the coordinator to adapt:**

> **IMPLEMENTATION (Phase 10 ⟨date⟩: 10 real subagents ⟨IDs⟩ + central verification — the text-removal engine landed (⟨files⟩) on the P05 store + P07 mask engine + P08 traditional engine + P09 single-egress orchestrator: FR-T5-001 substrate — consumes Region geometry (bbox + polygon when produced) + mask versions, all 8 RegionTypes covered, locked/protected policy enforced (MASK_REGION_LOCKED precedent), re-executable via the new-job doctrine with the FR-T5-013 replay trio recorded, undo substrate = ⟨mechanism adjudicated⟩; the traditional path fully exercised offline on category 6–9/18–19-shaped regression fixtures (⟨N⟩ cases, two-pass golden, residual-ink / outside-region-diff / per-region-independence assertions); the cloud path routed through the single-egress orchestrator with all 7 providers honestly NOT AVAILABLE (no credentials; V1–V8 unexecuted) — offline mock-labeled tests only, no shipped artifact citable as provider success (row 33); visual evidence = script-generated before/after/diff artifacts in `cleaning/`; UI wiring is Phase-16 (S5-006), full corpus freeze is Phase-20 — final verdict only at Phase 22)**

## C. BINDING CONSTRAINTS INHERITED FROM PRIOR ADJUDICATIONS (Phase 10 must honor)

1. **Pinned files — zero edits (P09, verified in session-9 ledger):** "Zero src/ regressions: DEPS/CHANNELS/AGENT/v8 pinned files untouched (gateway/providerRegistry/errors/ai.ts-contracts/ipc/mock/openaiCompat/engineDispatch all byte-identical — the wiring used registerKind + KIND_LABELS runtime mutation, zero file edits)" — `STAGE_05_PROGRESS.md:45`. The H-panel's own UV list matches: "Zero edits to gateway.ts, providerRegistry.ts, errors.ts, ai.ts, ipc.ts (treat as pinned; UV-1)" — `agents/phase-09-reports.md:107`. Note: the full ledger set adds mock.ts, openaiCompat.ts, engineDispatch.ts beyond the H-agent list.
2. **The 6 standing gates (P16 lineage):** FROZEN (typesetting scope); **DEPS** (literal git pin over `src/shared/domain/{types,digits,unicode,validation}.ts` + `src/shared/editor/ballon.ts`); **CHANNELS** ("pins `pipeline/runtime.ts` + `exportService.ts` bit-strict; if any bridge file … is touched, every expected channel must be registered in all three"); **AGENT** (pins `src/main/services/agent/` + `editor/engineDispatch.ts`); V8-ZERO-SHIFT; DETERMINISM — `agents/phase-05-reports.md:507-512`. ⚠️ The CHANNELS bit-strict pin on `runtime.ts` directly constrains any legacy-cleanup-step rewiring (see D-7).
3. **No new dependencies:** every phase row since 05 records "zero new dependencies" (`STAGE_05_PROGRESS.md:36,41,43,45`); planned candidates remain sharp/fflate only — `prerequisites-and-dependencies.md:39`. P05-D08 pins the metric consequence: PSNR/SSIM/pixel-diff must be pure-JS — `phase-04-reports.md:968, 920`.
4. **No new IPC channels (P07 precedent, verified):** "No new IPC channels for the engine (existing channel hardened only — gate-legal)" — `acceptance-matrix.md:16` (row 7 status); "no brush cursor, no mask canvas … Phase 16 wires the UI against this engine's API"; "No new IPC channels for the engine (mask:create/mask:edit/mask:preview deferred to Phase 16's bridge registration)" — `masks/mask-editing.md:75-76`. Frozen channel constants live at `src/shared/contracts/ipc.ts:78-79`.
5. **UI wiring is Phase 16 (S5-006 routing):** "Renderer has zero mask/selection/review UI; 6 engine IPC channels have zero renderer callers" — `requirements-freeze.md:83` (S5-006 feeds 07, 16); "zero renderer UI (Phase 16 wires the UI against the engine API per S5-006 routing)" — `STAGE_05_PROGRESS.md:17`; "no renderer/IPC wiring (Phase 16)" — `STAGE_05_PROGRESS.md:19` (P09 limitations).
6. **Single-egress for cloud:** "the single egress orchestrator" — `provider-capability-matrix.md:140`; "gateway-only egress (2 call sites)" — `prerequisites-and-dependencies.md:26`. All AI inference through the existing AiGateway — `requirements-freeze.md:21`.
7. **Consent gate default-closed:** "consent gate default-closed (FR-T5-016)" — `provider-capability-matrix.md:140`; adjudication 09-9 — `STAGE_05_PROGRESS.md:45`; "cloud inpainting only by explicit user choice and settings permission" — `requirements-freeze.md:61`.
8. **Fail-closed budget:** "fail-closed budget (S5-003: null cap ⇒ refusal for real providers)" — `provider-capability-matrix.md:140`; null/NaN/±∞/negative refused — `provider-validation.md:99`; ledger-before-send + single-flight + one attempt, no auto-retry on billable timeout — `provider-validation.md:44-45, 99`.
9. **Tier-2 honesty (no AVAILABLE without live probes):** `provider-capability-matrix.md:159-161`; "A capability is AVAILABLE only when this row is full and date-stamped" — `provider-validation.md:64`; standing rule "a provider capability exists only with proven endpoint/auth/formats/mask-semantics/dims/errors/pricing/limits/retention/Windows behavior — otherwise NOT AVAILABLE" — `STAGE_05_PROGRESS.md:51`.
10. **No local AI:** `requirements-freeze.md:19, 21`; standing rule "no local AI models/weights/inference ever" — `STAGE_05_PROGRESS.md:49`; row 14 PASS-BY-POLICY "re-verified each phase" — `acceptance-matrix.md:23`.
11. **Originals never touched:** NFR-T5-001 (`requirements-freeze.md:65`); standing rule "Originals are never modified; every AI result is a Candidate until user acceptance" — `STAGE_05_PROGRESS.md:50`; store-level proof "Originals are never touched by any path in the store (single invariant test: sha256 … unchanged before/after the whole lifecycle)" — `cleanup-data-model.md:80`.
12. **Write-once artifact store:** mask rasters "write-once (tmp+rename), never rewritten, never deleted while referenced"; candidates one-directory-per-run with `CANDIDATE_EXISTS`; accepted copy-on-write with `ACCEPTED_EXISTS` — `cleanup-data-model.md:67-70`; "history never destroyed" (FR-T5-013) — `cleanup-data-model.md:81`.
13. **Zero-network for traditional:** row 9's "unit tests with network disabled (0 gateway calls asserted)" — `acceptance-matrix.md:18`; three-layer proof architecture (static allowlist+denylist, runtime strangled fetch, version tripwire) — `non-destructive-pipeline.md:65-70`.
14. **Mock ≠ real discipline (row 33, ACTIVE from Phase 01):** "every mock-backed path labeled; no mock success cited as provider success" — `acceptance-matrix.md:42`; mock shim carries "the mandatory وهمي warning (never routed to legacy mock.inpaint)" — `STAGE_05_PROGRESS.md:19`.
15. **GPL clean-room (A8):** "AVOID: copying any GPL-3.0 source — practices only, clean-room" — `references/reference-analysis.md:72`; constants-as-facts discipline — `non-destructive-pipeline.md:63`.
16. **Process discipline:** 10 real subagents + verbatim archives + Main-Agent sole committer (`requirements-freeze.md:72`; `STAGE_05_PROGRESS.md:36, 47`); CI run IDs recorded per head (binding condition 3 — `requirements-freeze.md:95`); docs amendments date-stamped, frozen rows never silently edited (`provider-validation.md:73`); no auto-merge/no force-push (`STAGE_05_PROGRESS.md:48`).

## D. OPEN QUESTIONS / TENSIONS FOR THE COORDINATOR (UV + recommended resolution)

**UV-1 — Does row 10 require BOTH traditional and cloud paths working, or traditional-first with cloud routed through the not-available orchestrator?**
Row 10's verification method ("golden corpus categories 6–9, 18–19 + regression" — `acceptance-matrix.md:19`) is corpus/regression-shaped; FR-T5-001 itself is method-agnostic; scope A + cloud-AI policy imply both paths exist eventually; but the P04 feasibility verdict reserves "texture-preserving content-aware fill and healing-style synthesis" for cloud (`reference-analysis.md:83`) while all 7 providers are Tier-2 not-available (`provider-capability-matrix.md:161`) and the consented-budget line item is unobtained (`provider-validation.md:80`).
**Recommendation:** Traditional-first: land the engine with the traditional path fully golden-tested (residual-ink/outside-region-diff asserts are all computable offline — `phase-04-reports.md:974, 977`); route the cloud path exclusively through `cleaningInpaint.ts` (which will honestly refuse: consent gate + no available providers + fail-closed budget), with offline mock-labeled adapter-path tests per the row-13 disjunction precedent (`acceptance-matrix.md:22`). Cloud quality claims stay impossible until keys + budget arrive — record as the phase's defining limitation, exactly as P09 did.

**UV-2 — What must "visual evidence" contain given no renderer UI exists?**
Row 10 is the ONLY row whose artifact includes "visual evidence" (`acceptance-matrix.md:19`); rows 9/13 had no visual-evidence requirement (tests + architecture/provider docs — `acceptance-matrix.md:18, 22`); Phase-02 audit already flagged the current corpus test as having "NO golden-image visual diff" (`phase-04-reports.md:911`). The in-tree precedent is script-generated evidence: `scripts/visual-evidence.mjs` writes PNGs + pixel-analysis JSON to `docs/reports/evidence/` (stage-4 Phase 21/22 archive — script header, verified on disk); `scripts/l2-visual-evidence.mjs` likewise.
**Recommendation:** A Phase-10 evidence generator script (e.g. `scripts/text-removal-evidence.mjs`) driving the REAL engine on the category 6–9/18–19 fixtures, emitting before/after/diff PNG contact sheets + an `evidence.json` (residual-ink counts, outside-region diff = 0, per-region independence, determinism ×2) archived under `docs/stage-05/cleaning/` and referenced from `cleaning/text-removal.md`. No renderer UI needed; "no 'it renders' as proof" (`acceptance-matrix.md:51`) stays satisfied because the artifacts are pixel-measured, not eyeballed.

**UV-3 — Where do Detection/OCR regions actually come from today? (largely resolved, one residual)**
Resolved by evidence: detection = real cloud-vision via gateway → `regions` table (percent→px bbox + synthetic polygon, `runtime.ts:241-280`); OCR is mock-only (`prerequisites-and-dependencies.md:41`); bubbles write-dead (`masks/mask-editing.md:48`). Residual UV: does the Phase-10 engine read the live `regions` table or only the frozen `RegionRef` snapshot inside `cleanup_jobs` (per `cleanup-data-model.md:47`)? The snapshot pattern is the P05-frozen design ("region_ids inline JSON" — `cleanup-data-model.md:47`); the "manual selection otherwise" branch (scope A, `requirements-freeze.md:17`) needs no regions at all (mask documents with `regionId: null` are legal — `model.ts:105`).
**Recommendation:** Engine consumes RegionRef snapshots provided by the caller (job creation time), never the live table — matches the anchoring discipline ("masks and artifacts are anchored to the exact source raster" — `cleanup-data-model.md:65`) and avoids the unstable-ID defect (S5-010, `current-defects.md:48`).

**UV-4 — Is corpus generation Phase-10 work or Phase-20 work? (the row-10/row-25 tension)**
Row 25 owns the 25-category corpus + `testing/cleanup-golden-corpus.md` + `testing/visual-regression-results.md` and is NOT STARTED (`acceptance-matrix.md:34`); prerequisites: "25-category corpus to be built in Phase 20" (`prerequisites-and-dependencies.md:41`); P05-D08's mission: "the Phase-20 golden-corpus & visual-QA design skeleton (acceptance-matrix rows 10/11/12/25…)" (`phase-04-reports.md:891`). But row 10's verification method names categories 6–9, 18–19 specifically — and every engine phase so far landed its own two-pass golden fixture + generator (P06/P08/P09).
**Recommendation:** Phase 10 lands a *row-10-scoped regression subset*: extend `gen-corpus.mjs` primitives (textLines/narration-rect/SFX-path already exist — `phase-04-reports.md:960`) with the 14 proposed cases (3+2+2+3 and 2+2 — `phase-04-reports.md:960-961`, HYPOTHESIS-labeled) as engine-level goldens (two-pass, refuse-on-drift, raw-pixel sha256 per P08 law), while the full 25-category freeze, metric machinery, and row-25 artifacts remain Phase-20 (which must "reconcile … with the owner's brief BEFORE freezing" — `phase-04-reports.md:982`). The 6-slot/8-subtype ambiguity (`phase-04-reports.md:937`) is the coordinator's call; the working default per the owner-autonomy directive is the provisional table (`reference-analysis.md:89`).

**UV-5 — What does "undoable" mean at Phase-10 substrate level?**
FR-T5-001 demands "undoable and re-executable" (`requirements-freeze.md:46`) but row 19 (undo/redo) is NOT STARTED (`acceptance-matrix.md:28`), CommandStack is unintegrated (`masks/mask-editing.md:80`), and history writing is deferred ("Who writes cleanup history (S5-009): Deferred" — `agents/phase-05-reports.md` §4 item 5; `cleanup-data-model.md:109`).
**Recommendation:** Phase-10 minimum honest substrate = (a) re-executable via new-job doctrine (already frozen, `cleanup-data-model.md:38`); (b) replay trio recorded in `request`/`providerMeta` JSON (proven pattern, `non-destructive-pipeline.md:57`); (c) `CleanupHistoryEntry` rows with inverse payloads written at job level if the panel can do it without touching the AGENT-pinned CommandStack — otherwise document as a limitation deferred to the undo phase (row 19). Do NOT integrate CommandStack (AGENT pin + row-19 ownership).

**UV-6 — Locked/protected enforcement: engine-level or caller-level?**
P07 put the lock check inside the mask engine (`MASK_REGION_LOCKED` throw-code, `masks/mask-editing.md:47`); the legacy pipeline filters locks before iterating (`runtime.ts:408`). FR-T5-001 says the text-removal engine must "never touch locked/protected regions without explicit user action".
**Recommendation:** The text-removal engine should enforce the lock itself (defense-in-depth, P07 precedent: reject with a classified throw-code unless an explicit override flag), and subtract protect-kind mask documents before any fill — the P07 "protection clip BEFORE persist" pattern (`masks/mask-editing.md:46`). Note protection auto-derivation remains impossible (`masks/mask-editing.md:48`) — manual protect-masks only.

**UV-7 — May Phase 10 rewire the legacy `runtime.ts` cleanup step? (CHANNELS-gate tension)**
`cleanup-data-model.md:107` anticipates "the pipeline consumes the new store from the engine phases (06+ per plan; cleanup runtime rework 09+)" — nominally Phase 10. BUT the CHANNELS gate pins `pipeline/runtime.ts` bit-strict (`agents/phase-05-reports.md:509`), and P08/P09 both left runtime.ts untouched ("legacy path untouched, AGENT-pinned" — `STAGE_05_PROGRESS.md:18`).
**Recommendation:** Substrate-only (the P05–P09 pattern): land the engine + store-path integration tests proving the full lifecycle (P08 already proved job→CANDIDATE end-to-end — `non-destructive-pipeline.md:52-57`), leave `runtime.ts` byte-identical, and record "legacy pipeline rewiring deferred" as a documented limitation. Any rewiring is a conscious gate-amendment decision for a later phase (or Phase 16 wiring), not a Phase-10 side effect.

**UV-8 — Mode-A discipline and the translated-gating.**
FR-T5-016: "full cleanup workflow must work with zero Translation/OCR/Detection calls" (`requirements-freeze.md:61`). The legacy pipeline cleanup step hard-requires `procStatus==='translated'` (`runtime.ts:411`) and skips in editing-mode projects (`runtime.ts:404-408`) — that is pipeline policy, not engine law.
**Recommendation:** The Phase-10 engine must NOT bake in translated-gating; the manual-selection path (mask documents, no regions) must work end-to-end offline. Any pipeline-level gating stays with the (untouched) legacy path.

**UV-9 — ε for lossy provider round-trips (pre-registered, not Phase-10-blocking).**
"ε for the outside-region guard on lossy provider round-trips … needs a measured per-provider baseline in Phase 13, or restrict the exact-zero guard to pixel-lossless paths" (`phase-04-reports.md:984`).
**Recommendation:** Phase 10 asserts exact-zero outside-region diff on the traditional/PNG path only (`phase-04-reports.md:977`); the lossy-ε question stays open for the cloud-live phase.

**UV-10 — Batch/multi-region orchestration boundary.**
Scope A includes "multi-region" (`requirements-freeze.md:17`) and per-region independence is a row-10 assertion (`phase-04-reports.md:974`), but FR-T5-012 (batch orchestration) is a later phase (row 20's territory; progress rows 10–19 "Text removal → engines → UI → orchestration …" — `STAGE_05_PROGRESS.md:20`).
**Recommendation:** Phase 10 covers multi-region as *per-region independence* (sequential per-region jobs through the store), not batch orchestration (pause/resume/cancel/concurrency). The single-flight key `(runId, pageId, regionId)` substrate already exists for dedup.

## E. LOAD-BEARING CLAIMS — the coordinator must personally re-verify before writing the spec

1. **FR-T5-001 exact text** — "consume Region geometry (bbox today; polygon when produced) + masks; support all 8 RegionTypes; undoable and re-executable; never touch locked/protected regions without explicit user action" (`docs/stage-05/requirements-freeze.md:46`). This single sentence is the spec's spine.
2. **Row 10's verification method + evidence artifact** — "golden corpus categories 6–9, 18–19 + regression | `cleaning/text-removal.md` + visual evidence" (`docs/stage-05/acceptance-matrix.md:19`).
3. **The category 6–9/18–19 identity + counts + assertion kinds are HYPOTHESIS-labeled reconstructions, not owner-confirmed** — `docs/stage-05/agents/phase-04-reports.md:933-942, 960-961, 974`, with the 8-subtypes/6-slots ambiguity at :937 and the "reconcile before Phase-20 freeze" gate at :982. Misreading these as frozen would corrupt the spec.
4. **All 7 cloud providers are Tier-2 not-available and live probes V1–V7 were NOT executed** (no credentials; consented-budget line item unobtained) — `docs/stage-05/providers/provider-capability-matrix.md:159-161` and `docs/stage-05/providers/provider-validation.md:78-107`. Any Phase-10 spec that assumes a working cloud path is wrong.
5. **The P09 pinned-file set** (gateway/providerRegistry/errors/ai.ts/ipc/mock/openaiCompat/engineDispatch byte-identical; wiring via registerKind + KIND_LABELS runtime mutation) — `docs/PROGRESS/STAGE_05_PROGRESS.md:45`. Phase 10 must not edit any of these; verify against the session-9 entry verbatim.
6. **The CHANNELS gate pins `pipeline/runtime.ts` bit-strict** — `docs/stage-05/agents/phase-05-reports.md:509` (the six-gates enumeration at :507-512). This collides with the "cleanup runtime rework 09+" expectation at `docs/stage-05/architecture/cleanup-data-model.md:107` — the coordinator must adjudicate UV-7 explicitly.
7. **Polygons ARE produced today (synthetic 24-vertex, shrink 0.98) — the freeze's "polygons never produced" is obsolete** — `docs/stage-05/audit/current-defects.md:47-49`, `src/main/services/editor/maskOps.ts:565-583`, `src/main/services/pipeline/runtime.ts:268`. "Polygon when produced" has a concrete, testable meaning today.
8. **The regression mechanism is fingerprint-traditional-only; cloud candidates are per-run recorded, never fingerprint-pinned** — `docs/stage-05/agents/phase-04-reports.md:970` + NFR-T5-002 (`requirements-freeze.md:66`). A spec that golden-pins cloud outputs would violate NFR-T5-002/row 33.

**Bottom line:** Phase 10's frozen mandate is a *text-removal engine substrate* on the four landed substrates (P05 store / P06 geometry / P07 masks / P08 traditional / P09 cloud orchestrator): consume RegionRef geometry (bbox + synthetic polygon) or manual masks, cover all 8 RegionTypes, enforce the locked/protected policy, be re-executable via new-job + replay-trio recording, land a row-10-scoped regression fixture set (14 proposed HYPOTHESIS-labeled cases with residual-ink/outside-region-diff/per-region-independence assertions), route any cloud path through the single-egress orchestrator whose providers are honestly all NOT AVAILABLE, produce `cleaning/text-removal.md` + script-generated visual evidence, and flip row 10 to IMPLEMENTATION-with-limitations per the rows 9/13 precedent — final verdict only at Phase 22.

---
# I02 — CODE-SURFACES FORENSIC (READ-ONLY) — STAGE 5 / PHASE 10 TEXT-REMOVAL ENGINE (FR-T5-001, acceptance-matrix row 10)

Repo: `/home/z/my-project/fresh-clone-s5p10` @ `f67703b` (branch `stage-5/ai-cleaning-redrawing`), clean tree, matches brief.

## A. THE API MAP

### A1. `src/shared/cleaning/model.ts` (252 L) — unified cleanup data model

```ts
export const CLEANUP_MODEL_VERSION = 'clean:v1';                                     // :5
export type CleanupStatus = 'PENDING' | 'READY' | 'RUNNING' | 'CANDIDATE'
  | 'REVIEW_REQUIRED' | 'ACCEPTED' | 'REJECTED' | 'FAILED' | 'CANCELLED';            // :8-10
export const CLEANUP_STATUSES: readonly CleanupStatus[];                             // :12-15
export const STATUS_TRANSITIONS: Readonly<Record<CleanupStatus, readonly CleanupStatus[]>> // :19-26
export function isCleanupStatus(v: unknown): v is CleanupStatus                      // :30
export function canTransition(from: CleanupStatus, to: CleanupStatus): boolean       // :35
export function isTerminalCleanupStatus(s: CleanupStatus): boolean                   // :40
```
**Frozen transition map (model.ts:19-26), the only judge:** `PENDING→[READY,CANCELLED]` · `READY→[RUNNING,FAILED,CANCELLED]` · `RUNNING→[CANDIDATE,FAILED,CANCELLED]` · `CANDIDATE→[REVIEW_REQUIRED,FAILED,CANCELLED]` · `REVIEW_REQUIRED→[ACCEPTED,REJECTED,CANCELLED]` · `ACCEPTED/REJECTED/FAILED/CANCELLED→[]` (terminal). Comment (:17-18): cancel from any state (Orchestrator pattern); terminals final — **re-execution impossible except via a NEW job** ("retry = job جديد"). No self-loops ⇒ `setCleanupJobStatus` is never idempotent.

```ts
export type CoordinateSpace = 'page' | 'image' | 'display' | 'canvas' | 'zoom' | 'crop' | 'provider';  // :45
export type ImageLineage = 'original' | 'clean' | 'repair' | 'text' | 'mask-overlay';                   // :47
export interface ImageVersionRef { pageId: string; lineage: ImageLineage; version: number;
  contentHash: string; width: number; height: number; }                                                 // :50-57
export interface MaskGeometry { bbox: BBox; polygon: number[][] | null; sourceWidth: number;
  sourceHeight: number; space: CoordinateSpace; }   // polygon null ⇒ bbox rect; persisted mask MUST be 'page'  // :59-65
export interface RegionRef { pageId: string; regionId: string; /* `${pageId}:${id}` */ version: number;
  regionType: RegionType; locked: boolean; }        // locked: FR-T5-001 — never touched w/o explicit user action   // :68-74
export type CleanupIntent = 'text-removal' | 'bubble-cleanup' | 'background-restoration' | 'manual-repair';  // :77
export type CleanupTier = 'simple' | 'pattern' | 'texture' | 'line-art' | 'complex' | 'large';               // :78
export type ProtectedAspect = 'bubble-border' | 'tail' | 'shading' | 'texture' | 'screentone'
  | 'face' | 'hair' | 'clothing' | 'shadow';                                                                 // :79-81
export type CleanupMethod = 'traditional' | 'cloud-inpainting' | 'manual';                                    // :82
export interface CleanupIntentEntity { id: string; kind: CleanupIntent; region: RegionRef; method: CleanupMethod;
  tier: CleanupTier | null; protectedAspects: ProtectedAspect[]; notes: string | null; createdAt: string; }  // :84-93
```
**CleanupIntentEntity full shape = the per-job intent record** — `id, kind, region, method, tier|null, protectedAspects, notes, createdAt`. ⚠️ **GOLD DISCREPANCY**: it is **NOT persisted anywhere** — there is no `cleanup_intents` table (schema.sql has none). It exists only as a validation entity: `insertCleanupJob` builds a **transient** one with `tier: null, protectedAspects: [], notes: null` and a **neutral stub region** (`regionType:'dialogue', locked:false`, regionId `'-'` if no regions) purely to pass `validateIntent` (cleanupStore.ts:296-304). The durable row carries only `intent` + `method` columns. **If Phase 10 needs tier/protectedAspects/real region snapshots, it must source them itself — the store cannot supply them.**

```ts
export type MaskDocumentKind = 'clean' | 'repair' | 'inpaint' | 'protect';                    // :96
export interface MaskDocument { id; pageId; regionId: string|null; kind; imageVersion: ImageVersionRef;
  activeVersion: number; createdAt; updatedAt; }                                              // :98-107
export interface MaskAsset { id; documentId; version; path /* POSIX-relative, never base64 */;
  width; height; contentHash; bytes; createdAt; }                                             // :109-119
export type MaskVersionChange = 'create'|'stroke'|'invert'|'merge'|'subtract'|'expand'|'shrink'|'feather'|'erase'|'restore'; // :121-123
export interface MaskVersion { id; documentId; version; assetId; change; strokes: unknown[]; paintedPx: number|null;
  actor: Actor; parentVersionId: string|null; createdAt; }                                    // :125-136
export interface ProviderMetadataRef { providerId: string; model: string | null; }             // :139-142
export interface InpaintingRequestEntity { id; jobId; intentId: string|null; imageVersion: ImageVersionRef;
  maskAssetId; method; provider: ProviderMetadataRef; params: Record<string, string|number|boolean>;
  estimatedCostUsd: number; idempotencyKey /* `${runId}:${pageId}:${regionId|'-'}` */; requestedAt; dispatchedAt: string|null; } // :145-158
export interface InpaintingResultEntity { id; requestId; provider; image: { path; width; height; mimeType };
  warnings: string[]; usage: { costUsd: number|null; latencyMs; segments }; dimsMatch: boolean|null; receivedAt; } // :162-171
export type ArtifactKind = 'clean' | 'repair' | 'mask' | 'diff';                              // :174
export interface Artifact { id; kind; jobId; regionId: string|null; path; width; height;
  mimeType: ArtifactMimeType; parentArtifactId: string|null; resultId: string|null; createdAt; } // :176-188
export interface Review { id; jobId; artifactId; decision: 'ACCEPTED'|'REJECTED'; reviewer: Actor;
  issues: { kind: CleanupIssueKind; severity: 'info'|'warning'|'error'; note: string|null }[]; notes; reviewedAt; } // :198-207
export type CleanupCommandKind = 'cleanup:accept'|'cleanup:reject'|'cleanup:retry'|'cleanup:mask-edit'|'cleanup:mask-restore'|'cleanup:manual-repair'; // :210-212 (+ payload/inverse unions :214-228, CleanupHistoryEntry :231 — CommandStack integration deferred, NOT Phase 10)
export type CleanupScope = 'region' | 'page' | 'batch';                                       // :234
export interface CleanupJob { id /* newId('cj') */; projectId; pageId; scope; status; regions: RegionRef[] /* ≥1 when scope='region' */;
  intentId: string|null; maskDocumentId: string|null; candidateArtifactId: string|null; acceptedArtifactId: string|null;
  error: string|null; createdAt; updatedAt; startedAt: string|null; endedAt: string|null; }   // :236-252
```
CleanupIssueKind (10): `incomplete-removal | artifact | damaged-line-art | damaged-border | color-mismatch | texture-mismatch | edge-artifact | outside-region-change | wrong-dims | invalid-output` (:193-196).

### A2. `src/shared/cleaning/validation.ts` (636 L) — pure validators, 42-code closed union

**The 42 codes (union at :28-71, comment at :70 confirms #42):**
- *Identity (4):* `ID_EMPTY, ID_INVALID, ACTOR_INVALID, NOT_CLONABLE`
- *Paths (5):* `PATH_EMPTY, PATH_TOO_LONG, PATH_IS_DATA_URI, PATH_NOT_RELATIVE_POSIX, PATH_TRAVERSAL`
- *Time (1):* `TIMESTAMP_INVALID`
- *Status/scope (4):* `STATUS_INVALID, TRANSITION_ILLEGAL, SCOPE_INVALID, REGIONS_EMPTY_FOR_SCOPE`
- *Region (1):* `REGION_TYPE_INVALID`
- *Anchor/dims (5):* `VERSION_NEGATIVE, LINEAGE_INVALID, HASH_INVALID, IMAGE_DIMS_INVALID, COORD_SPACE_INVALID`
- *Geometry (6):* `BBOX_NOT_FINITE, BBOX_NON_POSITIVE, BBOX_OUT_OF_BOUNDS, POLYGON_INVALID, POLYGON_DEGENERATE, POLYGON_OUT_OF_BOUNDS`
- *Mask space (1):* `PERSISTED_MASK_NOT_PAGE_SPACE`
- *Intent (4):* `INTENT_KIND_INVALID, METHOD_INVALID, TIER_INVALID, PROTECTED_ASPECT_INVALID`
- *Mask entities (2):* `MASK_DOC_KIND_INVALID, MASK_CHANGE_INVALID`
- *Artifact/review (5):* `MIME_INVALID, ARTIFACT_KIND_INVALID, DECISION_INVALID, ISSUE_KIND_INVALID, SEVERITY_INVALID`
- *Cloud metrics (4):* `COST_INVALID, LATENCY_INVALID, IDEMPOTENCY_KEY_INVALID, PROVIDER_DIMS_MISMATCH`

Constants (:84-90): `ID_MAX_LENGTH=128`, `PATH_MAX_LENGTH=1024`, `MASK_MIN_POLYGON_AREA_PX=1` (shoelace floor), `BBOX_BOUNDS_EPS_PX=1` (detection boxes clipped at source edge accepted). Regexes: `ID_RE=/^[\w:.-]{1,128}$/` (:94), ISO timestamp (:95), `HASH_RE=/^[0-9a-f]{8,128}$/i` (:96), POSIX path (:97).

Key functions (all pure, only import `./model`):
```ts
export function validateImageVersionRef(ref: unknown): CleanupValidationIssue[]                        // :264
export function validateRegionRef(region: unknown): CleanupValidationIssue[]                          // :279
export function validateMaskGeometry(g: unknown, opts?: { requirePolygon?: boolean;
  enforcePageSpace?: boolean }): CleanupValidationIssue[]                                             // :295
export function validateTransition(from: unknown, to: unknown): CleanupValidationIssue[]              // :372
export function validateCleanupJob(job: unknown, prevStatus?: unknown): CleanupValidated<CleanupJob>   // :389
export function validateIntent(intent: unknown): CleanupValidated<CleanupIntentEntity>                // :434
export function validateMaskDocument(doc: unknown): CleanupValidated<MaskDocument>                    // :457
export function validateMaskVersion(v: unknown): CleanupValidated<MaskVersion>                        // :475
export function validateInpaintingRequestEntity(req: unknown): CleanupValidated<InpaintingRequestEntity> // :499
export function validateInpaintingResultEntity(res: unknown): CleanupValidated<InpaintingResultEntity>    // :526
export function validateArtifact(a: unknown): CleanupValidated<Artifact>                              // :563
export function validateReview(review: unknown): CleanupValidated<Review>                             // :586
export function validateCleanupHistoryEntry(entry: unknown): CleanupValidated<CleanupHistoryEntry>    // :618
```
Laws: `validateMaskGeometry` checks source dims first, then bbox finite→positive→in-bounds (±1px eps, :318-327); polygon ≥3 finite verts, |shoelace|/2 ≥ 1px (:339-348), verts within [0..srcW/H] (:349-356); `enforcePageSpace` rejects non-'page' with `PERSISTED_MASK_NOT_PAGE_SPACE` (:363-364). `validateCleanupJob` re-validates each RegionRef and enforces `REGIONS_EMPTY_FOR_SCOPE` when scope='region' (:409-411) and, if `prevStatus` given, the frozen transition (:422-428) — this is the **re-execute invariant surface** (a retry is legal only as a fresh PENDING job). Idempotency: `checkIdempotencyKey` (:233-242) enforces exactly 3 non-empty `:`-separated segments on `InpaintingRequestEntity.idempotencyKey`. Path law (`checkAssetPath` :187-211): relative POSIX only — no `data:`, no absolute, no drive letter, no `\`, no `..`.

### A3. `src/shared/contracts/cleaning.ts` (198 L)

```ts
export type MaskSemantics = 'alpha255-repaint' | 'alpha0-edits' | 'white-edits' | 'black-edits' | 'undocumented'; // :9-14
export type MaskConversion = 'identity' | 'invert-alpha' | 'alpha-to-luminance' | 'invert-luminance';             // :26-30
export interface MaskConversionSpec { from; to; conversion; declaration; antiAlias: 'threshold-resmooth'|'passthrough';
  dimsMismatch: 'reject'|'resize-to-image'; maxMaskBytes: number; }                                                // :32-40
export interface MaskConverter { convert(zenithMaskPng: Uint8Array, spec, imageDims): Promise<Uint8Array>; }      // :43-45
export interface MaskSpec { rasterPng: ImageRef /* Zenith semantics */; polygon: number[][];
  bbox: BBox /* source pixels, NEVER UI coords */; sourceWidth; sourceHeight; imageHash /* pages.hash */;
  maskVersion: number; }                                                                                           // :48-56
export interface CleaningBudgetGuard { estimatedCostUsd; spentUsd; perPageUsd: number|null; ledgerId;
  singleFlightKey /* (runId,pageId,regionId) */; billableNoRetryOnTimeout: boolean; }                              // :60-67
export interface CleaningInpaintRequest { image: ImageRef; mask: MaskSpec; prompt: string;
  intent: CleanupIntent; regionType: RegionType | null; method: CleanupMethod; targetWidth; targetHeight;
  budget: CleaningBudgetGuard; }                                                                                   // :69-79
export interface CleaningInpaintResult { image: Uint8Array; mimeType: string; width; height; providerId;
  model: string|null; modelVersion: string|null; semanticsApplied: MaskSemantics; usage: CleaningUsage|null;
  warnings: string[]; }                                                                                            // :90-101
export function isProviderAvailable(meta: ProviderMetadata): boolean                                               // :158-170
export interface InpaintingAdapter { readonly metadata; readonly maskSemantics; readonly converter;
  inpaint(req: CleaningInpaintRequest, ctx: ProviderCallContext): Promise<CleaningInpaintResult>; }               // :190-196
```
Laws: header (:3) — "ai.ts is NOT touched this phase; this contract absorbs the deficient InpaintRequest (no prompt/maskPng/dims/budget)". `isProviderAvailable` = AND of all 9 axes `!== 'not-available'` (:158-170). `CleaningInpaintRequest.targetWidth/Height` = S5-008 dims guard — result MUST match (:76-77). Note (:197-198): adapter is deliberately **NOT** AnyAiProvider. ProviderMetadata = 10 documentation axes as `Axis<T>` documented/measured/not-available (:140-153).

### A4. `src/main/services/cleaning/cleanupStore.ts` (661 L) — free functions, db-first, Node-testable

Row shapes (:41-87): `CleanupJobRow` (regionIds: string[], intent, method, status, imageHash, request, providerId, providerMeta, costUsd, error, timestamps), `MaskDocumentRow`, `MaskAssetRow` (filePath, sha256, bytes…), `MaskVersionRow` (sourceImageHash, sourceWidth/Height, strokes, paintedPx, author), `CleanupArtifactRow` (**role**: `'clean'|'repair'|'mask'|'diff'`; **status**: `'CANDIDATE'|'REVIEW_REQUIRED'|'ACCEPTED'|'REJECTED'|'FAILED'`; filePath, sha256, inputHash, maskVersionId, providerId, providerMeta, costUsd, acceptedAt, supersededBy), `CleanupReviewRow`, `CleanupState`.

Inserts (:91-122): `CleanupJobInsert` (id?→newId('cj'); scope; regionIds; intent; method; imageHash; request?; providerId?; providerMeta?; costUsd?), `MaskDocumentInsert`, `MaskVersionInsert` (**png: Uint8Array** + width/height + sourceImageHash + sourceWidth/Height), `CleanupArtifactInsert` (**png bytes**, role, inputHash, maskVersionId?, providerId?, providerMeta?, costUsd?), `CleanupReviewInsert` (decision, reviewer `'user'|'agent'|'editor'`, reason?, issues?).

Public API:
```ts
export function insertCleanupJob(db, input: CleanupJobInsert): CleanupJobRow                       // :276
export function getCleanupJob(db, id: string, projectId: string): CleanupJobRow | null             // :337
export function listCleanupJobs(db, pageId: string, projectId: string): CleanupJobRow[]            // :343
export function setCleanupJobStatus(db, id: string, to: CleanupStatus): void                       // :353
export function insertMaskDocument(db, input: MaskDocumentInsert): MaskDocumentRow                 // :371
export function insertMaskVersion(db, projectDir: string, input: MaskVersionInsert): MaskVersionRow // :401
export function storeCleanupArtifact(db, projectDir: string, input: CleanupArtifactInsert): CleanupArtifactRow // :475
export function recordCleanupReview(db, projectDir: string, artifactId: string, input: CleanupReviewInsert): CleanupReviewRow // :533
export function listCleanupArtifacts(db, pageId, projectId, filter?: { role?: string; status?: string }): CleanupArtifactRow[] // :595
export function listCleanupReviews(db, artifactId: string): CleanupReviewRow[]                     // :618
export function readCleanupState(db, pageId, projectId): CleanupState                              // :627
```
Behavioral laws:
- **insertCleanupJob** (:276-335): full validation before any DB touch (job entity + transient intent + cost), then **page must exist** (`PAGE_NOT_FOUND:<pageId>` :310) and `imageHash` is validated as an `ImageVersionRef{lineage:'original',version:0}` anchored to the **real page width/height from `pages`** (:307-316). Status forced `'PENDING'`. ⚠️ It does **NOT** verify regionIds exist in `regions` (only ID-format via neutral stubs) — the engine must fetch real regions itself. Note: no `project_id` column; projectId injected at read (per-project DB pattern, :38-39).
- **setCleanupJobStatus** (:353-367): `JOB_NOT_FOUND:<id>`; `ILLEGAL_TRANSITION:<from>><to>` (:357-359); RUNNING stamps `started_at` if null (:363); terminal stamps `ended_at` (:364). **Transition enforcement only — no idempotency, no same-status repeats.**
- **insertMaskVersion** (:401-468): validates version ≥1, both anchors (original source + mask-overlay bitmap with computed sha256 :429-434); **version collision on disk refused pre-write**: `MASK_VERSION_EXISTS:<doc>:<ver>` (:438); `writeOnce` = `<file>.tmp` then rename (:177-181); asset+version+doc-head update in ONE transaction (:448-465). Path scheme: `assets/masks/<docId>/v<N>.png` (:131,:135-137).
- **storeCleanupArtifact** (:475-521): validates artifact entity (path/dims/mime) + inputHash + cost; candidate path `assets/cleanup/candidates/<jobId>/<pageId>.png` (:132,:138-140) — **write-once per (jobId,pageId)**: `CANDIDATE_EXISTS:<jobId>:<pageId>` before disk touch (:499); sha256 computed over png bytes (:484); status `'CANDIDATE'`; provider fields stored verbatim.
- **recordCleanupReview** (:533-593): artifact must be `CANDIDATE`/`REVIEW_REQUIRED` (case-insensitive; `ILLEGAL_REVIEW_STATE` :544-547); reviewer `'editor'` normalized to `'user'` for shared validation (:552). On ACCEPT, in one tx: (a) **supersede** — previous live ACCEPTED artifact for same (page_id, role) gets `superseded_by = <new artifactId>` (:571-575), (b) **byte-copy candidate → `assets/cleanup/accepted/<pageId>/<artifactId>.png`** (independent disk copy; `ACCEPTED_EXISTS` guard :579-580), (c) artifact → ACCEPTED with accepted_at (:582-584); on REJECT just status (:586). Then **pushes owning job** through the frozen machine (REVIEW_REQUIRED→ACCEPTED/REJECTED — intentional throw if illegal :589). The one-live-accepted invariant is doubly guaranteed by the **partial unique index** `idx_cleanup_artifacts_live_accepted ON cleanup_artifacts(page_id, role) WHERE status='ACCEPTED' AND superseded_by IS NULL` (schema.sql:298-299).
- **What the store refuses loudly** (classified throw strings): `INVALID_INPUT:CODE@field,…`, `PAGE_NOT_FOUND`, `JOB_NOT_FOUND`, `ILLEGAL_TRANSITION`, `MASK_DOCUMENT_NOT_FOUND`, `MASK_VERSION_NOT_FOUND`, `MASK_VERSION_EXISTS`, `CANDIDATE_EXISTS`, `ARTIFACT_NOT_FOUND`, `ILLEGAL_REVIEW_STATE`, `ACCEPTED_EXISTS`.
- Artifact lifecycle today: only CANDIDATE (insert), ACCEPTED/REJECTED (review) are reachable in code; `REVIEW_REQUIRED`/`FAILED` artifact statuses exist in the union but **no store function sets them yet** — job-level FAILED goes through `setCleanupJobStatus`.

### A5. `src/main/services/cleaning/traditionalEngine.ts` (707 L) — pure bytes→bytes engine

```ts
export async function runTraditionalOp(image: RgbaImage, mask: MaskBuffer | null, op: TraditionalOp):
  Promise<{ image: RgbaImage; meta: { op: TraditionalOp['op']; affectedPx: number; engineVersion: number } }>  // :637-641
```
**Gate order (documented :622-635, code :642-646):** (1) `ensureDeterministicSharp()` → `sharp.concurrency(1); sharp.cache(false)` idempotent (:41-47); (2) bytes-law `assertRgbaBytes` (rgba.length === w·h·4, else `TRADITIONAL_DIMS_MISMATCH` :72-77); (3) `validateTraditionalOp(op, dims)` — first issue ⇒ `Error('TRADITIONAL_OP_INVALID:<code>@<field>')` :644-645; (4) dims-law: non-null mask ⇒ `assertSameDims` (dims match AND `data.length === w·h` :57-64); masked verbs (solid-fill/sampled-fill/gradient-fill/masked-blend) **require** mask (`OP_MALFORMED@mask` :609-612); (5) literal tag dispatch; (6) `affectedPx` per verb (mask px via `countMaskPixels`, patch areas, box areas).

Raw-buffer route (bit-exact cross-platform): `applySolidFill` :187, `applySampledFill` :208 (NaN guard + `TRADITIONAL_OP_INVALID:SAMPLE_OUT_OF_BOUNDS@sample` :217-224), `applyGradientFill` :240 (frozen t-projection formula :232-239), `cloneStamp` :278 (read-original/write-copy; O(clipped) loops :282-288), `cropRegion` :311, `applyPatches` :332 (array order = application order), `maskedBlend` :359 (3-way dims law base=patch=mask; optional feather), `compositeRgba` :393 (**Porter-Duff-over unpremultiplied — central fix 08-11**, formulas frozen :376-391), `blendEdges` :438 (full-canvas rect mask + feather ramp). Sharp route (only where math is genuinely composite): `applyColorCorrection` :476 (modulate→tint frozen order; mask⇒masked-blend; per-run bit-stability only, honesty-scoped :473-474), `encodeImagePng` :594, `decodeImagePng` :584. **Copy-on-write law** (`cloneImage` :79-82): every public fn returns a new buffer; originals never mutated (NFR-T5-001). Adaptive gate: `FlatFillDecision` :516-527, `decideFlatFill` :541 (`adaptiveThreshold = stdOfChannels>1 ? 7 : 10`, outer-std = population σ over [stdR,stdG,stdB]), `fillFlatIfFlat` :570 (gate → flat ⇒ `applySolidFill(fillColor)`, else `filled:false` + fresh copy). Feather kernel: `featherMaskAlpha` :132 (separable box, zero-extension, 2 iterations :120, r clamped [0,100]).

### A6. `src/shared/cleaning/traditional.ts` (434 L) — pure contract

10-verb union (:52-62) exactly:
```ts
export type TraditionalOp =
  | { op: 'solid-fill'; color: Rgb }
  | { op: 'sampled-fill'; sample?: PixelPoint; color?: Rgb }                       // exactly one of the two
  | { op: 'gradient-fill'; from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint }
  | { op: 'color-correction'; brightness?: number; saturation?: number; hue?: number; tint?: Rgb } // ≥1 of four
  | { op: 'alpha-composite'; patch: ImagePatch; left: number; top: number; opacity?: number }
  | { op: 'edge-blend'; patch: ImagePatch; featherRadius: number }
  | { op: 'clone-stamp'; srcBox: RectBox; dstX: number; dstY: number }
  | { op: 'masked-blend'; patch: ImagePatch; featherRadius?: number }
  | { op: 'region-crop'; box: RectBox }
  | { op: 'patch'; patches: Array<{ patch: ImagePatch; left: number; top: number }> };
```
21-code issue union (:72-93): `OP_UNKNOWN, OP_MALFORMED, DIMS_INVALID, COLOR_INVALID, SAMPLE_ABSENT, SAMPLE_OUT_OF_BOUNDS, GRADIENT_DEGENERATE, GRADIENT_POINT_OUT_OF_BOUNDS, CORRECTION_ABSENT, CORRECTION_VALUE_INVALID, PATCH_DIMS_INVALID, PATCH_BYTES_INVALID, PATCH_OUT_OF_BOUNDS, OPACITY_INVALID, FEATHER_RADIUS_INVALID, BOX_INVALID, BOX_OUT_OF_BOUNDS, DST_OUT_OF_BOUNDS, PATCHES_EMPTY, PATCH_COUNT_EXCEEDED, DIMS_MISMATCH` (DIMS_MISMATCH reserved for the engine :69-71). Frozen bounds (:120-128): `maxSide: MAX_IMAGE_SIDE_PX` **= 12000** (imported from geometry.ts:43), `featherRadius: [0,100]`, `patchCountMax: 64`, `opacity: [0,1]`, `brightness: [0.1,8]`, `saturation: [0,8]`, `hue: [-360,360]` (hue INTEGER — sharp modulate constraint, 08-12/GOLD1 :115-118). Types: `Rgb` :16, `PixelPoint` :19 (integer pixel indices), `RgbaImage` :22, `RectBox` :32 (image-pixel space ONLY), `ImagePatch` :40 (`rgba instanceof Uint8Array`, length = w·h·4). `validateTraditionalOp(op, dims): TraditionalIssue | null` :390 — deterministic first-issue order: dims → tag → structural presence → numeric ranges → geometric containment.

### A7. `src/main/services/editor/maskOps.ts` (582 L) — ⚠️ actual path is **editor/**, not image/ (brief discrepancy)

```ts
export interface MaskBuffer { width: number; height: number; data: Uint8Array; }  // 0=outside, 255=inside  // :10-15
export function createMask(width, height): MaskBuffer                              // :17
export function cloneMask(m): MaskBuffer                                           // :21
export function stampCircle(m, cx, cy, r, on): void                                // :27
export function stampStroke(m, points, r, on): void                                // :44
export function stampRect(m, box: BBox, on): void                                  // :62
export function stampEllipse(m, box: BBox, on): void                               // :72
export function stampPolygon(m, polygon: number[][], on): void  // scanline even-odd // :91
export function magicWand(image, seed, tolerance, into): { pixels: number }        // :118
export function combineMask(target, source, op: MaskCombineOp): MaskBuffer        // :186 (dims mismatch throws)
export function invertMask(m): MaskBuffer                                          // :198
export function morphBox(m, radius, dilate): MaskBuffer  // OpenCV-style border semantics (P20/PL3-117 fix) // :204
export function countMaskPixels(m): number                                         // :244
export function applyStrokes(base, strokes: MaskStroke[], combine, image?): MaskBuffer // :252
export async function maskToPng(m): Promise<Uint8Array>   // R=G=B=255, A=maskByte // :295
export async function pngToRgba(png): Promise<{ width; height; rgba }>  // ensureAlpha // :309
export async function maskFromPng(png): Promise<MaskBuffer>   // POLARITY-SAFE: reads rgba[i*4+3] ONLY // :323
export interface FlatFillAnalysis { isFlat; fillColor: {r,g,b}|null; std; coverage; stdR?; stdG?; stdB?; } // :332
export function analyzeFlatFill(image, mask, maxStd = 10): FlatFillAnalysis        // :349
export function planInpaintTiles(mask, box: BBox, maxSide = 1800, overlap = 160): InpaintTilePlan[] // :433 ✓ EXISTS
export function coverageRatio(region: BBox, bubblePolygon: number[][]): number     // :474
export function associateRegionsToBubbles(regions, bubbles, minCoverage = 0.4): Map<string, string|null> // :487
export function extractBubbleRegion(image, seed, tolerance = 24): number[][] | null // :510
export const DETECTION_POLYGON_VERTICES = 24;                                      // :565
export const DETECTION_POLYGON_SHRINK = 0.98;                                      // :566
export function deriveDetectionPolygon(bbox: BBox): number[][]                     // :571
```
Laws: `maskFromPng` (:316-328) — maskToPng encodes the mask byte in ALPHA only; reading channel 0 = full-coverage trap; contract 255=modify / 0=keep, same as traditional engine. `analyzeFlatFill` samples the **background ring** (inside bbox, OUTSIDE mask — P20/PL3-167 inversion fix :354-356), <16 samples ⇒ std=∞ reject (:388); legacy fields bit-identical with new stdR/stdG/stdB (:397-399). `planInpaintTiles` at :433-460 (brief said :390 — line drift; function confirmed): tiles ≤maxSide with overlap, mask-pixel count per tile, sorted richest-first. `morphBox` dilate/erode with neutral-out-of-bounds semantics (:204-242). ⚠️ **`compositeRgba` is NOT here** — it lives in traditionalEngine.ts:393 (08-11 Porter-Duff fix); maskOps has no composite.

### A8. `src/main/services/cleaning/maskEditor.ts` (570 L) — versioned mask editing

```ts
export type MaskEditInput =  // 9 ops (create via createMaskDocument)                // :33-42
  | { change: 'stroke'; params: { strokes: MaskStroke[]; combine: MaskCombineOp } } | { change: 'invert'; … }
  | { change: 'merge'|'subtract'; params: { sourceDocumentId: string } } | { change: 'expand'|'shrink'|'feather'; params: { radius: number } }
  | { change: 'erase'; params: { strokes: MaskStroke[] } } | { change: 'restore'; params: { restoreFrom: number } };
export interface MaskEditOptions { actor: 'user'|'agent'; protectDocumentId?: string|null;
  overrideLocked?: boolean; rationale?: string; }                                    // :44-52
export async function createMaskDocument(db, projectDir, input): Promise<{ document: MaskDocumentRow; version: MaskVersionRow }> // :288 (seeds empty v1)
export async function applyMaskEdit(db, projectDir, documentId, edit, opts): Promise<MaskVersion> // :321
export async function getMaskPreview(db, projectDir, documentId): Promise<MaskPreview | null> // :506
export function listMaskVersions(db, documentId): MaskVersion[]                      // :527
export function getMaskDocumentState(db, documentId): MaskDocumentState | null       // :554
```
- **Raster production/persistence**: every edit decodes the active version's PNG from disk (`decodeBinaryRaster` :155-171 — **α ≥ 128 ⇒ 255, inclusive** :167-169; dims MUST equal doc anchor else `IMAGE_DIMS_INVALID`) → op → `maskToPng` → `insertMaskVersion` (write-once). Version = active+1, parent = active (:459-472); chain verified post-write (`MASK_CHAIN_DIVERGED` :475-488).
- **Locked-region policy** (:342-350): `readRegionLocked` reads `regions.locked` (:147-152); if locked → `invert` **always** throws `MASK_REGION_LOCKED:<regionId>`; all others except `restore` throw unless `opts.overrideLocked === true`.
- **Protection clip** (:428-432): protect document subtracted from result of every op except restore, BEFORE persist.
- **Restore = byte-fork** (:410-424): old version's PNG bytes copied verbatim (no decode/re-encode, no protection clip), `painted_px` carried over; `MASK_RESTORE_NOOP` on k=current.
- **Feather α-ramp** (:247-283): E/D morphological chains; signed depth s(p); `α(p)=25+round(205·(s+r)/(2r))` — grayscale 0..255 (NOT binary).
- **Protect-doc edits** require non-empty `rationale` (`MASK_PROTECT_RATIONALE_REQUIRED` :443-454). Wand uses anchored original **read-only** (`loadWandImage` :195-211 — original_path may be ABSOLUTE, isAbsolute resolution, adjudication 07-8).
- **What an engine receives**: PNG bytes (via `getMaskPreview` — raw, no threshold, feather ramps pass through) + dims from asset columns; or `maskFromPng` for binary-safe decode. The version chain + `MaskDocumentState { document, activeVersionId, regionLocked, versionCount }` (:73-78) is the authoritative state.

### A9. `src/shared/cleaning/geometry.ts` (518 L) — pure 7-space algebra

```ts
export function clipBoxToSource(b: BBox, w: number, h: number): BBox | null          // :350  clip first, translate later
export function clipPolygonToBBox(poly: number[][], box: BBox): number[][]          // :311  Sutherland–Hodgman, may return []
export function snapPixel(v: number): number   // Math.floor(v + 0.5)                // :193
export function snapBox(b: BBox): BBox                                               // :203
export function bboxFromPolygon(poly): BBox                                          // :210
export function polygonFromBBox(b): number[][]  // CCW                               // :226
export function polygonArea(poly): number  // signed shoelace                        // :237
export function polygonCentroid(poly): Pt                                            // :250
export function translatePolygon / scalePolygon                                      // :276 / :281
export function pointInPolygon(pt: Pt, poly): boolean  // even-odd, maskOps-consistent // :321
export function imageBoxToCropBox(b, crop: BBox): BBox  // pure offset               // :163
export function cropBoxToImageBox(b, crop: BBox): BBox                               // :168
export function pageToImage(p, anchor, tf?) / imageToPage(...)  // identity|resize|crop; derived anchor w/o tf THROWS :121 // :125/:138
export function reAnchorOnResize(geo, next, fx, fy): MaskGeometry                    // :442
export function reAnchorOnCrop(geo, next, crop): MaskGeometry | null                 // :457
export function planTileGeometry(box, segment, overlap, maxSide): BBox[]             // :505  (KŌMA arbiter — no narrower tail)
export function assertValidViewport(vp: ViewportState): void                         // :359
export function assertDisplayImageConsistency(rect, vp, imageDims): { ok; driftPx }  // :417
export function isZoomInvariant(geo, vpA, vpB): boolean                              // :399
```
Constants: `MAX_IMAGE_SIDE_PX=12000` (:43), `ZOOM_MIN=0.08/ZOOM_MAX=4/ZOOM_DEFAULT=0.6` (:31-35), `SNAP_EPS_PX=0.5` (:37), `GEOMETRY_BOUNDS_EPS_PX=1` (:41). **For bbox→mask crop math the engine needs:** `clipBoxToSource` + `snapBox` (rasterization edges), `polygonFromBBox`/`bboxFromPolygon` + `clipPolygonToBBox` + `pointInPolygon` (polygon regions), `imageBoxToCropBox`/`cropBoxToImageBox` (crop windows), `pageToImage` if ever consuming derived lineages (identity for original v0 — regions today are stored in page pixels = original pixels). Re-anchor rules: `reAnchorOnResize` scales bbox+polygon, takes dims from `next`; `reAnchorOnCrop` clips to crop∩source first then offsets, null if fully outside.

### A10. `src/shared/cleaning/providerSpace.ts` (516 L) — provider dims discipline (CLOUD PATH ONLY)

```ts
export function deriveProviderDimsPlan(input: { sourceWidth; sourceHeight;
  maskPngBytes: number | null; policy: ProviderDimsPolicy }): ProviderDimsPlan       // :390
export function validateProviderResultDims(resultDims, plan, policy): { ok; dimsMatch; reason } // :424
export function validateResizedBackDims(resized, plan): { ok; dimsMatch; reason }    // :453
export function assertImageSpace(spec: MaskSpec, anchor: ImageVersionRef): CleanupValidationIssue[] // :473
export function assertExportBaseDims(spec): { ok; base; reason }                     // :504
export const PROVIDER_DIMS_POLICIES: Readonly<Record<ProviderFamily, ProviderDimsPolicy>> // :84-159
```
Families (6): `openai-images, stability-edit, replicate-flux-fill, replicate-lama, fal-mask, clipdrop-clean` (:58-60). KŌMA constants (:22-30): `KOMA_MAX_TILE_DIM=1800, KOMA_SEGMENT=1400, KOMA_OVERLAP_PX=160, KOMA_MAX_CONCURRENT=2, KOMA_MAX_PAYLOAD_BYTES=32MiB`; OpenAI (:34-40): `SIZE_MULTIPLE=16, MAX 3840×2160, aspect [1/3,3], MASK_MAX_BYTES=4MiB`; `FLUX_FILL_MAX_SIDE=1440` (:44); Stability `FIXED_MP=4, ±0.5MP, aspect ±1%` (:46-50); `CLIPDROP_MAX_MP=16` (:52, hard reject inside derive :401-405). Tiling trigger: max side > 1800 OR mask bytes > family cap (:406-407); effective tileCap = min(1800, maxInputSide) (adjudication 06-2 :249). **When needed:** only `method='cloud-inpainting'` — the adapter calls all four (inpaintingAdapters.ts:552-557, :424-464). **The traditional path NEVER touches this module** (traditionalEngine imports only `shared/cleaning/traditional` + `editor/maskOps` — verified :19-33). `assertImageSpace` = adapter entry door: reuses `validateMaskGeometry` with `space:'page'` forced + hash/dims anchor equality checks (:473-494) — returns issues, does not throw.

### A11. `src/main/services/ai/cleaningInpaint.ts` (407 L) — single-egress cloud orchestrator

```ts
export const CLEANING_INPAINT_VERSION = 'cleaning-inpaint:v1';                       // :35
export interface CleaningCallLedgerRow { ledgerId; singleFlightKey; imageHash; providerId; model;
  estimatedCostUsd; status: 'pending'|'settled-ok'|'settled-error'|'settled-timeout-unsettled';
  settledCostUsd; usage; errorCode; createdAt; settledAt; }                           // :39-52
export interface CleaningCallLedger { append(row: CleaningCallLedgerRow): void; }    // :54
export class InMemoryCleaningCallLedger implements CleaningCallLedger                // :59
export interface CleaningInpaintOptions { runId: string; projectRoot: string; signal?: AbortSignal; } // :66
export interface CleaningInpaintDeps { registry: ProviderRegistry; usage: UsageStore; ledger?;
  cloudInpaintAllowed?: () => boolean /* DEFAULT () => false — FR-T5-016 */;
  timeoutMs?: number /* DEFAULT 180000 */; log?: (msg, data?) => void; }             // :72-83
export function ensureInpaintKindsRegistered(registry: ProviderRegistry): void       // :156
export async function runCleaningInpaint(req: CleaningInpaintRequest, opts: CleaningInpaintOptions,
  deps: CleaningInpaintDeps): Promise<CleaningInpaintResult>                          // :167-171
```
Behavior (7 frozen laws, header :1-17): single-flight key = `req.budget.singleFlightKey`, in-flight map entry created **synchronously before any await** (:172-184); execution order (أ…م, :189-407): budget value validation (`AI_BUDGET_EXCEEDED` on non-finite/negative :200-205) → defensive `ensureInpaintKindsRegistered` (:209) → `registry.resolveForCapability('inpainting')` (no provider ⇒ `AI_CAPABILITY_MISSING` :213-216) → mock exempt / real adapter from the 5-kind factory (:223-235) → **consent gate default-closed** for non-mock (`AI_CAPABILITY_MISSING` + blocked usage row :259-262) → **fail-closed budget** (null perPageUsd for real provider ⇒ reject; spent+estimate > cap ⇒ reject :266-280) → egress containment `readContained` via `isPathInside` (`AI_PROVIDER_ERROR:EGRESS_CONTAINMENT` :134-146) → ledger pending row BEFORE the call (:296-309) → single timeout/abort controller, default 180s (:313-321) → **ONE attempt ever** (no auto-retry on billable timeout :323-342) → ledger settled (`settled-timeout-unsettled` for timeouts :338) → usage row (server cost wins, else local pricing on success only :362-385) → failure thrown after settlement (:389-392). `ensureInpaintKindsRegistered` (:156-163) registers the 5 factories via `registry.registerKind` + mutates `KIND_LABELS` **at runtime only** (no file edits). **Returns** `CleaningInpaintResult`: full image bytes + mimeType + decoded width/height + providerId/model/modelVersion + `semanticsApplied` + usage + warnings; **caller must match width/height against targetWidth/Height** (:398-400). Error taxonomy thrown: AiError codes only — `AI_BUDGET_EXCEEDED, AI_CAPABILITY_MISSING, AI_AUTH, AI_TIMEOUT, AI_CANCELLED, AI_NETWORK, AI_PROVIDER_ERROR` (12-code union at ai.ts:197-209; classifier :120-128). Mock shim behavior: `createMockCleaningAdapter` (inpaintingAdapters.ts:770) — no network/key/budget; decodes dims, returns input bytes verbatim with **mandatory warning** `'نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)'` (:831); mock is exempt from consent+budget gates (isMock checks :223, :259, :266).

### A12. Provider modules — ONLY the entry points the orchestrator consumes

- **providerCapabilities.ts**: `INPAINT_CAPABILITY_VERSION='inpaint-cap:v1'` :31; `INPAINT_PROVIDER_METADATA` :626 (7 records: openai-images-edits, stability-edit-inpaint, replicate-allenhooo-lama, replicate-flux-fill-dev, clipdrop-cleanup, replicate-lucataco-sdxl, fal-ai-mask); `INPAINT_METADATA_PROVIDER_IDS` :637; `INPAINT_MASK_SPECS` :642 (5 specs — sdxl/fal excluded: target semantics 'undocumented'); `INPAINT_VALIDATION_VERDICTS` :715 (**all 7 verdicts `'not-available'`** — V1–V7 live probes not executed); `INPAINT_KIND_FAMILIES` :736 (kind→{providerId, family, endpointUrl, transport}); `INPAINT_ADAPTER_KINDS` :770 (5 kinds); `classifyInpaintHttpError` :775; `classifyReplicateErrorBody` :812; `parseInpaintRetryAfterMs` :820; `REPLICATE_DOWNLOAD_ALLOWLIST` :845.
- **inpaintMaskConverter.ts**: `MASK_CONVERTER_VERSION='mask-conv:v1'` :37; `convertMaskToProvider(zenithMaskPng, spec, imageDims): Promise<Uint8Array>` :58 (alpha-channel-only decode; dims law vs post-plan imageDims; `threshold-resmooth` := **binary ≥128 threshold, NO morphology** — adjudication 09-4 :104-111; `passthrough` := literal bytes :113; 4 conversions: invert-alpha / alpha-to-luminance / invert-luminance / identity :115-154; classified throw prefixes MASK_*); `zenithMaskConverter` :176.
- **inpaintingAdapters.ts**: `createInpaintingAdapterForKind(kind, cfg: InpaintAdapterRuntimeCfg, opts?: InpaintAdapterOptions): InpaintingAdapter` :475 (unknown kind ⇒ `AI_CAPABILITY_MISSING` :482-484; inside `inpaint`: key gate, sharp metadata, image-mask dims law, `deriveProviderDimsPlan`, **tiled plans REJECTED this phase** — KŌMA batching lands with FR-T5-012 :563-571, plan resize image+mask same call, convert via converter, transport, response dims validated then resized back); `createMockCleaningAdapter(cfg: { id: string })` :770.
- **Direct callability**: technically exportable, but **the engine must go through `runCleaningInpaint` only** — it is "المسار الوحيد لأي نداء ترميم سحابي" (the only path for any cloud inpainting call, cleaningInpaint.ts:1). The adapter already performs mask conversion internally (:583-586); the engine should hand a **Zenith-semantics (alpha255-repaint) PNG** in `MaskSpec.rasterPng` and let the orchestrator/adapter convert.

### A13. Pinned-adjacent files (what they do TODAY relevant to cleaning)

- **gateway.ts** (247 L): `UsageStore` :11-14, `AiGateway.call(capability, request, opts)` :84 — the OLD egress used by the legacy pipeline cleanup step (capabilityMethod `inpainting→inpaint` :74); budget/timeout/retry(3)/usage. `InMemoryUsageStore` :233. P09 discipline: byte-identical, untouched.
- **providerRegistry.ts** (247 L): `KIND_FACTORIES` :29-34 (mock/openai-compat/openrouter + runtime-registered inpaint kinds), `KIND_LABELS` :36-41 (runtime-mutable — sanctioned pattern), `ProviderRegistry.registerKind(kind, factory)` :148, `resolveForCapability` :200 (first enabled w/ capability, production-first), `ensureMock` :52 (mock always exists, `production=false`). P09: byte-identical.
- **errors.ts** (70 L): `AiError{code,message,retryable,providerId,httpStatus,retryAfterMs}` :19-44; `classifyHttpStatus` :47; `redact` :63. P09: byte-identical.
- **contracts/ai.ts** (225 L): the 12 `AiErrorCode` :197-209; `ImageRef{path?,data?,mimeType?}` :33-37; **legacy** `InpaintRequest{image, maskPolygon, crop?}` :103-107 / `InpaintResponse` :109-115 (what mock.ts implements — polygon-only mask, no raster/dims/budget — the deficiency CleaningInpaintRequest replaces); `ProviderCallContext{signal,log}` :190-193; `UsageRecord` :211-224. P09: byte-identical ("ai.ts مجمّد هذا الطور" contracts/cleaning.ts:198).
- **ipc.ts** (703 L): cleaning-relevant handlers: `IPC.maskApplyStrokes` :367-375 (firewall `validateMaskStrokesRequest` → `INVALID_INPUT:<code>@<field>` → legacy `engines.applyMaskStrokes`), `IPC.regionEdit` :376-378, export clean-layer read :573-578 (`work/clean/<pageId>.png`). **No cleanup-job/mask-document IPC channels exist.** P09: byte-identical.
- **providers/mock.ts** (77 L): `createMockProvider` :19; `inpaint` = identity passthrough returning input bytes + warning `'نتيجة وهمية — لم يتم تنظيف فعلي'` :59-63 (the "P05-A04 mock identity passthrough"). **providers/openaiCompat.ts**: text-capability compat provider (no inpaint). Both P09: byte-identical.
- **editor/engineDispatch.ts** (430 L): `applyRegionEdit` :147-195 (move/resize/associate with history + inverse); `applyMaskStrokes` :213-257 (legacy flat `masks` table writer, source `'ai'|'manual'` :238). AGENT-pinned (below).

### A14. Where regions come from — schema reality

Path discrepancy: schema lives at **`src/main/db/schema.sql`** + mirror `src/main/db/schema.ts` (NOT `services/database/`); mirror pinned by `tests/unit/schema-mirror.test.ts`.

```sql
CREATE TABLE IF NOT EXISTS regions (          -- schema.sql:34-49
  id TEXT PRIMARY KEY,                        -- detection writes `${pageId}:${r.id}` (runtime.ts:260)
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  type TEXT NOT NULL,                         -- RegionType (8 values, domain/types.ts:8-16)
  bbox TEXT NOT NULL,                         -- JSON BBox in PAGE/PIXEL coords (runtime converts % → px :253-258)
  polygon TEXT,                               -- NULLABLE JSON number[][] — POLYGONS DO EXIST (since Phase 13)
  direction TEXT NOT NULL, script TEXT NOT NULL, orientation TEXT NOT NULL, language TEXT NOT NULL,
  bubble_id TEXT, confidence REAL,
  locked INTEGER NOT NULL DEFAULT 0,          -- 0/1
  edit_status TEXT NOT NULL DEFAULT 'new', proc_status TEXT NOT NULL DEFAULT 'pending'
);
CREATE TABLE IF NOT EXISTS bubbles (id, page_id, kind, polygon TEXT NOT NULL);   -- :27-32 — WRITE-DEAD (0 INSERTs; verified grep + P05 reports)
CREATE TABLE IF NOT EXISTS ocr_results (id, region_id REFERENCES regions, source_text TEXT, language,
  confidence REAL, provider_id, created_at);  -- :72-80 — OCR TEXT EXISTS, per-region
CREATE TABLE IF NOT EXISTS pages (… original_path, width, height, hash …);       -- :13-24 — hash = the anchor
```
Writers: **detection** → `projectService.upsertRegion` from pipeline (runtime.ts:241-287): percent→pixel conversion once (:250-258), `polygon: deriveDetectionPolygon(bbox)` — synthetic 24-vertex ellipse ×0.98 (maskOps.ts:565-582), `locked:false`, `editStatus:'new'`, `procStatus:'pending'`. **OCR** → `INSERT INTO ocr_results` (runtime.ts:305-317) + `proc_status='ocr'`. **Editor** → `applyRegionEdit` (move/resize/associate). `upsertRegion` (projectService.ts:444-473) has the frozen 4-branch polygon CASE: locked keeps old polygon; new polygon wins unless identical; bbox-change without new polygon ⇒ polygon NULLed (geometric staleness); else keep. Readers: `getRegions(db, pageId)` projectService.ts:423-442 (ORDER BY rowid, bbox/polygon JSON-parsed, `locked: !!r.locked`).

### A15. The legacy cleaning path (what runs TODAY)

- **Pipeline step 'cleanup'** (runtime.ts:401-483; the brief's "~420–490" maps here): mode guards (:405-407); `getRegions().filter(r => !r.locked)` (:408); **hard gate** — every region `procStatus==='translated'` or warn-event `cleanup-skipped-incomplete` + skip (:411-424); per region `decideInpaint([{box, maskPixels}], spentUsd, DEFAULT_INPAINT_BUDGET)` (inpaintPolicy.ts:19-25: perPageUsd 0.5, perTileUsd 0.04, maxTileSide 1800, overlap 160, minMaskPixels 64) with partial freeze on cap (:433-453); `gateway.call('inpainting', { image: {data}, maskPolygon: r.polygon ?? bboxToPolygon(r.bbox) })` (:456-465) — **polygon only, never rasterized, never persisted** (P05 report :368); results chained per region into cleanBuffer; written to `work/clean/<pageId>.png` + layers row `${pageId}:clean` (:469-480). With only mock enabled, `mock.inpaint` = identity passthrough (mock.ts:59-63). Known legacy defects (P05 report :368): uncontained egress read, no dims check.
- **The AGENT-pin**: there is **NO literal "AGENT" marker inside engineDispatch.ts** (grep `AGENT` in src/ = 0 matches — discrepancy vs brief). The pin is **`AGENT_PIN_PATHS` in `scripts/p16-gates/gate-lib.ts:97-100`**: `['src/main/services/agent/', 'src/main/services/editor/engineDispatch.ts']`. Backed by: phase-05-reports.md:511/536 ("AGENT: pins `src/main/services/agent/` + `editor/engineDispatch.ts`"), phase-07-reports.md:306 ("AGENT (gate-lib.ts:97-100): P1-P5 BLIND — agent/ + engineDispatch.ts untouched"), and mask-editing.md:77 ("`engines.applyMaskStrokes` (engineDispatch.ts, AGENT-pinned) still writes the flat legacy `masks` table… the versioned engine is the forward path"). Also `CHANNEL_PIN_FILES` gate-lib.ts:91-94 pins **runtime.ts + exportService.ts**.

### A16. Test substrate

- **Helpers**: `tests/helpers/context.ts` — `makeContext(): TestContext` **:20-25** (tmpdir + `openAppDb` + `new ProjectService`), `makeProjectWithPages(ctx, {count, mode, names, seeds})` **:27-49** (real project + `generateSamplePage(600,900,seed)` + `ImportService.importFolder`) — **this is the exact project-DB+import helper**; `createImporterFor` :51. `tests/helpers/geometryProbes.ts` — pure display↔image↔provider probe verdicts (414 L). `MemoryVault` at src/main/services/ai/secureStore.ts:17.
- **Fetch stubbing (P09 pattern)**: `tests/integration/cleaning-inpaint-store-path.test.ts:74-76` — `vi.stubGlobal('fetch', () => { throw new Error('ZERO-NETWORK: store-path test never hits real network'); })` armed in `beforeAll` + `vi.unstubAllGlobals()` in afterAll; final test asserts the strangler still armed (:255-259). P08 used the same strangled-fetch discipline (800-run fuzz, 0 calls). Adapters also accept injected `fetchImpl` (InpaintAdapterOptions :69-71).
- **Store-path integration recipe** (the file:line the implementers should copy): `cleaning-inpaint-store-path.test.ts:72-132` (`beforeAll`: stub fetch → makeContext → makeProjectWithPages → openProject → enable mock provider via `registry.upsert({...mock, enabled:true})` :86-88 → `insertCleanupJob` :91-99 → capture original sha256); then PENDING stamp (:139), frozen machine (`ILLEGAL_TRANSITION:PENDING>RUNNING` :148), READY→RUNNING (:152-153), orchestrator (:163-167), `storeCleanupArtifact` (:186-197), CANDIDATE + readback (:223-233), NFR-T5-001 sha256 (:235-239), collision (:241-253). Same shape for traditional: `cleaning-traditional-engine.test.ts:629-668`. Full lifecycle incl. review/supersede/reopen: `cleanup-persistence-roundtrip.test.ts:71-234`.
- **Vitest config** (vitest.config.ts:14-23): include `tests/**/*.test.{ts,tsx}`; environment node; **testTimeout 30000 / hookTimeout 90000**; pool 'threads'; **fileParallelism false**; aliases `@shared/@main/@renderer`.

## B. INTEGRATION DIAGRAM (text) — CleanupJob flow + call sites TODAY

```
PRODUCTION TODAY (the only cleaning that runs):
  Renderer → IPC.maskApplyStrokes (ipc.ts:367, validateMaskStrokesRequest firewall)
      → engines.applyMaskStrokes (engineDispatch.ts:213) → legacy flat `masks` table   [AGENT-pinned]
  Pipeline 'cleanup' step (runtime.ts:401)  [CHANNEL-pinned]
      → getRegions().filter(!locked) → all-translated gate → decideInpaint (inpaintPolicy.ts:35)
      → AiGateway.call('inpainting', {image, maskPolygon}) (gateway.ts:84)
      → registry.resolveForCapability('inpainting') → mock only ⇒ identity passthrough (mock.ts:59-63)
      → work/clean/<pageId>.png + layers row `${pageId}:clean` (runtime.ts:469-480)
      → export reads it back (ipc.ts:573-578)
  ⚠️ cleanup_jobs / cleanup_artifacts / cleanup_reviews / mask_documents: ZERO production writers.
     insertCleanupJob/setCleanupJobStatus/storeCleanupArtifact/recordCleanupReview are called
     ONLY from tests (grep-verified; sole production store consumers are maskEditor.ts:293,302,459).

THE PROVEN STORE PATH (what Phase 10's engine implements — proven by 3 test files):
  insertCleanupJob(PENDING, imageHash=page.hash, real page dims anchor)
    → setCleanupJobStatus('READY') → ('RUNNING', stamps started_at)
    → ENGINE WORK:  method='traditional' ⇒ runTraditionalOp (bytes→bytes, zero network)
                    method='cloud-inpainting' ⇒ runCleaningInpaint (single egress; mock=echo+labeled warning;
                      real providers all NOT AVAILABLE + consent gate default-closed)
    → storeCleanupArtifact(role ∈ clean/repair/mask/diff, png bytes, inputHash, maskVersionId?,
      providerId?, costUsd?) ⇒ CANDIDATE row + write-once file, sha256 recorded
    → setCleanupJobStatus('CANDIDATE')
    → [review] recordCleanupReview(ACCEPTED) ⇒ supersede old live-accepted + byte-copy to accepted/
      + artifact ACCEPTED + job REVIEW_REQUIRED→ACCEPTED (the review fn itself pushes the job —
      NOTE: caller must first drive job CANDIDATE→REVIEW_REQUIRED)
    → terminal statuses stamp ended_at; FAILED reachable from READY/RUNNING/CANDIDATE; CANCELLED anywhere non-terminal.
```

## C. THE PINNED LIST — Phase 10 must not edit (with backing quotes)

1. **`src/main/services/pipeline/runtime.ts`** + **`src/main/services/export/exportService.ts`** — `CHANNEL_PIN_FILES` gate-lib.ts:91-94. Session-9 ledger: "Zero src/ regressions: DEPS/CHANNELS/AGENT/v8 pinned files untouched".
2. **`src/main/services/agent/`** + **`src/main/services/editor/engineDispatch.ts`** — `AGENT_PIN_PATHS` gate-lib.ts:97-100; phase-07-reports.md:299: "move/refactor `engines.applyMaskStrokes` out of engineDispatch.ts ⇒ AGENT-FAIL (gate-lib.ts:99) + breaks tests/unit/p23-wiring-regressions.test.ts:85 — keep engineDispatch.ts byte-identical."
3. **`src/main/services/ai/gateway.ts`, `providerRegistry.ts`, `errors.ts`, `src/shared/contracts/ai.ts`, `src/main/ipc.ts`, `providers/mock.ts`, `providers/openaiCompat.ts`** — NOT in gate-lib lists, but frozen by P09 discipline. **Session-9 ledger (STAGE_05_PROGRESS.md:45), verbatim**: "Zero src/ regressions: DEPS/CHANNELS/AGENT/v8 pinned files untouched (gateway/providerRegistry/errors/ai.ts-contracts/ipc/mock/openaiCompat/engineDispatch all byte-identical — the wiring used registerKind + KIND_LABELS runtime mutation, zero file edits); zero new dependencies." Reinforced by phase-09-reports.md:107: "Zero edits to gateway.ts, providerRegistry.ts, errors.ts, ai.ts, ipc.ts (treat as pinned; UV-1) — all Phase-09 code lives in the new files only" and :34: "no `PINNED|FROZEN|DO NOT TOUCH` annotations exist in any authorized file… Design as if gateway.ts/providerRegistry.ts/errors.ts/ai.ts are frozen (additive-only); `registerKind` exists precisely so kinds can be added without editing the registry."
4. **`src/shared/domain/{types,digits,unicode,validation}.ts` + `src/shared/editor/ballon.ts`** — `DEPS_PIN_FILES` gate-lib.ts:82-88. `src/main/services/typesetting/` + `src/shared/typesetting/` — `FROZEN_PATHS` :37-40 (with documented windows). V8 behavior pin + corpus file :31-34, :103.
5. **Implicitly frozen by discipline** (substrate, additive-only posture): everything landed in P05–P09 (`cleanupStore.ts`, `model.ts`, `validation.ts`, `geometry.ts`, `providerSpace.ts`, `traditional.ts`, `traditionalEngine.ts`, `maskEditor.ts`, `maskStrokes.ts`, `contracts/cleaning.ts`, `cleaningInpaint.ts`, provider trio) — phase precedent: new phases ADD files, never rewrite substrates (P07 report :298-299, P08/P09 ledgers).

## D. EXTENSION POINTS — where new code MAY attach

- **New files in `src/main/services/cleaning/`** (e.g., `textRemoval.ts`) — no pin covers the dir; precedents maskEditor.ts (P07), traditionalEngine.ts (P08). Free functions, db-first, Node-testable.
- **New files in `src/shared/cleaning/`** — precedents traditional.ts/maskStrokes.ts (pure, dual-tsconfig).
- **Store**: all cleanupStore exports are callable (insert/read/status/artifact/review); read-only surfaces (`readCleanupState`, `listCleanupArtifacts`, `listMaskVersions`, `getMaskDocumentState`, `getMaskPreview`) are safe to consume freely.
- **Engines**: `runTraditionalOp`, `fillFlatIfFlat`, `decideFlatFill`, `decodeImagePng`, `encodeImagePng` — **first production caller welcome**; mask raster plumbing via `maskFromPng`/`maskToPng`/`stampRect`/`stampPolygon`/`morphBox`; geometry via `clipBoxToSource`/`snapBox`/`clipPolygonToBBox`.
- **Cloud**: ONLY through `runCleaningInpaint` + `ensureInpaintKindsRegistered`; `registerKind` + runtime `KIND_LABELS` mutation is the sanctioned wiring pattern (cleaningInpaint.ts:156-163) — zero registry file edits.
- **Regions**: `projectService.getRegions` (read) — do NOT add a writer; `upsertRegion` exists if ever needed.
- **IPC**: "no new channels is the only clean posture" (phase-07-reports.md:299-§ii); Phase 10 should be engine-substrate + tests (UI is Phase 16 per S5-006 routing). If a channel ever becomes necessary: register all 3 bridge files + run `--channels`.
- **Evidence doc**: acceptance-matrix row 10 requires `docs/stage-05/cleaning/text-removal.md` + visual evidence + golden corpus categories 6–9, 18–19 (acceptance-matrix.md:19).
- **DB**: no new tables needed (cleanup suite complete); if ever, schema.sql + schema.ts mirror must move together (schema-mirror test) via the migration runner (database.ts user_version mechanism :120).

## E. REGION/DETECTION REALITY — what "consuming existing Detection/OCR data" means TODAY

- `regions.bbox` = **JSON BBox in page pixels** (detection converts provider % → px once, runtime.ts:250-258); `regions.polygon` = **nullable JSON `number[][]`** — polygons DO exist for every detection-created region since Phase 13 (`deriveDetectionPolygon`: 24-vertex ellipse, 0.98 shrink, maskOps.ts:571-582); re-detection overrides via CASE-2, user lock wins via CASE-1, bbox-move nulls stale polygon via CASE-3 (projectService.ts:452-465). Editor move/resize can null the polygon ⇒ **engine must fall back to bbox rect** (`polygon: null ⇒ bbox rect`, model.ts:61).
- `RegionType` = the exact 8-value union (domain/types.ts:8-16) stored as TEXT; `locked` INTEGER 0/1; region id format `${pageId}:${providerId}` matches `RegionRef.regionId` contract (model.ts:70).
- **bubbles is write-dead** (schema.sql:27-32; zero INSERTs repo-wide) — "per-bubble" processing can only use region polygons/bboxes today, not bubble entities.
- **OCR text EXISTS**: `ocr_results.source_text` per region (runtime.ts:305-317), latest by `created_at` (translation reads it that way, runtime.ts:347-349). Useful for tier heuristics (text density/length) if desired.
- Consuming masks: legacy `masks` table (flat, polygon-only, maskOps-written via engineDispatch) is the legacy path — the **versioned** source is `mask_documents`/`mask_versions`/`mask_assets` via maskEditor.

## F. UV FLAGS (unverified / discrepancies vs the brief)

1. **UV — brief's path for maskOps wrong**: `src/main/services/cleaning/../../image/maskOps.ts` → actual `src/main/services/editor/maskOps.ts`.
2. **UV — brief's schema path wrong**: `src/main/services/database/schema.sql` → actual `src/main/db/schema.sql` + `src/main/db/schema.ts`.
3. **UV — `compositeRgba` is NOT in maskOps**; it is traditionalEngine.ts:393 (Porter-Duff-over, 08-11).
4. **UV — "AGENT pin, grep AGENT in engineDispatch"**: no uppercase `AGENT` string exists in engineDispatch.ts (or anywhere in src/); the pin is `AGENT_PIN_PATHS` at scripts/p16-gates/gate-lib.ts:97-100.
5. **UV — planInpaintTiles line drift**: brief cited maskOps.ts:390; actual function at :433-460 (comment block :427-431). Exists and is exported.
6. **UV — runtime.ts "~420–490 mock identity passthrough"**: the cleanup step spans :401-483; the identity passthrough itself is mock.ts:59-63 reached via gateway (P05-reports.md:257,:368 describe it). runtime.ts has no "P05-A04" label in-code.
7. **UV — Phase-10 session brief**: no phase-10 planning doc exists in docs/ yet (only acceptance-matrix row 10 "NOT STARTED"); the pinned list in §C is reconstructed from gate-lib + session-9 ledger + phase-09 reports. If the coordinator issued a Phase-10-specific pin list, it is outside this repo — not verifiable here.
8. **UV — CleanupIntentEntity persistence**: brief calls it "the per-job intent record"; in code it is validation-only, never stored (no table). The `cleanup_jobs` row carries `intent`+`method` columns only (cleanupStore.ts:326-328). `tier`/`protectedAspects` have **no durable home** — Phase 10 must decide where they live (e.g., `cleanup_jobs.request` JSON, which is a free-form Record written today as `{}`).
9. **UV — `getCleanupJob/listCleanupJobs` projectId parameter** is injected verbatim (no per-project scoping in SQL — per-project DB pattern); engine must pass the correct projectId.

## G. LOAD-BEARING CLAIMS — coordinator must re-verify personally

1. **STATUS_TRANSITIONS frozen map** — model.ts:19-26 (PENDING cannot jump to RUNNING; CANDIDATE→REVIEW_REQUIRED before ACCEPTED/REJECTED; retry = new job).
2. **insertCleanupJob anchors imageHash against real page dims and throws PAGE_NOT_FOUND before any write** — cleanupStore.ts:307-316; status forced 'PENDING' (:286,:328); regionIds NOT existence-checked (:279-283).
3. **setCleanupJobStatus is pure transition enforcement (ILLEGAL_TRANSITION throw, started_at/ended_at stamping, no idempotency)** — cleanupStore.ts:353-367.
4. **storeCleanupArtifact write-once per (jobId,pageId)** — path scheme :138-140, `CANDIDATE_EXISTS` pre-disk :498-501, sha256 :484; **supersede+accepted-copy+job-push inside one review transaction** — cleanupStore.ts:562-591 + partial unique index schema.sql:298-299.
5. **maskFromPng decodes ONLY the alpha channel (rgba[i*4+3])** — maskOps.ts:323-328; polarity 255=repaint shared by traditionalEngine header law #2 (traditionalEngine.ts:6-7) — any engine-side mask decode MUST go through this or replicate it.
6. **runTraditionalOp gate order + TRADITIONAL_DIMS_MISMATCH + copy-on-write + concurrency(1)/cache(false)** — traditionalEngine.ts:637-646, :57-77, :79-82, :41-47.
7. **runCleaningInpaint single-egress with consent gate default-closed, fail-closed budget, synchronous single-flight, one attempt** — cleaningInpaint.ts:1-17, :167-185, :259-280; all 7 Tier-2 provider verdicts `not-available` — providerCapabilities.ts:715-724.
8. **Regions carry polygons today** (detection-written, `deriveDetectionPolygon`, 4-branch upsert CASE) — runtime.ts:259-280, projectService.ts:444-473, maskOps.ts:571-582; **bubbles write-dead**; **zero production callers of the cleanup job/artifact store** (only maskEditor.ts:293/:302/:459 for masks) — the Phase-10 engine is the FIRST production consumer of `insertCleanupJob`/`setCleanupJobStatus`/`storeCleanupArtifact`.

*(Read-only discipline held: zero file modifications, zero installs, zero git mutations.)*

---
# I03 — CORPUS & GOLDEN FORENSIC REPORT (Stage 5 / Phase 10, FR-T5-001, acceptance row 10)

Repo verified: `/home/z/my-project/fresh-clone-s5p10` @ `f67703b7720520417fb2ae1e45400e5b5622ebda`, branch `stage-5/ai-cleaning-redrawing` (verified via `git rev-parse HEAD` / `git branch --show-current` — matches the brief). Read-only throughout; no generators run; all hashes computed by pure `node -e` reads.

## A. Corpus infrastructure map

### A.1 `scripts/gen-corpus.mjs` (124 lines) — primitive inventory

| Primitive | Lines | What it does | Reusable for row 10? |
|---|---|---|---|
| `textLines(x, y, w, count, lineH)` | `gen-corpus.mjs:11-20` | Fake text = dark `#111` rect bars; widths alternate `w·0.82 / w·0.60`; bar height `max(4, lineH·0.42)`; positions `(x+(w−lw)/2, y+i·lineH)` | ✅ core ink primitive for all horizontal categories; small-text feasible by passing small `lineH` (bar floor 4px, `:16`) — **but every wrapper hardcodes `lineH`** (`bubble` uses 28 at `:25`; narration uses 32 at `:59`) |
| `bubble(cx, cy, rx, ry, lines)` | `gen-corpus.mjs:22-27` | White `#ffffff` ellipse, stroke `#222` width 3, `textLines(cx−rx·0.7, cy−n·14, rx·1.4, n, 28)` | ✅ dialogue (cat 6) as-is |
| `pageSvg(w, h, background, bodies)` | `gen-corpus.mjs:29-39` | SVG wrapper; `<defs><linearGradient id="g">` stops `#8fa5c0→#f0d8a8` diagonal (`:32-34`); background accepts flat hex or `url(#g)` | ✅ flat + gradient; ❌ **no `<pattern>` background** (pattern axis missing) |
| `render(name, svg)` | `gen-corpus.mjs:41-45` | `sharp(Buffer.from(svg)).png().toBuffer()` → writes `tests/fixtures/corpus/<name>.png`, returns byteLength | ✅ exact SVG→sharp pipeline; implicit density 72 (same grid as `rasterizeEffects`, `src/main/services/typesetting/effects.ts:250` — `sharp(buf, { density: 72 })`, cross-cited at `gen-visual-golden.mjs:19-20`) |
| Narration box (inline, not a named fn) | `gen-corpus.mjs:58-59` | `<rect x=70 y=1500 w=360 h=170 fill=#ffffff stroke=#111 width=4>` + `textLines(95,1525,310,4,32)` | ✅ cat 7; ❌ no caption variant (cat 8 needs smaller/tinted/panel-anchored box) |
| SFX jagged path (inline) | `gen-corpus.mjs:50-51` | One hardcoded polygon `fill=#ffe14d stroke=#a33 w=4` + 2 text bars | ✅ cat 9 seed shape; ❌ single instance, no variants, no golden geometry |
| Webtoon page | `gen-corpus.mjs:72-79` | 800×2400, 3 bubbles; tiling *metadata* only in golden (`maxSide 1800 / overlap 160 / expectMinTiles 2`, `:118`) | ✅ tall-page precedent |

**Determinism approach:** NO RNG, NO seed — fully hardcoded SVG coordinates; the only "randomness" is the deterministic width alternation `i % 2` (`:14`). Single-pass, **no two-pass self-check, no refuse-on-drift, no sharp/vips version stamp** — the only generator in the family without them (contrast §C). **Output layout:** `tests/fixtures/corpus/{manga-flat,complex-bg,webtoon-tall}.png` + `golden.json` (`:81-123`). **Manifest = `golden.json`**: `{version:1, owned:true, pages:{<name>:{size, bytes, backgroundFlat, bubbles:[{seed, expectPolygon, flatFill}], narrationBox:{seed,flatFill}, sfx:{at}, wandOnBackground:{seed,tolerance}, tiling?}}}` — **the index IS the golden; no separate index; no seeds field; no version stamps; per-page byte-length pins only** (`gen-corpus.mjs:87-124`).

### A.2 Existing fixture inventory (byte-exact, `ls -la` + sha256 computed)

`tests/fixtures/corpus/` — **3 pages + 1 manifest, nothing else**:
- `manga-flat.png` 72,521 B — sha256 `6e01066438a087291cb460d3155d7780c16a884601b1e76a9eab40ad17a2060c` (1200×1800, flat `#c8c8c8`, 2 bubbles + narration + SFX)
- `complex-bg.png` 130,263 B — sha256 `a5b88015d004fffb0e45089b135081a9bdd4a9998a8e3a2eafcad105ff89a31a` (1200×1800, `url(#g)` diagonal gradient, 1 bubble, `backgroundFlat: null`)
- `webtoon-tall.png` 76,083 B — sha256 `610437a0eb69889e6e39e7342eecd38e76adf8e324a3244707fe179fd452d` (800×2400, 3 bubbles, tiling contract)
- `golden.json` 3,198 B (schema above; full read verified)

`tests/fixtures/cleaning/`: `geometry-golden.json` 241,647 B · `inpaint-golden.json` 7,849 B · `traditional-golden.json` 6,431 B (schemas in §C.1). `tests/fixtures/visual-regression/golden.json` 4,192 B. `tests/fixtures/typography-corpus/corpus.json` 59,058 B (`version:9`, `tier1Bidi` 25 + `tier2Shaping` + `tier3Layout` 56 — Arabic/Bidi text corpus, **no vertical entries**). `tests/fixtures/intake/segments.json` 10,927 B (`{valid, invalid}` intake-contract segments; region `type` mirrors the 8 `RegionType`s).

**Ground-truth gaps in the current corpus golden** (all verified by reading `tests/fixtures/corpus/golden.json`):
- `expectPolygon` is actually the **bubble bbox** (4 corners of `cx±rx, cy±ry`), not a polygon — naming trap (`golden.json:20-37`; e.g. `bubble(320,300,190,120)` → `[[130,180],[510,180],[510,420],[130,420]]`).
- `narrationBox` carries only `{seed:[100,1530], flatFill}` — no bbox/polygon (`golden.json:66-72`); the true geometry is deterministic: rect `[70,1500,360,170]`, bars at `x∈[95..405]`, `y=1525+i·32`, bar height 13.44 (`gen-corpus.mjs:58-59` + formula `:16`).
- `sfx` carries only `{at:[900,1360]}` (`golden.json:73-78`) — I computed the true polygon/bbox by pure arithmetic: pts `[[880,1350],[940,1320],[950,1360],[1005,1335],[1010,1380],[1060,1362],[1060,1402],[890,1402]]`, bbox **x 880..1060, y 1320..1402**.
- **No mask ground truth anywhere** (no textRects, no maskSpec) — the consuming test re-derives glyph masks by thresholding pixels (`l2-golden-corpus.test.ts:55-60`), which is circular for a removal-quality assertion.

### A.3 What exists vs. what's missing for categories 6–9 / 18–19

| Category (P05-D08 §3) | RegionType (`src/shared/domain/types.ts:8-17`) | Exists today | Missing for Phase 10 |
|---|---|---|---|
| 6 dialogue-in-bubble | `dialogue` | `bubble()` primitive + 6 pinned bubble entries across 3 pages | small-bubble/overflow variants; per-case mask ground truth; clean-reference pair |
| 7 narration box | `narration` | 1 inline narration rect (`gen-corpus.mjs:58`) | named primitive + tinted/borderless variants; narration-directly-on-background case (complex-bg axis) |
| 8 panel caption | `caption` | **nothing** (narration rect is the nearest shape) | caption primitive (smaller, tinted, panel-anchored — panel rects precedent at `src/main/services/images/imageService.ts:51-55`) |
| 9 SFX | `sfx` | 1 hardcoded jagged path (`:50-51`) | parametrized generator + ≥2 variants (filled / stroke-only) + golden geometry |
| 18 vertical text | orientation `vertical` (`types.ts:16` — type exists, **no generator anywhere**; stage-4 vertical was deferred, `docs/stage-04/agents/phase-02-reports.md:151` "vertical text (only a detect-schema field)") | nothing | **new `verticalTextLines` primitive** (column stack of vertical bars; exact-rect ground truth like `textLines`) |
| 19 multi-region incl. small text | `small-text` (+ mixed) | pages with 4 regions exist (`manga-flat`) but **zero per-region mask truth & zero independence assertions** (association test is geometric only, `l2-golden-corpus.test.ts:165-184`) | multi-region page builder + per-region maskSpec + small-text cases (`textLines` at `lineH≈9` → 4px bars; wrappers must stop hardcoding lineH) |
| Scope-A axis: text on complex backgrounds | — | gradient bg exists (1 page, 1 gradient) | **pattern background primitive (SVG `<pattern>`)**; a text-directly-on-gradient case (narration/SFX outside any bubble); clean-reference emission |

Also absent repo-wide: any **text-removal engine** — `src/main/services/cleaning/` contains only `cleanupStore.ts`, `maskEditor.ts`, `traditionalEngine.ts` (verified by `ls`); Phase 10 builds the engine and the corpus simultaneously. And `docs/stage-05/cleaning/` **does not exist** — the row-10 evidence doc path must be created (verified: `ls docs/stage-05/` → agents, architecture, audit, masks, providers, references, requirements-freeze.md, prerequisites-and-dependencies.md).

## B. Phase-10 corpus case table (recommended: **14 cases**, not 12)

**Count reconciliation (discrepancy = gold):** P05-D08 §5(a) literally tables **6–9: 3+2+2+3** (3 dialogue + 2 narration + 2 caption + 3 SFX = 10) and **18–19: 2+2** (2 vertical + 2 multi-region = 4) — `docs/stage-05/agents/phase-04-reports.md:960-961`. Sum = **14**. The string "≈12" appears **nowhere in P05-D08**; it is a miscount in the mission brief's background (10+4 was misread). **Recommendation: adopt 14 exactly**, because (a) it matches the frozen P05-D08 skeleton literally, (b) the brief itself derives 14 from the quoted counts, and (c) Phase 20's 25-category corpus will re-cut these cases per category anyway — drifting from the skeleton now creates a reconciliation debt then. The two mandated axis cases (1 gradient, 1 pattern) are **crossed inside the 14** (a background-complexity axis on existing cases), not added as extra cases.

All cases land in a **new** generator `scripts/gen-text-removal-corpus.mjs` emitting `tests/fixtures/corpus/text-removal/*.png` (dirty + clean pairs) + manifest — leaving `gen-corpus.mjs` and the 3 legacy pages byte-untouched (their bytes are pinned by `l2-golden-corpus.test.ts:39-47`; the additive/non-breaking pattern is the house adjudication style — 07-1, 08-5).

| # | Case | Cat / RegionType | Generator approach (reuse + new) | Background | Ground truth carried | Assertion metadata |
|---|---|---|---|---|---|---|
| TR-01 | `dialogue-classic` | 6 / `dialogue` | REUSE `bubble()` (3-line) on new page; new: clean-pair emission | flat `#c8c8c8` | `regionBBox` (ellipse bbox), `textRects[]` (exact from `textLines` formula), `maskSpec {kind:'ellipse', cx,cy,rx,ry}` (whole-bubble) + `{kind:'rects', rects:textRects, dilatePx:2}` (glyph-only variant), `cleanPair` | residualInk band [0, 0.5% maskPx]; outsideDiff **= 0 exact** (raw RGBA); outRgbaSha256 pinnable (flat-fill = raw-math) |
| TR-02 | `dialogue-overflow` | 6 / `dialogue` | `bubble()` with 6 lines (text near ellipse edge — mask/bubble-boundary interaction) | flat | same shape | same + edge-band check: filled pixels never exceed bubble-interior ∪ mask |
| TR-03 | `dialogue-webtoon` | 6 / `dialogue` | 800×2400 page, 3 bubbles (webtoon precedent `gen-corpus.mjs:72-79`); case targets the middle bubble; page-level `tiling` metadata reused | flat `#dcd2c2` | + `tiling {maxSide:1800, overlap:160, expectMinTiles:2}` | same + tile maskPixels>0 (precedent `l2-golden-corpus.test.ts:146-163`) |
| TR-04 | `narration-box` | 7 / `narration` | NEW named `narrationBox()` = promoted inline rect (`gen-corpus.mjs:58-59`) | flat | `regionBBox [70,1500,360,170]`-style exact ints + `textRects` | flat-fill route pinned (decideFlatFill → `uniform` branch, threshold 10 — `traditionalEngine.ts:541`, pinned precedent `cleaning-traditional-golden.test.ts:353-373`); residualInk/outsideDiff |
| TR-05 | `narration-on-gradient` | 7 / `narration` | **AXIS case 1 (gradient)**: narration bars directly on `url(#g)` background (no box) | **linear gradient** `#8fa5c0→#f0d8a8` diag | + `backgroundModel {kind:'linear-gradient', from, to, x1,y1,x2,y2}` | **gradient-continuity**: row-mean profile of out ⊕ region within band of clean-pair; std(out|region) ≤ std(cleanRef|region)+ε; out pinnable via `applyGradientFill` (raw-math, `traditionalEngine.ts:240`) |
| TR-06 | `caption-panel` | 8 / `caption` | NEW `captionBox()` — small tinted box (e.g. `#f6efe0`, 1–2 bars) anchored inside a panel rect (panel precedent `imageService.ts:51-55`) | flat page, tinted box | `regionBBox`, `textRects`, `boxFill` | residualInk; fill color = box median ≠ page bg (asserts the engine samples the *region* background, mirroring the PL3-167 semantics lesson, `l2-golden-corpus.test.ts:50-67`) |
| TR-07 | `caption-on-pattern` | 8 / `caption` | **AXIS case 2 (pattern)**: caption bars directly on NEW `<pattern>` dot-grid background (NEW `patternDefs(id, pitch, dotR)` primitive; pitch is a generator parameter — pre-stages the P05-D08 §5d-C pitch-preservation assertion for cat 15/Phase 20) | **pattern** (dot grid, known pitch) | + `backgroundModel {kind:'dot-pattern', pitch, dotR, fg, bg}` + clean pair | periodicity: autocorrelation phase at known pitch on filled region matches clean pair within band; sampled-fill route (`applySampledFill`, `traditionalEngine.ts:208`) pinnable if engine copies periodic tiles |
| TR-08 | `sfx-jagged-flat` | 9 / `sfx` | REUSE the exact jagged path shape (`gen-corpus.mjs:50-51`) on its own page; geometry now in golden | flat | `maskSpec {kind:'polygon', pts:[8 computed]}`, bbox `[880,1320,180,82]` (verified by pure computation, §A.2) | residualInk inside polygon mask; outsideDiff = 0; **fill-color honesty**: engine must fill with page bg (flat), not the SFX yellow |
| TR-09 | `sfx-outline` | 9 / `sfx` | NEW variant: stroke-only SFX (thick stroke, no fill) | flat | polygon + stroke-band rects | mask covers stroke band; residualInk; edge-antialias tolerance band |
| TR-10 | `sfx-on-gradient` | 9 / `sfx` | 2nd gradient crossing: large SFX straddling the diagonal gradient | **gradient** | polygon + `backgroundModel` gradient | gradient-continuity across a **large filled region** (variance band, P05-D08 §5d-A) + outsideDiff = 0 |
| TR-11 | `vertical-column` | 18 / `dialogue`(orientation `vertical`) | NEW `verticalTextLines(x, y, h, count, colW)` — column stack of vertical bars (90° rotation of `textLines` math; exact rect truth). 2 columns × 8 bars | flat | `textRects` (vertical), `regionBBox` | residualInk; outsideDiff; pinnable flat-fill |
| TR-12 | `vertical-thin-edge` | 18 | vertical stack incl. a 1-bar thin column at panel-gutter edge | flat | per-column rects | same + thin-column residual band (small pixel counts → absolute band, not percentage) |
| TR-13 | `multi-mixed` | 19 (multi-region) | one page: 2 dialogue bubbles + 1 narration + 1 caption + 1 SFX (5 regions, all primitives) | flat | `regions[]` — per-region `regionBBox` + `textRects` + `maskSpec`, per-region `regionId` | **per-region independence**: remove region i ⇒ every other region's bbox bytes identical (precedents: `cleaning-mask-editor-roundtrip.test.ts:775` multi-region isolation; `cleaning-traditional-adversarial.test.ts:634-640` L2-independence); outsideDiff = 0 per region |
| TR-14 | `multi-small` | 19 (incl. **small text**) | page with 12+ small regions, `textLines` at `lineH=9` (4px bars — the `max(4,…)` floor at `gen-corpus.mjs:16` becomes load-bearing) mixed with 2 normal regions | flat | per-region rects incl. tiny 2-bar regions | independence across all 12; residualInk per region; **region-count floor** (≥12 asserted) so cases can't silently shrink |

Determinism: all coordinates hardcoded (house style, `gen-corpus.mjs` precedent) — **no seed needed**; if wave-2 wants jitter (e.g., pattern phase), use the frozen mulberry32 `[1814248701, 2654435761, 1, 0]` + a documented new seed (e.g. `20261212`), mirroring `gen-traditional-golden.mjs:36-38`.

## C. Golden mechanism design (house pattern, exactly)

### C.1 The three existing engine-golden schemas (verbatim shapes)

- **traditional-golden.json** (`tests/fixtures/cleaning/traditional-golden.json:1-16`): `{version:1, generatedAt:"P08 fixed-stamp (deterministic — no live clock)", sharpVersion:"0.35.5", vipsVersion:"8.18.7", engineVersion:1, seed:20261208, lcg:[…4], caseCount:28, note, cases:[{caseId:"T-01", op:"<human summary>", sha256:"<64hex>"}]}` — sha256 over **raw output RGBA bytes pre-encode**; sharp-routed ops (color-correction, PNG codec) **excluded by design** and covered by double-run + range assertions (`note` field, `:15`; test at `tests/integration/cleaning-traditional-golden.test.ts:310-351`).
- **inpaint-golden.json** (`tests/fixtures/cleaning/inpaint-golden.json:1-15`): same header family + `converterVersion:"mask-conv:v1"`; cases `{caseId, op, spec, width, height, sha256}` over decoded RGBA (`gen-inpaint-golden.mjs:174-189`); note explicitly says **local side only — never cited as real provider success (project rule §20 / row 33)**.
- **geometry-golden.json** (`tests/fixtures/cleaning/geometry-golden.json` header + `golden-alignment-probes.test.ts:76-86`): `{version, generatedAt, modelVersion:"clean:v1", geometryVersion:"coord:v1", providerSpaceVersion:"pspace:v1", seed:20261109, lcg, stressCount:150, cases:{<id>:{op, spaces, viewport, source, input, expected{display/canvas/crop/percent/provider/reanchor}, tolerance:"exact"|"math"|"snap-1px", chain}}}` — expecteds computed by live modules, numbers rounded to 9 decimals **inside the eval** (`gen-geometry-golden.mjs:124-138`).
- **visual-regression/golden.json** (stage-4 harness): `{version:1, generatedAt, cases:{<key>:{svgBytes, svgSha256, glyphCount, firstGlyph:[x,y], rasterSha256?, rasterBytes?}}}` — raster ×3 (repeat + cross-pass) for the 5 pinned cases only (`gen-visual-golden.mjs:167-183`; cost policy comment `:76-79`). **Nuance:** this fixture does NOT embed engine/corpus versions — the pinning lives in the consuming test (`visual-regression.test.ts:320-324`: `corpus.version===9`, `ENGINE_VERSION==='stage4-1.6.0'`); the cleaning-family fixtures embed versions in-file. **Phase 10 should do BOTH** (embed + test-pin), matching the cleaning family.

### C.2 Two-pass / refuse-on-drift / version-pin mechanics (the laws to copy)

1. **Two-pass byte-identical eval, refuse to write on drift**: `gen-traditional-golden.mjs:262-267` (`pass1 !== pass2` → throw, no golden written); identical at `gen-inpaint-golden.mjs:226-231`, `gen-geometry-golden.mjs:190-193`; stage-4 variant with per-case diagnostics at `gen-visual-golden.mjs:155-165` + raster ×3 at `:167-183`.
2. **Eval vehicle**: `execFileSync('npx', ['tsx', '-e', EVAL_SRC], {cwd: ROOT, maxBuffer: 256MB})` importing the **live** modules via `pathToFileURL(...file://)` (`gen-traditional-golden.mjs:244-260`) — expecteds are computed from the live engine, never hand-written.
3. **Case-order/ID guards**: sequential `T-01..T-28` check (`gen-traditional-golden.mjs:272-277`); frozen regex + literal `EXPECTED_ORDER` array (`gen-inpaint-golden.mjs:57-67, 240-249`); H/S id-order check (`gen-geometry-golden.mjs:200-203`).
4. **Version pins written from live output**: `{engineVersion: ev.engineVersion, sharpVersion: ev.sharpVersion, vipsVersion: ev.vipsVersion}` (`gen-traditional-golden.mjs:278-289`); the consuming test re-asserts against live imports incl. the sharp/vips tripwire with the instruction "regenerate the golden" (`cleaning-traditional-golden.test.ts:278-283`, `cleaning-inpaint-converter.test.ts:508-509`).
5. **Fixed stamp**: `generatedAt` is a constant string, no live clock (`gen-traditional-golden.mjs:40`, `gen-visual-golden.mjs:47`).
6. **Determinism honesty split** (the P08 law): raw-math ops byte-pinnable cross-platform; sharp-routed ops per-run only, excluded from goldens (`traditional-golden.json:15`; `docs/stage-05/architecture/non-destructive-pipeline.md:72-75`; sharp cross-version byte-stability NOT documented upstream — `docs/stage-05/references/reference-analysis.md:84`).

### C.3 Proposed Phase-10 golden: `tests/fixtures/cleaning/text-removal-golden.json`

Produced by **new** `scripts/gen-text-removal-golden.mjs` (mirror of `gen-traditional-golden.mjs`, tsx-eval two-pass, refuse-on-drift), consuming the §B manifest and the **live** Phase-10 text-removal engine:

```jsonc
{
  "version": 1,
  "generatedAt": "P10 fixed-stamp (deterministic — no live clock)",
  "sharpVersion": "0.35.5",           // from live sharp.versions (gen-traditional-golden.mjs:236-238)
  "vipsVersion": "8.18.7",
  "engineVersion": 1,                  // live TEXT_REMOVAL_ENGINE_VERSION (mirror TRADITIONAL_ENGINE_VERSION, src/shared/cleaning/traditional.ts:11)
  "traditionalEngineVersion": 1,       // live TRADITIONAL_ENGINE_VERSION — the composed substrate
  "corpusManifestVersion": 1,          // the §B manifest's version — the corpus+engine double pin (P05-D08 §5c)
  "caseCount": 14,
  "note": "<P08-law note: raw RGBA pre-encode only; sharp-routed + cloud paths excluded; cloud candidates NEVER pinned (row 33)>",
  "cases": [
    {
      "caseId": "TR-01",
      "page": "tr-dialogue-flat",                  // tests/fixtures/corpus/text-removal/<page>.png
      "inputSha256": "<sha256 of the dirty page FILE (originals-hash anchor)>",
      "cleanSha256": "<sha256 of the clean-pair page>",
      "route": "flat-fill",                        // canonical route decision digest (see below)
      "outRgbaSha256": "<sha256 over RAW output RGBA bytes, pre-encode>",   // deterministic-pinnable
      "affectedPx": 12345,
      "regionStats": {                             // per-assert measurements, all deterministic
        "residualInkPx": 0,                        // dark px (luma<128) inside mask vs clean pair
        "outsideDiffPx": 0,                        // bytes differing outside ∪(mask, feather) — MUST be 0
        "gradientStdDelta": null,                  // |std(out|region) − std(clean|region)| for axis cases
        "patternPhaseMatch": null,                 // boolean/px-count for TR-07 periodicity
        "independence": true                       // per-region byte-identity for TR-13/14 (per-region sub-entries)
      }
    }
  ]
}
```

**What is deterministic-pinnable vs excluded:**
- **Pinned (traditional path only):** `outRgbaSha256` (raw RGBA, per the P08 law — the flat/gradient/sampled fill verbs are all raw-math, `traditionalEngine.ts:187,208,240`); `route` decision digests (canonical-JSON of the gate decision, mirroring `canonicalDecision` at `gen-traditional-golden.mjs:190-204` — pins the flat→local vs needs-cloud routing per case); all `regionStats`; `inputSha256`/`cleanSha256` (files are committed).
- **Per-run only, never pinned:** PNG container bytes (encode/decode excluded per P08 law — covered by double-run, `cleaning-traditional-golden.test.ts:341-351` precedent); any sharp-routed op; and the **entire cloud path** — mock never pinned, cloud candidates recorded per-run with provider/model/params (NFR-T5-002, `requirements-freeze.md:66`) and judged by review (row 33 mock≠real discipline, `acceptance-matrix.md:42`; P05-D08 §5c `phase-04-reports.md:970`). For gradient/pattern cases the engine's *traditional* reconstruction (gradient-fill from `backgroundModel` params / sampled-fill from clean offset) IS pinnable; a cloud route decision is pinnable as a *decision*, its *output* is not.
- **Consuming test** `tests/integration/cleaning-text-removal-golden.test.ts` (mirror `cleaning-traditional-golden.test.ts`): (1) fixture-shape-and-live-stamps (all version/seed/stamp pins + sharp/vips tripwire, `:262-283` precedent, timeout 90000); (2) golden-hashes — recompute per case through the live engine, byte-ordered caseIds (`:285-295`); (3) double-run determinism (`:297-306`); (4) **band assertions** from `regionStats` (residual-ink, outside-diff=0, gradient-continuity, pattern phase, independence); (5) originals-hash invariant (inputSha256 re-hashed after the run; precedent `cleaning-mask-editor-roundtrip.test.ts:34-35,82,118`); (6) a corpus-integrity companion extending `l2-golden-corpus.test.ts` that pins the new pages' **sha256** (not just byte-length — fixing the §F gap) and the manifest `version` (test-level tripwire, `visual-regression.test.ts:320-324` precedent).
- **Timeouts:** explicit `90000` per it (house ceiling for sharp-heavy batteries, `cleaning-traditional-golden.test.ts:283,295,306,339,351`; vitest default is 30000, `vitest.config.ts:17`).

## D. Visual-evidence plan for `docs/stage-05/cleaning/text-removal.md`

Directory `docs/stage-05/cleaning/` **does not exist** (verified) — create it. Follow the P07/P08 precedent structure (`non-destructive-pipeline.md`, 112 L; `mask-editing.md`, 80 L) — both follow: mandate quote → scope table → coverage table → mechanism + honesty → adjudications → explicit limitations → exact battery. Proposed sections:

1. **Header + row mandate** — quote row 10 verbatim ("golden corpus categories 6–9, 18–19 + regression | `cleaning/text-removal.md` + visual evidence", `acceptance-matrix.md:20`) + subagent-panel provenance line (P07/P08 header pattern, `mask-editing.md:1-5`).
2. **§1 What landed** — layer table: corpus generator / manifest / engine / golden generator / tests, each with file + line + test count (pattern `mask-editing.md:9-18`).
3. **§2 The 14-case corpus table** — the §B table verbatim (category/RegionType/background/ground truth/bands), plus the category-identity honesty note: 6–9 mapping is QUOTED from row 10; 18–19 identity (vertical/multi-region-incl-small) is P05-D08 HYPOTHESIS confirmed as working default by central verification (`phase-04-reports.md:937`, `references/reference-analysis.md:89`).
4. **§3 Probe outputs = the "visual evidence" without renderer UI** (three mechanisms, all with in-tree precedent):
   - **Evidence artifacts on disk**: a probe script (precedent `scripts/visual-evidence.mjs:1-127`, which writes `docs/reports/evidence/*.png` + `evidence.json`; and `scripts/l2-visual-evidence.mjs:47-72`, `docs/layer-2/evidence/`) emitting per case a **triptych `dirty | clean-pair | engine-out` PNG** + a machine-checkable `evidence.json` of the regionStats — reviewer-verifiable side-by-side per FR-T5-014 without any renderer.
   - **Measured pixel probes in the doc**: per-case residualInkPx, outsideDiffPx (=0), gradient std deltas, independence matrix — the P08 precedent of quoting measured numbers inline (e.g. brightness "10→0, 100→46, 250→119 at 0.5", `non-destructive-pipeline.md:75`).
   - **Ink-extent pins** (stage-4 precedent `visual-regression.test.ts:364-370` RASTER_DIMS): pinned raster dims/ink spans for a representative subset — the cost-policy copy (fingerprint a subset, structural assertions for all — `gen-visual-golden.mjs:76-79`).
5. **§4 Golden mechanism + determinism honesty** — what's pinned (raw RGBA, route digests, regionStats) vs per-run (PNG, sharp-routed, cloud) — the `non-destructive-pipeline.md:72-76` §6 pattern; state the row-33 exclusion loudly.
6. **§5 Central adjudications register** (10-1, 10-2, …) — P07 `:58-67` / P08 `:78-93` pattern; expected entries: 14-case count reconciliation; additive corpus (legacy pages untouched); maskSpec-over-pixel-thresholding; clean-pair design; pattern primitive; small-text lineH floor.
7. **§6 Limitations (explicit)** — no renderer UI (review UI is Phase 16/17 per S5-006); cloud candidates not exercised (no credentials — Phase-09 precedent, row 13 status `acceptance-matrix.md:22`); traditional path reconstructs only flat/gradient/sampled backgrounds (healing excluded by design, `non-destructive-pipeline.md:98`; no inpaint op in libvips, `reference-analysis.md:83`); synthetic-owned corpus (NFR-T5-007 owned ✓, not licensed scans); residual-ink is pixel-threshold-based, no OCR completeness check (P05-D08 open question 6, `phase-04-reports.md:987`).
8. **§7 Verification battery** — exact typecheck/lint/build/test counts (P08 §10 pattern, `non-destructive-pipeline.md:108-112`).

## E. Reusable metric helpers (zero new dependencies — verified)

**Already in-tree:**
- **`pixelDiff(aPng, bPng)`** — per-pixel RGB diff count, alpha-skipping: `tests/unit/export-effects.test.ts:114-123` (+ `rawOf` sharp-decode helper `:89`).
- **`luma` Rec.601** (`0.299r+0.587g+0.114b`): `tests/unit/export-effects.test.ts:85` — the PSNR luma base.
- **Outside-mask byte-identity loops** (the outside-region-diff=0 mechanism, fuzz-proven at 800 iterations): `tests/unit/cleaning-traditional-adversarial.test.ts:603-616` (color-correction variant), `:1129`, `:1143-1165`.
- **Ink-pixel scans + ink extent (minX/maxX)**: `scripts/visual-evidence.mjs:48-58`; `scripts/l2-visual-evidence.mjs:50-57`; **region-extract + dark-count**: `scripts/visual-evidence.mjs:85-87`.
- **Engine-side flat/median/std analysis**: `analyzeFlatFill` (`src/main/services/editor/maskOps.ts:332-431`), `decideFlatFill` (`src/main/services/cleaning/traditionalEngine.ts:541`).
- **Mask construction primitives for deterministic maskSpecs**: `stampRect`/`stampEllipse`/`stampPolygon`/`stampStroke` (`maskOps.ts:62,72,91,44`), `morphBox` dilation for the feather band (`maskOps.ts:204`), `maskToPng`/`maskFromPng` polarity-safe codec (`maskOps.ts:295,323`).
- **`sha256File`**: `tests/integration/cleaning-mask-editor-roundtrip.test.ts:34-35`.
- **mulberry32 + mirrored builders**: `gen-traditional-golden.mjs:58-66` ⇄ `cleaning-traditional-golden.test.ts:50-58`.
- **NOT present anywhere in `src/` or `scripts/`**: PSNR, SSIM, or any image-metric package (repo-wide grep; `package.json` deps = sharp, fflate, harfbuzzjs, pdf-lib, better-sqlite3, react, zustand, bidi-js, @cto.af/linebreak, ag-psd — no pixelmatch/ssim/image-diff; the only "PSNR 29.4dB" mention is a historical measurement in `docs/pre-layer-3/phase-12/EXPORT_INTEGRITY_REPORT.md:16`, no surviving code).

**Minimal pure-JS additions Phase 10 needs** (recommend one shared pure helper `tests/helpers/imageMetrics.ts`, mirroring the `tests/helpers/geometryProbes.ts` precedent of pure, vitest-free probe helpers with full-violation-dump verdicts, `geometryProbes.ts:1-46`):
1. `residualInkCount(outRgba, mask, cleanRgba, {lumaThreshold, dilatePx})` — raw loop: px where `luma(out) < luma(clean) − K` inside mask (dark-on-light corpus ⇒ text residue); ~15 lines on the `export-effects` luma + adversarial-loop patterns.
2. `outsideRegionDiffCount(out, in, mask, featherPx)` — raw byte loop over `mask ⊕ morphBox(featherPx)` complement; **must be exact 0**; the existing adversarial loop is the template.
3. `psnr(a, b, region?)` — MSE on raw luma → `10·log10(255²/MSE)` (auxiliary only, NFR-T5-007, `requirements-freeze.md:71`).
4. `ssim(a, b, region?)` — 8×8 Gaussian windows on grayscale (P05-D08 §5b spec, `phase-04-reports.md:968`); compute **on the region bbox only**, not the full 1200×1800 page (cost, P05-D08 open question 4, `:985`).
5. `gradientStdDelta / rowMeanProfile(out, clean, region)` and `patternPhaseMatch(out, clean, region, pitch)` — for the two axis cases.
All are direct raw-`Uint8Array` computations — **no new dependencies**, exactly the P05-D08 §5(b) policy.

## F. UV flags + load-bearing claims

**Discrepancies vs. the brief (gold):**
1. **Case count**: brief says "P05-D08 §5 proposed counts … (≈12 cases)" — P05-D08 contains no "≈12"; its literal table is 3+2+2+3 + 2+2 = **14** (`phase-04-reports.md:960-961`). Recommendation: 14 (§B).
2. **Brief said "fresh clone @ f67703b, branch stage-5/ai-cleaning-redrawing"** — verified correct (`git rev-parse HEAD` = `f67703b772…`, branch matches). (An earlier confusion in my own session: the *parent* dir `/home/z/my-project` has unrelated git history — the clone's own repo is at the pinned state.)
3. **Corpus determinism pin is weak**: `golden.json` pins byte-length only, **no sha256**, and `l2-golden-corpus.test.ts:39-47` asserts only bytes+dims; the test also **never pins `golden.version`** (contrast `visual-regression.test.ts:320-324`). Any same-length PNG passes. Phase-10 harness must pin sha256 (current values computed in §A.2) + version.
4. **`gen-corpus.mjs` is the only generator without two-pass/refuse-on-drift and without version stamps** (single pass `:41-45,81-124`) — its committed PNGs are sharp/libvips-version-sensitive (`reference-analysis.md:84`), so regeneration across a sharp upgrade is not byte-guaranteed; the bytes pin fails opaquely. Phase 10 must hash **raw decoded RGBA** (P08 law), never PNG containers, and stamp sharp/vips in its manifest.

**UV flags (top 8, file:line):**
1. `expectPolygon` is a **bbox**, not a polygon (`gen-corpus.mjs:97-98`) — wave-2 must not treat it as bubble geometry.
2. SFX/narration ground truth today is a point/seed only (`gen-corpus.mjs:100-101`); true geometry is deterministic and computable (SFX bbox `[880,1320,180,82]`, §A.2) — put it in the manifest, don't re-derive from pixels.
3. `docs/stage-05/cleaning/` does not exist — the row-10 evidence doc and its evidence-artifact directory must be created (`ls docs/stage-05/` verified).
4. Category 18–19 identity is P05-D08 **HYPOTHESIS** (working default per owner autonomy directive 2026-11-09) — `phase-04-reports.md:937`, `references/reference-analysis.md:89`; the 25-category list is not in-tree and must be reconciled before Phase 20 freezes.
5. **No vertical-text primitive exists anywhere** in generators (`textLines` horizontal-only, `gen-corpus.mjs:11-20`; `TextOrientation` type exists at `src/shared/domain/types.ts:16`; stage-4 vertical deferred — `docs/stage-04/agents/phase-02-reports.md:151`); **no pattern background primitive** (`pageSvg` supports flat/`url(#g)` only, `gen-corpus.mjs:29-39`).
6. `bubble()` hardcodes `lineH=28` (`gen-corpus.mjs:25`) and narration 32 (`:59`) — small-text cases require a parametrized wrapper; the 4px bar-height floor (`:16`) becomes load-bearing for TR-14.
7. Traditional engine **cannot** reconstruct complex backgrounds beyond flat/gradient/sampled — healing excluded by design (`non-destructive-pipeline.md:98`; no inpaint op in libvips, `reference-analysis.md:83`); gradient/pattern cases must route through `applyGradientFill`/`applySampledFill` with generator-known params or honestly classify needs-cloud.
8. Cloud path is **never** fingerprint-pinnable — row 33 mock≠real (`acceptance-matrix.md:42`), P05-D08 §5c (`phase-04-reports.md:970`), and the inpaint-golden note already encodes it (`inpaint-golden.json:54-55`).

**Load-bearing claims (top 8, file:line):**
1. Two-pass byte-identical eval + refuse-to-write-on-drift is the frozen golden law — `gen-traditional-golden.mjs:262-267`, `gen-inpaint-golden.mjs:226-231`, `gen-geometry-golden.mjs:190-193`, `gen-visual-golden.mjs:155-165` (+ raster ×3 `:167-183`).
2. Golden hashes are over **raw output RGBA pre-encode**, never PNG containers — `traditional-golden.json:15`, `gen-traditional-golden.mjs:224-228`, `gen-inpaint-golden.mjs:4-5,187`.
3. Frozen LCG `[1814248701, 2654435761, 1, 0]` + documented seeds (geometry 20261109 `gen-geometry-golden.mjs:24`, traditional 20261208 `gen-traditional-golden.mjs:36`, inpaint 20261210 `gen-inpaint-golden.mjs:41`) — any Phase-10 RNG must reuse these constants and a new documented seed.
4. Version pinning = fixture-embedded live versions + test-level live-import re-assertion incl. sharp/vips tripwire — `cleaning-traditional-golden.test.ts:278-283`, `golden-alignment-probes.test.ts:155-165`, `visual-regression.test.ts:320-324`.
5. Determinism honesty split (raw-math pinned / sharp-routed per-run) — `non-destructive-pipeline.md:72-75`, `reference-analysis.md:84`.
6. Outside-mask byte identity is an existing, fuzz-proven assertion pattern — `cleaning-traditional-adversarial.test.ts:603-616,1129,1143-1165`.
7. P05-D08's fingerprint contract for the cleanup golden is `{inputSha256, outBytes, outSha256(raster), regionStats}` with corpus+engine version pinning — `phase-04-reports.md:970` (my §C.3 refines `outSha256`→`outRgbaSha256` per the P08 raw-bytes law and adds `regionStats` per-assert measurements).
8. Per-scope row-10 assertion bands (residual-ink ≈0 in mask, gradient-continuity variance band, multi-region independence, outside-region-diff guard, originals-hash invariant) are frozen at `phase-04-reports.md:972-978`.

**Next actions for wave-2:** (1) build `scripts/gen-text-removal-corpus.mjs` (14 cases, clean pairs, manifest with textRects/maskSpec/backgroundModel/bands, two-pass + version stamps); (2) build the text-removal engine (composing `traditionalEngine` + `maskOps`, flat/gradient/sampled routes + honest needs-cloud classification); (3) build `scripts/gen-text-removal-golden.mjs` + `tests/integration/cleaning-text-removal-golden.test.ts` per §C; (4) add `tests/helpers/imageMetrics.ts` (§E); (5) write `docs/stage-05/cleaning/text-removal.md` + `docs/stage-05/cleaning/evidence/` triptychs (§D); (6) fix the legacy corpus pins opportunistically (sha256 + version) without touching the 3 legacy PNGs.

---
# I04 — PIPELINE & DATA-FLOW FORENSIC (READ-ONLY) — FINAL REPORT

**Repo:** `/home/z/my-project/fresh-clone-s5p10`, branch `stage-5/ai-cleaning-redrawing`, HEAD `f67703b`. Method: source reading + rg/Grep only; zero code executed, zero files modified, no npm/git operations. Every claim carries `file:line`. Arabic code comments are quoted in source; I translate inline where load-bearing.

## A. DATA-FLOW MAP (every hop, with file:line)

```
┌─ IMPORT ─────────────────────────────────────────────────────────────────────┐
│ ImportService.ingest  importService.ts:178                                    │
│   sharp metadata + dims caps (:197-201) → hashFile (:203)                     │
│   copyFileSync → <projectDir>/originals/<chapterId>/<NNNN>-<fileName> (:209-210)│
│   insertPage (:211-219) → projectService.insertPage projectService.ts:205-235 │
│   INSERT INTO pages (:220-222) — original_path ABSOLUTE (adjudication 07-8,    │
│     maskEditor.ts:192-194), pages.hash = sha256 hex of file bytes             │
│     (hashFile projectService.ts:828-830). originals/ is write-once at import;  │
│     NFR-T5-001 holds (audit/data-flow.md:91).                                 │
└──────────────────────────────────────────────────────────────────────────────┘
                    │
┌─ REGIONS (page-scoped rows in project DB) ───────────────────────────────────┐
│ Writers:                                                                       │
│  (1) pipeline 'detection' step runtime.ts:241-286 → projects.upsertRegion       │
│      (:259); bbox = provider % → px (:253-258); polygon = synthetic 24-vertex   │
│      deriveDetectionPolygon (:268 → maskOps.ts:571)                            │
│  (2) pipeline 'ocr' step runtime.ts:288-322 → INSERT INTO ocr_results (:305),   │
│      UPDATE regions.proc_status='ocr' (:318)                                   │
│  (3) renderer page:update-state ipc.ts:292 → applyPageState                     │
│      projectService.ts:400-419 (upsertRegion :402) — sets locked, bbox, polygon │
│      (polygon CASE policy :452-465; bbox move nulls polygon CASE-3 :463;        │
│       locked=1 CASE-1 never overwritten :455)                                   │
│  (4) engineDispatch.applyRegionEdit (move/resize/associate)                     │
│      engineDispatch.ts:147-195 (PINNED file — legacy)                           │
│  (5) zenithAgent 'lock-region'/'unlock-region' zenithAgent.ts:151-164           │
│      — the ONLY direct `UPDATE regions SET locked` writers (:154/:161)          │
│ bubbles table (schema.sql:27-32): WRITE-DEAD — zero INSERTs in src (rg-verified)│
│ OCR text attaches per region: ocr_results (schema.sql:72-80); latest row via    │
│ ORDER BY created_at DESC LIMIT 1 (runtime.ts:347-349). translations too         │
│ (schema.sql:82-93).                                                            │
└──────────────────────────────────────────────────────────────────────────────┘
                    │
┌─ MASKS (versioned store — P05 tables, P07 engine) ────────────────────────────┐
│ createMaskDocument maskEditor.ts:288-318 (seeds EMPTY v1 'create', paintedPx 0) │
│   → insertMaskDocument cleanupStore.ts:371-395; insertMaskVersion :401-468      │
│   → writes <projectDir>/assets/masks/<docId>/v<N>.png (paths :135-137)          │
│     write-once .tmp→rename (:177-181), MASK_VERSION_EXISTS on collision (:438)  │
│ applyMaskEdit maskEditor.ts:321-503 (14-step pipeline):                         │
│   decode active PNG → binary (alpha ≥128 INCLUSIVE ⇒ 255) :160-171/:167-169     │
│   locked policy :343-350 (MASK_REGION_LOCKED:<regionId>; invert never;          │
│     restore allowed; others need opts.overrideLocked===true)                    │
│   op dispatch :356-426 (stroke/erase/invert/merge/subtract/expand/shrink/       │
│     feather/restore); wand reads ORIGINAL read-only :195-211                    │
│   PROTECTION CLIP :429-432 — subtract caller-supplied protect doc's ACTIVE      │
│     raster (thresholded ≥128 via loadDocumentBinary :174-189) BEFORE persist    │
│   anchor-dims assert :435-437; paintedPx :440-441; persist v(n+1) :459-472;     │
│   chain verify :475-488 (MASK_CHAIN_DIVERGED)                                   │
│ getMaskPreview :506-524 — raw active-version bytes AS-IS (feather soft kept)    │
│ maskFromPng maskOps.ts:323-328 — alpha-only read; polarity: 255 = "to modify"   │
│   ('alpha255-repaint'); maskToPng encodes mask byte in ALPHA, R=G=B=255         │
│   (maskOps.ts:295-307)                                                          │
│ LEGACY flat-masks: mask:apply-strokes ipc.ts:367-375 →                          │
│   engineDispatch.applyMaskStrokes engineDispatch.ts:213-257 — raster DISCARDED, │
│   polygon-approx only into `masks` table (schema.sql:95-103) + history row      │
│   (S5-019; PINNED engineDispatch).                                              │
└──────────────────────────────────────────────────────────────────────────────┘
                    │
┌─ LEGACY CLEANUP (the only PRODUCTION text-removal today) ─────────────────────┐
│ pipeline 'cleanup' step runtime.ts:401-483:                                     │
│   filters locked regions (:408), warns+skips if untranslated (:412-423),        │
│   decideInpaint per region (:434-439, inpaintPolicy.ts:35-61),                 │
│   input = cleanBuffer ?? readFileSync(page.originalPath) (:455 — UNCONTAINED,   │
│     S5-002), gateway.call('inpainting') (:456-465) with maskPolygon =           │
│     region.polygon≥3 ? polygon : bboxToPolygon(bbox) (:461-462), sequential     │
│     per-region compounding (:429/:467) → writeFileSync                          │
│     <projectDir>/work/clean/<pageId>.png (:470-473, OVERWRITE per run) +        │
│     layers row `${pageId}:clean` (:476-479).                                    │
│   gateway path: gateway.ts:84-134; inpainting→inpaint (:74); resolveForCapability│
│     null → AI_CAPABILITY_MISSING (:97-99); mock is sole seeded provider         │
│     (registry seed enabled=0, providerRegistry.ts:52-62).                       │
│ Export/typesetting consume work/clean overlay: runtime.ts:801-806; ipc.ts:573-578│
└──────────────────────────────────────────────────────────────────────────────┘
                    │
┌─ STORE PATH (P05 store, proven in TESTS ONLY — zero production callers) ──────┐
│ insertCleanupJob cleanupStore.ts:276-335 — PENDING; validates intent+method;    │
│   anchors ImageVersionRef lineage='original' v0 contentHash=input.imageHash     │
│   against REAL page dims (:307-316); PAGE_NOT_FOUND (:310).                     │
│   ⚠ does NOT verify imageHash == pages.hash == sha256(file) (phase-05-reports   │
│     .md:651 — "No equality enforcement with pages.hash (not spec'd)").          │
│   ⚠ RegionRef snapshots are VALIDATION STUBS (version:0, 'dialogue', locked:    │
│     false, :279-283) — the row persists region_ids ONLY (schema.sql:259);       │
│     regionType/locked truth is NOT snapshotted into the job.                    │
│ setCleanupJobStatus :353-367 — frozen machine (model.ts:19-26);                 │
│   ILLEGAL_TRANSITION:from>to (:359); RUNNING stamps started_at (:363);          │
│   terminal stamps ended_at (:364).                                              │
│ storeCleanupArtifact :475-521 → <projectDir>/assets/cleanup/candidates/         │
│   <jobId>/<pageId>.png (:132/:138-140), write-once (:501), CANDIDATE_EXISTS     │
│   (:499); row records inputHash/sha256/providerId/providerMeta/costUsd          │
│   (:503-507).                                                                    │
│ recordCleanupReview :533-593 — artifact must be CANDIDATE/REVIEW_REQUIRED       │
│   (:545, ILLEGAL_REVIEW_STATE :546); ACCEPTED = supersede prior live accepted   │
│   (:572-575) + copy candidate bytes → <projectDir>/assets/cleanup/accepted/     │
│   <pageId>/<artifactId>.png (:577-580, ACCEPTED_EXISTS :579) + stamp            │
│   (:582-584); REJECTED = mark artifact (:586, row RETAINED — re-review evidence │
│   without re-payment, cleanup-data-model.md:79); then pushes the OWNING job     │
│   REVIEW_REQUIRED→ACCEPTED/REJECTED (:589) — so the job must be at              │
│   REVIEW_REQUIRED when review is recorded, else ILLEGAL_TRANSITION.             │
│ One-live-accepted: partial unique index schema.sql:298-299 + transactional      │
│   supersede (belt-and-suspenders, cleanup-data-model.md:74).                    │
│ ⚠ accepted/ artifacts have ZERO consumers in src (rg: only cleanupStore itself).│
│   Page "current image version" today = pages.original_path (+ optional          │
│   work/clean overlay). Nothing ever produces/consumes ImageVersionRef lineage   │
│   'clean'/'repair' for a page; version stays 0 forever.                          │
└──────────────────────────────────────────────────────────────────────────────┘
                    │
┌─ [GAP: EXECUTOR] ── nothing in src/ connects the store to the engines ─────────┘
                    │
┌─ ENGINES (substrate, callable, unwired) ──────────────────────────────────────┐
│ traditionalEngine.ts: runTraditionalOp(image, mask, op) :637-641 + 10 verbs     │
│   (:187-580); decodeImagePng :584 / encodeImagePng :594; dims law               │
│   TRADITIONAL_DIMS_MISMATCH (:57-75); TRADITIONAL_OP_INVALID:<code>@<field>     │
│   (:645). Zero-network proven (non-destructive-pipeline.md §5).                  │
│ cleaningInpaint.ts: runCleaningInpaint(req, opts, deps) :167-185 — P09 single-  │
│   egress orchestrator (refusal chain in §E below).                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Page image-version resolution today (precise answer):** a page's image is `pages.original_path` (absolute, immutable, sha256-anchored by `pages.hash`). Downstream "clean" resolution is the legacy `work/clean/<pageId>.png` existence check (runtime.ts:801-806, ipc.ts:573-578) — overwritten every run, no versioning, auto-used at export (S5-014 auto-accept, audit/data-flow.md:45-48). The store's `accepted/` layer is a parallel universe nothing reads yet.

## B. EXECUTOR GAP ANALYSIS

### B.1 Primitives that EXIST (exact signatures)

**Store (cleanupStore.ts):**
- `insertCleanupJob(db, input: CleanupJobInsert): CleanupJobRow` — :276; `CleanupJobInsert` :91-97 (`{projectId, pageId, scope, regionIds, intent, method, imageHash, request?, providerId?, providerMeta?, costUsd?}`)
- `setCleanupJobStatus(db, id, to: CleanupStatus): void` — :353
- `storeCleanupArtifact(db, projectDir, input: CleanupArtifactInsert): CleanupArtifactRow` — :475; insert shape :112-117 (`{jobId, pageId, regionId?, role, png, width, height, inputHash, maskVersionId?, providerId?, providerMeta?, costUsd?}`)
- `recordCleanupReview(db, projectDir, artifactId, input: CleanupReviewInsert): CleanupReviewRow` — :533
- `getCleanupJob` :337 · `listCleanupJobs(db, pageId, projectId)` :343 · `listCleanupArtifacts(db, pageId, projectId, filter?)` :595 · `listCleanupReviews` :618 · `readCleanupState(db, pageId, projectId)` :627
- `insertMaskDocument` :371 · `insertMaskVersion(db, projectDir, input)` :401

**Mask engine (maskEditor.ts):** `createMaskDocument` :288 · `applyMaskEdit(db, projectDir, documentId, edit, opts)` :321 (`MaskEditOptions` :44-52: actor, protectDocumentId?, overrideLocked?, rationale?) · `getMaskPreview(db, projectDir, documentId)` :506 (active version raw bytes) · `listMaskVersions` :527 · `getMaskDocumentState` :554 (returns regionLocked).

**Pixel engines:** `runTraditionalOp(image, mask, op)` traditionalEngine.ts:637 · `decodeImagePng`/`encodeImagePng` :584/:594 · `maskFromPng(png)` maskOps.ts:323 · `stampRect`/`stampPolygon`/`createMask` maskOps.ts:62/:91/:17 · `runCleaningInpaint(req, opts, deps)` cleaningInpaint.ts:167 (`CleaningInpaintRequest` contracts/cleaning.ts:69-79) · `decideInpaint` inpaintPolicy.ts:35 · `hashFile(path)` projectService.ts:828 · `isPathInside` containment (used by cleaningInpaint :138).

### B.2 The P08/P09 store-path tests (quoted flow — the proof the substrate composes)

**P08 (traditional)** — `tests/integration/cleaning-traditional-engine.test.ts:619-684`:
1. `insertCleanupJob` (method `'traditional'`, `imageHash: page.hash`) → row `status='PENDING'` (:629-635);
2. `setCleanupJobStatus(job.id,'RUNNING')` **throws** `/ILLEGAL_TRANSITION:PENDING>RUNNING/` (:639) — then legal `READY` → `RUNNING` (:640-641);
3. engine: `decodeImagePng(readFileSync(page.originalPath))` → `createMask`+`stampRect` → `runTraditionalOp(solid-fill)` → `encodeImagePng` (:644-653);
4. `storeCleanupArtifact` (role `'clean'`) → on-disk byte-equal, sha256 match, no `.tmp` residue (:656-665);
5. `setCleanupJobStatus(job.id,'CANDIDATE')` + `readCleanupState` readback (:668-677);
6. original sha256 unchanged (:680).

**P09 (cloud, mock)** — `tests/integration/cleaning-inpaint-store-path.test.ts:91-253`: same chain with `method:'cloud-inpainting'`, mock provider force-enabled (:86-88), `runCleaningInpaint` byte-echo (:163-167), `storeCleanupArtifact` with `providerId:'mock'`, `providerMeta:{mock:true}`, `costUsd:null` (:186-197), `CANDIDATE_EXISTS` negative (:241-253), originals untouched (:235-239).

### B.3 What Phase 10 must ADD (no production caller exists for ANY of: insertCleanupJob / setCleanupJobStatus / storeCleanupArtifact / recordCleanupReview / runCleaningInpaint / applyMaskEdit / createMaskDocument — rg-verified, tests only)

1. **An executor function** — the only missing wiring. Proposed minimal surface (coordinator decides):
```ts
interface TextRemovalParams {
  projectId: string; pageId: string;
  regionIds: string[];                 // scope 'region' ⇒ ≥1 (REGIONS_EMPTY_FOR_SCOPE, validation.ts:409-411)
  method: 'traditional' | 'cloud-inpainting';
  maskDocumentId?: string | null;      // null ⇒ derive raster from region geometry (bbox/polygon)
  maskVersion?: number | null;        // null ⇒ active version
  traditionalOp?: TraditionalOp;      // required when method='traditional'
  cloud?: { prompt?: string; budget: CleaningBudgetGuard; };
  overrideLocked?: boolean;           // THE explicit user action (maskEditor.ts:49 precedent)
  protectDocumentIds?: string[];      // run-time protection re-clip
}
async function runTextRemoval(
  db, projectDir, params, deps?: { registry?, usage?, ledger?, cloudInpaintAllowed?, signal? },
): Promise<{ job: CleanupJobRow; artifact: CleanupArtifactRow | null;
             failure?: { code: string; retryable: boolean } }>
```
Internal order (all primitives exist): insertCleanupJob(PENDING) → READY → RUNNING → load original (contained + re-hash) → load/derive mask raster → locked/protected gate → dispatch (`runTraditionalOp` or `runCleaningInpaint`) → dims guard → encode → `storeCleanupArtifact` (role 'clean') → CANDIDATE (optionally → REVIEW_REQUIRED). On classified failure → FAILED with `error` = code string (cleanup_jobs.error column exists, schema.sql:268).

2. **A contained original-bytes loader** — today `loadWandImage` (maskEditor.ts:195-211) is private and wand-specific; runtime.ts:455 reads uncontained (S5-002); `readContained` (cleaningInpaint.ts:134-146) is private and cloud-only. Phase 10 needs one public loader: `isPathInside` + absolute/relative dual resolution (maskEditor.ts:204 pattern) + `hashFile` re-verification, throwing a classified code (e.g. reuse `MASK_ORIGINAL_NOT_FOUND:<pageId>` shape, maskEditor.ts:203/:209).

3. **A public mask-raster loader** — `getMaskPreview` returns raw active bytes (feather soft alpha preserved, maskEditor.ts:515); the binary threshold (≥128, :167-169) lives in a private function. Phase 10 must decide: threshold at ≥128 (P07 next-op convention) or raw-alpha soft blend (what the traditional engine actually does — `applySolidFill` lerps by mask byte as weight, traditionalEngine.ts:191-199; `maskFromPng` returns raw alpha, maskOps.ts:323-328). This soft-vs-binary choice is a real semantic fork the coordinator must rule on.

4. **Region-geometry → raster derivation** (FR-T5-001 "bbox today; polygon when produced"): composable from `createMask`+`stampPolygon`/`stampRect` (maskOps.ts:91/:62) — but no composed function exists; the executor should build it (polygon if `≥3` vertices, else bbox rect — mirroring runtime.ts:461-462's precedence).

5. **Statuses after CANDIDATE:** `recordCleanupReview` requires the owning job at REVIEW_REQUIRED (cleanupStore.ts:589 + model.ts:24). The engine (or the review surface) must push CANDIDATE→REVIEW_REQUIRED before any review decision; the P05 smoke test did so (phase-05-reports.md:647) but the P08/P09 store-path tests STOP at CANDIDATE (cleaning-traditional-engine.test.ts:668; cleaning-inpaint-store-path.test.ts:223).

## C. LOCKED / PROTECTED — every enforcement point + the TOCTOU gap

**Enforcement points that exist today:**

| # | Point | file:line | Shape |
|---|---|---|---|
| 1 | DB column `regions.locked` (INTEGER 0/1) | schema.sql:46 | Writers: zenithAgent lock/unlock commands (zenithAgent.ts:154/:161); renderer via `page:update-state` → `upsertRegion` (ipc.ts:292; projectService.ts:471 `locked: r.locked?1:0`); upsertRegion CASE-1 never stomps a locked region's polygon (:455) |
| 2 | maskEditor locked policy | maskEditor.ts:343-350 | `throw new Error('MASK_REGION_LOCKED:<regionId>')` (:346-348); invert ALWAYS rejected (no override); restore allowed; every other op requires `opts.overrideLocked === true` (:348); shape `MaskEditOptions.overrideLocked?: boolean` (:49) — THE "explicit user action" precedent |
| 3 | Protection clip BEFORE persist | maskEditor.ts:429-432 | `combineMask(result, protect, 'subtract')` — caller-supplied `opts.protectDocumentId` (:47); protect raster = that doc's ACTIVE version, thresholded ≥128 (`loadDocumentBinary` :174-189 → `decodeBinaryRaster` :160-171); protected pixels are ZEROED in the persisted asset (combineMask subtract: source>0 ⇒ target=0, maskOps.ts:192) |
| 4 | Protect-doc direct-edit rationale | maskEditor.ts:444-454 | `MASK_PROTECT_RATIONALE_REQUIRED` for stroke/erase/expand/shrink/feather on kind='protect' |
| 5 | Legacy pipeline filters | runtime.ts:408 (`getRegions(...).filter(r=>!r.locked)` in cleanup), :344 (translation) | silent exclusion, no code |
| 6 | Store/validation | — | **NONE.** `insertCleanupJob` stubs RegionRef.locked=false (cleanupStore.ts:279-283) and persists only `region_ids`; `validateRegionRef` checks boolean shape only (validation.ts:279). No locked check anywhere in the store path |

**TOCTOU gap (must close):** a region can be locked AFTER a mask version was created but BEFORE a job runs — the persisted raster carries zero lock knowledge, and nothing at job/artifact time checks locks. Same for page state: `page:update-state` (ipc.ts:292-307) applies region payloads unvalidated, so `locked` can flip at any moment. Therefore **the engine cannot trust the persisted mask raster to honor locks** — it must re-read `regions.locked` at run time. Protection is *partially* baked in (if the editor caller passed a protect doc, protected pixels are already 0 in the asset), but the protect doc's raster is snapshot-at-edit-time too — if protection policy changed, the engine should re-clip against protect docs' CURRENT active versions.

**Options for engine-side enforcement (existing codes to reuse vs new):**
- **Reuse** `MASK_REGION_LOCKED:<regionId>` (maskEditor.ts:346) as the engine's throw-code — store-precedent throw style (adjudication 07-2), zero new vocabulary.
- **Reuse** the `overrideLocked?: boolean` param shape (maskEditor.ts:49) as the API-level "explicit user action"; require it to be literally `true` (strict `=== true`, as :348 does). For protect docs, reuse `rationale` (maskEditor.ts:51) if the engine ever edits them.
- **Re-clip option:** engine-side `combineMask(mask, protectDocActive, 'subtract')` before dispatch (mirrors maskEditor.ts:429-432) — belt-and-suspenders over the baked-in clip.
- If new codes are wanted, the house convention is `<MODULE>_<REASON>:<id>` (cf. `MASK_SOURCE_PAGE_MISMATCH:<src>:<dst>` :384) — e.g. `TEXT_REMOVAL_REGION_LOCKED:<regionId>`; but reuse is cheaper and the P07 precedent argues against vocabulary growth.

## D. UNDO / RE-EXECUTE — substrate support + design options

**What the substrate supports today:**
- **Frozen status machine with terminal exits** — model.ts:19-26; doctrine comment :17-18: *"الإعادة محتالة إلا بمهمة جديدة (عقيدة runtime: retry = job جديد)"* — **retry = a NEW job, by frozen design**. ACCEPTED/REJECTED/FAILED/CANCELLED have `[]` transitions (model.ts:25).
- **Write-once everywhere** — mask versions (`MASK_VERSION_EXISTS`, cleanupStore.ts:438), candidates (`CANDIDATE_EXISTS`, :499), accepted (`ACCEPTED_EXISTS`, :579 + one-live-accepted partial index schema.sql:298-299 + transactional supersede :572-575).
- **Rejected artifacts retained** as paid-inference evidence + QC record; re-review without re-payment; GC later (cleanup-data-model.md:79).
- **FR-T5-013 replay trio recordable now** — requirements-freeze.md:58 ("input hash + provider + params + outputs + cost + timestamps recorded"); the artifact row carries inputHash/providerId/providerMeta/costUsd (cleanupStore.ts:503-507); op detail rides `request`/`providerMeta` JSON (non-destructive-pipeline.md:57: "FR-T5-013's replay trio input-hash+params+output is therefore recordable today").
- **CleanupIntentEntity (P05) has NO re-executable field and NO params hash** — model.ts:84-93 (id, kind, region ref, method, tier, protectedAspects, notes, createdAt). Input identity lives in `InpaintingRequestEntity.idempotencyKey` = `` `${runId}:${pageId}:${regionId|'-'}` `` (model.ts:155) + `params: Record` (:153). A `cleanup:retry` command KIND exists (model.ts:211, payload :217 `{kind:'cleanup:retry'; jobId}`) — **unconsumed by anything**.
- **Validation invariants:** `validateCleanupJob(job, prevStatus?)` enforces `TRANSITION_ILLEGAL` (validation.ts:422-428); `IDEMPOTENCY_KEY_INVALID` code exists (:67) enforced in `validateInpaintingRequestEntity` (:516).
- **P07 precedent (mandated):** "CommandStack undo not integrated (restore is the mechanism)" — STAGE_05_PROGRESS.md:17 (row-07 Limitations). historyApply is a deliberate no-op (ipc.ts:471-477, decision D4-C01); `CleanupHistoryEntry` is type-level only (model.ts:230-231; P05 ledger: "history integration type-level"). Phase 10 must NOT integrate CommandStack/history.

**"Undoable and re-executable" at substrate level, concretely:** the page image NEVER changes during any of this (originals immutable, NFR-T5-001; accepted files live in a separate `accepted/` tree nothing consumes) — so "undo" never needs pixel rollback; it is purely a status/artifact-selection concern.

**Design options (coordinator decides):**

1. **Retry = new job (frozen doctrine, zero substrate change).** Re-run creates a fresh `cj` row; candidate path is per-jobId (`candidates/<jobId>/<pageId>.png`) so no `CANDIDATE_EXISTS` collision. Trade-offs: clean, provable, matches model.ts:17-18; **but** cloud retries re-pay — FR-T5-012 "retries never duplicate cost without user knowledge" ⇒ the engine must surface an estimate BEFORE dispatch (decideInpaint exists for exactly this, inpaintPolicy.ts:35-61); traditional retries are free + deterministic (NFR-T5-002: identical inputs+settings+engine version → identical bytes — P07 determinism double-run proven).
2. **Supersede-on-accept as the only "undo an acceptance".** There is NO un-accept primitive: `recordCleanupReview` throws `ILLEGAL_REVIEW_STATE` on an ACCEPTED artifact (:545-547). Undoing acceptance = accept a LATER job's candidate, which auto-supersedes the prior live accepted (:572-575). Trade-offs: no destructive state edits (house style), but rows grow unboundedly until the GC phase, and the UI must present "which accepted is live" via the `superseded_by IS NULL` predicate.
3. **Restore-as-byte-fork for masks (P07 mechanism) as the model for any "re-execute" that must not destroy history.** Mask restore forks version k as v(n+1) — old assets provably immutable, `paintedPx` forks with metadata (maskEditor.ts:410-424). A job-level analogue: re-execution writes a new candidate under a NEW job id referencing the same `maskVersionId` in `cleanup_artifacts.mask_version_id` (column exists, schema.sql:289) — replay provenance without touching history.

## E. CLOUD-PATH HONESTY — the exact refusal chain (method=cloud-inpainting)

Order is frozen in `executeCleaningInpaint` (cleaningInpaint.ts:189-407). With **no provider available** (all Tier-2 not-available per phase-09 ledger; mock seeded `enabled=0`, providerRegistry.ts:52-62 — and NO production source for consent: `deps.cloudInpaintAllowed ?? false` at :259; settings has no consent field, contracts/ipc.ts:121-131, `budgetUsd` defaults null, settingsService.ts:8):

1. **(أ) Budget value check** — non-finite/negative `estimatedCostUsd`/`spentUsd`, or invalid `perPageUsd` ⇒ `AiError('AI_BUDGET_EXCEEDED', 'قيم ميزانية غير صالحة…', retryable=false)` (:200-205). No usage row, no ledger row.
2. **(ب) Provider resolve** — `registry.resolveForCapability('inpainting')` returns null (nothing enabled) ⇒ `AiError('AI_CAPABILITY_MISSING', 'لا مزود ترميم مفعّل', false)` (:213-216). **This is what happens today with all Tier-2 not-available** — it fires BEFORE consent. No usage/ledger rows.
3. **(د) Consent gate (FR-T5-016, default-closed)** — non-mock provider resolved but `cloudInpaintAllowed()` not true ⇒ `recordBlocked()` (usage row `status:'blocked'`, :239-256) then `AiError('AI_CAPABILITY_MISSING', 'صلاحية الترميم السحابي غير مفعّلة — تتطلب تفعيلاً صريحاً (FR-T5-016)', false, providerId)` (:258-262).
4. **(هـ) Fail-closed budget (S5-003)** — real provider with `perPageUsd === null` ⇒ `AI_BUDGET_EXCEEDED 'لا سقف ميزانية مضبوط — الرفض الاحترازي (S5-003)'` + blocked (:266-270); cap consumed ⇒ `AI_BUDGET_EXCEEDED 'سقف الصفحة … مستهلك'` + blocked (:271-279).
5. **(و) Containment/bytes** — missing data+path ⇒ `AI_PROVIDER_ERROR 'BYTES_OR_PATH_REQUIRED'`; outside project root ⇒ `AI_PROVIDER_ERROR 'EGRESS_CONTAINMENT'`; read failure ⇒ `AI_PROVIDER_ERROR 'FILE_READ_FAILED'` (:134-146).
6. **(ز-ل) Ledger + single attempt** — ledger `pending` before send (:296-309); ONE attempt ever, no auto-retry on billable timeout (:323-338); failures classified by `classifyCallFailure` (:120-128): `/timeout/` ⇒ `AI_TIMEOUT` retryable=true; AbortError ⇒ `AI_CANCELLED` retryable=false; else `AI_NETWORK` retryable=true. Timeout settles `'settled-timeout-unsettled'` (billable hole documented, :11-14/:338). The failure is thrown AFTER settlement (:389-392). 12-code AiError union frozen (ai.ts:197-209).
7. **Mock exemption** — mock bypasses (د) and (هـ) (:223-231 `isMock`); result carries the mandatory `وهمي` warning (never stripped, :398-399).

**Engine mapping proposal (FAILED vs CANDIDATE):**
- `AI_CAPABILITY_MISSING` (no provider / no consent) ⇒ job **FAILED** (`error` carries the code+message; distinguishes setup vs consent) — no candidate, no `storeCleanupArtifact`.
- `AI_BUDGET_EXCEEDED` ⇒ **FAILED** (honest: no "blocked" status exists in the frozen machine; the alternative — leaving the job at READY — hides the refusal; FAILED + code is the honest surface. Coordinator may prefer a CANCELLED mapping; FAILED recommended).
- `AI_TIMEOUT` ⇒ **FAILED**, and the error string should preserve `settled-timeout-unsettled` semantics (possible charge — FR-T5-012).
- `AI_CANCELLED` (outer abort) ⇒ **CANCELLED** (RUNNING→CANCELLED is legal, model.ts:22) — the only non-FAILED mapping.
- `AI_NETWORK`/`AI_RATE_LIMITED`/other retryables ⇒ **FAILED** with `retryable` recorded in `error`/`providerMeta`; retry = new job (doctrine).
- Success ⇒ engine validates `result.width/height === targetWidth/Height` (explicitly the CALLER's job, cleaningInpaint.ts:400) — mismatch maps to review-issue kind `'wrong-dims'` (validation.ts:196, code `PROVIDER_DIMS_MISMATCH` :71) — then `storeCleanupArtifact` → **CANDIDATE**. Single-flight keys must be constructed per `(runId,pageId,regionId)` (contracts/cleaning.ts:65); ledger carries the first caller's `ledgerId` (P09 documented limitation).

## F. UV FLAGS + LOAD-BEARING CLAIMS

**UV flags (unverified/uncertain — honesty register):**
1. **UV-1:** No code was executed; all behavior claims derive from source reading and the phase ledgers. Test counts/batteries are cited from docs, not re-run.
2. **UV-2:** "All Tier-2 providers not-available" is from the phase-09 ledger + `providerCapabilities.ts` summary lines — I did not re-verify all 846 lines; more importantly, the app DB is runtime state: a user CAN enable a provider — the engine must probe `resolveForCapability` at call time, never assume.
3. **UV-3:** "Zero production callers" claims rest on symbol-name rg sweeps over `src/` (glob `!node_modules`); dynamic/indirect dispatch of the same functions cannot be fully excluded by static search.
4. **UV-4:** `original_path` is absolute for real imports (importService.ts:209-215; adjudication 07-8) — but project restore/backup (`projectRestore`, ipc.ts:251) may re-materialize a project at a different root; the engine must re-resolve and re-hash at run time, treating a missing file as a classified failure.
5. **UV-5:** The soft-vs-binary mask semantics fork (§B.3 item 3) is unresolved in the substrate: `maskFromPng` returns RAW alpha; the P07 pipeline thresholds ≥128; the traditional engine blends by alpha weight. I flag it; the coordinator must rule.
6. **UV-6:** `runtime.ts` cleanup step still egresses via `gateway.call('inpainting')` (runtime.ts:456-465) — i.e., "single-egress" (P09) is policy for NEW code, not yet an enforced invariant; two egress surfaces coexist today (gateway.ts:84 + cleaningInpaint.ts:167). Rewiring runtime.ts is out of Phase-10 scope (coordinator decides).
7. **UV-7:** `cleanup_jobs` has NO columns for `mask_document_id`/`candidate_artifact_id`/`accepted_artifact_id` even though the `CleanupJob` entity declares them (model.ts:244-246; schema.sql:255-274; mapCleanupJob :219-230 never reads them). The only job↔artifact linkage is child-side `cleanup_artifacts.job_id` (schema.sql:278). Any engine API returning "the job's candidate" must query artifacts by jobId, not the job row.

**Load-bearing claims (top 8):**
1. **No executor exists anywhere** — `insertCleanupJob`/`setCleanupJobStatus`/`storeCleanupArtifact`/`recordCleanupReview` (cleanupStore.ts:276/:353/:475/:533), `runCleaningInpaint` (cleaningInpaint.ts:167), and the whole maskEditor API (maskEditor.ts:288/:321) have zero production callers; tests are the sole drivers (rg-verified; §B.2 quotes both proof tests).
2. **`insertCleanupJob` does not verify `imageHash` against `pages.hash` or the file bytes** (cleanupStore.ts:307-316; phase-05-reports.md:651) — the engine must re-verify with `hashFile` (projectService.ts:828) at run time or the anchor is caller-asserted, not proven.
3. **Locked enforcement exists ONLY at mask-edit time** (maskEditor.ts:343-350, `MASK_REGION_LOCKED:<regionId>`); the store path has no lock check and the job row never snapshots locked (cleanupStore.ts:279-283) — the TOCTOU gap is real and engine-side re-checks are mandatory.
4. **Protection is caller-opt-in and baked at edit time** (`opts.protectDocumentId`, maskEditor.ts:47/:429-432; subtract zeroing per maskOps.ts:192); nothing auto-derives protect docs — bubbles write-dead (zero `INSERT INTO bubbles` in src; schema.sql:27-32), no face/artwork detection (P07 ledger limitation, STAGE_05_PROGRESS.md:17).
5. **Mask polarity is frozen: alpha 255 = modify** ('alpha255-repaint'; maskOps.ts:316-328; contracts/cleaning.ts:9-14); P07 binary threshold is ≥128 INCLUSIVE (maskEditor.ts:167-169); `maskFromPng` is raw-alpha — the soft/binary fork is an open ruling (UV-5).
6. **Accepted artifacts are write-once at `assets/cleanup/accepted/<pageId>/<artifactId>.png` with one-live-accepted enforced twice** (partial unique index schema.sql:298-299 + transactional supersede cleanupStore.ts:572-575) — and have zero consumers; page image resolution remains `original_path` + legacy `work/clean` overlay (runtime.ts:801-806; ipc.ts:573-578).
7. **Retry = new job is frozen doctrine** (model.ts:17-18, terminal `[]` transitions :25); write-once collisions are loud (`CANDIDATE_EXISTS` :499, `MASK_VERSION_EXISTS` :438, `ACCEPTED_EXISTS` :579); rejected artifacts retained for re-review without re-payment (cleanup-data-model.md:79).
8. **Cloud refusal order is budget-values → provider-resolve → consent → budget-cap** (cleaningInpaint.ts:200-279); with all Tier-2 not-available the call dies at (ب) `AI_CAPABILITY_MISSING 'لا مزود ترميم مفعّل'` before consent is even consulted; consent has no production source (`cloudInpaintAllowed ?? false` :259; no settings field, contracts/ipc.ts:121-131); mock is exempt from both gates (:223-231) and seeded disabled (providerRegistry.ts:52-62).

## GOLD — discrepancies & precision corrections vs the brief

1. **"polygon when produced"** — polygons are ALREADY produced today: detection writes a synthetic 24-vertex polygon derived from bbox (runtime.ts:268 → `deriveDetectionPolygon`, maskOps.ts:571), and it is nulled when the bbox is moved/resized (upsertRegion CASE-3, projectService.ts:460-463). So Phase 10 consumes bbox + (possibly synthetic) polygon + `NULL`-after-edit — three states, not two.
2. **OCR text:** YES, a Region can carry text — `ocr_results.source_text` per region (schema.sql:72-80; written at runtime.ts:305; latest by `created_at DESC LIMIT 1`, runtime.ts:347-349). Not required by FR-T5-001 but available for e.g. sfx/signature heuristics.
3. **"P09 landed the single-egress cloud orchestrator"** — landed, but the legacy pipeline step still egresses through the old gateway (`gateway.call('inpainting')`, runtime.ts:456-465; gateway.ts:84/:74). Single-egress is a policy for new code, not an enforced invariant (UV-6).
4. **"ImageVersionRef: page/image dims + lineage" anchoring** — true at model level (model.ts:50-57, MaskDocument.imageVersion :103), but the STORE persists only `image_hash/width/height` (schema.sql:211-222) and reconstructs the ref as `original`/v0 at validation time (cleanupStore.ts:377-380, :424-434). Lineages `'clean'/'repair'` are never produced; page version never advances past 0. `insertCleanupJob` validates against real page dims but not against `pages.hash` (claim 2).
5. **CleanupJob entity ↔ row mismatch** — `maskDocumentId/candidateArtifactId/acceptedArtifactId` (model.ts:244-246) are validated but NOT persisted (UV-7). The engine must not promise to read them back from a job row.
6. **Review-status prerequisite** — `recordCleanupReview` pushes the owning job to ACCEPTED/REJECTED via the frozen machine (cleanupStore.ts:589), which requires the job to already be at REVIEW_REQUIRED (model.ts:24); a review recorded while the job sits at CANDIDATE throws `ILLEGAL_TRANSITION`. The P08/P09 tests stop at CANDIDATE — the missing CANDIDATE→REVIEW_REQUIRED hop is part of Phase 10's surface decision.
7. **The P08 store-path brief attribution** — the traditional proof is `cleaning-traditional-engine.test.ts:619-684` (P08); the cloud twin is `cleaning-inpaint-store-path.test.ts:91-253` (P09). Both quoted in §B.2.
8. **IPC reality** — exactly ONE cleaning-adjacent channel exists: `mask:apply-strokes` (contracts/ipc.ts:79; handler ipc.ts:367-375, validator-first S5-011), and it targets the PINNED legacy `engineDispatch.applyMaskStrokes` whose raster is discarded (engineDispatch.ts:213-257; audit/data-flow.md:51). The P07 maskEditor has NO channel at all; history channels are list/push + the no-op apply (ipc.ts:449-477). Phase 10's consumers are tests now, renderer at Phase 16 (P07 precedent: "no new IPC channels" — STAGE_05_PROGRESS.md:17).

**Next actions for the coordinator:** (1) rule on the soft-vs-binary mask semantics fork (§F UV-5); (2) rule on FAILED-vs-CANCELLED mapping for budget refusals (§E); (3) decide who pushes CANDIDATE→REVIEW_REQUIRED (engine vs review surface); (4) pick the re-execution option (§D — the frozen doctrine already answers: new job); (5) confirm the engine re-verification duties (hash re-check + locked re-read + protection re-clip) as mandatory run-time steps. No pinned file needs touching: the engine composes `cleanupStore` + `maskEditor`-style loaders + `traditionalEngine` + `cleaningInpaint` from a new module, exactly as the P08 deferral register prescribed (phase-08-reports.md:144: "Inventing job creation now = wiring. Persister = integration tests" — Phase 10 is that wiring).

---
# I05 — ADVERSARIAL TRAP-HUNT REPORT · STAGE 5 / PHASE 10 (FR-T5-001 Text-Removal Engine, row 10)

**Repo:** fresh clone @ `f67703b`, branch `stage-5/ai-cleaning-redrawing` (verified: `git log --oneline -5`, working tree clean, no mutations performed — READ-ONLY honored).
**Method:** full reads of every file on the spec surface + measurements via `node -e` (sharp from the repo's `node_modules`, buffers in `/tmp` only). Every claim carries file:line or a command result. Unverifiable items flagged **UV**.

## PART 1 — NUMBERED FINDINGS

### Class 1 — MASK/DIMS MISMATCH

**A1-1 [HIGH] — Two divergent decode laws for the same persisted mask raster (soft vs binary).**
- *Scenario:* A mask document whose latest edit is `feather` (P07's flagship op) persists a raster with soft alpha ramp — r=1 realizes exactly `{25, 128, 230}` (P07 commit 68d85ed, proven so that 127 is unreachable). The same PNG is read by two consumers with **different laws**: `maskEditor` decodes **binary** α≥128→{0,255} (`src/main/services/cleaning/maskEditor.ts:168`, in `decodeBinaryRaster`), while the engine-side `maskFromPng` (`src/main/services/editor/maskOps.ts:323-328`) and `getMaskPreview` (`maskEditor.ts:505-517`, "no threshold — feather ramps pass as-is") return the **soft alpha verbatim**. The 25-band is dropped by one law and preserved by the other. A text-removal engine that fills through the soft values blends at α=25 (≈10% effect — residual ink); one that binarizes gets a hard mask edge (feather defeated). Residual-ink and outside-diff asserts produce *different results under the two laws on the same stored asset*.
- *Evidence:* maskEditor.ts:154-171 (threshold + anchor-dims assert), maskOps.ts:295-307 (`maskToPng` alpha=maskByte) + :316-328 (`maskFromPng` alpha-only read, no threshold).
- *Neutralization (spec):* freeze ONE engine-boundary decode law (recommend: binary ≥128-inclusive, matching P07's proven threshold), and state it in the row-10 contract: "the engine consumes the persisted raster through the ≥128 binarization, identical to the editor's decode." Assert both laws agree on the corpus.

**A1-2 [HIGH] — Cloud path silently RESIZES a wrong-dims mask (Stability), contradicting the traditional engine's frozen no-resize law.**
- *Scenario:* A mask raster whose dims ≠ image dims reaching the Stability adapter is *resized to image dims* with `antiAlias: 'passthrough'` (no re-threshold) — a distorted smooth grayscale mask is sent to the provider. The traditional engine's law 3 (`traditionalEngine.ts:50-64`) throws `TRADITIONAL_DIMS_MISMATCH` and "never guesses resize" — the cloud path guesses.
- *Evidence:* `providerCapabilities.ts:659` (`'stability-edit-inpaint': dimsMismatch: 'resize-to-image'`, `antiAlias: 'passthrough'` at :658); `inpaintingAdapters.ts:538-547` (resize branch + log only). The other four providers `reject` (:649, :668, :677, :686).
- *Neutralization:* the engine MUST pre-check `raster.dims == anchor.dims` loudly *before* `runCleaningInpaint` (never rely on the adapter's resize branch); spec adds "no silent mask resize on any path" and treats the Stability branch as a provider-internal last resort, logged.

**A1-3 [MEDIUM] — Empty/fully-outside-bbox mask is silently empty; `clipBoxToSource` never applied on this path.**
- *Scenario:* A region bbox outside image bounds (LLM/OCR hallucination) fed to `stampRect` clamps indices (`maskOps.ts:63-66`) and produces a **zero-painted mask with no error** (loop bounds empty). `clipBoxToSource` (`src/shared/cleaning/geometry.ts:350-354`) exists but has **zero callers** on any mask-generation path (grep: callers only in tests). An empty mask then flows into the engine: `countMaskPixels=0`, A4 gate early-bails (`maskOps.ts:372`), `fillFlatIfFlat` returns `filled:false` with a *clone* — nothing refuses.
- *Evidence:* maskOps.ts:62-70; geometry.ts:350-354; no refusal code anywhere for `paintedPx===0`.
- *Neutralization:* spec mandates: mask build must run `clipBoxToSource(region.bbox, pageW, pageH)`; result `null` OR `paintedPx===0` ⇒ job fails loudly with a classified code (e.g. `MASK_EMPTY:<regionId>`); all-255 mask (mask ⊋ region, from a sloppy full-canvas stroke) must also be asserted against the region bbox (who wins — spec: mask wins, but it must be *declared*, with outside-region-diff=0 computed against the mask, not the bbox).

**A1-4 [MEDIUM] — `assertImageSpace` (the "adapter-entry door") is called by ZERO production code; docs claim otherwise.**
- *Scenario:* The phase-06 doc (`docs/stage-05/masks/coordinate-system.md:52`, phase-06-reports.md:281) says it is "called as first line of `InpaintingAdapter.inpaint`" — **false in code**: grep of `inpaintingAdapters.ts` for `assertImageSpace|validateMaskGeometry` = 0 matches. The adapters do their own dims check (`inpaintingAdapters.ts:522-529`) but **never compare `imageHash` to the anchor, never validate page-space polygon bounds**. A cloud request whose `mask.imageHash` is stale/wrong sails through.
- *Evidence:* providerSpace.ts:473-492 (the door, hash+dims+page-space); callers: only `tests/unit/cleaning-provider-space.test.ts`.
- *Neutralization:* spec wires `assertImageSpace(spec, anchor)` (or equivalent hash equality) at engine dispatch; fix the doc drift.

### Class 2 — POLARITY & EDGES (measured)

**A2-1 [HIGH] — AA-edge survival at α≥128 leaves a *visible* halo that a luma<128 ink-definition cannot see.**
- *Scenario:* Real glyph edges (curves/diagonals — every real manga glyph) render with AA coverage 8–230 (of 255). A ≥128 threshold mask drops every sub-128 edge pixel from the mask; after a fill through that mask, those pixels keep partial ink — a visible gray halo. **A residual-ink assert defined as `luma<128 ≈ 0` PASSES while the image still shows the halo** (median dropped-pixel luma 192, darkest exactly 128.0). The assert as sketched ("residual-ink≈0 inside mask (band)") is satisfiable but toothless.
- *Measurements (below, Part 3):* 3px stroke, same sharp/SVG pipeline as `gen-corpus.mjs`: 768 AA-edge px; **46.1% survive ≥128, 53.9% dropped**; dropped-band luma: min 128.0, p5 136, median 192, p95 240; **99 px <160 (clearly visible), 258 px <200**.
- *Neutralization:* either (a) mask generator pre-thickens (`morphBox` expand r=1 — the op already exists, maskOps.ts:204) so the AA ring is *inside* the mask and residual is strictly ≈0; or (b) the assert defines a *perceptual* band (e.g., count(luma<200) ≤ 2% of mask perimeter px) and states it. The spec must choose and freeze it; do NOT ship "residual-ink≈0" without defining ink (see also A8-3).

**A2-2 [MEDIUM] — 127/128 knife-edge: 20 measured pixels sit in luma∈(127,128) — threshold wording must be frozen as ≥128 INCLUSIVE.**
- *Measurement:* 20 of 424 dropped-band pixels have non-integer luma in (127,128) — coverage in (127,128). `≥128` vs `>128` flips exactly these pixels' membership.
- *Neutralization:* inherit P07's proven law verbatim (≥128 inclusive, 127 unreachable by construction in P07's feather; here it's the natural-AA boundary) and pin by test.

### Class 3 — TRADITIONAL VERB CHOICE TRAPS

**A3-1 [CRITICAL] — `edge-blend` is DEGENERATE on the validated path: whole-image replacement, feather irrelevant.**
- *Scenario:* Engine emits `edge-blend {patch, featherRadius:3}` intending "soft-blend my 200×80 text region." The pure validator *requires* a full-surface patch (dims == base dims: `traditional.ts:296-315` `fullSurfaceIssue` — `PATCH_DIMS_INVALID@patch` otherwise). `blendEdges` (`traditionalEngine.ts:438-463`) then builds its mask from the patch rect **anchored at (0,0)**: `pw=min(patch.w, base.width)=W`, `ph=H` → mask=255 **everywhere** → after feather (all-255 stays ~255; only image-border rows dip, e.g. ~170 at r=1) the entire page is replaced by the patch (`lerp` at α≈255 = patch). featherRadius has **no localizing effect whatsoever**. The result fails outside-region-diff=0 catastrophically — the exact "invisible patch boundary" trap, inverted: the patch boundary is the *page* boundary.
- *Evidence:* traditional.ts:58 (`edge-blend` member), :296-315 (full-surface requirement); traditionalEngine.ts:438-463 (`blendEdges` mask construction), dispatcher :682-685.
- *Neutralization:* spec text must state: **the only local soft-blend verb is `masked-blend` with a caller-supplied region mask** (optionally engine-feathered); `edge-blend` is whole-canvas replacement by contract and is FORBIDDEN for region work. Pin with an adversarial corpus case (edge-blend on a sub-region must be rejected or produce whole-canvas identity-with-patch).

**A3-2 [HIGH] — The A4 flat-fill gate cannot fire on FULL-RECT region masks (the likely auto-mask for "remove all text in region").**
- *Scenario:* `analyzeFlatFill` samples background = pixels inside the painted-bbox ∧ **outside the mask** (`maskOps.ts:356-384`, the PL3-167 inversion fix). A full-rect region mask leaves **zero** such pixels → `<16 samples` early-bail (`maskOps.ts:388`) → `std=∞` → `isFlat=false`, `fillColor=null` (`fillFlatIfFlat` returns `filled:false`). **Measured simulation** (Part 3): full-rect mask → `{isFlat:false, fillColor:null, samples:0}`; text-stroke-shaped mask → `{isFlat:true, fillColor:#ffffff, std:0}`. So the adaptive gate only works with **shaped** masks; if phase 10's mask generator emits full-bbox masks, the flat fast-path is dead code and every flat bubble routes to cloud (which is NOT AVAILABLE) → honest FAILED for the *easy* case.
- *Evidence:* maskOps.ts:349-425 (esp. :372 `minX<0` bail, :388 `<16` bail); traditionalEngine.ts:541-579 (`decideFlatFill`/`fillFlatIfFlat`).
- *Neutralization:* spec: the auto-mask generator produces **glyph-shaped masks** (text strokes ±1px, e.g. from region polygon or a luma-thresholded glyph map), never full-rect, precisely so the A4 gate can sample between strokes. Full-rect masks allowed only as explicit user strokes, documented as "flat-fill cannot decide on these."

**A3-3 [HIGH] — Feather UNDERCUTS removal on thin masks (the twin of H05's A2-1).**
- *Scenario:* `masked-blend` with `featherRadius` feathers the mask *before* blending (`traditionalEngine.ts:359-374`). On a 2px-wide vertical-text mask, the *center* alpha after feather is far below 255 — the blend leaves most of the ink at the very pixels the mask exists to modify. **Measured** (Part 3, feather ported verbatim): r=3 → center α=67/255 → **73.7% residual ink at mask center**; r=1 → α=142 → **44.3% residual**; even a 6px-wide mask at r=3 → center α=168 → 34% residual. Also: nonzero support spreads **2r beyond the mask edge** (6px for r=3) — see A8-1.
- *Evidence:* traditionalEngine.ts:117-178 (`FEATHER_ITERATIONS=2`, `featherMaskAlpha`, boxBlur zero-extension); measurement below.
- *Neutralization:* spec law: "feather applies to the *boundary band only*; fill coverage at the mask core must remain full" — implement as: full-alpha fill first, then feather only the boundary (or clamp featherRadius ≤ mask-min-width/4 with loud refusal above). A corpus case with 1–2px vertical text must pin this.

**A3-4 [MEDIUM] — No parameter estimator exists for ANY verb: the "engine" half of the text-removal engine has zero substrate.**
- *Scenario:* `gradient-fill` needs `from/to/a/b` (`traditional.ts:55`) — nobody computes them from surroundings; `sampled-fill` needs a sample point (`:54`); `clone-stamp` needs `srcBox` (`:59`) — no auto-selector, no user-selection plumbing to jobs. The 10 verbs are *mechanisms*; the *policy* that derives parameters from the neighborhood is 100% unwritten. If the spec pretends the verbs alone are "the engine," flat backgrounds work only via the A4 gate (which needs shaped masks — A3-2), and gradient/clone never fire.
- *Evidence:* traditional.ts:52-62 (verb shapes); grep: no estimator anywhere (`analyzeFlatFill` is the only analyzer).
- *Neutralization:* row-10 spec must either (a) build the estimators (background-sampler for sampled-fill; least-squares axis fit for gradient-fill from rows above/below outside the mask; nearest-clean-strip search for clone-stamp srcBox), or (b) restrict the honest claim to what exists today (flat-only via A4) and route the rest to honest FAILED. See the capability table.

**A3-GOLD [CRITICAL — documented limitation, not a hidden one] — Pattern/texture/line-art/complex backgrounds: NO traditional verb can satisfy the asserts, and cloud is NOT AVAILABLE today.**
- *Evidence of exclusion by design:* `docs/stage-05/architecture/non-destructive-pipeline.md:98` ("Healing-class synthesis excluded by design … cloud territory per FR-T5-003 tiers; the traditional engine deliberately does not fake it"); `reference-analysis.md:83-85`; libvips binary probe: zero `vips_inpaint/vips_heal` (`phase-04-reports.md:1159`). Verb list (`traditional.ts:131-134`) contains no synthesis op: solid/sampled/gradient fills, color-correction, composite/patch pastes, clone-stamp (same-image copy), blends, crop.
- *Cloud today:* all 7 providers Tier-2 NOT AVAILABLE (commit f67703b message; `runCleaningInpaint` refuses at `cleaningInpaint.ts:213-216` — `AI_CAPABILITY_MISSING 'no enabled inpaint provider'`).
- *Neutralization:* row-10 must ship the honest capability matrix (Part 2) and route these tiers to **job FAILED with classified cause** (never a fabricated candidate). Hiding this row would be the phase-10 equivalent of hiding the mock shim.

### Class 4 — REGION TYPE TRAPS

**A4-1 [MEDIUM] — No thought-cloud mask primitive exists; the only derivation cuts through the scalloped border.**
- *Scenario:* A `thought` region's text-removal mask must exclude the thought-cloud border (row 11's bubble-cleanup owns border preservation, but removal inside must not eat it). Grep: zero thought-specific geometry anywhere (only type unions — `types.ts:12`, `intake.ts:94`, `ballon.ts:210`, `validation.ts:103-104`). The only bbox→shape primitive is `deriveDetectionPolygon` (`maskOps.ts:571-582`): a 24-vertex ellipse at 0.98·bbox-half-axes — for a thought cloud this **overlaps the scalloped border** (ellipse ⊃ border in the flat zones) → a fill through that mask paints the border. Border preservation on the removal path is unsolved.
- *Neutralization:* spec: thought regions take masks from `region.polygon` when detection produces one (the intake contract carries polygon — `types.ts:67`), else an inward-eroded bbox (erode ≥ border thickness + 2px), and the limitation is documented: "no scallop-aware mask generation in row 10."

**A4-2 [MEDIUM] — `small-text` is impossible on every path today; `signature` has no distinct defaults.**
- *Scenario:* small-text (few px tall): even with a stroke-shaped mask, background samples inside a tiny bbox are < 16 → A4 gate early-bail (`maskOps.ts:388`) → not-flat → cloud → NOT AVAILABLE → honest FAILED. The only escape is `sampled-fill` with an explicit external sample point — the estimator doesn't exist (A3-4). `signature` (artwork removal) has zero special-casing (grep: type unions only) — same engine, but the spec must decide whether signature defaults differ (e.g. always REVIEW_REQUIRED, never auto-accept) — nothing today.
- *Neutralization:* document as row-10 limitation + define signature policy (candidates-only regardless of tier — aligns with FR-T5-003 "candidates only").

**A4-3 [LOW] — `outside-bubble` (text on artwork) and vertical-text gradient axis: absence findings.**
- Outside-bubble = complex axis → A3-GOLD. Vertical text (tall thin bbox): gradient `a/b` axis must align with the *background* gradient, not the text axis; no code derives it (A3-4) — spec must state the rule and forbid axis guesswork (a vertical a→b on a horizontal background gradient = banding).

### Class 5 — LOCKED/PROTECTED TOCTOU

**A5-1 [HIGH] — Protection clip exists ONLY at mask-edit time; the persisted raster does NOT reflect protect docs created later.**
- *Scenario:* User paints a clean mask at t0 (protect clip subtracts the protect doc *then* — `maskEditor.ts:428-432`); at t1 the user expands the protect doc (or creates a new one). The stored clean mask still contains the newly-protected pixels. An engine that trusts the persisted raster paints over them at t2. No code re-clips at consume time (grep: `combineMask` callers = maskEditor only).
- *Evidence:* maskEditor.ts:428-432 (clip at edit), :457 (persist); no re-clip anywhere.
- *Neutralization:* spec law: "the engine re-clips the loaded mask against ALL live protect docs (kind='protect') for the page at dispatch time — the persisted raster is a starting point, never an authority."

**A5-2 [HIGH] — `regions.locked` is enforced ONLY in the mask editor and the legacy pipeline; NOTHING stops a CleanupJob from running on a locked region.**
- *Scenario:* `insertCleanupJob` (`cleanupStore.ts:276-335`) takes `regionIds` with **no locked check and no regions-table read** — the validation entity even hardcodes stubs `regionType:'dialogue', locked:false` (line 281) regardless of reality. Job dispatch on locked regions is unguarded. "Explicit user action" exists only as maskEditor's `overrideLocked` + `rationale` (`MaskEditOptions`, maskEditor.ts:342-350; `MASK_PROTECT_RATIONALE_REQUIRED` :443-454).
- *Evidence:* cleanupStore.ts:279-283 (stubs); maskEditor.ts:342-350 (the only locked enforcement); runtime.ts:408 (legacy pipeline filter). `MASK_REGION_LOCKED:<regionId>` (maskEditor.ts:346) is a throw-code convention — reusable for jobs (P07 adjudication 07-2 precedent: store-style codes, not new typed unions).
- *Neutralization:* spec: job dispatch re-reads `regions.locked` (and live protect docs — A5-1) at dispatch; locked region + no explicit override flag on the job ⇒ job fails loudly with `MASK_REGION_LOCKED:<regionId>` (or equivalent frozen code); "explicit user action" = a job-level `overrideLocked`/`rationale` mirroring maskEditor's.

**A5-3 [MEDIUM] — Region locked BETWEEN mask creation and job run: no re-check.** Same fix as A5-2 (dispatch-time re-read). The only current lock check happened at edit time.

### Class 6 — UNDO/RE-EXECUTE

**A6-1 [HIGH] — NO anchor guard for "mask anchored to version X but page now at version Y" — `reAnchorOnResize`/`reAnchorOnCrop` have ZERO production callers.**
- *Scenario:* the exact class-6 GOLD hunt. `geometry.ts:442`/`:457` define the re-anchor helpers; grep across `src/` = definitions only (callers are tests/helpers). No code compares `mask_documents.image_hash` with the current `pages.hash` at consume time. Mitigating facts (verified): `pages.hash` is never UPDATEd in-app (grep: only `status` updates — runtime.ts:733, projectService.ts:418), and all store anchors are hardcoded `original` v0 (`cleanupStore.ts:313, 425, 430`), so in-app drift cannot yet occur — **but** the original file on disk can be swapped externally (`original_path` absolute, maskEditor.ts:204 reads it directly with no hash re-verification). The guard is absent; the exposure is real-but-external today, and becomes internal the moment derived versions (clean lineage) exist.
- *Neutralization:* spec: at job dispatch, re-verify `sha256(current original) == mask_documents.image_hash` (loud classified mismatch ⇒ job FAILED `IMAGE_ANCHOR_STALE`); wire `assertImageSpace` (A1-4) for the cloud request. This is the row-10 version of FR-T5-006's "loud, never guess."

**A6-2 [MEDIUM] — Re-run semantics: terminal states cannot re-run ("retry = new job" — model.ts:17-18, :25 `ACCEPTED/REJECTED/FAILED/CANCELLED: []`); `storeCleanupArtifact` refuses same (jobId,pageId) via `existsSync` ⇒ `CANDIDATE_EXISTS` (`cleanupStore.ts:499`).**
- *Scenario:* re-run after CANDIDATE with the same job id → CANDIDATE_EXISTS forever; re-run while RUNNING → second `setCleanupJobStatus(RUNNING→CANDIDATE)` throws `ILLEGAL_TRANSITION` (`cleanupStore.ts:359`); two parallel jobs on the same region race LOUD (first storeCleanupArtifact wins; second throws) — no silent corruption, but the UX spec must define serialization (per-region queue or accept-the-throw). The `cleanup:retry` command kind (`model.ts:211-228`) has **no store function** — CommandStack undo is not integrated (P07 limitation register says so).
- *Neutralization:* spec freezes: re-execution = NEW job referencing the same mask version; undo = accept-supersede semantics already in `recordCleanupReview` (:570-575); parallel same-region jobs are refused at insert (or documented as last-writer-wins at review).

**A6-3 [MEDIUM] — Crash windows: disk-write before DB-insert with no wrapping transaction; no RUNNING-recovery anywhere.**
- *Scenario:* `storeCleanupArtifact`: `writeOnce(abs)` at :501, INSERT at :510-519, **no `db.transaction`** — crash between ⇒ orphan file + no row ⇒ every retry throws `CANDIDATE_EXISTS` (file exists, DB says nothing) — **job bricked permanently**. Same pattern in `insertMaskVersion`: `writeOnce` at :440 before tx :448-466 ⇒ crash bricks the mask version chain (`MASK_VERSION_EXISTS` at :438 on retry). Crash between `storeCleanupArtifact` and `setCleanupJobStatus(RUNNING→CANDIDATE)` ⇒ job **RUNNING forever with a candidate on disk** — grep: no recovery/orphan sweep exists anywhere in src/ (only SQLite WAL recovery at the DB layer).
- *Neutralization:* spec: (a) wrap insert+status in one transaction (or write file inside the tx with rollback-unlink); (b) a startup/retry reconciliation: RUNNING jobs with a candidate file ⇒ promote to CANDIDATE; RUNNING with none ⇒ FAILED `INTERRUPTED`; orphan files under `assets/cleanup/candidates/` with no row ⇒ re-attemptable after cleanup. This is P05 "loud negative paths" applied to phase 10.

### Class 7 — CLOUD ROUTING

**A7-1 [HIGH] — The legacy pipeline `cleanup` step still routes through `gateway.call('inpainting')`: old request shape, RETRIES, no consent gate, no ledger — and can land on legacy `mock.inpaint`.**
- *Scenario:* `pipeline/runtime.ts:401-483` (`case 'cleanup'`): builds the OLD `InpaintRequest` (image + `maskPolygon`, **no raster**, no `CleaningBudgetGuard`), calls `gateway.call('inpainting', …)` at :456-465. The gateway **retries** (`gateway.ts:113` `while (attempt < maxAttempts)`) — violating P09's one-attempt law; no `cloudInpaintAllowed` consent; no single-flight; no ledger; writes results outside the P05 store (work/clean + `layers` row :469-479). If a mock provider is resolved, it lands on **legacy `providers/mock.ts:59` `mock.inpaint`** — the exact routing P09 outlawed. If phase 10 wires the new engine into this step (or leaves it live beside the new one), two inpaint paths coexist.
- *Neutralization:* spec law (already P09's): all cloud text-removal goes through `runCleaningInpaint` only (`cleaningInpaint.ts:1` — "the only path for any cloud inpainting call"); the legacy `case 'cleanup'` step must be parked/deprecated in phase 10 or explicitly guarded; never register the new engine behind `gateway.call`.

**A7-2 [VERIFIED-GOOD] — Refusal chain is honest, fail-closed, and pre-egress.**
- Order (`cleaningInpaint.ts`): budget-values invalid ⇒ `AI_BUDGET_EXCEEDED` (:200-205) → `resolveForCapability('inpainting')` null ⇒ `AI_CAPABILITY_MISSING 'no enabled inpaint provider'` (:213-216) — the all-Tier-2-NOT-AVAILABLE refusal → consent default-closed ⇒ `AI_CAPABILITY_MISSING '…requires explicit activation (FR-T5-016)'` (:259-262) → **budget null fail-closed: `perPageUsd===null` ⇒ `AI_BUDGET_EXCEEDED 'no budget cap set — precautionary rejection (S5-003)'`** (:266-270) — all BEFORE bytes read (:284-285), ledger pending (:296), and the call (:334). Single-flight key = `budget.singleFlightKey` = `(runId, pageId, regionId)` (contracts/cleaning.ts:65); one attempt ever (:323-342). The engine must map these AiErrors to **job FAILED with the classified cause — never a candidate**; that mapping code does not exist yet (phase-10 work).

**A7-3 [MEDIUM] — Mock shim: sanctioned only via `createMockCleaningAdapter`; the mandatory وهمي warning must never be stripped; mock results must not become real candidates.**
- *Evidence:* `inpaintingAdapters.ts:766-831` — the cleaning mock is identity-transform with 9 axes `not-available` (:772) and mandatory warning `'mock result — mock provider does not actually clean (project rule §20/row 33)'` (:831); `isMock` bypasses consent AND budget (:259, :266 `if (!isMock)`); legacy `mock.inpaint` (`providers/mock.ts:59-62`) is a separate, still-existing route (see A7-1).
- *Neutralization:* spec: a job whose result carries the mock warning is stored as candidate ONLY with the warning propagated (or refused outright outside dev mode); assert the warning string in the corpus.

### Class 8 — CORPUS/ASSERT TRAPS

**A8-1 [HIGH] — Feather support is 2r, not r: an outside-diff assert with a r-px permitted ring FAILS on legitimate blends.**
- *Measurement* (Part 3): after `featherMaskAlpha` (2 iterations × box radius r), nonzero alpha extends **2r beyond the mask edge** (r=3 on a 2px mask: support 24..37 for mask 30..31 — 6px past each edge). "outside ∪(mask, feather) diff=0" must define feather-zone = **mask ⊕ 2·featherRadius per axis**, or the assert must compute the actual changed-pixel set. With the naive r-ring, blended pixels in (r, 2r] trip the assert on *correct* output.
- *Evidence:* traditionalEngine.ts:117-145 (`FEATHER_ITERATIONS=2`), boxBlur zero-extension :147-178.

**A8-2 [MEDIUM] — No exact-boundary helper exists for diff asserts; the half-open law lives only inside `stampRect`.**
- *Scenario:* `stampRect` implements half-open→inclusive (`maskOps.ts:62-70`: `x1 = ceil(x+w)-1`), the P06 law. There is no exported `changedRegion`/`outsideRegion` helper; `ArtifactKind 'diff'` (`model.ts:174`) has **zero producers** (grep: no residual/diff computation anywhere). Corpus asserts must adopt the same half-open convention or boundary rows/cols flip membership off-by-one.
- *Neutralization:* spec adds a pure boundary helper (mask ∪ feather-zone, half-open) shared by engine asserts and corpus harness.

**A8-3 [MEDIUM] — "Ink" is undefined; luma<128 misclassifies colored SFX.**
- *Scenario:* the corpus's own SFX is `#a33` stroke on `#ffe14d` starburst (gen-corpus.mjs:50). For color text, "dark pixels below luminance threshold" is wrong (mid-luma colors); per-channel distance from the *fill color* (or ΔE) is needed. Nothing in the repo defines ink (grep: zero). Per A2-1, even for black-on-white the luma<128 definition is toothless against the AA halo (median 192).
- *Neutralization:* spec freezes an ink predicate: e.g. `channel-distance(px, fillColor) > τ` with τ covering the AA band, plus the perceptual cap from A2-1; corpus pins it per category.

**A8-4 [MEDIUM] — Small-region gradient-continuity band must scale with region size.**
- No continuity assert exists today (absence). Variance of a 5px region is noise-dominated; the spec must scale the band (e.g., threshold ∝ 1/√(sampleCount)) and freeze the formula in the golden corpus.

**A8-5 [LOW] — Multi-region independence is decided by API shape: one candidate PNG per job.**
- `candidatePath(jobId, pageId)` (`cleanupStore.ts:138-140`) = **one candidate per (job, page)**; `CleanupJob` carries ONE `maskDocumentId` (entity `model.ts:244`) and the table has **no `mask_document_id` column** (schema.sql:255-273 — it would ride in `request` JSON). So a multi-region job produces a single fused candidate; per-region independence asserts must be computed *inside* the engine/corpus harness (per-region masks applied and measured separately), or the spec forces one job per region. Decide explicitly; a union-mask document makes per-region attribution unassertable from the store alone.

### Class 9 — DETERMINISM

**A9-1 [VERIFIED-GOOD] — All golden generators are font-free.**
- Scan of 7 scripts (`gen-corpus`, `gen-visual-golden`, `gen-geometry-golden`, `gen-traditional-golden`, `gen-inpaint-golden`, `l2-visual-evidence`, `visual-evidence`) for `<text|font-family|.font(|fillText|<tspan`: **0 matches each**. `gen-corpus.mjs` renders text as rects (lines 11-20). No GOLD trap here — the new categories 6–9/18–19 corpus must keep this law (rects for text; any `<text>` = font-dependent = non-deterministic = reject in review).

**A9-2 [VERIFIED-GOOD] — sharp 0.35.5 / libvips 8.18.7 tripwires exist.**
- `tests/unit/cleaning-traditional-offline.test.ts:92-97` and `cleaning-inpaint-offline.test.ts:190-194` pin the versions and demand golden regeneration on drift; golden JSONs carry `sharpVersion` (traditional-golden.json:4). Phase 10's corpus must add the same tripwire + pin the new generator's output hash.

**A9-3 [MEDIUM] — Cross-platform byte-identity is claimed ONLY for raw-math ops; corpus must assert over RAW RGBA, not PNG bytes.**
- `traditionalEngine.ts:10-14, 473-475`: sharp-routed ops are "byte-stable within a run; cross-platform not claimed." The P08 golden precedent already asserts "sha256 over RAW OUTPUT RGBA BYTES (pre-encode, cross-platform safe)" (traditional-golden.json `note`). The phase-10 corpus must do the same for candidates (CI runs Linux + Windows — the p23 Windows degradation history makes this live, not theoretical).

### Class 10 — STORE

**A10-1 [MEDIUM] — Project scoping is decoration: `getCleanupJob`/`listCleanupJobs` inject the `projectId` argument into returned rows without any SQL scoping.**
- *Scenario:* `getCleanupJob` = `SELECT * FROM cleanup_jobs WHERE id = ?` (`cleanupStore.ts:339`) then `mapCleanupJob(r, projectId)` (:219-230) — the row's `projectId` field is **taken from the argument, not the DB**; a caller passing a mismatched projectId gets rows *labeled* with the wrong project (audit/QC threads trusting `row.projectId` are lied to). `listCleanupJobs` filters by page_id only (:346). Containment fact (verified): each project has its own DB file (`projectService.ts:104-107`, `zenith.db` per project dir), so cross-project *data* access via one handle is structurally impossible — the defect is mislabeling/audit-integrity, not leakage.
- *Neutralization:* spec: scope the SQL (`WHERE id=? AND page_id IN (…project pages…)`) or assert `row.projectId === requested`; never trust the injected field.

**A10-2 [MEDIUM] — See A6-3 (transaction boundaries, RUNNING-recovery, bricked re-runs).** Plus: `CleanupArtifactRow.status` includes `'FAILED'` (`cleanupStore.ts:72`) but no code path ever sets artifact FAILED — only jobs fail; if the spec wants failed candidates recorded, it must add the path (or drop the dead union member honestly).

**A10-3 [VERIFIED-GOOD] — POSIX-relative paths + sha256 + write-once + originals untouched.**
- `candidatePath/acceptedPath/maskAssetPath` forward-slash relative (`cleanupStore.ts:131-143`); `sha256Hex(input.png)` at :484; `writeOnce` tmp+rename (:177-181); everything under `assets/`, never `originals/` (NFR-T5-001). Candidate paths keyed by (jobId, pageId) — immune to original-file moves.

## PART 2 — CLASS 3: HONEST TRADITIONAL CAPABILITY MATRIX (feeds the row-10 limitations register)

Verbs available (`traditional.ts:52-62`, frozen): solid-fill · sampled-fill · gradient-fill · color-correction · alpha-composite · edge-blend · clone-stamp · masked-blend · region-crop · patch. No healing/synthesis op exists (non-destructive-pipeline.md:98; libvips binary probe — phase-04-reports.md:1159). "Estimator" = code that derives verb parameters from the neighborhood — **none exists today** (A3-4).

| Background class (FR-T5-003 tier) | Verbs that can honestly act | What the engine can HONESTLY claim today | Verdict for row 10 |
|---|---|---|---|
| **FLAT / simple** (white bubble interior, flat panel, flat SFX starburst) | `solid-fill`/`sampled-fill` via `fillFlatIfFlat` (A4 gate → median bg color) | Near-perfect removal — **IFF the mask is glyph/stroke-shaped** (A3-2; full-rect masks kill the gate). AA halo residual (A2-1) unless mask pre-thickened. | ✅ CLAIM (conditions stated) |
| **GRADIENT (linear)** (corpus complex-bg is a diagonal linear gradient) | `gradient-fill` — needs `from/to/a/b` | **Nothing today** — no estimator (A3-4). Feasible with a least-squares axis fit from rows above/below outside the mask; then `masked-blend` for the composite. Radial/multi-axis: banding. | ⚠️ CLAIM ONLY IF estimator built; else honest FAILED |
| **PATTERN (screentone dots)** | `clone-stamp` (same-image copy) only — no verb synthesizes dot patterns | At best a clone from an adjacent same-phase tone strip; no phase matching exists → visible seam in general. Healing excluded by design. | ❌ NOT CLAIMABLE — document |
| **TEXTURE** | `clone-stamp` only | Same as pattern — ghosting/misalignment on non-periodic texture. | ❌ NOT CLAIMABLE — document |
| **LINE-ART (hatching/cross-hatch)** | `clone-stamp` only | Copies hatching but breaks line continuity — no selector aligns line phase. | ❌ NOT CLAIMABLE — document |
| **COMPLEX (outside-bubble text on artwork)** | none | Cloud territory by design — and cloud is **NOT AVAILABLE today** (A3-GOLD). | ❌ NOT CLAIMABLE — honest FAILED |
| **LARGE** | n/a for traditional (full-canvas ops); cloud tiling deferred to FR-T5-012 (adapters reject tiled requests — inpaintingAdapters.ts:564-571) | Traditional verbs are dims-agnostic (whole-canvas), so "large" only constrains cloud. | n/a |

**Bottom line for the register:** traditional can honestly claim **flat** (via A4 gate + shaped masks) and — only if phase 10 builds the estimators — **approximately-linear gradient**. Pattern/texture/line-art/complex are cloud territory by design and cloud is not available: these tiers must produce **job FAILED with classified cause**, never a candidate. `edge-blend` is whole-canvas replacement by contract (A3-1) — forbidden for region work. `color-correction` is not a removal verb.

## PART 3 — CLASS 2 MEASUREMENTS (commands + results; all in /tmp, repo untouched)

**Measurement 1 — AA-edge survival at α≥128 (3px stroke, `#111` on white, same sharp/SVG pipeline as gen-corpus.mjs; diagonal stroke + horizontal bar in a 400×200 SVG):**

Command (abridged; full script run via `node -e` in /tmp/i05):
```js
// render SVG → PNG → raw RGBA; coverage = 255 − luma; core=cov≥230; edge=8≤cov<230;
// surviving = edge px with cov≥128 (threshold mask); residual luma of dropped px
```
Results:
```
CORE (≥230 cov): 1941 px
AA-EDGE (8..230): 768 px
AA-edge SURVIVING ≥128: 354 (46.1%)
AA-edge DROPPED <128 : 414 (53.9%)
dropped band: darkest luma 128.0 · p5 136 · median 192 · p95 240 · mean 189.7
darker than luma<160 (clearly visible gray): 99 px
darker than luma<200 (faintly visible): 258 px
knife-edge: 20 px with luma∈(127,128) (non-integer) — ≥128 vs >128 flips exactly these
```
**Conclusion:** a ≥128 mask drops 53.9% of the AA ring; the dropped halo's darkest pixel is exactly luma 128 — so `ink := luma<128` makes residual-ink≈0 *pass* while a median-192, 99-px-clearly-visible halo remains. The residual-ink band must be perceptual (≤200 band with small allowed fraction) or the mask must pre-thicken (expand +1px) so the halo is filled.

**Measurement 2 — A4 flat-fill gate on full-rect vs stroke-shaped mask (ported verbatim from `analyzeFlatFill`, maskOps.ts:349-425):**
```
A) full-rect region mask (30..170):  { isFlat:false, fillColor:null, std:∞, samples:0 }   ← early-bail
B) text-stroke-shaped mask:          { isFlat:true,  fillColor:{255,255,255}, std:0, samples:1830 }
```
**Conclusion:** the flat fast-path exists **only** for shaped masks (A3-2).

**Measurement 3 — feather spread and alpha undercut (ported verbatim: `boxBlurAxis`/`featherMaskAlpha`, FEATHER_ITERATIONS=2; 2px-wide vertical text mask, 64×16):**
```
r=3: cross-section α: 25:16 26:25 27:35 28:46 29:56 30:67 31:67 32:56 33:46 34:35 35:25 36:16 37:5
     nonzero support 24..37 ⇒ spread = 6px = 2r beyond mask edge
     center α=67/255 ⇒ residual ink 73.7% at mask CENTER through a feathered blend
r=1: center α=142/255 ⇒ residual 44.3%; support 28..33
6px-wide mask, r=3: center α=168 ⇒ residual 34%
```
**Conclusions:** (a) permitted-change zone for outside-diff asserts = **mask ⊕ 2·featherRadius** (A8-1); (b) feather on thin masks undercuts removal at the core (A3-3) — feather must be boundary-band-only.

## PART 4 — UV FLAGS (unverifiable; honest unknowns)

- **UV-1:** Whether phase 10's planned corpus categories 6–9/18–19 exist anywhere as a numbered registry — no `categor*` matches in tests/ or docs; the numbering appears to be phase-10 planning vocabulary only. The corpus itself does not exist yet (verified: `tests/fixtures/corpus/golden.json` has only 3 pages, no categories).
- **UV-2:** Cross-platform byte-identity of sharp's SVG rasterizer (librsvg) used by corpus generation — deterministic for text-free SVGs *given the same librsvg build*; different prebuilt binaries across platforms are not byte-compared anywhere. Corpus must assert raw RGBA (A9-3) and keep the sharp-version tripwire (A9-2).
- **UV-3:** Whether any external process can replace `pages.original_path` files in production (the A6-1 exposure) — no in-app path updates `pages.hash` (verified by grep), but file-swap frequency outside the app is unverifiable from code.
- **UV-4:** The phase-06 doc's claim that `assertImageSpace` is "called as first line of `InpaintingAdapter.inpaint`" is false in current code (0 call sites — verified); whether any *planned* wiring (not yet written) will call it is unverifiable.
- **UV-5:** Provider-capability "Tier-2 all NOT AVAILABLE today" rests on the f67703b commit message + the registry refusal path; whether credentials exist in any user environment is unverifiable from the repo (by design).

## PART 5 — LOAD-BEARING CLAIMS (coordinator must re-verify personally)

1. **`edge-blend` on the validated path = whole-canvas replacement** (A3-1, CRITICAL): re-read `traditional.ts:296-315` (full-surface requirement) + `traditionalEngine.ts:438-463` (mask anchored at (0,0) covering the full canvas). Any spec sentence using edge-blend for region blending is wrong.
2. **`analyzeFlatFill` samples ¬mask ∧ inside painted-bbox, and early-bails <16 samples** (A3-2/A4-2): re-read `maskOps.ts:356-384` and `:388` — full-rect masks and tiny regions both kill the flat gate.
3. **The two mask-decode laws diverge** (A1-1): `maskEditor.ts:168` (binary ≥128) vs `maskOps.ts:323-328` + `maskEditor.ts:505-517` (soft verbatim) on the *same persisted PNG*.
4. **The AA-halo numbers** (A2-1): 46.1% survive / 53.9% dropped; dropped-band median luma 192, darkest exactly 128.0 — re-run Part 3 Measurement 1 (any sharp 0.35.5 install reproduces it; renderer AA profile may shift exact counts ±few %, the *conclusion* is renderer-robust).
5. **Feather support is 2r and undercuts thin-mask cores** (A3-3/A8-1): re-run Part 3 Measurement 3 — the port is verbatim from `traditionalEngine.ts:148-178`; center α 67@r=3 on a 2px mask.
6. **No re-anchor/anchor-staleness guard exists in production code** (A6-1): `geometry.ts:442/:457` have zero src/ callers; nothing re-verifies `image_hash` at consume time; `pages.hash` is never updated in-app (grep `UPDATE pages`).
7. **The legacy pipeline `cleanup` step still routes via `gateway.call('inpainting')` with retries and can hit legacy `mock.inpaint`** (A7-1): re-read `runtime.ts:401-483` + `gateway.ts:84-134` + `providers/mock.ts:59-62` — the P09 single-path law is enforced only on the new path.
8. **Store crash windows + no RUNNING recovery + projectId-as-decoration** (A6-3/A10-1): re-read `cleanupStore.ts:498-519` (no tx), `:337-341` + `:219-230` (unscoped SELECT, injected projectId), and confirm by grep that no RUNNING-recovery/orphan-sweep exists in src/.

## PART 6 — NEXT ACTIONS (for the phase-10 specifier)

1. Write the row-10 spec against these findings: (a) one decode law (≥128 binary) at the engine boundary; (b) `masked-blend` as the ONLY local blend verb, edge-blend banned for regions; (c) feather = boundary-band-only, permitted-zone = mask ⊕ 2r; (d) glyph-shaped auto-masks so the A4 gate can fire; (e) mask pre-thickening or a perceptual residual band (ink must be defined — per-channel distance, not bare luma).
2. Ship the capability matrix (Part 2) as the row-10 limitations register: flat = claimable; linear-gradient = only with estimators (build or refuse); pattern/texture/line-art/complex = honest FAILED (cloud territory, cloud not available) — never a fabricated candidate.
3. Add the missing guards as spec requirements: dispatch-time re-read of `regions.locked` + live protect-doc re-clip (A5-1/2/3); anchor hash re-verification (A6-1) + `assertImageSpace` wiring (A1-4); loud refusal for empty masks and out-of-bounds bboxes (A1-3).
4. Fix store-level spec: single-tx artifact+status, RUNNING-recovery reconciliation, orphan cleanup, projectId scoping in SQL (A6-3/A10-1); define re-execution = new job (pin A6-2) and per-region independence via engine-internal measurement (A8-5).
5. Park or guard the legacy `pipeline cleanup` step (A7-1) before wiring the new engine; assert the mock warning is never stripped (A7-3).
6. Corpus: rects-only text (no `<text>`/fonts — A9-1), raw-RGBA asserts (A9-3), sharp 0.35.5 tripwire (A9-2), scaled small-region variance bands (A8-4), half-open boundary helper (A8-2).

— **I05**, read-only, pre-implementation. No repo files modified; no installs; no git mutations; scratch work in `/tmp/i05` only.

---

# I06 — ENGINE EXECUTOR — REPORT CHANNEL LOST (subagent-infra context deadline); COORDINATOR RECOVERY VERIFICATION RECORD

I06's final report was never delivered (the Task-tool channel died on a context deadline after the agent had landed its files). In lieu of the lost report, the coordinator performed and recorded the following recovery verification pass (the P07/F03 precedent — the Main Agent performs the recovery verification when a panel member's channel fails):

**Files landed by I06 (inventory verified):** `src/shared/cleaning/textRemoval.ts` (451 L at landing) + `src/main/services/cleaning/textRemoval.ts` (1166 L at landing) + the single sanctioned additive edit to `cleanupStore.ts` (+17 L, `setCleanupJobError`). No other file touched (git status verified; pinned files byte-identical).

**Coordinator verification (in lieu of the report):**
1. Both modules read LINE-BY-LINE and checked ruling-by-ruling against adjudications 10-1..10-23: decode law ≥128 (10-2), dims laws + assertImageSpace (10-3), clipBoxToSource/MASK_EMPTY (10-4), ink Chebyshev>32 + dilate 1 (10-5), solid/gradient-fill only, no feather/edge-blend (10-6), ring-plane estimator + A4 color confirmation (10-7), thought erosion 4px (10-8), locked re-read + ALL-live-protect re-clip (10-9), contained read + sha256 anchor (10-10), one-region-per-job + re-execution=new-job (10-11), semantic refusals as auditable READY→FAILED jobs (10-12), cloud via runCleaningInpaint only with mock-warnings preserved (10-13/10-14), replay snapshot JSON in cleanup_jobs.request (10-23). ALL present and faithful.
2. Gates run by hand: `npm run typecheck` 0/0 · `npx eslint` on the new files 0/0 · full-repo lint 0 errors/213 warnings (baseline delta 0) · substrate tests (traditional-offline + traditional-engine + persistence-roundtrip) 24/24 green.
3. The functional probe was performed via the evidence generator's FIRST run (the coordinator ran `node scripts/text-removal-evidence.mjs`): the engine drove all 31 corpus regions — 30/31 perfect (residual 0 / outsideDiff 0 / maxErr ≤2 / det×2 ✓) and the run EXPOSED the TR-07 pattern-blindness defect, which the coordinator fixed centrally as adjudication 10-24 (patternGuardRejectFrac + interior structure guards) and re-proved by a second full evidence run (TR-07 needs-cloud ✓, 30 measured + 1 honest refusal).
4. Post-fix gates re-run: typecheck 0/0; lint 0/213 exact; I08/I09/I10 subsequently exercised the engine with 97 tests (61+19+17) all green, including 437 adversarial fuzz iterations with zero invariant violations — the strongest post-hoc verification any executor's work has received in this stage.

---
# I07 (Task 2-b) — EXECUTOR REPORT: CORPUS + METRICS + EVIDENCE — STAGE 5 / PHASE 10, row 10 (FR-T5-001)

## (A) Files landed (all NEW; zero edits to any pre-existing file)

| File | Lines | Status |
|---|---|---|
| `scripts/gen-text-removal-corpus.mjs` | 693 | **RUN** ✓ — corpus generated in working tree (not git-committed) |
| `tests/helpers/imageMetrics.ts` | 120 | Pure TS helper, no vitest/sharp imports (mirrors `geometryProbes.ts` style) |
| `scripts/text-removal-evidence.mjs` | 362 | **WRITTEN, NOT RUN** (per instructions — coordinator runs after integration) |
| `tests/fixtures/corpus/text-removal/` | 29 files | 28 PNG + `manifest.json` = **1,054,525 bytes (~1.01 MiB)** < 1.5 MB budget |

Fixture inventory (dirty/clean bytes, all 28 PNGs decode via sharp metadata probe ✓):
`tr-01` 34493/34115 · `tr-02` 35008/34353 · `tr-03` 55504/55224 (800×2400) · `tr-04` 24397/23716 · `tr-05` 59838/59600 · `tr-06` 25729/25613 · `tr-07` 35388/35015 · `tr-08` 26314/23421 · `tr-09` 26137/23421 · `tr-10` 63403/59600 · `tr-11` 26246/23421 · `tr-12` 28819/26973 · `tr-13` 43780/39706 · `tr-14` 33058/31769 · `manifest.json` 32272 B.

Dirty-page sha256 (also stamped in manifest + printed by generator): TR-01 `f1f83991…926e8bc` · TR-02 `dbb94a1b…78253b9` · TR-03 `b47bad8b…793aef8` · TR-04 `dd07e0dc…b293cbfb` · TR-05 `cdae1d0eb369c8676d9e31f2b9cbf9db8b07dbc5acb316c4e495059ded1286c3` · TR-06 `4ae2909d…7d4ba8` · TR-07 `3a1f0ed49e…28fc16a` · TR-08 `5fef5f5a…b1e107b` · TR-09 `0a03417e…1f2f5b1` · TR-10 `ac370f9b…359de289` · TR-11 `90cce9ea…ccc24fc` · TR-12 `cefbe5e9d6748d532532e66c1d2ea39effc5c151fc158fbad8655f9c89fe398b` · TR-13 `3fe5cf04…c846c4` · TR-14 `ec60c416…56a3c8d`.

## (B) Generator self-check table (all checks green; two-pass law enforced: every page rendered twice, byte-identical; ALL checks precede ANY write)

| Case | dims | diffOutside textRects | diffInside (ink px) | regions | route(s) |
|---|---|---|---|---|---|
| TR-01 | 900×1200 | **0** | 7536 | 1 | flat-fill |
| TR-02 | 900×1200 | **0** | 14328 | 1 | flat-fill |
| TR-03 | 800×2400 | **0** | 6816 | 1 | flat-fill |
| TR-04 | 900×1200 | **0** | 13944 | 1 | flat-fill |
| TR-05 | 900×1200 | **0** | 11076 | 1 | gradient-fill |
| TR-06 | 900×1200 | **0** | 1920 | 1 | flat-fill |
| TR-07 | 900×1200 | **0** | 6424 | 1 | **needs-cloud** |
| TR-08 | 900×1200 | **0** | 10424 | 1 | flat-fill |
| TR-09 | 900×1200 | **0** | 5705 | 1 | flat-fill |
| TR-10 | 900×1200 | **0** | 41275 | 1 | gradient-fill |
| TR-11 | 900×1200 | **0** | 37488 | 1 (16 bars) | flat-fill |
| TR-12 | 900×1200 | **0** | 16332 | 1 (7 bars) | flat-fill |
| TR-13 | 900×1200 | **0** | 38288 | **5** (disjoint ✓) | flat-fill ×5 |
| TR-14 | 900×1200 | **0** | 22584 | **14** (disjoint ✓) | flat-fill ×14 |

31 regions total; regionIds `TR-XX:r<N>`; TR-14 r1–r12 = `small-text` (2-bar, lineH=9 → **exactly 4px bars**, e.g. textRects `[[108,150,74,4],[118,159,54,4]]` — the `max(4,…)` floor is load-bearing and pinned), r13 `dialogue`, r14 `narration`. Structural asserts also enforce: pad ≥8px every side, ring(2px)-extended bbox inside container (ellipse corner test / box interior), bbox ≥2px from page edge, pairwise bbox disjointness for multi-region cases, PNG dims = manifest, byteLength>0, disk sha = stamped sha. **Idempotency proven: re-ran the generator — manifest byte-identical, all sha256 stable.**

## (C) Gate numbers

1. **`node scripts/gen-text-removal-corpus.mjs`** — PASS (14/14 cases, exit 0). Note: the FIRST run **refused** (exit 1, zero files written) — the clean-pair check caught 6–17 px of SFX stroke leaking outside the naive ±strokeW/2 cover at the starburst's acute vertices (SVG miter joins extend to `(w/2)/cos(ψ/2)`); fixed with exact miter-tip math capped at 2×strokeW (miterlimit-4 fallback). The two-pass/refuse law did its job on its first live fire.
2. **`npm run typecheck`** — 0 errors / 0 errors (both projects). **Honest caveat:** `tests/helpers/*.ts` is NOT in either tsconfig `include` (node: `src/main`, `src/shared`, `tests/unit`, `tests/integration`; web: `src/renderer`, `src/shared`, `tests/ui`) — `imageMetrics.ts` is type-checked only transitively once a test imports it (as `context.ts`/`geometryProbes.ts` are). I verified it **standalone with identical strict flags** (`--strict --noUncheckedIndexedAccess --noUnusedLocals --noUnusedParameters …`): **0 errors**.
3. **`npx eslint` on all 3 files** — **0 errors, 0 warnings** (exit 0). `.mjs` files ARE in eslint scope (flat config has no `files` filter).
4. **Corpus sanity** — 29 files ✓ (28 PNG + manifest.json); total 1,054,525 B; every PNG decodes (sharp metadata probe, all `format=png` with correct dims); sha256 list above and stamped in manifest (disk==manifest verified for all 14 cases).
5. **`git status`** — only my new files (`scripts/gen-text-removal-corpus.mjs`, `scripts/text-removal-evidence.mjs`, `tests/helpers/imageMetrics.ts`, `tests/fixtures/corpus/text-removal/`) **plus I06's parallel files that landed mid-task** (`?? src/main/services/cleaning/textRemoval.ts`, `?? src/shared/cleaning/textRemoval.ts`, `M src/main/services/cleaning/cleanupStore.ts`) — **not touched by me**. Legacy (`scripts/gen-corpus.mjs`, `tests/fixtures/corpus/{manga-flat,complex-bg,webtoon-tall}.png`, `golden.json`): `git diff` = 0 → **byte-identical** ✓.

## (D) Deviations from frozen schemas: **ZERO** (manifest/evidence/helper signatures byte-faithful, key order included). Design decisions within schema freedom + two post-landing API corrections:

1. **`polygon: null` for all 31 regions** (schema-permitted). Rationale (documented in generator header): the starbursts' `#a33` stroke straddles the path; a polygon zone would put the engine's entire 2px sample-ring on the dark stroke → poisoned fill. bbox + ≥8px padding keeps the ring (engine `TEXT_REMOVAL_BOUNDS.ringPx = 2`, confirmed) on true background. Starburst geometry is preserved exactly in `textRects` (miter-inclusive cover).
2. **I06's engine landed mid-task; I verified my frozen-API assumptions read-only and fixed 2 mismatches in the evidence script:** (a) `runTextRemovalCore` is **async** → eval now `await`s it (`text-removal-evidence.mjs:159-160`); (b) `TEXT_REMOVAL_ENGINE_VERSION` is exported from the **contract** `src/shared/cleaning/textRemoval.ts` (=1, a number), not re-exported by the engine file → eval imports it from `CONTRACT_URL` (`:205`), mirroring `gen-traditional-golden.mjs:32-33`. Confirmed matches: `RegionGeometryInput.bbox: BBox {x,y,w,h}` ✓, `TextRemovalCoreInput {image, zone, fillMode, regionType}` ✓, needs-cloud returns `out = clone(image)` ✓, manifest asserts `residualTol:8`/`gradientResidualMaxFrac:0.005` mirror the engine's own `TEXT_REMOVAL_BOUNDS` (contract :53).
3. **Evidence-gate readings beyond the literal two refusal conditions** (documented in header, all stricter-never-looser): gradient regions gate on `residualCount/zonePx > gradientResidualMaxFrac` (the gradient's manifest band); a flat/gradient-expected region that the engine routes to needs-cloud **refuses** (prevents a refuses-everything engine producing vacuous green evidence). Route mismatches otherwise record honestly (`route` = actual) + loud warnings.
4. **sharp pipeline bug found & fixed pre-emptively:** `composite().resize()` in one pipeline fails (sharp resizes the base *before* compositing) — triptych composes at full size then downscales ×0.5 `nearest` in a second pipeline (verified at real dims: 2716×1200 → 1358×600).

## (E) UV flags (honesty)

- **UV-1:** The evidence script has never executed end-to-end (per orders). Mitigations done: `node --check` on the script **and** on the extracted eval body; tsx-eval mechanics double-pass-verified against a live repo module in /tmp; triptych pipeline verified with real 900×1200 panels. First coordinator run may still surface environment issues (e.g. tsx eval loading the engine's transitive imports incl. `better-sqlite3`).
- **UV-2:** Cross-platform PNG byte-stability is NOT claimed (manifest stamps file sha256 as the frozen schema mandates — reference §5 / `gen-traditional-golden` NOTE lineage). Regeneration on a different platform may shift sha256s; within-platform regeneration is bit-identical (proven).
- **UV-3:** Flat-route expectations for tinted/caption regions (TR-06, TR-13:r4) assume the engine's ring estimator classifies the uniform `#f6efe0` box interior as flat — expected, but it's I06's classifier; a divergence shows as a route warning + measurements, not schema breakage.
- **UV-4:** "Its manifest band" for gradient regions read as the frac band (judgment call, documented in header).
- **UV-5:** TR-02 "bars near bubble edge" is bounded by the frozen `bubble()` formula (block centered); realized with a snug rx200/ry135 ellipse — ring-extended region corners verified strictly inside (f≈0.88 < 1).
- **UV-6:** `docs/stage-05/cleaning/` did not exist; the evidence script `mkdirSync`s `evidence/` at run time — nothing created there now (script unrun, as ordered).

## (F) LOAD-BEARING CLAIMS for coordinator re-verification

1. `scripts/gen-text-removal-corpus.mjs:607-609` — clean-pair gate: `outside === 0` AND `inside > 0` per case, checked on decoded RGBA before any write (this exact check caught the miter leak).
2. `scripts/gen-text-removal-corpus.mjs:144-188` (`strokedPathCover`, key line `:174`) — miter-tip cover math `(w/2)/cos(ψ/2)` capped `2×strokeW`; if wrong, SFX textRects under-cover and the clean-pair check refuses.
3. `scripts/text-removal-evidence.mjs:159-160` — `await ENGINE.runTextRemovalCore(...)` ×2 per region (async core — verified against landed engine `textRemoval.ts:359`).
4. `scripts/text-removal-evidence.mjs:205` — `TEXT_REMOVAL_ENGINE_VERSION` imported from `CONTRACT_URL` (contract `src/shared/cleaning/textRemoval.ts:20`; the engine file does **not** re-export it).
5. `scripts/text-removal-evidence.mjs:232-262` — integrity gate (outsideDiff>0; flat band; gradient frac band; refusal-of-expected-fill refuses).
6. `scripts/text-removal-evidence.mjs:292-305` — two-pipeline triptych (composite full-size → resize ×0.5 nearest when totalW>2000).
7. `tests/helpers/imageMetrics.ts:63-118` — frozen signatures; `countOutsideDiff` = exact 4-channel compare where `mask===0`; all functions validate lengths and throw.
8. `src/shared/cleaning/textRemoval.ts:51-53` (I06's, read-only) — `TEXT_REMOVAL_BOUNDS.ringPx=2, residualTol=8, gradientResidualMaxFrac=0.005`: the corpus padding law (≥8px) and manifest asserts are aligned to these exact engine constants.

**Next actions for coordinator:** run `node scripts/text-removal-evidence.mjs` after I06 integration (it self-verifies corpus sha256 chain, gates integrity, writes `docs/stage-05/cleaning/evidence/TR-01..14.png + evidence.json`); then I08's regression tests consume `manifest.json` + `tests/helpers/imageMetrics.ts`.

---

# I08 FINAL REPORT — TEXT REMOVAL ENGINE TESTS (STAGE 5 / PHASE 10, FR-T5-001, row 10)

## (A) Deliverables — exactly two NEW files, zero existing files modified

| File | Lines | Tests | Coverage |
|---|---|---|---|
| `tests/unit/cleaning-text-removal-contract.test.ts` | 469 | **27 its** / 5 describes | bounds freeze (2), ten issue codes (10), deterministic order (1), flat/gradient recovery (6), unreliable+degenerate (7), determinism (1) |
| `tests/unit/cleaning-text-removal-engine-offline.test.ts` | 748 | **34 its** / 8 describes + file-level strangler | dims law (4), flat route incl. inkTau boundary + A4 fallback (3), gradient route (1), both 10-24 guards + trust-ring (5), zone mode (2), needs-cloud contract (2), buildZoneMaskFromGeometry incl. 8-type `it.each` (13), sha256 determinism (1), zero-network (3) |

All fixtures were pre-validated against the live engine via throwaway probes (deleted from `tests/tmp/` before gates). English test names, vitest-only imports + node builtins, no new dependencies, 90000 timeouts on every core/sharp it, pure `Uint8Array` builders (no PNG codec anywhere).

## (B) Gate numbers

- **vitest** (both files): `2 files passed, 61/61 tests passed, 0 failed` (27 + 34).
- **typecheck** (`npm run typecheck`, dual tsconfig node+web): **0 errors / 0 warnings**.
- **eslint** (both files): **0 errors, 0 warnings**. Repo-wide baseline re-measured: **213 problems (0 errors, 213 warnings) — unchanged** (all pre-existing `no-explicit-any` elsewhere).
- Interference check: co-run with `cleaning-traditional-*` siblings → 103/103 green.

## (C) Findings — no spec violations, no engine bugs (0 failing tests, 0 skips)

Four documented-behavior notes (all pinned intentionally, none contradicting the rulings):
1. **Pattern-guard discriminator is not publicly observable**: needs-cloud results are shape-identical whether the unreliable gate or the 10-24 pattern guard fires. My test reconstructs the ring (the header-documented `erode(ringPx)`+XOR construction) and asserts the plane is **reliable** (`ok=true, kind=flat, rejectedFrac 0.162 ∈ [0.05, 0.4]`) — proving needs-cloud comes specifically from ruling 10-24. Measured ring rejection 77/476 = **0.1618** (TR-07 live measurement: 0.139 — same signature).
2. **Exact-50% frac-gate fixture is mathematically impossible with a flat pass-1 plane**: with equal clean/outlier counts the pass-1 mean sits midway, so both groups share one Chebyshev residual. The gate is still pinned via 21-of-51 rejected (0.412 > 0.4) with 30 survivors ≥ 16 — the frac gate firing *alone*. Fixture-design note, not a defect.
3. **`null` = absent for every optional field** in `validateTextRemovalParams` (including `cloudBudget: null` and `requestMeta: null` — both legal). Matches the documented "checked whenever present" semantics; pinned as acceptances.
4. **Zone-mode fill color always comes from the ring-median fallback** for rect zones (analyzeFlatFill sees zero bbox-background samples) — pinned via ring=250 vs interior=240: `fillColor == 250`, and the whole zone (incl. untouched 240 background px) becomes 250. Also: the trust-ring (<16 visible bg px) path is only reachable when the visible background is entirely clean ring pixels — structurally provable for ink mode (fillMask ⊆ dilate(ink)∧zone cannot cover the depth-0 zone border without ≥5% ring rejections); pinned via a 7×3 zone whose single outlier is 1/21 = 0.0476 < 0.05.

## (D) UV flags
- `expect(maxDev).toBe(1)` (gradient deviation) and `toBeCloseTo(0.162, 2)` / `sampleCount 399` (dotted ring) are **measured pins** of deterministic synthetic fixtures, not spec constants (the spec bounds — ≤2/channel, ≥0.05 — are asserted independently). Gradient `from/to` = 78/128 pins `Math.round` half-up of 77.5/127.75 (frozen formulas). The sharp/libvips tripwire (0.35.5/8.18.7) fires before any of these could drift silently.
- Lifecycle/DB/cloud-dispatch paths (`runTextRemoval` full cycle) are outside my mandate — other agents' integration files cover them.

## (E) LOAD-BEARING CLAIMS (top 8)
1. **All 15 `TEXT_REMOVAL_BOUNDS` values + `TEXT_REMOVAL_ENGINE_VERSION === 1` pinned literally** — any bound drift fails the contract file outright.
2. **All 10 issue codes triggered on their exact fields + 13 two-violation combos** proving the deterministic order (container → projectId/pageId → method → zone ambiguity/absence → regionId/maskDocumentId → maskVersion → overrideLocked → protectDocumentIds → cloudPrompt/cloudBudget → requestMeta), incl. the `ZONE_AMBIGUOUS@maskDocumentId` / `ZONE_ABSENT@regionId` convention and the requestMeta value-type law.
3. **fitBackgroundPlane math pinned hand-computably**: flat recovery; β=0.05 with exact α-translation at every sample; diagonal recovery; 2-pass outlier rejection (α stays 240, not dragged to 211.3); both reliability gates + the **0.4-exact IEEE boundary** (power-of-two fixture); residual gate (chessboard residual exactly 40 > 4); degenerate axes (constant-x, constant-y, collinear y=x — deterministic axis keep); **flatSpanTau boundary exact** (span 4.0 → flat, 5.0 → gradient via β = 0.25/0.3125 exact).
4. **Dims law**: 4 throw variants with exact classified messages (`MASK_DIMS_MISMATCH:7x6vs8x6`, `zone.data=47,expected=48`, `image.rgba=100,expected=192`, `MASK_EMPTY:zone`) — no silent resize.
5. **Flat/gradient routes byte-exact**: byte-identity outside fillMask on all 4 channels; fillMask ⊆ zone; exactly-1px dilation ((30,39) in / (30,38) out); **inkTau strict-> boundary** (distance 32 NOT ink, 33 IS); gradient out within ≤2 (measured 1) of the reconstructed plane c=60+0.5x+0.25y.
6. **Both 10-24 guards pinned with the reliability discriminator** (pattern: plane ok+flat, rejectedFrac 0.162 ≥ 0.05 → needs-cloud in BOTH fill modes; interior: flat std ≈11.2 > 10 and gradient mean residual ≈11 > 8 → needs-cloud), **plus the trust-ring law** (visible bg 12 px < 16 → tiny zone still flat-fills, affectedPx 9).
7. **Zone mode = user-mask authority**: whole 40×30 zone filled with ring-median 250 (background px 240→250 included), affectedPx = 1200 = zone px, no ink re-detection, no interior guard — yet the pattern guard still applies.
8. **Zero network, provably**: `globalThis.fetch` strangled for the entire file (every it ran under it), zero-fetch source scan on both `textRemoval.ts` sources, sharp/libvips tripwire, closing armed-strangler assertion — with sha256 double-run determinism across flat, gradient and needs-cloud paths.

---

# I09 FINAL REPORT — store-path integration + golden (Task 3-b, FR-T5-001 row 10)

## (A) Files + line counts + test counts (exactly 3 NEW files + 1 generated fixture; ZERO existing files modified — `git status` clean apart from the pre-landed Phase-10 tree)

| File | Lines | Tests |
|---|---|---|
| `tests/integration/cleaning-text-removal-store-path.test.ts` | 657 | **14 its** (12 required scenarios; cloud split into 3 its) |
| `scripts/gen-text-removal-golden.mjs` | 379 | n/a (generator, RUN — two-pass) |
| `tests/integration/cleaning-text-removal-golden.test.ts` | 339 | **5 its** |
| `tests/fixtures/cleaning/text-removal-golden.json` (generator output) | 394 (12,381 bytes) | n/a |

Store-path coverage: region happy path (CANDIDATE/flat-fill, artifact row, on-disk decode at page dims, request replay snapshot incl. `bounds`+`engineVersion`, originals sha) · TR-07 honest refusal (no artifact, error column) · locked+override · TOCTOU lock race · ANCHOR_STALE (tampered pages.hash, restored after) · mask-doc zone mode (affectedPx == painted px, maskVersionId == active version) · NO_INK · cloud: no-provider AI_CAPABILITY_MISSING / no-deps throw before job row (count asserted unchanged) / mock echo (identity bytes, `mock:true`, وهمي warning **verbatim**, ledger `cj:<jobId>` + singleFlightKey, usage ok) · re-execution = 2 jobs 2 dirs · review flow (2 accepts → supersede + accepted/ disk copy) · protect re-clip (affectedPx shrinks, protected ink byte-identical, zero divergent fill) · strangler armed + both originals untouched at the end.

## (B) Gate numbers
- `npx vitest run tests/integration/cleaning-text-removal-store-path.test.ts tests/integration/cleaning-text-removal-golden.test.ts` → **2 files, 19/19 GREEN** (944 ms / 4.8 s).
- `npm run typecheck` → **exit 0, 0 errors** (both tsconfigs; one initial TS6133 unused-fn + one TS2322 Uint8Array-generic fixed in my own files pre-gate).
- `npx eslint <my 3 files>` → **0 errors / 0 warnings** (exit 0).
- Full repo `npx eslint .` → **213 problems (0 errors, 213 warnings) — baseline exactly unchanged**.
- Bonus honesty run: **full suite 131 files, 1849 passed + 1 inherited skip** — zero collateral damage. [Coordinator's note: this mid-run number was a write-race artifact — I08's files were still landing; the authoritative centrally re-measured numbers are 131/1899+1 before I10 and 132/1916+1 after.]

## (C) Golden fixture stats
- **31 regions / 14 cases**: `flat-fill` **28** · `gradient-fill` **2** · `needs-cloud` **1** — `deterministic:true` 31/31.
- Measurements: `residualCount` **0** for every fill region (flat band 0 exact; gradient frac 0 ≤ 0.005); `outsideDiffCount` **0 EXACT everywhere**; `maxChannelErr` ≤ **2** for fill routes (TR-05/TR-10 = 2, rest 0); TR-07 (refusal): affectedPx 0, residualCount **6424**, maxChannelErr **215** *inside the zone* — the ink provably remains.
- Fixture byte size **12,381 bytes**; live pins: engine=1, traditional=1, corpus v1, sharp 0.35.5, vips 8.18.7.

## (D) Findings (engine contradictions = gold)
- **NO engine bugs.** Every spec'd behavior reproduced exactly on first run (all 19 tests green first attempt; generator integrity gate passed first run).
- Non-bug curiosity worth archiving: **TR-08/TR-09/TR-11 share the identical `outRgbaSha256` (`90e651c5…`)** — verified legitimate: all three pages are pure flat background (#c8c8c8) + ink-only (no structure), so a perfect flat-fill converges each to the *same* uniform image (their clean references are byte-identical uniform pages). The golden thereby pins perfect convergence, not a hashing artifact.
- TR-07 golden pin is two-sided: `outRgbaSha256 == sha256(dirty raw RGBA)` (refusal **never alters the image**) **and** residual 6424/err 215 inside the zone (the refusal is a real refusal, not a silent wipe).
- Infra lesson honored and re-proven: `TSX_TSCONFIG_PATH` env var works (each eval pass ~4 s); the `--tsconfig` CLI flag was not touched (documented hang).

## (E) UV flags
1. Store-path suite uses **declaration-order sequencing** (house pattern from `cleaning-inpaint-store-path.test.ts`); the no-provider cloud test was made order-independent by explicitly disabling the mock (shared `appDb`).
2. **Protect test is deliberately placed after re-execution/review** — protect docs are page-scoped and would clip subsequent traditional runs; ordering documented in the test header.
3. Golden **chains regions on the evolved image** (mirror of `text-removal-evidence.mjs`); generator and consumer mirror each other literally — any future change to chaining requires regenerating both together.
4. TR-07's 6424/215 are *certification of refusal*, not a band violation — manifest asserts are null for the cloud case; bands apply to flat/gradient only.

## (F) LOAD-BEARING CLAIMS
1. **19/19 tests green** on the two new files (14 store-path + 5 golden), first-and-final run.
2. **typecheck 0/0 · eslint my-files 0/0 · full-repo baseline 213 warnings unchanged (0 errors)**.
3. Golden generator is **two-pass byte-identical (8,024 bytes stdout/pass)** and **regeneration is byte-identical** (verified via `diff` after a full re-run) — no live clock anywhere.
4. Golden recomputation in the consumer reproduces **all 31 `outRgbaSha256` byte-equal** plus route/affectedPx/measurements, against the live engine, live contracts, and corpus-integrity sha256 stamps.
5. **TR-07's refusal is golden-pinned both ways**: image-unchanged hash equality + ink-intact residual > 0.
6. Store-path proves **originals sha256 unchanged at every step** (NFR-T5-001) with the fetch strangler armed through the final `it`.
7. Full battery green — no interference with any neighboring cleaning suite. [With the coordinator's authoritative re-measurement: 131/1899+1 at this point.]

---

# I10 (Task 4-a) — ADVERSARIAL VERIFIER + FULL BATTERY — FINAL REPORT

**Verdict: the landed Phase-10 engine HELD against every attack class. Zero real defects found. Zero existing files modified. One new test file, all 5 gates green.**

## (A) Deliverable

- **File**: `tests/unit/cleaning-text-removal-adversarial.test.ts` — **1262 lines**, **17 tests** across 9 describe blocks (A1–A9, A8-last as the closing strangler proof).
- **Fuzz iterations executed (total)**: **437 randomized engine runs** = 320 totality-fuzz iterations (seed **20261215**, mulberry32 with frozen constants `[1814248701, 2654435761, 1, 0]`) + 45 determinism re-runs (every 7th) + 36×2 dotted-pattern iterations (seed **20261216**); plus 7 deliberate classified-throw probes, 7 degenerate-shape core probes (0×0 canvas, 1×1 zone, 1px-wide collinear ring, full-canvas zone, edge-touching zone), 5 golden-region live recomputes, 2 concurrent full-lifecycle runs. Synthetic buffers only; no fonts; no network.
- Route coverage in the A1 stream: **flat=82 / gradient=54 / needs-cloud=184** (all three routes exercised), **noInkFills=35** (the legal core-level affectedPx-0 + fill-route corner), near-background ink at Chebyshev distance 26–38 straddling inkTau=32, random alpha channels, 1px-wide/full-canvas/6×6 degenerate zones.

## (B) Gate numbers (all measured, nothing assumed)

| Gate | Result |
|---|---|
| 1. `npx vitest run tests/unit/cleaning-text-removal-adversarial.test.ts` | **17/17 passed** (1.4 s) |
| 2. **FULL BATTERY** `npx vitest run` | **132 files passed / 1916 passed + 1 skipped (1917 total)**, 69.03 s — exactly baseline 131/1899+1skip **+ my 17** |
| 3. `npm run typecheck` | **0 errors / 0 warnings** (both tsconfig.node + tsconfig.web) |
| 4. `npx eslint .` | **0 errors, 213 warnings EXACTLY** (baseline delta 0; my file alone lints 0/0) |
| 5. `npm run build` | **exit 0** ✓ ("Zenith build complete → dist/") |

## (C) Attack outcomes

| Attack | Outcome | Evidence |
|---|---|---|
| A1 totality fuzz (320 it + 45 re-runs; invariants a–h every iteration) | **HELD** | 0 violations: route union, 4-channel byte-identity outside fillMask / everywhere on needs-cloud, fillMask⊆zone, affectedPx==countMaskPixels(fillMask), sha-level determinism, input image **and** zone buffers never mutated, needs-cloud returns a fresh clone, no throw on any valid input |
| A1 classified throws (MASK_DIMS_MISMATCH ×4 shapes, MASK_EMPTY, both fill modes) | **HELD** | exactly the two classified codes, exact message shapes pinned |
| A1 degenerate shapes (0×0, 1×1, collinear 1px ring, full-canvas, edge-touching) | **HELD + 1 discovery** | collinear axis-drop fit stays finite (fill within 2/channel of the true plane — no NaN leakage); full-canvas zone ⇒ needs-cloud (see finding F-1) |
| A2 pattern-blindness (10-24 gold) — 36 dotted iters × ink mode | **HELD** | **36/36 needs-cloud**; telemetry: patternGuard fired 19, unreliable-plane gate 17 (both refuse) |
| A2 zone-mode variant (dotted ring, fillMode 'zone') | **HELD** | **36/36 needs-cloud** — the pattern guard applies in both modes |
| A3 AA-halo (A2-1) — hand-computed 25/50/75% blends | **HELD** | 25%-row (Chebyshev 25 < 32, 3px from the inked core) is covered **only** by the +1px dilation and filled to bg — residual 0; row 2px beyond dilation untouched (exactness) |
| A3 companion (low-contrast ramp, contrast 40) | **HELD (bounded limitation pinned)** | only the core detected; 75% row covered by dilation; 50%/25% rows survive byte-identical (see finding F-2) |
| A4 edge-blend/feather ban (A3-1) + zero-network strings | **HELD** | engine CODE (comments stripped) contains no `edge-blend`/`featherRadius`; raw source contains no `featherRadius` anywhere; every `op: '…'` literal ∈ {`solid-fill`,`gradient-fill`} (4 call sites); no `fetch(`/`http`/`gateway`/`require(`/`WebSocket` in either source |
| A5 golden mutation-verification | **HELD (pins bite)** | live recompute of TR-01/05/07/10/14:r1 matches every pinned sha/route/count; single-hex-char sha tamper (hamming 1) caught; residualCount 0→1 fails the manifest band (`1 ≤ 0` false); TR-07 route flip caught; TR-07 output hash == its dirty-input hash |
| A6 cross-artifact consistency | **HELD** | all 31 regions: evidence.json ≡ golden (route 31/31; 30 full measurement sets; TR-07 route-only by design) + manifest expectRoute ≡ golden 31/31; engineVersion 1 ≡ everywhere |
| A7 bounds tripwire | **HELD** | full 15-key literal set incl. **patternGuardRejectFrac=0.05 / interiorStdTau=10 / interiorResidualTau=8** |
| A8 zero-network strangler | **HELD** | whole-file fetch strangler: **0 attempted calls**, still armed at close |
| A9 lifecycle race (concurrent `runTextRemoval` ×2, same region, real project) | **HELD** | both **CANDIDATE** (flat-fill, affectedPx **8876 = golden**), distinct jobIds/artifacts/candidate dirs, artifact rows ↔ files on disk consistent, no `.tmp` litter, **no unhandled rejection**, original page sha untouched |
| A10 free attacks (random alpha, near-bg boundary ink, 0×0 canvas, `.tmp` litter, unhandledRejection capture, mutation isolation of returned clone) | **HELD** | all pinned in-file |

## (D) Findings (gold = real defects)

**No real engine defects.** Three notable outcomes for the coordinator:

- **F-1 (documented edge, not a defect)**: a zone covering the **entire canvas** ⇒ **always needs-cloud** — morphBox erosion is out-of-bounds-neutral at canvas borders, so a canvas-filling zone erodes to itself and the erode-XOR ring is **empty** (0 samples ⇒ unreliable plane). Honest refusal is arguably the only correct answer (no in-canvas surrounding background exists), but it is undocumented; my fuzz hits this shape in ~8% of iterations. Pinned as spec-expected in the test with the mechanism explained.
- **F-2 (bounded perceptual limitation, by design)**: low-contrast AA ramps survive flat-fill — when bar/bg contrast ≤ ~42, partial-coverage rows (deviation 10–30 < inkTau=32) 2–3px from the detected core are neither ink nor within the +1px dilation and remain byte-identical after the fill (a faint step can persist). Bounded by adjudications 10-5 (sub-inkTau ⇒ background; inkDilatePx=1 exactly). Worth surfacing in Phase-16 UI expectations. Pinned honestly as current behavior.
- **F-3 (scanning hazard, not a defect)**: the engine source contains the string `edge-blend` **twice inside header comments** (documenting the ban). A naive raw-source scan would false-positive; my A4 scan strips comments first (plus a raw-source `featherRadius` never-appears pin). Future agents scanning for the ban must use the comment-stripping precedent now in this file.

## (E) UV flags

1. The claimed baseline (131 files / 1899 + 1 skip) was **not** independently re-run in isolation (my detached background run was reaped by the sandbox); it is confirmed **arithmetically**: final 132/1916+1 − my 17 = 131/1899+1, and no other test file was touched (git status + mtimes verified).
2. The task's A3 wording "pixel sits ≥2px from any detected ink so ONLY dilation saves it" is internally contradictory (a +1px dilation cannot cover a pixel ≥2px from detected ink). I implemented the consistent reading — halo pixel ≥2px from the **inked core**, sub-inkTau, adjacent to a detected 50% ramp row so only the dilation covers it — and documented the geometry in the test; the contradictory literal reading is covered honestly by the F-2 companion pin (such pixels survive, by design).
3. A2 gate-attribution telemetry (patternGuard=19 vs unreliablePlane=17) relies on my mirror of the ring extraction (same erode(ringPx)+XOR as the engine header documents) — the needs-cloud assertion itself is engine-output-only.
4. The race test is best-effort single-threaded (Promise.all over two async lifecycles; better-sqlite3 is synchronous) — it proves settlement/consistency/no-unhandled-rejection, not true OS-level parallelism; single-flight remains the cloud orchestrator's domain per the task.

## (F) Load-bearing claims (top 8)

1. **320-iteration totality fuzz + 45 sha-level determinism re-runs: zero invariant violations** across all three routes (82/54/184), 35 no-ink fill corners, near-bg ink at distance 26–38 (straddling inkTau=32), random alpha, and degenerate zones.
2. **Pattern blindness is dead**: 36/36 dotted backgrounds (pitch 6–20, dotR 1.5–3.5, coverage 8.2–25%, ink present, zone phase-locked so the ring provably crosses dots) ⇒ needs-cloud in **both** fill modes — the fabricated-candidate regression cannot recur silently.
3. **The AA halo is covered by dilation**: hand-computed 215/190/165 ramp on bg 240/ink 140 — the sub-threshold 25% row is filled to bg (residual 0); if inkDilatePx regressed to 0, the test fails.
4. **The A3-1 ban holds statically and behaviorally**: no `edge-blend`/`featherRadius` in engine code, every `op:` literal ∈ {solid-fill, gradient-fill}, zero network surface strings, strangler never attempted (0 calls) and armed at close.
5. **The golden pins bite**: live recompute equals every pinned sha/route/count for TR-01/05/07/10/14:r1, and all three tamper classes (1-hex-char sha, residualCount 0→1 band, TR-07 route flip) are provably caught — mutation-verified, not just passing.
6. **Three artifacts, one truth**: evidence.json ≡ golden ≡ manifest over all 31 regions/14 cases — no generator lied.
7. **The 10-24 constants are frozen loudly**: patternGuardRejectFrac=0.05, interiorStdTau=10, interiorResidualTau=8 + the full 15-key bounds set; any drift fails by name.
8. **Concurrent lifecycle is safe today**: same-region `Promise.all` ⇒ CANDIDATE ×2 with distinct write-once domains, store↔disk consistency, no unhandled rejection, original untouched, and lifecycle affectedPx (8876) ≡ golden — the lifecycle decode path is byte-equivalent to the golden generator's.

**Battery arithmetic closure**: 131 + 1 = 132 files; 1899 + 17 = 1916 passed; +1 inherited skip — measured exactly as predicted. ALL GATES OK 5/5.
