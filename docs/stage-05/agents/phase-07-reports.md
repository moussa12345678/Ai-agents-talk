# STAGE 05 — PHASE 07 AGENT REPORTS (VERBATIM ARCHIVE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Phase 07 (Mask Creation & Editing · FR-T5-007 · acceptance-matrix row 7) · 2026-11-09.
10 real Task-tool subagents (P07-F01..F10) in four waves: F01..F05 parallel read-only forensics/design → F06 engine ∥ F07 validation+IPC hardening → F08 unit tests ∥ F09 integration round-trip → F10 adversarial + full battery. Main Agent = sole committer, central verifier, integrator (owner's standing directive, ledger session-5).

Archive notes (honesty register): reports are archived as received, trimmed only of Task-tool boilerplate (ID/Type/Model/Tokens/Resume lines). **Infrastructure failures this phase, all documented**: (a) F02 and F04 first launches died on a subagent-infrastructure error ("failed to initialize server vibe-coding … 500 Internal Server Error") producing no reports — both were relaunched with tightened briefs; the archived reports are the retries'. (b) F03's sandbox tools failed on EVERY invocation (13 attempts across 5 tools) — it refused to fabricate, delivered its design with every [F] item flagged UV (unverified), and the Main Agent performed the recovery verification pass itself (all UV items cleared: `regions.locked` schema.sql:46, bubbles write-dead 0 INSERTs, store surfaces read by eye). (c) A Main-Agent probe script needed three iterations (top-level await → module resolution → schema FK) — archived here for honesty about central-verification mechanics.

---

## P07-F01 — Forensic Mask Surface Census (READ-ONLY)

Repo `/home/z/my-project/fresh-clone-s5p06`, branch `stage-5/ai-cleaning-redrawing` @ `a608c4b`. No files modified/created/committed.
Legend: **[F]** = verified by direct read/grep (file:line given) · **[H]** = hypothesis/inference.

### §1 maskOps editing API
- **MaskStroke** [F] `src/shared/editor/ballon.ts:85-97`: `{ tool: MaskToolKind; points: {x,y}[]; radius: number; box?: BBox; polygon?: number[][]; seed?: {x,y}; tolerance?: number }`.
- **MaskToolKind** [F] ballon.ts:83: `'brush'|'eraser'|'rect'|'ellipse'|'polygon'|'lasso'|'wand'|'inpaint-brush'` (8 tools). **MaskCombineOp** [F] ballon.ts:99: `'replace'|'merge'|'subtract'`.
- **MaskBuffer** [F] `maskOps.ts:10-15`: `{width,height,data:Uint8Array}` single-channel (0=outside, 255=inside); `createMask(w,h)` = `new Uint8Array(w*h)` [F] maskOps.ts:17-19; `cloneMask` :21-23.
- **magicWand** [F] maskOps.ts:118-165: `(image:{width,height,rgba:Uint8Array}, seed, tolerance, into:MaskBuffer) → {pixels}`; scanline span flood-fill (stack :134, spans :139-162); match rule `dr²+dg²+db² ≤ tolerance²·3` (:132,:181); writes `into.data=255` (:145); out-of-bounds seed → `{pixels:0}` (:127). **Fact: requires a decoded RGBA image** — and `engineDispatch.applyMaskStrokes` passes NO image (`applyStrokes(base, strokes, combine)` 3-arg, engineDispatch.ts:227), so wand strokes are silently dropped via `if (s.seed && image)` [F] maskOps.ts:279 → **[H] wand is dead on the IPC path today**.
- **combineMask** [F] maskOps.ts:186-196: throws on dimension mismatch (:187-189); merge=max(t,s) :191; subtract: s>0→0 else t :192; replace: t=s :193; mutates+returns target.
- **invertMask** [F] maskOps.ts:198-201: in-place `>0→0 else 255`.
- **morphBox(m, radius, dilate)** [F] maskOps.ts:204-242: separable box (horizontal :214-226, vertical :229-239); `radius≤0` no-op :205; boundary semantics OpenCV-neutral — out-of-bounds counted as `neutral = dilate?0:1` (:211), erode needs full window `acc≥2r+1` (:220,:233), dilate fires `acc>0`; P20/PL3-117 ghost-edge fix documented :207-210.
- **applyStrokes dispatch** [F] maskOps.ts:252-291: clones base→`layer` (:258), fresh `strokesMask` (:259). Pass 1 (:260-282): brush|inpaint-brush→`stampStroke` (:262-264); **eraser skipped** (:266-267); rect→`stampRect` if `s.box` (:268-270); ellipse→`stampEllipse` if `s.box` (:271-273); polygon|lasso→`stampPolygon` if ≥3 verts (:274-277); wand→`magicWand` tol default 24 (:278-280). Pass 2 (:283-289): eraser stamps a separate mask then `combineMask(strokesMask, eraser, 'subtract')` (:285-287) — **eraser subtracts from the stroke accumulation, not from the base**. Final `combineMask(layer, strokesMask, combine)` (:290).
- Stamps [F]: stampCircle :27, stampStroke :44, stampRect :62, stampEllipse :72, stampPolygon :91. PNG via sharp raw 4-ch [F] maskOps.ts:293-312.

### §2 Legacy persistence
- **masks DDL** [F] `src/main/db/schema.sql:95-103`: id PK; page_id NOT NULL FK→pages ON DELETE CASCADE; layer_id; region_id; kind NOT NULL; polygon TEXT NOT NULL; source NOT NULL. **No raster, no timestamps, no versioning.**
- **upsertMask** [F] `projectService.ts:374-383`: `INSERT … ON CONFLICT(id) DO UPDATE SET kind, polygon, source` → **overwrite-in-place**; page/layer/region never updated on conflict; zero versioning. `deleteMask` :385-387 — **zero callers** (grep `deleteMask`: definition only).
- **getMasks** [F] projectService.ts:475-486: `SELECT * FROM masks WHERE page_id=?`, snake→camel, polygon `jsonParse`.
- **Mask** [F] `src/shared/domain/types.ts:186-194`: `{id, pageId, layerId:string|null, regionId:string|null, kind:'clean'|'repair'|'inpaint', polygon:number[][], source:'ai'|'manual'}`.
- **applyMaskStrokes** [F] `engineDispatch.ts:213-257`: `(projects, projectId, pageId, maskId, strokes, width, height, combine='merge', actor='user') → {mask, paintedPx}`; openProject :224; `createMask(width,height)` :226; applyStrokes w/o image :227; paintedPx recount :228-229; `strokesToPolygonApprox` :230 (def :260-276: polygon verts ≥3 → box corners → first/last point); mask kind `'inpaint'` :236, source `actor==='agent'?'ai':'manual'` :238; upsertMask :240; **history row :241-252**: kind `` `${actor}:mask-strokes` `` :244, payload `{strokes, maskId, paintedPx}` :245, **inverse `{maskId, cleared:true}`** :246 — **[H] marker-only inverse**: no prior polygon/raster captured, and upsert already overwrote it ⇒ true undo impossible.
- Agent caller [F] `zenithAgent.ts:362-366`: rect stroke over region bbox, dims `page?.width??1000`/`page?.height??1400`, combine `'replace'`, actor `'agent'`, maskId `` `${ctx.pageId}:mask:agent` ``.

### §3 New substrate (`src/main/services/cleaning/cleanupStore.ts`)
- **MaskDocumentInsert** [F] :99-102: `{id?, pageId, regionId?:string|null, kind:MaskDocumentKind, imageHash, width, height}`.
- **MaskVersionInsert** [F] :104-110: `{documentId, version:number, png:Uint8Array, width, height, sourceImageHash, sourceWidth, sourceHeight, strokes?:unknown[], paintedPx?:number|null, author:'user'|'agent', parentVersionId?:string|null}`.
- **MaskDocumentKind** [F] `src/shared/cleaning/model.ts:96`: `'clean'|'repair'|'inpaint'|'protect'`; MaskVersionChange :121-123 (incl. 'feather' — value only).
- **insertMaskDocument** [F] :371-395: derived anchor = `entity.imageVersion {pageId, lineage:'original', version:0, contentHash:input.imageHash, width, height}` (:377-380); activeVersion 0 :381; validateMaskDocument gate :383; INSERT with `current_version_id` NULL :389-393; id=`newId('mdoc')` :372.
- **insertMaskVersion** [F] :401-468: `MASK_DOCUMENT_NOT_FOUND:<id>` :410; `newId('mver')`/`newId('masset')` :411-412; sha=sha256Hex(png) :414; neutral `change:'create'` :416-421; two imageVersionRef guards — source original v0 :424-428 + mask-overlay lineage w/ computed sha :429-434; **`MASK_VERSION_EXISTS:<docId>:<version>` pre-disk** :438; mkdir + writeOnce :439-440; single tx: mask_assets INSERT :450-452, **mask_versions INSERT with `JSON.stringify(row.strokes)` — strokes persist as JSON at :459** (:454-461), UPDATE mask_documents.current_version_id :462-464.
- **write-once** [F] :177-181: `<file>.tmp`→`renameSync`; collisions rejected by callers before disk (comment :176). Other collision codes [F]: `CANDIDATE_EXISTS` :499, `ACCEPTED_EXISTS` :579, `INVALID_INPUT:<codes>` :150.
- **Asset layout** [F] :131,:135-137: `assets/masks/<documentId>/v<version>.png`.
- DDL [F] schema.sql: mask_documents :211-223 (current_version_id :219); mask_assets :225-236 (sha256, bytes); mask_versions :238-253 — strokes TEXT NOT NULL DEFAULT '[]' :247, UNIQUE(document_id,version) :251; cleanup_jobs :255-274; cleanup_artifacts :276-299 (partial unique live-ACCEPTED :298-299); cleanup_reviews :301-310.

### §4 S5-011 gap (verbatim)
- Handler [F] `ipc.ts:363-368`: `ipcMain.handle(IPC.maskApplyStrokes, (_e, req:{projectId;pageId;maskId;strokes:MaskStroke[];width:number;height:number;combine?…})` → `engines.applyMaskStrokes(…, req.strokes, req.width, req.height, …)` — **no runtime validation of width/height/strokes**; sync handler, errors reject the invoke.
- Contract [F] `contracts/ipc.ts:358`: `maskApplyStrokes(req:{…; strokes:unknown[]; width:number; height:number; combine?}): Promise<{paintedPx:number}>` — compile-time shape only.
- Sink [F] engineDispatch.ts:226 → maskOps.ts:17-19: `createMask(w,h)` = `new Uint8Array(w*h)`. **OOM math [F-arithmetic]**: 100000×100000 ⇒ 10¹⁰ B = 10 GB main-process allocation; 46341×46341 ≈ 2.147×10⁹ > 2³¹−1 ⇒ RangeError; any w·h ≥ ~4 GB fails/OOMs. Negative ⇒ RangeError; NaN ⇒ silent empty mask; non-array strokes ⇒ TypeError at maskOps.ts:260 (`for..of`). **[H]** a buggy/hostile renderer can crash or OOM main via one invoke.

### §5 Channels-gate legality verdict
- Pin scope [F] `gate-lib.ts:91-94`: `CHANNEL_PIN_FILES = ['src/main/services/pipeline/runtime.ts','src/main/services/export/exportService.ts']` **only — ipc.ts is NOT channel-pinned**. Section (1) [F] `channels-ok.ts:74-105`: worktree violations = rows whose status≠`'M'` or path ∉ `CHANNEL_ALLOWED_MODIFICATIONS` (=`['src/main/services/pipeline/runtime.ts']` :43-45) among pin files (:75-83); plus `git diff --quiet 0db1552..HEAD -- STRICT_CHANNEL_PIN` (:96-98).
- Bridge section [F] channels-ok.ts:109-118: `BRIDGE_FILES=[src/shared/contracts/ipc.ts, src/main/ipc.ts, src/main/preload.ts]`; `bridgeTouched` = worktree rows>0 OR committed diff since 0db1552 (:114-118). Touching ipc.ts sets bridgeTouched=true ⇒ mandatory registration of expected channels (default `'text:layout'` :57) in all three files — regexes `inContracts` :135-136, `inIpc` `ipcMain\.handle\(\s*IPC\.<key>` :137, `inPreload` :138-139.
- **VERDICT [F-grounded]: modifying the existing ipc.ts handler (add validation, no new channel, no contracts/preload change) PASSES channels-ok** — (a) ipc.ts ∉ CHANNEL_PIN_FILES so section (1) is untouched; (b) 'text:layout' registration already satisfied: contracts/ipc.ts:78, ipc.ts:333, preload.ts:50 ⇒ regOk stays true (channels-ok.ts:126-144). Caveat [H]: holds only if no other bridge file is touched and the run passes no extra `--channels` entries.
- **All pinned paths [F]** gate-lib.ts: `FROZEN_PATHS` :37-40 = `src/main/services/typesetting/`, `src/shared/typesetting/` (allowed additions :45-48: computeTextLayout.ts, computeEffectsRender.ts); `DEPS_PIN_FILES` :82-88 = `src/shared/domain/{types,digits,unicode,validation}.ts` + `src/shared/editor/ballon.ts`; `CHANNEL_PIN_FILES` :91-94 (above); `AGENT_PIN_PATHS` :97-100 = `src/main/services/agent/` + `src/main/services/editor/engineDispatch.ts`; `CORPUS_FILE` :103 = `tests/fixtures/typography-corpus/corpus.json`.
- **Confirmation [F]**: `src/main/services/cleaning/**`, `src/shared/cleaning/**`, `tests/**` appear in NO pin list (only the single corpus.json fixture).

### §6 Legacy masks-table consumers census
- **Readers**: table read ONLY via `getMasks` (projectService.ts:476), called ONLY at `ipc.ts:280` inside the `IPC.pageGet` handler (ipc.ts:269) — masks ride along in page payloads to renderer. exportService/runtime: ZERO references (grep `FROM masks|INTO masks|UPDATE masks` → only projectService.ts:376,:386,:476) [F].
- **Writers**: `upsertMask` ← engineDispatch.ts:240 ← `applyMaskStrokes` ← (i) ipc.ts:364 (channel `mask:apply-strokes`, actor 'user'); (ii) zenithAgent.ts:362 (actor 'agent') [F].
- **Renderer callers of `mask:apply-strokes`: ZERO** [F] — src-wide grep `maskApplyStrokes|mask:apply-strokes|applyMaskStrokes` hits only contracts/ipc.ts:79, ipc.ts:363-364, preload.ts:58 (bridge exposure only), zenithAgent.ts:362, engineDispatch.ts:213. No `src/renderer/**` hit ⇒ channel is main-process-only in practice.
- **'feather'**: appears ONLY as enum value in MaskVersionChange (shared/cleaning/model.ts:123) + frozen allowed-values list (shared/cleaning/validation.ts:118) — **zero implementation anywhere in src/** [F].

### §7 TS/eslint coverage
- tsconfig.node.json include [F] :25: `["src/main/**/*.ts","src/shared/**/*.ts","tests/unit/**/*.ts","tests/integration/**/*.ts"]` ⇒ covers `src/main/services/cleaning/**` AND `tests/unit/**`; strict + noUncheckedIndexedAccess [F] :8-9.
- eslint flat config [F] `eslint.config.js:6` ignores: `['dist/**','release/**','node_modules/**','coverage/**','tests/tmp/**']` — nothing relevant ignored.

### Hypotheses (unverified, for panel)
1. Wand unusable via IPC until a decoded image is threaded into `applyStrokes` (engineDispatch.ts:227 passes no 4th arg). 2. History `inverse {maskId, cleared:true}` (engineDispatch.ts:246) cannot restore prior polygon — overwrite already happened. 3. S5-011 OOM/RangeError reachable from renderer via single invoke (validation absent end-to-end). 4. Channels verdict caveat re extra `--channels` args. 5. Legacy `masks` rows still shipped to renderer via pageGet though no UI edits them — Phase-07 must decide dual-write vs migration vs read-only compat.

**Next actions**: clamp/validate (integer >0, w·h ≤ page-dims sanity cap, strokes array + tool whitelist) inside the existing ipc.ts:363 handler (gate-legal per §5); thread decoded image for wand; decide legacy-vs-mask_documents persistence strategy.

---

## P07-F02 (RETRY) DESIGN REPORT — `src/main/services/cleaning/maskEditor.ts` (FR-T5-007)

**Substrate [F]** (centrally verified + within budget): `MaskBuffer` single-channel 0/255 [F maskOps.ts:10-15]; `createMask`:17, `cloneMask`:21, `magicWand`:118; `combineMask` throws on dims mismatch, merge=max, subtract=src>0⇒0 [F maskOps.ts:186-196]; `invertMask` >0⇒0 else 255 [F :198-201]; `morphBox` separable box dilate/erode, out-of-bounds neutral, O(w·h) per call [F :203-242]; `applyStrokes(base,strokes,combine,image?)` — wand fires only `if (s.seed && image)` [F :252-290, esp. 278-279]; **`maskToPng`/`pngToRgba` are ASYNC** [F :295, :309]. Store: `MaskDocumentInsert {id?,pageId,regionId?,kind,imageHash,width,height}` [F cleanupStore.ts:99-102]; `insertMaskDocument(db,input)` — **no projectDir** [F :371-374]; `MaskVersionInsert {documentId,version,png,width,height,sourceImageHash,sourceWidth,sourceHeight,strokes?:unknown[],paintedPx?,author,parentVersionId?}` [F :104-110]; `insertMaskVersion`: throw-code precedent `MASK_DOCUMENT_NOT_FOUND` [F :410]; change neutral 'create' [F :416-419]; `maskAssetPath`+`writeOnce` ⇒ `MASK_VERSION_EXISTS` on retry [F :436-440]; strokes `JSON.stringify` [F :459]; `current_version_id` auto-UPDATE [F :462-464]. Model: kind clean|repair|inpaint|protect [F model.ts:96]; `activeVersion` [F :104]; `MaskVersionChange` 10 values [F :121-123]; `MaskVersion{change,strokes:unknown[],paintedPx,actor,parentVersionId}` [F :125-136]. Pinned (consume only, never modify): `MaskToolKind` 8 tools [F ballon.ts:83]; `MaskStroke{tool,points,radius,box?,polygon?,seed?,tolerance?}` [F :85-97]; `MaskCombineOp` [F :99]. Wand source: `projectService.getPageById(db,pageId)`→Page with `originalPath` [F projectService.ts:262, :244].

### §1 Envelope — NEW `src/shared/cleaning/maskStrokes.ts` (NOT ballon.ts: DEPS-PINNED)
[F] strokes column is `unknown[]` raw-serializable [F model.ts:131] round-tripped as JSON [F cleanupStore.ts:459] ⇒ envelope must be JSON/StructuredClone-safe (strings/numbers/booleans/arrays only; NO Uint8Array/Date/Map — raster bytes never enter strokes).
[D] Exact discriminated union (imports `MaskVersionChange` from model.ts; `MaskStroke`/`MaskCombineOp` types from ballon.ts):
- `{ v:1; change:'create'; params: Record<string,never> }`
- `{ v:1; change:'stroke'; params:{ strokes: MaskStroke[]; combine: MaskCombineOp } }`
- `{ v:1; change:'invert'; params: Record<string,never> }`
- `{ v:1; change:'merge'; params:{ sourceDocumentId: string } }` · `{ v:1; change:'subtract'; params:{ sourceDocumentId: string } }`
- `{ v:1; change:'expand'; params:{ radius:number } }` · `{ v:1; change:'shrink'; params:{ radius:number } }` · `{ v:1; change:'feather'; params:{ radius:number } }` (radius integer ≥1)
- `{ v:1; change:'erase'; params:{ strokes: MaskStroke[] } }` (stamping tools only — §3)
- `{ v:1; change:'restore'; params:{ restoreFrom:number } }` (version k)
All leaves plain [F ballon.ts:85-97] ⇒ clone-safe. [D] `isMaskEditEnvelope(x): x is MaskEditEnvelope` — object, `v===1`, change ∈ 10, per-change leaf checks (Array.isArray+element shapes, combine ∈ 3, ids strings, radius int≥1). [D] `decodeEnvelope(strokes:unknown[]): { change; envelope|null }` — reads element 0: valid ⇒ its change; else **'create' + null** (07-1: never guess; legacy/foreign rows decode as 'create').

### §2 Function surface
[D] **Recommend ONE entry** `applyMaskEdit` + helpers. Why: (a) §3 pipeline is byte-identical across 8 raster ops ⇒ guards/invariants exist in exactly one place (no per-op drift); (b) `MaskEditInput` mirrors envelope 1:1 so persisting the op's own envelope is mechanical; (c) single write path ⇒ uniform write-once retry semantics; (d) smallest export surface to gate/test. Per-op functions would clone the pipeline 10×.
[D] `MaskEditOptions { actor: Actor; protectDocumentId?: string|null; overrideLocked?: boolean; rationale?: string }`; `MaskEditInput` = 9-member union mirroring §1 (no 'create') — **NO width/height fields anywhere** (07-5: dims only from doc anchor).
[D] `async applyMaskEdit(db, projectDir, documentId, edit, opts): Promise<MaskVersion>` — async forced by pngToRgba/maskToPng [F maskOps.ts:309,295]; runs §3, persists n+1, returns decoded version whose `change === edit.change` (truthful boundary per 07-1).
[D] `async createMaskDocument(db, projectDir, {pageId, regionId, kind, imageHash, width, height, actor})` → `{document, version}`: `insertMaskDocument(db,{…})` [F :371] (anchor = these inputs [F :374]); seed v1 = `maskToPng(createMask(width,height))` empty raster ⇒ `insertMaskVersion({version:1, png, width,height, sourceImageHash:imageHash, sourceWidth/Height:width/height, strokes:[{v:1,change:'create',params:{}}], paintedPx:0, author:actor, parentVersionId:null})` — row already stamps 'create' [F :419] so row+envelope agree.
[D] `getMaskPreview(db, projectDir, documentId)` → `{png: readFileSync(active asset) AS-IS (no threshold ⇒ feather ramps pass through, 07-3); version:activeVersion; paintedPx; width; height; contentHash}` — current_version_id → mask_versions ⋈ mask_assets (file_path/sha256 [F cleanupStore.ts:450-452]).
[D] `listMaskVersions(db, documentId)` → decoded `MaskVersion[]` ascending — SELECT ORDER BY version; per row `decodeEnvelope` ⇒ change or 'create' fallback [07-1]; entity shape [F model.ts:125-136]. No projectDir (pure DB read).
[D] `getMaskDocumentState(db, documentId)` → `{document, activeRow, regionLocked: boolean|null, versionCount}` (lock via ONE SELECT, §5).
[D] `assertMaskDocumentEditable` INTERNAL: doc exists else `MASK_DOCUMENT_NOT_FOUND:<id>` [F :410 precedent]; kind ∈ 4 [F model.ts:96]; protect+stroke-class ⇒ rationale required.

### §3 Per-op raster pipeline (ops stroke|invert|merge|subtract|expand|shrink|feather|erase; create/restore bypass)
1. Load doc row {id,page_id,region_id,kind,width,height,current_version_id} (1 SELECT); missing ⇒ `MASK_DOCUMENT_NOT_FOUND:<id>`.
2. Load active version row (id,version,file_path,paintedPx) via current_version_id; missing ⇒ `MASK_VERSION_NOT_FOUND`.
3. `readFileSync(join(projectDir, file_path))` — active asset bytes.
4. `await pngToRgba` [F :309]; **binary round-trip**: `buf.data[i] = rgba[i*4+3] >= 128 ? 255 : 0` (mask value in alpha; ≥128 INCLUSIVE — 07-3; feather-of-feather therefore consumes prior ramp correctly).
5. Dispatch: **stroke** → `applyStrokes(buf, strokes, combine, wandImage?)` [F :252-290]. **erase** → `applyStrokes(buf, strokes, 'subtract')` [F :290]; [D] reject tool 'eraser' inside erase params (double-negative) ⇒ `MASK_ERASE_TOOL_INVALID`. **invert** → `invertMask(buf)` [F :198-201]. **merge/subtract** → source doc row (1 SELECT): same page_id else `MASK_SOURCE_PAGE_MISMATCH:<srcPage>:<targetPage>`; source row w/h MUST equal target anchor dims else `IMAGE_DIMS_INVALID` (row-level pre-check, 07-5); source raster = decode(its active asset) threshold-binary; `combineMask(buf, src, 'merge'|'subtract')` [F :186-196] (its dims guard [F :187-189] = 2nd net). **expand** → `morphBox(buf, r, true)` [F :204-242]; **shrink** → `morphBox(buf, r, false)`. **feather** → algorithm below.
6. **Protection clip BEFORE persist** (invariant #4): if `opts.protectDocumentId` — decode protect doc's active asset threshold-binary `pr`; `pr` dims MUST equal anchor dims else `IMAGE_DIMS_INVALID`; `next = combineMask(next, pr, 'subtract')` [F :192]. Applies to all 8 raster ops. NOT to restore (byte-fork already embodies version-k-era protection).
7. **Dims assert**: `next.width/height === doc anchor` else `IMAGE_DIMS_INVALID:<w>x<h>vs<aw>x<ah>`. Ops cannot drift dims (clone of base [F :258], combine guard [F :187], same-size morph [F :240]).
8. **paintedPx = COUNT data[i]>0** (pixels, never bytes — invariant #6); feather counts on α≥128 view (07-3). [D] No rejection at 0 — erase-to-empty/invert-of-full are truthful states; persist 0.
9. `await maskToPng(next)` [F :295] ⇒ `insertMaskVersion({version: activeRow.version+1, png, width/height: anchor, sourceImageHash/sourceWidth/sourceHeight: anchor fields, strokes:[envelope(edit)], paintedPx, author:opts.actor, parentVersionId:activeRow.id})` [F :401-467]; store advances current_version_id [F :462-464].

**Feather (deterministic, ONLY morphBox + integer loops — no distance transform):** input binary B, r≥1. (1) `E_0=B`; `E_k = morphBox(E_{k-1},1,false)` k=1..r (successive radius-1 boxes = box-r erosion). (2) `D_0=B`; `D_k = morphBox(D_{k-1},1,true)`. (3) Signed depth s(p)∈[-r,+r]: p∈B ⇒ s = max k with p∈E_k (0..r; r=core); p∉B ∧ p∈D_r ⇒ s = −min j≥1 with p∈D_j; else α=0 (outside ±r band ⇒ ramp strictly within ±r of binary edge, 07-3). (4) **α(p) = 25 + Math.round(205·(s+r)/(2r))** ⇒ α(-r)=25 … α(+r)=230 — the 25..~230 ramp; no 255 anywhere in a feathered asset; next-op threshold α≥128 retains s ≳ −0.09r (footprint shrinks ≈ r/2 per side, 07-3). (5) paintedPx = count(α≥128). Fixtures (invariant #7): r=1 ⇒ s∈{-1,0,1} ⇒ α∈{25,128,230} — threshold ⇒ EXACT pre-feather footprint; r=2 ⇒ α∈{25,76,128,179,230} — 76 dropped / 128 kept; **127 unreachable** (proves ≥128 inclusive, not rounding luck). Integer-only ⇒ bit-stable (hash-twice test).

### §4 Version chain
- n+1 from current_version_id's row: `version = activeRow.version+1`, `parentVersionId = activeRow.id` [F cleanupStore.ts:109,:443]; every insert updates current [F :462-464] ⇒ current≡max; engine defensively asserts equality else `MASK_CHAIN_DIVERGED`.
- Write-once: `maskAssetPath(docId,version)` + `existsSync` ⇒ `MASK_VERSION_EXISTS:<docId>:<version>` [F :436-438] — retried edit surfaces it; caller treats as idempotence-complete.
- **restore**: k ∈ 1..active; `k===active` ⇒ throw `MASK_RESTORE_NOOP:<k>`; raster = OLD version k asset bytes readFileSync **AS-IS** (byte-fork: no pngToRgba round-trip, no re-raster, no protection clip); dims assert still enforced (guards corrupt foreign asset); insert v=active+1, strokes=[{v:1,change:'restore',params:{restoreFrom:k}}], **paintedPx = old row's paintedPx AS-IS** [D: metadata forks with bytes; recount would disagree on soft assets], parent=activeRow.id.
- merge/subtract source: same page, any kind of 4 [F model.ts:96], dims === target anchor (pre-check + combineMask net [F :187-189]); source READ-ONLY (0 inserts on source doc).

### §5 Locked / protect (07-2)
- Lock probe: ONE SELECT `SELECT locked FROM regions WHERE id=?` on doc.region_id (null ⇒ unlocked) [D; regionId on doc F model.ts:101, cleanupStore.ts:100].
- locked=1 ⇒ REJECT stroke/erase/merge/subtract/expand/shrink/feather with **`MASK_REGION_LOCKED:<regionId>`** unless `opts.overrideLocked===true`. **invert ALWAYS rejected on locked** (override does not bypass — unlock first; same code + hint). **restore allowed** (history navigation). [D] createMaskDocument on locked region allowed (new doc, nothing overwritten); subsequent stroke edits still blocked.
- kind 'protect': editable directly (it's just a mask); stroke-class ops {stroke,erase,expand,shrink,feather} REQUIRE `opts.rationale` non-empty else `MASK_PROTECT_RATIONALE_REQUIRED`; invert/merge/subtract/restore exempt. Rationale is call-site contract ONLY (not persisted — §1 envelope stays exact; audit trail = Phase-16 IPC).
- Protection clip (§3 step 6) orthogonal to kind: `opts.protectDocumentId` may be any doc (typically 'protect').

### §6 Wand threading (07-4)
- If edit's strokes contain tool 'wand' with seed [F ballon.ts:83,94-95; maskOps.ts:278-279]: engine loads ANCHORED ORIGINAL — `projectService.getPageById(db, docRow.page_id)` [F projectService.ts:262] → `page.originalPath` [F :244] → readFileSync (**read-only**) → `await pngToRgba` [F :309] → passed as applyStrokes 4th arg `{width,height,rgba}` [F :252-256]. Original NEVER written (invariant #1).
- Dead-wand guard [D]: wand present but page/original missing ⇒ `MASK_ORIGINAL_NOT_FOUND:<pageId>` — applyStrokes SILENTLY skips wand without image [F :278-279]; engine converts the silent skip into a loud throw (invariant #8). Original dims ≠ anchor ⇒ `IMAGE_DIMS_INVALID` (seed coordinates are mask-space).

### §7 Engine does NOT (defer register)
No IPC channels (Phase 16) · no CommandStack undo (restore IS the mechanism) · no GC of versions/assets · no preview caching (getMaskPreview always re-reads) · no auto-protection derivation (bubbles write-dead — 0 INSERTs verified) · no re-raster of restore forks · no caller-supplied width/height (07-5).

### §8 Invariants → one test each
1. **Originals never written**: fs-write spy on full engine run ⇒ only paths under assets/masks/<docId>/ [F cleanupStore.ts:436-439]; wand case additionally asserts original opened read-only.
2. **Write-once**: identical applyMaskEdit twice ⇒ 2nd throws `MASK_VERSION_EXISTS:<docId>:<n>` [F :438]; row count unchanged.
3. **Chain monotonic + parent**: m edits + restore(k): versions 1..m+1 contiguous; parent(v_i)=id(v_{i−1}); parent(v_{m+1})=id(v_m) despite fork from k; current_version_id=id(v_{m+1}) [F :462-464].
4. **Protection subtract-before-persist**: protect doc fully painted; covering stroke ⇒ stored PNG has 0 pixels α≥128 on protect footprint (decode-and-count).
5. **Dims discipline**: source asset off by 1px ⇒ `IMAGE_DIMS_INVALID`; MaskEditInput has no w/h fields (compile-time).
6. **paintedPx = pixel count**: paintedPx === count(data>0); ≠ png.byteLength (assert paintedPx < byteLength).
7. **Feather boundary 127/128**: r=1 ⇒ {25,128,230}, threshold ⇒ pre-feather footprint; r=2 ⇒ 76 dropped/128 kept, 127 unreachable.
8. **Wand needs decoded image**: original removed ⇒ `MASK_ORIGINAL_NOT_FOUND` — never a silent no-op stroke [F :278-279].

**Throw codes** (colon-payload `Error` messages, precedent [F cleanupStore.ts:410]): `MASK_DOCUMENT_NOT_FOUND` · `MASK_VERSION_NOT_FOUND` · `MASK_VERSION_EXISTS` (store [F :438]) · `MASK_REGION_LOCKED:<regionId>` (07-2) · `MASK_RESTORE_NOOP:<k>` · `MASK_SOURCE_PAGE_MISMATCH:<src>:<target>` · `IMAGE_DIMS_INVALID:<got>vs<anchor>` · `MASK_PROTECT_RATIONALE_REQUIRED` · `MASK_ORIGINAL_NOT_FOUND:<pageId>` · `MASK_ERASE_TOOL_INVALID` · `MASK_CHAIN_DIVERGED` (defensive).

**Impl notes for followers**: (1) applyMaskEdit/createMaskDocument async [F maskOps.ts:295,309]; (2) import ballon.ts types only — pinned; (3) exactly ONE envelope element per insertMaskVersion.strokes [F :108]; (4) author 'user'|'agent' [F :109]; (5) all SELECTs parameterized; engine adds NO tables/columns — typed envelope rides existing strokes JSON (07-1).

---

## P07-F03 DESIGN REPORT — Protection + Preview + Save/Load (FR-T5-007)

**VERIFICATION BLOCKER (archived as received):** total tool outage — All sandbox tools (Read, Bash, LS, Glob, Grep) failed on every invocation this session — 13 attempts across all five tools returned bare "tool call failed", including trivial probes (`echo alive`). Zero repository lines were read. Per this panel's honesty norms I will NOT fabricate reads: every [F] claim below is flagged UV (unverified — sourced from the Main Agent's task brief or prior-audit claims, not my own reads) and must be re-verified before the design freezes. The [D] layer stands on its own logic. [Main-Agent recovery note: the recovery pass was performed centrally — all UV items cleared: regions.locked exists (schema.sql:46), bubbles table write-dead (0 INSERT INTO bubbles across src/), store surfaces verified by direct read.]

### [F] CENSUS OF FACTS — ALL UNVERIFIED (tool outage)
- F1 `src/shared/cleaning/model.ts:59-107` — MaskGeometry; RegionRef{locked}; ProtectedAspect = 'bubble-border'|'tail'|'shading'|'texture'|'screentone'|'face'|'hair'|'clothing'|'shadow'; MaskDocumentKind incl. 'protect'; MaskDocument. [UV→cleared]
- F2 `src/main/db/schema.sql` — regions DDL incl. `locked` col; bubbles DDL exists; masks tables exist. [UV→cleared]
- F3 Prior audit: **zero `INSERT INTO bubbles` anywhere in src/** ⇒ bubbles table is write-dead. [UV→cleared: confirmed 0]
- F4 `src/main/services/editor/maskOps.ts:118-243` — combineMask ops incl. `'subtract'`; invertMask; morphBox. [UV→cleared]
- F5 `docs/stage-05/requirements-freeze.md:46-53` — FR-T5-007: "never touch locked/protected regions without explicit user action"; "protected regions (bubble borders, tails, faces, artwork)"; "editing a mask never modifies the original image". [UV→cleared]
- F6 `src/main/services/cleaning/cleanupStore.ts:84-110 + 371-474` — document/asset/version insert surface; E09-P06 proved byte-equal load round-trip; mask assets under `assets/masks/<docId>/`. [UV→cleared]

### [D] §1 PROTECTION SOURCES CENSUS → Phase-07 scope
- Available TODAY: (a) `regions.locked` (F2) — the only machine-readable protection signal with real writers; (b) manual protect-mask documents (kind `'protect'`, F1) — the engine already stores them as first-class versioned masks.
- `bubbles` table: DDL exists but **zero writers** (F3) ⇒ bubble-border/tail protection **cannot be auto-derived today**. Honest verdict: any "auto-protect bubble borders" feature would read from an eternally-empty table. Manual path is the only real path in Phase-07.
- faces/hair/clothing/shading/texture/screentone/shadow: **nothing in-tree** (no detector, no classifier, no stored geometry) ⇒ manual protect-mask only. ProtectedAspect (F1) is a UI **label taxonomy**, not an enforcement source.
- **Conclusion:** Phase-07 protection = (a) manual protect-mask docs + (b) `regions.locked` enforcement hook + (c) auto-derivation explicitly DEFERRED as documented limitation (§7).

### [D] §2 PROTECT-MASK SEMANTICS (dogfooding)
- A protect doc **is** a mask doc: kind `'protect'`, same versioned engine, same op surface, same write-once versions. No parallel code path — the engine protects masks with masks.
- Edit op on an editable doc (kind clean/repair/inpaint) with protection enabled: `result = combineMask(editResult, protectRaster, 'subtract')` — subtracted **AFTER the op, BEFORE persisting the new version**. Reuses the existing `'subtract'` op (F4); no new raster combiner. The stored version is already protection-clean ⇒ replay/load need no re-subtraction.
- **Wiring:** explicit `protectDocumentId | null` param on each op call. No implicit global/ambient state, because: (1) op log self-containment — historical versions must replay byte-equal regardless of ambient config changes; a global would make old versions depend on mutable state; (2) multi-document editors can attach different protect docs per target without mode-switch hazards; (3) crash-safety — the param is journaled with the op row; (4) testability — each op deterministically reproducible.
- Geometry guard: protect raster must match target doc MaskGeometry (F1); mismatch ⇒ classified error, op refused (never silently rescale a protection).
- **Invariant:** protection NEVER writes the protect doc — the subtract only *reads* its active-version asset. Directly editing a protect doc IS allowed (it's just a mask), but the op rationale carries flag `edited-protect-document` for UI badging + audit.

### [D] §3 LOCKED-REGION RULE
- **Rule:** target doc has `regionId ≠ null` and `regions.locked = 1` ⇒ engine rejects stroke/merge/subtract/expand/shrink/feather/erase with a loud classified code. Cheap deterministic trigger: **painted-op bbox ∩ locked-region bbox ≠ ∅ ⇒ reject** (bbox-level, no rasterization, fully deterministic; conservative — may over-reject near borders, acceptable for a protection invariant). Escape hatch: explicit `overrideLocked: true` op param — this *is* the "explicit user action" FR-T5-007 demands (F5).
- **Error code:** argue NEW code `MASK_REGION_LOCKED` (or registry-conforming name) rather than reuse: policy refusal ≠ invalid-geometry; distinct recovery path (unlock or override), distinct UI copy, must be separable in telemetry. Main Agent adjudicates against the existing 42-code registry (unreadable this session). [Adjudicated 07-2: throw-code MASK_REGION_LOCKED:<regionId> following the store's throw-code convention — not a union amendment.]
- **invert:** REJECTED on locked-target docs, even with override — invert flips global semantics; every locked pixel's membership flips; a bbox rule cannot contain it. Unlock first, then invert. **restore:** ALLOWED — history navigation to an already-committed (already-authorized) version; performs no new paint; rationale notes if restored version predates the lock. combine touching a locked operand: same rejection rule applied to that operand.

### [D] §4 PREVIEW API (pure read)
- `getMaskPreview(documentId)` → `{ png: Uint8Array, version, paintedPx, width, height, contentHash }`. png = **ACTIVE asset bytes passed through as stored** — soft-feather asset preserved exactly; no re-rasterization that could bake/harden feather edges. No DB writes, no new asset rows. `contentHash` = sha256 of returned bytes. `paintedPx` = non-zero-pixel count (compute read-side; prefer write-time value if store persists one — F6 re-verify).
- `getMaskDocumentState(documentId)` → `{ doc, activeVersion, versionsCount }` for UI.
- **Phase-16 contract:** one call per preview refresh; **engine caches nothing** — write-once versions make renderer-side caching trivially correct; engine caching would add staleness hazards for zero gain.

### [D] §5 SAVE / LOAD
- **save IS the store:** every op atomically commits a version (write-once, append-only) ⇒ no unsaved state ever exists ⇒ **no separate save op is needed** — state this in the docs explicitly. Power-loss mid-op leaves prior version active; any orphan asset file without a DB row is GC-able and harmless.
- **load:** openProjectDb → doc + versions + assets; E09-P06 already proved byte-equal round-trip (F6).
- `listVersions(documentId)` → ascending version rows. **COULD NOT VERIFY** the store exposes a list path (cleanupStore.ts:371-474 unread) — **adjudication flag:** if missing, minimal addition is one `SELECT … WHERE documentId=? ORDER BY version ASC` over the mask-versions table. [Resolved: the ENGINE owns listMaskVersions — no store amendment needed.]

### [D] §6 ORIGINALS INVARIANT
- Engine writes **only** under `assets/masks/<docId>/` (store maskAssetPath layout, F6) — never `originals/`, never `work/`. The protect-subtract pipeline also only reads a protect raster + writes an editable-doc version.
- **Invariant test:** 20-op mixed session (incl. one protect-subtract + one locked-rejection) → sha256 of `page.originalPath` bytes identical before/after, plus zero mtime changes under `originals/` and `work/` trees.

### [D] §7 HONEST LIMITATIONS REGISTER (for mask-editing.md)
1. Auto-protection from bubbles impossible today: bubbles table has zero INSERTs (F3) — manual protect-masks are the only bubble-border/tail path.
2. faces/hair/clothing/etc.: no detection in-tree; ProtectedAspect = labels, not enforcement.
3. Locked-region rule is bbox-approximate (conservative over-rejection possible).
4. invert blocked on locked docs even with override — unlock first.
5. Engine holds no preview cache (by design; renderer owns caching).
6. `listVersions` possibly missing from store — adjudication flag §5. [Resolved]
7. **This report's [F] layer is entirely unverified** (tool outage); all file:line cites are brief-quoted. Re-verify F1–F6 before freeze. [Done centrally.]

---

## P07-F04 (RETRY · test-plan design · READ-ONLY) — FR-T5-007 MASK CREATION & EDITING ENGINE

Repo /home/z/my-project/fresh-clone-s5p06 @ a608c4b · baseline 111 files / 1463 tests + 1 inherited skip · read budget honored (4 reads ≤70 lines + 3 greps ≈ 190 lines).

### §0 EXECUTED PROBES
- Collision 'maskStrokes|maskEditor' over src/+tests/ ⇒ **0 matches** — namespace clean, zero shadow risk for both new modules.
- Legacy 'maskApplyStrokes|applyMaskStrokes' over tests/ ⇒ **exactly 4 hits**: p23-wiring-regressions.test.ts:85 (real direct call to engines.applyMaskStrokes); golden-edit-path.test.tsx:88, in-canvas-editing.test.tsx:85, overlay-channel.test.tsx:76 (engines-mock stubs `async () => ({ paintedPx: 0 })`). Impact: §6 — none break.
- Reactivity: `readFileSync…ipc` in tests/ ⇒ **0 matches** — no existing test reads ipc.ts source; only the NEW source-freeze will.

### §1 E-VERB COVERAGE MAP (12/12 verbs, each ≥1 named it; U-S=unit strokes, U-E=unit editor, I=integration)
1 create → I 'mask-create-seeds-versioned-doc': insertMaskDocument via engine; current_version_id auto→v1; envelope tool 'create' (DB-neutral) decodes via listMaskVersions.
2 edit → I 'mask-stroke-persists-typed-envelope': brush → v2 row + typed envelope in strokes JSON; paintedPx>0.
3 preview → I 'mask-preview-read-only-bytes': preview bytes === stored active asset bytes AND version+asset counts unchanged (no write path).
4 invert → I 'mask-invert-locked-region-throws' (MASK_REGION_LOCKED:<regionId>) + I 'mask-invert-open-flips-count' (paintedPx = area−old, exact int).
5 merge → I 'mask-merge-second-doc-union' (a∪b px exact) + I 'merge-dims-mismatch-classified-reject' (PM-5).
6 subtract → I 'mask-subtract-protect-clips-stored-asset' (PM-4 — clip BEFORE persist).
7 expand → I 'mask-expand-exact-dilation': 1 px @ r=1 ⇒ 9 px on 8×8, exact.
8 shrink → I 'mask-shrink-erode-inverse': back to 1 px; expand∘shrink identity on frozen fixture.
9 feather → U-E 'feather-threshold-boundary-127-128' (pure, via maskOps) + I 'mask-feather-soft-asset-next-op-threshold' (soft PNG persisted; next op drops <128).
10 multi-region → I 'mask-multi-region-locked-second-throws' (throw names regionId2; overrideLocked escape; restore always allowed on locked).
11 save → folded into I 'mask-editor-full-session-roundtrip' (saveProject→close→reopen, sha256 byte-equal).
12 load → I 'mask-reopen-loads-chain-activeversion-wand' (listMaskVersions decodes all envelopes; activeVersion correct; wand revived via decoded original read-only; originals-hash invariant).

### §2 FILE LAYOUT + SPLIT DECISION (3 additive files, zero moves)
A) tests/unit/cleaning-mask-strokes.test.ts — pure S5-011; no db/fs/engine imports; codes() assert pattern:
  · dims reject table {0,−5,NaN,1.5,1e10,12001,2**31} ⇒ classified issue code each; accept {1,2,7,12000}; 1e10 isolated (PM-9 — isInteger true, ONLY the ≤12000 cap catches it).
  · strokes negatives: unknown tool 'spray'; points non-array; radius {0,501,NaN}; polygon 2 verts; rect/ellipse w/o box; 1001 strokes ⇒ reject.
    STATED BOUNDS (freeze to EXPORTED constants — impl must export them; pin literals like CLEANUP_STATUSES, never bare 1001/501): MAX_STROKES=1000, radius 1..500 int, polygon verts 3..256, points ≤4096/stroke, tolerance 0..100.
  · legacy-compat positives (PM-8): brush w/o box/polygon; combine omitted ⇒ 'replace'; wand w/ seed+tolerance; eraser shape-legal.
  · import purity: readFileSync(maskStrokes.ts) has no 'main/' import (provider-space precedent).
B) tests/unit/cleaning-mask-editor.test.ts — PURE engine pieces only:
  · envelope codec round-trip on frozen fixtures IF pure encode/decode exported (unknown-tool envelope ⇒ classified code) — ⚠ FALLBACK: if codec is store-private, move to I via listMaskVersions, census −4.
  · feather threshold direct maskOps: stamp {127,128} ⇒ 127 dropped / 128 kept (PM-1 pure half).
  · cross-code parity: identical bad fixture ⇒ maskStrokes issue code === engine rejection code (single source of truth).
  · source-freeze (cleaning-contracts:16-29 precedent): readFileSync(ipc.ts) ⇒ validator invoked BEFORE dispatch of the mask channel, after payload parse; channel-name table unchanged literal (no new channels — gate-legal per F05).
C) tests/integration/cleaning-mask-editor-roundtrip.test.ts — ALL engine-on-real-store its; makeContext/makeProjectWithPages + try/finally close (house: cleanup-persistence-roundtrip:53-63):
  'mask-editor-full-session-roundtrip' (single ordered it): create→stroke→invert→merge(2nd doc)→subtract(protect)→expand→shrink→feather→erase→restore(v3)→saveProject→close→reopen ⇒ asserts per-version asset sha256 byte-equal across reopen; chain intact (ids ordered, parent pointers); activeVersion correct; originals-hash invariant (page original sha unchanged, NFR-T5-001); no-base64 raw scan (every text column + JSON: /[A-Za-z0-9+/]{500,}/ ⇒ 0); preview() bytes === stored active asset; paintedPx recounts (PM-6).
SPLIT RATIONALE (decided): unit = pure pieces / integration = engine-on-real-store. Engine ops write sqlite rows + PNG files — exactly the cleanup-persistence-roundtrip surface; concentrating ALL store-touching its in ONE integration file yields one fixture context, one close/reopen boundary, and makes cross-reopen sha assertions possible. Unit pool stays better-sqlite3-free ⇒ <8s, matching P05/P06 unit discipline. Cost: I-file fat (18 its) but session verbs share one pipeline — cheaper than duplicated contexts. p23-wiring proves the pure applyMaskStrokes path stays unit-reachable; that surface is owned by p23 — not re-tested here.

### §3 CENSUS + RUNTIME
· U-S: 1 describe, 14 its (dims 3 / negatives 6 / legacy 3 / constants 1 / purity 1) — <1.5s, pure.
· U-E: 2 describes, 12 its (codec 4 ⚠optional / feather 2 / parity 2 / source-freeze 4) — <1s; fallback census 8.
· I: 2 describes, 18 its (ops 10 / lifecycle 3 / negatives 5) — <15s: one makeContext per describe, 8×8+16×16 masks, ~30 version writes, PNG encode µs-scale.
· TOTAL ≈ 44 its (band 35-45; P06=46). Files 111→114; tests 1463→~1507; skips stay 1.

### §4 PRE-MORTEM → EXACT it() SLUGS (16/16)
PM-1  U-E 'feather-threshold-boundary-127-128' + I soft-asset persistence.
PM-2  I 'restore-collision-rejected-classified'.
PM-3  I 'restore-parent-pointer-points-at-target: parent = v3 المستعادة لا الرأس السابق'.
PM-4  I 'protect-clip-zero-px-in-stored-asset: عدّ المنطقة المحمية في ملف الأصل المخزّن = 0'.
PM-5  I 'merge-dims-mismatch-classified-reject'.
PM-6  I 'paintedpx-equals-decoded-pixel-count'.
PM-7  I 'op-b-sees-op-a-pixels'.
PM-8  U-S legacy positives (3 its above).
PM-9  U-S 'dims-cap-load-bearing: 1e10 صحيحٌ عددياً ومرفوض'.
PM-10 I 'protect-on-protect-idempotent-terminates'.
PM-11 I 'asset-bytes-identical-after-reopen-sha256'.
PM-12 I 'throw-path-closes-db-reopenable'.
PM-13 I 'restore-fork-increments-and-old-bytes-immutable'.
PM-14 I 'all-rejections-typed-coded: كل رفض MaskError بكود — لا TypeError خام'.
PM-15 I 'subtract-empty-clamps-to-zero' + I 'op-after-restore-reads-restored-base'.
PM-16 I 'request-dims-diverge-from-anchor-rejected-by-engine: الأبعاد من المرساة فقط'.

### §5 DETERMINISM CONTRACT (implementer)
· Frozen literal stroke tables (no generators/random); masks fixed 8×8 / 16×16; every px assertion an exact int.
· Numeric only: px counts, sha256 hex (+pairwise equality), code arrays via codes(); ZERO visual claims, no PNG-visual asserts.
· createdAt presence-only (truthy / ISO regex), never equality; no Date.now; no timing asserts.
· PNG byte-equality only file-vs-file (asset written once, read back) — never re-encode-and-compare.

### §6 BREAKAGE FORECAST
· 4 legacy hits: p23-wiring:85 calls engines.applyMaskStrokes DIRECTLY — plan adds modules + one validator call inside the ipc.ts:363 handler; applyMaskStrokes signature unchanged, engineDispatch untouched ⇒ green. 3 .tsx stubs intercept the engines mock at renderer boundary, never reach ipc ⇒ green.
· No count pins (P06-verified): nothing asserts file/test totals ⇒ +44 purely additive; inherited skip untouched.
· Additive-only: 2 new src modules, 3 new test files, one validator call + import inserted in ipc.ts; zero removed/changed exports; no DB migration (P05 tables reused; 'create' stays a neutral envelope — no change column).
· Reactivity: 0 tests read ipc.ts source today ⇒ only the new source-freeze observes the edit.

### §7 QUALITY BARS (exit criteria)
· tsc --noEmit 0/0 BOTH configs; eslint 0/0 on touched files only.
· Targeted vitest green on the 3 new files; then full suite (expect 1463+44 green, 1 skip unchanged).
· Footprint EXACT: helpers/context reused as-is, no helper edits, no snapshot artifacts, tables literal.
· All rejections asserted via classified codes() — never message text.

---

## P07-F05 · ADVERSARIAL PANEL — GATES LEGALITY + PRE-MORTEM (READ-ONLY; no files modified)

Repo: fresh-clone-s5p06 @ a608c4b (verified live; `git status --porcelain` = 0 rows, clean). Method: budget files only + live read-only gate executions + the 3 mandated greps + LS/Glob metadata (no file contents beyond budget). Tags: [F]=verified finding, [P]=proposal.

### §1 LEGALITY VERDICT — PASS on both prongs (live-proven)
channels-ok.ts check-by-check:
- [1/2] WT pins (channels-ok.ts:74-83): rows for CHANNEL_PIN_FILES={runtime.ts,exportService.ts} (gate-lib.ts:91-94); violation unless status 'M' ∧ path∈CHANNEL_ALLOWED_MODIFICATIONS={runtime.ts} (channels-ok.ts:43-45). Phase-07 touches neither → BLIND. [F] live: "✓ شجرة العمل … كما هي".
- [1/2] merged diff (channels-ok.ts:93-104): `git diff --quiet 0db1552..HEAD -- exportService.ts` (runtime excluded by window, :93-95). Phase-07 never commits exportService.ts deltas → BLIND.
- [2/2] bridgeTouched (channels-ok.ts:109-118): statusRows(BRIDGE_FILES={contracts/ipc.ts, main/ipc.ts, main/preload.ts}, :109-113) ∨ ¬diff-quiet(0db1552..HEAD, BRIDGE_FILES). ipc.ts ∈ BRIDGE_FILES, so Phase-07's edit keeps bridgeTouched=true — but it is ALREADY true at a608c4b (live run executed [2/2] and printed 3×✓). CRITICAL refutation of the mission's worry: this check NEVER fails on bridge modification itself; the diff is only a boolean that flips expected-channel registration from deferred (channels-ok.ts:127-134) to mandatory (:135-144). ipc.ts handler-body edits are permitted by design.
- [2/2] registration (channels-ok.ts:126-144): per expected channel (default 'text:layout', :54-70, :57): contracts regex :135-136 (met — contracts/ipc.ts:78 `textLayout:'text:layout'`), ipc regex `ipcMain.handle(IPC.textLayout` :137 (met, live ✓), preload regex :138-139 (met, live ✓). Phase-07 edits only the maskApplyStrokes body (ipc.ts:363-368); textLayout registration lines elsewhere are untouched → regexes still match. No trip.
- Verdict (channels-ok.ts:146-153): pinOk ∧ regOk → CHANNELS-OK. [F] live: CHANNELS-OK, EXIT=0.
(a) MODIFY handler, no new channel, no contracts/preload change: LEGAL. ipc.ts is not channel-pinned (gate-lib.ts:91-94). Handler's req type is inline (ipc.ts:363), not imported from contracts (contracts/ipc.ts:358 is only the interface mirror) → validation drops inside the body before `engines.applyMaskStrokes` (ipc.ts:364-365) with zero contract edits. Minimal legal shape = exactly the plan (validation in handler and/or in maskEditor before dispatch — both legal).
(b) NEW files maskStrokes.ts + maskEditor.ts: LEGAL. Neither appears in any pin: FROZEN_PATHS (gate-lib.ts:37-40), FROZEN windows (:45-48, :70-79), DEPS_PIN_FILES (:82-88), CHANNEL_PIN_FILES (:91-94), AGENT_PIN_PATHS (:97-100), V8_BEHAVIOR_PIN (:31-34), CORPUS_FILE (:103). Both dirs already exist ([F] LS: src/main/services/cleaning/cleanupStore.ts; src/shared/cleaning/{model,validation,geometry,providerSpace}.ts). Zero name collisions ([F] grep maskStrokes|maskEditor over src/∪tests/ = 0 hits).
Would-trip alternatives (recorded): (i) touch runtime.ts/exportService.ts ⇒ CHANNELS-FAIL (:74-104). (ii) move/refactor `engines.applyMaskStrokes` out of engineDispatch.ts ⇒ AGENT-FAIL (gate-lib.ts:99) + breaks tests/unit/p23-wiring-regressions.test.ts:85 — keep engineDispatch.ts byte-identical. (iii) add fields to MaskStroke in @shared/editor/ballon.ts (its source, ipc.ts:23) ⇒ DEPS-FAIL (gate-lib.ts:87 pins ballon.ts) — richer/versioned stroke types must live in the NEW maskStrokes.ts. (iv) new channel (e.g. mask:edit-history): default gate UNDER-enforces (checks only text:layout, channels-ok.ts:57) — it would pass unregistered; "no new channels" is the only clean posture; if ever needed: register all 3 bridge files + run `--channels` (channels-ok.ts:15).

### §2 SIX-GATES PATH-SCOPE (order per all-gates.sh:15-22; runner :36, ALL-OK iff 0 fails :60-66)
Paths: P1 maskEditor.ts(N) · P2 maskStrokes.ts(N) · P3 ipc.ts(M, :363-368) · P4 tests/unit+integration(N) · P5 docs/stage-05/masks/mask-editing.md(N)
- FROZEN (gate-lib.ts:37-40/45-48/70-79): P1-P5 BLIND (no path under typesetting/). [F] live FROZEN-OK EXIT=0.
- DEPS (gate-lib.ts:82-88): P1-P5 BLIND — none of the 5 pinned files touched; new shared file enters no engine import closure. [F] live DEPS-OK EXIT=0. Caution: ballon.ts pinned (:87) → §1(b)(iii).
- CHANNELS (gate-lib.ts:91-94; channels-ok.ts:109-144): P1,P2,P4,P5 BLIND; P3 SEEN-BUT-BENIGN (bridge member :109-113 → activates only the already-passing text:layout checks :126-144). [F] live CHANNELS-OK EXIT=0.
- AGENT (gate-lib.ts:97-100): P1-P5 BLIND — agent/ + engineDispatch.ts untouched. [F] live AGENT-OK EXIT=0. (P1 may CALL engines.*; calling ≠ modifying.)
- V8-SHIFT (gate-lib.ts:31-34): BLIND — digest = typography v8 corpus pin (4,286B/116d7650…); no typesetting/corpus input changes. (Not run live — blind by path scope; baseline green per P06.)
- DETERMINISM (gate-lib.ts:103): BLIND — same reasoning.
Net: 0 trips in 30 path×gate cells; 1 benign-visibility cell (P3×CHANNELS).

### §3 TOOLCHAIN FACTS
- vitest: include `tests/**/*.test.{ts,tsx}` (vitest.config.ts:15) covers new tests iff suffixed `.test.ts(x)`; aliases @shared/@main/@renderer (:8-11) resolve both new modules; node env (:16); threads pool, fileParallelism:false (:21-22). [F]
- tsc(node): include `["src/main/**/*.ts","src/shared/**/*.ts","tests/unit/**/*.ts","tests/integration/**/*.ts"]` (tsconfig.node.json:25) covers P1,P2 and .ts tests; does NOT cover .tsx tests → write new main-process tests as .ts. strict + noUncheckedIndexedAccess (:8-9), noUnusedLocals/Params (:10-11), isolatedModules (:17) bind new code; paths @shared/*,@main/* (:21-22). [F]
- eslint: eslint.config.js exists at root ([F] Glob). Contents not read (budget) → "ignores nothing relevant" UNVERIFIED here; must be proven by running eslint on touched files (§6). [P]
- build: scripts/build.mjs exists ([F] Glob); "esbuild 3 entries" unreadable in-budget. [P] Reasoning: additive non-entry files cannot change bundling — maskEditor is pulled transitively via ipc.ts's import into the main entry; maskStrokes via its importers. Only failure mode: src/shared maskStrokes.ts importing node-only APIs while also reachable from the renderer entry — keep it pure/isomorphic (precedent: src/shared/cleaning/validation.ts).
- Baseline execution proof [F]: channels-ok, frozen, deps-ok, agent-ok all EXIT=0 at a608c4b clean.

### §4 BREAKAGE FORECAST
- Collision: maskStrokes|maskEditor over src/∪tests/ = ZERO hits → names free; files join existing dirs. [F]
- Legacy tests (grep applyMaskStrokes|maskApplyStrokes over tests/ = exhaustive 4 hits):
  1. tests/unit/in-canvas-editing.test.tsx:85 — window.api mock member ⇒ unaffected (no preload/contract signature change). [F]
  2. tests/unit/golden-edit-path.test.tsx:88 — same mock ⇒ unaffected. [F]
  3. tests/unit/overlay-channel.test.tsx:76 — same mock ⇒ unaffected. [F]
  4. tests/unit/p23-wiring-regressions.test.ts:85 — direct `engines.applyMaskStrokes` call ⇒ unaffected IFF engineDispatch.ts stays byte-identical (plan + AGENT pin + this test = triple protection). [F]
- ipc-level coverage GAP [F]: no test invokes the real `ipcMain.handle(IPC.maskApplyStrokes)` handler (all 4 hits are mocks/engine-calls) → handler hardening is regression-invisible AND coverage-invisible; Phase-07 integration tests must drive the real handler (accept + reject) or validation ships untested.
- Renderer: grep 'mask:apply-strokes' over src/renderer/ = ZERO hits [F] — no raw-wire callers; renderer uses the preload member (mocked in the 3 .tsx tests). Consequence: over-strict validation breaks renderer at runtime with NO failing test — pre-mortem #8 is the only guard.
- Count/version asserts: none in grep hits; V8/DETERMINISM digests exclude Phase-07 paths (§2); P06 pre-verified no count pins. Expected existing-suite delta: 0 tests. [F/P]

### §5 PRE-MORTEM — 12 given + 4 found, each with the catching test
1. Feather/threshold asymmetry (≥128 vs >128): test paints {0,127,128,129,255}, feathers, re-thresholds; pin ONE boundary convention and assert exact pixel-set vs golden.
2. Restore→version collision: v1,v2 written; restore v1; next write MUST mint v3; assert v2 bytes immutable; reuse of k rejected (write-once).
3. parentVersionId stale: after restore-to-k, write; assert parent===active-at-write (k), never the pre-restore head; chain walk terminates at genesis.
4. Protection clip order: protect region → paint over it → assert persisted ASSET bytes are 0 in protected px (not just returned preview); subtract BEFORE persist.
5. Merge dims mismatch: source with same pageId but differing anchor dims ⇒ classified reject; never silent OOB write.
6. paintedPx=pixels not bytes: paint exactly 3 px ⇒ paintedPx===3 (engineDispatch precedent counts >0); assert ≠ data.length/4.
7. createMask fresh-every-op (legacy bug): op A then op B ⇒ B's base contains A's pixels; AND legacy engines.applyMaskStrokes path stays green (p23 test).
8. Validation vs legacy strokes: fixture of exact legacy shapes (brush w/o box/polygon; polygon w/o brush pts; `combine` omitted ⇒ 'merge' default, ipc.ts:365) ⇒ validator accepts; only structurally-broken payloads reject.
9. width/height predicate — CORRECTION to the brief: `Number.isInteger(1e10)===true` (integer-valued float) ⇒ isInteger alone does NOT block 10¹⁰ (1e10×1e10 alloc = OOM/DoS); NaN/1.5/∞ fail isInteger, but 0/-5/-0/2³¹ PASS. Required: `Number.isInteger(w) && w>0 && w<=MAX_DIM` [P cap ~20000]. Test: {NaN,1.5,0,-5,1e10,2³¹}⇒reject; {1,4096}⇒accept.
10. Locked-region self-reject: the PROTECT op itself must be accepted; only subsequent paint INTO locked rejects; protect-on-protect idempotent, no loop.
11. Binary round-trip drift: random binary 0/255 masks → PNG encode→decode→threshold(≥128) ⇒ byte-identity; force 8-bit gray/RGBA (no 16-bit, no palette quantization, no premultiply).
12. DB handle leak: inject throw mid-op; assert finally closes the handle (openAppDb, ipc.ts:18); immediate reopen succeeds (no SQLITE_BUSY).
+13. Restore-as-pointer vs asset-write: restore flips activeVersionId ONLY; N restores ⇒ asset version count constant, zero new versions. [P — SUPERSEDED by the adjudicated byte-fork design: restore DOES write a new version row + asset (byte-fork); the test asserts count increments AND old bytes immutable.]
+14. Raw-throw regression: hardened handler returns classified errors (A02 precedent documented at ipc.ts:372-375) — never raw TypeError on malformed payloads; test garbage req ⇒ classified shape, channel alive. [P]
+15. combine:'subtract' as first op on empty mask ⇒ paintedPx clamped ≥0; op-after-restore reads the RESTORED base, not the latest head. [P]
+16. req dims vs asset dims divergence: reject w/h ≠ asset dims (legacy trusted req blindly, ipc.ts:363-365) — else stale-UI dims silently mis-scale strokes. [P]

### §6 QUALITY BARS (implementation agents)
1. `npx tsc -p tsconfig.node.json --noEmit` → 0 errors (covers P1,P2,.ts tests, tsconfig.node.json:25); if any .tsx test added, also the web tsconfig.
2. `npx eslint` on the 3 touched src files + new tests → 0 errors/0 warnings (flat config exists; contents unverified in-budget — run it, don't assume).
3. `npx vitest run <new unit> <new integration> tests/unit/p23-wiring-regressions.test.ts tests/unit/in-canvas-editing.test.tsx tests/unit/golden-edit-path.test.tsx tests/unit/overlay-channel.test.tsx` → all green.
4. `bash scripts/p16-gates/all-gates.sh` → ALL-GATES-OK 6/6 (all-gates.sh:60-62); 4/6 proven live here at baseline; v8+determinism blind by scope.
5. git footprint EXACT: `?? src/main/services/cleaning/maskEditor.ts` · `?? src/shared/cleaning/maskStrokes.ts` · `M src/main/ipc.ts` · `?? tests/unit/<new>.test.ts` · `?? tests/integration/<new>.test.ts` · `?? docs/stage-05/masks/mask-editing.md` — NOTHING else; runtime.ts, exportService.ts, contracts/ipc.ts, preload.ts, engineDispatch.ts, cleanupStore.ts, ballon.ts, typesetting/**, corpus.json all untouched.
6. New tests as .ts under tests/{unit,integration}; maskStrokes.ts pure (no node: imports); MaskStroke NOT extended in ballon.ts (DEPS pin gate-lib.ts:87) — version metadata lives in maskStrokes.ts wrapper types.

BOTTOM LINE: Phase-07 is fully gate-legal — 0/30 path×gate trips; the ipc.ts bridge edit is seen by CHANNELS [2/2] only as an already-satisfied text:layout registration check (live CHANNELS-OK proof at a608c4b). The real risks are engineering, not legality: pre-mortems 7/8/9 (legacy-compat and the 1e10 `Number.isInteger` hole — the brief's guess was wrong) plus the ipc-level coverage gap (§4) are the most likely to bite; cleanupStore.ts is itself unpinned, so if the engine needs store changes, that is gate-legal but must be added to the declared footprint (§6.5).

---

## P07-F06 IMPLEMENTATION REPORT — `src/main/services/cleaning/maskEditor.ts`

## Implementation census (566 lines, one new file, no other file touched)

**Public exports:**
| Export | Line | Kind |
|---|---|---|
| `MaskEditInput` | 33 | 9-member union (envelope minus `create`, imports `MaskStroke`/`MaskCombineOp` types-only from ballon) |
| `MaskEditOptions` | 44 | `{actor, protectDocumentId?, overrideLocked?, rationale?}` |
| `CreateMaskDocumentInput` | 54 | — |
| `MaskPreview` | 64 | — |
| `MaskDocumentState` | 73 | — |
| `createMaskDocument` | 284 | insertMaskDocument + seed v1 (`maskToPng(createMask)` empty, envelope `create`, paintedPx 0, parent null) |
| `applyMaskEdit` | 317 | full pipeline steps (1)–(14) exactly as spec'd, incl. wand original load, erase-tool guard, merge/subtract page+dims guards, morphBox expand/shrink, adjudicated feather (E/D chains, signed depth, α=25+round(205·(s+r)/(2r))), restore byte-fork, protection clip, protect-rationale gate, chain-divergence defense, truthful entity return |
| `getMaskPreview` | 502 | active asset bytes AS-IS + local sha256Hex |
| `listMaskVersions` | 523 | ascending, `decodeEnvelope` per row, `'create'` fallback |
| `getMaskDocumentState` | 550 | doc row + head + regionLocked + versionCount |

**Internal helpers (lines 101–280):** sha256Hex / loadDocumentRow / loadActiveVersion / loadVersionByNumber / readRegionLocked / decodeBinaryRaster (α≥128⇒255 inclusive, anchor-dims check) / loadDocumentBinary / loadWandImage / requireRadius (int 1..100) / countPainted / countAlphaPainted / toEnvelope / parseStrokes / featherMask (O(r·n) time, O(n) memory via depth arrays — same math as E_k/D_k snapshots).

**Disciplines honored:** engine never opens/closes db (caller-owned `Database.Database`); never writes any file (only `readFileSync` of active/source/protect assets + wand original — original read-only); all SQL parameterized; Arabic inline comments; shared imports follow cleanupStore.ts:25-36 relative style (`../../../shared/...`); no sharp import (maskToPng wraps it); no barrels; no commit.

## Quality bars (verbatim)

1. `npx tsc -p tsconfig.node.json --noEmit && npx tsc -p tsconfig.web.json --noEmit` → `NODE_TSC_OK` / `WEB_TSC_OK`, exit 0 — **0 errors / 0 warnings**
2. `npx eslint src/main/services/cleaning/maskEditor.ts` → exit 0, no findings — **0 errors / 0 warnings** (only Node's `MODULE_TYPELESS_PACKAGE_JSON` runtime notice about eslint.config.js itself)
3. Smoke `npx tsx /tmp/f06-smoke.ts` (script outside repo) — 50 PASS lines: seed v1 empty paintedPx=0 · create returns doc head pointing at v1 · chain length 8 · versions 1..8 contiguous · parent chain correct · changes truthful via decodeEnvelope (create,stroke,invert,expand,shrink,feather,erase,restore) · actor recorded · v2 stroke rect paintedPx=16 · v3 invert paintedPx=48 · v4 expand(2) paintedPx=64 · v5 shrink non-growing (64) · v6 feather paintedPx=|B| (64) · v7 erase strictly removes (30) · v8 restore paintedPx AS-IS (16) · feather gray values exist (gray=64 zero=0 opaque=0) · dedicated feather ramp paintedPx=|B|=16 · feather α ramp has soft+core levels (25/76/128/179) · restore v8 raster bytes === v2 asset bytes (byte-equal) · MASK_VERSION_EXISTS on duplicate version insert · preview tracks active version 8 · preview bytes === asset bytes (no threshold) · preview contentHash = sha256(bytes) · preview meta dims/paintedPx · preview null for missing doc · state null for missing doc · MASK_DOCUMENT_NOT_FOUND · structuredClone-safe entity output · locked region rejects stroke · invert ALWAYS rejected on locked (override ignored) · restore allowed while locked (v9) · overrideLocked=true bypasses stroke lock (v10) · state: regionLocked/versionCount/head · protect direct edit requires rationale · protect expand with rationale ok · MASK_ERASE_TOOL_INVALID (eraser inside erase) · radius 0 rejected · radius 1.5 rejected · restore noop on current version · restore noop out of range · doc2 rect stroke = 16 · wand floods anchored original (64) · original never written (still intact) · wand with missing original file (MASK_ORIGINAL_NOT_FOUND:pg2) · merge from same page (64) · MASK_SOURCE_PAGE_MISMATCH · source dims mismatch rejected (IMAGE_DIMS_INVALID:16x16vs8x8) · missing source doc rejected · protect doc rect = 16 · protection clip subtracts identical rect (0) · protect doc dims mismatch rejected · doc2 chain contiguous 1..5 (failed ops wrote nothing) — ALL SMOKE CHECKS PASSED
4. `git status --porcelain` → exactly: ` M src/main/ipc.ts` / `?? src/main/services/cleaning/maskEditor.ts` / `?? src/shared/cleaning/maskStrokes.ts` (ipc.ts + maskStrokes.ts are the sibling's; I never opened either for edit).

## Deviations from spec (each justified)

1. **`toEnvelope` uses `as MaskEditEnvelope` type assertion instead of `isMaskEditEnvelope`** — `MaskEditInput` mirrors the envelope minus `v` by construction, so the assertion is sound; using the guard would have required inventing an out-of-spec throw code for a statically-unreachable branch. The import whitelist was permissive, not mandatory; `decodeEnvelope` + `MaskEditEnvelope` are the codec surface I consume.
2. **`MASK_VERSION_NOT_FOUND` carries an informative payload** (`:versionId` / `:documentId:k`) — spec listed it bare; store precedent (`MASK_DOCUMENT_NOT_FOUND:${id}`) is colon-payload style; regex matching unaffected.
3. **`getMaskPreview` width/height come from the asset row** (actual PNG dims) rather than doc anchor — most truthful for "bytes AS-IS"; identical to anchor in all engine-managed docs.
4. **Restore's step-(9) dims assert** uses the source asset row's recorded `width`/`height` columns (decode is forbidden for the byte-fork); mechanism unspecified in spec.
5. **Smoke v5 expectation relaxed to "non-growing"** — `maskOps.morphBox` erode treats out-of-bounds as foreground ("لا تأكل الحواف", P20/PL3-117), so `erode(full 8×8)=full(64)`, not 36; engine behavior is correct per maskOps semantics. Likewise the prescribed chain saturates at v4 (expand(2) of the inverted 16-rect fills the canvas), so feather-on-chain is uniform α=230 — I added a dedicated ramp doc proving true feather levels 25/76/128/179 while keeping the mandated sequence intact.

## pages-table columns actually found (schema.sql:13–24)

`id`, `chapter_id` (FK chapters), `sort_order`, `file_name`, **`original_path`**, **`width`**, **`height`**, `hash`, `mode` (nullable), `status` (default 'imported') — the wand query (`SELECT original_path, width, height FROM pages WHERE id=?`) matches exactly.

[Central-adjudication addendum (Main Agent, logged at integration): F06's loadWandImage joined projectDir with page.originalPath — but real imports store original_path ABSOLUTE (importService.ts:215; runtime.ts reads it directly). Central fix 07-8 applied: isAbsolute(page.originalPath) ? as-is : join(projectDir, …). PROVEN active by direct probe: wand on an absolute-path page (real import shape) paintedPx=64; relative backward-compat paintedPx=64; tsc/eslint/20 integration tests re-verified green post-fix. Source-pinned by the adversarial test so a regression breaks loudly.]

---

## P07-F07 IMPLEMENTATION REPORT — maskStrokes + IPC hardening (S5-011)

## 1 · Implementation census — `src/shared/cleaning/maskStrokes.ts` (NEW, 238 lines)

**Value exports (13):** `MASK_STROKES_VERSION='mstrokes:v1'` · bounds `MAX_STROKES_PER_REQUEST=1000`, `MASK_STROKE_RADIUS_MIN=1`, `MASK_STROKE_RADIUS_MAX=500`, `MASK_POLYGON_MIN_VERTS=3`, `MASK_POLYGON_MAX_VERTS=256`, `MASK_POINTS_MAX=4096`, `MASK_WAND_TOLERANCE_MIN=0`, `MASK_WAND_TOLERANCE_MAX=100`, `MASK_DIMS_MAX=12000` (comment: literal parity with `importService.LIMITS.maxImageSidePx` — value copied, not imported, for purity) · `isMaskEditEnvelope(x:unknown): x is MaskEditEnvelope` · `decodeEnvelope(strokes:unknown[]): {change:MaskVersionChange; envelope:MaskEditEnvelope|null}` · `validateMaskStrokesRequest(req:unknown): MaskStrokesValidation`.
**Type exports (3):** `MaskEditEnvelope` (10-member discriminated union exactly per spec) · `MaskStrokesRequestShape` · `MaskStrokesValidation`.
**Imports exactly as pinned:** `import type { MaskStroke, MaskCombineOp } from '../editor/ballon'` + `import type { MaskVersionChange } from './model'` — nothing else; header = 5 Arabic lines with `STAGE 05 · PHASE 07 (FR-T5-007 · S5-011)` + purity note; internal closed vocabularies derived from those types (`MaskStroke['tool'][]`, `MaskCombineOp[]`, `MaskEditEnvelope['change'][]`) so they cannot drift. One shared leaf validator (`maskStrokeLeafIssue`) powers both the envelope guard and the request validator.

## 2 · ipc.ts diff (the ONLY edit — 2 hunks, handler body unchanged)

```diff
@@ -15,6 +15,10 @@
 import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';
+// P07-F07 (FR-T5-007 · S5-011): بوابة قناة القناع تستدعي المدقق النقي من المشترك —
+// رفض مصنَّف بصوت INVALID_INPUT:<code>@<field> قبل لمس المحرك (إغلاق ثغرة 1e10:
+// Number.isInteger(1e10)===true — فالسقف ≤12000 هو الفحص الحامل للحمل).
+import { validateMaskStrokesRequest } from '@shared/cleaning/maskStrokes';
 import { openAppDb, newId } from './db/database';
@@ -361,6 +365,9 @@
     ipcMain.handle(IPC.maskApplyStrokes, (_e, req: { projectId: string; pageId: string; maskId: string; strokes: MaskStroke[]; width: number; height: number; combine?: 'replace' | 'merge' | 'subtract' }) => {
+      // P07-F07 (S5-011): المدقق النقي أولاً — لا يمرّ أي مدخل غير مصنَّف إلى المحرك.
+      const check = validateMaskStrokesRequest(req);
+      if (!check.ok) throw new Error(`INVALID_INPUT:${check.code}@${check.field}: ${check.detail}`);
       const { paintedPx } = engines.applyMaskStrokes(
         this.projects, req.projectId, req.pageId, req.maskId, req.strokes, req.width, req.height, req.combine ?? 'merge', 'user',
       );
```
Import follows the file's `@shared/...` alias style (grouped with the other shared imports after `effectsContract`). Inline `req` type annotation kept as-is (minimal-diff choice — runtime shape is now enforced by the validator). No channels/contracts/preload/other handlers touched.

## 3 · Quality bars (verbatim)

**tsc:** `npx tsc -p tsconfig.node.json --noEmit` → exit 0; `npx tsc -p tsconfig.web.json --noEmit` → exit 0 (re-verified at end: `TSC_FINAL=0/0`; sibling's `maskEditor.ts` not yet landed — my files clean regardless).
**eslint:** `npx eslint src/shared/cleaning/maskStrokes.ts` → **0 errors 0 warnings**. `npx eslint src/main/ipc.ts` → 0 errors, **7 pre-existing warnings** (`no-explicit-any` @ 418/454/489/541/559/652/684) — proven identical at HEAD via `git show HEAD:src/main/ipc.ts | npx eslint --stdin --stdin-filename` (same 7 @ 411/447/482/534/552/645/677, all shifted exactly +7 by my added lines). **0 new warnings**; fixing them would mean touching other handlers (forbidden).
**vitest (4 legacy suites):** `Test Files 4 passed (4) · Tests 42 passed (42)` — p23-wiring-regressions (20), in-canvas-editing, golden-edit-path, overlay-channel all green.
**smoke `npx tsx /home/z/f07-smoke.ts`** (script outside the repo — sandbox forbids `/tmp`, placed at `/home/z/`): 44/44 — valid-full ok · constants pinned · width=1e10 ⇒ IMAGE_DIMS_INVALID@width (الثغرة مغلقة, detail=10000000000) · width=0/NaN/1.5/-5/12001/2147483648 rejected · height=1e10 rejected · 1001 strokes ⇒ MASK_STROKES_INVALID detail=1001 · 0 strokes detail=0 · not-array · tool=spray ⇒ MASK_STROKE_TOOL_INVALID · radius=0/501/NaN/2.5 ⇒ MASK_STROKE_RADIUS_INVALID · polygon 2 verts ⇒ MASK_STROKE_POLYGON_INVALID · rect without box ACCEPTED · brush without box/polygon ACCEPTED · wand with seed+tolerance ACCEPTED · envelope create|stroke|invert|merge|subtract|expand|shrink|feather|erase|restore ⇒ true (10 lines) · {v:2}⇒false · bogus change⇒false · null⇒false · {}⇒false · decode invert row ⇒ change=invert + envelope · decode legacy row ⇒ {create, null} · decode empty ⇒ {create, null} · req=null ⇒ REQUEST_NOT_OBJECT · projectId empty ⇒ ID_EMPTY · combine=xor ⇒ MASK_COMBINE_INVALID · combine=replace passes through — ALL PASS.
**git status --porcelain (exactly as required):** ` M src/main/ipc.ts` + `?? src/shared/cleaning/maskStrokes.ts` (sibling's `maskEditor.ts` not present yet).

## 4 · Combine-defaulting choice

**Pass-through as-is — NO defaulting in the validator.** Rationale: (1) it is the spec's emphatic first ruling ("NO — pass through as-is"); (2) the single source of defaulting stays the existing `req.combine ?? 'merge'` at the ipc.ts call site (unchanged, so no double-default and no behavioral change for valid traffic); (3) `value` remains the identical req reference, so deep-equality assertions on the returned value hold trivially and structuredClone-safety is inherited from the input (plain data only — validator adds no non-clonable values). Documented in a code comment at the return site.

## 5 · Deviations (all justified, none structural)

1. **Unspecified top-level codes filled in house vocabulary:** non-object req → `REQUEST_NOT_OBJECT`@`req`/`not-object`; ids → `ID_INVALID` (non-string, detail `expected string, got <typeof>`) vs `ID_EMPTY` (empty string) — mirrors validation.ts's existing `ID_EMPTY`/`ID_INVALID` wording without importing or amending its union (my `code` is typed `string` per contract).
2. **Per-stroke `field` = `'strokes'`** for every leaf code (matches the spec's own `MASK_STROKE_TOOL_INVALID`/'strokes' pairing); the offending index+reason rides in `detail` (`strokes[3]: tool spray`).
3. **Envelope strokes arrays may be empty** — the 1..1000 count bound is a *request* bound only; the codec validates each element's shape (spec: "arrays of MaskStroke-shaped objects"). Envelope `expand/shrink/feather` radius is integer ≥1 without the ≤500 cap (spec's literal envelope rule; the 1..500 band is the request-stroke rule).
4. **`value: req as unknown as MaskStrokesRequestShape`** — double cast required by strict TS (interface lacks an index signature, so no overlap with `Record<string, unknown>`); runtime object unchanged.
5. **Smoke script at `/home/z/f07-smoke.ts`** not `/tmp/f07-smoke.ts` — the Write tool sandbox rejects paths outside `/home/z`; still strictly outside the repo, so `git status` stays exact.
6. **`decodeEnvelope` defensively guards non-array input** despite the `unknown[]` signature (JS callers via `MaskVersion.strokes`).
7. One Arabic comment line precedes the validation lines in the handler (house style); the *first statement* is the validation, exactly per spec.

---

## P07-F08 (IMPLEMENTATION, TESTS) — FINAL REPORT

Repo: /home/z/my-project/fresh-clone-s5p06 @ 92bb871 · footprint: EXACTLY 2 new test files · no commits · no existing file touched.

--- CREATION A: tests/unit/cleaning-mask-strokes.test.ts (22 its, ~245 L) ---
it-census (kebab prefixes):
 1. constants-frozen-numeric            2. strokes-version-stamp
 3. dims-reject-width                   4. dims-reject-height
 5. dims-accept-passthrough             6. strokes-not-array-and-count-bounds
 7. stroke-tool-invalid                 8. stroke-points-invalid
 9. stroke-radius-invalid              10. stroke-polygon-invalid
11. rect-box-optional-truth            12. legacy-strokes-accepted
13. combine-passthrough                14. ids-reject-codes
15. combine-invalid                    16. envelope-ten-shapes-valid
17. envelope-shape-negatives           18. envelope-field-negatives
19. decode-valid-envelope              20. decode-neutral-fallback
21. envelope-radius-rule               22. purity-import-freeze
Imports via @shared alias only (+ node:fs/node:path for source freeze). All negatives assert classified codes/fields — never message text. No Date.now/random anywhere.

--- CREATION B: tests/unit/cleaning-mask-editor-pure.test.ts (8 its, ~155 L) ---
it-census:
 1. binary-png-roundtrip-identity      2. gray-values-survive-png
 3. degenerate-dims                    4. ipc-source-freeze-validator-first
 5. ipc-source-freeze-no-new-channels  6. engine-import-surface
 7. engine-throws-codes-vocabulary     8. strokes-version-stamp
maskOps imported from '@main/services/editor/maskOps' (pattern copied verbatim from tests/unit/l2-mask-ops.test.ts:4-22). NO db/fs/project fixtures — pure pieces only.

--- QUALITY BARS (verbatim) ---
1. `npx tsc -p tsconfig.node.json --noEmit && npx tsc -p tsconfig.web.json --noEmit` → TSC_OK 0/0.
2. `npx eslint tests/unit/cleaning-mask-strokes.test.ts tests/unit/cleaning-mask-editor-pure.test.ts` → ESLINT_OK 0 errors 0 warnings (stderr shows a pre-existing MODULE_TYPELESS_PACKAGE_JSON reparse warning emitted by eslint.config.js itself — not produced by my files; exit code 0).
3. `npx vitest run tests/unit/cleaning-mask-strokes.test.ts tests/unit/cleaning-mask-editor-pure.test.ts`
   → ✓ tests/unit/cleaning-mask-strokes.test.ts (22 tests) 14ms · ✓ tests/unit/cleaning-mask-editor-pure.test.ts (8 tests) 57ms · Test Files 2 passed (2) · Tests 30 passed (30) · Duration 389ms.
4. `git status --porcelain` → M ipc.ts + 2 ?? landed modules are pre-existing (P07-F07's), untouched; my footprint = exactly the 2 new test files.

--- HONEST NOTES: ACTUAL BEHAVIOR vs BRIEF (read from SUTs, pinned faithfully) ---
• empty strokes [] → REJECTED with MASK_STROKES_INVALID (bounds 1..1000 apply to length; maskStrokes.ts:220 `strokes.length < 1`). Documented as rejection, not acceptance.
• rect without box → ACCEPTED (box optional per maskStrokeLeafIssue) — pinned in its own it alongside a bad-box negative (MASK_STROKE_BOX_INVALID, w=0) for the classified vocabulary.
• non-object stroke (null) → classified MASK_STROKE_TOOL_INVALID (reason 'not-object') — a top-of-funnel quirk, documented with comment.
• envelope radius rule = integer ≥1 with NO upper cap: expand/feather radius=501 ⇒ isMaskEditEnvelope TRUE at envelope layer — separation from request-level stroke-radius 1..500 pinned explicitly (radius=0/1.5/NaN/2.5 ⇒ false; 1 ⇒ true).
• decodeEnvelope guard EXISTS (Array.isArray at maskStrokes.ts:173): null/undefined inputs fall to neutral {change:'create', envelope:null} without throwing — tested as asked.
• ID codes read from the unit: empty ⇒ ID_EMPTY, non-string ⇒ ID_INVALID (plus REQUEST_NOT_OBJECT for non-object req — documented extra from the actual vocabulary).
• A10 nuance: the literal text 'node:' appears in maskStrokes.ts line-5 purity COMMENT, so the freeze asserts on import lines/specifiers (2 type-only lines exactly: '../editor/ballon' + './model'; no ../main, no ./validation) — noted in-test.
• B6 deviation: maskEditor.ts actual import surface has 12 import statements incl. 'better-sqlite3' as TYPE-ONLY import (erased at runtime) — outside the brief's enumerated set, but brief said "read what actually exists and pin it": frozen as-is with comment; regex /sharp|electron|renderer/ asserted absent (sharp only via maskOps dynamic import).
• B3 actual behavior: createMask(0,0) does NOT throw — returns empty buffer (w=0,h=0,len=0); createMask(1e10,1e10) throws RangeError (Uint8Array(1e20) Invalid typed array length). maskOps itself performs zero dims validation — the gate is the pure validator (≤12000), stated in the test comment.
• B1 mechanics: pngToRgba returns raw alpha (no thresholding inside); the ≥128⇒255 inclusive rule is mirror-asserted in-test over the bit-exact roundtripped alpha (citing maskEditor.ts:168), proving both PM-11 identity and lossless roundtrip.
• B5: "before" state unmeasurable (as the brief itself conceded) — pinned documented negativity: src.match(/IPC\.mask[A-Za-z]*/g) === ['IPC.maskApplyStrokes'] plus absence of 'mask:edit' / 'mask:create' / 'mask:preview' literals in ipc.ts source.
• B4 uses handler-window slicing (ipcMain.handle(IPC.maskApplyStrokes … });) so indexOf('validateMaskStrokesRequest(req)') < indexOf('engines.applyMaskStrokes(') compares the call sites, not the import line; throw literal 'INVALID_INPUT:${check.code}@${check.field}' pinned inside the window.
• File A carries 22 its (brief said ~20) — numbered topics split into finer its for per-item expect labels; boundary ACCEPTS also pinned (1000 strokes OK, dims 12000 OK, combine pass-through with no default assumption).

--- NEXT ACTIONS: none blocking. Optional follow-ups for a future agent: (1) an integration test exercising applyMaskStrokes end-to-end through the hardened IPC handler once a fixture project exists; (2) pin MASK_STROKES_VERSION attachment-to-rows migration path when v2 of the envelope codec lands.

---

## P07-F09 — cleaning-mask-editor-roundtrip integration tests · ARCHIVAL REPORT

**Deliverable:** `tests/integration/cleaning-mask-editor-roundtrip.test.ts` (1 new file, 856 L, 20 dense its) on the REAL `maskEditor` engine + REAL `cleanupStore` + REAL tmpdir projects. Zero existing files touched; no commits.

## Case census (20/20 PASS)

| # | Case | Status |
|---|------|--------|
| 1 | `mask-editor-full-session-roundtrip` (9-op session: create→stroke→invert→expand(1)→shrink(1)→feather(2)→erase→merge(2nd doc)→restore(2); saveProject+close+reopen; asserts (a)–(h): 11 assets sha256==column + no `.tmp`; chain 1..9 contiguous, parent=prev row id, restore.parent=v8; current_version_id=restore row; changes `[create,stroke,invert,expand,shrink,feather,erase,merge,restore]`; preview bytes byte-equal + contentHash; restore.paintedPx==v2.paintedPx==16; original sha unchanged (NFR-T5-001); no base64 in six tables w/ positive controls) | ✓ |
| 2 | `op-b-sees-op-a-pixels` (v3 carries BOTH disjoint rects: paintedPx 13; px probes 255/0; decode count 13) | ✓ |
| 3 | `restore-byte-fork-old-immutable` (old v2 sha unchanged; v4 bytes === v2 bytes; count 3→4) | ✓ |
| 4 | `protect-clip-zero-px-in-stored-asset` (stored asset: 0 px α≥128 AND 0 px α>0; paintedPx 0) | ✓ |
| 5 | `locked-region-rejection-matrix` (stroke rejects; `overrideLocked` passes; invert rejects EVEN w/ override; restore succeeds locked; `regionLocked===true`; changes `[create,stroke,restore]`) | ✓ |
| 6 | `merge-guards` (different page ⇒ `/MASK_SOURCE_PAGE_MISMATCH/`; 6×6 anchor ⇒ `/IMAGE_DIMS_INVALID/`; missing ⇒ `/MASK_DOCUMENT_NOT_FOUND/`; target untouched) | ✓ |
| 7 | `write-once-collision` (raw `insertMaskVersion` v2 retry ⇒ `/MASK_VERSION_EXISTS/`; file+sha intact, no `.tmp`) | ✓ |
| 8 | `wand-floods-anchored-original` (real 600×900 original, paintedPx > 0; rmSync original ⇒ `/MASK_ORIGINAL_NOT_FOUND/`; preview still valid) | ✓ |
| 9 | `erase-tool-guard + radius bounds` (eraser-in-erase ⇒ `/MASK_ERASE_TOOL_INVALID/`; expand 0/1.5/101 ⇒ `/MASK_RADIUS_INVALID/`; doc stays usable) | ✓ |
| 10 | `restore-noop` (restore(1)/(0)/(6) ⇒ `/MASK_RESTORE_NOOP/`; no writes) | ✓ |
| 11 | `protect-rationale-gate` (no rationale ⇒ `/MASK_PROTECT_RATIONALE_REQUIRED/`; with rationale ⇒ v2, 16px) | ✓ |
| 12 | `throw-path-db-reopenable` (locked throw mid-pipeline; op on doc B succeeds; close→save→reopen clean; post-reopen invert ⇒ 48) | ✓ |
| 13 | `feather-soft-asset-next-op-threshold` (stored gray set exactly {25,76,128,179} counts {28,20,12,4}; all strictly in (0,255); paintedPx(α≥128)=16; shrink(1) ⇒ 4 ≤ 16) | ✓ |
| 14 | `op-after-restore-reads-restored-base` (invert after restore(2) ⇒ 48, not 44; decoded count 48) | ✓ |
| 15 | `preview-read-only` (2 previews byte-identical; version/asset row counts unchanged; hash==file) | ✓ |
| 16 | `paintedpx-pixel-count` (4×4 ⇒ paintedPx 16; decoded 16; PNG bytes > 16) | ✓ |
| 17 | `structured-clone-safety` (structuredClone + JSON round-trip ⇒ deep `toEqual`) | ✓ |
| 18 | `missing-doc-guards` (applyMaskEdit ⇒ `/MASK_DOCUMENT_NOT_FOUND/`; preview/state ⇒ `null` — engine's actual contract) | ✓ |
| 19 | `multi-region-isolation` (B's active asset byte-identical before/after 3 ops on A; B count 1; head unchanged) | ✓ |
| 20 | `full-determinism` (same frozen 6-op session on 2 fresh docs ⇒ 7-sha sequences identical, each == mask_assets.sha256; paintedPx `[0,16,48,60,48,48,44]`) | ✓ |

## Verification outputs (verbatim)

```
$ npx tsc -p tsconfig.node.json --noEmit && npx tsc -p tsconfig.web.json --noEmit
NODE_TSC_OK / WEB_TSC_OK                    # 0 errors / 0 errors
$ npx eslint tests/integration/cleaning-mask-editor-roundtrip.test.ts
ESLINT_CLEAN                                # 0 errors, 0 warnings
$ npx vitest run tests/integration/cleaning-mask-editor-roundtrip.test.ts
 ✓ tests/integration/cleaning-mask-editor-roundtrip.test.ts (20 tests) 666ms
 Test Files  1 passed (1) / Tests 20 passed (20) / Duration 956ms
                                             # stability re-run: 20/20, 806ms — budget <20s met
$ npx vitest run tests/integration/cleanup-persistence-roundtrip.test.ts tests/integration/cleanup-migration.test.ts
 ✓ cleanup-persistence-roundtrip.test.ts (1 test) 88ms · ✓ cleanup-migration.test.ts (4 tests) 35ms
 Test Files 2 passed (2) / Tests 5 passed (5) / Duration 440ms
$ git status --porcelain
 M src/main/ipc.ts                              # pre-existing (phase-07 head)
 ?? src/main/services/cleaning/maskEditor.ts    # pre-existing (engine, not mine)
 ?? src/shared/cleaning/maskStrokes.ts          # pre-existing (codec, not mine)
 ?? tests/integration/cleaning-mask-editor-roundtrip.test.ts   # ← MY SOLE FOOTPRINT
 ?? tests/unit/cleaning-mask-editor-pure.test.ts    # sibling F08, appeared mid-session, never touched
 ?? tests/unit/cleaning-mask-strokes.test.ts        # sibling F08, never touched
```

## Honest findings (engine behaviors differing from brief expectations)

1. **wand × real imported pages is unreachable today:** `loadWandImage` reads `join(projectDir, page.originalPath)`, but real import (importService→projectService) stores `original_path` **absolute** ⇒ double-prefixed path ⇒ wand on any real imported page throws `MASK_ORIGINAL_NOT_FOUND`. Verified empirically (first run failed exactly there). Positive wand case therefore runs on a page row inserted via the REAL `projectService.insertPage` API with a **relative** `original_path` resolving to the real imported PNG (same bytes/dims/hash) — the only contract the engine can reach. Flag for upstream: ipc callers passing imported pageIds will hit this. Not bent — the negative (deleted original) is exercised on the real file. [Main-Agent adjudication 07-8: verified against importService.ts:215 + runtime.ts reads — CENTRAL FIX APPLIED (isAbsolute resolution) and PROVEN by direct probe on an absolute-path page; the test's relative-path case remains valid as the backward-compat half.]
2. **Engine does no stroke-shape validation** (`maskStrokes` guards live at the ipc boundary only) — `applyMaskEdit` accepts arbitrary stroke objects; tests feed well-formed strokes except where the engine's own guards fire (eraser-in-erase, radius).
3. **Read APIs return `null` (never throw)** for missing ids — pinned as the actual contract in case 18.
4. **Feather ramp realized values are geometry-dependent:** the brief's "25..230" is the α-formula bound; a 4×4 rect at r=2 cannot sustain depthE=2, so the realized set is exactly {25,76,128,179} with counts {28,20,12,4} — asserted exactly (stronger than existence).

## Deviations (justified)

- **imageHash:** real page sha256 (roundtrip precedent; satisfies store `HASH_RE`) instead of `'ab'.repeat(16)`.
- **Case 1 erase rect:** brief's "subtracting the center" lands inside the post-shrink hole (raster no-op); used painted 2×2 at (5,5) so erase is measurable (44px exact).
- **Base64 scan:** all six tables scanned w/ P05 positive controls; non-empty required only for `mask_*` tables (no cleanup jobs/artifacts/reviews exist in this session — empty tables trivially pass).
- **Regions:** raw SQL insert (p23 precedent — no public region-insert API exported to tests).
- **Case 4 protect doc `kind:'clean'`:** keeps the rationale gate out of the protection-clip path; the gate is independently covered by case 11.
- **`Buffer.from(...).equals(...)`:** `Uint8Array.equals` is absent from ES2023 lib without DOM.
- **tmpdirs** left in `os.tmpdir()` per house precedent; every db closed in `finally`.

---

## P07-F10 (IMPLEMENTATION, TESTS — panel 10/10) — ADVERSARIAL BATTERY REPORT

Repo: /home/z/my-project/fresh-clone-s5p06 @ 92bb871. Created file (ONLY footprint): tests/unit/cleaning-mask-adversarial.test.ts.

### 1) BATTERY (verbatim)
1. `npx tsc -p tsconfig.node.json --noEmit` → 0 errors (NODE_TSC_OK) · `npx tsc -p tsconfig.web.json --noEmit` → 0 errors (WEB_TSC_OK)
2. `npx eslint tests/unit/cleaning-mask-adversarial.test.ts` → 0 errors, 0 warnings (exit 0; Node emits a pre-existing MODULE_TYPELESS_PACKAGE_JSON runtime notice — not a lint finding).
3. `npx vitest run tests/unit/cleaning-mask-adversarial.test.ts` → ✓ (12 tests) 96ms · Test Files 1 passed (1) · Tests 12 passed (12) · Duration 259ms (≪ 3s budget).
4. `npx vitest run` (FULL SUITE) → **Test Files 115 passed (115) · Tests 1525 passed | 1 skipped (1526) · Duration 52.03s**.
5. `git status --porcelain` → my footprint EXACTLY 1 new file (pre-existing uncommitted: M ipc.ts, ?? maskEditor.ts, ?? maskStrokes.ts, 3 sibling test files — never mine).

### 2) IT-CENSUS (12 dense its, 1 Arabic describe, kebab-English it + Arabic clause)
 1. `fuzz-malformed-requests-classified` — 120 LCG-mutated malformed reqs; try/catch firewall (any throw fails), ok:false ⇒ code ∈ 13-code frozen REJECT_VOCAB; hand-written per-mutation oracle.
 2. `fuzz-valid-requests-passthrough` — 40 valid reqs ⇒ ok:true + value toBe(req) (same reference) + req deep-equals pre-call JSON snapshot.
 3. `fuzz-envelope-roundtrip` — 60 envelopes, first 10 walk the union in order (coverage guaranteed), rest LCG; isMaskEditEnvelope ⇒ true; JSON.stringify→parse ⇒ still true; decodeEnvelope([env]).change === env.change + envelope toEqual(env); all-10-members coverage set.
 4. `codec-hostile-inputs` — decodeEnvelope(null as never / undefined / 'str' / {} + [], [null], ['x']) ⇒ {change:'create', envelope:null}, never throws (guard truth pinned from source).
 5. `bounds-boundary-matrix` — frozen table, per-item labels, edges derived from the exported constants: strokes 1000✓/1001✗; radius 1&500✓/0&501✗; polygon 3&256✓/2&257✗; points 4096✓/4097✗; tolerance 0&100✓/−1&101✗; width AND height 12000✓/12001✗.
 6. `deeply-nested-garbage` — 4097 identical points ⇒ length reject; 500 arrays-as-points ⇒ leaf reject; 50 unknown keys ACCEPTED; deep unknown sub-key on a point ACCEPTED (tolerance pinned).
 7. `prototype-pollution-shapes` — JSON.parse '__proto__' shapes at req/stroke/envelope levels; validator returns normally (ok:true for the fully-valid polluted req; envelope create rejected via non-empty params); Object.prototype.x undefined before AND after.
 8. `envelope-restore-range` — restoreFrom 0/−1/1.5/NaN (+Inf, '1', null, undefined) ⇒ false; 1 (+2, 1e10) ⇒ true — no upper cap honestly pinned.
 9. `type-saturation-union` — 10 change values as const satisfies readonly MaskEditEnvelope['change'][] + ExactUnion two-way equality type (any add/remove breaks tsc) — house pattern.
 10. `version-and-vocabulary-freeze` — MASK_STROKES_VERSION === 'mstrokes:v1' + readFileSync(maskEditor.ts): all 11 engine codes grep-pinned.
 11. `central-fix-07-8-source-pin` — readFileSync(maskEditor.ts): 'isAbsolute(page.originalPath)' + 'join(projectDir, page.originalPath)' present, resolve index > loadWandImage index (inside the function), Arabic comment 'الحسم المركزي 07-8' present.
 12. `ipc-hardening-source-pin` — readFileSync(ipc.ts): handler window sliced from 'IPC.maskApplyStrokes' to next 'ipcMain.handle('; validateMaskStrokesRequest(req) BEFORE engines.applyMaskStrokes(; literal 'INVALID_INPUT:${check.code}@${check.field}' present.

### 3) ORACLE-VS-ACTUAL AGREEMENT (honestly measured, deterministic)
Malformed fuzz = 120 cases; 15 are kitchen-sink (i ≡ 5 mod 8) where the oracle honestly abstains (null) ⇒ vocabulary-membership-only checks.
• Prediction coverage: 105/120 = 87.5% (≥ 80% required) ✓
• Agreement among predicted: 105/105 = 100.0% (≥ 80% required) ✓
• Disagreements: 0 (pinned by expect(disagreements).toEqual([]) and the exact census pins expect(predicted).toBe(105) / expect(agreed).toBe(105), which passed — these ARE the measurement, frozen by the fixed seed).
Oracle exceptions the SUT confirmed: id='x' ⇒ ok; dims=1001 ⇒ ok; points=[] ⇒ ok (length 0 legal); undefined on optional fields (combine/box/polygon/seed/tolerance) ⇒ ok — all pinned in the oracle.

### 4) DETERMINISM
In-file mulberry32 consuming the house constant vector [1814248701, 2654435761, 1, 0] (same vector as geometry-golden.json lcg, pinned by golden-alignment-probes.test.ts); seed 20261107 (+1/+2 derived seeds for the positive/envelope its). Zero Date.now / Math.random. HOSTILE_POOL frozen 14 values exactly as briefed.

### 5) FAILURES — none. Full suite green; nothing investigated-and-hidden.

### 6) DEVIATIONS (justified)
• "~120/~40/~60" iteration counts implemented as exact 120/40/60.
• codec-hostile list extended from the 4 briefed inputs to 7 (+'[]', [null], ['x']) — same guard truth, extra codec hardening.
• bounds matrix dims row split into width+height rows (mirrors sibling's per-field style); all edge numbers exactly as briefed.
• restore-range added Infinity/'1'/null/undefined rejects and 2/1e10 accepts — honest pinning of the actual integer≥1-no-cap rule.
• No in-repo mulberry32 implementation existed to copy (house precedent is the constants vector only) ⇒ implemented in-file, all 4 constants consumed, documented as house vector.

---

*End of Phase-07 verbatim archive — 10 agent reports (F01..F10; F02/F04 = retries after first-launch infra 500s; F03 = UV-flagged design honestly recovered by Main-Agent verification; all infra failures documented in the archive header). Main-Agent central acts this phase: consolidated spec + adjudications 07-1..07-6; central adjudication 07-7 (p23 Windows timeout accommodation, commit 92bb871 — Windows #61 GREEN); central fix 07-8 (wand absolute-path resolution) proven active by direct probe; sole committer of the unified Phase-07 commit.*
