# STAGE 05 — PREREQUISITES & DEPENDENCIES (PHASE 01)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Date: 2026-11-03 · Inputs: P05-A01..A10 (verbatim archive in `agents/phase-01-reports.md`) · Status vocabulary: PRESENT / PARTIAL / MISSING / BLOCKED.

---

## 1. Blocking prerequisite: Stage 04 acceptance — **NOT MET**

- Stage 04 is INCOMPLETE: phases 01–04 (analysis) done and CI-green; phases 05–22 NOT STARTED; no final report; acceptance-matrix 22/26 PENDING; 27 OPEN defects (1 CRITICAL S4-001, 8 HIGH); no stage-4 PR (P05-A01 §3; P05-A10 attack C1 SURVIVED).
- Consequence (stage brief §4.1): Stage 05 implementation is **BLOCKED**. Analysis + baseline documentation (Stage 05 phases 01–04) proceed now; phases 05+ of Stage 05 wait for Stage 04 Phase-22 acceptance or formal owner closure.
- Interaction contract: Stage 5 consumes Stage-3/4 *outputs* only via existing region/text-block contracts (`region_id` joins; `procStatus='translated'` gating already implemented at `runtime.ts:367-380`). No Stage-4 rebuild. Stage-4's CRITICAL S4-001 (preview/export dual-engine parity) does not block mask/cleanup analysis but WILL affect Stage-5 Phase-16/19 visual parity claims — tracked as S5-012.

## 2. Prerequisite areas (agent by agent)

| Area | Agent | Existing (evidence) | Missing | Verdict |
|---|---|---|---|---|
| Repository & CI | A01 | Clean history; docs-only stage-4 delta (+2407/−1 across 17 files); CI Linux+Windows green at 0c229bb (runs 41518946885/41518946820, recorded by Main Agent) | Windows push-trigger lacks `stage-5/**` (fix in Phase 02) | PARTIAL |
| Page assets & storage | A02 | Two-tier SQLite + files; `originals/` immutable (sha256, copy-on-import, zero writers post-import); `work/` + `backups/` layout; backup/restore with containment | Derived-artifact columns (path/kind/hash/created_at); candidate/accepted store; mask raster persistence; renderer delivery of derived images; centralized path module | PARTIAL |
| Regions & bubbles | A03 | `TextRegion` (8 types, pixel bbox, stable IDs `${pageId}:${id}`); regions table with locked/editStatus/procStatus preserved on re-detect; masks region-linked; working cleanup consumer with lock + translation gating | Polygon production (always null today → rect masks); bubbles table writers (zero INSERTs); tails; manual-selection UI; stable re-detection IDs | PARTIAL |
| Existing cleanup pipeline | A04 | maskOps (binary raster: stamps, combine, invert, morph, wand, PNG I/O, flat-fill analysis, tiling planner — 12/15 ops orphaned but tested); inpaintPolicy cost model ($0.5/page, $0.04/tile); export composite; PSD clean/repair layer slots | Real inpaint execution (mock identity passthrough); traditional fill/clone/blur appliers; raster mask assets; feathering; input validation | PARTIAL |
| Cloud gateway | A05 | Mature spine: budget assert, retry/backoff, cancel, usage, 12-code error taxonomy, redaction, safeStorage vault; `inpainting` capability mapped to `inpaint` method; prior provider research (OpenAI images/edits SPEC-READY per phase-14) | Real `images-edits` provider (multipart, b64_json/url parsing); `InpaintRequest.prompt/maskPng`; per-adapter mask polarity converters; per-capability timeout/pricing/testConnection; capability axis vision vs image-editing | PARTIAL |
| Coordinates & rendering | A06 | Canonical image-px domain everywhere; %→px at ingest; one display→image transform (dblclick `/zoom`); export 1:1 px | DPR handling; subpixel-correct transforms; dimension validation clean/original/page; resolution anchors on stored geometry | PARTIAL |
| Editor integration | A07 | `mask:apply-strokes` IPC + engineDispatch (strokes rasterized, mask upserted, history w/ inverse); toolbar/panel plugin points; QC state vocabulary (editStatus/procStatus/reviewQueue/AgentDecision) | Mask/selection canvas + tool state; review accept/reject UI; clean-layer preview; page-state refresh event; mask validation at IPC | PARTIAL |
| Persistence & history | A08 | 20-table project DB (WAL); jobs/job_events; CommandStack (200); history table; A/B save snapshots | Candidate/accepted/mask-version tables; migration runner; unified undo (historyApply no-op); autosave; crash job recovery; atomic edit+history | PARTIAL |
| Security & privacy | A09 | sandbox/contextIsolation/CSP; containment + zipGuard; parameterized SQL; gateway-only egress (2 call sites); safeStorage + plaintext refusal; redaction | Pre-upload consent + provider identity display; `originalPath` containment on egress reads (PoC upload chain); IPC schema validation; decode limits on provider responses; default-ON budgets | PARTIAL |
| Adversarial QA | A10 | Narrative survived; 3/3 defect spot-checks MATCH (S4-001, NEW-03-01, S4-003); test census plausible | 4 binding conditions adopted (§4 below) | PASSED (as review) |

## 3. Dependency list

**Internal (blocking, in order):**
1. Stage 04 Phase-22 acceptance — blocks ALL Stage-05 implementation (phases 05–22 of Stage 05).
2. Stage-05 Phase-02 immutable baseline + Windows CI trigger fix — blocks any push-dependent evidence.
3. Stage-05 Phases 03–04 (cleanup forensics + provider/API research) — analysis, executable NOW; block the data-model design inputs.
4. Data model (Phase 05) blocks mask engine, providers wiring, persistence, UI — nothing downstream can be coded before it (and all of it waits for Stage 04 anyway).

**Internal (non-blocking consumers):** Stage 06 (image editor/layers/brushes) will consume cleanup artifacts — Stage 5 must hand over organized non-destructive outputs (FR-T5-009), not a full layer manager. Stage 08 export consumes accepted composites.

**External (code) dependencies — NONE may be added while implementation is BLOCKED; planned candidates for Phase 09/10 research:** existing `sharp` (LGPL obligations noted in stage-4 legal doc — THIRD_PARTY_NOTICES.md mandatory before distribution), `fflate`, Node-native FormData (no new dep needed for multipart per phase-14 report). LaMa/AOT/FLUX are **research references only** — cloud-hosted equivalents must be proven via documented APIs before any claim; no local model downloads ever.

**Data dependencies:** Detection/OCR region data (exists, cloud-vision real for detection; OCR mock-only) · Page assets (solid) · Stage-3 translations for gating (`procStatus`) · Existing golden corpus fixtures (3 synthetic pages: manga-flat, complex-bg, webtoon-tall — 25-category corpus to be built in Phase 20).

**Environment:** Node v24.22.2 · npm scripts: typecheck/lint/test/build (build = `node scripts/build.mjs`, esbuild-based, no electron-binary download needed for CI) · Windows coverage via GitHub Actions runner only (no local Windows — never claim Windows results without the runner).

## 4. Conditions binding this stage (from P05-A10, adopted by Main Agent)

1. No `src/`, `package.json`, or dependency changes on `stage-5/*` until Stage 04 accepted/closed — verified at every commit (`git diff --name-only` against allowed paths).
2. Add `stage-5/**` to `windows-build.yml` push triggers in Phase 02 (CI-config-only change; precedent: stage-4 commit 804f67d).
3. Record CI run IDs for every stage-5 head in the progress ledger.
4. PR opened only at stage completion; stage-4 docs carry-over consciously declared if still unmerged; no auto-merge.

## 5. Readiness decision

**ANALYSIS: READY** (phases 02–04 of Stage 05 executable now: baseline, cleanup forensics, reference/provider research).
**IMPLEMENTATION: BLOCKED** by Stage-04 acceptance (§1). The blocking path for the whole program is completing Stage 04 phases 05–22.
