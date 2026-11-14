# STAGE 05 · PHASE 11 — PANEL REPORTS (VERBATIM ARCHIVE)

**ZENITH AI MANGA STUDIO — FR-T5-002 Bubble Cleanup Engine · acceptance-matrix row 11.**
Panel: 10 real Task-tool subagents in FOUR waves + Main-Agent central verification (adjudications 11-1..11-19, sole committer). Wave structure: J01..J05 read-only forensics/design incl. adversarial J05 → K06 engine ∥ K07 corpus/metrics (channel died mid-flight after partial delivery — K07b completed the remaining generators) → K08 contract/offline tests ∥ K09 store-path/golden tests → K10 adversarial + full battery (channel died after file delivery — central recovery verification by hand).

**Channel-death honesty record (the P10-I06 precedent, twice this phase):** K07's and K10's report channels died on subagent context deadlines AFTER their files landed on disk. For K07 the corpus generator (1,034 L) + zone-math twin (196 L) + the 21 corpus fixtures had already landed and RUN green — the Main Agent re-ran the generator (byte-identical manifest), verified the route census and tension-case clearance from the manifest, and launched K07b to write the two missing generators. For K10 the adversarial suite (1,685 L) had landed — the Main Agent ran it by hand (17/17 green), ran the full battery and every gate personally, and later added the central 11-19 pin to the same file. No report content was fabricated for either agent; the recovery steps are recorded below in their sections.

---

# J01 — Store/Lifecycle/Intent Forensics for Phase 11 (FR-T5-002 Bubble Cleanup Engine)

Repo verified: `/home/z/my-project/fresh-clone-s5p11` @ `7370187` (stage-5 phase-10 head). READ-ONLY respected — no writes.

## (A) The sanctioned-additive surface — what Phase 11 may call WITHOUT editing the store

**FINDINGS — complete export list of `cleanupStore.ts` (677 L):**

| Function | Line | Role in lifecycle |
|---|---|---|
| `insertCleanupJob` | :276-335 | Creates PENDING row; validates job entity + transient intent + cost; **rejects `PAGE_NOT_FOUND`** :307-310 and validates `imageHash` against real `pages` dims :311-316; `request` is free-form JSON :321,:325-333 |
| `getCleanupJob` | :337-341 | Read by id (projectId injected at read — see E-trap 1) |
| `listCleanupJobs` | :343-349 | By page_id, ordered `created_at,id` |
| `setCleanupJobStatus` | :353-367 | Frozen machine (`ILLEGAL_TRANSITION:<from>><to>` :359); stamps `started_at` on first RUNNING :363, `ended_at` on terminals :364 |
| `insertMaskDocument` | :371-395 | (masks substrate — P11 protect docs may reuse) |
| `insertMaskVersion` | :401-468 | File write-once **before** tx :436-440; 3 DB writes in one tx :448-466 |
| `storeCleanupArtifact` | :475-521 | Candidate write-once; `CANDIDATE_EXISTS:<jobId>:<pageId>` pre-disk :499; sha256 over png :484; **no tx wrapping file+row** (E-trap 2) |
| `recordCleanupReview` | :533-593 | The review function — full detail in (C) |
| `listCleanupArtifacts` | :595-616 | Filter role (exact) / status (case-insensitive `UPPER`) |
| `listCleanupReviews` | :618-623 | By artifact_id |
| `readCleanupState` | :627-660 | Round-trip reader (all 6 tables for a page) |
| `setCleanupJobError` | :672-677 | **The Phase-10 single sanctioned edit** |

**Phase 10's single sanctioned edit (FINDING):** `setCleanupJobError` — explicitly marked "إضافة PHASE 10 · R-ERR — السماحية الإضافية الوحيدة للطور" ("the phase's ONLY additive allowance") at :662-671; +17 store lines per the phase archive (`docs/stage-05/agents/phase-10-reports.md:5`). It updates only `error`/`updated_at`, never touches the state machine (status push stays the caller's job), and throws `JOB_NOT_FOUND` loudly :676. It exists because `setCleanupJobStatus` stamps timestamps only — job `error` would have stayed NULL through every failure (comment :665-669).

**Does Phase 11 need a new store function? FINDING: NO.** The full lifecycle — error stamping, all 9 status pushes, candidate artifact, review/supersede/accept — is covered by the existing surface. P10's precedent proves the pattern: the engine (`textRemoval.ts`) is a pure *consumer*; the store was touched once only because no error-writer existed, and that gap is now closed. Any per-bubble metadata (protectedAspects, tier, engine version, params) rides the free-form `cleanup_jobs.request` JSON (schema.sql:264; CleanupJobRow.request :45) — exactly where P10 put its FR-T5-013 replay snapshot.

**FINDING — textRemoval.ts reusable exports vs. frozen privates:** exported: `DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT` :90, `RegionGeometryInput` :96, **`buildZoneMaskFromGeometry`** :113 (reusable verbatim for per-bubble zone masks), `runTextRemovalCore` :407. **Private (not importable):** `readRegionRow` :570-614, `loadActiveVersionAsset` :617-626, `loadVersionAssetByNumber` :629-643, `binarizeInPlace` :646-648, `loudLog` :651-654, `loadProtectMasks` :662+, `buildRequestSnapshot` :730-756, `failJob` :759-777. The P10 API is frozen (adjudication **10-20 "API freeze"**, `docs/stage-05/cleaning/text-removal.md:79`) — P11 must **copy these helper patterns into its own `bubbleCleanup.ts` module, not edit textRemoval.ts** (~150 lines of small pure/DB helpers).

## (B) The exact lifecycle skeleton Phase 11 must copy (all `textRemoval.ts` unless noted)

The binding order is documented in the function's doc comment :779-811 ("الترتيب ملزم حرفياً" — the order is literally binding):

1. **Pure param validation BEFORE any trace** — throw `TEXT_REMOVAL_INVALID:<code>@<field>`, no job row for corrupt input :821-823; cloud method without deps (registry+usage) ⇒ same pre-job throw `CLOUD_PARAMS_INVALID@deps` :825-830. (Validator lives in shared: `validateTextRemovalParams` shared/cleaning/textRemoval.ts:408; `TextRemovalParams` :359-370 — P11 mirrors with its own shared `bubbleCleanup.ts` params+bounds.)
2. **Page row read** — `SELECT id, original_path, width, height, hash FROM pages` :831-834; missing ⇒ **throw** `PAGE_NOT_FOUND:<pageId>` :835 (still pre-job).
3. **Best-effort request snapshot** — read region row / mask-doc state pre-creation :836-850; build FR-T5-013 replay snapshot via `buildRequestSnapshot` :730-756 (zone mode, regionId, regionType, bbox, polygon, locked, maskDocumentId/version, bounds, engineVersion, method, cloudPrompt).
4. **`insertCleanupJob` ⇒ PENDING** :851-861 — `intent:'text-removal'` (P11: `'bubble-cleanup'`), `scope: regionMode?'region':'page'`, `regionIds`, `imageHash: page.hash`, `request` snapshot. **After this line: no unhandled throw ever** (law 8, :807-810).
5. **`setCleanupJobStatus(READY)`** :867.
6. **Semantic gates — every failure = `failJob`** (`setCleanupJobError` + `setCleanupJobStatus(FAILED)` + honest classified outcome, never throw — :759-777):
   - **TOCTOU-closed lock/region re-read at dispatch time** (10-9): region row re-read :872-874; missing **or cross-page** ⇒ `REGION_NOT_FOUND` :875-879; `locked===1 && !overrideLocked` ⇒ `MASK_REGION_LOCKED:<regionId>` :880-882; doc-mode equivalents :891-906.
   - **Anchor (R-ANCHOR, 10-10):** resolve path (absolute-or-join :908) → `isPathInside(projectDir,…)` :909-911 → read bytes :912-917 → sha256 === `pages.hash` :918-921 ⇒ else `ANCHOR_STALE`; decode PNG :922-928 ⇒ `INPUT_DECODE_FAILED` (PNG-only, documented).
   - **Dims law (10-3):** image ≠ page row :929-936, doc ≠ page :945-947, decoded mask ≠ image :969-976 ⇒ `MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>` — never silent resize.
   - **Empty zone** ⇒ `MASK_EMPTY` :982-984.
7. **`setCleanupJobStatus(RUNNING)`** :985-986.
8. **Work:**
   - Traditional: core run :988-994; honest refusal `TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable` :996-998; `TEXT_REMOVAL_NO_INK` :1000-1002; **protect re-clip (R-PROTECT)** :1003-1037 — load ALL live protect docs for the page + explicit `protectDocumentIds`, subtract :1016-1017, `TEXT_REMOVAL_PROTECTED_FULLY` if emptied :1019-1021, **re-apply the fill op on the clipped mask if the mask changed** :1022-1036; `encodeImagePng` :1038; providerMeta (engine/route/version/fill details) :1039-1044; `storeCleanupArtifact` :1045-1058 (role `'clean'`, `inputHash: page.hash`, `maskVersionId`, `costUsd:null`); **CANDIDATE** :1059.
   - Cloud (single egress only): spec build :1077-1100; **`assertImageSpace` before dispatch** :1101-1113; `CleaningInpaintRequest` :1114-1131 with budget `ledgerId: 'cj:'+jobId` :1127 and `singleFlightKey: jobId:pageId:regionId|'-'` :1128; `runCleaningInpaint` :1132-1139 (the only network-capable import — header law 1, :8-12); dims match `PROVIDER_DIMS_MISMATCH` :1140-1147; mime :1148-1150; artifact with provider meta+cost :1151-1172; CANDIDATE :1173.
9. **Catch-all** :1185-1238: `AiError` with `AI_CANCELLED` ⇒ job `CANCELLED` (legal from RUNNING) + **outcome stays union-frozen `FAILED` with error `'AI_CANCELLED: …'`** :1188-1207 (documented intentional shape, :33-35); other `AiError` ⇒ `failJob('<code>: <message>')` :1208-1221; unexpected ⇒ best-effort `failJob` with a final honest fallback outcome :1223-1237.
   - Route convention on pre-determination failure: traditional job ⇒ `'needs-cloud'`, cloud ⇒ `'cloud-dispatch'` :864 + header :35-37.

Store-path test precedent to copy: `tests/integration/cleaning-text-removal-store-path.test.ts` (header map of all 12 scenarios :1-26; store imports :38-45; raw region-row insert helper :103-115; TOCTOU race test :314; anchor tamper :331; pre-job throw :444; re-execution :511-525; review flow :530-568; protect-reclip :573; strangled fetch :649). Full lifecycle incl. supersede/reopen: `tests/integration/cleanup-persistence-roundtrip.test.ts` (cited phase-10-reports.md:519).

## (C) "Independent per-bubble review" mapped onto the substrate

**FINDING — the P10 precedent is explicit:** adjudication **10-11 "one region per job; re-execution = new job"** and **10-16 "independence via per-region jobs"** (text-removal.md:79); panel recommendation: "Phase 10 covers multi-region as *per-region independence* (sequential per-region jobs through the store), not batch orchestration… The single-flight key `(runId, pageId, regionId)` substrate already exists for dedup" (phase-10-reports.md:156). **A per-region (per-bubble) job is the sanctioned unit of independent review.** Nothing bubble-specific exists beyond that: the `bubbles` table is write-dead (0 INSERTs in src/, phase-10-reports.md:602) and `'bubble-cleanup'` appears in exactly 2 source lines (model.ts:77 type union, validation.ts:108 INTENT_KINDS) — zero consumers today.

**FINDING — the review sequence (from the store + test):**
1. Engine returns `CANDIDATE`; the **caller** (test today, Phase-16 UI later) pushes the job: `setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED')` (test :541, :556) — artifact row stays `CANDIDATE`.
2. `recordCleanupReview(db, projectDir, artifactId, {decision, reviewer, reason, issues})` — cleanupStore.ts:533-593:
   - Artifact must be `CANDIDATE`/`REVIEW_REQUIRED` else `ILLEGAL_REVIEW_STATE` :544-547.
   - `'editor'` reviewer → `'user'` for the frozen ACTORS table :552 (comment :531-532).
   - **One transaction** :562-591 wrapping: review INSERT :563-569 → **supersede**: `UPDATE cleanup_artifacts SET superseded_by=? WHERE page_id=? AND role=? AND UPPER(status)='ACCEPTED' AND superseded_by IS NULL AND id<>?` :570-575 → accepted copy-on-write to `assets/cleanup/accepted/<pageId>/<artifactId>.png` (`ACCEPTED_EXISTS` on collision :576-584) → artifact status `ACCEPTED`/`REJECTED` :582-586 → **job push** `setCleanupJobStatus(jobId, ACCEPTED|REJECTED)` :589 (transition legality from REVIEW_REQUIRED is the final judge — deliberate throw).
   - **The one-live-accepted invariant is doubly enforced**: the transactional supersede + partial unique index `idx_cleanup_artifacts_live_accepted ON cleanup_artifacts(page_id, role) WHERE status='ACCEPTED' AND superseded_by IS NULL` (schema.sql:298-299; cleanup-data-model.md:74 — casing was a caught-and-fixed P05 defect).
   - Test proof of supersede semantics: `afterA.supersededBy === artifactB.id`, `afterB.supersededBy === null`, accepted bytes identical to candidate (test :551-553, :558-564).
3. Review `issues` envelope: 10 frozen kinds incl. **`'damaged-border'`** (validation.ts:123-127) — directly the border-preservation review vocabulary FR-T5-002 needs; 3 severities; validated by `validateReview` :586-612.

**FINDING — the composability caveat Phase 11 MUST confront:** the supersede scope is **(page_id, role), NOT region** :573-575. Two consequences for multi-bubble pages: (i) accepting bubble B's artifact supersedes bubble A's accepted artifact on the same page with the same role; (ii) each candidate is generated from the **original anchor** (`inputHash = pages.hash`, :859/:1053), so B's accepted full-page artifact does not contain A's cleanup. P10 never hit this because its supersede test re-ran the *same* region (test :511-525 → :530-568). Per-bubble *review decisions* are fully independent (one job/artifact/review each); per-bubble *acceptance composition* is not modeled by the substrate.

**HYPOTHESIS (design lever, needs panel adjudication):** P11 could isolate the live-accepted namespace by using `role:'repair'` (legal `ArtifactKind`, model.ts:174) for bubble-cleanup artifacts, keeping text-removal's `role:'clean'` live-accepted untouched — or it keeps `role:'clean'` and documents the last-accept-wins semantics honestly. Either way this must be an explicit adjudication + documented limitation, not a side effect.

## (D) The intent validation surface for `kind='bubble-cleanup'`

**FINDING — `validateIntent` today (validation.ts:434-454) is kind-agnostic; `'bubble-cleanup'` is already fully legal** (INTENT_KINDS :108). It checks: `id` (:437), `kind` ∈ 4 (:438), `region` as a full `RegionRef` — pageId, regionId, version, regionType ∈ 8 dialogue…signature, locked (:441 via validateRegionRef), `method` ∈ `traditional|cloud-inpainting|manual` (:442, METHODS :114), `tier` ∈ `simple|pattern|texture|line-art|complex|large` or null (:445, :109), `protectedAspects` ⊆ **the 9-aspect union that already contains the entire FR-T5-002 vocabulary: `'bubble-border','tail','shading','texture','screentone', face, hair, clothing, shadow**` (:448-451, :110-113), `createdAt` ISO (:452). **There is NO `params` field on `CleanupIntentEntity`** (model.ts:84-93) — nothing bubble-param-shaped is validated anywhere.

**FINDING — the params free-shape is `cleanup_jobs.request` JSON:** `CleanupJobInsert.request?: Record<string, unknown>` (cleanupStore.ts:95), column `request TEXT NOT NULL DEFAULT '{}'` (schema.sql:264), round-tripped via `jsonParse` (:225). P10's pattern: engine-defined snapshot (`buildRequestSnapshot` :730-756) + a **pure shared validator run pre-job** (`TextRemovalParams` :359-370 + `validateTextRemovalParams` shared/cleaning/textRemoval.ts:408) + `requestMeta` passthrough. Also free-shape: artifact `providerMeta` JSON (:75, :507) and review `issues` JSON (validated to the 10-kind envelope).

**FINDING — the transient-intent caveat:** `insertCleanupJob` builds a throwaway intent entity with `tier:null, protectedAspects:[], notes:null` and a neutral stub region purely to pass `validateIntent` (cleanupStore.ts:296-304). The durable row carries only `intent`+`method` columns (:326-328, schema.sql:260-261). **"CleanupIntentEntity is NOT persisted anywhere — there is no cleanup_intents table… tier/protectedAspects have no durable home — Phase 10 must decide where they live (e.g. cleanup_jobs.request JSON)"** (phase-10-reports.md:209, :590). P10's answer was the request snapshot; P11 should do the same (protectedAspects/tier/bubble params ride `request` for FR-T5-013 replay). The cloud contract already accepts the full intent union (`CleaningInpaintRequest.intent: CleanupIntent`, shared/contracts/cleaning.ts:73) — no contract edit needed for a cloud bubble path.

## (E) Traps — the P05 limitations P10 inherited documented-not-fixed, plus store sharp edges

Phase 11 must document the **same inheritance** (P10's limitation register, text-removal.md:88, adjudication **10-15** :79: "store crash-window + projectId-decoration = pre-existing P05 limitations, documented not fixed"):

1. **projectId decoration (inherited):** no `project_id` column in per-project DB tables by design (cleanupStore.ts:38-39); projectId is *injected at read* via the mapper (`mapCleanupJob(r, projectId)` :219-230) following the `listHistory/listFontProfiles` pattern. Note `getCleanupJob` validates `projectId` but SELECTs by `id` only :337-341; `listCleanupJobs` filters by `page_id` only :343-349 — isolation comes from the per-project DB file, not the query.
2. **Crash/transaction windows (inherited, documented-not-fixed):**
   - `storeCleanupArtifact`: file `writeOnce` :498-501 then bare INSERT :510-519 — **no transaction spans file+row**; crash between = orphan candidate file (sweepable).
   - `insertMaskVersion`: file written *before* the tx :436-440; the tx :448-466 covers only the 3 DB writes — crash between = orphan `v<N>.png`.
   - `recordCleanupReview`: `mkdirSync`+`copyFileSync` run **inside** the db transaction :577-580 — a SQLite rollback cannot undo the file copy (orphan accepted file possible). P05's explicit decision: file-first/row-second, "orphan sweepable both ways… requires the startup scan… SQLite transaction around file+row doesn't span fs — accepted trade-off, must be documented" (phase-05-reports.md:467).
   - **RUNNING-recovery absent:** a crash after RUNNING leaves the job stuck forever (terminals immutable, model.ts:19-26; retry = NEW job doctrine). "FR-T5-013/row 21 owns recovery" (text-removal.md:88).
3. **One-live-accepted scope is (page, role), not region** — the P11-specific trap, detailed in (C).
4. **Artifact statuses `REVIEW_REQUIRED`/`FAILED` are unreachable in code** — union members exist (cleanupStore.ts:72) but no store function sets them; only job-level status moves (phase-10-reports.md:328). Don't assert artifact-level REVIEW_REQUIRED rows.
5. **Status vocabulary has no DB CHECK** — TS unions + tests only; rogue writer could store garbage status (cleanup-data-model.md:111).
6. **Candidate path is one-per-(job,page)**: `assets/cleanup/candidates/<jobId>/<pageId>.png` :138-140, :499 — one bubble per job is not just doctrine, it's structural.
7. **PNG-only originals** (`decodeImagePng` ⇒ `INPUT_DECODE_FAILED`; textRemoval.ts:24-25, :922-928); **full-canvas zones ⇒ honest needs-cloud refusal** (limitation 3, text-removal.md:85); **thought regions erode 4px, no scallop-aware masks — "bubble-border preservation is row 11's territory"** (limitation 5, text-removal.md:87 — the baton pass to Phase 11, verbatim).
8. **Cross-page region guard must be copied** (region row on another page ⇒ `REGION_NOT_FOUND`, :876-879) and **pre-created snapshot is best-effort** while the dispatch-time re-read is authoritative (:836-850 vs :872-906) — replay snapshots can disagree with what ran if the region mutates between.
9. **Rejected-artifact retention unbounded** (no GC; cleanup-data-model.md:110); **history/undo is type-level only** (no history rows; row 19 NOT STARTED; cleanup-data-model.md:109); **no renderer/IPC wiring** (Phase 16; text-removal.md:89); legacy `runtime.ts` coexistence CHANNELS-pinned (10-13).
10. **`insertCleanupJob` anchors strictly:** unknown page ⇒ `PAGE_NOT_FOUND` :307-310; `imageHash` must equal a valid hash AND the page's real dims pass `validateImageVersionRef` :311-316 — pass `pages.hash` verbatim.

## HYPOTHESES (not yet verified in code/docs — for the Phase-11 panel)

- **H1 (role choice for bubble artifacts):** `role:'repair'` would give bubble-cleanup its own live-accepted namespace per page, isolating it from text-removal's `role:'clean'`; cost is a second accepted lineage and downstream consumers possibly assuming `'clean'`. Needs an explicit adjudication like 10-1..10-24.
- **H2 (multi-bubble composition):** if Phase 11 wants a page-level composite after per-bubble accepts, it likely must either (a) document last-accept-wins honestly (P10-style), or (b) add an engine-level composite step — but (b) conflicts with the original-anchor discipline (`inputHash = pages.hash`) and would be new substrate, contradicting additive-only.
- **H3 (no new store function needed):** confirmed by surface analysis; the only conceivable addition (artifact-level REVIEW_REQUIRED stamp) contradicts P10 precedent (job-level only) and should be rejected.
- **H4 (helper copying):** P11's engine will re-implement `readRegionRow`/`loadProtectMasks`/`failJob`/`buildRequestSnapshot` privately in `bubbleCleanup.ts` since textRemoval.ts's API is frozen (10-20) and those helpers are unexported; `buildZoneMaskFromGeometry` is the one directly reusable export.
- **H5:** acceptance row 11's "categories 1–5" fixtures will follow the P10 corpus pattern (`tests/fixtures/corpus/text-removal/` manifest-driven, new directory per 10-17) — no bubble corpus directory exists yet (only `docs/stage-05/cleaning/{text-removal.md, evidence/}` exist; `bubble-cleanup.md` must be created there).

**Bottom line for Phase 11:** the store needs **zero edits**; the lifecycle is a verbatim 9-step copy of `runTextRemoval` (:812-1239) with `intent:'bubble-cleanup'`, per-bubble region jobs (10-11/10-16 precedent), protectedAspects/tier/params riding `cleanup_jobs.request` (FR-T5-013), review via `recordCleanupReview` with `'damaged-border'` in the issues vocabulary — and one honest new adjudication the P10 substrate never faced: **the (page, role)-scoped one-live-accepted invariant versus true per-bubble acceptance composition** (C-trap/E-3).

---

# J02 FORENSIC REPORT — Traditional Engine + Mask Morphology Substrate for Phase 11 (FR-T5-002 Bubble Cleanup)

## (A) Verbs available for interior filling — contracts, FORBIDDEN verb, Phase-10 routing

### The 10-verb frozen union
`src/shared/cleaning/traditional.ts:52-62` — closed union, frozen tags, validator `validateTraditionalOp` at `:390-434` (deterministic first-issue order: dims → tag → structural presence → numeric ranges → geometric containment). Bounds `TRADITIONAL_BOUNDS` at `:120-128` (maxSide=12000 imported from `geometry.MAX_IMAGE_SIDE_PX:43`; featherRadius [0,100] integer; opacity [0,1]).

### Fill verbs (masked — mask REQUIRED at dispatcher, `traditionalEngine.ts:609-612` `requireMask` → `OP_MALFORMED@mask`):

1. **`solid-fill {color: Rgb}`** — `traditional.ts:53`; validator `:217-219` (integers 0..255, `COLOR_INVALID`). Raw path `applySolidFill` `traditionalEngine.ts:187-201`: per masked pixel `out_c = Math.round(dst_c + (src_c−dst_c)·alpha/255)` (`lerp255`, `:90-92`), alpha channel driven to 255 (`:198`). Outside mask (alpha 0) bytes untouched bit-exact.
2. **`sampled-fill {sample?: PixelPoint} | {color?: Rgb}`** — exactly one of the two (`SAMPLE_ABSENT`, `traditional.ts:222-228`); sample = integer pixel index 0..w−1/h−1 (`SAMPLE_OUT_OF_BOUNDS`). Raw `applySampledFill` `traditionalEngine.ts:208-229`: reads ONE pixel (Math.round + finite-guard `:217-224`), then **delegates to applySolidFill with that single color** — it is a one-color fill by construction (see trap E-3).
3. **`gradient-fill {from, to: Rgb; a, b: PixelPoint}`** — `traditional.ts:55`; validator `:231-245` (degenerate a≡b rejected BEFORE containment, `:241`). Raw `applyGradientFill` `traditionalEngine.ts:240-271`: `t = clamp(((x−ax)·abx + (y−ay)·aby)/ab², 0, 1)` — perpendicular projection onto the a→b axis, clamped (`:259`); `c = Math.round(from + (to−from)·t)` (`:261-263`); then mask-alpha lerp. Degenerate axis at raw path → t=0 → uniform `from`.
4. **`masked-blend {patch, featherRadius?}`** — full-surface patch (dims MUST equal base, `PATCH_DIMS_INVALID`, `traditional.ts:296-315` @313) blended through a mask; NOT used by Phase 10.

### FORBIDDEN for Phase 11: **`edge-blend`** (A3-1 trap — verified)
- Contract requires the patch to be **whole-canvas**: `fullSurfaceIssue` `traditional.ts:296-315` — `PATCH_DIMS_INVALID@patch` means "patch dims == base dims" literally (`:312-313`).
- Implementation `blendEdges` `traditionalEngine.ts:438-463`: builds a full-canvas mask with 255 inside the patch rect **anchored at (0,0)** (`:441-446`) → for a validated (whole-canvas) patch the mask is 255 everywhere; feather (`featherMaskAlpha :132-145`, separable box blur ×2, `FEATHER_ITERATIONS=2 :120`) only softens the canvas border → interior alpha stays 255 → `lerp255(dst, src, 255) = src` ⇒ **total canvas replacement, feather irrelevant**.
- Phase 10 froze the ban as law (4) in the engine header: `textRemoval.ts:19-21` — "fill applied via runTraditionalOp with solid-fill/gradient-fill ONLY — edge-blend forbidden by contract (whole-canvas replacement literally: traditional.ts:296-315 + traditionalEngine.ts:438-463)". Adversarial record: `docs/stage-05/agents/phase-10-reports.md:1131` (A3-1 CRITICAL), `:1317`, `:1266` ("edge-blend is whole-canvas replacement by contract — forbidden for region work"). Static proof post-landing: `:1549` (every `op:` literal ∈ {solid-fill, gradient-fill}, 4 call sites, zero `featherRadius`).

### How Phase 10 routed fills through `runTraditionalOp` (exact lines)
- Dispatcher `runTraditionalOp` `traditionalEngine.ts:637-707`; gate order: `ensureDeterministicSharp` (`:41-47`, sharp.concurrency(1)+cache(false), idempotent, decision 08-6) → `assertRgbaBytes` (`:72-77`, rgba.length = w·h·4) → `validateTraditionalOp` (`:644-645`, throws `TRADITIONAL_OP_INVALID:<code>@<field>`) → dims law `assertSameDims` (`:57-64`: dims match AND `mask.data.length === w·h` — `TRADITIONAL_DIMS_MISMATCH`, never silent resize) → literal tag dispatch.
- **Flat route**: `textRemoval.ts:465` — `await runTraditionalOp(image, fillMask, { op: 'solid-fill', color: fillColor })`.
- **Gradient route**: `textRemoval.ts:486-492` — `await runTraditionalOp(image, fillMask, { op: 'gradient-fill', from, to, a, b })`.
- **Protect re-apply**: `textRemoval.ts:1022-1036` — after subtracting protect masks from `core.fillMask`, if the count changed, re-runs the same op via `runTraditionalOp(image, clipped, op)` (`:1033`).
- Note: `fillFlatIfFlat` (`traditionalEngine.ts:570-579`, A4 gate) calls `applySolidFill` DIRECTLY (bypasses the dispatcher — no meta/engineVersion). Phase 10 used `resolveFlatFillColor` + explicit `runTraditionalOp('solid-fill')` instead; Phase 11 should copy that pattern.
- Determinism laws (header `traditionalEngine.ts:3-17`): bytes→bytes pure (no DB/files/network); mask polarity 255=modify/0=keep; dims law; raw-buffer math preferred (bit-exact cross-platform), sharp only for modulate/tint+PNG (bit-stable within run only); copy-on-write NFR-T5-001 (`cloneImage :80-82` — originals never mutated).

## (B) Morphology ops for zone construction

**Home: `src/main/services/editor/maskOps.ts`** (Layer-2 Phase-16 heritage; also imported by the cleaning engines).

- **`morphBox(m, radius, dilate)` — `maskOps.ts:204-242`** — the ONE erosion/dilation primitive:
  - Radius in **integer pixels**; `radius ≤ 0` returns the mask unchanged (`:205`).
  - Kernel: **separable box** — horizontal sliding-window pass (`:214-226`) then vertical (`:229-239`) ⇒ effective kernel is a **square (Chebyshev distance ≤ r)**, not a disk.
  - Erode: output 255 iff ALL (2r+1) samples >0 per pass (`:220,233` `acc >= 2r+1`); dilate: 255 iff ANY >0 (`acc > 0`).
  - Border semantics: OpenCV-style neutral out-of-bounds — 1 for erode (doesn't eat canvas edges), 0 for dilate (doesn't extend past canvas) — fixed in P20/PL3-117 after a catastrophic edge-clamping bug (`:207-211` comment).
  - **Mutates in place** (`m.data.set(out)` `:240`) and returns the same buffer — callers wanting the original must `cloneMask` first (Phase 10 does: `textRemoval.ts:200`).
  - Cost: O(w·h) per pass regardless of radius (sliding window, 2 passes) — cheap at 12000px sides.
- **Compose ops**: `combineMask` `:186-196` (merge=max, subtract=source>0→0, replace), `invertMask` `:198-201`, `countMaskPixels` `:244-248`.
- **Stamps**: `stampRect :62-70`, `stampEllipse :72-88`, `stampCircle :27-41`, `stampStroke :44-60`, `stampPolygon :91-115`, `magicWand :118-165` (scanline flood, tolerance=24 default), `applyStrokes :252-291` (unified brush/rect/ellipse/polygon/lasso/wand + eraser-subtract).
- **Serialization**: `maskToPng :295-307` (byte in ALPHA channel, R=G=B=255), `maskFromPng :323-328` (reads alpha ONLY — polarity-safe reverse, G07), `pngToRgba :309-314`.

**What P07's maskEditor uses**: `expand` = `morphBox(buf, radius, true)` (`maskEditor.ts:395-398`); `shrink` = `morphBox(buf, radius, false)` (`:400-403`); radius validated `requireRadius` 1..100 integer (`:213-218`). Its `feather` is a DIFFERENT algorithm from the engine's: signed-depth ramp via iterative 1px erode/dilate chains, `α(p)=25+round(205·(s+r)/(2r))` (`:248-277`) — and its decode boundary **binarizes α≥128 inclusive** (`:154-171` @168).

**The thought-4px erosion (cited)**: implemented in `buildZoneMaskFromGeometry`, `src/main/services/cleaning/textRemoval.ts:113-129` — after stamping polygon/bbox, `if (geo.regionType === 'thought') morphBox(mask, TEXT_REMOVAL_BOUNDS.thoughtErodePx, false)` at `:125-127`; `thoughtErodePx = 4` frozen at `src/shared/cleaning/textRemoval.ts:62` (documented as a stopgap substitute for scallop-aware masks, `:44-45`).

**Reusable as the Phase-11 border-guard erosion?** YES — the primitive (`morphBox(mask, guardPx, false)` on a stamped polygon/ellipse) is exactly the same operation, already proven in production for thought regions. The 4px VALUE is a documented stopgap, not measured against border-ring width; Phase 11 needs its own guard constant (see HYPOTHESES). Caveat: `buildZoneMaskFromGeometry` fires erosion only for `regionType === 'thought'` — Phase 11 needs a new zone builder (or a guard parameter) applying erosion to ALL bubble shapes; the function is exported and pure, trivially forkable.

## (C) Polygon rasterization — what exists today

- **`stampPolygon(m, polygon, on)` — `maskOps.ts:91-115`**: scanline even-odd fill; per row y, samples at `yc = y + 0.5`; edge crossings where `ymin ≤ yc < ymax` (half-open, skips horizontal edges `:102`); intersection x interpolated (`:106`); crossings sorted, filled in pairs with `Math.round` + clamp to `[0, width−1]` (`:108-113`); writes binary 255/0; **polygon < 3 verts → no-op** (`:92`). Vertices are `[x, y]` number pairs (float OK).
- **`stampEllipse(m, box, on)` — `maskOps.ts:72-88`**: bbox→center/radii, `(x−cx)²/rx² + (y−cy)²/ry² ≤ 1`, binary. (For Phase-11 ellipse zones.)
- **How textRemoval does it**: `buildZoneMaskFromGeometry` `textRemoval.ts:113-129` — polygon ≥3 verts ⇒ `stampPolygon(mask, geo.polygon, true)` (`:119-120`); else bbox ⇒ `clipBoxToSource(geo.bbox, width, height)` (`geometry.ts:350-354`) and `stampRect` (`:122-123`); fully-outside bbox ⇒ empty mask (caught as `MASK_EMPTY` upstream `:982-983`); then the thought erosion. Output is binary 0/255 at exact canvas dims.
- **Geometry-side polygon algebra (Phase 06, `src/shared/cleaning/geometry.ts`)**: `bboxFromPolygon :210-223`, `polygonFromBBox :226-233` (CCW), `polygonArea :237-247` (shoelace), `polygonCentroid :250-273`, `translatePolygon :276-278`, `scalePolygon :281-283`, `clipPolygonToBBox :311-318` (Sutherland–Hodgman, 4 half-planes via `clipAxis :286-308`), `pointInPolygon :321-334` (even-odd ray cast, "consistent with maskOps scan up to sign"). **There is NO polygon inset/offset utility** — erosion exists only in raster space (`morphBox`), so the Phase-11 border guard must be rasterize-then-erode, exactly the `buildZoneMaskFromGeometry` pattern.

## (D) The Phase-10 ink-mask + guard chain (exact lines) and bubble reusability

### Chain in `runTextRemovalCore` (`textRemoval.ts:407-501`)
1. **Dims/bytes law** `:409-419`: zone dims == image dims AND `zone.data.length == w·h` AND `rgba.length == w·h·4`, else `MASK_DIMS_MISMATCH` (×3 forms). Empty zone ⇒ `MASK_EMPTY:zone` `:420-421` (via `paintedBounds :160-177`).
2. **Ring extraction** `extractRingSamples :193-213`: clone zone, `morphBox(eroded, ringPx=2, false)` (`:200-201`), ring = `zone ∧ ¬eroded` (`:206`) — i.e. pixels INSIDE the zone within Chebyshev ≤2 of the zone's painted boundary. ⚠️ Correction to the briefing: **the ring samples INSIDE the region** (inner border band), not outside. The op that samples OUTSIDE is `analyzeFlatFill` (below).
3. **Plane fit** `fitBackgroundPlane` (`shared/cleaning/textRemoval.ts:260-329`): per-channel least-squares plane `c = α+βx+γy` (centered form for numerical stability `:132-200`); pass-1 → reject samples with Chebyshev residual > `outlierTau=48` → pass-2 on survivors; gates: survivors < `ringMinSamples=16` or `rejectedFrac > ringMaxRejectFrac=0.4` ⇒ `unreliable` (`:278-280`) ⇒ needs-cloud (`textRemoval.ts:425-434`).
4. **Pattern guard (10-24)** `textRemoval.ts:438-447`: `plane.rejectedFrac >= patternGuardRejectFrac (0.05)` ⇒ needs-cloud, both modes (constants `shared:60-64`; TR-07 dot-pattern rejected 0.139, `shared:53-57`).
5. **Fill mask** `:449`: `fillMode 'zone'` ⇒ clone of zone (user's explicit selection honored); `'ink'` ⇒ `inkMaskFromPlane :220-246`: per masked pixel, per-channel `|actual − plane| > inkTau=32` (Chebyshev, STRICT > — exact matches are not ink) ⇒ ink; then `morphBox(ink, inkDilatePx=1, true)` (`:240`); then ∩ zone (`:242-244`, "fill ⊆ zone literally"). Lifecycle: region ⇒ `'ink'`, mask-document ⇒ `'zone'` (`:992`).
6. **Interior-structure guard (10-24, ink mode only)** `zoneBackgroundStructured :352-388` @`:452-461`: examines `zone ∧ ¬fillMask` — what remains visible around the fill; flat route requires per-channel population std ≤ `interiorStdTau=10` (`:380-385`); gradient route requires mean Chebyshev residual ≤ `interiorResidualTau=8` (`:387`); n < 16 ⇒ false (trust the ring). Structured ⇒ needs-cloud (TR-07: dot pattern looked flat on ring survivors while interior was dotted, post-fix std≈60 — `:343-351`).
7. **Flat fill color** `resolveFlatFillColor :270-285`: FIRST `analyzeFlatFill(image, fillMask)` (`maskOps.ts:349-425`) — which samples **bbox(fillMask) ∖ fillMask** (the cavity background OUTSIDE the mask but inside its bbox — `maskOps.ts:354-356, 377-386`, min 16 samples `:388`, fillColor = per-channel MEDIAN `:389-395`); fallback = median of ring samples surviving `outlierTau=48` (`:278-284`). Then `runTraditionalOp solid-fill` `:465`.
8. **Gradient axis** `gradientFromPlane :297-340`: direction = mean (β,γ) across channels; if zero → strongest channel (`:303-316`); a/b = painted-bounds corners with min/max projection (deterministic first-wins `:317-338`); from/to = plane colors at a/b rounded (`planeColorAt :185-191`); degenerate ⇒ null ⇒ needs-cloud (`:476-485`). Then `runTraditionalOp gradient-fill` `:486-492`.
9. **Lifecycle armor** (outside the core): mask-doc decode via `maskFromPng` (alpha-only) + **binarize ≥128 inclusive** `textRemoval.ts:647` / `:977` (P07 law, `maskEditor.ts:167-169`); protect documents subtracted from the fill mask, `PROTECTED_FULLY` if emptied, re-apply if changed `:1006-1037`; `NO_INK` when region-mode affectedPx=0 `:1000-1002`.

### Reusable verbatim for bubble interiors
- The whole **ink-mask core**: `inkMaskFromPlane` (Chebyshev>32 + dilate 1px + ∩zone) — the mission's law, works unchanged on a bubble-interior zone.
- `runTraditionalOp` routing (solid-fill/gradient-fill), determinism, dims laws, ≥128 binarization, protect-subtract lifecycle, copy-on-write.
- `zoneBackgroundStructured` — for bubbles `zone∧¬fillMask` = interior background minus ink = the clean reference; this guard is what prevents "flatten to white rectangle over a halftone interior" (requirement B, `docs/stage-05/requirements-freeze.md:17`) — arguably even better-suited to bubbles than to captions.
- `resolveFlatFillColor`'s first branch: `analyzeFlatFill` fed the INK mask samples bbox(ink)∖ink = interior background around glyphs — exactly the bubble "clean reference".

### Needs redesign for bubbles
1. **The ring estimator position**: for text removal the ring (inner 2px band of the zone) is clean because text rarely touches the region border. For a bubble, the zone boundary sits just inside the border guard, so the ring hugs the border ring's inner AA edge — contaminated if the guard is thinner than (ring ink + AA band). The analogous clean reference is the **interior minus ink**, which is what `analyzeFlatFill` already computes; the PLANE should likewise be fit on interior∖(ink⊕dilate) rather than a boundary band (or the ring must be re-positioned/relied-on-less). The `ringChebyshev`-survivors fallback (`:278-284`) inherits the same contamination risk.
2. **Zone construction**: erosion today fires ONLY for `regionType==='thought'` (`textRemoval.ts:125-127`); Phase 11 needs a border-guard erosion for every bubble shape (polygon AND ellipse), i.e. a new `buildBubbleZoneMask` = `stampPolygon`/`stampEllipse` + `morphBox(guard, false)`.
3. **Empty-interior edge case**: `analyzeFlatFill` early-bails when the mask has no painted px (`maskOps.ts:372`) — a text-free bubble yields fillColor=null → falls through to the (contaminated) ring path; Phase 11 needs an explicit "already clean" outcome (analogous to `NO_INK`).
4. **Tail/shading preservation**: the guards protect against flattening patterns, but nothing in the chain models the tail or radial shading — tail exclusion must come from geometry (zone polygon) not morphology (see HYPOTHESES).

## (E) Traps

1. **Dilate-1px toward the border eating the ring** — FINDING: `inkMaskFromPlane` dilates ink by 1px Chebyshev BEFORE clipping to zone (`textRemoval.ts:240-244`); fill ⊆ zone is enforced by construction, so the ring outside the zone is byte-safe. The real exposure is the inverse: border-ring ink/AA leaking INTO the zone when the guard is too thin — leaked ink gets dilated and painted over with a hard edge adjacent to the ring, and the ring estimator's 2px band gets contaminated. HYPOTHESIS: guard must be ≥ ring-thickness + AA width + 1 (the +1 mirroring `inkDilatePx`) — needs corpus measurement like Phase 10's TR rows.
2. **AA halo law (A2-1)** — FINDING: measured on a 3px stroke (sharp/SVG pipeline): 768 AA-edge px, **46.1% survive α≥128, 53.9% dropped**; dropped-band luma min 128.0, p5 136, median 192, p95 240; 99 px <160 (clearly visible) (`phase-10-reports.md:1120-1122, 1282-1288`). The ≥128 decode law (`textRemoval.ts:647`) therefore drops over half the AA ring. **Neutralization (10-5)**: per-channel ink predicate (Chebyshev > 32 — catches ≥25% blends; the 25%-blend row is "covered only by the +1px dilation", `phase-10-reports.md:1547`) + `inkDilatePx=1` expansion of the ink mask before ∩zone. Measured result: residualCount 0 on all fill regions (`docs/stage-05/cleaning/text-removal.md:68`). Phase 11 inherits both mechanisms verbatim — and the bubble border's inner AA edge is the SAME phenomenon on the other side of the guard.
3. **sampled-fill single-color limitation** — FINDING: `applySampledFill` reads one pixel and delegates to `applySolidFill` (`traditionalEngine.ts:208-229`) — it cannot reproduce halftone/screentone patterns. Adjudicated NOT CLAIMABLE: "PATTERN (screentone dots): clone-stamp (same-image copy) only — no verb synthesizes dot patterns" (`phase-10-reports.md:1260`); TR-07 corpus row notes sampled-fill would be pinnable "if engine copies periodic tiles" — it does not (`:671`). The 10-24 guards (`patternGuardRejectFrac=0.05`, `interiorStdTau=10`) exist precisely to refuse flattening over patterns with honest needs-cloud. Implication for Phase 11: bubbles with screentone/halftone interiors (requirement B lists "halftones" as PRESERVE) must not be routed to solid/gradient/sampled fill — the guard chain is the enforcement, keep it.
4. **gradient-fill endpoint semantics** — FINDING: `t` is the clamped perpendicular projection onto the a→b axis (`traditionalEngine.ts:259`) — the gradient is strictly axis-aligned along a→b; diagonal/radial interiors are approximations (honesty note `textRemoval.ts:293-295`); a/b must be integer in-bounds pixel points (`GRADIENT_POINT_OUT_OF_BOUNDS`), degenerate a≡b rejected at the dispatcher (`GRADIENT_DEGENERATE`, `traditional.ts:241`); Phase 10 derives a/b as painted-bounds corners at min/max plane-projection (`textRemoval.ts:317-338`) — for a bubble interior, bounds = the zone's painted bounds, i.e., endpoints hug the guard ring.
5. **Feather is doubly forbidden** — FINDING: engine law 4 bans feather with edge-blend (`textRemoval.ts:19-21`); separately A3-3: feather undercuts removal on thin masks (`phase-10-reports.md:1141`); and any feather slope is binarized at α≥128 at engine boundaries (`textRemoval.ts:647`, `maskEditor.ts:168`) — a feathered guard is a no-op protection. Do NOT attempt to soften the fill-to-ring transition with featherRadius.
6. **morphBox is Chebyshev/square** — FINDING: eroding by r pulls corners in by r along diagonals too (square kernel), slightly more aggressive than a disk at 45°; conservative for a border guard (safer for the ring) but shrinks small bubbles faster. Also: in-place mutation (clone before erode if the original is needed — Phase 10's `extractRingSamples` clones at `:200`).

## HYPOTHESES (explicitly not verified in code)
- The border-guard width constant for Phase 11 (analogous to `thoughtErodePx=4`, which is a documented stopgap `shared/textRemoval.ts:44-45`) should be measured against corpus border-ring widths + AA band, not inherited blindly; 4px was never tuned to ring geometry.
- A bubble "clean reference" estimator fit on `zone ∖ (ink ⊕ dilate)` would be strictly more robust than the 2px boundary ring; the existing `extractRingSamples` shape (erode + XOR) generalizes to it by swapping the band source.
- Tail preservation likely requires the zone polygon to exclude the tail (geometry-level) — no morphology op can distinguish tail ink from text ink inside a zone that covers both.
- The ring estimator's `ringMaxRejectFrac=0.4` may be too lenient for bubble guards (border AA leakage rejects ring samples; at 0.4 a mostly-contaminated ring can still pass) — Phase 11 adversarial tests should probe this.

**Bottom line**: the Phase-11 substrate is fully present and battle-tested — `stampPolygon`/`stampEllipse` + `morphBox(erode)` for the guarded zone, `inkMaskFromPlane` + the 10-24 guard chain for ink∩zone, and `runTraditionalOp('solid-fill'|'gradient-fill')` as the ONLY sanctioned egress (edge-blend/feather banned by law 4 / A3-1 / A3-3). The one genuine design delta is re-positioning the background estimator from the boundary ring to the interior-minus-ink reference, plus a border-guard constant and zone builder for all bubble shapes.

---

# J03 · Phase-10 Precedent Deep-Read — Report for the Phase-11 (FR-T5-002 Bubble Cleanup) Panel

## 0. Ground truth (FINDINGS)

| Element | File | Size @ HEAD |
|---|---|---|
| Pure contract | `src/shared/cleaning/textRemoval.ts` | 462 L ✓ |
| Main engine | `src/main/services/cleaning/textRemoval.ts` | 1,239 L ✓ |
| Corpus generator | `scripts/gen-text-removal-corpus.mjs` | 693 L ✓ |
| Golden generator | `scripts/gen-text-removal-golden.mjs` | 379 L ✓ |
| Evidence generator | `scripts/text-removal-evidence.mjs` | 366 L ✓ |
| Tests | 5 files | 3,474 L ✓ |
| Landing doc | `docs/stage-05/cleaning/text-removal.md` | 94 L |

⚠ **Count discrepancy (FINDING):** the landing doc claims **97 tests** (contract 27 · engine-offline **34** · store-path 14 · golden 5 · adversarial 17 — `docs/stage-05/cleaning/text-removal.md:18`), but HEAD contains **89** (`it(` counts: contract 27, engine-offline **26**, adversarial 17, store-path 14, golden 5). Line totals match exactly (3,474), so the doc's engine-offline number is a pre-landing overcount. **Phase 11 must count from the suite, not the doc, and reconcile its own doc numbers against `vitest run` output.**

⚠ **Path correction (FINDING):** the mission's assumed path `tests/unit/cleaning/text-removal-*.test.ts` does not exist. Actual convention is **flat** `tests/unit/cleaning-text-removal-*.test.ts` + `tests/integration/cleaning-text-removal-*.test.ts`. Vitest auto-globs `tests/**/*.test.{ts,tsx}` (`vitest.config.ts:15`) — no registration list to edit.

## (A) COPY-MAP — what Phase 11 replicates verbatim, with citations

### A.1 Naming skeleton (replicate exactly, swap the feature token)

- Files: `src/shared/cleaning/bubbleCleanup.ts` · `src/main/services/cleaning/bubbleCleanup.ts` · `scripts/gen-bubble-cleanup-corpus.mjs` · `scripts/gen-bubble-cleanup-golden.mjs` · `scripts/bubble-cleanup-evidence.mjs` · `tests/fixtures/corpus/bubble-cleanup/` · `tests/fixtures/cleaning/bubble-cleanup-golden.json` · `docs/stage-05/cleaning/bubble-cleanup.md`. Precedent: all Phase-10 paths (§0).
- Identifiers: `TEXT_REMOVAL_ENGINE_VERSION` → `BUBBLE_CLEANUP_ENGINE_VERSION` (shared:20); `TEXT_REMOVAL_BOUNDS` → `BUBBLE_CLEANUP_BOUNDS` (shared:60-64); `TextRemovalRoute` (shared:32), `TextRemovalIssueCode` 10-code union (shared:334-344), `TextRemovalIssue{code,field}` (shared:347-350), `TextRemovalParams` (shared:359-371), `validateTextRemovalParams` (shared:408-462); engine side: `RegionGeometryInput` (engine:96-102), `buildZoneMaskFromGeometry` (engine:113-129), `TextRemovalCoreInput/Result` (engine:135-150), `runTextRemovalCore` (engine:407-501), `TextRemovalDeps extends CleaningInpaintDeps` (engine:514-516), `TextRemovalOutcome` frozen `CANDIDATE|FAILED` union (engine:519-528), `runTextRemoval` (engine:812-1239), `DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT` (engine:90-91).

### A.2 The pure-contract law (shared/cleaning/textRemoval.ts)

- **Zero-imports law**, stated in header (shared:4-8): the shared layer is *types + pure validation + pure math only* — no sharp, no `node:`, no network, no main-process imports; compiles under BOTH tsconfigs (main + renderer); every number is bitwise-deterministic IEEE-754, no RNG, no state. The engine consumes the contract and never redefines it (shared:5-6).
- **Header pattern** (shared:1-15): Arabic law-comment block citing the central adjudications (`التحكيمات المركزية 10-1/10-7` → Phase 11 cites 11-x), followed by a "route map" paragraph explaining the estimator decision in prose. Section banners: `// ---- الإصدار ----` (shared:17), `// ---- المسار ----` (shared:22), `// ---- الحدود المجمدة ----` (shared:34), estimator section (shared:66), validator section (shared:331).
- **Frozen bounds object** (shared:60-64): single `as const` object, 15 values, with a doc block (shared:35-59) explaining **each bound + its adjudication number**, opened by "تُثبَّت حرفياً بالاختبارات؛ تغييرها كسر للعقد" (pinned literally by tests; changing it is a contract break — enforced by `bounds-literal-freeze` test, contract-test:59).
- **Internal helpers are not exported** ("عقد الوحدة الأعلى مغلق" — the unit's surface stays closed, shared:99): `PlaneCoefficients`, `ID_SEGMENT_RE` (a *mirror*, not an import, of validation.ts's regex — shared:108-109), `isPlainObject`, epsilon constants (shared:111-120).
- **Validator conventions** (shared:400-407): first-issue-wins deterministic order, documented field conventions (absence reported on `regionId`, ambiguity on the *extra* field `maskDocumentId`), empty-array-legal semantics (shared:435), "checked whenever present, not method-conditional" cloud fields (shared:356-358).

### A.3 The engine laws (main/services/cleaning/textRemoval.ts)

Header enumerates **6 binding laws with citations** (engine:6-37) — Phase 11 copies the shape:
1. **Zero-network via single static import**: only network egress is the static `runCleaningInpaint` import (engine:73); the traditional path never touches it (engine:8-12).
2. **Dims law**: mask MUST equal image dims literally; any variance ⇒ classified `MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>`, never silent resize (engine:13-15; enforced engine:409-419, 929-936, 945-947, 969-976).
3. **Single decode law**: `maskFromPng` alpha-only + binarize ≥128 inclusive at the engine boundary (engine:16-18, 645-648, 977).
4. **No blur ever**: fills go through `runTraditionalOp` with `solid-fill`/`gradient-fill` only; `edge-blend` forbidden (engine:19-21) — statically enforced by adversarial tests (adv:824-846).
5. **Non-destructive**: original read-only; all writes via `storeCleanupArtifact` write-once (engine:22-23).
6. **PNG-only this phase** ⇒ `INPUT_DECODE_FAILED` otherwise (engine:24-25).
Plus a **classified error-string catalog** (engine:27-37): every code's exact payload format documented for the tests, incl. the cancellation shape (`AI_CANCELLED` ⇒ job CANCELLED, outcome FAILED with `'AI_CANCELLED: …'` — engine:33-35, 1188-1207) and the pre-determination route convention (traditional ⇒ `needs-cloud`, cloud ⇒ `cloud-dispatch`, engine:36-37, 864).

### A.4 The core pipeline shape (`runTextRemovalCore`, engine:390-501)

Order is load-bearing: dims/bytes laws → `MASK_EMPTY` → **estimator** → unreliable ⇒ needs-cloud **with a fresh clone, zero side effects** (engine:425-434) → **pattern guard** both modes (engine:438-447) → fill mask by mode (`ink` = detect+dilate+∩zone, engine:220-246; `zone` = user mask authoritative, engine:449) → **interior guard** ink-mode only (engine:452-461) → apply via `runTraditionalOp` only (engine:463-500). Empty-ink returns a normal route with `affectedPx=0` — the *lifecycle* rejects it (`TEXT_REMOVAL_NO_INK`), keeping the core pure (engine:403-405, 999-1002).

### A.5 The lifecycle (`runTextRemoval`, engine:780-1239)

Mandatory 8-step order (documented engine:780-811): (1) pure validate ⇒ classified throw, no job row for garbage (engine:822-830) · (2) page row ⇒ `PAGE_NOT_FOUND` throw pre-job (engine:832-835) · (3) `insertCleanupJob` PENDING **with the FR-T5-013 replay snapshot** (engine:852-861) · (4) READY · (5) semantic gates as *auditable FAILED jobs*: region re-read at dispatch (**TOCTOU closure**, engine:874-879), cross-page rejection (engine:876-879), locked+`overrideLocked` (engine:880-882, 899-901), anchor containment→bytes→sha256→decode chain (engine:907-928), dims (engine:929-936), mask-document version resolution (engine:944-981), `MASK_EMPTY` (engine:982-984) · (6) RUNNING (engine:986) · (7) work: traditional core → needs-cloud ⇒ `FAILED TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable` (engine:996-998) → NO_INK before protect-clip (engine:999-1002) → **protect re-clip**: all live `kind='protect'` docs for the page + `protectDocumentIds`, subtract, `PROTECTED_FULLY` refusal, **re-apply the fill op on the shrunk mask** (engine:1006-1037) → encode → `storeCleanupArtifact` with `providerMeta {engine, route, engineVersion, fillColor|gradient}` (engine:1038-1059) → CANDIDATE. Cloud: `MaskSpec` build (engine:1077-1100) → **`assertImageSpace` gate** ⇒ `MASK_SPEC_INVALID:<code>@<field>` (engine:1101-1113) → request with **budget guard** `{estimatedCostUsd, spentUsd, perPageUsd, ledgerId: 'cj:<jobId>', singleFlightKey: '<jobId>:<pageId>:<regionId|->', billableNoRetryOnTimeout: true}` (engine:1114-1131) → `runCleaningInpaint` only (engine:1132-1139) → `PROVIDER_DIMS_MISMATCH` / `UNSUPPORTED_OUTPUT_MIME` guards (engine:1140-1150) → artifact with **mock flag + وهمي warnings verbatim, never stripped** (engine:1162-1170) · (8) catch-all: no unhandled throw after job creation (engine:1185-1238).

### A.6 FR-T5-013 replay snapshot (`buildRequestSnapshot`, engine:730-756)

Written into `cleanup_jobs.request` at insertion, before the route is known: `{...requestMeta, zone:'region'|'mask-doc', regionId, regionType, bbox, polygon (rounded ints, JSON-serializable only), locked, maskDocumentId, maskVersion, bounds: {...SPREAD}, engineVersion, method, cloudPrompt?}` — **reserved keys override colliding requestMeta keys** (spread-first order, engine:737-753); honest nulls when the region row is missing (engine:726-728).

### A.7 Supporting patterns to copy

- `loudLog` — protect-skip is never silent: `deps.log` + `console.warn` always (engine:651-654); `loadProtectMasks` skips-not-throws on every failure mode with dims check + binarize (engine:662-720).
- `failJob` — classified failure after job creation never throws (engine:759-777).
- Row mirrors + `readRegionRow` corrupt-geometry ⇒ null ⇒ `REGION_NOT_FOUND` (engine:570-614).
- Copy-on-write `cloneRgba` (engine:180-182); `paintedBounds` (engine:160-177); `planeColorAt` clamp+round-half-up (engine:185-191).

## (B) The reusable math + interior-classification proposal

### FINDINGS (math reusability)

- **`fitBackgroundPlane` is mathematically generic** — nothing in `leastSquaresPlane`/`fitBackgroundPlane` (shared:132-329) knows about rings. It consumes arbitrary `{x,y,r,g,b}` samples; the only ring coupling is the *name* `RingSample` and the bound names (`ringMinSamples`, `ringMaxRejectFrac`). It is reusable **verbatim** for any sample set, including bubble interiors.
- Its 2-pass outlier rejection exists precisely to reject ink/structure minorities (shared:245-247) — exactly the property a bubble interior needs (minority text ink inside majority background).
- The 10-24 guards **already are an interior classifier**: `zoneBackgroundStructured` (engine:352-388) tests the *visible background* (`zone ∧ ¬fillMask`) for flat-shape (per-channel population std ≤ `interiorStdTau` 10) / gradient-shape (mean Chebyshev residual vs plane ≤ `interiorResidualTau` 8); `patternGuardRejectFrac` 0.05 detects periodic structure via ring rejection fraction (engine:438-447; TR-07 measured 0.139 — shared:55-57).
- Numerical robustness is already bubble-scale-proof: centered coordinates avoid catastrophic cancellation at ~12,000px offsets (shared:122-131); degenerate axes/collinear strips drop deterministically (shared:167-195).
- The corpus **already has a bubble primitive**: `bubble(cx,cy,rx,ry,lineCount)` = white ellipse `#ffffff`, stroke `#222` **width 3** (corpus:95-102), with the padding law keeping the 2px sample ring inside the container (corpus:15-17, 512-517).
- `thoughtErodePx` (4px erosion for wavy thought borders, engine:125-127) is the direct precedent for keeping away from non-straight borders.

### HYPOTHESES (for the main agent to rule on — this is the key Phase-11 divergence)

- **H1 — no ring inside a bubble; sample the interior.** A 2px ring at a bubble-zone boundary samples the *border stroke itself* (corpus stroke width 3 > ringPx 2) — contaminated by design. Proposal: erode the zone by a new bound `borderClearPx` (must exceed expected stroke widths; 4–6px, echoing `thoughtErodePx`) to clear the border, then take **interior pixels NOT in the ink mask** as the sample set, passed to the unchanged `fitBackgroundPlane` as `RingSample[]` (or a renamed alias).
- **H2 — bootstrapping the ink mask without a prior ring (chicken-and-egg Phase 10 solved via the ring).** Option (a): pass-0 robust estimate = per-channel **median** of eroded-interior pixels (median tolerates minority ink; interiors are majority background), ink = Chebyshev > `inkTau` vs that, dilate, ∩ eroded-interior. Option (b): run `fitBackgroundPlane` itself as pass-0 on ALL interior pixels (outlier rejection drops ink), detect ink vs the fitted plane, then **refit on the non-ink set** for the final classification. Option (b) reuses more machinery and needs no new math; option (a) is cheaper. Recommend (b) unless profiling says otherwise.
- **H3 — promote the 10-24 guards from guard to primary classifier.** For bubble interiors: flat ⇔ plane span ≤ `flatSpanTau` AND sampled-background std ≤ `interiorStdTau`; gradient ⇔ span > `flatSpanTau` AND mean residual ≤ `interiorResidualTau`; pattern/texture ⇔ `rejectedFrac ≥ patternGuardRejectFrac` or residual > tau ⇒ needs-cloud. This reuses all three pinned constants with their exact Phase-10 semantics (TR-07's dotted interior is the calibration point).
- **H4 — sample-count scaling.** Interiors are large (a 400×260 ellipse ≈ 80k px). `fitBackgroundPlane` is O(n) so full-interior works and stays deterministic; a deterministic capped subsample (fixed stride, no RNG) is faster but adds a knob. Default recommendation: full interior (smaller diff, no new bound); revisit only if the golden eval gets slow.
- **H5 — route vocabulary and fill-mask shape need a scope ruling.** If FR-T5-002 = interior re-fill with **border preservation** (the Phase-10 doc explicitly deferred "bubble-border preservation" to row 11 — `docs/.../text-removal.md:87`), the fill mask is closer to Phase-10's `zone` mode on an eroded zone (border band excluded) than to ink mode, and a "border-band preservation" guard (e.g. refuse when the border itself is not a clean stroke) may need its own bound. If FR-T5-002 also covers whole-bubble removal (border + interior + background reconstruction *outside* the bubble), that's a THIRD sample domain (page background outside the bubble) where the Phase-10 ring logic applies almost unchanged. **The main agent must pin FR-T5-002's scope before the contract is frozen.**
- **H6 — span semantics carry over.** `fitBackgroundPlane` measures span at the sample-range corners (shared:281-308); for interior sampling the range = interior extent, so flat/gradient classification works unchanged. Radial/vignette (non-linear) interiors classify `unreliable` ⇒ needs-cloud — honest and consistent with the flat+linear-only capability register.

## (C) Corpus / golden / evidence mechanics that transfer 1:1

### C.1 Corpus generator (`gen-text-removal-corpus.mjs`)

- **Five generator laws, header-enforced** (corpus:7-20): (1) font-free law — text = colored rects only, zero `<text>/<tspan>/font-family` (any font dependency = non-determinism = forbidden); (2) determinism — hardcoded coordinates, no RNG/clock, every page rendered **twice** with byte-identity demanded (corpus:591-597); (3) **clean-pair gate** — clean = same SVG minus ink elements; decode both, `diffCounts` must yield `outside===0 && inside>0` (identical pages = broken case), else exit 1 with **no partial writes** (corpus:604-609, 640-644); (4) region-padding law — bbox = ink cover + ≥8px each side AND stays inside the container so the 2px ring lands on true container background (corpus:15-17, 499-517); (5) legacy corpus byte-untouched, builders re-implemented not imported (corpus:18-20).
- **The miter-leak catch story** (corpus:138-188, `strokedPathCover`): stroke rides the path (half in/half out); at sharp vertices the miter extends `(w/2)/cos(ψ/2)` — far beyond ±w/2 at starburst tips. **The clean-pair gate caught 6–17px leaking outside the naive cover on the generator's first run.** Fix: include both miter-tip candidates (capped at 2w = default miterlimit 4, above which SVG switches to bevel), point-in-polygon test for the outer tip (corpus:126-136). Phase 11's corpus must keep this exact function for any stroked bubble borders, or it will re-learn the same lesson.
- Structural checks per region: integer `coverOfRect` (floor/ceil so every AA-affected pixel is inside, corpus:253-259); non-empty on-page textRects; ≥RING_PX page-edge clearance; container containment with ring slack (ellipse corner test / rect inner test, corpus:277-299); **region bbox non-overlap** for multi-region cases (corpus:525-532).
- **Manifest schema** (corpus:612-660): `{version:1, generatedAt: STAMP ('P10 fixed-stamp (deterministic — no live clock)'), sharpVersion, vipsVersion, caseCount, cases:[{caseId, category, page, width, height, pageSha256, cleanSha256, background, regions:[{regionId 'TR-XX:rN', regionType, bbox[x,y,w,h], polygon, locked, textRects, expectRoute, asserts}]}]}`. Three frozen assert bands: FLAT `{residualTol 8, residualMaxCount 0, outsideDiffExact true}`, GRADIENT `{residualTol 8, gradientResidualMaxFrac 0.005}`, CLOUD `{all null}` (corpus:49-51).
- **Post-write verification**: re-read every file from disk, sha256 must equal the manifest stamps, else exit 1 (corpus:662-674).
- **PNG-byte honesty note** (corpus:30-33): PNG-file shas are not cross-platform-stable across sharp versions; only in-run determinism is claimed.

### C.2 Golden generator (`gen-text-removal-golden.mjs`)

- **Raw-RGBA law**: sha256 over raw output RGBA pre-encode; PNG container bytes never pinned (P08 law) — header + NOTE (golden:3-4, 59-65).
- **Live-engine evaluation**: `execFileSync('npx', ['tsx', '-e', EVAL_SRC])` importing the live engine + contracts via `file://` URLs (golden:52-54, 190-196, 203-210). **The `TSX_TSCONFIG_PATH` trick**: the `--tsconfig` CLI flag hangs in this environment when the eval'd module pulls a named `@shared/*` import (via `ai/errors.ts` ← `cleaningInpaint`); the **env var works** — used exclusively, documented as a burned-once lesson (golden:15-18, 203-210; evidence:210-222). `tsconfig.node.json` is the target.
- **Two-pass refuse-on-drift**: the WHOLE eval runs twice; stdout must be byte-identical or nothing is written (golden:334-340).
- **Corpus integrity gate before any measurement**: disk shas == manifest for dirty AND clean (golden:214-224).
- **Order guards**: `EXPECTED_CASE_ORDER` literal array, caseCount/regionCount (14/31) exact, no duplicate regionIds (golden:66-70, 227-247).
- **Eval mechanics**: regions **chained on the evolved image** (`cur = r1.out`) — region independence; core run TWICE per region on independent input copies for in-pass determinism proof (golden:144-175); metrics math re-implemented inline (self-contained eval — the .mjs cannot import the TS helper): `countResidual` (Chebyshev > tol inside zone), `countOutsideDiff` (byte-exact all-4-channels outside zone), `maxChannelErr`, `zonePx` (golden:82-133).
- **Integrity gate** (golden:249-303): hex64 sha shape; `deterministic === true`; **route must equal manifest `expectRoute` — route drift refuses the golden**; `outsideDiffCount === 0`; flat ⇒ `residualCount ≤ residualMaxCount` (0); gradient ⇒ `residualCount/zonePx ≤ gradientResidualMaxFrac`; **needs-cloud pinned BOTH ways: `affectedPx === 0` AND outRgbaSha256 == input hash (refusal never alters the image)** (golden:294-299) — the TR-07 both-ways refusal pin.
- **Fixture pins live versions**: engine + traditional + corpus-manifest + sharp/vips all read from the live modules/manifest (golden:351-364). Cloud path never fingerprint-pinned (row 33).

### C.3 Evidence generator (`text-removal-evidence.mjs`)

- Same eval + integrity-chain pattern (evidence:54-71, 224-234).
- **Gate asymmetry (important)**: expected-fill region that the engine REFUSES ⇒ **failure** ("no certificate possible" — prevents an all-refusing engine from minting green empty evidence, evidence:250-253); route mismatch in the other direction ⇒ **warning only**, recorded honestly in evidence.json (evidence:39-41, 163-165); needs-cloud refusal that altered the image ⇒ warning (evidence:166-169).
- **Triptych**: `[dirty | clean-reference | engine-out]` side-by-side, 8px separators on `#1b1b1b`, ×0.5 **nearest-kernel** downscale when total width > 2000px; sharp pitfall documented — composite at full size FIRST, resize in a second pipeline (resize in the same pipeline precedes composite and fails) (evidence:289-315).
- `evidence.json` schema: `{version:1, engineVersion, corpusManifestVersion, cases:[{caseId, regionId, route, affectedPx?, residualCount?, outsideDiffCount?, maxChannelErr?, deterministicTwoRun?}]}` (evidence:345-350) — needs-cloud entries carry route only.
- Write only after all gates green; refuse ⇒ exit 1, no partial writes (evidence:334-353).

### C.4 Consumer-test mechanics (also 1:1)

Golden test = **live recompute** through the engine, not fixture equality (golden-test:238-257), version tripwire incl. sharp/vips (golden-test:196), originals-hash invariant after the run (golden-test:333); store-path uses a real tmp project via `makeContext`, corpus manifest read literally (no hardcoded coords — store-path:55-88), `MOCK_WARNING` Arabic string pinned verbatim (store-path:90-91); adversarial adds **mutation-verification** (tampered sha / residualCount 0→1 / route flip must all be CAUGHT — adv:1008) and **cross-artifact consistency** evidence≡golden≡manifest over all 31 regions (adv:1055-1092).

## (D) Test-file taxonomy Phase 10 landed (Phase 11 plans the same shape)

**5 files, 89 tests at HEAD** (doc claims 97 — see §0). Roles and coverage:

| # | File (actual path) | L | Tests | Role |
|---|---|---|---|---|
| 1 | `tests/unit/cleaning-text-removal-contract.test.ts` | 469 | **27** | Pure-contract proofs: all 15 bounds frozen literally; version stamp; all 10 issue codes + happy paths; first-issue-wins order; `fitBackgroundPlane` exact coefficient recovery (flat/x-gradient/diagonal), outlier rejection, gate boundaries (rejectedFrac exactly 0.4 passes — strict >), unreliable/degenerate cases (chessboard residual 40, empty set, vertical/horizontal/collinear strips, span 4-vs-5 boundary), double-run deep-equal. |
| 2 | `tests/unit/cleaning-text-removal-engine-offline.test.ts` | 748 | **26** | Core offline on synthetic buffers only (no sharp/PNG/db/network; fetch strangler armed `beforeAll`); 3 dims-law throws + MASK_EMPTY; flat happy path (fillMask ⊆ zone, +1px dilation exact, byte-identity outside); inkTau boundary (32 not ink / 33 is — strict >); A4-gate ring-median fallback; gradient happy; **both 10-24 guards in both modes** + trust-ring (<16 px skips interior guard); zone mode (user authority, no interior guard); needs-cloud result shape (fresh clone, nulls, 0); `buildZoneMaskFromGeometry` (edge clip, fully-outside ⇒ empty, concave polygon notch, thought erosion, 8-type equality); double-run sha256; static zero-fetch scan + sharp/vips tripwire + closing strangler assertion. |
| 3 | `tests/unit/cleaning-text-removal-adversarial.test.ts` | 1,262 | **17** | A1 totality fuzz (320 seeded iters: route vocabulary, byte-identity, subset, determinism, non-mutation, no-throw) + classified-throws-only + degenerate shapes (0×0, 1×1, full-canvas ⇒ needs-cloud pinned); A2 pattern-blindness regression (36 seeded dotted iters, both modes — the 10-24 regression suite); A3 AA-halo (dilation covers 25%-coverage edge) + **bounded-limitation pin** (low-contrast ramp survives — documented, not hidden); A4 forbidden-op static scan + op-literal allowlist + zero-network strings; A5 golden mutation-verification (live recompute + tamper detection); A6 cross-artifact consistency; A7 bounds-tamper tripwire; A9 concurrent same-region lifecycle race; A8 zero-network strangler closing. |
| 4 | `tests/integration/cleaning-text-removal-store-path.test.ts` | 656 | **14** | Full lifecycle on a real tmp project with real corpus pages: region happy path (CANDIDATE + artifact + replay snapshot + original untouched); TR-07 honest refusal FAILED; locked + override; **TOCTOU lock race**; anchor-stale (pages.hash tamper); mask-doc zone mode; NO_INK; cloud honesty triple (no provider ⇒ AI_CAPABILITY_MISSING / no deps ⇒ pre-job throw / mock ⇒ CANDIDATE with وهمي warning verbatim + full ledger); re-execution = new job (two candidate dirs); review supersede flow; protect re-clip (protected ink byte-preserved); zero-network armed + originals untouched. |
| 5 | `tests/integration/cleaning-text-removal-golden.test.ts` | 339 | **5** | Fixture shape + live stamps + corpus chain + case order; golden hashes (live recompute === pinned sha/route/affectedPx for all 31); bands & measurements (flat residual 0, gradient frac in band, outsideDiff literal 0, TR-07 both-ways); double-run determinism subset; originals hash invariant. |

Phase-11 mirrors: `cleaning-bubble-cleanup-contract` / `-engine-offline` / `-adversarial` (unit) + `cleaning-bubble-cleanup-store-path` / `-golden` (integration). Shared helper to reuse: `tests/helpers/imageMetrics.ts` (120 L, pure: `chebyshevPx/countResidual/countOutsideDiff/maxChannelErr`) — and the .mjs generators must keep their inline re-implementations in sync with it (the Phase-10 discipline).

## (E) Honest limitations Phase 10 declared — Phase 11's carry-forward register

From `docs/stage-05/cleaning/text-removal.md:81-90` (§7) plus in-file honesty notes:

1. **Traditional capability = flat + linear-gradient ONLY.** Pattern/texture/line-art/complex ⇒ honest `needs-cloud` FAILED (never a fabricated candidate — ruling 10-1). Cloud is honestly **NOT AVAILABLE** (all 7 providers Tier-2 not-available, P09; no credentials, no consented budget) — **no shipped artifact may cite provider success (row 33)**.
2. **PNG originals only** (`decodeImagePng`); non-PNG ⇒ `INPUT_DECODE_FAILED` (documented; later phase).
3. **Full-canvas zones ⇒ needs-cloud** (the ring is empty — no in-canvas surrounding background; I10 F-1, pinned). *Phase-11 adaptation needed: a full-canvas bubble has no outside background at all — likely the same refusal, but the H1 interior sampling makes "full-canvas" a different question; rule on it.*
4. **Low-contrast AA ramps can survive flat-fill** (sub-inkTau pixels ≥2px from detected ink, contrast ≤ ~42 — bounded by 10-5, I10 F-2, pinned as current behavior, surfaces in Phase-16 UI expectations).
5. **thought regions get 4px erosion, not scallop-aware masks** (10-8) — and crucially: **"bubble-border preservation is row 11's territory"** — i.e. Phase 10 explicitly deferred border handling to Phase 11. Phase 11 must now either deliver it or re-declare a sharper limitation.
6. **Store crash-window + projectId decoration are inherited P05 substrate limitations** (writeOnce→INSERT without transaction; no RUNNING recovery) — documented (10-15), not fixed (additive-only discipline); FR-T5-013/row 21 owns recovery.
7. **No renderer/IPC wiring** (Phase 16) · **no batch orchestration** (FR-T5-012) · **no CommandStack/history integration** (row 19) · **PSNR/SSIM = Phase-20** (10-22, no dead code).
8. **Corpus category identity for 18–19 is the P05-D08 HYPOTHESIS-label working default** (owner-autonomy directive 2026-11-09) — **reconcile before Phase-20 freeze**. Phase 11's corpus will add cases and must not silently bless the 18–19 identity.
9. **PNG byte-stability honesty** (corpus:30-33): manifest/golden shas over PNG *file* bytes are not cross-platform-stable across sharp builds; only in-run double-render determinism is claimed; the golden pins raw-RGBA only (P08), with sharp/vips as tripwires.
10. **Process honesty**: I06's report channel died after its files landed; the coordinator read the modules and ran the gates personally (doc §7.8). Plus the §0 test-count discrepancy (97 claimed vs 89 present) — Phase 11's doc must count from the suite.

## Next actions for the main agent

1. **Rule on H5 first** (FR-T5-002 scope: interior-refill-with-border-preservation vs whole-bubble-removal vs both) — it determines the route union and fill-mask shape before the contract freezes.
2. Adopt H1–H3 (interior sampling + fitBackgroundPlane reuse + guard-promotion) or overrule with reasons; decide H4 (full interior vs capped stride).
3. Mirror the copy-map (§A) exactly; diverge only at the estimator entry (ring → interior) and the bubble-specific bounds.
4. Port §C mechanics 1:1 — especially the clean-pair gate + `strokedPathCover` (miter law), two-pass raw-RGBA golden with the both-ways refusal pin, `TSX_TSCONFIG_PATH`, and the evidence gate asymmetry.
5. Plan the 5-file test shape (§D), and pin Phase 11's own honest-limitation register from day one (§E), including the border-preservation position and the 18–19 identity reconciliation.

---

# J04 · Phase 11 (FR-T5-002 Bubble Cleanup) — Corpus + Generator + Measurement Design

Repo `fresh-clone-s5p11` @ `7370187` (branch `stage-5/ai-cleaning-redrawing`), read-only. All coordinates below are advisory geometry; the emitted `manifest.json` is the single source of truth and every invariant is **enforced programmatically by generator self-checks** (the P10 discipline).

## PART 0 — FINDINGS (substrate, file:line)

**F-1 · Legacy primitives** (`scripts/gen-corpus.mjs`): `textLines` rects-as-text `:11-20`; `bubble()` = white ellipse, `stroke #222 width 3` `:22-27`; `pageSvg` w/ gradient defs `:29-39`; sharp render `:41-45`; `golden.json` schema (seed/expectPolygon/flatFill, coarse 4-vertex polygons) `:87-123`.

**F-2 · P10 corpus generator = the pattern to mirror** (`scripts/gen-text-removal-corpus.mjs`, 694 L): five binding laws in header `:7-28` (font-free; determinism via fixed coordinates — no RNG; clean pair = same SVG minus ink only; region padding ≥8px; legacy byte-untouched, primitives re-implemented verbatim, no import `:18-20`). Assert bars `:49-51` (FLAT `{residualTol:8, residualMaxCount:0}`, GRADIENT `{residualTol:8, gradientResidualMaxFrac:0.005}`, CLOUD all-null). Backgrounds incl. `DOTS_BG {pitch:12, dotR:2.5, fg:'#3a3a3a', bg:'#e8e8e8'}` `:57`. **Miter lesson**: stroked-path covers leak 6–17px beyond naive ±w/2 at sharp vertices; solved by `strokedPathCover` with miter cap `min(half/cos(ψ/2), 2·strokeW)` `:138-188`. `patternDefs` `:215-222`; `pointInPolygon` even-odd `:126-136`; case defs `:303-478`; bbox non-overlap check `:524-532`; clean-pair gate `diffCounts` (diff confined to ∪textRects, `outside===0 && inside>0`) `:558-570`; double-render bit-determinism `:590-597`; refuse-and-exit-1, zero partial writes `:640-646`; manifest with `pageSha256`/`cleanSha256` over PNG files `:612-625` (cross-platform PNG-byte stability explicitly *not* claimed `:30-33`); post-write sha re-verification `:663-674`.

**F-3 · P10 golden generator** (`scripts/gen-text-removal-golden.mjs`): raw-RGBA law — sha256 over raw output RGBA pre-encode, PNG container never pinned `:2-4, 59-65`; live-engine import via `npx tsx -e` with `TSX_TSCONFIG_PATH` (not `--tsconfig`) `:15-18, 203-210`; two-pass bit-identical eval or no golden `:334-340`; integrity gate: route equality `:274-277`, `outsideDiffCount>0` rejection `:278-280`, flat residual band `:281-283`, gradient fraction `:284-293`, **needs-cloud honest-refusal pins (affectedPx=0, output==input)** `:294-299`; TR-07 refusal golden-pinned with out-hash = in-hash `:28-30`. Consumer test exists: `tests/integration/cleaning-text-removal-golden.test.ts`.

**F-4 · Measurement helpers** (`tests/helpers/imageMetrics.ts`, 120 L): `countResidual(out, clean, mask, tol)` `:76-88`; `countOutsideDiff` — 4-channel bit-exact outside mask `:91-105`; `maxChannelErr` `:108-120`; `luma601` `:58-61`; loud-failure law `:24-27`; self-contained-mirroring law (TS helper vs mjs generators re-implement verbatim) `:6-9`.

**F-5 · Frozen skeleton** (`docs/stage-05/agents/phase-04-reports.md`): categories 1–5 quoted → row 11 `:927`; §5(a) table: counts 2+2+2+2+2, "SVG ellipse/polygon/path + dot `<pattern>` screens … add tails (path), scalloped clouds, patterned interiors" `:955-959`; §5(d)-B border-preservation assertions `:975`; §5(c) regression mechanism (fingerprint traditional only, cloud never pinned) `:970`; metric policy NFR-T5-007 `:968`; no image-metric packages exist (`package.json:21-33`) → pure-JS only `:920`.

**F-6 · Engine substrate**: `RegionGeometryInput {regionId, regionType, bbox, polygon|null, locked}` and `buildZoneMaskFromGeometry` (polygon≥3 ⇒ `stampPolygon`) `src/main/services/cleaning/textRemoval.ts:96-129`; route union `flat-fill|gradient-fill|needs-cloud` `:144`; route decided by ring-sampler + patternGuard (the 10-24 lesson, comment `:435-437`); `stampPolygon` even-odd scanline at pixel centers `yc=y+0.5` `src/main/services/editor/maskOps.ts:91-115`. `RegionType` frozen 8-union `src/shared/domain/types.ts:8-16`. FR-T5-002: "preserving border/tail/shading/texture … no auto white-rectangle flattening" `docs/stage-05/requirements-freeze.md:47`.

## PART A — The 10-case table (11 bubbles)

Case ids `BC-01..BC-10` (files `bc-NN.png` / `bc-NN.clean.png`). All pages use flat `#c8c8c8` background unless noted; borders `#222`; text ink `#111` rects via `textLines` (font-free law). `inkClearance` = min distance from any text-rect cover to the inner stroke edge (measured by the generator with the Part-C zone math and asserted against the promised band).

| Case | Cat | RegionType | Dims | Bubble geometry | sw | Tail polygon | Interior | Text | Expected route |
|---|---|---|---|---|---|---|---|---|---|
| BC-01 | 1 bordered speech | dialogue | 900×1200 | ellipse (450,380) rx200 ry130 | 3 | — | flat-white | `textLines(310,338,280,3,28)`; clearance ≥30 (measured ~50) | flat-fill |
| BC-02 | 1 (multi-bubble) | dialogue ×2 | 900×1200 | A: ellipse (250,320) rx150 ry95 · B: ellipse (640,760) rx170 ry105 | 3 | — | flat-white | A: `textLines(145,292,210,2,28)`; **B: `textLines(453.5,739,250,3,28)` engineered so the block's left edge sits ≈3px from the inner stroke edge (asserted band 2.5–4px)** | flat-fill (both, per-bubble) |
| BC-03 | 2 burst | dialogue | 900×1200 | 12-vertex jagged star, center (450,400), even i: R=175, odd i: r=120, angles 90°−30°·i, rounded to integers, **same list in SVG path and manifest** | 3 | — | flat-white | `textLines(340,380,220,2,28)`; clearance ≥12 | flat-fill |
| BC-04 | 2 irregular | dialogue | 900×1200 | 24-vertex wobble, center (450,390), even j: (rx200,ry128), odd j: (rx178,ry112), angles j·15°, integers, same-list law | 4 | — | flat-white | `textLines(310,348,280,3,28)` | flat-fill |
| BC-05 | 3 tailed | dialogue | 900×1200 | ellipse (450,370) rx190 ry115 | 3 | `[[400,462],[445,478],[385,560]]` (base chord inside lower-left arc, tip outside; drawn after bubble, round join) | flat-white | `textLines(317,328,266,3,28)`; text bottom 396 ≪ tail top 462 | flat-fill |
| BC-06 | 3 tailed | dialogue | **800×2400** webtoon bg `#dcd2c2` | ellipse (400,1200) rx180 ry110 | 3 | `[[430,1288],[470,1295],[540,1390]]` (points down-right) | flat-white | `textLines(274,1172,252,2,28)` | flat-fill |
| BC-07 | 4 thought-cloud | **thought** | 900×1200 | scallop ring: R_c=115 @ (450,380), n=12, r=43 (d=2R_c·sin15°≈59.5; overlap 2r−d≈26.5; non-adjacent 115 > 2r=86) | 3 | — | flat-white | `textLines(365,342,170,3,28)`; clearance ≥8 | flat-fill |
| BC-08 | 4 thought-cloud | **thought** | 900×1200 | scallop ring: R_c=135 @ (450,420), n=16, r=38 (d≈52.7; non-adjacent 103.4 > 76) | 4 | — | flat-white | `textLines(370,355,160,5,26)` (5 dense lines) | flat-fill |
| BC-09 | 5 shaded interior | dialogue | 900×1200 | ellipse (450,390) rx195 ry125 | 3 | — | **linear-gradient**: `userSpaceOnUse` (255,515)→(645,265), `#bdbdbd→#ffffff` (66-level span over ~464px ⇒ ≈0.14 levels/px, ~3× the P10 page-gradient slope — unambiguously non-flat, still plausible bubble shading) | `textLines(330,362,240,2,28)`; clearance ≥20 (text-free sampling annulus near seam) | **gradient-fill** (GRADIENT bar, 0.5%) |
| BC-10 | 5 halftone interior | dialogue | 900×1200 | ellipse (450,390) rx195 ry125 — **identical border/text geometry to BC-09 (paired A/B: only interior differs)** | 3 | — | **dot-pattern**: pitch 12, dotR 2.5, fg `#3a3a3a`, bg `#ffffff` (`patternDefs` reuse) | `textLines(330,362,240,2,28)` | **needs-cloud** (honest refusal, golden-pinned; patternGuard 10-24 lesson) |

Route census: flat-fill ×9 bubbles, gradient-fill ×1, needs-cloud ×1 — both non-traditional routes plus the refusal are all exercised. Region/bubble count for order guards: 10 cases / 11 bubbles.

## PART B — SVG primitives (all re-implemented in-file; P10 law 5, no imports)

Each **ink** primitive returns `{svg, rects}`; each **structure** primitive returns `{svg, …groundTruth}`. Case assembly (P10 `buildCase` mirror): `dirty = pageSvg(w,h,bg, structure + ink, defs)`; `clean = pageSvg(w,h,bg, structure, defs)` — the clean pair differs from dirty **only** by dropped ink elements, provable by the clean-pair gate.

1. `textLines(x,y,w,count,lineH)` — verbatim P10/legacy mirror (rects `#111`, alternating 0.82w/0.60w, height `max(4, lineH·0.42)`).
2. `ellipseBubble(cx,cy,rx,ry,sw,interior)` — `<ellipse … fill stroke="#222" stroke-width>`; fill from `interior.kind`: `flat-white`→`#ffffff`; `linear-gradient`→`url(#bubbleGrad)`; `dot-pattern`→`url(#dots)`. Emits `bubblePolygon` = dense centerline sample (DD-4 sampling law).
3. `polygonBubble(verts, sw)` — `<polygon points ints … stroke-linejoin="round">`; `bubblePolygon = verts` **identically** (same-list law).
4. `tail(verts, sw)` — `<path d="M v0 L v1 L v2 z" fill="#ffffff" stroke="#222" … stroke-linejoin="round"/>`, emitted **immediately after** its bubble (covers the border at the base — classic tail); `tailPolygon = verts`.
5. `scallopCloud(cx,cy,R_c,n,r,sw)` — **the ground-truth answer for scalloped clouds (DD-5)**: generator computes scallop centers on the circle ring, exact circle–circle intersections of consecutive circles, and the **union-boundary polygon** = per-circle visible arcs concatenated in ring order, each arc emitted as a dense polyline (≤6°/segment ⇒ chord sag ≤ r·(1−cos3°) ≈ 0.06px). SVG = **one** closed `<path>` (fill `#ffffff`, stroke `#222`, round join) using that exact point list. Manifest carries **both** `scallops: [[cx,cy,r]…]` (generating truth) and the derived `bubblePolygon` (flagged `polygonDerivedFrom:'scallops'`). Generator asserts: consecutive pairs intersect (d<2r), non-adjacent pairs don't (d≥2r), else exit 1.
6. `patternDefs(pitch,dotR,fg,bg)` and `bubbleGradDef(x1,y1,x2,y2,from,to)` — P10 `patternDefs` mirror `:215-222` + a `userSpaceOnUse` interior gradient def (distinct id from any page background def).
7. `pageSvg(w,h,background,bodies,defs)` — P10 mirror `:230-249` generalized with an extra `defs` slot.

Helpers (P10 mirrors + new): `pointInPolygon` `:126-136`; `coverOfRect`/`unionCover` `:255-274`; new `sampleEllipsePolyline` (DD-4), `circleCircleIntersect`, `distPointToSegment`, `polygonEdgeMinDist`, `inkClearanceOf`.

## PART C — Ground-truth manifest schema + exact ring rasterization

### C.1 Schema (`tests/fixtures/corpus/bubble-cleanup/manifest.json`, `version: 1`)

```jsonc
{
  "version": 1,
  "generatedAt": "P11 fixed-stamp (deterministic — no live clock)",
  "sharpVersion": "…", "vipsVersion": "…",
  "caseCount": 10, "bubbleCount": 11,
  "cases": [{
    "caseId": "BC-02", "category": 1, "page": "bc-02.png",
    "width": 900, "height": 1200,
    "pageSha256": "…", "cleanSha256": "…",
    "background": { "kind": "flat", "color": "#c8c8c8" },
    "bubbles": [{
      "bubbleId": "BC-02:b2",
      "regionType": "dialogue",
      "shape": "ellipse",
      "shapeParams": { "cx":640,"cy":760,"rx":170,"ry":105 },
      "bubblePolygon": [[x,y], …],
      "polygonDerivedFrom": null,
      "borderWidth": 3, "borderColor": "#222",
      "tailPolygon": null | [[x,y],[x,y],[x,y]],
      "interiorKind": "flat-white",
      "interiorParams": null
        | { "from":"#bdbdbd","to":"ffffff","x1":255,"y1":515,"x2":645,"y2":265 }
        | { "pitch":12,"dotR":2.5,"fg":"#3a3a3a","bg":"#ffffff" },
      "textRects": [[x,y,w,h], …],
      "inkClearancePx": 3,
      "bbox": [x,y,w,h],
      "expectRoute": "flat-fill",
      "asserts": { "residualTol":8, "residualMaxCount":0, "outsideDiffExact":true,
                    "gradientResidualMaxFrac":null,
                    "borderExact":true, "tailExact":true, "interiorMinLuma":240 }
    }]
  }]
}
```

Three assert bars, P10-verbatim plus bubble additions: FLAT `{residualTol:8, residualMaxCount:0, interiorMinLuma:240, borderExact, tailExact}`; GRADIENT `{residualTol:8, residualMaxCount:null, gradientResidualMaxFrac:0.005, borderExact, tailExact}`; CLOUD `{all null}` + refusal pins (DD-13).

### C.2 Exact zone rasterization (the border-ring formula)

Pixel-center convention `c=(x+0.5, y+0.5)` — identical to `maskOps.stampPolygon`'s `yc=y+0.5`. Point-in-polygon = even-odd ray cast. For each bubble `b`:

```
inside_b(p)   := pointInPolygon(bubblePolygon_b, p)
edgeDist_b(p) := min over polygon edges e of distPointToSegment(p, e)
AA_TOL        := 1

R_b (ring)     := { p : inside_b(p) ∧ edgeDist_b(p) ≤ borderWidth_b/2 + AA_TOL }
I_b^raw        := { p : inside_b(p) ∧ edgeDist_b(p) >  borderWidth_b/2 + AA_TOL }
T_b (tail)     := tailPolygon_b ≠ null ? { p : pointInPolygon(tailPolygon_b, p) } : ∅

// zone priority: tail > ring > interior
T_b := T_b ;  R_b := R_b \ T_b ;  I_b := I_b^raw \ T_b
E_b (exterior) := page \ (R_b ∪ I_b ∪ T_b)
fillZone(case) := ∪_b I_b
```

Curve-sampling law (DD-4): `bubblePolygon` samples any curved outline at `n` with max chord sag `R·(1−cos(π/n)) ≤ 0.25px` (n=72 ⇒ sag 0.19px at R=200; n≥48 floor; cloud arcs ≤6°/segment ⇒ ≤0.06px). Complexity: scan restricted to each bubble's bbox; worst corpus total <2s — generator/golden path only, never runtime engine code.

Implementation hosts (three identical copies, P10 self-contained-mirroring law, `imageMetrics.ts:6-9`): corpus-generator self-checks (mjs), the golden's tsx-eval (mjs), and a TS twin `tests/helpers/bubbleZones.ts` for the consumer test.

## PART D — Measurement suite (what is compared to WHAT)

Notation per case: `INPUT` = dirty corpus PNG · `CLEAN` = clean-pair PNG · `CAND` = engine output, bubbles processed in manifest order chained on the evolved image. All diffs are 4-channel RGBA bit-exact counts; all residuals are Chebyshev-per-pixel.

| # | Metric | Zone | Candidate vs | Requirement | Catches |
|---|---|---|---|---|---|
| 1 | **Border-ring preservation** | `R_b` | `CLEAN` (primary) **and** `INPUT` (secondary) — identical by the clean-pair gate | diff count = 0, bit-exact | border redrawn/eroded/thickened; AA seam damage |
| 2 | **Anti-flattening (outside-fill-zone immutability)** | everything **outside** `∪_b I_b` | `INPUT` | `countOutsideDiff(CAND, INPUT, mask=∪I_b) === 0` | **the FR-T5-002 white-rectangle regression** — `E_b` includes the ellipse bbox corners |
| 3a | **Interior flatness (flat-white)** | `I_b` | `CLEAN` | `countResidual === 0` ∧ `maxChannelErr ≤ 8` **∧** `luma601 ≥ 240` (pair-independent guard, DD-14) | residual ink, seams, wrong fill color |
| 3b | **Interior reconstruction (gradient)** | `I_b` | `CLEAN` | `countResidual / |I_b| ≤ 0.005` (P10 GRADIENT bar verbatim) | flat-fill misclassified as gradient; plane-fit drift |
| 3c | **Honest refusal (dot-pattern)** | whole page | `INPUT` | `route === 'needs-cloud'` ∧ `affectedPx === 0` ∧ `outRgbaSha256 === inRgbaSha256` (TR-07 mirror, DD-13) | silent halftone flattening |
| 4 | **Tail integrity** | `T_b` | `INPUT` (≡ `CLEAN` by gate) | diff count = 0, bit-exact | tail rebuilt, clipped, or bleached |
| 5 | **Per-bubble independence (BC-02)** | `R_{b2} ∪ T_{b2} ∪ I_{b2}` | intermediate image after processing **b1 only** vs `INPUT` | bit-exact 0; then metrics 1–4 per bubble on the final image. Generator-side precondition: `∪I_{b1} ∩ ∪I_{b2} = ∅` + bbox non-overlap | cross-bubble bleed; global single-pass painting |

Route assertion (all bubbles): engine-reported `route === expectRoute` (P10 gate mirror) — BC-10 must refuse, BC-09 must reconstruct, the nine flat bubbles must flat-fill.

## PART E — Generator file plan

```
scripts/gen-bubble-cleanup-corpus.mjs          (new, ~650 L, P10 structural mirror)
tests/fixtures/corpus/bubble-cleanup/
  manifest.json                                 version 1
  bc-01.png … bc-10.png                         dirty
  bc-01.clean.png … bc-10.clean.png             clean pairs
```

**Structure (mirror P10 verbatim)**: header with the five laws + new bubble laws → re-implemented primitives (Part B) → `defCase` defs → `buildCase` structural checks → render double-pass → clean-pair gate → **new bubble self-checks**: (i) per bubble `textRects ∩ (R_b ∪ T_b) = ∅`; (ii) `inkClearancePx` measured and asserted ≥ promised minimum (BC-02:b2 band 2.5–4); (iii) **clean-interior check** — inside `I_b`, CLEAN luma ≥ 240 for flat cases; (iv) multi-bubble bbox non-overlap; (v) all geometry in-page with 2px ring margin. Any violation → refuse, exit 1, **zero partial writes**; post-write sha re-verification; report table.

**Determinism**: seed-free — all geometry explicit, no RNG, no clock; fixed stamp; sharp/vips versions recorded; PNG-file sha256 pinned in the *corpus* manifest (run-stable), while the future *golden* pins **raw RGBA only** (P08 law).

**Legacy untouched (P10 law 5)**: `scripts/gen-corpus.mjs`, `tests/fixtures/corpus/{manga-flat,complex-bg,webtoon-tall}.png`, `golden.json`, the whole `text-removal/` corpus — byte-untouched.

**Later steps (out of J04 scope, reserved)**: `scripts/gen-bubble-cleanup-golden.mjs` → `tests/fixtures/cleaning/bubble-cleanup-golden.json` → consumer `tests/integration/cleaning-bubble-cleanup-golden.test.ts`.

## DESIGN-DECISIONS (rationale + rejected alternative)

- **DD-1 Case plan**: 10 cases / 11 bubbles exactly per frozen 2+2+2+2+2; the multi-bubble page is a cat-1 case (BC-02) so independence is tested on the simplest geometry first. *Rejected*: one-bubble-per-page everywhere (no independence coverage) or 11+ cases (violates the frozen P05-D08 counts).
- **DD-2 Ring formula = `inside ∧ edgeDist ≤ sw/2 + 1`** on the stroke-centerline polygon. The SVG stroke is *centered* on the outline. *Rejected*: literal `≤ sw` (swallows sw/2 of text-free interior); outer-stroke-edge polygon convention (derived geometry, miter-cap complexity — P10's 6–17px leak lesson).
- **DD-3 Zone priority tail > ring > interior**. The tail wedge necessarily overlaps ring+interior at its base (realistic manga tails grow *from* the border). *Rejected*: tail fully outside the bubble (fake geometry, no overlap stress).
- **DD-4 Dense centerline polygons** for curves (sag ≤ 0.25px; 72 samples at R≤200). *Rejected*: legacy `golden.json`-style 4-vertex bbox polygons (~12px sag at rx200).
- **DD-5 Scallop cloud = one closed path of the exact union boundary** of a scallop-circle ring; `scallops` params kept as generating truth. *Rejected*: N overlapping `<circle>` elements — the union is an **annulus** (the cloud center is uncovered → page background shows through) and neighbors' inner arcs leave visible #222 fragments inside the interior; also rejected: convex hull of scallops (covers the cusp gaps → anti-flattening blind exactly where flattening strikes).
- **DD-6 Cat-5 split gradient/dot-pattern** (BC-09 gradient-fill / BC-10 needs-cloud), paired on identical border+text geometry so only the interior differs — route classification is isolated. *Rejected*: two dot-pattern cases (gradient route unexercised) or two gradient cases (patternGuard unexercised — the 10-24 lesson demands an honest-refusal case).
- **DD-7 Near-border tension = BC-02:b2 at ~3px** from the inner stroke edge (asserted 2.5–4), all other bubbles ≥8px (gradient case ≥20 to keep its sampling annulus text-free). *Rejected*: tension on the gradient case (would conflate sampler robustness with route classification).
- **DD-8 RegionType reuse**: `dialogue` for cats 1/2/3/5, `thought` for cat 4. *Rejected*: `sfx` for burst (burst bubbles carry speech); new RegionType values (the 8-union is frozen).
- **DD-9 Exam-key separation**: the engine receives only geometry; `interiorKind`/`expectRoute`/`asserts` are assertion-only. *Rejected*: passing interiorKind to the engine (defeats route-classification testing).
- **DD-10 Metric-2 mask = ∪ fill zones only**. *Rejected*: mask = ∪(R∪T) (would license seam changes); any bbox-wide allowance (that *is* the forbidden white-rectangle regression).
- **DD-11 Fingerprint split**: corpus manifest pins PNG-file sha; the golden pins raw-RGBA sha only. *Rejected*: pinning PNG bytes in goldens (sharp encode stability is run-only).
- **DD-12 Seed-free determinism**. *Rejected*: LCG jitter (unneeded — variety is explicit geometry).
- **DD-13 BC-10 refusal is golden-pinned**, not a failure. *Rejected*: asserting any modified output for BC-10 (would enshrine halftone destruction as correct).
- **DD-14 Secondary absolute luma band ≥240** inside flat interiors (pair-independent). *Rejected*: pure `#ffffff` equality (clean-pair seam pixels are AA-blended, not pure white).
- **DD-15 Dims 900×1200 standard + one 800×2400 webtoon (BC-06)**. *Rejected*: single dims; broad size variety (corpus cost without new assertions).

---

# J05 ADVERSARIAL PRE-MORTEM — PHASE 11 (FR-T5-002 Bubble Cleanup Engine)

**Repo:** `fresh-clone-s5p11` @ `7370187` · Row 11 · FR-T5-002 (`requirements-freeze.md:47`). Method: read the Phase-10 engine/contract/corpus-generator/golden/adversarial battery line-by-line and attacked the planned mirror-architecture against the actual substrate. **FINDINGS** are verified at file:line; **HYPOTHESES** are design decisions that must be made before code lands.

## PART A — FINDINGS (verified substrate facts the design must survive)

**F-0 (favorable):** the substrate is Phase-11-ready on the model side — `CleanupIntent` already contains `'bubble-cleanup'` (model.ts:77, validation.ts:108) and `ProtectedAspect` already enumerates `'bubble-border' | 'tail' | 'shading' | 'texture' | 'screentone'` (model.ts:79-81). `READY→FAILED` is legal (model.ts:22), so honest refusals as auditable FAILED jobs transfer unchanged.

**F-1 (the #1 trap, confirmed at three layers):** `buildZoneMaskFromGeometry` falls back to `stampRect(bbox)` whenever `polygon` is null or has <3 vertices (textRemoval.ts:119-124). **All 31 Phase-10 corpus regions have `polygon: null`**. This was safe in Phase 10 only because the region bbox is the **ink cover + ≥8px padding, geometrically verified INSIDE the container**. Phase 11's region geometry is the **bubble outline**, so a bbox-only round bubble's zone = circumscribing rectangle → the fill paints the 4 corner sectors outside the ellipse ≈ **21.5% of the bbox area** (rx=200/ry=130 → ~17,600 px) — white-rectangle flattening **by construction**, the exact regression FR-T5-002 forbids. Worse: the only existing bbox→shape primitive, `deriveDetectionPolygon` (maskOps.ts:565-582, 24-vertex ellipse at 0.98·half-axes), **already documented by the Phase-10 panel as overlapping the scalloped border** ("a fill through that mask paints the border. Border preservation on the removal path is unsolved" — phase-10-reports.md:1159). Silently deriving an ellipse from bbox is therefore ALSO forbidden.

**F-2:** Phase-10's zone-erosion semantics: `morphBox` is a separable **box** erosion requiring the full (2r+1)² window (maskOps.ts:204-242). It is not shape-aware: at concave boundaries it eats up to r√2; **any part thinner than 2r+1 px vanishes entirely**; it does not preserve connectivity. `stampPolygon` fills even-odd **including the boundary pixels** (maskOps.ts:91-115), so an uneroded polygon zone contains the border ring by construction — the borderGuardPx erosion is the only thing standing between the fill and the border.

**F-3:** The AA-halo law (A2-1: 53.9% of AA edge pixels under a ≥128 threshold) was neutralized in Phase 10 by `inkDilatePx: 1` — ink dilation **+1px before ∩ zone** (textRemoval.ts:240-244). In Phase 11 the halo sits on the **border's inner edge**: dilation points AT the border, so it consumes guard-band margin; `borderGuardPx` must exceed `ceil(strokeWidth/2) + haloWidth` (corpus borders are stroke-width 3-4 + 1-2 AA px ⇒ guard ≥ 3, and Phase 10's `thoughtErodePx: 4` is the only precedent).

**F-4:** The TR-07 guard architecture and its transfer gap. The pattern guard (`patternGuardRejectFrac ≥ 0.05` on ring rejectedFrac) runs in both fill modes (textRemoval.ts:438-447); the **interior structure guards (`interiorStdTau 10` / `interiorResidualTau 8`, 10-24) run ONLY in ink mode** — `if (fillMode === 'ink' && zoneBackgroundStructured(...))` (textRemoval.ts:452). The 10-24 root cause — "the 2-pass outlier rejection REMOVED the ~14% dots so survivors looked flat" — applies to any plane-fit over interior samples. Phase 11's shading categories will fill the whole interior (zone-mode-like), i.e. **the strongest TR-07 guard is structurally absent on exactly the paths Phase 11 adds**.

**F-5:** Gradient machinery: `gradientFromPlane` derives the axis from the ring-plane (β,γ) and endpoints at **painted-bounds corners**, with an honesty note that diagonal gradients are approximate by the frozen op (textRemoval.ts:292-340); `applyGradientFill` is a linear ramp clamped t∈[0,1] (traditionalEngine.ts:240-271). `resolveFlatFillColor` delegates to `analyzeFlatFill`, which samples **bbox(fillMask) ∖ fillMask** (maskOps.ts:349-425) — for a bubble that sample set includes the **border ring**; the median usually wins but a thick border on a small bubble shifts it.

**F-6 (corpus layering law):** dirty = `pageSvg(structure + ink)`, clean = `pageSvg(structure)` — **border drawn FIRST, text ON TOP**. The clean-pair gate confines dirty-vs-clean diff to ∪textRects. Consequence: wherever text overlaps the border, the **dirty border is occluded and the clean border is pristine** — a border-ring assertion against the CLEAN pair fails for a perfect engine (it cannot resurrect occluded pixels; its mandate is preserve, not reconstruct). Also: the generator **forbids overlapping bboxes** (gen 524-532) — so Phase 10 never exercised overlap, and Phase 11's independence claims are untestable with a mirrored corpus.

**F-7 (silent data loss in the accept model — found in the store):** `recordCleanupReview` ACCEPT **supersedes the previous ACCEPTED artifact for the whole page+role** and copies that single job's full-page candidate to `accepted/` (cleanupStore.ts:562-591, esp. 570-584). Every candidate is a **full-page render derived from the ORIGINAL anchor**. Therefore: accept bubble A (accepted = original+A-fill), then accept bubble B (accepted = original+B-fill only) → **A's accepted fill silently vanishes**. Phase 10 dodged this (single-bubble pages). Phase 11's core scenario (5 bubbles/page, independent per-bubble review) walks straight into it.

**F-8 (lifecycle inventory that transfers, with one NEW hole):** TOCTOU lock re-read at dispatch · anchor containment+sha · protect re-clip with loud skips · dims law never-silent-resize · refusal returns `cloneRgba(image)` byte-identical · single-egress orchestrator with single-flight/ledger/cancellation/mock-warnings-verbatim · forbidden-op static ban · writeOnce→INSERT **without a transaction** (documented 10-15, do not widen). **NEW hole:** the replay snapshot is built from the region row read pre-insert while the executed geometry is re-read at dispatch — a polygon/bbox edit in that window executes with the NEW geometry while `cleanup_jobs.request` records the OLD one: **replay-snapshot divergence TOCTOU**. Harmless in Phase 10 (snapshot is diagnostics); for Phase 11 the snapshot is the border-preservation audit trail, so it must be re-captured or hash-verified at dispatch.

**F-9:** The planned contract says "ink mask (**luma threshold** + 1px dilation)". Ruling 10-5 froze ink detection as **per-channel Chebyshev vs the plane > 32 — "never bare luma"**. Bare luma is blind to equal-luma chromatic ink (red #ff0000, luma≈76, on #4c4c4c gray, luma≈76 — undetectable). The plan re-opens a closed adjudication before a line is written.

## PART B — ATTACK VECTORS (severity · mechanism · failing input · required assertion)

**J1 · CRITICAL — bbox-only geometry on non-rect bubbles = flattening by construction.** Mechanism: F-1. Failing input: round dialogue bubble, region row `polygon=null`, bbox = bubble bbox → 4 corner sectors (~17.6k px) filled white. **Required:** the engine must NOT synthesize an interior from bbox for bordered/irregular/thought/tailed categories — refuse with a classified, auditable FAILED job (e.g. `BUBBLE_GEOMETRY_INSUFFICIENT:<regionId>`) or route needs-cloud; bbox-fill is legal only for provably rectangular containers. Never `deriveDetectionPolygon` as a silent fallback. Test: unit + golden case "round bubble, polygon:null ⇒ refusal, zero-pixel diff"; corpus case "round bubble with polygon ⇒ corner sectors byte-identical to dirty."

**J2 · CRITICAL — borderGuardPx vs ink dilation pointing at the border.** Mechanism: F-2/F-3. Failing input: stroke-3 bubble, `borderGuardPx=2`, text row ending 2px from the border; +1px dilation closes the remaining margin → ring byte-diff > 0. **Required:** order `fillMask = (dilate(ink, inkDilatePx) ∩ erode(polygonFill, borderGuardPx))`; `borderGuardPx ≥ ceil(stroke/2)+AA(2)`; golden assertion: **ring = polygonFill ∖ eroded(polygonFill, borderGuardPx); diff(out, dirty) over ring == 0 byte-exact, all 4 channels.**

**J3 · HIGH — text touching the border: incomplete-clean vs border-safety tension.** Mechanism: the guard band is a dead zone where filling is forbidden; ink inside it survives. **Required (honest resolution, mirroring the A3 bounded-limitation pin):** either pin the dead-band residue as spec-expected (residualCount > 0 confined to the band, ring zero-diff, both pinned in providerMeta) or escalate the bubble to needs-cloud with a classified code. Never "reclaim" the band by dilating toward the border (that's J2), never fabricate a clean candidate.

**J4 · HIGH — thought-cloud scallops and burst spikes under uniform box erosion.** Mechanism: F-2 — concave scallop notches erode up to r√2 and can **disconnect** the zone; spikes thinner than 2·guard+1 are **deleted entirely**. **Required:** post-erosion integrity gate — if erosion deletes >X% of polygon area or fragments connectivity ⇒ classified refusal (`ZONE_FRAGMENTED`), never a partial fill presented as complete; corpus cases for scalloped thought-cloud + spiked burst with pinned zone-survival metrics; tail assertion: **tail pixels (border + interior) byte-identical to dirty**.

**J5 · CRITICAL — halftone interior flat-filled = fabricated candidate (the TR-07 analog whose guard doesn't transfer).** Mechanism: F-4. Failing input: white-bordered bubble with dot-pattern interior + text ⇒ flat white fill = shading destroyed + 10-1 violation. **Required:** interior classification must use **non-outlier-rejected** statistics in BOTH fill modes; category-5 corpus case pinned **both ways** exactly like TR-07; port the I10-A2 36-iteration dotted fuzz to bubble-shaped zones, both fill modes.

**J6 · HIGH — gradient endpoints and radial drift.** Mechanism: F-5 — endpoints must derive from **interior samples**, not the ring and not bbox corners; radial shading is invisible to the plane fit and **unrepresentable** by the linear clamped gradient op. **Required:** honest scope = linear-gradient interiors only; radial/curved ⇒ needs-cloud; corpus case radial ⇒ needs-cloud both-ways; gradient case asserts |fill − plane| ≤ gradientResTau at N interior probes (not corners); providerMeta carries from/to + sample counts (derived, not guessed).

**J7 · HIGH — clean-pair layering law.** Mechanism: F-6. **Required layering law:** ring assertions compare **output vs DIRTY input** (zero-diff); interior assertions compare vs clean pair; the generator's clean-pair gate extends to "diff confined to ∪textRects ∖ ring"; the manifest freezes a `layering: 'border-below-ink'` field; touching-text cases ship an explicit third reference or are pinned as J3 refusals.

**J8 · CRITICAL — multi-bubble independence: overlap + the accept-supersede composition hole.** Mechanism: (a) F-6 — no Phase-10 corpus case has overlapping bboxes; with bbox zones (J1) bubble A's fill reaches B's ring. (b) F-7 — accept A then B and A's fill vanishes from the live accepted image. **Required:** per-bubble jobs with per-job candidates is fine for REVIEW, but the design must either compose candidates onto the current accepted lineage or pin the supersede behavior as a documented limitation with a store-path test. Overlapping-bbox corpus case is mandatory (the generator's `check(!overlap)` must be inverted for a dedicated case).

**J9 · HIGH — needs-cloud refusal path for halftone bubbles.** Mechanism: refusal returns a byte-identical clone — transfers — but Phase 11 must additionally prove the **ring of a refused bubble intact**. Also: cancellation mid-cloud and mock discipline transfer as-is. **Required:** golden both-ways pin + **ring zero-diff on every refused case** + zero artifacts after mid-cloud cancellation + the A4/A8 static bans and zero-network strangler re-run against the new engine source.

**J10 · HIGH — lifecycle transfer + the new snapshot-divergence TOCTOU.** All F-8 items transfer verbatim. New: capture the replay snapshot **at dispatch** (or hash the geometry row into the job and re-verify) so `cleanup_jobs.request` records the geometry actually executed. Keep the writeOnce no-transaction window frozen as a documented 10-15 limitation.

**J11 · HIGH — "luma threshold" in the plan violates the 10-5 law.** Mechanism: F-9. **Required:** ink detection = per-channel Chebyshev vs the derived interior plane (shared bounds, mirrored from textRemoval.ts:220-246); contract test with an equal-luma chromatic ink unit case that bare luma provably misses.

**J12 · MEDIUM — fill color sampled from bbox∖mask (border ring included).** Mechanism: F-5. Failing input: small thick-bordered bubble — median pulled toward border tone. **Required:** fill color derives from `zone∖ink∖ring` samples only; small-bubble corpus case pins `fillColor` == generator interior color exactly.

**J13 · MEDIUM — alpha side-effects + depth mislabeling.** Mechanism: solid/gradient fills lerp alpha→255 — a semi-transparent border AA pixel caught in fillMask becomes a 4-channel ring diff; a 16-bit PNG produces w·h·8 bytes caught by the length guard but mislabeled `MASK_DIMS_MISMATCH`. **Required:** ring diff over all 4 channels; a 16-bit fixture test asserting the classified failure; document the depth-vs-dims label.

**J14 · MEDIUM — determinism/metadata discipline.** `ensureDeterministicSharp` must gate every sharp touch; golden pins **raw-RGBA shas only**; sharp/vips versions as tripwires. Hypothesis (untestable in-repo): user pages with iCCP/gamma chunks may decode with color shifts across vips versions — corpus controls its own PNGs, real pages don't; note as documented risk.

**J15 · MEDIUM (spec decision) — mask-document mode vs border preservation.** Phase 10 zone mode treats the user mask as authoritative AS-IS. If a user paints the whole bubble including the border, zone-mode fills the border — legal under user-authority precedent, but it contradicts the border-preservation assertions. Decide: either mask-doc mode is excluded from border assertions (documented), or the engine clips user masks by ∖ring and says so loudly.

## PART C — TOP-3 TRAPS and the one assertion

1. **J1 — bbox-only zone on non-rectangular bubbles** (certain if the engine mirrors Phase 10; damage = the exact forbidden regression, categories 1-4 all affected).
2. **J8b — accept-supersede composition hole** (near-certain on any page with ≥2 accepted bubbles; damage = **silent** loss of accepted work, invisible until export — worse than a visible artifact because nothing fails).
3. **J5 — halftone interior fabricated candidate** (category 5 exists to be tested; the strongest Phase-10 guard is ink-mode-only and structurally absent on the new fill paths).

**The single golden assertion:** a **shape-aware exterior zero-diff**: for every case, define `exterior = bbox(region) ∖ polygonInterior(region)` (corner sectors + tail-adjacent area) and pin `diff(engineOutput, dirtyInput) over exterior == 0 byte-exact, all 4 channels` — run for both fill modes AND on every needs-cloud refusal. Referencing it to the **shape-aware exterior** kills J1 outright, catches J2 (fill reaching past the polygon), J4 (erosion-driven fill misplacement), J9 (refusal altering the image), and the cross-bubble half of J8 — with one number per region in the manifest.

**Next actions:** (1) freeze the J1/J3/J7/J15 spec decisions in the contract doc before any engine code; (2) extend the corpus generator with polygon-carrying round/thought/burst/tailed cases, an overlapping-bbox case, a radial-shade case, and a text-touches-border case with the layering law encoded in the manifest; (3) port the I10 adversarial battery with the ring/exterior assertions substituted for `outsideDiff`; (4) decide and test the F-7 composition semantics — that one is a store-behavior decision the engine alone cannot fix.

---

# K06 — FR-T5-002 Bubble Cleanup Engine — Implementation Report

## Files written (exactly two; `git status` shows nothing else touched)

| File | Lines |
|---|---|
| `src/shared/cleaning/bubbleCleanup.ts` | **627** (pure contract, zero imports — verified by rg) |
| `src/main/services/cleaning/bubbleCleanup.ts` | **1381** (engine) |

## Exported API surface

**Shared contract** (`src/shared/cleaning/bubbleCleanup.ts`): BUBBLE_CLEANUP_ENGINE_VERSION=1; BubbleCleanupRoute 4-union; BUBBLE_CLEANUP_BOUNDS (15 members); BubblePlaneSample; InteriorPlaneCoefficients; InteriorPlane; fitInteriorPlane; InkBlob; countSmallInkBlobs; BubbleCleanupIssueCode 12-member union; BubbleCleanupIssue; BubbleCleanupParams; validateBubbleCleanupParams.

**Engine** (`src/main/services/cleaning/bubbleCleanup.ts`): DEFAULT_CLOUD_BUBBLE_CLEANUP_PROMPT; BubbleGeometryInput; buildBubbleZoneMask (polygon<3 ⇒ null — 11-2; stampPolygon → morphBox(4, erode)); BubbleCleanupCoreInput/Result; runBubbleCleanupCore; BubbleCleanupDeps extends CleaningInpaintDeps; BubbleCleanupOutcome frozen CANDIDATE|FAILED; runBubbleCleanup.

## Bounds object (verbatim, each member documented with its 11-x adjudication in-source)

borderGuardPx: 4, inkTau: 32, inkDilatePx: 1, smallBlobMaxDim: 8, textureBlobMinCount: 12, flatSpanTau: 4, gradientResTau: 4, outlierTau: 48, maxRejectFrac: 0.4, minSamples: 16, interiorStdTau: 10, interiorResidualTau: 8, residualTol: 8, gradientResidualMaxFrac: 0.005, maxSide: 12000.

## Classified error-code catalog (payload formats, documented in the engine header)

BUBBLE_CLEANUP_INVALID:<code>@<field> (throw, pre-job) · BUBBLE_CLEANUP_INVALID:CLOUD_DEPS_INVALID@deps (throw, pre-job) · PAGE_NOT_FOUND:<pageId> (throw, pre-job) · REGION_NOT_FOUND:<regionId> (missing/corrupt OR cross-page) · MASK_DOCUMENT_NOT_FOUND:<maskDocumentId> · MASK_REGION_LOCKED:<regionId> (locked re-read TOCTOU) · BUBBLE_GEOMETRY_INSUFFICIENT:<regionId> (the 11-2 gate) · ANCHOR_STALE:<pageId> · INPUT_DECODE_FAILED:<pageId|maskDocumentId> · MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H> · MASK_VERSION_NOT_FOUND:<maskDocumentId> · MASK_EMPTY:<pageId> · BUBBLE_CLEANUP_NEEDS_CLOUD:<reason> with reason ∈ {interior-unreliable, interior-texture, interior-structured, gradient-degenerate} · BUBBLE_CLEANUP_NO_INK · BUBBLE_CLEANUP_PROTECTED_FULLY · MASK_SPEC_INVALID:<code>@<field> · PROVIDER_DIMS_MISMATCH / UNSUPPORTED_OUTPUT_MIME · AI_CANCELLED: <msg> (job → CANCELLED, outcome FAILED) · catch-all best-effort FAILED, never unhandled throw after job creation.

## Gate outputs (all green)

1. `npx tsc --noEmit -p tsconfig.node.json` → exit 0, 0 errors
2. `npx tsc --noEmit -p tsconfig.web.json` → exit 0, 0 errors (contract compiles under both)
3. `npx eslint` on both files → 0 errors, 0 warnings (no `any`)
4. `npx vitest run tests/unit/cleaning-text-removal-contract.test.ts` → 27/27 passed (nothing broken; neighboring cleaning suites 23/23 as extra insurance)
5. Extra: ad-hoc out-of-repo smoke of the pure layer (45 checks: plane flat/gradient/text-minority/gates/determinism, CCL 4-connectivity/bounds/maxDim, all 12 validator codes + first-issue order) — all passed; temp file removed.

## Deviations from spec — flagged for central adjudication

1. **`BubbleGeometryInput.bbox: BBox`** (spec text said `number[]`): the "mirror P10's RegionGeometryInput" instruction dominates; `readRegionRow` yields `{x,y,w,h}` and the cloud spec/snapshot consume BBox. `number[]` is unusable against the DB shape.
2. **`BubbleCleanupCoreResult` extended with `reason`/`inkPx`/`textureGuard`** beyond the spec's listed 6 fields — each demanded by the spec's own downstream requirements.
3. **NO_INK fires in BOTH modes** (P10: region-mode + affectedPx===0 only) — 11-10's wording is unconditional; in zone mode affectedPx stays positive even with zero ink, hence the `inkPx` counter.
4. **`REGION_ID_ABSENT` defined as "regionId key present with empty-string value"** — the spec listed the code without a trigger; XOR-absence is `NO_SOURCE@regionId` per the stated convention. Keeps all 12 codes reachable and mask-doc mode legal. Needs adjudicator sign-off.
5. **`CLOUD_DEPS_INVALID@deps`** — engine-level code (outside the frozen 12-union) for cloud-without-deps; `CLOUD_PROMPT_INVALID` would be semantically wrong.
6. **Snapshot 11-11 under the frozen store:** `cleanup_jobs.request` is written only at insert (zero store edits, 11-12), so the flow is: authoritative source re-read (step 3) → snapshot (step 4) → insert PENDING (5) → READY (6) → gates re-read for the TOCTOU lock (7). Maximal faithful reading of "snapshot AFTER the region re-read, before RUNNING"; P10's separate "best-effort" pre-insert read is eliminated.
7. **`deriveProjectId`** = `basename(projectDir)`, fallback `pageId` — validation-only (cleanup_jobs has no project_id column; nothing persisted). The frozen signature carries no projectId.
8. **`regionId: string` required at type level (as spec'd) vs runtime XOR** — mask-doc callers arrive with regionId absent; the unknown-typed validator is the source of truth; engine narrows via `typeof`. Wiring-phase callers of mask-doc mode will need a cast.
9. **`params.fillMode` shape-validated only**; effective mode derived from the zone source (11-8) — no contradiction code exists in the frozen union; derived mode wins (documented in-contract).
10. **Cloud budget hard-coded `0/0/null`** — bubble params carry no cloudBudget (unlike P10); honest zeros + null ceiling (S5-003 precautionary rejection at real providers; mock exempt).
11. **`maskVersion` not pure-validated** — no code in the frozen union; store gate classifies any unresolvable version as `MASK_VERSION_NOT_FOUND` (documented).
12. **Line counts slightly over target** (627 vs 450-550; 1381 vs 1100-1300) — the contract carries the CCL primitive P10's contract never had, and the engine replaced P10's non-null assertions with documented defensive truth-guards plus the 3 audit fields.
13. **Artifact providerMeta includes `inkPx`** (beyond the spec's listed shapes) for NO_INK audit tracing.

**[CENTRAL ADJUDICATION — Main Agent, recorded here for the archive]: all 13 deviations ACCEPTED. Items 4/6/3 explicitly ruled: (4) REGION_ID_ABSENT empty-string trigger adopted (convention documented); (6) accepted with a central strengthening — the coordinator added the REGION_CHANGED_AT_DISPATCH guard (11-18) closing the residual snapshot↔execution divergence window; (3) both-mode NO_INK via inkPx adopted (11-10's honest counter). The engine is now 1,412 L with the 11-18 guard.**

---

# K07 — Corpus + Zone-Math Twin (PARTIAL — channel-death record + central recovery)

**Channel-death record (honest):** K07's report channel died on a subagent context deadline mid-delivery. What HAD landed on disk before the death (verified by the coordinator via `git status` + line counts + re-run):

- `scripts/gen-bubble-cleanup-corpus.mjs` (1,034 L at landing) — the 10-case corpus generator, fully functional: the coordinator re-ran it and the manifest was **byte-identical** (reproducible), all self-checks green, route census exactly 9 flat + 1 gradient + 1 needs-cloud, measured inkClearance values: BC-01 55.2 · BC-02:b1 30.53 · **BC-02:b2 3.6 (the tension case, inside the asserted 2.5–4 band)** · BC-03 34.1 · BC-04 56.22 · BC-05 48.77 · BC-06 44.21 · BC-07 54.27 · BC-08 50.67 · BC-09 49.66 · BC-10 49.66 (the A/B pair identical as designed).
- `tests/helpers/bubbleZones.ts` (196 L) — the TS zone-math twin (computeBubbleZones: ring/interior/tail/exterior; pixel-center convention; AA_TOL=1; priority T>R>I; hull-restricted scan).
- `tests/fixtures/corpus/bubble-cleanup/` — all 21 files (10 dirty + 10 clean + manifest.json, 888 KB).

What did NOT land: `scripts/gen-bubble-cleanup-golden.mjs` + `scripts/bubble-cleanup-evidence.mjs`. **The coordinator launched the dedicated follow-up agent K07b (below) with a tight two-file scope; no K07 report content was fabricated — this section records only what was verified on disk by hand.** (Post-landing central cleanup: one dead helper `unionCover` removed from the corpus generator by the coordinator — eslint no-unused-vars; corpus regeneration byte-identical after the removal; the file is now 1,019 L.)

---

# K07b — Golden + Evidence Generators (the K07 completion)

## Files written (exactly two, nothing else touched)

| File | Lines | First-run result |
|---|---|---|
| `scripts/gen-bubble-cleanup-golden.mjs` | 547 | GREEN (all gates passed, fixture written) |
| `scripts/bubble-cleanup-evidence.mjs` | 571 | GREEN (all gates passed, 10 triptychs + evidence.json) |

Output targets: `tests/fixtures/cleaning/bubble-cleanup-golden.json` (227 L, hex64 shas) and `docs/stage-05/cleaning/evidence-bubble/` (bc-01..bc-10.png + evidence.json).

## Per-bubble metric table (from the golden)

| bubbleId | route | affectedPx | inkPx | residualCount | exteriorDiff | ringDiff | tailDiff | maxErr | zonePx | det |
|---|---|---|---|---|---|---|---|---|---|---|
| BC-01:b1 | flat-fill | 8876 | 7536 | 0 | 0 | 0 | 0 | 0 | 78948 | ✓ |
| BC-02:b1 | flat-fill | 6664 | 5640 | 0 | 0 | 0 | 0 | 0 | 42748 | ✓ |
| BC-02:b2 | flat-fill | 4052 | 3432 | 0 | 0 | 0 | 0 | 0 | 53812 | ✓ |
| BC-03:b1 | flat-fill | 5740 | 4848 | 0 | 0 | 0 | 0 | 0 | 60240 | ✓ |
| BC-04:b1 | flat-fill | 6356 | 5376 | 0 | 0 | 0 | 0 | 0 | 66956 | ✓ |
| BC-05:b1 | flat-fill | 7952 | 6744 | 0 | 0 | 0 | 0 | 0 | 66132 | ✓ |
| BC-06:b1 | flat-fill | 7644 | 6480 | 0 | 0 | 0 | 0 | 0 | 59820 | ✓ |
| BC-07:b1 | flat-fill | 6356 | 5376 | 0 | 0 | 0 | 0 | 0 | 70884 | ✓ |
| BC-08:b1 | flat-fill | 11468 | 9708 | 0 | 0 | 0 | 0 | 0 | 86056 | ✓ |
| BC-09:b1 | gradient-fill | 10472 | 8880 | 0 | 0 | 0 | 0 | 1 | 73920 | ✓ |
| BC-10:b1 | needs-cloud | 0 | 0 | 8880* | 0 | 0 | 0 | 238* | 73920 | ✓ |

\* BC-10's residual/maxErr are honest refusal certifications (ink intact), not gated — only the two-way pin is gated (passed: `out sha === in sha`, affectedPx 0). Chaining is provable in the fixture: BC-02:b2 `inRgbaSha256` === BC-02:b1 `outRgbaSha256`. Route census exactly as manifest: 9 flat + 1 gradient + 1 needs-cloud. Flat luma gate passed for all 9 (min interior luma ≥ 240).

## Integrity-gate fires

**Zero engine findings — no gate had to be investigated at runtime.** One *generator* bug was caught during self-review **before the first run**: the evidence script's gradient gate originally had no `zonePx` transport, which would have false-failed BC-09. Fixed by emitting a `zonePx` side map from the eval. Observation (not a finding): BC-10's refusal reason is phase-0 `interior-unreliable` (inkPx honestly 0 per the engine's documented "ink not yet counted" path), not `interior-texture` — route-level it matches the manifest expectation.

## Two-pass determinism confirmation

Golden: the whole eval ran twice per invocation — both stdout blobs **byte-identical (4703 bytes each)** on every run. Cross-run idempotency: both generators re-run end-to-end; all 12 output artifacts (golden JSON + 10 PNGs + evidence.json) **sha256-identical across runs**.

## Deviations / interpretations flagged for central adjudication

1. **"out vs INPUT dirty" comparator** — implemented as the input image *at that point in the chain* (P10's exact semantics). For BC-02:b2 that is dirty-after-b1; comparing against the *original* dirty would false-fire on b1's legitimate fill. Justified by the spec's own needs-cloud clause and documented in both file headers.
2. **Evidence is single-eval-pass** (faithful mirror of `text-removal-evidence.mjs`); the two-pass byte-identity law is applied to the golden only (as in P10). Compensating control: cross-run idempotency check.
3. **Evidence order guards added** (EXPECTED_CASE_ORDER + counts + duplicate-bubbleId check) — P10's evidence lacked them; added as a strict strengthening.
4. **"Refusal altered the image" upgraded from P10's warning to hard failure** (per this spec), extended to cover `affectedPx ≠ 0` alongside the sha mismatch.
5. **Fixture schemas follow this task's spec exactly** — no `generatedAt`/`note` fields; luma values are gate-only; evidence needs-cloud entries record `{bubbleId, route}` only (P10 mirror).

**[CENTRAL NOTE — Main Agent]: deviation 1 adopted as ruled (11-15's "INPUT" = the evolved chain input, exactly P10). The BC-10 phase-0 observation led to the central analysis recorded in bubble-cleanup.md §6 (11-5): dense dots make the pass-1 plane bimodal (white residual > outlierTau) so pass-0 refuses before the texture guard — defense in depth with the texture guard covering the sparse band; K10 then fuzzed BOTH bands. The texture guard's pipeline reachability is additionally pinned by K08's threshold-boundary tests.**

---

# K08 — Contract + Core Offline Tests

## Deliverables (exactly two new files, nothing else touched)

| File | Lines | `it` count (from vitest output, 11-17) |
|---|---|---|
| `tests/unit/cleaning-bubble-cleanup-contract.test.ts` | 632 | **30** |
| `tests/unit/cleaning-bubble-cleanup-engine-offline.test.ts` | 827 | **24** |

## Quality gates (all green, run on final state)

- `npx vitest run` both files → **2 files passed, 54/54 tests, 0 skips**
- `npx tsc --noEmit -p tsconfig.node.json` → **0 errors**
- `npx eslint` both files → **0 errors, 0 warnings**

## What's covered

**Contract (30):** 15-value bounds literal freeze + version stamp + compile-time `Equal<>` pins of the 4-route and 12-code unions; all 12 validator codes on their own fields (incl. `REGION_ID_ABSENT` for `''` distinct from MALFORMED, one-bad-element protect arrays, empty-after-trim cloudPrompt checked on traditional too, maskVersion-not-validated documented pin); 11-combo first-issue-wins order; `fitInteriorPlane` full P10-mirror matrix (flat/x/diagonal recovery, 2-pass outlier rejection, survivors 16-pass/15-fail, rejectedFrac 0.4-exact-pass/0.4118-fail, empty/single/`<16` shapes, ±40 chessboard, vertical/horizontal/collinear axis drops with exact zero coefficients, span 4/5 power-of-two boundary, span-over-sample-extent, double-run deep-equal); `countSmallInkBlobs` (8×8 vs 9×8/8×9, 13 isolated, diagonal-≠connected, L-shape, bounds-window clipping, value-1 ink, short-data, determinism); contract zero-imports scan.

**Engine offline (24):** dims/bytes laws + `MASK_EMPTY:zone`; flat happy path (ellipse zone 17,258 px, fillColor = S-median, fillMask pixel-exact 62×22 dilated rect, +1px dilation probes, 4-channel byte-identity outside zone, inkPx 1200 / affectedPx 1364); inkTau strict 32/33; **texture guard full-pipeline reachability** (16 sparse 3×3 dots: pass-0 verified reliable-flat, `smallBlobs:16`, reason `interior-texture`, byte-identical refusal) + threshold boundary both sides (12 fires / 11 flat-fills) + zone mode; **S-structured guard live** (below) + shadowing pin; gradient happy path (a/b = S-extent corners, from/to = {180,200,200}/{228,200,200}, fillMask exact 42×16, ≤2/channel vs true plane, measured maxDev 1); NO_INK both modes (11-10 counter: zone mode affectedPx 4800 with inkPx 0); zone-mode authority (fillMask ≡ zone byte-equal); needs-cloud mutation-isolated clone shape; sha256 double-run determinism (flat/gradient/refusal); `buildBubbleZoneMask` (11-2 null gate, even-odd containment + first-principles box-erosion equality on the ellipse, exact-rect erosion, tiny bubbles → empty masks + 1-px survivor, canvas-edge clipping + border-neutrality, all 8 regionTypes byte-identical incl. thought — the anti-P10 11-13 pin); zero-network source scan + fetch strangler armed in `beforeAll`, **asserted-still-armed in `afterAll`**.

## Structural findings (separated from test results — for the coordinator)

1. **The S-structured guard's FLAT branch is REACHABLE and now pipeline-tested.** The brief leaned "near-unreachable"; that's wrong for the flat branch. Construction (landed as test): 12.5% of S at ±32 around a constant 208 plane, per-row column-symmetric so β=γ=0 **bitwise** and α=208 exactly → mean Chebyshev **exactly 4.0** (≤ gradientResTau ⇒ flat) while population std = √128 ≈ 11.31 > interiorStdTau ⇒ `needs-cloud 'interior-structured'`, both fill modes, inkPx 0 (32 is not ink — strict >). Key math: σ/mean-dev can reach 1/(2√q) for minority fraction q, so mean-dev ≤ 4 with σ > 10 is achievable precisely because S values are bounded within ±32 of the pass-0 plane (σ ≤ √(4·32) ≈ 11.3).
2. **The S-structured guard's GRADIENT branch is structurally shadowed** (defensive-in-depth only): the refit must classify 'gradient' with the *same metric* ≤ 4, and the guard fires only if that metric > 8 — impossible after a successful classification. Pinned as a documented behavior test (the ±20 gradient checkerboard refuses `'interior-unreliable'` at pass-0 — which also pins the order law). Recommend recording as a central-adjudication note.
3. **The stage-6 refit-unreliable refusal is likewise near-unreachable** — same superset argument; any structure the refit sees, pass-0 saw first. Corroborates BC-10's corpus observation.
4. **`'gradient-degenerate'` is unreachable through the pipeline** (defensive backstop): span > 4 ⇒ some channel has |β|+|γ| > 0 ⇒ the strongest-channel fallback always yields a nonzero direction; a ≡ b needs all S samples at one point, impossible with ≥ 16 survivors at distinct pixels.
5. **BUBBLE_CLEANUP_BOUNDS has 15 members, not 16.** The task brief said "16 frozen values"; the landed object has 15. The test pins the literal object and the measured count 15.
6. **Rasterization conventions pinned as-landed:** `stampPolygon`'s scanline is half-open at the bottom for integer-coordinate polygons (square (10,10)-(90,90) stamps x∈[10..90] but y∈[10..89]) so the eroded square is 73×72 = 5256 px, and `morphBox` erode is **border-neutral at canvas edges** (OpenCV/PL3-117 semantics). Both pinned pixel-exact; the brief's "inner 92×92" expectation did not match reality and was replaced by first-principles-verified pins.

## Deviations from the brief

- Line counts 632/827 vs ~430/~700 soft targets — driven by the mandated coverage in the house bilingual style; `it` counts are inside 24–30 per file.
- P10's sharp/libvips version tripwire not replicated (not in the zero-network list; the fills exercised are pure buffer math, no golden baselines consumed).
- The strangler close is asserted in `afterAll` exactly as specified.

---

# K09 — Store-Path + Golden Tests

## Files written (exactly two, nothing else touched)

| File | Lines | `it`s (from vitest output — adjudication 11-17) |
|---|---|---|
| `tests/integration/cleaning-bubble-cleanup-store-path.test.ts` | 823 | **16** |
| `tests/integration/cleaning-bubble-cleanup-golden.test.ts` | 407 | **6** |

## Store-path (16 its, full P10 harness mirror)

makeContext tmp project; 4 real corpus pages imported (BC-01, BC-02, BC-10 dirty + **bc-01.clean.png as its own page**); manifest read once, region rows carry `polygon = JSON.stringify(bubblePolygon)` — zero hardcoded coordinates. Covers: (1) flat happy path with full replay snapshot, providerMeta (engine/route/version/textureGuard/inkPx>0), candidate decodes at page dims, original untouched; (2) BC-10 ⇒ `FAILED BUBBLE_CLEANUP_NEEDS_CLOUD:interior-unreliable` (phase-0 reason — verified live before pinning); (3) **11-2 pin** bbox-only ⇒ `BUBBLE_GEOMETRY_INSUFFICIENT` + static scan proving no `stampRect(`/`deriveDetectionPolygon(` call forms; (4) locked/override; (5) TOCTOU lock race; (6) ANCHOR_STALE with restore; (7) **11-18** static pin of `REGION_CHANGED_AT_DISPATCH` + `samePolygon(row.polygon, dispatchRegionRow.polygon)` with the honest single-threaded-race documentation; (8) mask-doc zone mode via `createMaskDocument`+`applyMaskEdit` polygon stroke ⇒ `affectedPx === paintedPx`, maskVersionId recorded, snapshot `zone:'mask-doc'`; (9) NO_INK on the clean page; (10) cloud triple (no-provider `AI_CAPABILITY_MISSING` / pre-job throw `CLOUD_DEPS_INVALID@deps` with zero job rows / mock echo with verbatim Arabic MOCK_WARNING + ledger `cj:<jobId>` + singleFlightKey + usage row); (11) re-exec = two jobs/dirs; (12) **J8b/11-12 composition pin** — b1 then b2 accepted ⇒ b1 `supersededBy = b2`, exactly ONE live ACCEPTED for (page, role 'clean'), limitation documented transparently; (13) protect re-clip with the protect box derived from the baseline's actual changed-pixel bounds (left half) ⇒ affectedPx smaller, protected ink byte-identical, zero divergent fill; (14) fetch strangler **with invocation counter = 0** across the whole battery + 4 originals untouched.

## Golden (6 its)

(1) shape + live stamps (version pins incl. sharp/vips tripwires, EXPECTED_CASE_ORDER BC-01..BC-10, no dup bubbleIds, hex64, route census 9/1/1); (2) corpus integrity chain; (3) live recompute chaining bubbles (cur = previous out), **core run twice per bubble**, all 12 fields per bubble === pinned — measured via `computeBubbleZones` + imageMetrics — **proving the four-way mirror**; plus the BC-02 chain seal (b2.in === b1.out); (4) bands: flat ⇒ residual/ring/exterior/tail all 0; BC-09 gradient frac ≤ 0.005; BC-10 **both-ways 11-15 pin** (affectedPx === 0 AND outSha === inSha) + residuals>0 as honesty witness; (5) mutation-verification — three tamper kinds (sha / route flip / residual 0→1) each caught by the live recompute; (6) originals-hash invariant over dirty+clean files.

## Quality gates

- `npx vitest run` both files: **2 files passed, 22/22 tests, zero skips** (90s timeouts per async it)
- `npx eslint` both files: **exit 0, 0 errors 0 warnings**
- `npx tsc --noEmit -p tsconfig.node.json`: **0 errors attributable to my files** (a concurrent agent K08's transient probe files appeared during the shared-clone window; a control run excluding only those transients exits 0 — K08 should delete its probes before delivery. *[coordinator note: verified deleted — the only probe-named file is the pre-existing P06 golden-alignment-probes.test.ts]*).

## Structural findings

- **Golden/mirror disagreements: NONE.** The TS helpers' math agrees bit-for-bit with the generator's inline math (verified end-to-end with a live probe before writing the test).
- **Type-level wart (non-behavioral, documented in the engine header):** `BubbleCleanupParams.regionId` is typed required while the documented mask-doc mode passes by *absence*. Callers must cast — my test does so with a citation comment. Worth a one-line contract fix in a later phase.

---

# K10 — Adversarial Battery (channel-death record + CENTRAL RECOVERY VERIFICATION)

**Channel-death record (honest):** K10's report channel died on a subagent context deadline AFTER its file landed. The coordinator performed the recovery verification pass personally (the P10-I06 precedent):

- `tests/unit/cleaning-bubble-cleanup-adversarial.test.ts` landed at **1,685 L**; the coordinator ran it by hand: **17/17 tests green, zero skips, 4.94s** (later 18/18 with the central 11-19 addition below).
- Transient probe files: none remaining (`golden-alignment-probes.test.ts` is the pre-existing P06 file).
- The 17 landed tests, verified by name from the coordinator's verbose run:
  - **A1 · totality fuzz** (2): `fuzz-totality` — **320 seeded iterations**: route vocabulary, zone byte-identity (11-15), fillMask ⊆ zone, determinism, non-mutation, both-ways law — all hold every iteration (3.29s); `classified-throws-only` — deliberate dims/bytes/empty attacks throw exactly the two classified core codes.
  - **A2 · pattern-blindness regression — the 10-24 lineage** (4): dense-dotted ink-mode (22 seeded BC-10-like iterations, dots 10–20% + text bars ⇒ `interior-unreliable`, inkPx 0, textureGuard null — the pass-0 fingerprint); dense-dotted zone-mode (the SAME 22 cases re-seeded refuse identically — pass-0 precedes fill-mode branching); sparse-dotted both-modes (22 iterations, 12..26 dots <3% ⇒ `interior-texture`, inkPx === dotPx, smallBlobs === dot count); never-a-fabricated-flat-fill (24-iteration split-band stream: 12 under the pass-0 flip ⇒ interior-texture, 12 above ⇒ interior-unreliable — refuses EVERY time in BOTH modes).
  - **A3 · AA-halo law** (2): aa-halo-covered-by-dilation (the 25% ramp row, Chebyshev 25 < inkTau 32 at 3px, covered by +1px dilation — zero residual); aa-bounded-limitation-pin (LOW-contrast ramp: the 20/10-dev rows beyond dilation SURVIVE byte-identical — documented current behavior).
  - **A4 · forbidden-op static scan** (2): op-ban-static-scan (no edge-blend, no featherRadius in the engine code or raw source); op-literal-allowlist + zero-network import surface (every `op:` literal exactly solid-fill/gradient-fill; no fetch(/http; the import surface frozen to a 17-specifier allowlist whose only network-capable member is the sanctioned runCleaningInpaint static import).
  - **A5 · bounds-tamper tripwire** (1): the 15-member frozen set literally + the version stamp chained to the golden fixture and corpus manifest.
  - **A6 · geometry edge cases** (3): burst-spike-and-tiny (an 8-spike burst erodes to a small central NON-empty blob of exactly 2,020 px, every pixel within radius 29 of the hub; an 8×8 bubble erodes to a non-null mask with 0 painted px and the core classifies MASK_EMPTY:zone); figure-8-even-odd (a self-intersecting bowtie rasterizes as-landed — exactly 378 px in TWO disjoint 189+189 components, deterministic, no crash); **full-canvas-bubble-cleans + float-vertices** (a polygon covering the whole page cleans through the interior-sampling design — the deliberate Phase-11 improvement over the P10 ring limitation; float-vertex polygons byte-deterministic).
  - **A7 · concurrency race** (2): concurrent-pair (two simultaneous runs on BC-01:b1 both settle CANDIDATE with distinct jobs/artifacts, consistent store rows, no unhandled rejection, original untouched); concurrent-triple (three simultaneous runs — same assertions).
  - **A8 · zero-network strangler** (1): strangler-armed-closing (after every engine call above, globalThis.fetch still throws — the battery never touched the network).

**[CENTRAL ADDITION — Main Agent, 11-19]:** after the channel death, the coordinator's own empirical probe caught a limitation neither the corpus nor K10 covered: **coarse screentone** (features > smallBlobMaxDim=8, ~13% coverage) passes BOTH guards and is flat-filled as ink (58→255 measured) — a coverage threshold cannot separate BC-08's dense text (11.3%) from coarse screentone (13.6%). The coordinator added one test to this file by hand — `coarse-screentone bounded-limitation pin (11-19 central)` — pinning the measured behavior byte-exactly (route flat-fill, dots flattened to 255, byte-identity outside the zone still holding), clearly marked as a documented limitation NOT an endorsement. The file is now 1,734 L / **18 tests**, all green.

**[CENTRAL GATE RUNS — the K10 battery duties performed by the coordinator's own hand]:** full battery `npx vitest run` → **137 files / 2011 tests (2010 passed + 1 inherited skip)** — exactly the P19 arithmetic (baseline 1917 + 94 new; the 94th = the central 11-19 pin added after the first count); dual tsc 0/0; eslint full → initially **1 error** (a dead `unionCover` helper in the corpus generator — removed centrally; corpus regeneration byte-identical) then **0 errors / 213 warnings = the frozen baseline, delta 0**; `npm run build` ✓; golden regeneration byte-identical (sha 537705f07f3a8686 unchanged); corpus regeneration byte-identical (manifest 146b608c8f1ee7f8 unchanged).

---

*End of the Phase-11 verbatim archive. The full panel: J01 (store/lifecycle forensics) · J02 (traditional/mask substrate) · J03 (P10 precedent deep-read) · J04 (corpus/generator design) · J05 (adversarial pre-mortem) · K06 (engine) · K07 (corpus+zones, partial — channel death) · K07b (golden+evidence generators, the K07 completion) · K08 (contract+offline tests) · K09 (store-path+golden tests) · K10 (adversarial battery, channel death — central recovery) + the Main Agent's central adjudications 11-1..11-19, the 11-18 engine guard, and the 11-19 limitation pin.*
