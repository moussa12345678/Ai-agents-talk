# STAGE 05 / PHASE 05 — AGENT PANEL ARCHIVE (VERBATIM)

**10 real subagents (P05-E01..E10), four waves — wave 1 forensics/design (E01..E05, parallel, read-only); wave 2 implementation (E06 model+validation ∥ E07 schema v3, parallel, disjoint files); wave 3 implementation (E08 contracts ∥ E09 store, parallel); wave 4 tests (E10). All invoked as REAL Task-tool subagents per the owner's standing directive (recorded in the ledger session-5 entry). Main Agent: central verification, consolidated spec, integration adjudications, sole committer.**

**Fidelity note:** agent reports are reproduced verbatim EXCEPT (a) design-code blocks whose full text is byte-identical to the landed consolidated implementation spec are cross-referenced in brackets ("[... landed verbatim by E0X at <path>]") instead of duplicated — the landed source file is the authoritative text; (b) Main-Agent adjudications on panel conflicts are marked inline as `[CENTRAL ADJUDICATION: ...]`. Nothing else was rewritten.

---

# P05-E01 — DB/Persistence Substrate Forensics (Stage-5 / Phase-05, wave 1)

Repo: `/home/z/my-project/fresh-clone-s5p05`, branch `stage-5/ai-cleaning-redrawing` @ `a6e775c` (verified `git log --oneline -1`). READ-ONLY honored: zero files written/modified; only Read/Grep/Glob + `git log`.

## §1 Findings

### 1.1 DB substrate architecture

**App-level DB** (`openAppDb`, `src/main/db/database.ts:36-45`): 3 tables `project_index`/`provider_configs`/`app_settings` (database.ts:6-34); sets `journal_mode = WAL` (:39) and **`foreign_keys = ON`** (:40 — the ONLY `foreign_keys` pragma in all of `src/`, confirmed by grep); stamps `user_version = 1` only when 0 (:43, PL3-091 "never step on a newer DB").

**Project DB** (`openProjectDb(file, schemaSql)`, database.ts:48-75), exact open sequence:
1. `mkdirSync(dirname(file), {recursive:true})` (:49) — DB path is `<projectsRoot>/<projectId>/zenith.db` (projectService.ts:81+90 create, :107 open; `projectsRoot` = `<userData>/projects`, projectService.ts:51; per-project dir also gets `originals/`, `work/`, `backups/` subdirs, projectService.ts:82).
2. `new Database(file)` (:50) → **`quick_check` corruption gate** (:53-58) — non-ok ⇒ `DB_CORRUPT:<file>` and close.
3. **`db.exec(schemaSql)` (:59) — runs on EVERY open, before migrations, regardless of `user_version`.** Failure of schema exec on an existing DB ⇒ `DB_CORRUPT` (:60-69).
4. `journal_mode = WAL` (:70). Note: **no `foreign_keys` pragma here** — FK enforcement on project DBs relies on better-sqlite3's compile-time default (documented in-test at tests/unit/job-events-reader.test.ts:133, which explicitly turns FK OFF at :139 to fabricate an orphan).
5. Stamp `user_version = 1` only if 0 (:72).
6. `runProjectMigrations(db)` (:73).

**Migration runner** (database.ts:83-100): `PROJECT_MIGRATIONS: Array<{to:number; sql:string[]}>` (:83) — currently exactly one **empty** entry `{ to: 2, sql: [] }` (:87, PHASE 10; comment :84-86 explains it exists to establish the chain). `runProjectMigrations` (:90-100): reads `user_version` (:91); iterates entries in declaration order; **skips if `v >= m.to`** (:93 — makes it forward-only; no downgrade code path exists anywhere); executes each migration inside **one `db.transaction`** — every `stmt` via `db.exec(stmt)` (:95) then `db.pragma('user_version = ${m.to}')` (:96, numeric interpolation, no injection surface) — so **DDL + stamp are atomic**; a failing stmt rolls back both DDL and version (throws raw; next open retries). Constraint noted in the runner's doc comment: `ADD COLUMN NOT NULL` needs a non-null default (database.ts:80-82).

**Opening an older (v1/v2) project DB with current code**: baseline `schemaSql` exec (:59) re-creates any missing tables via `CREATE TABLE IF NOT EXISTS` **first**; then v1→2 (empty) runs and stamps 2. Proven by tests: v1 DB built raw with only `font_profiles`, stamped 1 → `openProjectDb` ⇒ v2, seeded row intact, post-migration writes work, reopen shows no re-migration and no duplication (tests/integration/font-profiles.test.ts:90-132); fresh empty file stamps straight to 2, no intermediate state (:134-145); manually stamped 2 is never lowered on reopen (tests/unit/p20-regressions.test.ts:66-77). **A newer DB (v > chain max) is silently accepted and not downgraded** (p20-regressions.test.ts:74-75). Registry S5-007 confirms the Phase-05 implication verbatim: "New TABLES reach existing DBs via CREATE IF NOT EXISTS (:59); new COLUMNS require migration entries" — FR-T5-005's "build a runner" is STALE; **extend `PROJECT_MIGRATIONS`** (docs/stage-05/audit/current-defects.md:35-37).

**Schema loading**: `schemaSql` is the **`PROJECT_SCHEMA` TypeScript string constant** (schema.ts:3-209), imported and aliased in projectService.ts:35 (`import { PROJECT_SCHEMA } from '../../db/schema'`) and :39 (`const SCHEMA = PROJECT_SCHEMA`), passed at :90/:107. **`schema.sql` is never read at runtime** — it is pure documentation, kept byte-equal (after CRLF normalization) to `PROJECT_SCHEMA` by tests/unit/schema-mirror.test.ts:8-23 (full-string equality :15 + DDL-line-array equality :22; reads `src/main/db/schema.sql` via `process.cwd()` :9; aliases `@main`→`src/main`, `@shared`→`src/shared` from vitest.config, vitest.config.ts:8-10).

**ID format**: `newId(prefix)` = `` `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}` `` (database.ts:110-112). Prefixes in use: `proj` (projectService.ts:80), `ch` (:186), `pg` (:218), `h` (:491), `ev` (:625), `fp` (:576). Derived composite ids also exist, e.g. layer row `${pageId}:clean` (src/main/services/pipeline/runtime.ts:479). Defensive JSON: `jsonParse<T>(s, fallback)` (database.ts:102-108).

### 1.2 Table inventory — schema.sql (exactly **20 tables + 1 index**)

| Table | Lines | Key columns / conventions |
|---|---|---|
| `project_state` | 1-4 | key TEXT PK, value TEXT (KV) |
| `chapters` | 6-11 | id, title, sort_order INTEGER, mode nullable |
| `pages` | 13-25 | id PK, `chapter_id ... REFERENCES chapters(id) ON DELETE CASCADE`, sort_order, file_name, original_path, width, height, **hash** (image anchor!), mode, status DEFAULT 'imported'; `CREATE INDEX IF NOT EXISTS idx_pages_chapter ON pages(chapter_id, sort_order)` (:25) — the only index in the file |
| `bubbles` | 27-32 | page_id FK cascade, kind, polygon TEXT (JSON) |
| `regions` | 34-49 | page_id FK cascade, type, bbox TEXT JSON, polygon nullable, direction/script/orientation/language, **bubble_id soft ref (no FK)**, confidence REAL, locked INTEGER DEF 0, edit_status DEF 'new', proc_status DEF 'pending' |
| `layers` | 51-61 | page_id FK cascade, kind, name, sort_order, visible INTEGER DEF 1, opacity REAL DEF 1, origin DEF 'user', bbox nullable |
| `text_blocks` | 63-70 | layer_id FK cascade, **region_id soft ref**, text, style TEXT JSON, rendered_at TEXT nullable |
| `ocr_results` | 72-80 | region_id FK cascade, confidence REAL NOT NULL, provider_id, **created_at TEXT (ISO)** |
| `translations` | 82-93 | region_id FK cascade, ocr_result_id soft, model, status DEF 'draft', alternatives TEXT DEF '[]', created_at TEXT |
| `masks` | 95-103 | page_id FK cascade, layer_id/region_id soft, kind, polygon TEXT JSON, source — **vector-only; no raster persistence (S5-005)** |
| `characters`/`glossary`/`story_context` | 105-127 | JSON TEXT cols DEF '[]' (names/relationships/keywords); story_context.chapter_id soft |
| `font_profiles` | 129-135 | fallback_chain TEXT DEF '[]' |
| `history` | 137-148 | page_id **soft ref**, kind, payload/inverse TEXT JSON, label, actor, provider_id nullable, **ts INTEGER (epoch ms)**, revision INTEGER |
| `jobs` | 150-164 | chapter_id soft, **page_ids TEXT JSON**, pipeline, mode, status, steps TEXT JSON, current_step, current_page_id, progress TEXT JSON, error, **started_at/ended_at TEXT nullable (ISO)** |
| `job_events` | 166-172 | job_id FK cascade, **ts INTEGER (epoch ms)**, kind, data TEXT JSON |
| `agent_decisions` | 174-181 | command, intent, scope, accepted INTEGER, created_at TEXT |
| `export_jobs` | 183-190 | format, target_path, pages TEXT JSON, status, error |
| `api_usage` | 192-205 | run_id, provider_id, capability, status, latency_ms, in/out_tokens, images DEF 0, **cost_usd REAL**, created_at TEXT — **dead in project DB (S5-017)**: live usage written to an ad-hoc APP-DB table created at src/main/ipc.ts:148-152 |

**Distilled conventions**: snake_case; every CREATE uses `IF NOT EXISTS` (all 21 statements); `TEXT PRIMARY KEY` app-generated ids; booleans as INTEGER 0/1; JSON in TEXT with `'[]'`/`'{}'`-style defaults; **hard FKs + `ON DELETE CASCADE` only for strict ownership (page→children, jobs→job_events); cross-entity references are bare TEXT columns without FK** (regions.bubble_id :44, text_blocks.region_id :66, masks.layer_id/region_id :98-99, history.page_id :139, jobs.chapter_id :152); timestamps split — TEXT ISO for `created_at`/`started_at`/`ended_at` (:79,:92,:126,:162-163,:204) vs INTEGER epoch-ms for event streams (history :146, job_events :169); **zero CHECK constraints anywhere** (vocabulary is enforced in TS types, e.g. `JobStatus` union at src/shared/domain/types.ts:222-230); one index only, named `idx_<table>_<col(s)>`.

### 1.3 Current cleanup-artifact write path (what S5-005 breaks, for context)

`runtime.ts:455-479` (pipeline cleanup step): reads `page.originalPath` (:455), provider result buffer accumulated in memory, then **`work/clean/<pageId>.png` overwritten every run** (:470-473, `join(dirname(originalPath),'..','..','work','clean')`), and the sole DB trace is the synthetic layers row `${pageId}:clean` with bbox NULL via ON CONFLICT upsert (:474-479). No candidate/accepted table exists (schema.sql has none — 20 tables inventoried above). Originals are copied read-only into `originals/<chapterId>/` at import (importService.ts:177, :185, :210). Project backup zips everything under the project dir except `backups/` with **POSIX-relative keys** (projectService.ts:694-709, esp. :695-702) and restore rejects `\`, leading `/`, `..` (projectService.ts:734-738) + validates `zenith.db` (quick_check + `RESTORE_REQUIRED_TABLES` minimum-core list of 8 tables, projectService.ts:753-762; validator :769-826 accepts DBs missing non-core tables — older backups stay restorable).

### 1.4 Round-trip & migration test patterns (exact)

- **Round-trip**: tests/integration/project-roundtrip.test.ts:9-79 — `makeContext()` (tmp root + real `openAppDb` + `ProjectService`, tests/helpers/context.ts:20-25), `makeProjectWithPages` (real PNGs into `work/src`, real `ImportService`, context.ts:27-49); edit via service methods + one raw `db.prepare` INSERT for masks (:37-39); close → `saveProject` (:53) → reopen (:56) → assert equality incl. mask polygon deep-equal (:67-69) and `existsSync(page.originalPath)` (:78).
- **Extended round-trip with byte-exact JSON compare**: tests/integration/persistence-soundness.test.ts:275-429 — fixed timestamps only (comment :19-21), `JSON.stringify(after.X) === JSON.stringify(before.X)` per entity (:423-426), styles compared structurally (:428-429).
- **Migration simulation**: two existing patterns — (a) build a raw old-schema DB, stamp old `user_version`, open via `openProjectDb(file, PROJECT_SCHEMA)`, assert new version + data preserved + reopen no-duplication (font-profiles.test.ts:90-132); (b) full project, then **downgrade `user_version` via direct connection** and reopen (persistence-soundness.test.ts:401-421). Critical guard comment at persistence-soundness.test.ts:402-405: the naive downgrade is honest **only while the chain has no DDL migrations** — "if the chain grows DDL migrations the naive downgrade is no longer safe — deliberately disable this assertion as a guard forcing reconsideration". Adding `{to:3, sql:[DDL]}` trips this guard **and** breaks the hardcoded `toBe(2)` assertions at persistence-soundness.test.ts:410/:421, font-profiles.test.ts:112/:126/:141, and p20-regressions.test.ts:72-75 (stamped 2 reopens as 3).

## §2 Proposed DDL + migration entry

Design mapping of FR-T5-005 entities onto 6 tables (as tasked): `cleanup_jobs` = CleanupJob + Intent (col) + InpaintingRequest (JSON col `request`) + ProviderMetadata (JSON col) + cost + status lifecycle; `mask_documents` = MaskDocument (per page×region, image-version anchored); `mask_assets` = MaskAsset (content-addressed raster files on disk — **no blobs**); `mask_versions` = MaskVersion (append-only edit history); `cleanup_artifacts` = Result/Artifact store (fixes S5-005); `cleanup_reviews` = Review. Region/History entities already exist (`regions`, `history`). Status vocabulary lives on `cleanup_jobs.status` and `cleanup_artifacts.status`.

New DDL — appended to `PROJECT_SCHEMA` (schema.ts) **and** schema.sql, byte-identical (mirror), following existing conventions exactly:

```sql
CREATE TABLE IF NOT EXISTS mask_documents (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  region_id TEXT,
  kind TEXT NOT NULL,
  image_hash TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  current_version_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mask_documents_page ON mask_documents(page_id);

CREATE TABLE IF NOT EXISTS mask_assets (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mask_assets_page ON mask_assets(page_id, sha256);

CREATE TABLE IF NOT EXISTS mask_versions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES mask_documents(id) ON DELETE CASCADE,
  asset_id TEXT REFERENCES mask_assets(id),
  parent_version_id TEXT,
  strokes TEXT NOT NULL DEFAULT '[]',
  painted_px INTEGER,
  author TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mask_versions_doc ON mask_versions(document_id, created_at);

CREATE TABLE IF NOT EXISTS cleanup_jobs (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  region_ids TEXT NOT NULL DEFAULT '[]',
  intent TEXT NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  image_hash TEXT NOT NULL,
  request TEXT NOT NULL DEFAULT '{}',
  provider_id TEXT,
  provider_meta TEXT NOT NULL DEFAULT '{}',
  cost_usd REAL,
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  started_at TEXT,
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_cleanup_jobs_page ON cleanup_jobs(page_id, status);

CREATE TABLE IF NOT EXISTS cleanup_artifacts (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES cleanup_jobs(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  region_id TEXT,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'CANDIDATE',
  file_path TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  mime TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  mask_version_id TEXT,
  provider_id TEXT,
  provider_meta TEXT NOT NULL DEFAULT '{}',
  cost_usd REAL,
  created_at TEXT NOT NULL,
  accepted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_cleanup_artifacts_page ON cleanup_artifacts(page_id, role, status);

CREATE TABLE IF NOT EXISTS cleanup_reviews (
  id TEXT PRIMARY KEY,
  artifact_id TEXT NOT NULL REFERENCES cleanup_artifacts(id) ON DELETE CASCADE,
  decision TEXT NOT NULL,
  reason TEXT,
  issues TEXT NOT NULL DEFAULT '[]',
  reviewer TEXT NOT NULL,
  reviewed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cleanup_reviews_artifact ON cleanup_reviews(artifact_id);
```

Convention notes: `region_id`/`mask_version_id`/`current_version_id`/`parent_version_id` are **soft refs** (mirroring regions.bubble_id schema.sql:44, masks.region_id :99) because regions are re-derivable and version chains are internal; hard cascade only for ownership (page→everything, document→versions, job→artifacts, artifact→reviews). `image_hash`/`input_hash` anchor to `pages.hash` values (schema.sql:21) per FR-T5-006 image-version anchoring. `file_path` = **relative POSIX path** under the project dir (e.g. `work/masks/<assetId>.png`, `work/cleanup/<pageId>/<artifactId>.png`) — mandatory for backup-zip POSIX keys (projectService.ts:695-702) and restore traversal safety (:734-738). TEXT ISO timestamps match the majority convention; `cost_usd REAL` mirrors api_usage :203. No CHECK constraints (matches baseline; vocabulary enforced in TS).

**Exact migration entry** (database.ts:83-88 — append; statements are `CREATE TABLE IF NOT EXISTS`, idempotent-safe inside the transactional runner, matching how the baseline reaches old DBs at :59):

```ts
const PROJECT_MIGRATIONS: Array<{ to: number; sql: string[] }> = [
  // v2 (PHASE 10): ... (existing comment + entry unchanged)
  { to: 2, sql: [] },
  // v3 (STAGE 5 / PHASE 05 — FR-T5-005): Unified Cleanup Data Model substrate.
  // Idempotent DDL (CREATE IF NOT EXISTS — same style as the baseline exec at :59):
  // on v2 DBs the baseline schema exec has already created these tables, so this
  // migration's real duty is the truthful user_version=3 stamp + defense-in-depth
  // for any DB that skipped the baseline. No column changes to existing tables.
  { to: 3, sql: [
    `CREATE TABLE IF NOT EXISTS mask_documents (...)`,   // full text as above
    `CREATE TABLE IF NOT EXISTS mask_assets (...)`,
    `CREATE TABLE IF NOT EXISTS mask_versions (...)`,
    `CREATE TABLE IF NOT EXISTS cleanup_jobs (...)`,
    `CREATE TABLE IF NOT EXISTS cleanup_artifacts (...)`,
    `CREATE TABLE IF NOT EXISTS cleanup_reviews (...)`,
  ] },
];
```

(Each array element is one `db.exec` statement, exactly as the runner consumes them, database.ts:95. Indexes fold into the same statement strings after each CREATE, as schema.sql does at :25.)

Key mechanical fact for the spec: because `db.exec(schemaSql)` at database.ts:59 runs **before** migrations on every open, the `{to:3}` DDL is normally a no-op on v2 DBs (baseline already created the tables); the version stamp is the contract marker that the cleanup substrate exists. Old-code-on-new-DB stays safe: old baseline `IF NOT EXISTS`-execs harmlessly, `user_version=3 > 2` ⇒ runner skips (database.ts:93) and PL3-091 never lowers it (:72).

## §3 schema.ts / typed-layer extension sketch

1. **`src/main/db/schema.ts`**: append the §2 DDL verbatim inside the `PROJECT_SCHEMA` template string (after `api_usage`, schema.ts:195-208) — this alone keeps the mirror test green (schema-mirror.test.ts:15). Mirror file `src/main/db/schema.sql` gets the identical text.
2. **Typed rows** live in `src/shared/domain/types.ts` (NOT schema.ts — it is a pure SQL string, schema.ts:1-209; row interfaces live in shared/domain/types.ts e.g. `JobRecord` :253-268, `HistoryEntry` :215-220, `Mask` :186-194). [CENTRAL ADJUDICATION: this proposal was REJECTED by the Main Agent — types.ts is DEPS-gate pinned; row types landed in cleanupStore.ts instead.] Add, mirroring `JobRecord`'s shape (camelCase + injected `projectId` at read time, cf. projectService.ts:639): CleanupStatus / CleanupIntent unions + CleanupJobRecord / MaskDocumentRecord / MaskAssetRecord / MaskVersionRecord / CleanupArtifactRecord / CleanupReviewRecord interfaces.
3. **Row mappers** in `projectService.ts` following `upsertJob`/`listJobs`/`addJobEvent` (projectService.ts:605-631, :633-656, :623-631): named-param `INSERT ... ON CONFLICT(id) DO UPDATE` upserts (never OR REPLACE — runtime.ts:475 comment), `JSON.stringify` on write, `jsonParse` with typed fallback on read (listJobs pattern :637-652), `newId` prefixes `cj`/`md`/`ma`/`mv`/`ca`/`cr`, `projectId` injected at read (listHistory/listJobs pattern, projectService.ts:517-519, :639). Mask-asset insert should take `(db, projectId, pageId, absFilePath, dims, mime)`, write the file under `work/masks/`, and store `relative(POSIX)` + `sha256` via existing `hashFile` (projectService.ts:828-830). Reads must assert `isPathInside(projectDir, abs)` (S5-002 containment lesson; helper exists at projectService.ts:802-815 usage site).

## §4 Test plan

**A. schema-mirror additions** (tests/unit/schema-mirror.test.ts): string equality already auto-covers the new DDL (:15). Add explicit assertions: (1) each of the 6 new tables appears in both; (2) **no-blob invariant** `expect(actual).not.toMatch(/\bBLOB\b/i)` — pins FR-T5-005 "no Base64 in SQLite" at schema level; (3) every `CREATE TABLE` in the string uses `IF NOT EXISTS` (count equality — pins migration idempotency style); (4) new-table count of indexes/`idx_` prefix naming if desired.

**B. Migration test — honest v2 simulation** (new `tests/integration/cleanup-migration.test.ts`, modeled on font-profiles.test.ts:90-132): (1) raw `new Database(file)`, `old.exec(V2_DDL)` where V2_DDL is a frozen copy of the pre-Phase-05 20-table baseline (not `PROJECT_SCHEMA` — that now contains v3 tables; alternatively exec current `PROJECT_SCHEMA` then `DROP TABLE` the 6 new tables, but the frozen-copy is the honest old-DB simulation the persistence-soundness guard demands); seed `pages`+`regions` rows; `old.pragma('user_version = 2')`; close. (2) `openProjectDb(file, PROJECT_SCHEMA)` → assert `user_version === 3`; all 6 tables exist (`SELECT name FROM sqlite_master WHERE type='table'`); seeded rows byte-identical; a write to `cleanup_jobs` works. (3) Reopen → still 3, row counts unchanged (no double-apply — font-profiles pattern :124-131). (4) Negative: v1 DB (stamp 1) → opens at 3 through both migrations.

**C. Required updates to existing version-pinned tests** (all will break when `{to:3}` lands — the suite itself enforces the bump): font-profiles.test.ts:112/:126/:141 (`2`→`3`); p20-regressions.test.ts:72-75 (stamp a **future** version e.g. 99 and assert it is preserved — stronger PL3-091 assertion than re-stamping 2); persistence-soundness.test.ts:410/:421 (`2`→`3`) **and honor the guard comment at :402-405**: the naive downgrade-to-1 case must be reworked (downgrade 3→2 now leaves v3 tables in place, so it no longer simulates an old DB — either switch it to the frozen-V2-DDL construction from test B, or explicitly retire it per the guard's instruction).

**D. Round-trip test** (extend `tests/integration/project-roundtrip.test.ts` or new sibling, using `makeContext`/`makeProjectWithPages` context.ts:20-49): write real mask PNG bytes to `work/masks/` + `mask_assets` row (sha256 from `hashFile`) + `mask_documents` + two `mask_versions` (chain parent→child); drive a `cleanup_jobs` row through PENDING→READY→RUNNING→CANDIDATE→REVIEW_REQUIRED with a `cleanup_artifacts` CANDIDATE row whose file really exists in `work/cleanup/`; then `cleanup_reviews` ACCEPTED + artifact status flip to ACCEPTED + `accepted_at`; close → `saveProject` → reopen → assert: byte-exact JSON equality per entity (persistence-soundness pattern :423-426), files still exist (project-roundtrip pattern :78), stored sha256 still equals on-disk bytes, `typeof(col) !== 'blob'` for every column of the 6 new tables (runtime no-blob invariant), and history rows written alongside remain intact (FR-T5-013 "history never destroyed"). Add a backup→restore leg (projectService.ts:691-713/:715-749): zip contains `work/masks/**` + `work/cleanup/**` with POSIX keys; restore validates and artifacts survive; **do NOT add the new tables to `RESTORE_REQUIRED_TABLES`** (projectService.ts:753-762) so pre-v3 backups still restore (validator already tolerates missing non-core tables, :793-801).

## §5 Risks & open questions

1. **Hardcoded version assertions** in 3 test files (§4C) are tripwires, not blockers — the suite fails loudly at Phase-05 landing; the persistence-soundness :402-405 guard comment explicitly demands rework, not deletion.
2. **FK enforcement is implicit on project DBs**: `openProjectDb` never sets `foreign_keys = ON` (database.ts:48-75; only openAppDb :40 does); cascades work only via better-sqlite3's compile-time default (documented at tests/unit/job-events-reader.test.ts:133). The new DDL leans on cascades — recommend Phase 05 add one line `db.pragma('foreign_keys = ON')` in `openProjectDb` (behavior-preserving today, removes driver-assumption fragility). Decision needed from Main Agent. [ADOPTED by Main Agent — landed in E07.]
3. **Timestamp duality**: new tables chose TEXT ISO (majority + jobs pattern) while `history`/`job_events` use INTEGER epoch-ms — any history-integration events pushed to the existing `history` table must use INTEGER `ts` + `revision` (schema.sql:146-147).
4. **Legacy `${pageId}:clean` layers rows** (runtime.ts:474-479) and `work/clean/<pageId>.png` files are NOT backfilled into `cleanup_artifacts` by `{to:3}` — they are derived/regenerable; recommend documenting as deliberate non-migration, and the future runtime (Phase 09+) writes only the new substrate.
5. **Status vocabulary has no DB-level CHECK** (matching baseline zero-CHECK style) — enforcement is TS-union + tests only; a rogue writer could store garbage status. Acceptable per house style; flag for the Phase-22 review panel.
6. **`intent`/`request`/`provider_meta` JSON columns are untyped** — mirror-test cannot assert their shape; a contracts-level zod schema (S5-015 gap) should validate at the service boundary in the later contracts phase.
7. **`region_ids` as JSON array** mirrors `jobs.page_ids` (schema.sql:153) but prevents indexed per-region queries; if Phase 12 (batch orchestration) needs per-region status at scale, a `cleanup_job_regions` join table may be needed as `to:4` — forward-only chain makes this cheap; open question for Main Agent.
8. **`image_hash` anchoring** snapshots `pages.hash` rather than FK-ing it — correct for FR-T5-006 (mask survives page row edits; stale-hash detection is a service-layer compare), but the staleness check must be specified in the geometry phase (row 5/6 of the acceptance matrix).
9. **Old app on new DB** is safe by construction (baseline `IF NOT EXISTS` + version-skip :93 + no-downgrade :72), but old code simply won't see cleanup data — acceptable, consistent with single-direction upgrades.
10. **S5-017 (dead project-DB `api_usage`)** is deliberately out of scope here; `cleanup_jobs.cost_usd`/`cleanup_artifacts.cost_usd` give per-project attribution without touching the app-DB fork (ipc.ts:148-152) — final reconciliation belongs to a later phase (feeds 18 per registry).

---

# P05-E02 — AI Contracts Substrate Forensics + Phase-05 `cleaning.ts` Design Proposal

Repo verified: `/home/z/my-project/fresh-clone-s5p05`, branch `stage-5/ai-cleaning-redrawing` @ `a6e775c` (git log confirmed). All file:line citations below were read directly by this agent.

## §1 Findings

### 1.1 How providers declare capabilities today
1. The **only** capability-declaration channel is the `provider_configs` table (created at `src/main/db/database.ts:18-29`): columns `id, label, kind, capabilities` (JSON string array), `production, enabled, base_url, model, key_ref, pricing` (JSON). No column carries endpoint spec, mask semantics, model-version pin, output/dims contract, or retention — none of the 10 documentation axes exist as data.
2. `ProviderInfo` (typed view of that table) mirrors exactly those fields: `id/label/kind/capabilities/production/enabled/baseUrl/model/hasKey` (`src/shared/contracts/ai.ts:17-29`). `AiCapability` is a 6-value union incl. `'inpainting'` (`ai.ts:6`); `ALL_CAPABILITIES` at `ai.ts:8-15`.
3. Kinds with factories: only `mock`, `openai-compat`, `openrouter` (`src/main/services/ai/providerRegistry.ts:29-34`). The `'images-edits'` kind exists **only as a forward-looking comment** (`ai.ts:20`; `providerRegistry.ts:40`) — zero factory, zero code (Phase-04 erratum, confirmed: no `images` references in `openaiCompat.ts` at all).
4. Resolution = array-membership + sort: `resolveForCapability` filters `enabled && capabilities.includes(capability)`, sorts `production` desc, returns the first row whose `kind` has a factory (`providerRegistry.ts:199-212`). Mock is always seeded with all six capabilities, `production=0, enabled=0` (`providerRegistry.ts:52-62`, INSERT at `:58`).
5. Pricing is user-pinned JSON `Record<string, number> | null` (`providerRegistry.ts:16-25`, write semantics `undefined=keep/null=clear/object=pin` at `:90-97`); mock is seeded `pricing=NULL` (`providerRegistry.ts:58`). There is no per-capability pricing provenance or unit.

### 2.2 How the gateway dispatches inpaint
6. `AiGateway.call(capability, request, {runId, signal})` is the single AI path (ADR-0002 header, `ai.ts:1-2`): (1) `assertBudget(runId)` (`gateway.ts:94`, impl `:59-67` — requests-cap then budget-cap, both throw `AI_BUDGET_EXCEEDED` non-retryable); (2) `resolveForCapability` (`gateway.ts:97`), `null` → `AI_CAPABILITY_MISSING` (`:99`), missing method → `AI_CAPABILITY_MISSING` with provider id (`:105-108`); mock warning log (`:102-104`); (3) retry loop ≤ `maxAttempts` (default 3, `gateway.ts:36`): pre-abort check (`:117-118`), per-attempt budget check (`:119-120`), `AbortController` timeout (default 60000 ms, `gateway.ts:22,36`) linked to outer signal (`:121-124`), success → `recordUsage(...,'ok')` and return (`:127-133`).
7. Method map: `'inpainting' → 'inpaint'` (`gateway.ts:69-78`, case at `:74`) — the gateway calls `provider.inpaint(request, ctx)` with `request: any` (`gateway.ts:84-88`) and ctx = `{signal, log}` = `ProviderCallContext` (`ai.ts:190-193`).
8. Error normalization: `AiError` passes through; raw `/timeout/i` → **`AI_TIMEOUT` retryable=true** (`gateway.ts:139-140`); abort/cancel → `AI_CANCELLED` (recorded `status:'blocked'`, rethrown, `:144-147`); else `AI_NETWORK` retryable (`:141-143`). Retry delay = `retryAfterMs ?? min(1000·2^(attempt-1), 8000)` (`:150-151`), cancellable (`:157`, `:166-184`). Exhausted → rethrow last (`:163`).
9. Config injection: `ipc.ts:113-146` constructs the gateway with a `record()` that persists to the app-DB `api_usage` table (ad-hoc `CREATE TABLE` at `ipc.ts:148-152`) and pushes `IPC.eventUsage` (`:143`); `sum()` returns zeros — the gateway's in-memory counters are the run measure (`gateway.ts:45-57`; comment `ipc.ts:145`). `budgetUsd`/`maxRequestsPerRun` are read from settings (`ipc.ts:153-154`) whose defaults are **`null`/`null`** — caps OFF (`src/main/services/settings/settingsService.ts:8-9`).
10. The sole production inpaint caller is the cleanup step of `pipeline:run` (`src/main/services/pipeline/runtime.ts:432-467`): per region it synthesizes a fake tile `{box: r.bbox, maskPixels: bbox-area}` (`:434-436`), calls `decideInpaint` with `DEFAULT_INPAINT_BUDGET` (`:435-439`), on cap breaks with a `inpaint-budget-capped` job event (`:440-453`), else adds `estimatedCostUsd` to `spentUsd` (`:454`), reads the page **uncontained** via `readFileSync(page.originalPath)` (`:455`, S5-002), builds `{image:{data,mimeType}, maskPolygon}` — `crop` never set, **no prompt, no maskPng** (`:456-463`; polygon preferred over bbox per P23/PL3-119, `:460-462`), `gateway.call('inpainting', …)` (`:456-465`), chains `cleanBuffer` from previous region's output (`:429,455,467`), then overwrites `work/clean/<pageId>.png` and upserts a `bbox NULL` clean layer (`:469-479`).

### 1.3 What inpaintPolicy's constants govern
11. `InpaintBudgetConfig` = `{perPageUsd, perTileUsd, maxTileSide, tileOverlapPx, minMaskPixelsPerTile}` (`src/main/services/ai/inpaintPolicy.ts:6-17`); `DEFAULT_INPAINT_BUDGET` = **0.5 / 0.04 / 1800 / 160 / 64** (`inpaintPolicy.ts:19-25`).
12. `decideInpaint` (`inpaintPolicy.ts:35-61`) governs: (a) which tiles are worth sending — `maskPixels >= minMaskPixelsPerTile` (64) filters near-empty tiles (`:36`); (b) estimated cost = `useful.length × perTileUsd` → $0.50/page ÷ $0.04/tile = **12 tiles/page ceiling**; (c) partial freeze — when `spentUsd + cost > perPageUsd`, sends only the tiles the remaining budget allows (richest-first; ordering guaranteed by `planInpaintTiles`, `:42`), full rejection with reason otherwise (`:41-58`).
13. `maxTileSide` 1800 / `tileOverlapPx` 160 exist to feed `planInpaintTiles(mask, box, maxSide=1800, overlap=160)` (`src/main/services/editor/maskOps.ts:390-417`, KŌMA pattern documented at `:386-389`) — which has **zero callers** (grep: only its definition matches `planInpaintTiles(`). The 1800/160 constants are therefore currently dead in production; only perTileUsd/minMaskPixels/perPageUsd act, via the fake per-region tiles (Finding 10). Per matrix: 1800 px also exceeds Replicate flux-fill's 1440×1440 input cap → downscale guard needed (`docs/stage-05/providers/provider-capability-matrix.md:84`).

### 1.4 Exact current InpaintRequest/InpaintResponse gaps
14. `InpaintRequest = { image: ImageRef; maskPolygon: number[][]; crop?: BBox }` (`ai.ts:103-107`). Gaps (cross-checked against every real provider's needs in the matrix): **no prompt** (required by Stability/flux-fill/OpenAI ≤32k), **no maskPng/raster** (only polygon; no mask-semantics carrier), **no source/target dims** (S5-008 dims guard impossible), **no budget fields** (no ledger/single-flight/no-retry guard), no intent, no regionId. `crop` exists but is dead (`runtime.ts:456-463` never sets it; Phase-03 report confirms).
15. `InpaintResponse = {image, mimeType, providerId, model, warnings}` (`ai.ts:109-115`) — **no `usage` envelope** (contrast `DetectResponse` `ai.ts:59`, `TranslationResponse` `:100`, `ContextResponse` `:129`), no decoded width/height, no model-version, no semantics-applied attestation.
16. `InpaintingProvider` interface at `ai.ts:170-172`; `AnyAiProvider = Partial<…>` at `:180-187`. The only implementation is mock identity passthrough returning input bytes + warning `'نتيجة وهمية — لم يتم تنظيف فعلي'` (`src/main/services/ai/providers/mock.ts:59-63`) — all real kinds raise `AI_CAPABILITY_MISSING` (`gateway.ts:99/107`).

### 1.5 AiErrorCode taxonomy — where codes are raised
17. 12 codes: `AI_TIMEOUT, AI_RATE_LIMITED, AI_QUOTA, AI_AUTH, AI_BAD_RESPONSE, AI_NETWORK, AI_CAPABILITY_MISSING, AI_BUDGET_EXCEEDED, AI_CANCELLED, AI_PROVIDER_ERROR, AI_VAULT_ERROR, MODE_A_NO_AI` (`ai.ts:197-209`). `AiError(code, message, retryable, providerId, httpStatus, retryAfterMs)` with i18n `userMessage` + `toJSON` (`src/main/services/ai/errors.ts:19-44`).
18. Raising sites: gateway (TIMEOUT/CANCELLED/NETWORK/BUDGET_EXCEEDED/CAPABILITY_MISSING — Findings 6-8); `classifyHttpStatus` (`errors.ts:47-60`: 429→RATE_LIMITED retryable; 401/403→AUTH; 402/quota/insufficient/credit→QUOTA; 400 "not support"/"unknown model"→PROVIDER_ERROR; 502/503/504→PROVIDER_ERROR retryable; 500→PROVIDER_ERROR non-retryable); `openaiCompat.ts:258-267` additionally maps 408→TIMEOUT retryable and 501 non-retryable; vault errors → `AI_VAULT_ERROR` (`providerRegistry.ts:177-186`); payload-shape failures → `AI_BAD_RESPONSE` (`openaiCompat.ts:60-70,126,130`).
19. Two taxonomy facts matter for Phase 05: (a) **`AI_PROVIDER_ERROR` has no i18n key** — `ERROR_KEY` maps only 11 codes (`errors.ts:5-17`), so its `userMessage` falls back to raw `${code}: ${message}` (`errors.ts:32-33`); (b) **`AI_INVALID_INPUT` does not exist** — `provider-validation.md:57`'s example row "400→AI_INVALID_INPUT" has zero matches in `src/` (grep verified); FR-T5-015's 400/413/415/422 mapping must land on existing codes. 413/415/422 currently fall to the default `AI_PROVIDER_ERROR` non-retryable (`errors.ts:59`).

### 1.6 UsageRecord cost flow
20. `UsageRecord = {id, runId, providerId, capability, status:'ok'|'error'|'blocked', latencyMs, segments, inTokens, outTokens, images, costUsd, createdAt}` (`ai.ts:211-224`).
21. `recordUsage` (`gateway.ts:186-229`): `segments` = `request.segments?.length ?? request.regions?.length ?? 0` — **InpaintRequest has neither → always 0** (`:196`); `images` = `request.image ? 1 : 0` → 1 (`:197`); server cost `result?.usage?.cost` wins if finite ≥0 (`:200-202`) — **impossible for inpainting today** because `InpaintResponse` has no `usage` (Finding 15); otherwise local estimate **only when `status==='ok'`** (P20-R2/PL3-086) = `pricing[capability] × max(1, segments||images)` (`:203-207`) → `pricing['inpainting'] × 1`. With mock (pricing NULL) cost stays `null` → run `costUsd` 0 → the $ budget cap can never fire on inpaint; only the requests-counter cap could, and its default is null (Finding 9). Row is persisted to app DB + counters incremented + redacted log (`:209-228`).

### 1.7 Mask-semantics substrate + Phase-04 frozen facts
22. Zenith internal convention: `MaskBuffer` single channel, **0=outside, 255=inside=repaint** (`maskOps.ts:10-15`, comment `:13`). `maskToPng` emits white RGB with **alpha = mask value** (`maskOps.ts:295-307`) → opaque-inside = `alpha255-repaint`. Masks table stores **only polygon JSON** — no raster, no dims, no version columns (`src/main/db/schema.sql:95-103`); `pages.hash` exists for image-version anchoring (`schema.sql:21`; `types.ts:57`) but is unused by masks.
23. Phase-04 frozen facts (matrix + validation docs, read in full): `gpt-image-1` shut down 2026-10-23 → adapter spec re-based to `gpt-image-2.5-sunburst` family; `response_format` deprecated, b64_json only (`provider-capability-matrix.md:14-16,20,24,32`); OpenAI mask semantics **NO DRIFT — alpha=0=edited** (`:23`), mask PNG <4 MB same dims as first image (`:22,38`); converter specs **ALPHA0_EDITS** (invert alpha) for OpenAI/Azure, **WHITE_EDITS** (alpha→opaque luminance) for Stability/Replicate-white/LaMa/Clipdrop, **VERSION-PINNED** polarity for Replicate SD-inpainting (`95b72231` white vs `e5a34f91` black), fal.ai **undocumented → blocked until probe** (`:82-88`); adapter contract `maskToProviderPng(zenithMaskPng, providerSpec, imageDims)` lives in the adapter layer per FR-T5-004 with edge cases anti-alias/dims-mismatch/non-PNG/≥4MB-tile/version-drift (`:90`). FR-T5-004 verbatim: real documented providers only; conversion is the Adapter's job (`docs/stage-05/requirements-freeze.md:49`). V1–V8 protocol: connectivity/auth, polarity byte probe with golden fixtures, contract round-trip + dims guard, error-injection to AI_*, pricing/usage verification, rate-limit measurement, retention archival, Windows parity (`provider-validation.md:18-40`); budget discipline: ledger-before-send pending→settled, single-flight `(runId,pageId,regionId)`, **no auto-retry on AI_TIMEOUT for billable image calls** (`:44-45`) — which **contradicts current gateway behavior** (Finding 8: raw timeouts become retryable=true). Acceptance-matrix row 4 (this phase): "Cleanup data model + contracts sound", deliverables `architecture/cleanup-data-model.md` + `architecture/cleanup-contracts.md` (`docs/stage-05/acceptance-matrix.md:13`).

## §2 Proposed contracts module — `src/shared/contracts/cleaning.ts` (NEW file; `ai.ts` untouched)

Compile-ready against existing types (`../domain/types`, `./ai` — same import style as `ai.ts:4`). Zero runtime deps; type-only imports + one pure predicate.

[Full TypeScript interface text as specified in the wave-3 implementation prompt: MaskSemantics (5 literals) · MaskSemanticsProvenance · MaskSemanticsDeclaration · MaskConversion (4) · MaskConversionSpec · MaskConverter · MaskSpec · CleaningMethod/Intent · CleaningBudgetGuard · CleaningInpaintRequest · CleaningUsage · CleaningInpaintResult · ProbeId · DocumentationEvidence · ProbeEvidence · Axis<T> · ProviderEndpointAxis/AuthAxis/InputAxis/OutputAxis/ErrorAxisEntry/PricingAxis/RateLimitAxis/RetentionAxis/WindowsAxis · ProviderMetadata · isProviderAvailable · ProviderValidationVerdict · InpaintingAdapter — landed verbatim by E08 at src/shared/contracts/cleaning.ts.]

## §3 Mapping onto existing gateway / error / usage types (no duplication)

1. **Error codes:** `cleaning.ts` adds **zero** new codes — `ProviderErrorAxisEntry.code` and adapter throws reuse the 12-code `AiErrorCode` (`ai.ts:197-209`). V4 mappings land as: 400-shape→`AI_BAD_RESPONSE` (payload contract violation, cf. `openaiCompat.ts:60-70`), 401/403→`AI_AUTH`, 402/quota→`AI_QUOTA`, 404 dead-model→`AI_PROVIDER_ERROR` (matches `errors.ts:54-56` "unknown model"), 413/415/422→`AI_PROVIDER_ERROR` (today's default, `errors.ts:59`) — the axis `charged` flag carries Stability/fal/Replicate "failed runs not billed" (matrix `:106`) instead of inventing codes. The `AI_INVALID_INPUT` example at `provider-validation.md:57` must be corrected to one of these.
2. **Usage/cost:** `CleaningUsage` field names (`prompt_tokens/completion_tokens/cost`) are byte-identical to the existing envelope (`ai.ts:59,100,129`) so `gateway.recordUsage` consumes them unchanged (`gateway.ts:200-202` server cost, `:217-218` tokens). `UsageRecord` (`ai.ts:211-224`) needs **no schema change**: `capability='inpainting'`, `images=1` (`gateway.ts:197`), `segments` stays 0 (fine — per-region cost is per-call), `costUsd` from server cost or `pricing['inpainting']×1` (`gateway.ts:203-207`). Per-call `maxCostUsd` (Stability flat $0.05) and per-second providers (Replicate $0.000225/s) flow through the same single field — `ProviderPricingAxis.unit` documents which.
3. **Budget:** `CleaningBudgetGuard` is the per-call serialization of `InpaintDecision` (`inpaintPolicy.ts:27-32`) + the validation-doc §3 discipline (`provider-validation.md:44-47`): `estimatedCostUsd`/`perPageUsd`/`spentUsd` mirror `decideInpaint` inputs (`inpaintPolicy.ts:35-41`); `ledgerId`+`singleFlightKey` implement ledger-before-send/single-flight; `billableNoRetryOnTimeout` flags the rule the current gateway violates (`gateway.ts:139-140` makes raw timeouts retryable=true; `provider-validation.md:45` forbids it for billable image calls) — enforcement belongs to the Phase-09/10 cleaning dispatcher, since `gateway.call` is frozen.
4. **Registry:** `ProviderMetadata` is per-(provider×capability) data that `provider_configs` cannot hold today (`database.ts:18-29`); Phase 05 ships it as an in-code constant table keyed by the new `kind` (e.g. `'images-edits'`, pre-declared `ai.ts:20`), consumed by `isProviderAvailable` — mirroring the honest mock/production declaration pattern (`providerRegistry.ts:52-62`, `gateway.ts:102-104`). Phase 09/10 wires a factory into `KIND_FACTORIES` (`providerRegistry.ts:29-34`) whose adapter refuses calls when `isProviderAvailable()===false` (`AI_CAPABILITY_MISSING`).
5. **Dims guard:** `targetWidth/Height` + `result.width/height` close S5-008 exactly where `runtime.ts:467` currently trusts `result.image` blindly; `MaskSpec.imageHash` anchors to `pages.hash` (`schema.sql:21`) as FR-T5-006 requires.

## §4 Risks & open questions

1. **Polarity is load-bearing and currently unenforceable in types** — `MaskSemanticsDeclaration` records truth but only V2's measured probe (golden fixtures, `provider-validation.md:21-22`) converts `documented`→`measured`; fal stays `'undocumented'` and Replicate SD-inpainting must refuse unpinned `versionPin` (matrix `:85,87`). Open: where the golden fixtures live (`tests/fixtures/`) is a Phase-09/10 decision.
2. **Gateway auto-retry vs no-double-spend:** the no-retry-on-timeout rule contradicts `gateway.ts:139-150`; cleaning dispatch must bypass or wrap `AiGateway.call` until the gateway grows a per-call retry policy — flagged, not solved, this phase.
3. **`AI_PROVIDER_ERROR` i18n gap** (`errors.ts:5-17`) and the `AI_INVALID_INPUT` doc example (`provider-validation.md:57`) are pre-existing defects the contracts now make visible; fixing them touches `errors.ts` — out of Phase-05 scope, register for the defect ledger.
4. **Pricing axes stay UNCERTAIN** until V5 (OpenAI community-catalog numbers must never ship in a cost display — `provider-validation.md:31`); `ProviderPricingAxis.usd: number|null` encodes that honestly.
5. **`CleaningIntent` values are a proposal** — FR-T5-003's tier vocabulary (simple/pattern/texture/line-art/complex/large) and FR-T5-005's "Intent" entity are not enumerated verbatim anywhere in-tree; confirm against the owner's brief before freezing. [CENTRAL ADJUDICATION: E03's 4 values adopted — 1:1 with frozen scope A/B/C/F.]
6. **Prompt content policy:** OpenAI `markup`/`mask` mutual exclusion and image-content-policy errors (matrix `:26-27`) need axis coverage in `extraParams`/`errors`; left as `extraParams` entries pending the V4 probe results.
7. **Legacy coexistence:** `InpaintRequest` (`ai.ts:103-107`) remains the mock pipeline's contract; two inpaint contracts will coexist until Phase 09/10 migrates `runtime.ts:456-465` — the design isolates this via the non-`AnyAiProvider` adapter note (§2 end).

---

# P05-E03 — Cleanup Domain-Model Pattern Forensics (repo `fresh-clone-s5p05` @ a6e775c, branch `stage-5/ai-cleaning-redrawing`; READ-ONLY, zero files touched)

## §1 Findings (every claim re-verifiable at cited file:line)

**Precedent model file.** `src/shared/typesetting/model.ts` is the structural template: imports only types + pure helpers from `../domain/types` (model.ts:8-9) and `ValidationIssue` from `../domain/validation` (model.ts:15); exports a version constant `ENGINE_VERSION = 'stage4-1.6.0'` (model.ts:42); extends a domain interface (`TypesetStyle extends TextStyle`, model.ts:56); defines pure data-only sub-models (`TextSource` original/logical + index map, model.ts:159-172); returns typed outcomes via discriminated union (`LayoutOutcome` ok/empty/invalid, model.ts:295-298); deterministic cache key via FNV-1a (model.ts:307-333). Key doctrine quote: shapes are "بيانات لا closures" (data-not-closures, model.ts:89-90) — the same contract cleanup payloads must satisfy for CommandStack serialization.

**Domain vocabulary.** `RegionType` = 8 literals dialogue/narration/caption/thought/sfx/small-text/outside-bubble/signature (types.ts:8-17); `TextLanguage` 7 values (types.ts:20); `BBox {x,y,w,h}` (types.ts:22-27); `Actor = 'user'|'agent'` (types.ts:6); `LayerKind = 'original'|'clean'|'repair'|'text'|'mask-overlay'` (types.ts:86); existing `Mask` entity is 7 fields, kind `'clean'|'repair'|'inpaint'`, source `'ai'|'manual'`, polygon-only, **no dims/version/coordinate tag** (types.ts:186-194). `SerializedCommand {kind,payload,inverse,label,actor,providerId,ts:number}` (types.ts:205-213); `HistoryEntry extends SerializedCommand {id,projectId,pageId,revision}` (types.ts:215-220).

**Existing status vocabularies (all lowercase-kebab):** `JobStatus = queued|running|paused|awaiting-user|completed|failed|cancelled|stopped` (types.ts:222-230); `StepState.status = pending|running|done|skipped|failed|awaiting-user` (types.ts:247); `TextRegion.procStatus = pending|ocr|translated|typeset|failed` (types.ts:76); `Page.status = imported|edited|typeset|exported` (types.ts:59); `TranslationStatus = draft|approved|rejected` (types.ts:144); `UsageRecord.status = ok|error|blocked` (ai.ts:216). **Uppercase-snake precedent exists only for *codes***: `AiErrorCode` `AI_TIMEOUT…MODE_A_NO_AI` (ai.ts:197-209), `BubbleFlagCode` `OVERFLOW_GEO…CJK_FONT_MISSING` (types.ts:333-341), `QcThreadCode` (qcThreads.ts:29-41). Phase-03 confirmed PENDING/READY/CANDIDATE/REVIEW_REQUIRED/ACCEPTED/REJECTED have zero occurrences in `src/` (docs/stage-05/agents/phase-03-reports.md:53).

**Status machine behavior today (orchestrator/runtime).** `createJobRecord` births `'queued'` with id `job_${Date.now().toString(36)}_${random}` (orchestrator.ts:244-258). Transitions observed: queued→running (orchestrator.ts:108-113), running→paused→running (orchestrator.ts:80-89), running→awaiting-user→running (orchestrator.ts:167-181), →cancelled from *any* point via CancelledError/abort (orchestrator.ts:183-190, 213-218), →failed with step retries counter (orchestrator.ts:192-202), →completed (orchestrator.ts:205-209); step-level skipped (orchestrator.ts:127-131, 183-185). **Retry = new job, never a terminal-state resurrection** (runtime.ts:191-193: "إعادة الخطوة تتم بتشغيل مهمة جديدة"). Progress events `{done,total}` per page-unit (orchestrator.ts:159-162) plus a status-bearing progress push (runtime.ts:130); `warn` job-events are the documented non-silent skip channel (runtime.ts:415, 443, 728, 761; JobEvent kinds types.ts:274-288 — `'page-done'` never emitted per phase-03-reports.md:53).

**Persistence.** `regions` row: 14 columns, polygon nullable TEXT JSON, `proc_status` default 'pending' (schema.ts:37-52); stable region id `${pageId}:${r.id}` minted at detection (runtime.ts:260); upsert has a 4-branch polygon CASE preserving locked geometry (projectService.ts:444-462). `masks` table exists (schema.ts:98-106) and `getMasks` hydrates it (projectService.ts:475-486) — cleanup model must **extend, not fork** it. `history` rows = SerializedCommand + revision (schema.ts:140-151; addHistory projectService.ts:490+). Migration runner **exists**: `PROJECT_MIGRATIONS` array + `runProjectMigrations` (database.ts:83-100) — FR-T5-005's "must be built" is superseded by S5-007. `newId(prefix)` = `${prefix}_${Date.now().toString(36)}_${random}` (database.ts:110-112). Cleanup today: mock-fed, sequential-buffer overwrite to `work/clean/${pageId}.png` + layer `${pageId}:clean` (runtime.ts:426-480), zero payload validation, auto-accept by construction (phase-03 audit; runtime.ts:469-479 writes directly).

**Undo/History integration surface (untouched this phase).** Single `CommandStack` per app in renderer store (store.ts:129-167): `execute(kind, payload, inverse, label, {actor, providerId, coalesceKey})` (commandStack.ts:66-71); coalescing requires same key + same actor + top-of-stack + <200 ops (commandStack.ts:94-100, RUN_OPS_CAP:29); `onRunClose` hook auto-persists one history row per sealed run via `historyPush` IPC (store.ts:143-156; ipc.ts:88, 367); deep-clone serialize demands payload/inverse be structuredClone-safe (commandStack.ts:176-181). So cleanup needs **zero CommandStack changes** — only new `kind` strings + JSON-safe payload/inverse types.

**Conventions census.** Zero TS `enum` declarations in `src/` — string-literal unions everywhere. No zod/io-ts/ajv/yup in package.json deps (package.json:21-33) — validation is hand-rolled pure functions. No branding/nominal typing. Validation pattern: closed `ValidationIssueCode` union + `{code, field}` issues + `Validated<T>` envelope + named numeric bounds constants (validation.ts:11-75), `unknown`-typed input interfaces for untrusted rows (validation.ts:85-105), classified loud rejection philosophy (validation.ts:1-5), regex gates like `FONT_FAMILY_RE` (validation.ts:78). Version stamp precedent `QC_THREADS_VERSION='qc:v1'` (qcThreads.ts:26). Provider contract surface for reuse: `ImageRef {path?|data?}` (ai.ts:33-37), `InpaintRequest {image, maskPolygon, crop?}` (ai.ts:103-107), `QcReportItem.kind` already contains `'cleanup-defect'|'inpaint-artifact'` (ai.ts:136-143), `InpaintTilePlan/decideInpaint/DEFAULT_INPAINT_BUDGET` (inpaintPolicy.ts:6-35). Mask raster ops exist as `MaskBuffer` + 21 pure fns (maskOps.ts:10-528). Frozen FRs at requirements-freeze.md:50 (FR-T5-005 entities+chain), :51 (FR-T5-006 spaces), :57 (FR-T5-012 batch/no silent side effects), :59 (FR-T5-014 issue taxonomy). Path alias `@shared/*` → `src/shared/*` (tsconfig.node.json:20-21, tsconfig.web.json:19-20).

## §2 Proposed `src/shared/cleaning/model.ts` (compile-ready sketch)

[Full TypeScript text as specified in the wave-2 implementation prompt — landed verbatim by E06 at src/shared/cleaning/model.ts: CleanupStatus + CLEANUP_STATUSES + STATUS_TRANSITIONS (PENDING→[READY,CANCELLED]; READY→[RUNNING,FAILED,CANCELLED]; RUNNING→[CANDIDATE,FAILED,CANCELLED]; CANDIDATE→[REVIEW_REQUIRED,FAILED,CANCELLED]; REVIEW_REQUIRED→[ACCEPTED,REJECTED,CANCELLED]; 4 terminals empty) + isCleanupStatus/canTransition/isTerminalCleanupStatus + CoordinateSpace (7 incl. 'zoom') + ImageLineage + ImageVersionRef + MaskGeometry + RegionRef + CleanupIntent (4) + CleanupTier + ProtectedAspect + CleanupMethod + CleanupIntentEntity + MaskDocumentKind + MaskDocument + MaskAsset + MaskVersionChange + MaskVersion + ProviderMetadataRef + InpaintingRequestEntity + ArtifactMimeType + InpaintingResultEntity + ArtifactKind + Artifact + ReviewDecision + CleanupIssueKind + Review + CleanupCommandKind/Payload/Inverse + CleanupHistoryEntry + CleanupScope + CleanupJob.]

## §3 Proposed `src/shared/cleaning/validation.ts` (pure functions, zero deps — validation.ts pattern)

[Full TypeScript text as specified in the wave-2 implementation prompt — landed by E06 at src/shared/cleaning/validation.ts with the Main-Agent ID-charset adjudication (pragmatic [\w:.-]{1,128} instead of the sketch's strict newId-only regex, so `${pageId}:${id}` region refs and hyphenated test ids validate) and the documented code-mapping fill-ins for spec gaps (E06 report deviations).]

## §4 Alignment with existing status vocabularies

- **Uppercase deliberate.** CleanupStatus joins the *code* family (AiErrorCode ai.ts:197-209, BubbleFlagCode types.ts:341, QcThreadCode qcThreads.ts:29-41), not the job-status family. Mapping for the pipeline umbrella (JobRecord stays the batch orchestrator, FR-T5-012): `queued↔PENDING`, `running↔RUNNING`, `awaiting-user↔REVIEW_REQUIRED`, `completed↔ACCEPTED`, `failed↔FAILED`, `cancelled↔CANCELLED`. `READY`, `CANDIDATE`, `REJECTED` have **no JobStatus counterpart** — the deliberate extension, because per-region reviewability (FR-T5-009/011) is inexpressible at job granularity (phase-03-reports.md:53 confirms absence).
- **Cancel-anywhere + no-terminal-resurrection** are lifted verbatim from Orchestrator behavior (orchestrator.ts:183-218; runtime.ts:191-193). `CANDIDATE→FAILED` exists only as the late dimension-guard escape hatch; primary guard runs before candidate creation (FR-T5-006).
- **Timestamps**: ISO strings for entity lifecycle (ProjectMeta/Page/OcrResult precedent, types.ts:33-34,141) vs `ts: number` in History (SerializedCommand types.ts:212; schema history.ts INTEGER ts schema.ts:149) — both preserved as-is.
- **IDs**: `newId(prefix)` shape (database.ts:110-112); region ids keep the `${pageId}:${id}` convention (runtime.ts:260). **Region.version** is new — procStatus/editStatus (types.ts:75-76) never versioned geometry; the bump must be wired in engineDispatch later (out of scope, types-only phase).
- **Persistence plan**: extend `PROJECT_MIGRATIONS` (database.ts:83 — S5-007 correction to FR-T5-005's "build a runner"); the legacy `masks` table stays untouched this phase (documented coexistence); artifacts/history ride existing `history` + new file-layout under the project dir. No base64: aligns with the path-only `ImageRef.path` variant (ai.ts:33-37) — cleanup entities forbid the `data:` variant.

## §5 Risks & open questions

1. **CANDIDATE→ACCEPTED direct edge**: frozen chain implies acceptance only via REVIEW_REQUIRED; autonomy `'full-auto'` (types.ts:5) would need a synthetic Review row to stay auditable. Decided strict; flag for phase-11 UX ratification. [CENTRAL ADJUDICATION: adopted — no direct edge.]
2. **"zoom" as a coordinate space** (FR-T5-006 wording): modeled as scalar of display→page transform, not a `CoordinateSpace` member — masks in page space are automatically zoom-stable. [CENTRAL ADJUDICATION: 'zoom' kept IN the 7-space union per the frozen literal text; the scalar note documented alongside.]
3. **Region.version enforcement** has no producer yet (engineDispatch moves regions without revisioning) — validator checks shape only; invariant is aspirational until wired.
4. **MaskPolarity values** (`ALPHA0_EDITS|WHITE_EDITS`) come from phase-04 docs; live probe (Phase 09/10) may add members — union open to extension without breaking validators. [Superseded by E02's 5-value MaskSemantics in the consolidated contracts — E03's model-entity carries the ProviderMetadataRef only.]
5. **Idempotency 3-segment format** assumes the phase-04 single-flight key `(runId,pageId,regionId)`; page-scope jobs use `'-'` placeholder — needs ratification when IPC channels are designed.
6. **`History extends HistoryEntry`** narrows `kind` — legacy rows with non-`cleanup:` kinds fail `validateHistoryEntry` by design; readers must filter by prefix.
7. **`masks` table vs MaskDocument/MaskAsset/MaskVersion**: three-table normalized design vs single legacy table — migration mapping (v3) is the first implementation-phase decision. [CENTRAL ADJUDICATION: E01's 6-table design landed; legacy `masks` stays untouched (documented coexistence).]
8. CleanupValidated is a local envelope (not reusing `Validated<T>`, validation.ts:50-54) because the domain code union is text-specific — extending it would touch the frozen validation.ts; revisit if a shared code-union refactor lands.

---

# P05-E04 — Mask/Artifact Lifecycle Forensics & Persistence Design (Stage-5 Phase 05, wave 1)

Repo `stage-5/ai-cleaning-redrawing` @ `a6e775c`, clean tree, read-only analysis. All citations personally verified against source.

## §1 FINDINGS

### 1.1 maskOps.ts — 21-function census, 3 production-called, 18 orphaned

Exported functions (all line numbers from `src/main/services/editor/maskOps.ts`): `createMask`:17, `cloneMask`:21, `stampCircle`:27, `stampStroke`:44, `stampRect`:62, `stampEllipse`:72, `stampPolygon`:91, `magicWand`:118, `combineMask`:186, `invertMask`:198, `morphBox`:204, `countMaskPixels`:244, `applyStrokes`:252, `maskToPng`:295, `pngToRgba`:309, `analyzeFlatFill`:329, `planInpaintTiles`:390, `coverageRatio`:431, `associateRegionsToBubbles`:444, `extractBubbleRegion`:467, `deriveDetectionPolygon`:528 (+ constants `DETECTION_POLYGON_VERTICES`/`SHRINK`:522-523; `polygonBBox`:422 is private). Exactly **21** — matches the Phase-03/04 re-baselined census.

Production importers (grep, whole `src/`): only three files import maskOps —
- `engineDispatch.ts:25` → `createMask`, `applyStrokes` (reached via `ipc.ts:364` `mask:apply-strokes` and `zenithAgent.ts:362` `mask-op` agent tool — both live IPC/agent channels);
- `runtime.ts:25` → `deriveDetectionPolygon` (call at runtime.ts:268);
- `zenithAgent.ts:24` → `deriveDetectionPolygon` (call at zenithAgent.ts:198).

So the **3 production-called** functions are `createMask`, `applyStrokes`, `deriveDetectionPolygon`; the other **18 are orphaned** (test-only). `maskToPng`/`pngToRgba` have **zero src callers** (sole consumer is `tests/unit/l2-mask-ops.test.ts`) — the entire PNG serialization layer is dark in production.

**maskToPng semantics** (maskOps.ts:295-307): builds RGBA where R=G=B=255 (:300-302) and `alpha = m.data[i]` (:303) → **alpha=255 = inside-mask = repaint**; the MaskBuffer contract is stated at :13 (`0 = outside, 255 = inside`). This is INVERTED vs OpenAI images/edits (alpha=0=edit) — defect **S5-004** (current-defects.md:23-24); no conversion exists anywhere. On-disk mask encoding decision must therefore declare this polarity canonical and pin it with a byte-level test.

### 1.2 runtime.ts cleanup run (401-483) — single-shot overwrite pipeline

- Guards: page `mode==='editing'` return (:404), project-mode guard (:407), untranslated-regions skip with `addJobEvent('warn','cleanup-skipped-incomplete')` (:411-424).
- Budget: `spentUsd` local per run (**S5-022**), `decideInpaint` with `maskPixels = round(bbox.w*bbox.h)` (:434) — a fake single tile; `DEFAULT_INPAINT_BUDGET` synthetic prices.
- Loop per region: `input = cleanBuffer ?? readFileSync(page.originalPath)` (:455) — **uncontained AI-egress read (S5-002)**; `gateway.call('inpainting', { image, maskPolygon: r.polygon ?? bboxToPolygon(r.bbox) })` (:456-465) — mask is a **polygon only, never rasterized, never persisted**; `cleanBuffer = Buffer.from(result.image)` (:467) — **no dims/format/validity check (S5-008)**; the sole provider is mock identity passthrough (mock.ts:59-63, returns same `req.image.data` + warning `'نتيجة وهمية'`).
- Persist step (:469-479): `outDir = join(dirname(page.originalPath),'..','..','work','clean')` (:470) → `<projDir>/work/clean/<pageId>.png`, `writeFileSync` (**overwrites every run — S5-005**); plus one DB trace: `layers` row id `` `${pageId}:clean` `` kind `'clean'` bbox **NULL** (:474-479). That's ALL that persists — **no mask file, no candidate/accepted distinction, no sha256, no dims, no input-hash/params/cost, no history row** (cleanup writes zero `addHistory` — S5-009). Job identity exists (`runId = 'job:'+ctx.jobId}`, runtime.ts:215; jobs/job_events tables written via `upsertJob`/`addJobEvent`, projectService.ts:605-631) but is **not linked to any artifact**.
- Re-run semantics: `control('retry-step'/'re-run')` is a no-op by design — "re-run happens via a NEW JobRecord" (runtime.ts:191-193) → jobIds are unique per attempt, ideal as candidate-store key.

### 1.3 engineDispatch.ts applyMaskStrokes (213-257) — raster built, used for a count, discarded

- `const base = createMask(width, height)` (:226) — **fresh empty base every call**; the existing `masks` row is never loaded (**S5-019**; iterative editing impossible).
- `applyStrokes(base, strokes, combine)` (:227) produces the raster; its **only** use is counting `paintedPx` (:228-229) — then the raster is garbage. **The mask raster is never written anywhere.**
- What IS persisted: a lossy polygon approximation `strokesToPolygonApprox(strokes)` (:230, impl :260-276 — for brush strokes it stores **only the first and last points**, :272-273!) into the `masks` table via `upsertMask` (:240; projectService.ts:374-383 — polygon JSON, ON CONFLICT **overwrites** polygon/source), plus a `history` row (:241-252, payload=strokes, inverse=`{maskId, cleared:true}`).
- Entry channels: `ipc.ts:363-368` (raw req, **no width/height validation** — S5-011, `new Uint8Array(width*height)` unclamped at maskOps.ts:18) and `zenithAgent.ts:362-366` (agent rect mask, dims `page?.width ?? 1000, page?.height ?? 1400` — the **?? fallback can mismatch real source dims**, an anchoring hazard beyond S5-011).
- `masks` schema: `id, page_id, layer_id, region_id, kind, polygon NOT NULL, source` (schema.ts:98-106; mirror schema.sql:95-103) — **no raster path, no dims, no version, no image anchor**.

### 1.4 Project directory layout & asset referencing today

- `createProject` (projectService.ts:79-97): `<projectsRoot>/<projId>/` with exactly `originals/`, `work/`, `backups/` (:82) + `zenith.db` (:90). **No `assets/` subtree exists.** [Now created by Phase 05 — E04's proposal adopted.]
- Originals: `<projDir>/originals/<chapterId>/<NNNN>-<fileName>` (importService.ts:185, :209-210, `copyFileSync` — the **only** writer of `originals/`); `work/import-tmp` (importService.ts:139), `work/clean` (runtime.ts:470), `work/export` (store.ts:498) are the only other work-tree writers.
- DB referencing: `pages.original_path` stores the **ABSOLUTE path** (schema.ts:21; insertPage projectService.ts:219-222) — a portability wart (survives only because projects aren't moved; restore re-validates containment, projectService.ts:802-813). `pages.hash` = sha256 of file bytes, computed once at import (`hashFile`, projectService.ts:828-830; importService.ts:203) and used **only** for duplicate detection (importService.ts:182-208) — never re-verified, never used for anchoring ("pages.hash exists UNUSED", data-flow.md:62).
- Backup/restore: `backup()` walks the entire project dir **except `backups/`** (projectService.ts:705-707) with a 64MB-per-file cap (:701) and POSIX `'/'` archive keys (:695-702); `restore()` validates zenith.db (quick_check + required tables + `original_path` containment) before writing (projectService.ts:715-749, 769-826). **Any new subtree (e.g. `assets/`) is automatically covered by backup/restore with zero extra code** — a strong argument for keeping new artifacts inside the project dir.
- Migration runner **EXISTS** (S5-007 resolved): `PROJECT_MIGRATIONS` chain `[{to:2,sql:[]}]` executed transactionally with `user_version` stamping (database.ts:83-100), invoked from `openProjectDb` (:73); new tables need only `CREATE TABLE IF NOT EXISTS` in `PROJECT_SCHEMA` + a `{to:3,sql:[]}` stamp (ADD COLUMN NOT NULL needs a default — database.ts:80-81 comment).

### 1.5 Originals immutability enforcement (NFR-T5-001 — holds today)

Writers of `originals/`: only import `copyFileSync` (importService.ts:210). No IPC channel writes `pages.original_path` (write-side blocked; confirmed by Phase-03 census, current-defects.md:16). Read-side containment (`isPathInside`, realpath-based, containment.ts:15-44) is applied at exactly two sites: export (`ipc.ts:561-563`) and restore-validation (projectService.ts:809). AI-egress reads remain **uncontained** at runtime.ts:246 (detection), :455 (inpainting), zenithAgent.ts:179, and provider-side `sharp(img.path)` at openaiCompat.ts:218 (per registry S5-002, current-defects.md:15-17). File-naming in `originals/` is order-prefixed (`0001-name.png`) and never rewritten.

### 1.6 Export chain (S5-008 + auto-accept S5-014)

- Only export caller hardcodes `includeCleanLayer: true` (store.ts:501); main side resolves `cleanPath = join(dirname(originalPath),'..','..','work','clean',<pageId>.png)` and uses it **iff `existsSync`** (ipc.ts:566-571) — file existence is the accidental "accept gate" (**S5-014 auto-accept by construction**).
- `composite()` (exportService.ts:252-265): `base = cleanBuffer ?? originalBuffer` (:253), takes w/h from the **base's** metadata (:255-257) and composites text overlays at that size — **no dims-vs-original check**; a provider-returned resized image silently misaligns every overlay (**S5-008**, current-defects.md:39-41). PSD path (:323-371): canvas dims from **original** metadata (:326-327) while clean layer is composited from the clean PNG (:349) — latent mismatch. `imageService.decodeMeta` (imageService.ts:10-13) is **orphaned** (zero callers in src/ or tests) — the ready-made dims probe is dark.
- Renderer cannot display any of this: `${pageId}:clean` layer has bbox NULL and layers without bbox render nothing (TextLayerEditable.tsx:949-952 `if (!bbox) return null`); the editor canvas shows the original `<img>` only (EditorWorkspace.tsx:217-224).

### 1.7 Registry entries relevant to this task (verified verbatim)

- **S5-005** (current-defects.md:27-29): "Derived-artifact persistence missing" — overwrite at runtime.ts:469-473, sole DB trace = layers row, mask raster discarded at engineDispatch.ts:226-231, masks polygon-JSON only, renderer never displays clean.
- **S5-008** (:39-41): dimension guards absent on clean/export chain; `composite` :252-264, PSD :326-355, provider return :467, sequential region loop compounds (next polygon in ORIGINAL-page px — confirmed at runtime.ts:455: input switches to cleanBuffer but region polygons stay original-px).
- **S5-010** (:47-49): synthetic 24-vertex polygons since Stage-4 P13 (`deriveDetectionPolygon`, maskOps.ts:528-539); polygon lifecycle CASE nulls polygon on bbox edits (projectService.ts:452-465); provider region IDs positional/unstable (openaiCompat.ts:195).
- Adjacent: S5-002 egress containment, S5-004 mask polarity, S5-009 cleanup outside undo, S5-011 unvalidated mask dims, S5-017 api_usage project-DB dead, S5-019 empty mask base, S5-022 cost gaps.
- Requirements grounding (requirements-freeze.md): FR-T5-005 (:50), FR-T5-006 (:51), FR-T5-007 (:54), FR-T5-009 (:54 no auto-accept), FR-T5-013 (:58 — input hash + provider + params + outputs + cost + timestamps; history never destroyed), FR-T5-014 (:59), NFR-T5-001 (:65 originals absolutely preserved).

## §2 PROPOSED ARTIFACT/MASK PERSISTENCE DESIGN

### 2.1 On-disk layout (all inside `<projDir>` — inherits backup/restore for free)

```
<projDir>/
  originals/<chapterId>/…                    (untouched — sole writer stays importService)
  assets/
    masks/<pageId>/<maskDocumentId>/v1.png … vN.png      (+ vN.strokes.json, optional)
    cleanup/
      candidates/<jobId>/<pageId>.png          (+ <pageId>.mask.png — union mask actually sent)
      accepted/<pageId>/<artifactId>.png       (+ <artifactId>.mask.png)
  work/…                                      (scratch only — import-tmp, export; NEVER durable truth)
```

[CENTRAL ADJUDICATION: adopted with one layout change — mask rasters live at `assets/masks/<maskDocumentId>/v<n>.png` (document-keyed, not page-keyed) and no sidecar files this phase; the page linkage lives in DB rows.]

- `assets/masks/**` = **append-only version files, never rewritten, never deleted while referenced**. `v<n>.png` is the canonical Zenith encoding: RGBA, white RGB, `alpha=255` repaint (maskOps.ts:295-307) — polarity conversion stays adapter-side (S5-004 remains Phase-06 scope).
- `candidates/<jobId>/` — jobId is unique per attempt (runtime.ts:191-193), so **one directory per run, one candidate set per (jobId,pageId), never overwritten**: write to `<pageId>.png.tmp` then `renameSync`; if target exists → throw `CANDIDATE_EXISTS` (loud idempotency violation, never silent overwrite).
- `accepted/<pageId>/<artifactId>.png` — accept = **copy** candidate to a fresh artifactId file (copy-on-write pointer). Accepted files are immutable; a later accept of a different candidate creates a NEW artifactId and sets `superseded_by` on the old row — old file retained.
- All writes go through one `AssetStore` helper enforcing: rel-path validation (grammar identical to `safeEntryName` minus extension rules, importService.ts:48-62: no `..`, no `\`, no leading `/`, no drive letters) + `isPathInside(projDir, resolved)` on **write and read** (containment.ts:15-44) — the new artifact read path is contained by construction, and Phase-06 adapters can source inpaint input from the store instead of raw `originalPath` (helps close S5-002).

### 2.2 DB schema (extend `PROJECT_SCHEMA` + `PROJECT_MIGRATIONS` v3; never Base64, never absolute)

[Merged with E01's six-table DDL by the Main Agent into the landed v3 schema — E04's distinctive contributions adopted: `source_image_hash`/`source_width`/`source_height` + `UNIQUE(document_id, version)` on mask_versions; `superseded_by` + the partial unique live-accepted index on cleanup_artifacts; relative-POSIX-path grammar enforced at store level. E04's original 3-table sketch (mask_documents / mask_versions / cleanup_artifacts with raster_rel_path on versions) superseded by the normalized six-table design.]

- **Every asset row = rel_path + sha256 + width + height + mime + source_image_hash** (FR-T5-013's "input hash + provider + params + outputs + cost + timestamps"). Paths are POSIX-relative; a mirror test enforces `^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$` and rejects `..`/`\`/absolute — directly serving S5-002 containment and portability (unlike legacy `pages.original_path`, which stays absolute — do not replicate its wart; fixing it is a separate flagged item).
- Existing `masks` table stays untouched for compatibility (polygon consumers: `getMasks` → `ipc.ts:280`); mask_documents is the new truth; `masks` becomes a legacy index, deprecated at Phase-07 UI rewiring. Rationale: `masks.polygon` is NOT NULL and lossy (brush→2 points, engineDispatch.ts:272-273) — retrofitting columns would silently bless bad data.
- `imageVersion` anchoring: today a page has exactly one immutable original, so `source_image_hash = pages.hash` **is** the image version. When (if) page-replacement lands, add `image_versions` and point rows at it — the columns are already forward-compatible.

### 2.3 MaskDocument / MaskAsset / MaskVersion semantics

- **MaskVersion captures**: raster file (source-pixel space, dims == source dims, canonical alpha=255=repaint) + `source_image_hash` + source dims + geometry provenance (`strokes_json`) + `base_version_id` chain + actor/timestamp + painted_px + sha256.
- **Version chain**: edits are `load current raster → pngToRgba → MaskBuffer → applyStrokes → maskToPng → write v(n+1).png → insert row → advance current_version_id`. Fixes **S5-019** (engineDispatch.ts:226 must load, not `createMask` fresh). Undo = pointer rollback (history row with inverse `{prevVersionId}`); files are never deleted while referenced — "history never destroyed" (FR-T5-013).
- **Zoom/pan/resize stability (FR-T5-006)**: mask geometry and raster live exclusively in **source-image pixel space**; renderer converts display↔source through the single zoom factor (the existing pattern at EditorWorkspace.tsx:212-213/220-221). Zoom/pan are pure view transforms — no effect on stored data. **Image** resize/replacement = new `source_image_hash` → load-time check `row.source_image_hash !== pages.hash` marks the mask STALE (surfaced, never silently misaligned); re-anchor = explicit resample producing v(n+1) chained to the new hash, original version retained. Provider inputs are rasterized from source space only (never UI coordinates). [Landed THIS phase as MaskSpec in contracts/cleaning.ts per the consolidated spec.]
- **Artifact lifecycle**: PENDING row inserted *before* `gateway.call` → **RUNNING** → provider returns → validate (decode, `dims === source dims`, format, non-blank) → mismatch ⇒ **FAILED** `WRONG_DIMS` (**closes S5-008 at ingest**) → **CANDIDATE**: write file tmp+rename, sha256, row update; `mask_version_ids` records exactly which mask versions produced it → **REVIEW_REQUIRED** → **ACCEPTED**: copy to `accepted/<pageId>/<artifactId>.png` (write-once), supersede prior accepted. Export resolution changes from `existsSync(work/clean)` to "latest non-superseded **accepted** artifact" — **removes auto-accept S5-014**; zero accepted ⇒ export falls back to original. [Runtime/export rewiring deferred to the engine phases per plan — substrate + tests landed this phase.]
- → **REJECTED**: **retain** (decision + justification): (a) paid-inference evidence — cost disputes and the FR-T5-015 no-double-spend audit need the artifact that was paid for; (b) rejected-vs-accepted pairs ARE the QC record FR-T5-014 reviews; (c) re-review without re-payment. Retention is bounded: GC evicts oldest rejected per (page_id) beyond `maxRejectedPerPage` (default 10) and rejected older than 30d not referenced by an open review; every eviction logs a `job_event`. GC **never** touches accepted, current-candidate, or referenced-mask files. [GC deferred — documented limitation.]
- **Original-region restore** (FR-T5-014): accepted artifact + its recorded mask versions (exact source dims) → sharp `extract` the region from `originals/` and `composite` over a copy of the accepted PNG → writes a NEW accepted artifactId; original and prior accepted files untouched. This is precisely why mask rasters must persist — polygon approximations (2 points per brush!) cannot reconstruct regions.
- **Crash recovery**: startup reconciliation marks PENDING/RUNNING rows with no live job as FAILED + job_event. File-without-row or row-without-file = orphan, swept by GC scan. [Deferred to the persistence/recovery phase per plan.]
- **Undo integration**: accept/reject/restore each write a `history` row with metadata-only inverse — reversibility without file mutation. [Type-level this phase — CleanupHistoryEntry.]

### 2.5 Persistence-test invariants (the contract Phase-05 tests must assert)

1. **Originals untouched through EVERY op** (NFR-T5-001): sha256 of every file under `originals/` unchanged across: mask-stroke apply, mask version chain edits, full cleanup run, failure-injected run, candidate write, accept, reject, region-restore, GC, migration v2→v3, backup+restore round-trip.
2. **Accepted immutable**: sha256 of accepted file identical across subsequent runs, re-accept (new file appears instead), reject-after-accept attempts, exports, backup/restore. Partial unique index guarantees ≤1 live accepted per (page_id,kind).
3. **Candidate per runId never overwritten**: two runs (distinct jobIds) ⇒ 2 files + 2 rows; same-jobId re-write attempt ⇒ `CANDIDATE_EXISTS` thrown, file bytes unchanged.
4. **No absolute paths / no Base64 / containment**: regex on every `*_rel_path`; resolved path passes `isPathInside` on write AND read; scan: no `data:` prefix / oversized TEXT in new columns.
5. **Anchoring**: every mask_version row `width/height == source dims` at creation; load with `pages.hash ≠ source_image_hash` ⇒ STALE flag, never silent use.
6. **Edit continuity (S5-019 regression)**: stroke batch 2's raster contains batch 1's pixels; v1 file bytes unchanged after v2 exists; `current_version_id` = max version; chain acyclic.
7. **Export gate**: export uses accepted-only; with zero accepted, output uses original and `work/clean` is ignored.
8. **Dims validation (S5-008)**: injected fake provider returning wrong-size image ⇒ artifact FAILED `WRONG_DIMS`, no file lands in candidates, export unaffected.
9. **Portability**: copy project dir to new root and open ⇒ all masks/artifacts resolve via rel_path.
10. **GC safety**: GC deletes only evictable rejected; accepted/candidate/mask-version files survive; evictions auditable in job_events.

[CENTRAL ADJUDICATION on test scope: invariants 1/2/3/4 landed as tests this phase (roundtrip + migration files); 5-10 are substrate-level guarantees whose runtime enforcement lands with the engine/GC phases — documented as limitations in cleanup-data-model.md §8.]

## §3 RISKS & OPEN QUESTIONS

1. **Disk growth**: page-level PNG per run × pages × runs; 64MB/file backup cap is safe for masks/candidates, but candidate volume needs the GC + dedup-by-(source_image_hash, provider, params, mask_version_ids) cache hit (re-run with identical inputs ⇒ reuse candidate, no re-pay — FR-T5-013 "cache rebuildable").
2. **Region vs page granularity**: current runtime yields a page-level composite (runtime.ts:429/467); FR-T5-005's Region/Intent model suggests region-level artifacts. Proposal persists page-level candidates + mask-version references now; region-level artifacts deferred to redrawing tiers (FR-T5-003) where `planInpaintTiles` (maskOps.ts:390-417) region crops are natural. **Open question for the panel**: is page-level acceptance sufficient for Phase 05 review UX? [ADJUDICATED: page-level now, region_ids recorded on the job; region-level artifacts are the engine phases' concern.]
3. **Mock-only evidence**: dims==source always true today (identity provider, mock.ts:61-62) — invariant 8 is only testable with injected fake providers; live-provider confirmation waits for Phase 09/10 probes.
4. **Crash window ordering**: file-first/row-second (orphan sweepable both ways) chosen over row-first; requires the startup scan. Alternative (SQLite transaction around file+row) doesn't span fs — accepted trade-off, must be documented.
5. **`masks` vs `mask_documents` duplication window**: two sources of mask truth during Phases 05-07; mitigated by writing polygon approximations to BOTH only if a consumer needs them — recommend freezing `masks` writes to the agent path only until Phase-07 rewiring.
6. **Absolute `pages.original_path` legacy** (schema.ts:21): new tables avoid the pattern, but export still reads originals via it (ipc.ts:570); a later migration to rel-path + open-time resolution is desirable but touches restore-validation (projectService.ts:802-813) — recommend separate defect entry, not Phase-05 scope.
7. **Sequential-composite corruption** (S5-008 sub-point): region loop feeds cleanBuffer back with original-px polygons (runtime.ts:455 vs :461-463) — the artifact store records the union mask actually sent, but fixing the loop itself (per-region crop/composite against the accepted base) belongs to the Phase-06 adapter/engine redesign; flagged as overlap with E01/E06.
8. **Cost columns vs S5-017**: `cleanup_artifacts.cost_usd` duplicates usage-ledger data while project-DB `api_usage` stays dead; reconciliation is Phase-18 scope — artifact rows should record only run-scoped cost, not attempt to be the ledger.
9. **ID determinism**: candidate row id `${jobId}:${pageId}` is deterministic (good for idempotency tests) but collides if a future orchestrator ever re-processes a page within one job — the write-once file guard makes any such attempt loud, which is the desired failure mode. [ADJUDICATED: E01's newId('cart') opaque ids landed instead; the write-once guard carries the idempotency duty.]

---

# P05-E05 — TEST-SUBSTRATE FORENSICS + PHASE-05 TEST PLAN

Repo: `/home/z/my-project/fresh-clone-s5p05` · branch `stage-5/ai-cleaning-redrawing` @ `a6e775c` · worktree clean.

## §1 FINDINGS

### 1.1 Test substrate & runner
- **vitest.config.ts:15** `include: ['tests/**/*.test.{ts,tsx}']`; **:17** testTimeout 30000; **:18** hookTimeout 90000; **:21** `pool: 'threads'`; **:22** `fileParallelism: false` (serial files — better-sqlite3 native module proven stable in threads by 11 integration files). Aliases **:9-11**: `@shared`/`@main`/`@renderer`. Environment `node`.
- **package.json:15** `"test": "vitest run"` — the 102/1396 count comes from this output. Verified **102** tracked test files via `git ls-files` (83 `tests/unit/` + 11 `tests/integration/` + 8 `tests/ui/`). The **1 skip** is exactly `tests/unit/kashida-justify.test.ts:560` (`it.skip`) — zero `.only/.todo` anywhere in `tests/`.
- **Deps available to tests without any package.json change**: `better-sqlite3 ^13.0.3` + `sharp ^0.35.5`. Stage-5 Phase-01 binding condition "no package.json/deps changes" is **lifted for Phase 05+** — but Phase 05 needs **no** new deps.
- **CI**: `.github/workflows/ci.yml` + `windows-build.yml:24-27` run `npm run typecheck` + `npm run build` + `npm test` on both OSes — new tests must be Windows-safe (the wal-crash precedent at `tests/integration/persistence-soundness.test.ts:215-219` shows the platform-aware pattern).
- **Typecheck of tests**: `tsconfig.node.json:25` includes `tests/unit/**/*.ts` + `tests/integration/**/*.ts` (NOT `tests/ui` — that's `tsconfig.web.json:24`). Strict flags bite: `strict`, `noUncheckedIndexedAccess` (needs `!` on indexing), `noUnusedLocals`/`noUnusedParameters`, `isolatedModules` (type-only imports MUST be `import type`).

### 1.2 The two canonical patterns the phase must copy
- **Schema mirror** — `tests/unit/schema-mirror.test.ts:7-23`: reads `src/main/db/schema.sql` via `join(process.cwd(),...)`, normalizes CRLF+trim, asserts full-string equality **and** DDL-line-array `toEqual`. **Any new v3 DDL is auto-covered; the file needs zero changes** as long as both sources are edited in lockstep.
- **Project round-trip** — `tests/integration/project-roundtrip.test.ts:9-79`: `makeContext()` → `makeProjectWithPages` → `openProject` → mutate → `db.close()` → `saveProject` → **reopen** → deep assertions → originals intact. `finally { reopened.db.close() }` discipline throughout.
- **Helper substrate** — `tests/helpers/context.ts:20-25` `makeContext()` = `mkdtempSync` + `openAppDb` + `new ProjectService`; **:27-49** `makeProjectWithPages` writes `generateSamplePage(600,900,seed)` PNGs, imports via real `ImportService.importFolder`.
- **Migration precedent (v1→v2)** — `tests/integration/font-profiles.test.ts:90-132`: builds old DB **by hand**, stamps old `user_version`, opens via `openProjectDb`, asserts version + data preserved + **reopen idempotent**. Fresh-DB stamping variant at :134-145.
- **user_version downgrade precedent + LANDMINE** — `tests/integration/persistence-soundness.test.ts:401-421`: stamps `user_version` 2→1 via raw connection, reopens, asserts version + byte-identical data. **Its own comment :402-405 warns: "if the chain grows with DDL migrations the naive downgrade is no longer safe — deliberately disable this assertion as a guard"** — adding `{to:3, sql:[DDL]}` makes fresh DBs stamp v3, so **:410 and :421 will FAIL** and must be updated in the same Phase-05 commit.
- **Migration runner reality (S5-007 refuted)** — Phase 05 = **extend** the array, not build a runner.

### 1.3 Style/strictness conventions
- **File naming**: kebab-case `<subject>.test.ts`, subsystem/phase prefixes. **describe/it**: top `describe` per concern (often Arabic titles); `it` titles carry an **English test-id prefix + colon**. Long explanatory header comments citing phase/acceptance-row/ADR.
- **Assertion strictness**: deep `toEqual`, exact key-shape checks, exported-constant equality, `toBeCloseTo` for floats, negative controls proving the scanner itself. `noUncheckedIndexedAccess` → `arr[0]!`.
- **Fixtures**: JSON fixture files with `valid[]`/`invalid[]{id,expectedCodes}` via `__dirname`; temp state via `mkdtempSync(tmpdir())`. `*.db` gitignored.
- **Synthetic PNGs — two exact patterns**: (a) `generateSamplePage(w,h,seed)` deterministic sharp SVG→PNG via `makeProjectWithPages`; (b) `maskToPng(m)` then `sharp(Buffer.from(png)).metadata()` dims check (l2-mask-ops.test.ts:168-179). Pure `Uint8Array` RGBA images built by loops.
- **No-network discipline**: zero unstubbed fetch/http in tests; persistence tests construct **no gateway at all**.
- **Determinism discipline**: explicit fixed `ts` constants where order is compared; `await sleep(5)` for strict ordering; `Date.now()` only where never asserted.
- **ESLint bite list** (eslint.config.js:8-13): `no-unused-vars: error` — unused import/var = **ERROR**; `no-explicit-any: warn` — sole source of the 213-warning baseline; prefer typed casts to add **zero** new warnings; `no-require-imports` (error); `no-console: off`.
- **Raw-DB scanning precedent** (no-base64 invariant): raw `new Database(dbFile)` + `finally { raw.close() }` (persistence-soundness.test.ts:101-112). `db.pragma('foreign_keys = OFF')` to synthesize orphans (:139).

### 1.4 The 6 gates (scripts/p16-gates/, run by all-gates.sh:15-22, each via `npx tsx` :27, exit 0 ⇒ ALL-GATES-OK 6/6)
- **FROZEN**: scope = `src/main/services/typesetting/` + `src/shared/typesetting/` ONLY (gate-lib.ts:37-41). `src/main/services/editor/maskOps.ts` is **outside** the freeze.
- **DEPS**: literal git pin over **5 domain files** (`src/shared/domain/{types,digits,unicode,validation}.ts`, `src/shared/editor/ballon.ts`, gate-lib.ts:82-88) — worktree rows + `git diff --quiet 0db1552..HEAD`; BFS closure from `src/shared/domain/*.ts` must stay inside `@shared`; **it does NOT check package.json/lock**.
- **CHANNELS**: pins `pipeline/runtime.ts` + `exportService.ts` bit-strict; if any bridge file (`contracts/ipc.ts`, `main/ipc.ts`, `main/preload.ts`) is touched, every expected channel must be registered in all three.
- **AGENT**: pins `src/main/services/agent/` + `editor/engineDispatch.ts`.
- **V8-ZERO-SHIFT**: source sha256 composite over files listed by `git ls-tree` **at the baseline commit** restricted to frozen+DEPS+`tests/fixtures/typography-corpus/corpus.json` — files added elsewhere after baseline are **invisible**; behavior digest over the 116-entry corpus == pin; additions pin for the 2 channel files.
- **DETERMINISM**: cross-process corpus digest ×2 bit-identical; **the wing ×2**: `vitest run tests/unit/typography-corpus.test.ts tests/unit/bidi-l2-invariant.test.ts tests/integration/text-layout-channel.test.ts --reporter=json` twice, JSON normalized, **bit-compare**. New test files are **not** in the wing ⇒ not hashed.

### 1.5 Frozen requirement under test (Phase 05 = acceptance-matrix row 4)
- `docs/stage-05/acceptance-matrix.md:13` — row 4: "Cleanup data model + contracts sound | schema review + persistence round-trip tests | `architecture/cleanup-data-model.md`, `architecture/cleanup-contracts.md`".
- `docs/stage-05/requirements-freeze.md:50` **FR-T5-005**: entities + statuses **PENDING→READY→RUNNING→CANDIDATE→REVIEW_REQUIRED→ACCEPTED/REJECTED/FAILED/CANCELLED**; **no Base64 image blobs in SQLite**; schema migration via the existing runner. Supporting: NFR-T5-001; `test-baseline.md:34` records "no artifact persistence round-trips" as a baseline gap Phase 05 closes.
- Current artifact behavior to be superseded: `runtime.ts:469-479` — clean PNG overwritten at `work/clean/{pageId}.png` + ephemeral layer `${pageId}:clean` (the S5-005 defect).
- Originals-hash substrate: `hashFile` = sha256 hex (`projectService.ts:828-829`), stored in `pages.hash` (schema.ts:24).

## §2 PHASE-05 TEST PLAN (new files, following discovered conventions)

[Full describe/it trees as specified — landed by E10 as: tests/unit/cleaning-model.test.ts (11 tests: frozen 9-status list, frozen transition map, 9×9 matrix with 14 edges + no dupes, terminal/guard checks, per-validator negatives with exact codes), tests/unit/cleaning-contracts.test.ts (4 tests: source-import freeze, MaskSemantics 5-literal set, isProviderAvailable truth table over all 9 axes, error-codes ⊆ 12 AiErrorCode literals), tests/unit/cleanup-schema.test.ts (2 tests: v3 stamp + 6 tables + exact ordered column freeze + zero BLOB + FK check clean + partial index live + 13 DDL statements double-exec; PROJECT_MIGRATIONS parsed from source text per E10 deviation), tests/integration/cleanup-persistence-roundtrip.test.ts (1 dense acceptance case: real mask raster via createMask/stampRect/maskToPng at 600×900, full status chain, artifact + ACCEPTED review, close→saveProject→reopen JSON-equal readCleanupState, accepted-file sha256 ≡ row sha256, originals byte-identical, no-base64 raw scan with controls, ILLEGAL_TRANSITION + CANDIDATE_EXISTS negatives, supersede chain), tests/integration/cleanup-migration.test.ts (4 tests: v2→3 via exec-then-DROP simulation, v1→3, fresh→3, future-99 preserved).]

**Mandatory companion edit (same commit)**: `persistence-soundness.test.ts:410,421` `toBe(2)`→`toBe(3)` + guard comment honored (landed: one Arabic line documenting that idempotent `IF NOT EXISTS` DDL keeps the naive downgrade safe by design); `font-profiles.test.ts:112/:126/:141` (`2`→`3` + title/comment accuracy); `p20-regressions.test.ts` (landed: stamps **99**, asserts stays **99** — future-version semantics, stronger PL3-091).

**Synthetic-PNG recipe (copied exactly)**: page images via `generateSamplePage` through `makeProjectWithPages`; mask rasters via `createMask(w,h)` + `stampRect` + `await maskToPng(m)`. In-test generation only — zero new committed binaries → zero v8-shift surface.

## §3 GATE-SAFETY ANALYSIS

| Gate | Exposure | Avoidance |
|---|---|---|
| FROZEN | **None** unless `src/**/typesetting/**` touched | Phase 05 touches `db/`, `contracts/`, new `services/cleaning/` — all outside FROZEN_PATHS. Never import from typesetting in new cleanup code. |
| DEPS | Low | Don't edit the 5 pinned domain files; don't add imports INTO them. New `contracts/cleaning.ts` importing FROM domain is safe. |
| CHANNELS | Medium **iff** bridge touched | Phase 05 adds **zero** IPC channels. Don't touch `runtime.ts`/`exportService.ts`/bridge files. |
| AGENT | None | Don't touch `services/agent/**` or `engineDispatch.ts`. |
| V8-ZERO-SHIFT | None for new files | Baseline `git ls-tree` pin — new paths invisible. **Do NOT touch `tests/fixtures/typography-corpus/corpus.json`** or the 2 additions-pinned channel files. |
| DETERMINISM | **Indirect only** | Wing is fixed 3 files; new tests aren't hashed. Real risks: CI flakiness (fixed `ts` constants), **never add `.skip/.only/.todo`**, write every test re-run-identical. |
| Typecheck/lint/test gates | Direct | Zero `no-unused-vars` errors; typed row casts (+0 warnings vs 213); `import type`; `arr[0]!`; try/finally-close; Windows-safe paths. |
| Process discipline | — | Re-run ALL-GATES-OK **over the committed head** (P19 lesson); lint baseline 0/213 and test-count ledger quoted exactly in the phase report. |

## §4 RISKS & OPEN QUESTIONS

1. **Coordinated breakage (highest)**: `persistence-soundness.test.ts:410/:421` hard-codes `user_version === 2` — the file's own guard comment anticipated exactly this. [Handled in the same phase commit — E10.]
2. **Table/column names unfrozen** pending the row-4 evidence doc. [Resolved by the consolidated spec + cleanup-schema.test.ts exact column freeze.]
3. **CHECK constraints vs app-level validation**: house convention is app-level validation + mirror test. Kept app-level.
4. **Where artifacts live on disk**: [ADJUDICATED: `assets/` subtree — backup/restore covers it automatically.]
5. **Who writes cleanup history** (S5-009): [Deferred — documented limitation in the data-model doc.]
6. **Service API shape**: [Landed as cleanupStore.ts with db-first signatures.]
7. **Crash-recovery scope**: row 21 is a later phase; SIGKILL case optional/stretch.
8. **`newId()` nondeterminism**: round-trip comparisons read IDs from the created rows (before/after-same-reader pattern).
9. **Fixture strategy**: in-test PNG generation (zero new committed binaries).

**Bottom line**: substrate fully prepared — better-sqlite3 + sharp already test-available, migration and round-trip precedents directly cloneable, all six gates blind to new files outside pinned paths, and the single hard coupling is the `user_version === 2` assertion pair that must move with the v3 migration in the same commit.

---

# P05-E06 — wave 2 IMPLEMENTATION: model + validation (report verbatim)

## Deliverables

| File | Lines |
|---|---|
| `src/shared/cleaning/model.ts` | 252 |
| `src/shared/cleaning/validation.ts` | 633 |

Only these two files created (git status shows `?? src/shared/cleaning/`; the `M src/main/db/*` entries were pre-existing working-tree state — untouched by me). No commits, no other edits.

## Verification (exact outputs)

1. **`npx tsc --noEmit`** → no output, **exit 0**. (Root tsconfig is solution-style/empty, so I also ran `npx tsc --noEmit -p tsconfig.web.json` — which includes `src/shared/**/*.ts` — and `-p tsconfig.node.json`: both **exit 0**, zero errors; baseline was clean before my files too.)
2. **`npx eslint src/shared/cleaning/model.ts src/shared/cleaning/validation.ts`** → no output, **exit 0 — 0 errors, 0 warnings**. (The stderr `MODULE_TYPELESS_PACKAGE_JSON` line is pre-existing Node infra noise emitted for any eslint run in this repo, not a lint finding.)
3. Extra: an 85-assertion functional smoke test (bundled via esbuild from /tmp, repo untouched) — **85/85 passed**: transitions ×2/illegal, data-URI/absolute/drive/backslash/traversal/1025-char paths, bbox eps=1 edge acceptance, degenerate & out-of-bounds polygons, CW/CCW shoelace, job scope/regions/prevStatus transition, idempotency 3-segment, actor/kind literals, history payload-function rejection, `structuredClone` round-trip.

## Deviations / interpretations (spec was frozen; these fill gaps it left open)

- **Model**: transcribed verbatim; the three predicate bodies implemented exactly per the spec's inline notes (`hasOwnProperty.call` membership; `?.includes === true`; `length === 0`).
- **No dedicated codes in the frozen 41-code union** → mapped as follows (documented in code comments): history `kind` not starting `cleanup:` → **NOT_CLONABLE** (only true spec gap — no command-kind code exists); `usage.segments` → **LATENCY_INVALID**; `dimsMatch` non-boolean → **IMAGE_DIMS_INVALID**; `strokes` non-array → **NOT_CLONABLE**; `review.issues` non-array → **ISSUE_KIND_INVALID**; non-array `regions` → **REGIONS_EMPTY_FOR_SCOPE**.
- **Return shapes mirror domain/validation.ts**: leaf guards return `CleanupValidationIssue[]`; entity validators return `CleanupValidated<T>` (spec pins only `validateCleanupJob`). All params are `unknown` (incl. `prevStatus`) so any call site — cast or not — compiles.
- **Flat aggregation** of nested leaf issues (unprefixed fields, `validateTextBlock` precedent). **bbox bounds use eps=1 on both edges; polygon vertices strict `[0..W]×[0..H]`** (spec attaches "with eps" to bbox only). Polygon vertex = array with ≥2 finite entries (model types points as `number[]`); shoelace uses |area|.
- History entry checks are bullet-literal (kind prefix, payload/inverse object & non-null, ts positive integer → `TIMESTAMP_INVALID`) — no id/actor checks there. Versions: finite ≥0 (integer ≥1 for MaskVersion, spec-explicit); dims positive ints.
- Literal sets (incl. the 8 RegionType literals read from `domain/types.ts`) hardcopied locally — imports restricted to `./model` per spec. One sanctioned non-null assertion (`verts[verts.length - 1]!`, after length ≥3 verified); zero `any`, zero console.
- Note: idempotency key enforced as **exactly 3 colon-separated non-empty segments** per the validation bullet — this is authoritative even though the model comment's format `${runId}:${pageId}:${regionId|'-'}` with a composite (colon-bearing) regionId would yield 4; callers must use the short region id or `-`.

---

# P05-E07 — wave 2 IMPLEMENTATION: schema v3 + migration (report verbatim)

## Diffs (3 files, +234 lines, nothing else touched, no commits)

**1. `src/main/db/schema.ts`** — appended inside `PROJECT_SCHEMA` after the `api_usage` table: 3-line Arabic `--` design-notes block (STAGE 05 / PHASE 05, FR-T5-005/006, no-BLOB, image_hash anchor, partial unique index) + the 6 `CREATE TABLE` (mask_documents, mask_assets, mask_versions, cleanup_jobs, cleanup_artifacts, cleanup_reviews) and 7 index statements, matching the file's existing indent/blank-line conventions. *Note: the comment is necessarily SQL `--` form inside the template literal (it's SQL text executed by `db.exec`; `//` would break both execution and mirror lockstep) — byte-identical in both files.*

**2. `src/main/db/schema.sql`** — appended the byte-identical text (file is LF — verified no CRLF — so LF appended), same `--` comment. Confirmed: after normalization, template and file are byte-identical (only pre-existing difference is the leading `\n` after the opening backtick, which the mirror test's `trim()` handles by design).

**3. `src/main/db/database.ts`** — (a) `PROJECT_MIGRATIONS` gained the v3 entry: the mandated 4-line Arabic comment + `{ to: 3, sql: [13 statements] }` in exact DDL order, each statement its own array element (single-line flattened — semantically identical SQL, since each must be one string; double-quoted TS strings used for statements containing SQL `'...'` literals, house pattern from `openaiCompat.ts`); (b) `db.pragma('foreign_keys = ON')` + the one-line P05 Arabic comment added immediately after `journal_mode = WAL` in `openProjectDb`.

## Verification outputs (in order)

1. **`npx tsc --noEmit`** → exit **0**.
2. **`npx vitest run tests/unit/schema-mirror.test.ts`** → `Test Files 1 passed (1), Tests 1 passed (1)` — lockstep proven.
3. **DDL sanity on fresh `:memory:` DB** (schema.sql execs cleanly): indexes = **7** exactly (`idx_mask_documents_page, idx_mask_assets_page, idx_mask_versions_doc, idx_cleanup_jobs_page, idx_cleanup_artifacts_page, idx_cleanup_artifacts_live_accepted, idx_cleanup_reviews_artifact`). The suggested LIKE query prints **7 tables, not 6** — deviation explained: `_` in `mask_%` is a single-char LIKE wildcard, so it also matches the **legacy `masks` table (pre-existing since v1)**. Exact-name listing confirms exactly the **6 new tables**.
4. **`npx eslint src/main/db/database.ts src/main/db/schema.ts`** → exit **0**, zero errors.

## Extra runtime proof (beyond mandate, artifacts in /tmp only, cleaned up)
- Legacy **v2 DB → openProjectDb → user_version=3**, foreign_keys=1, 6 tables + 7 indexes created; FK **cascade delete works** (page delete → 0 orphaned cleanup_jobs); **partial unique index rejects** a 2nd live `accepted` per (page_id, role); reopen idempotent at v3.
- Hardening case (v2 DB opened with pre-v3 baseline string): the migration's own 13 statements create all 6 tables + 7 indexes and stamp v3.

Full test suite intentionally NOT run (version-assert tests belong to E10); no test files touched; `git status` shows exactly the 3 modified files, nothing staged.

[CENTRAL NOTE: the partial index WHERE clause was later casing-corrected `'accepted'`→`'ACCEPTED'` by the Main Agent in all three files after E09 flagged the inert-index conflict — see cleanup-data-model.md §4.]

---

# P05-E08 — wave 3 IMPLEMENTATION: contracts/cleaning.ts (report verbatim)

**File created (only change; no git add/commit):** `src/shared/contracts/cleaning.ts` — **198 lines**.

**Verification (exact outputs):**
1. `npx tsc --noEmit` → **exit 0** (root tsconfig solution-style; also `tsc -p tsconfig.node.json --noEmit` and `tsc -p tsconfig.web.json --noEmit` → both **exit 0** — proves the file compiles against `cleaning/model.ts`, `contracts/ai.ts`, `domain/types.ts` under `noUncheckedIndexedAccess`).
2. `npx eslint src/shared/contracts/cleaning.ts` → **exit 0**; JSON formatter: `errors=0 warnings=0 messages=0`.
3. No test suite run; nothing else touched.

**Exact import lines used:**
```ts
import type { BBox, RegionType } from '../domain/types';
import type { AiCapability, AiErrorCode, ImageRef, ProviderCallContext } from './ai';
import type { CleanupIntent, CleanupMethod } from '../cleaning/model';
```
All 8 imported types consumed (satisfies `noUnusedLocals`); union member names verified against `model.ts` (`CleanupIntent` = text-removal/bubble-cleanup/background-restoration/manual-repair; `CleanupMethod` = traditional/cloud-inpainting/manual) — imported only, never redefined.

**`isProviderAvailable` body:** pure conjunction — all 9 `Axis` fields of `ProviderMetadata` (`endpoint, auth, input, output, errors, pricing, rateLimits, retention, windows`) each checked `status !== 'not-available'`; since `Axis` admits only `documented|measured|not-available`, this is exactly "all axes documented/measured". The 9 `Axis` fields encode the 10 documentation axes (V1 proves endpoint+auth; the *dims* axis lives inside `input`/`output`) — clarified in a 2-line JSDoc extension. Only function in the file; zero runtime deps.

**Spec deviations (2, comment-only — all field names/types verbatim):**
1. Mojibake repair: spec comment contained a corrupted token; rendered as `// إلزامي عند تعليق الدلالة على الإصدار — ارفض غير المثبت` (meaning preserved: version-pinning mandatory, reject unpinned).
2. Extended the `isProviderAvailable` JSDoc with the 9-fields↔10-axes mapping note (preempts reviewer confusion).

---

# P05-E09 — wave 3 IMPLEMENTATION: cleanupStore.ts (report verbatim)

## Deliverable
**`src/main/services/cleaning/cleanupStore.ts`** — 659 lines, the ONLY file created (nothing else touched, no git add/commit; HEAD still `a6e775c`).

## Verification (exact outputs)
- `npx tsc --noEmit` → **exit 0** (also ran the stricter `npx tsc -p tsconfig.node.json --noEmit` which actually type-checks `src/main` → **exit 0**)
- `npx eslint src/main/services/cleaning/cleanupStore.ts` → **exit 0 — 0 errors, 0 warnings** (JSON formatter count confirmed; no `any`, no `@shared` alias — relative imports only, `import type` for all types)
- **Smoke (`npx tsx /tmp/cleanup-store-smoke.ts`): 55/55 assertions PASSED, exit 0** — temp project DB via `openProjectDb(mkdtemp…/p.db, PROJECT_SCHEMA)`; chapter+page insert; full chain `insertCleanupJob → PENDING→READY→RUNNING→CANDIDATE→REVIEW_REQUIRED` (startedAt/endedAt stamping verified); `insertMaskDocument + insertMaskVersion` (real 1×1 PNG constant → `assets/masks/<doc>/v1.png`, tmp renamed away, `current_version_id` updated); `storeCleanupArtifact` (candidate on disk, POSIX-relative path, sha256 hex64); `recordCleanupReview ACCEPTED` by **'editor'** reviewer (accepted file under `accepted/<pageId>/<artifactId>.png`, bytes identical, job ACCEPTED); second accept → first `supersededBy = second.id`, second live; 17 negative paths all loud+coded (`ILLEGAL_TRANSITION:ACCEPTED>RUNNING`, `CANDIDATE_EXISTS`, `ACCEPTED_EXISTS` **with full transactional rollback** verified on artifact/review/job, `ILLEGAL_REVIEW_STATE:ACCEPTED`, `ARTIFACT_NOT_FOUND`, `MASK_VERSION_EXISTS`, `SCOPE_INVALID`, `ID_INVALID` for `'../evil'` pageId and `'bad/job'` jobId, `REGIONS_EMPTY_FOR_SCOPE`, `INTENT_KIND_INVALID`, `HASH_INVALID`, `VERSION_NEGATIVE`, `ACTOR_INVALID`, `DECISION_INVALID`, `PAGE_NOT_FOUND`); `readCleanupState` → close → reopen → **state byte-identical**.

## Deviations from the frozen spec (with reasons)
1. **Artifact status case conflict (spec self-inconsistency)**: spec SQL literals write `'accepted'`/`'rejected'` (lowercase, echoing the schema's partial index) but the frozen row union + DDL default `'CANDIDATE'` are uppercase. Resolved: **stored UPPERCASE** (row contract wins), all read-side comparisons case-insensitive (`UPPER(status)='ACCEPTED'`, filter `UPPER(status)=UPPER(?))`). Consequence flagged for the panel: the schema's partial unique index `WHERE status='accepted'` is inert under uppercase storage — the one-live-accepted invariant is enforced transactionally by the supersede UPDATE inside `recordCleanupReview`'s transaction instead. [RESOLVED by the Main Agent's central casing fix — the index WHERE is now `'ACCEPTED'` and proven ACTIVE; the store's UPPER() comparisons remain harmless.]
2. `insertCleanupJob` loads the page row first (throws `PAGE_NOT_FOUND:<id>` before the FK does) so the imageHash anchor is validated against the page's **real** width/height (no stub dims). No equality enforcement with `pages.hash` (not spec'd).
3. Added spec-unnamed loud codes: `MASK_VERSION_EXISTS:<doc>:<v>` (write-once guard before touching disk), `JOB_NOT_FOUND`, `MASK_DOCUMENT_NOT_FOUND`, `ARTIFACT_NOT_FOUND`; validation envelope is `INVALID_INPUT:CODE@field,…` using the frozen code union (local mirrors of the module-private `ID_RE`/`HASH_RE` charsets, documented).
4. `reviewer:'editor'` (spec union) is outside the shared `ACTORS=['user','agent']` table — substituted with neutral `'user'` for shared validation, stored verbatim; any garbage reviewer still throws `ACTOR_INVALID`.
5. Neutral stub constants where the row model doesn't carry shared-entity fields (regionType `'dialogue'`, intent `change:'create'`) — each documented in-file.
6. 659 lines vs the ~450 soft target: the frozen surface (6 row + 6 insert types, 6 raw mappers, 11 functions with full shared-validator wiring, Arabic house comments) — already compacted once (940→659) via row-first construction; further cuts would sacrifice the projectService house style.

Smoke script kept at `/tmp/cleanup-store-smoke.ts` (throwaway, outside the repo). Test suite NOT run, per instructions.

---

# P05-E10 — wave 4 TESTS (report verbatim)

## P05-E10 — Phase-05 tests: COMPLETE ✅

### Created files (5, total 956 lines)
| File | Lines | Tests |
|---|---|---|
| `tests/unit/cleaning-model.test.ts` | 237 | 11 — frozen 9-status list, frozen transition map, 9×9 matrix (14 edges, no dupes, `canTransition`≡table in every cell), terminal/guard checks (`'completed'`, `'__proto__'`, 42…), and per-validator ≥1 valid + ≥2–3 negative cases asserting exact issue codes (`STATUS_INVALID`, `TRANSITION_ILLEGAL`, `REGIONS_EMPTY_FOR_SCOPE`, `POLYGON_DEGENERATE`, `BBOX_OUT_OF_BOUNDS`, `PERSISTED_MASK_NOT_PAGE_SPACE`, `PATH_IS_DATA_URI`, `PATH_NOT_RELATIVE_POSIX`, `PATH_TRAVERSAL`, `IDEMPOTENCY_KEY_INVALID`, `DECISION_INVALID`, `SEVERITY_INVALID`, `NOT_CLONABLE`, `TIMESTAMP_INVALID`) |
| `tests/unit/cleaning-contracts.test.ts` | 169 | 4 — source-import freeze (exactly 3: `../domain/types`, `./ai`, `../cleaning/model`; none services/gateway), MaskSemantics 5-literal type-satisfying set, `isProviderAvailable` truth table over **all 9** axes (named endpoint+windows asserts included), error-axis codes ⊆ the 12 `AiErrorCode` literals (all 12 covered) |
| `tests/unit/cleanup-schema.test.ts` | 137 | 2 — v3 stamp, 6 tables, **exact ordered column freeze** via `PRAGMA table_info`, zero BLOB columns, clean `foreign_key_check`, partial unique index live in `sqlite_master` (`ACCEPTED` in sql); 13 v3 DDL statements exec'd **twice** on `:memory:` |
| `tests/integration/cleanup-persistence-roundtrip.test.ts` | 270 | 1 (acceptance row 4) — full lifecycle with a **real mask raster** (`createMask`/`stampRect`/`maskToPng` at 600×900), PENDING→…→REVIEW_REQUIRED chain, artifact + ACCEPTED review, close→`saveProject`→reopen with JSON-equal `readCleanupState`, accepted-file sha256 ≡ row sha256, **NFR-T5-001** originals byte-identical, **no-base64** raw-DB scan of all 6 tables (with positive/negative regex controls + non-empty-row guard), `/ILLEGAL_TRANSITION/` + `/CANDIDATE_EXISTS/` (bytes unchanged) negatives, supersede chain (`supersededBy` → new artifact) |
| `tests/integration/cleanup-migration.test.ts` | 143 | 4 — v2→3 (tables recreated, seed intact, store write works, reopen idempotent), v1→3, fresh→3, future 99 stays 99 (PL3-091) |

### Edited files (3, +14/−13)
1. **persistence-soundness.test.ts**: `toBe(2)`→`toBe(3)` ×2; updated the now-stale guard sentence + added the required one Arabic line: idempotent `IF NOT EXISTS` DDL keeps the naive downgrade-to-1 safe by design.
2. **font-profiles.test.ts**: 3 assertions `toBe(2)`→`toBe(3)`; title/comment `v2`→`v3` accuracy fixes (would otherwise be stale).
3. **p20-regressions.test.ts**: stamps **99**, asserts stays **99**, title/comments updated to future-version semantics.

### Verification (exact outputs)
1. `npx tsc --noEmit` → **exit 0**
2. `npx eslint <8 files>` → **0 errors, 7 warnings** — all pre-existing `as any` in font-profiles(:113,:127) & p20(:168,:170,:203,:204,:213); **0 warnings in the 5 new files** (0-new-warning budget met)
3. Unit batch → `Test Files 3 passed (3) / Tests 17 passed (17)`
4. Integration batch → `Test Files 5 passed (5) / Tests 35 passed (35)`
5. **FULL SUITE (headline): `Test Files 107 passed (107)` · `Tests 1417 passed | 1 skipped (1418)`** — 51.24s, exactly the 1 inherited kashida-justify skip (untouched)

### Deviations (2, with reasons)
- **`PROJECT_MIGRATIONS` is module-private** (not exported from `database.ts`), so the "13 statements" are extracted at runtime by parsing the `to: 3` `sql:` array from the source text — same shipped strings, frozen via `toHaveLength(13)`. One regex iteration was needed (lazy `\]` stopped inside `DEFAULT '[]'`; anchored to `\],\s*}`).
- The 3 "surgical" edits also refreshed 1-line stale titles/comments that literally said "v2"/"2" (otherwise factually wrong after the v3 chain); assertions changed exactly as specified.

### src-side bugs found: **none** — all 6 landed src files behaved exactly to spec (every coded negative path threw the specified error; migration idempotency, never-lower stamping, partial-index discipline all hold). No git add/commit; nothing written outside `tests/`.

---

*End of Phase-05 agent panel archive — 10 real subagents, 4 waves. Main-Agent central verification + adjudications logged in cleanup-data-model.md §7 and the ledger session-5 entry.*
