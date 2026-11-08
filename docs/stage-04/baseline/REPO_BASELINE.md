# STAGE 04 — REPOSITORY BASELINE (PHASE 02)

**ZENITH AI MANGA STUDIO — Arabic RTL Typesetting Engine (Stage 4 of 8)**
Established 2026-11-02 by the Main Agent from 10 real independent subagents (P02-A01..A10 — verbatim
reports in `docs/stage-04/agents/phase-02-reports.md`) plus the main agent's own GitHub API capture and
local replay.

## 1. The immutable baseline (FROZEN)

| Item | Value |
|---|---|
| **Baseline SHA** | `5f3f0e571bf963372b53b69958ee97036d80a425` (`main`) |
| **Baseline tag** | `stage-4/baseline-input` (annotated, created on 5f3f0e5) |
| **How reached** | Exclusively via 3 owner-merged PRs: #1 `layer-2/independent-audit` → merge `a12ae17` (2026-11-01T09:31:52Z), #2 `pre-layer-3/full-hardening` → merge `b391722` (2026-11-01T22:12:22Z), #3 `pre-layer-3/gate-closure` (P23, 24/24 HIGH closed) → merge `5f3f0e5` (2026-11-02T14:44:35Z) |
| **CI at SHA** | Linux CI run **#37** `success` + Windows Build & Smoke run **#17** `success` (both push-triggered 2026-11-02T14:44:39Z at `5f3f0e5`) |
| **Local replay at SHA** | typecheck exit 0 · lint exit 0 (0 errors/161 warnings) · tests **242/242** (29 files) — run twice independently (main agent + P01-A10) |
| **Work branch** | `stage-4/arabic-rtl-typesetting` — parent = 5f3f0e5 exactly; verified docs-only delta (+673 lines / 5 files at Phase-01 commit 67b5397) |
| **Integrity** | `git fsck --full` clean · not shallow · no replace refs/grafts · no submodules · no LFS · local main == remote main (zero drift, all 6 branches match API snapshot) · no secrets in tree (5 grep hits = false positives: CI's own regex, redaction pattern, audit docs) |
| **History** | 44 commits, 4 merges, all merge commits 2-parent GPG-signed by GitHub web-flow; second parents match surviving branch tips exactly; both prior tags (`layer-1/baseline` annotated → 23ece58, `pre-layer-3/baseline-input` lightweight → a12ae17) are ancestors of main; author-date == committer-date on 43/44 commits |

**Documented limitations (honest):** (1) pre-clone remote force-pushes are undetectable from a fresh
clone (reflog blind spot) — mitigated, not proven, by signed merges + ref consistency; (2) both prior
tags are unsigned (re-pointable by anyone with write access); (3) PR snapshot lacks review/comment
metadata — merge status inferred from `merged_at` + `merge_commit_sha` + local commits; (4) repo is
single-author self-merged (no branch protection evidence) — governance observation, not a Stage-4
blocker.

## 2. Branch topology (verified)

| Branch | Tip | vs main | Verdict |
|---|---|---|---|
| `main` | 5f3f0e5 | — | **BASELINE** |
| `layer-3/cloud-arabic-translation` | a2f9fe8 | +1 docs commit (Layer-3 P01 specs), not in main | Unmerged WIP of another stage — **cherry-picked onto stage-4 branch (b9b5bc2) for in-repo reference**; main untouched |
| `pre-layer-3/gate-closure` | 25aa2d5 | fully merged (main's 2nd parent) | stale, keep |
| `pre-layer-3/full-hardening` | c546193 | fully merged | stale, keep |
| `layer-2/independent-audit` | bcebb5e | fully merged | stale, keep |
| `comms` | 72b5875 | **orphan** (no common ancestor; 6 data-only swarm-message commits, self-labeled "never merge") | never merge |

## 3. Stage-4-relevant facts established by Phase 02

1. **CI trigger coverage**: `ci.yml` fires on every push (`branches: ['**']`) — stage-4 pushes get Linux
   CI. `windows-build.yml` push filter was `[main, layer-**, pre-layer-3/**]` — **stage-4/** was NOT
   covered** → fixed in this phase (workflow commit adds `'stage-4/**'`; one-line surgical change,
   first push after the fix triggers Windows CI natively). CI gaps for later phases: no artifact upload
   in Linux CI, no cache, no timeout policy, no golden-render job, no matrix.
2. **Test census**: 29 files = 228 `it/test` + 14 `it.each` expansions = **242 exact**. Coverage map:
   shaping/layout/autofit/corpus-determinism/editing-only-isolation COVERED; bidi THIN (8+12 cases,
   UAX#9-lite); export PARTIAL (structural assertions only); UI THIN (shell only). **Absent**: render/
   pixel parity, caret/cursor, vertical text, mixed AN+EN numerals, second-font coverage.
3. **DB schema**: two-tier (app DB + per-project `zenith.db`), `PRAGMA user_version=1` stamping, all DDL
   `CREATE TABLE IF NOT EXISTS` — **no migration runner exists; column additions silently skip existing
   DBs**. `regions` already carries direction/script/orientation/language/bubble_id; `text_blocks.style`
   JSON carries the 13-key TextStyle; `font_profiles` table dormant (zero readers/writers). Stage-4
   needs a minimal `user_version`-gated migration runner before Phase 10 (font activation); layout
   cache = new table (zero-risk); most Stage-4 evolution fits in the style JSON (default-merge on read).
4. **Layer-3 contract extraction** (for FR-T4-018, from the cherry-picked P01 specs): source ja/ko/zh/
   en/mixed → ar only; 4 styles (Fluent Modern default); 8 text types with SFX-phonetic-arabization and
   signature-verbatim policies; 1–2 alternatives/segment; **5 QA states** (main's code has only 3 →
   Stage-4 intake must accept the superset with mapping); honorifics/names/pronouns rules; speaker ID,
   honorific setting, TM metadata = optional forward-compatible fields until Layer-3 phases 02+ land.
   Verdict (P02-A08): Stage 4 can safely freeze its intake contract now.
5. **Golden corpus gap analysis** (for Phase 20): of the 24 required categories — PRESENT 10, PARTIAL 8
   (incl. lam-alef incidental only, no joining-forms matrix, fake long words), ABSENT 7 (harakat/shadda/
   sukun marks, ؟/?, EN-paragraph-inside-AR, fallback fonts, vertical, irregular bubble geometry).
   Expansion plan: corpus.json v3 + new bubble-geometry fixture + render-output goldens (SVG snapshots/
   pixel digests), assertion floor ≥400.
6. **Docs census**: 88 doc files at main; prior-stage claims spot-check 3/3 VERIFIED (engines/channels/
   intents wiring; 242 tests; corpus 39). Stale rows noted (LAYER_2_PROGRESS P22 row "IN PROGRESS" never
   closed — historical, self-documented via P23 erratum).

## 4. Baseline policy for the rest of Stage 04 (binding)

- All Stage-4 work happens on `stage-4/arabic-rtl-typesetting`; **main is never edited directly**.
- No force-push, ever; tags are never moved or deleted.
- Every push gets Linux CI; Windows CI from the workflow-fix commit onward; run IDs + SHAs +
  conclusions are recorded in the progress ledger.
- PR to main is created **only at stage completion** and is **never auto-merged** (owner decision).
- Layer-3 branch remains untouched (its single docs commit is mirrored via cherry-pick `b9b5bc2` for
  reference; provenance preserved in the commit itself).
