# STAGE 05 — CLEANUP DATA MODEL (PHASE 05 DELIVERABLE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Phase 05 · 2026-11-09 · Acceptance-matrix row 4: "Cleanup data model + contracts sound — schema review + persistence round-trip tests".
Produced by a 10-real-subagent panel (P05-E01..E10, verbatim archive `../agents/phase-05-reports.md`) with Main-Agent central verification, integration adjudications, and sole commit authority (owner directive recorded in the ledger session-5 entry).

---

## 1. Scope delivered this phase

| Layer | Artifact | Verification |
|---|---|---|
| Domain model (FR-T5-005) | `src/shared/cleaning/model.ts` (252 lines) | `tests/unit/cleaning-model.test.ts` — frozen status list, transition map, 9×9 legality matrix, validator negatives with exact issue codes |
| Validation invariants | `src/shared/cleaning/validation.ts` (633 lines) | same file — ≥1 valid + ≥2 negative cases per validator |
| Provider contracts (FR-T5-004) | `src/shared/contracts/cleaning.ts` (198 lines) | `tests/unit/cleaning-contracts.test.ts` — module independence, polarity set, `isProviderAvailable` truth table over all 9 axes, error-code subset check |
| Schema v3 + migration (FR-T5-005) | `src/main/db/schema.ts` + `schema.sql` (+105 lines each, byte-mirrored) + `database.ts` `PROJECT_MIGRATIONS {to:3}` (13 idempotent statements) + `foreign_keys = ON` pragma in `openProjectDb` | `tests/unit/cleanup-schema.test.ts` (exact column freeze, zero BLOB, FK check clean, partial index live, double-exec idempotency) + `tests/unit/schema-mirror.test.ts` (lockstep) + `tests/integration/cleanup-migration.test.ts` (v2→v3, v1→v3, fresh→v3, future-99 preserved) |
| Persistence store (S5-005 fix) | `src/main/services/cleaning/cleanupStore.ts` (659 lines) | `tests/integration/cleanup-persistence-roundtrip.test.ts` — full lifecycle + save/reopen deep-equal + originals-hash invariant + no-base64 raw scan + loud negative paths |

**Battery at landing (pre-commit, over the working tree):** typecheck 0/0 · ESLint 0 errors / 0 new warnings · **107 test files / 1417 passed + 1 inherited skip (1418)** — count moved from 102/1396 by +5 files/+21 tests.

## 2. The status machine (frozen verbatim from FR-T5-005)

`PENDING → READY → RUNNING → CANDIDATE → REVIEW_REQUIRED → ACCEPTED / REJECTED / FAILED / CANCELLED`

Legal transitions (`STATUS_TRANSITIONS`, `src/shared/cleaning/model.ts:19-25`):

| From | To |
|---|---|
| PENDING | READY, CANCELLED |
| READY | RUNNING, FAILED, CANCELLED |
| RUNNING | CANDIDATE, FAILED, CANCELLED |
| CANDIDATE | REVIEW_REQUIRED, FAILED, CANCELLED |
| REVIEW_REQUIRED | ACCEPTED, REJECTED, CANCELLED |
| ACCEPTED / REJECTED / FAILED / CANCELLED | — (terminal) |

Design rulings (Main-Agent adjudications of panel conflicts):
- **Uppercase-snake** joins the *code* family (`AiErrorCode`, `BubbleFlagCode`, `QcThreadCode`), not the lowercase job-status family — the frozen requirement text itself is uppercase.
- **Terminals are terminal.** Retry mints a NEW job — the orchestrator doctrine ("إعادة الخطوة تتم بتشغيل مهمة جديدة", runtime.ts:191-193). E05's proposed `FAILED→READY` resurrection edge was REJECTED.
- **`CANDIDATE→FAILED`** kept as the late dimension-guard escape hatch (primary dims guard runs before candidate creation; see contracts doc §4).
- **Acceptance only through REVIEW_REQUIRED** — `CANDIDATE→ACCEPTED` direct edge rejected (FR-T5-009 no-auto-accept). A full-auto mode must still write a synthetic review row to stay auditable.

## 3. Entities (FR-T5-005 checklist → implementation)

| Frozen entity | Type(s) | Persistence |
|---|---|---|
| CleanupJob | `CleanupJob` + `CleanupJobRow` | `cleanup_jobs` |
| Region | `RegionRef` (pageId + stable `${pageId}:${id}` + version + type snapshot + locked) | inline (JSON region_ids) |
| Intent | `CleanupIntentEntity` (`CleanupIntent` = text-removal / bubble-cleanup / background-restoration / manual-repair — 1:1 with frozen scope A/B/C/F) | `cleanup_jobs.intent` |
| MaskDocument | `MaskDocument` + row | `mask_documents` |
| MaskAsset | `MaskAsset` + row (immutable raster file: POSIX-relative path + sha256 + dims + bytes) | `mask_assets` |
| MaskVersion | `MaskVersion` + row (write-once version chain) | `mask_versions` |
| InpaintingRequest | `InpaintingRequestEntity` (model) + `CleaningInpaintRequest` (contracts) | `cleanup_jobs.request` JSON snapshot |
| Result | `InpaintingResultEntity` + `CleaningInpaintResult` | `cleanup_artifacts` (+ provider_meta) |
| Artifact | `Artifact` + `CleanupArtifactRow` | `cleanup_artifacts` |
| History | `CleanupHistoryEntry` (HistoryEntry narrowed to `cleanup:*` command kinds; CommandStack untouched — types only) | existing `history` table (integration deferred to the undo phase) |
| Review | `Review` + `CleanupReviewRow` | `cleanup_reviews` |
| ProviderMetadata | `ProviderMetadataRef` (model) + full 10-axis `ProviderMetadata` (contracts) | `cleanup_jobs.provider_meta` / `cleanup_artifacts.provider_meta` JSON |

## 4. Schema v3 — the six tables

DDL lives byte-identical in `src/main/db/schema.ts` (`PROJECT_SCHEMA`) and `src/main/db/schema.sql`; the migration entry `{ to: 3, sql: [13 statements] }` in `database.ts` re-plays the same DDL transactionally with the version stamp (defense-in-depth for DBs that skipped the baseline exec; on normal v2 DBs the baseline exec at openProjectDb:59 has already created the tables, so the migration's real duty is the truthful `user_version=3` stamp).

Conventions honored (E01 census of the 20 legacy tables): snake_case · TEXT PK app-generated ids (`newId` prefixes `cj`/`mdoc`/`masset`/`mver`/`cart`/`crev`) · booleans INTEGER 0/1 · JSON in TEXT with `'[]'`/`'{}'` defaults · hard FK + `ON DELETE CASCADE` only for strict ownership (page→children, document→versions, job→artifacts, artifact→reviews) · soft refs as bare TEXT (region_id, mask_version_id, current_version_id, parent_version_id) · TEXT ISO timestamps · zero CHECK constraints (vocabulary enforced in TS unions + validators, house style) · `idx_<table>_<cols>` index naming.

Anchoring (FR-T5-006): every `mask_documents`/`mask_versions`/`cleanup_jobs`/`cleanup_artifacts` row carries `image_hash`/`source_image_hash`/`input_hash` snapshotting `pages.hash` — masks and artifacts are anchored to the exact source raster; a stale hash is detectable at load (surfaced, never silently misaligned).

**No-BLOB discipline (FR-T5-005):** image payloads NEVER enter SQLite. Every raster is a file under the project dir referenced by POSIX-relative path + sha256 + dims + mime + bytes:
- mask rasters: `assets/masks/<maskDocumentId>/v<version>.png` — write-once (tmp+rename), never rewritten, never deleted while referenced
- candidates: `assets/cleanup/candidates/<jobId>/<pageId>.png` — one directory per run (jobIds unique per attempt); re-write attempt ⇒ loud `CANDIDATE_EXISTS`
- accepted: `assets/cleanup/accepted/<pageId>/<artifactId>.png` — accept = copy-on-write to a fresh artifact id; `ACCEPTED_EXISTS` guard

The `assets/` subtree is new — backup/restore covers it automatically (projectService walks everything except `backups/` with POSIX keys).

**One-live-accepted invariant:** partial unique index `idx_cleanup_artifacts_live_accepted ON cleanup_artifacts(page_id, role) WHERE status = 'ACCEPTED' AND superseded_by IS NULL` + transactional supersede inside `recordCleanupReview` (belt and suspenders). *Central fix logged:* the panel first wrote the index WHERE with lowercase `'accepted'` while the store writes UPPERCASE — Main Agent corrected the casing in schema.ts/schema.sql/database.ts before commit and proved the index ACTIVE by direct probe (second live accepted ⇒ `UNIQUE constraint failed`; superseded row exempt).

## 5. Artifact & mask lifecycle (the S5-005 fix)

1. Job born `PENDING` → `READY` → `RUNNING`; artifact row is inserted only after provider output validation → file written tmp+rename → row `CANDIDATE`.
2. `REVIEW_REQUIRED` → user decision → `recordCleanupReview`: review row (decision/reason/issues/reviewer) + ACCEPTED (copy to accepted path, supersede prior live accepted, `accepted_at`) or REJECTED (artifact retained — paid-inference evidence + QC record + re-review without re-payment; bounded retention/GC is a later phase).
3. Originals are never touched by any path in the store (single invariant test: sha256 of `page.originalPath` identical before/after the whole lifecycle; NFR-T5-001).
4. Mask editing = version chain: load current raster → apply → write `v(n+1).png` → insert version row → advance `current_version_id`. Files never deleted while referenced ("history never destroyed", FR-T5-013). Fixes the engineDispatch discard bug (S5-019 root) at the substrate level.
5. Zoom/pan/resize stability (FR-T5-006): geometry and rasters live exclusively in source-image pixel space (`space: 'page'`, validator-enforced for persisted masks); the seven frozen coordinate spaces are typed (`CoordinateSpace`); provider inputs never use UI coordinates.

## 6. Validation invariants (highlights)

- IDs: `[\w:.-]{1,128}` (accepts `newId` shape, `${pageId}:${id}` region refs, hyphenated test ids); rejects `../evil`, `bad/job`.
- Asset paths: POSIX-relative grammar only — rejects `data:` URIs (PATH_IS_DATA_URI), absolute paths, drive letters, backslashes, `..` traversal.
- Geometry: bbox finite/positive/in-bounds (ε=1px round tolerance), polygon ≥3 vertices, shoelace area ≥1px, vertices in-bounds.
- Idempotency key: exactly 3 colon-separated non-empty segments (`runId:pageId:regionId|'-'`) — callers must use the short region id.
- History entries: `cleanup:`-prefixed kinds, structuredClone-shaped payload/inverse, positive-integer epoch ts.

## 7. Deviations & adjudications log (honesty register)

| # | Item | Ruling |
|---|---|---|
| 1 | Partial-index casing (`'accepted'` vs `'ACCEPTED'`) — E09 flagged the index inert | Main-Agent central fix pre-commit; index proven ACTIVE by probe; store also enforces transactionally |
| 2 | E05 proposed `FAILED→READY` retry edge | REJECTED — retry = new job (orchestrator doctrine) |
| 3 | E02 proposed 5-value fine-grained CleaningIntent vs E03's 4 | E03's 4 adopted (1:1 with frozen scope A/B/C/F); provider-prompt flavor stays free-text |
| 4 | E01 proposed row types in `src/shared/domain/types.ts` | REJECTED — that file is DEPS-gate pinned; row types live in `cleanupStore.ts` |
| 5 | E04's 3-table design vs E01's 6-table | E01 skeleton + E04 hardening (superseded_by, partial index, anchoring columns) merged by Main Agent |
| 6 | `PROJECT_MIGRATIONS` not exported; E10's migration test parses the source text for the 13 statements | Accepted (frozen via `toHaveLength(13)` + double-exec); exporting the array would widen API surface for one test |
| 7 | Reviewer union `'user'|'agent'|'editor'` vs shared ACTORS `['user','agent']` | Stored verbatim; garbage rejected (ACTOR_INVALID) |
| 8 | `zoom` as a coordinate space | Kept literally in the 7-space union per frozen FR text; documented that zoom is a scalar of the display transform (E03's note) |

## 8. Limitations (documented, Phase-22 visible)

- **Substrate only.** No engine/UI wiring: `runtime.ts`'s legacy single-shot overwrite path (`work/clean/<pageId>.png`) still exists and is untouched — the pipeline consumes the new store from the engine phases (06+ per plan; cleanup runtime rework 09+). Two mask truths coexist (`masks` legacy polygon table vs `mask_documents`) until the UI rewiring phase.
- **Contracts are types + one predicate only** — zero gateway/registry wiring, zero live providers (per plan: dispatch integration is Phase 09/10; `ai.ts` untouched).
- **History integration is type-level** — cleanup transitions do not yet write `history` rows (undo phase).
- **Rejected-artifact retention is unbounded** until the GC phase (policy documented in E04 §2.4-4).
- Status vocabulary has no DB-level CHECK (house style: TS unions + tests); a rogue writer could store garbage status — flagged for the Phase-22 panel.
- Migration v3 is tables-only: the legacy `${pageId}:clean` layer rows and `work/clean/` files are deliberately NOT backfilled (derived/regenerable — documented non-migration).

## 9. Evidence map

- Tests: `tests/unit/cleaning-model.test.ts` (11) · `tests/unit/cleaning-contracts.test.ts` (4) · `tests/unit/cleanup-schema.test.ts` (2) · `tests/integration/cleanup-persistence-roundtrip.test.ts` (1 dense acceptance case) · `tests/integration/cleanup-migration.test.ts` (4).
- Full suite at landing: **107 files / 1417 passed / 1 inherited skip** (the kashida-justify skip, untouched).
- Contract side: `architecture/cleanup-contracts.md` (companion deliverable).
- Panel archive: `../agents/phase-05-reports.md` (verbatim).
