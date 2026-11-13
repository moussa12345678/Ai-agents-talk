# STAGE 05 · PHASE 16 — Subagent Reports (Verbatim Archive)

**الواجهة الموحّدة للتنظيف · rows 17/18 · FR-T5-011 + FR-T5-014 · S5-006**
أرشيف حرفي كما ورد من الوكلاء (قانون NFR-T5-008: التقارير كما هي، بلا تحرير).
التحكيمات المركزية للجلسة (16-11: الإصلاحان + التثبيتان) في
`docs/stage-05/ui/cleanup-workflow.md` §4.

---

## P16-W1 (Task 2-a) — قنوات الاختبار: العقد + التكامل

```
All green. Final verification complete.

## P16-W1 / Task 2-a — Final Report

**(a) Test counts** — 2 files, 151 `it`s, all green:
- `tests/unit/cleanup-channel-contract.test.ts` — **128 its** (10 validators, happy + every documented refusal, exact `{ok:false,code,field,detail}` shapes, bounds read from contract constants incl. 1e10 law, XOR, REGION_REQUIRED, 64/32/4096/2000 boundaries)
- `tests/integration/cleanup-channels.test.ts` — **23 its** (real project in tmp; TR-01/BC-01/BG-01 corpus pages via ImportService; run×3 with getter-trap deps witnessing 16-4 zero gateway touches; candidate-image happy/not-found/tampered (16-1); accept path with accepted≡candidate bytes + history revision MAX+1; reject path; double-accept JOB_NOT_IN_REVIEW; working-image rebuild/د2/read determinism; mask create/state/edit/preview + MASK_RADIUS_INVALID + MASK_REGION_LOCKED; repair preview/run + history `cleanup:manual-repair` + REGION_NOT_FOUND; originals re-verified in afterAll; zero-network counter)

**(b) Vitest tails**
```
 Test Files  1 passed (1)      Tests  128 passed (128)   (145ms)
 Test Files  1 passed (1)      Tests  23 passed (23)     (1.19s)
```

**(c) tsc/eslint** — `tsc -p tsconfig.node.json` + `tsconfig.web.json`: **0 errors**. `eslint` on both files: **exit 0, 0 errors, 0 warnings** (no `any`, no jest globals).

**(d) Suspected REAL bugs in cleanupIpc.ts (NOT fixed — for central adjudication):**
1. **`cleanupIpc.ts:393-404` `readPageOriginal`** (feeds `handleRepairPreview`, line 411): unconditional `join(projectDir, page.original_path)` with no `isAbsolute` branch. ImportService always stores **absolute** original paths (`importService.ts:209-215`), so on POSIX every `repair:preview` on a standardly-imported project throws `ORIGINAL_UNREADABLE:<pageId>` (reproduced on first run). Engines all resolve correctly (textRemoval.ts:537, manualRepair.ts:537, workingImage.ts:246). My test seeds page TR with a project-**relative** `original_path` (containment-valid per `isPathInside`) to keep the channel witnessable — bug remains for standard seeding. Also missing R-ANCHOR containment check.
2. **`cleanupIpc.ts:263-266` `handleCleanupWorkingImage` rebuild path**: `toBase64(outcome.result.data)` returns **raw RGBA**, not PNG — `buildWorkingImage`'s `result.data` is the composed RGBA buffer (workingImage.ts:344-364); the PNG is encoded only for the disk stamp. Response `pngBase64` decodes to `200,200,200,255…`, not `\x89PNG` (reproduced). Read path (line 287-291) correctly returns stamped PNG. Test asserts non-null only (comment documents deviation) and stays green after a fix.

**(e) Files created** (only these two):
- `tests/unit/cleanup-channel-contract.test.ts`
- `tests/integration/cleanup-channels.test.ts`
```

**القرار المركزي (16-11)**: الاصطيادان حقيقيان — أُصلحا في `cleanupIpc.ts`
(فرع isAbsolute + بوابة isPathInside؛ ترميز encodeImagePng لمسار إعادة
البناء) وشُدِّد اختبار التكامل ليتطلب رأس `\x89PNG` صراحة. الشاهد بقيا
أخضرين بعد الإصلاح.

---

## P16-W2 (Task 2-b) — لوحة مراجعة التنظيف (rows 17/18)

```
All verification gates pass. Final report:

## P16-W2 · CleanupReviewPanel — Final Report

**(a) Tests: 11/11 green** — `npx vitest run tests/ui/cleanup-review.test.tsx` → `✓ 11 passed`. Regression clean: `review-list` (8) + `find-replace` (6) green; full `tests/ui` sweep → **10 files / 81 tests passed**. `tsc -p tsconfig.web.json --noEmit` → **0 errors**. `eslint` on both files → **0 errors / 0 warnings** (test file written without `any`, stricter than the house baseline of 6 warnings).

**(b) Feature checklist (all landed):**
- Row 17 compare: **sideBySide** (both imgs), **slider** (stacked, after-img clipped via `clipPath: inset()` driven by range input), **difference** (canvas + per-pixel |before−after|; jsdom `getContext→null` → `diffUnavailable` fallback, tainted-canvas SecurityError try/caught — never throws, adjudication 16-8), zoom range scaling compare area width.
- Before = `file://<originalPath>` (16-1), after = `data:image/png;base64,<candidate>`; beforeFallback/selectArtifact hints.
- Row 18 review: 10 frozen `CleanupIssueKind` checkboxes (codes verbatim), reason textarea, Accept/Reject → `cleanupReview` with `{decision, reviewer:'user', reason: reason||null, issues:[{kind,severity:'warning',note:null}]}`; success refreshes page-state, re-selects artifact, clears selection; persisted previous reviews listed (decision/reviewer/reviewedAt/reason).
- Send box: intent/method/region selects (region from store, `region.none` when empty), maskDoc input only for text-removal, XOR-safe request building (mask wins → regionId nulled, contract 16-5), send disabled without region for bubble/background; run result shown verbatim (jobId/status/error — FR-T5-011, no fake success); success auto-selects new artifactId.
- Artifacts list (raw status badge/role/createdAt, click→candidate load), empty state, job error lines verbatim, working-image rebuild (ok+png → img + merged count; ok-without-png → `workingImage.none`; refusal → `code:detail`).
- House pattern: Partial bridge face via windowShim, per-concern seq counters (page/candidate share `loading`; send/decide/working own flags), page-switch invalidation + selection reset, noChannel inline per action, i18n via `t()`, existing CSS classes only.

**(c) tsc/eslint:** see (a) — both clean.

**(d) Missing i18n keys / deviations:** none — all 65 `editor.cleanup.*`/`editor.maskEditor.*` keys existed; parity test (ج8) proves ar=en coverage with real translations. Only deviation: eslint-clean `Record<string, unknown>` casts in tests instead of the house `any` casts (mandated by 0-new-warnings constraint).

**(e) Files touched:** `src/renderer/editor/CleanupReviewPanel.tsx` (stub → 767-line full implementation), `tests/ui/cleanup-review.test.tsx` (new, 594 lines, 11 tests).
```

---

## P16-W3 (Task 2-c) — محرّر الأقنعة فوق محرك P07

```
**P16-W3 / Task 2-c — COMPLETE**

**(a) Tests:** 12/12 green in `tests/ui/mask-editor-panel.test.tsx` (jsdom, createRoot/act, review-list pattern). Regression: `tests/ui/review-list.test.tsx` 8/8 still green.

**(b) Feature checklist (MaskEditorPanel.tsx, full impl replacing stub):**
- Bridge `MaskBridge = Partial<Pick<ZenithApi,'maskCreate'|'maskEdit'|'maskPreview'|'maskState'>>` via windowShim; every call guarded → inline `noChannel`, never throws.
- CREATE box: kind select (clean/repair/inpaint/protect, default `clean`), create button → `maskCreate({projectId, pageId, kind})` → stores documentId, reloads state+preview; `noPage` error when page missing; disabled while creating/projectless.
- PAINT PAD (`mask-pad`, 280×200, position:relative, hint text): dual pointer+mouse handlers mapped to same start/move/end (documented for jsdom), coords relative to `getBoundingClientRect` via `Math.round`, points capped at 4096 (P07).
- TOOL select brush/eraser/rect only (تحكيم 16-10-د), RADIUS input (`radius-input`) clamped 1..500 integer (`Math.round`).
- APPLY (`apply-stroke`): brush/eraser → `{tool,points,radius}`; rect → `{tool:'rect',points:[],radius,box:{x:min,y:min,w:max(1,|dx|),h:max(1,|dy|)}}`; `maskEdit` with `change:'stroke'+combine:'merge'` or `'erase'`; success clears pad + reloads; REPEAT (`repeat-stroke`) resends lastStroke.
- PREVIEW: `mask-preview-img` with `data:image/png;base64,` src + paintedPx line + `v{version}`; VERSIONS list (version/author/createdAt/paintedPx); noDocument state; seq counter + busy guard + verbatim inline errors.
- Arabic header citing PHASE 16 · محرك P07 فوق IPC · تحكيم 16-7/16-9/16-10-د.

**Tests cover:** create payload+state/preview follow-up; brush points exact-match + repeat; eraser→`erase` (no combine); rect via mouse path {10,10,50,40} + 0-size→1×1; radius 9999→500, 250.7→251, 0.5→1 (all integers); preview img+stats; 2 versions; noChannel (all 4 members removed); maskEdit rejection verbatim (stroke retained); dynamic i18n parity (19 keys, ar≠en); EditorWorkspace toggle smoke; bonus ج12 noPage guard.

**(c)** `tsc -p tsconfig.web.json --noEmit`: **0 errors**. `eslint` on both files: **0 errors / 0 warnings** (Node's MODULE_TYPELESS_PACKAGE_JSON stderr is a pre-existing config-loading notice, not a rule finding).

**(d) Deviations:** none material. (1) Erase-vs-stroke wrapper decided by `stroke.tool` (not current tool) so REPEAT resends correctly — spec behavior preserved for fresh strokes. (2) Pad hidden until a document exists (noDocument line replaces it) — matches spec's "No document yet" reading. (3) `opts: undefined` sent literally per spec. All 19 i18n keys pre-existed — zero keys added.

**(e) Files touched:** `src/renderer/editor/MaskEditorPanel.tsx` (413 lines, replaced stub), `tests/ui/mask-editor-panel.test.tsx` (569 lines, new). Nothing else.
```

---

## سجل الجلسة (خلاصة مركزية)

- 3 وكلاء كتابة (W1/W2/W3) بالتوازي فوق الأساس المركزي المجمد (العقد +
  المعالجات + التسجيل + الجسر + i18n + التركيب — كتبها المركز أولاً).
- اصطيادان حقيقيان من W1 أُصلحا مركزياً (16-11) قبل الالتزام؛ تثبيتان
  مجمّدتان من طبقات «صفر توصيل» حُدِّثتا بمسوّغ موثق في نص الاختبار نفسه.
- البطارية النهائية: 160 ملفاً / 2513+1skip · tsc مزدوج 0/0 · eslint
  0 أخطاء/213 تحذيراً (بلا تغيير) · build ✓.
