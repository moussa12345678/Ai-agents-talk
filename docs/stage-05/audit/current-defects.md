# STAGE 05 — CANONICAL DEFECT REGISTRY (PHASE 03 FORENSICS)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Tree: `stage-5/ai-cleaning-redrawing` @ `117589c`. Seeded at Phase-01 freeze (S5-001..012); every seed re-verified on the CURRENT (post-merge, Stage-04-accepted) tree by the Phase-03 panel (P05-C01..C10) and the Main Agent's central re-derivation. New findings registered S5-013..022.
**Status: per-entry closure markers synced by the Phase-22 FINAL PARSE (2026-11-14, verifier V5 cross-checking every entry against the ledger/matrix/code; the Phase-03 snapshot wording below is historical).** Mock-backed evidence is labeled mock — never cited as real-provider success.

---

## Registry entries

**S5-001 · HIGH · No real inpaint provider; cleanup output = mock identity passthrough — CLOSED-22 AS DOCUMENTED LIMITATION (harm extinguished P09/P14; availability honestly NOT AVAILABLE pending owner keys/budget)**
Evidence: mock.ts:59-63 (returns the SAME `Uint8Array` reference + warning 'نتيجة وهمية — لم يتم تنظيف فعلي'); `AI_CAPABILITY_MISSING` at gateway.ts:99 (no provider) and :106-107 (real kinds lack `inpaint` — openaiCompat implements only translate/analyze/detect, openaiCompat.ts:93-208); real kind `images-edits` is a comment-only placeholder (providerRegistry.ts:40); mock seeded `enabled=0, production=0` (providerRegistry.ts:52-61); `devMockProvider` setting is dead config (no consumer).
Feeds: 09, 10.

**S5-002 · HIGH · AI-egress reads of originalPath uncontained (arbitrary-file-upload chain) — CLEANING EGRESS CLOSED (P09 containment + P21 `egress-anchor-escape` witness); translation-pipeline residue REGISTERED (outside stage-5 freeze — `security/privacy-and-budget.md` §4)**
Evidence: uncontained reads runtime.ts:246 (detection), :297 (ocr), :455-459 (inpainting `readFileSync`), :773 (vision-qc) + zenithAgent.ts:179; provider opens arbitrary path at openaiCompat.ts:218 (`sharp(img.path)` → base64 upload); `isPathInside` exists only at ipc.ts:561 (export) and projectService.ts:802-815 (restore-validate). Write-side blocked today (no IPC channel writes `pages.original_path`; import constructs contained paths) — chain open STRUCTURALLY with zero read-side defense. (Freeze cites 207/253/411/554/583; agent 152 → drifted to 179.)
Feeds: 09, 21.

**S5-003 · HIGH · No pre-upload consent; budgets default OFF — CLOSED (P09 fail-closed refusal + consent gate `cleaningInpaint.ts:259-269`; P21 tests `engine-fail-closed-no-cap`/`engine-consent-gate-closed` green)**
Evidence: settingsService.ts:8-9 (`budgetUsd: null, maxRequestsPerRun: null` — null ⇒ both caps skipped, gateway.ts:59-67, invoked :94/:120); no consent/provider-identity/retention display anywhere (SettingsPage ProviderCard shows baseUrl/model only, SettingsPage.tsx:256-257); nuance: hard-coded $0.50/page inpaint-policy cap IS enforced (runtime.ts:432-454) but on synthetic prices with no real-usage reconciliation.
Feeds: 09, 16, 21.

**S5-004 · HIGH · Mask polarity inversion vs provider conventions — CLOSED (P09 `inpaintMaskConverter.ts` 5 conversion specs incl. ALPHA0_EDITS + 27 converter tests)**
Evidence: contract maskOps.ts:13 (`0 = خارج القناع، 255 = داخل`); encoder maskOps.ts:295-307 (`rgba[i*4+3] = m.data[i]` — alpha=255=inside=repaint) ⇒ INVERTED vs OpenAI images/edits (alpha=0=edit): same PNG fed untranslated inpaints the COMPLEMENT. No conversion exists anywhere (`maskToPng` has zero production callers); no test pins the polarity.
Feeds: 10.

**S5-005 · HIGH · Derived-artifact persistence missing — CLOSED (P05 substrate: cleanup_jobs/artifacts/reviews tables + P14 `CLEANUP_WRITE_EXTINGUISHED` + working-image engine/v4 migration + P18 undo/redo)**
Evidence: `work/clean/<pageId>.png` overwritten every run (runtime.ts:469-473 — freeze cite 428-429 drifted); sole DB trace = one layers row `${pageId}:clean` with bbox NULL (runtime.ts:474-479); schema.sql = 20 tables with NO candidate/accepted-artifact table (grep zero hits); mask raster built then discarded (engineDispatch.ts:226-231 — raster's only use is counting paintedPx); masks table polygon-JSON only (schema.sql:95-103); renderer never displays clean (TextLayerEditable.tsx:949; canvas original-only EditorWorkspace.tsx:217-224).
Feeds: 05, 14, 18.

**S5-006 · HIGH · Renderer has zero mask/cleanup/review UI; cleaning channels unwired — CLOSED-16 (11→13 cleaning IPC channels + CleanupReviewPanel/MaskEditorPanel/ReviewListPanel with live `cleanupRun` callers + 174 P16 tests)**
Evidence: exactly 6 cleaning-relevant channels with zero renderer callers: `mask:apply-strokes` (ipc.ts:363), `region:edit` (:369), `pipeline:run` (:499), `pipeline:control` (:503), `jobs:list` (:506), `history:apply` (:464, intentional no-op) — plus `context:estimate-tokens`, `text:export`, `text:import-file`, delete-family, `agentState` also zero (21 of 51 channels total); store holds `masks: Mask[]` read-only (store.ts:41/:308); `persistPage` omits masks (store.ts:97-107); stage-4 wired the editor family (find-replace/layout/effects) — cleaning family remains unwired.
Feeds: 07, 16.

**S5-007 · MEDIUM · No migration runner — REFUTED-BY-STAGE-4 (RESOLVED — registry correction)**
Evidence: a forward-only, transactional, `user_version`-ascending migration runner EXISTS (database.ts:83-100 `PROJECT_MIGRATIONS`, invoked from openProjectDb :73; delivered by Stage-4 PHASE 10; current chain = one empty `{to:2,sql:[]}` entry). New TABLES reach existing DBs via CREATE IF NOT EXISTS (:59); new COLUMNS require migration entries (ADD COLUMN NOT NULL needs a non-null default). **FR-T5-005's "a migration runner must be built — none exists" is STALE — Phase 05 must EXTEND `PROJECT_MIGRATIONS`, not build a runner.** (Freeze cite database.ts:59/70-72 was true at 0c229bb.)
Feeds: 05, 18 (as corrected guidance).

**S5-008 · MEDIUM · Dimension guards absent on clean/export chain — CONFIRMED**
Evidence: composite exportService.ts:252-264 (no dims check — provider-returned resized image silently misaligns every overlay); PSD path :326-355 (canvas from original, clean layers from clean PNG — dims mismatch latent); provider return runtime.ts:467 (no dims/format/validity check); sequential region loop compounds corruption (next polygon in original-page px); `imageService.decodeMeta` ORPHANED (only toPng/toJpg imported). (Freeze cite exportService.ts:124-128 drifted — now fxWarnings signature.)
Feeds: 06, 13.

**S5-009 · MEDIUM · Cleanup outside both undo systems; historyApply no-op — CONFIRMED**
Evidence: `historyApply` intentional no-op now at ipc.ts:464-470 (freeze cite 375-377); two undo systems (renderer CommandStack + main history table); cleanup writes ZERO history (no addHistory in runtime.ts); renderer mask-strokes undo silently no-ops (store.ts:543-564) although main-side history rows are written (engineDispatch.ts:248+).
Feeds: 18.

**S5-010 · MEDIUM · Region polygons/IDs — CORRECTED (partially obsolete)**
Evidence: polygons ARE produced since Stage-4 P13 — 24-vertex synthetic ellipse via `deriveDetectionPolygon` (runtime.ts:268; zenithAgent.ts:198; maskOps.ts:522-523 constants), lifecycle CASE nulls polygon on bbox edits (projectService.ts:452-465). Freeze's "polygons never produced (bbox-rect masks only)" is OBSOLETE for detection polygons. REMAINING VALID: real contours absent (synthetic ellipse from bbox), bubbles never produced (`associateRegionsToBubbles`/`extractBubbleRegion` orphaned), provider region IDs positional & unstable across re-runs (openaiCompat.ts:195 `${cfg.id}-det-${i}` — CONFIRMED).
Feeds: 06, 11.

**S5-011 · LOW · mask:apply-strokes unvalidated width/height → renderer-driven OOM — CONFIRMED**
Evidence: handler ipc.ts:363-368 (raw req, no validation) → engineDispatch.ts:213 (`applyMaskStrokes` signature) → maskOps.ts:17-19 (`new Uint8Array(width*height)` unclamped); contract `strokes: unknown[]` (contracts/ipc.ts:358); zero zod anywhere. (Freeze cite ipc.ts:284-289 drifted.)
Feeds: 07, 21.

**S5-012 · INFO · Stage-04 open defects remain Stage-04 property — SUPERSEDED**
Stage-04 was ACCEPTED 2026-11-08 (PR#4 merged:true → main@1d89667; STAGE_4_FINAL_REPORT.md + 26-row final verdicts in-tree; zero open CRITICAL/HIGH after P22's final parse). The seed's premise (27 OPEN incl. S4-001 CRITICAL) is superseded. Kept as historical record.
Feeds: — (closed as superseded).

**S5-013 · MEDIUM (NEW) · Cleanup unreachable from shipped UI**
Evidence: Entry A `pipeline:run` IPC has zero renderer callers (ipc.ts:499; census C06/C10); Entry B agent flow forces `runCleanup: false` (zenithAgent.ts:306) except `pipeline === 'editing'` (:322); editing-mode agent pipelines are the only live path. The "engine" exists but no user can reach it.
Feeds: 05, 16.

**S5-014 · MEDIUM (NEW) · Auto-accept by construction (violates FR-T5-009 no-auto-accept)**
Evidence: clean PNG auto-persisted on every provider return (runtime.ts:469-473) and auto-used as export base when `includeCleanLayer` (store.ts:501; composite exportService.ts:252-264) — no review gate, no diff view, no accept/reject between result and export. Latent only because the sole provider is mock (identity); becomes damaging with any real provider.
Feeds: 09, 14.

**S5-015 · MEDIUM (NEW) · Zero runtime payload validation on AI request plumbing**
Evidence: `gateway.call(capability, request: any)` (gateway.ts:84-88) — no schema/zod validation of request payloads anywhere on the path; `InpaintRequest` is type-only (contracts/ai.ts:103-107); IPC handlers take raw req objects (e.g. ipc.ts:363-368).
Feeds: 09, 21.

**S5-016 · LOW (NEW) · Dead-code classifier fork**
Evidence: exported `classifyHttpStatus` (errors.ts:47-60) has zero callers; the LIVE classifier is a private `classify()` inside openaiCompat.ts:258-267 — two HTTP-status taxonomies risk divergence. FR-T5-015's unified error mapping must consolidate them.
Feeds: 09.

**S5-017 · LOW (NEW) · api_usage fork (project-DB table dead)**
Evidence: project-DB `api_usage` table (schema.sql:192) never written; live usage goes to the APP DB created ad-hoc (ipc.ts:148-152). Per-project cost attribution (FR-T5-013) has no substrate today.
Feeds: 18.

**S5-018 · LOW (NEW) · OpenRouter attribution header hardcoded to a personal repo**
Evidence: openrouter.ts:14 `HTTP-Referer` fixed value — attribution/config hygiene for a real provider surface (FR-T5-004 documentation duty).
Feeds: 09.

**S5-019 · MEDIUM (NEW) · Iterative mask editing impossible (empty base per call)**
Evidence: every `applyMaskStrokes` call starts from `createMask(width, height)` fresh (engineDispatch.ts:226) and overwrites the polygon — prior strokes/mask state is not resumed; combined with S5-005 (no raster persistence), FR-T5-007's edit model cannot be built on the current write path.
Feeds: 07.

**S5-020 · MEDIUM (NEW) · Stale-editor hazards on the cleanup path**
Evidence: `job:progress` events never refresh `pageGet` (store.ts:234) — the pipeline's `${pageId}:clean` layer is invisible in an open editor; canvas renders original only (EditorWorkspace.tsx:217-224); renderer mask-strokes undo silently no-ops (store.ts:543-564).
Feeds: 16.

**S5-021 · INFO (NEW) · DPR handling zero (decision pending)**
Evidence: no canvas/getContext/devicePixelRatio anywhere; CSS-scaled `<img>` only; two consistent `/zoom` display→image sites (EditorWorkspace.tsx:212-213; TextLayerEditable.tsx:445/456). Decision required when canvas-based mask UI starts (Phase 07).
Feeds: 07.

**S5-022 · MEDIUM (NEW) · Cost control gaps: per-run spend reset + synthetic pricing + no reconciliation**
Evidence: `spentUsd` resets every run (runtime.ts:432); prices synthetic ($0.04/tile · $0.50/page, inpaintPolicy.ts:19-25, placeholder comment :9-10); policy consulted with a FAKE single tile per region (maskPixels = bbox area, runtime.ts:434); no reconciliation with gateway-recorded usage (S5-017 fork). FR-T5-015's "budgets respected, no accidental duplicate sends" lacks substrate.
Feeds: 09, 18.

**S5-023 · HIGH (registered Phase 20, 2026-11-14 · **CLOSED-21** — fixed Phase 21 2026-11-14, adjudication 21-1) · Region-scope manual-repair artifacts can NEVER pass the guarded accept front door**
Evidence: `runManualRepair`'s request snapshot carries NO region geometry — only zone/regionId/ops/opsDigest/bounds/engineVersion/method (manualRepair.ts:478-490), unlike the three cleaning engines whose snapshots embed bbox/polygon/locked. Composition gate 9 requires the snapshot's geometry to match the live region (composition.ts:960-978): missing bbox ⇒ `snapBox=null` ⇒ `boxEqual=false` ⇒ unconditional refusal `REGION_CHANGED_AT_ACCEPT`. So `runManualRepair → REVIEW_REQUIRED → handleCleanupReview(ACCEPTED)` (the cleanup:review front door, adjudication 16-2) ALWAYS throws for region-scope repair — the UI review panel lists all intents (state response is intent-agnostic, cleanupIpc.ts:100-124) so a user clicking accept on a repair candidate always hits the refusal. Page-scope repair (regionId=null) skips gate 9 and is unaffected. Found by agent 20-D/F2 during the Phase-20 functional-regression battery (probe verified the throw empirically); ALL existing repair-accept tests (phase 15 store-path :640, phase 18 undo-redo) bypass via the store door `recordCleanupReview` with bbox-carrying snapshots — which is why the gap never surfaced before. Honest-refusal breakage (no data loss; original untouched) but it dead-ends FR-T5-010's apply path through the guarded channel. Fix belongs to an engine phase: snapshot the region geometry at job creation mirroring the TR/BC/BG builders (or exempt engine-authenticated repair snapshots in gate 9 with a documented law). Feeds: 21 (fix + regression test through the front door).

---

## Counts (FINAL PARSE Phase 22, 2026-11-14 — V5 cross-checked every entry against the ledger/matrix/code)

**23 entries** — 0 CRITICAL (none ever registered in Stage 5) · **0 HIGH open in substance**: 5 fully closed (S5-003 · S5-004 · S5-005 · S5-006 CLOSED-16 · S5-023 CLOSED-21) + 2 closed as documented limitations (S5-001: mock-passthrough harm extinguished, real-provider availability honestly NOT AVAILABLE pending owner keys/budget/V1-V8 probes — row 13's "explicitly NOT AVAILABLE" branch governs; S5-002: cleaning egress closed with the P21 anchor-escape witness, translation-pipeline residue registered at `security/privacy-and-budget.md` §4) · **9 MEDIUM** (closed in substance: S5-013/S5-014/S5-019 + S5-009 largely; residues: S5-008 export-side Stage-08 handoff · S5-010 detection write-dead with mask-doc workaround · S5-015 legacy non-cleaning channels · S5-020 no live push · S5-022 synthetic price constants) · **4 LOW** (S5-011 CLOSED-07; open: S5-016/S5-017/S5-018) · **2 INFO** (S5-012 superseded · S5-021 DPR decision pending) · **1 REFUTED-BY-STAGE-4** (S5-007 → resolved: extend `PROJECT_MIGRATIONS`).

Registry corrections vs the Phase-01 freeze: S5-007 REFUTED (runner exists); S5-010 CORRECTED (synthetic polygons produced; real contours/bubbles + unstable IDs remain); S5-012 SUPERSEDED (stage-4 accepted); orphan census re-baselined 18/21 (freeze's "12/15" matched the pre-merge file); all freeze line-cites re-based to @117589c.

No code was modified in Phase 03 (analysis-only; allowed paths honored: `docs/**` only).
