# PRE-LAYER-3 — PHASE 07: SQLite & Data Integrity Audit
**Status: PASSED (runtime-proven evidence)** | Agents: P07-01 … P07-10 (all runtime experiments in /tmp on REAL services)

## الملخص التنفيذي
فحص تشغيلي حقيقي (خدمات فعلية + قواعد بيانات فعلية + kill -9 متعمد) أثبت: **SQLite نفسه سليم** (WAL ينجو من kill -9 أثناء 60k صف بلا فقدان)، لكن **طبقة التطبيق فوقه تمزّق البيانات**: كتابة pageUpdateState غير معاملة → انهيار بين الجمل يترك الطبقة جديدة والنص القديم (عربي المستخدم ضاع فعلياً — مثبت)، والتنضيد يكتب كائنات كاملة قديمة فوق نص المستخدم المكتوب أثناء الانتظار (مثبت)، ولا توجد API حذف لأي كيان عدا text_block (غير مستدعاة)، وMask بلا مسار كتابة إطلاقاً. كشفت المرحلة أيضاً أن **ساسة Inpaint بأكملها كود ميت** والـ Budget يحتوي 4 علل (تكلفة على المحاولات الفاشلة، تجاوز per-runId، تصفير عند إعادة التشغيل، قيمة سالبة تقفل البوابة). الخبر الجيد: الإصلاح مثبت أيضاً — wrapper معاملة واحدة يمنع التمزق 100%.

## 1. Runtime-Proven Defects (the core evidence)
| ID | Sev | Defect (all reproduced on real code) |
|---|---|---|
| PL3-081 | HIGH | **Torn pageUpdateState proven**: killed between layers/textBlocks upserts → layer renamed+moved+opacity changed while text stayed OLD (user's typed Arabic silently lost, rendered at new position). Transaction wrapper = **zero loss (fix proven)**. Same class: textImport. |
| PL3-077 | HIGH | **Typesetting stale-snapshot clobber (PL3-039 proven)**: runtime reads blocks → awaits layout → writes back FULL stale objects; user text typed during await silently lost. Pipeline should touch only owned columns (style/rendered_at). |
| PL3-078 | HIGH | **No delete APIs** for layer/region/page/chapter; deleteTextBlock exists but 0 callers; **Mask has NO write API at all** (table+reader exist; ipc/store never send masks). CRUD matrix: masks C/U/D = NO-API; delete flows = NO-API for 4/6 entities. |
| PL3-085 | HIGH | **inpaintPolicy.decideInpaint/perPageUsd = DEAD CODE** (only tests call it): pipeline cleanup calls gateway directly — no per-page cap, no tiling. The tested policy is theater. |
| PL3-084 | MED | Backup non-atomic (no temp+rename — torn 60.4/62.9MB zip proven); zenith.db zipped WITHOUT WAL checkpoint (can miss commits); >64MB silent skip (64MB and 64MB+1 both excluded, strict <, zero notify); torn restored zenith.db = **project permanently unopenable**. |
| PL3-083 | MED | Export non-atomic: partial files (torn 69MB/300MB PDF), export_jobs row only on success, no cleanup → user ships partial chapter with zero trace. |
| PL3-082 | MED | Pipeline rerun: duplicates rows (6/4 regions) + typesetting materializes OLDEST draft → stale display; orphan ocr_results invisible. |
| PL3-086 | MED | Budget math bugs: cost charged on error/cancelled attempts too; pre-call check only (overshoot passes); per-runId (new runId bypasses); in-memory only (restart replenishes); **negative budget (-5) passes → total gateway lockout**. |
| PL3-088 | MED | Restore: no entry-count/size caps (10k entries OK; 65KB→64MB bomb accepted); `C:/x` keys accepted; `..` substring false-rejects benign names (`a..b`). Zip-slip itself BLOCKED ✓ (P07-10 refuted earlier suspicion). |
| PL3-089 | MED | History = PERSISTED-BUT-INERT: 5 kinds persisted with replayable payloads, but ZERO readers (historyList uncalled by renderer; historyApply = empty stub; CommandStack.restore never called); undo never logs inverse → DB diverges from state; **ADR-0007 "every AI modification is undoable" false at persistence level**; undo-after-restart impossible. |
| PL3-080 | MED | Silent-ignore updates: text_blocks conflict set drops region_id/layer_id (reparent lost); regions drops language/direction/script; upsertRegion can NEVER update edit_status/locked (write-once). |
| PL3-079 | MED | textImport off-by-one verified: accepts 1-based AND 0-based (0-based lands one page early); out-of-range silently continue. |
| PL3-087 | MED | Schema quality avg 5.3/10: ZERO CHECK constraints in 24 tables (accepted: dims −5, confidence 42, negative cost); 8 dangling FK columns (text_blocks.region_id, masks.*, history.page_id, jobs.chapter_id = silent orphan vectors); 1 secondary index only (cascades + hot queries full-scan); newId = Math.random (non-crypto). |
| PL3-090 | LOW | busy_timeout implicit 5000ms (better-sqlite3 default — P07-05/10): no immediate SQLITE_BUSY (earlier hypothesis refined) but **5s main-thread freeze** on contention; DEFERRED txn → SQLITE_BUSY_SNAPSHOT hazard (must use BEGIN IMMEDIATE). |
| PL3-091 | INFO | `pragma user_version=1` stamped unconditionally → **downgrades v2 DBs to v1** (proven) — must be removed BEFORE any migration system. |

## 2. Verified-SOUND (honest positives)
WAL crash-safety (kill -9 mid-60k-rows: integrity ok ×3, committed prefix clean, auto-recovery); FK pragma set on ALL open paths (2 sites); FK violations correctly rejected on declared columns; cascade topology correct (page→everything, chapter→pages); zip-slip + truncated-zip + absolute paths blocked in restore (validated before any write); SQLITE_BUSY impossible in-process (single main process, sync driver); 0/100k newId collisions; api_usage DDL copies identical TODAY (but unguarded); WAL-live backup round-trips (racy on Windows); A/B snapshot torn-write recovery works (revision counter only).

## 3. PL3-068 Refined (cross-check of two independent runtime tests)
Cleared: interleaved pageUpdateState for DIFFERENT pages = no cross-contamination (P07-05). Confirmed: cross-page INJECTION possible — foreign pageId upserts inject rows into another page + layer hijack-rename from page-2 context (P07-02). Fix: pageId-ownership assertion in pageUpdateState.

## 4. Data-Loss Matrix Ranking (P07-09)
1. Delete-never-persisted (certain × high, persistent) 2. Stale-snapshot clobber (med-high × high, persistent) 3. Export trust hole (med × high — user ships partial) 4. Restore-overwrite (low × critical) 5. Quit/crash mid-pipeline (high × med) 6. Torn writes (low × med) 7. Undo limits (transient) 8. OR-REPLACE cascade (low × high) 9. textImport off-by-one (low-med) 10. backup silent-skip (low × med).
Zero-loss (honest): vault loss = stoppage only; masks-today = no path exists yet (100% loss the day tools ship unwired); redo=1 display-only.

## 5. Migration Design Ready (P07-10 — Phase-20 spec)
Delete user_version stomp → MIGRATIONS array in both openers (every open; project DBs lazy) → forward-only (refuse future version) → checkpoint+backup copy → in-transaction ALTER+version bump (user_version IS transactional — proven). Pragmas: busy_timeout=5000 explicit, synchronous=NORMAL, checkpoint(TRUNCATE) on close/backup. Consolidate 3 DDL copies → single schema.ts + generated schema.sql + mirror test extended to APP_SCHEMA + sqlite_master snapshot test.

**GATE: PASSED — proceed to PHASE 08.**
