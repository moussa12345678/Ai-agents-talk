# STAGE 04 — PHASE 03 AGENT REPORTS (VERBATIM ARCHIVE)

**Existing Typography Engine Forensics — 10 real independent subagents (P03-A01..A10), run in parallel
on 2026-11-03 against `stage-4/arabic-rtl-typesetting @ 804f67d` (node_modules installed, 242/242 green).**

Method notes: every agent was read-only (zero repo modifications; probes executed from /tmp or via
vitest with external config). Agents quote real code lines (file:line) and ran real probes against the
actual engine modules (`harfbuzzjs` 1.6.4 + bundled `NotoNaskhArabic-VF.ttf`/`NotoSansArabic-VF.ttf`).
Findings are separated from hypotheses inside each report. One infrastructure retry occurred (P03-A03
first launch failed with a harness UTF-8 error before producing any output; relaunched fresh).

---

# P03-A01 — Repository Forensics Agent

## Files examined
`src/shared/contracts/ipc.ts` · `src/main/ipc.ts` · `src/main/preload.ts` · `src/main/services/typesetting/{bidi,shaping,layout,effects}.ts` · `src/main/services/editor/{textOps,regionOps,engineDispatch}.ts` · `src/main/services/pipeline/{runtime,definitions,orchestrator}.ts` · `src/main/services/export/exportService.ts` · `src/main/services/agent/zenithAgent.ts` · `src/main/services/projects/projectService.ts` · `src/main/db/schema.sql` · `src/shared/domain/types.ts` · `src/shared/editor/ballon.ts` · `src/renderer/app/EditorWorkspace.tsx` · `src/renderer/editor/PropertiesPanel.tsx` · `src/renderer/state/store.ts` · tests (`bidi,shaping,l2-*,p20,p23-*,p23-wiring`) · `scripts/{visual-evidence,l2-visual-evidence}.mjs`

## Commands executed
`git branch --show-current && git log --oneline -5` → stage-4/arabic-rtl-typesetting @804f67d · `wc -l` on 11 key files → 3419 lines total · rg searches: `MIRRORS|wrapWords`, `fonts:dir|fontsDir`, `font_profiles|fallbackChain`, `layoutToSvg|renderEffectsSvg|rasterizeEffects|compositeEffects|fitTextToBubble|...`, `api()\.\w+|zenith\.\w+(` (renderer), `deps\.shaper`, `letterSpacing|outlineWidth|bold|italic`, `INTO bubbles|INTO font_profiles` → **zero hits** (all three tables never written) · Read of all files above.

## FINDINGS — VERIFIED EVIDENCE

**1. Entry points.** Text ops channels in `ipc.ts:21-73`; preload bridges them at `preload.ts:22-31` (textFindReplace/textBatchFormat/textExport/textImportFile/maskApplyStrokes/regionEdit/effectsValidate/contextEstimateTokens), `preload.ts:46-53` (pipelineRun/agentCommand/exportRun). Renderer rg census: UI actually calls only `settingsGet/Set, projectsList/Create/Open/Save, pageGet, pageUpdateState, textImport, importRun, chapterCreate, exportRun, historyPush, agentCommand/Control` (store.ts:73,133-181,297-341,370; AgentDashboard.tsx:17; SettingsPage/Dashboard providers+backup). **No renderer call to pipelineRun/pipelineControl/jobsList/textFindReplace/textBatchFormat/textExport/textImportFile/regionEdit/effectsValidate/contextEstimateTokens/maskApplyStrokes/appInfo** — pipelines are reachable from UI only via `agentCommand` intents. Text producers: EditorWorkspace toolbar button `+addTextLayer` (EditorWorkspace.tsx:118) and canvas double-click (:127-132); PropertiesPanel textarea (PropertiesPanel.tsx:26-31, `dir="rtl"` hardcoded) + font/size/align/color/autofit controls (:35-71); store `addTextLayer`/`updateTextBlock` (store.ts:184-233) → `pageUpdateState` → `projectService.applyPageState` → `upsertTextBlock` (style JSON, projectService.ts:324-329, 387-395).

**2. Engine modules.** `bidi.ts` exports BidiRun/charClass/splitRuns/visualRuns/wrapWords/MIRRORS; layout.ts:3 imports only `visualRuns, splitRuns`. `shaping.ts` ShapingService used by layout.ts:2, effects.ts:6, exportService.ts:36, runtime.ts:11-12, zenithAgent.ts, ipc.ts:20. `layout.ts` TextLayoutEngine+layoutToSvg used by exportService.ts:37, runtime.ts:12, zenithAgent.ts, tests, scripts. `effects.ts` renderEffectsSvg/rasterizeEffects/compositeEffects/validateEffectStack: only engineDispatch.ts:25 (validate + dead re-export renderEffects at :278), tests, `scripts/l2-visual-evidence.mjs:8`. `textOps.ts`: engineDispatch.ts:11-23 imports all except `transformCase` (test-only). `regionOps.ts`: only `fitTextToBubble` has a production caller (zenithAgent.ts:18,335); `associateRegionsToBubbles/extractBubbleRegion/coverageRatio/planRegionEdit` are test-only — engineDispatch.applyRegionEdit (:141-189) reimplements move/resize/associate inline.

**3. Pipeline typesetting step** (runtime.ts:440-516): translation step inserts `translations` rows status='draft' (runtime.ts:338-352); typesetting step pulls `SELECT * FROM translations WHERE status='draft'` (:446-448), creates layer+TextBlock with hardcoded default style incl. `fontFamily:'Noto Naskh Arabic'` (:471-485), flips status→'approved' (:488), runs autofit for every block using region bbox or fallback `{x:40,y:40,w:page.width*0.4,...}` (:494), writes back **only** `res.fontSize`+renderedAt to the live row (:506-512). **`res.overflow` and `res.heightPx` are discarded here and in export**; the sole consumer of `overflow` in src is zenithAgent.ts:235 (agent review queue).

**4. Export path** (exportService.ts:95-120): `rasterizeTextLayer` → `new TextLayoutEngine(this.shaper, fontPath)` with **hardcoded `fontPath = ${this.fontsDir}/NotoNaskhArabic-VF.ttf`** (:101) → `engine.layout` (:103-110) → `layoutToSvg` (true HarfBuzz glyph paths + clip, :111-117) → rewrapped SVG → `sharp(...).png()` (:118-119). Composite via sharp (:123-136), mapLimit 4 concurrency. Style fields consumed: fontSize, minFontSize, lineHeight, align, direction, autofit, color. **Ignored: fontFamily, bold, italic, letterSpacing, outlineColor, outlineWidth** (TextStyle types.ts:100-114 carries 13 keys). Box fallback `{x:40,y:40,w:300,h:120}` at ipc.ts:486. Locked-raw-region filter at ipc.ts:477-480.

**5. DB layer** (schema.sql): `text_blocks(id,layer_id,region_id,text,style JSON,rendered_at)` :63-70 — style blob roundtrips but 6 of 13 keys never read by engines; `regions` :34-49 (direction/script/orientation/language used; region.direction only read in qc runtime.ts:536); `translations` :82-93 (status used; `ocr_result_id` always NULL — runtime.ts:340); `font_profiles` :129-135 **dormant — zero readers/writers** (rg "INTO font_profiles" = no hits); `bubbles`/`characters` also never written.

**6. Dead/vestigial verified.** `MIRRORS` (bidi.ts:29): zero importers in src+tests — dead. `wrapWords` (bidi.ts:131): imported only by bidi.test.ts:3 — production-dead; layout.ts:104-121 and regionOps.ts:108-123 each re-implement wrapping (3rd copy in zenithAgent measure fn :335-337). `fonts:dir`: handler ipc.ts:552, but no `fontsDir` method in preload.ts/ZenithApi — unreachable dead channel (same class: `projectRestore` ipc.ts:206, and `historyApply` is an empty no-op handler ipc.ts:375-377). `font_profiles`+`fallbackChain`: dormant; `BatchFormatPatch.fontProfileId` (textOps.ts:178) accepted but ignored by planBatchFormat (:192-200).

**7. Phase-01 claims verified.** S4-001 dual engines CONFIRMED: preview is Chromium DOM/CSS — EditorWorkspace.tsx:142-171 renders `div.text-layer` with `direction/fontFamily/fontSize/lineHeight/textAlign/color/fontWeight` (no canvas, no fillText, no contentEditable anywhere in renderer); export is HarfBuzz→SVG→sharp (exportService.ts:95-120). Preview additionally ignores autofit/minFontSize (no layout run in renderer). S4-005 CONFIRMED: no in-canvas editing; textarea-only (PropertiesPanel.tsx:26-31). S4-016 CONFIRMED: `(this.pipelineRuntime as any).deps.shaper = this.shaper` at **ipc.ts:408 and 422** exactly; root cause `shaper: null as any` at ipc.ts:142 + private `deps` (runtime.ts:42).

## Call graph (caller → callee)
- EditorWorkspace.tsx:118/:131 → store.addTextLayer (store.ts:184) → pageUpdateState (store.ts:73) → ipc pageUpdateState (ipc.ts:247) → applyPageState (projectService.ts:387) → upsertTextBlock (:324)
- PropertiesPanel.tsx:30-70 → store.updateTextBlock (store.ts:223) → (same persistence chain)
- PropertiesPanel.tsx:76 → store.runExport (store.ts:328) → api.exportRun (preload.ts:53) → ipc.ts:442 → ensureShaper (ipc.ts:157) → ExportService(shaper,fontsDir) (ipc.ts:448) → getTextBlocks/getRegions (ipc.ts:465-466) → rasterizeTextLayer (exportService.ts:95) → TextLayoutEngine.layout (layout.ts:97) → measure/layoutLine (layout.ts:51,60) → splitRuns/visualRuns (bidi.ts:54,125) → ShapingService.shape (shaping.ts:88) → layoutToSvg (layout.ts:169) → glyphPath (shaping.ts:128) → sharp.png (exportService.ts:119) → composite/exportPages (:123,138)
- AgentDashboard.tsx:17 → api.agentCommand (preload.ts:50) → ipc.ts:417 → ensureShaper + deps.shaper cast (:421-422) → ZenithAgent.executeCommand → intents: `typeset/fix-formatting` (zenithAgent.ts:210-248) → TextLayoutEngine.layout (:225); `bubble-fit` (:321-354) → fitTextToBubble (regionOps.ts:129) → shaper.shape; `apply-font` (:194-208) → direct SQL on text_blocks.style; `find-replace/batch-format/region-edit/mask-op` (:284-369) → engines.* (engineDispatch.ts:52,98,141,207) → planFindReplace/planBatchFormat/planRegionEdit-inline/applyStrokes → upsertTextBlock/addHistory
- ipc.ts:406 pipelineRun → PipelineRuntime.run (runtime.ts:48) → Orchestrator.run (orchestrator.ts:110-128) → executeStep (runtime.ts:170) → translation step (:296) → translations table → typesetting step (:440) → TextLayoutEngine.layout (:495) → upsertTextBlock (:508) → export step (:568) → ExportService.exportPages (:597)
- (orphan edge) ipc.ts:265-296 engine channels → engineDispatch → textOps/effects — **no renderer caller exists**
- (orphan edge) tests + scripts/l2-visual-evidence.mjs:38-39 → renderEffectsSvg/rasterizeEffects — no production caller

## Orphan/dead code census
| Item | Evidence | Status |
|---|---|---|
| `MIRRORS` export | bidi.ts:29; 0 importers | Dead |
| `wrapWords` | bidi.ts:131; bidi.test.ts only | Test-only |
| `transformCase` | textOps.ts:268; tests only | Test-only |
| `fonts:dir` IPC | ipc.ts:552; absent from preload.ts | Dead channel |
| `projectRestore` handler | ipc.ts:206; absent from preload | Dead channel |
| `historyApply` | ipc.ts:375-377 empty no-op; no renderer caller | Dead |
| `font_profiles` table + `FontProfile.fallbackChain` | schema.sql:129-135, types.ts:187-194; 0 r/w | Dormant |
| `BatchFormatPatch.fontProfileId` | textOps.ts:178 ignored in :192-200 | Accepted-but-ignored |
| `bubbles`/`characters` tables | 0 INSERTs in src+tests | Dormant |
| effects render path | renderEffectsSvg/rasterizeEffects/compositeEffects; only tests+scripts; engineDispatch.ts:278 `renderEffects` 0 callers | Unreachable in product |
| regionOps: associate/extract/coverage/planRegionEdit | regionOps.ts:19,32,55,185; tests only | Test-only |
| NotoSansArabic-VF.ttf | resources/fonts; 0 src refs | Dormant asset |
| 9 ZenithApi methods (textFindReplace, textBatchFormat, textExport, textImportFile, regionEdit, maskApplyStrokes, effectsValidate, contextEstimateTokens, pipelineRun/Control/jobsList, appInfo…) | renderer rg census = 0 calls | Exposed-but-unused |

## HYPOTHESES (not evidence)
- The `as any` shaper cast pair exists because `PipelineRuntimeDeps.shaper` was typed non-null while construction legitimately lacks an async font load; a `setShaper()` method or lazy `ensureShaper` dep would remove both casts.
- Effects engine was built (L2/P15) for parity with BT but was never integrated because TextBlock/TextStyle has no effects field — wiring requires a schema-JSON extension (RichTextStylePatch at ballon.ts:67 anticipates this but has no consumer).
- Preview-vs-export divergence was tolerated pre-Stage-4 because visual evidence was generated by scripts (l2-visual-evidence.mjs), not the editor preview.

## DEFECTS
- **[P03-A01-D01] HIGH** — Dual text layout engines: preview=Chromium CSS DOM (EditorWorkspace.tsx:142-171), export=HarfBuzz→SVG (exportService.ts:95-120); different bidi/wrap/font resolution → WYSIWYG broken. *(confirms S4-001)*
- **[P03-A01-D02] HIGH** — `style.fontFamily` ignored by export/pipeline/agent (exportService.ts:101 hardcodes NotoNaskhArabic-VF; runtime.ts:442; zenithAgent.ts:215,323); font dropdown cosmetic (PropertiesPanel.tsx:5,35).
- **[P03-A01-D03] MEDIUM** — `res.overflow`/`heightPx` discarded by pipeline typesetting (runtime.ts:495-512) and export; only zenithAgent.ts:235 reads overflow. Silent overflow relies solely on SVG clip (layout.ts:179-184).
- **[P03-A01-D04] MEDIUM** — Effects engine unreachable end-to-end: no persistence field, no IPC renderer caller, `renderEffects` re-export dead (engineDispatch.ts:278).
- **[P03-A01-D05] MEDIUM** — 9+ IPC channels exposed in preload with zero renderer callers; L2 engines reachable only via agent intents/tests.
- **[P03-A01-D06] LOW** — `MIRRORS` dead export; `wrapWords` test-only; 3 duplicate wrap implementations (bidi.ts:131, layout.ts:104, regionOps.ts:108). *(confirms S4-015 part)*
- **[P03-A01-D07] LOW** — Dead channels `fonts:dir` (ipc.ts:552), `projectRestore` (:206), no-op `historyApply` (:375). *(confirms PL3-009)*
- **[P03-A01-D08] LOW** — `font_profiles`/`fallbackChain` vestigial (schema.sql:129-135, types.ts:187-194, textOps.ts:178). *(confirms S4-004 part)*
- **[P03-A01-D09] INFO** — S4-016 casts confirmed at ipc.ts:408,422 (private deps + `shaper:null as any` at :142).
- **[P03-A01-D10] INFO** — S4-005 confirmed: textarea-only editing, `dir="rtl"` hardcoded (PropertiesPanel.tsx:27); preview ignores autofit/minFontSize/italic/letterSpacing.

## VERDICT
The text path is a **working but asymmetric architecture**: a single, genuinely good main-process typesetting core (bidi-lite → per-run HarfBuzz shaping → autofit layout → glyph-path SVG → sharp) serves pipeline, agent and export, backed by a clean persisted model (text_blocks.style JSON, regions, translations with draft→approved flow). However, the renderer lives in a parallel universe: preview is pure Chromium CSS with no layout/autofit and a cosmetic font selector; six L2 engine channels and the whole effects subsystem are wired to main but have no UI caller; overflow signals are dropped by the pipeline; and a measurable layer of dead code (MIRRORS, wrapWords, fonts:dir, font_profiles, bubbles/characters, planRegionEdit, NotoSansArabic) plus `as any` shaper injection testify to engines built ahead of their integration surface. Stage-4's core work is therefore consolidation, not creation: unify on one layout authority, surface overflow, activate font profiles/effects, and delete or wire the orphans.

---

# P03-A02 — Arabic Linguistics Agent

## Files examined
`tests/fixtures/typography-corpus/corpus.json` (39 entries, v2); `tests/unit/{typography-corpus,shaping,bidi,autofit}.test.ts`; `src/main/services/typesetting/{shaping,layout,bidi,effects}.ts`; `tests/helpers/context.ts`; `resources/fonts/` (NotoNaskhArabic-VF.ttf 307,592B, NotoSansArabic-VF.ttf 844,676B, OFL texts); `tests/unit/r4-regressions.test.ts`; Stage-4 docs (requirements-freeze S4-002/008, phase-01/02 reports).

## Commands executed
- `npx vitest run tests/unit/{shaping,typography-corpus,bidi,autofit}.test.ts` → **17/17 pass** (corpus test incl. ×2 determinism run).
- `/home/z/p03a02-probe/probe.mjs` — harfbuzzjs 1.6.4 direct (same call sequence as `ShapingService.shape`), Naskh+Sans @32px, printing gid/cluster/xAdvance/xOffset/yOffset.
- `probe2.mjs` — GSUB/GPOS feature tags, glyph names, precomposed-form cmap, rlig feature toggle. `probe3.mjs` — `shapeWithTrace`, rlig on/off differential, mark ink bboxes via `glyphToPath`.
- `esbuild` bundle of real `ShapingService`+`TextLayoutEngine`+`layoutToSvg` → `node engine-bundle.mjs` (line counts, PositionedGlyph/SVG mark evidence, `splitRuns` punctuation probes).

**Key numeric results:** P1 "السَّلَامُ عَلَيْكُمْ": 22 glyphs, **10 zero-advance marks, 10/10 nonzero yOffset** (−1…−9px); shadda(−9)+fatha(−5) stack on س. P2 "لا لأ لإ لآ": **14 glyphs, not 7** — each lam-alef = 2 interlocking `.rlig` glyphs (`uni0644.init.rlig`+`uni0627.fina.rlig`); rlig=0 → plain forms, total 15px vs 17px; pair advance 17px == precomposed U+FEFB glyph advance 17px → ligature IS applied, as 2-glyph composition. P2b "سلام"@100px: 4 glyphs (matches `shaping.test.ts:16`). P3 tatweel: 12 glyphs, 7px/tatweel. P4 ZWNJ/ZWJ: 9 glyphs each (invisible zero-adv glyph; joining form gid 8→9 changes; width identical 61px); plain: 8. P5a "١٢٣٫٤٥" shaped RTL → clusters 5…0 (number reverses — confirms why engine routes digits to LTR runs; engine path is correct). P6 "«أهلاً بك!»": 14 glyphs; tanween-fath mark yOfs −6. P8 "مُحَمَّد"@100: 8 glyphs, 4 marks, all nonzero yOfs (fatha −7, shadda −19). Engine run: all 4 marks get `y=baselineY`; **fatha & shadda emit identical SVG translate `354.00,38.40`**. Mark ink sits ~24px above glyph origin; yOffset pulls it into place — dropped → marks float ~6–20px too high and stacks collide. Letter dots are marks too (ن dot yOfs −16, ق −8, ي −1). Assertion arithmetic: per-battery 123 ticks (36+31+56), ×2 + 4 + 1 = **251 ≥ 200; unique ≈128**.

## Corpus category matrix (24 rows)
| Category | Status | Evidence |
|---|---|---|
| isolated letters | partial | T2-06 'و'; shaping.test.ts:13 'س' — 2 letters only |
| connected letters | covered | T2-01 'سلام'; shaping.test.ts:16-21 contextual-form assertion |
| all joining states | missing | no init/medi/fina/isolated matrix anywhere |
| harakat/tashkeel | partial | shaping.test.ts:45-50 length>0 only; zero harakat entries in corpus |
| shadda+sukun | missing | none (shadda only inside 'مُحَمَّد', unasserted) |
| tanween | partial | incidental: T2-11 'ريالاً', T3-07 'جداً' |
| hamza forms | partial | incidental إ only (T1-07); ء أ ؤ ئ آ untested |
| lam-alef لا لأ لإ لآ | missing | no dedicated entry/assertion; incidental لا in 'سلام' |
| long words | partial | T2-07 = ا×24 (artificial); no real long Arabic word |
| multi-line | covered | T3-08 multiLineWrap; autofit.test.ts:57-75 |
| Arabic-Indic digits | covered | T1-03/04, T2-04/10, T3-04; bidi.ts:36-43 (٫٬→L) |
| Western digits | covered | T1-07/10, T2-03/11, r4-regressions:86-101 |
| parentheses | covered (runs) | T1-05/06/12, T3-15; mirroring itself unasserted (bidi.ts:121-124) |
| quotes | partial | T1-09 «اقتباس» bidi-only; no shaping/layout test |
| question marks | missing | no ؟/? in any corpus entry or test (grep) |
| mixed AR/EN | covered | T1-05..11, T2-03/11, T3-03/15 |
| Latin terms in Arabic | covered | T2-03, T2-11, r4:89 'hello' |
| EN paragraph in Arabic | missing | T1-02 is one LTR line; no multi-line EN block |
| fallback fonts | missing | all tests use NASKH (helpers/context.ts:12); NotoSansArabic never loaded in tests/prod |
| multiple sizes | covered | corpus test:75-79 (24→48px scaling); sizes 16–33 |
| vertical text | missing | LayoutStyle.direction only rtl|ltr (layout.ts:15); no TTB/BTT |
| narrow bubbles | partial | T3-09/10 w=40 rects; autofit w=20 — rectangles only |
| irregular bubbles | missing | all boxes {w,h} rects; no ellipse/starburst/polygon |
| overflow text | covered | T3-07/09/10/11; autofit.test.ts:43-55 |

## FINDINGS — VERIFIED EVIDENCE
1. **S4-002 confirmed, worse than stated**: `layout.ts:88` pushes `{x: gx+g.xOffset, y: baselineY…}` — yOffset never read; `PositionedGlyph` has no y-offset field (layout.ts:19-25); `layoutToSvg` translates at baseline (layout.ts:189-192). Probe: 10/10 marks (Naskh) and 4/4 (P8) carry nonzero yOffset (−1…−20px); **letter dots are also marks** (ن −16px), so dropping yOffset misplaces dots AND harakat; fatha+shadda collapse onto one translate.
2. **S4-008 confirmed**: `shaping.test.ts:45-50` asserts only `length>0`/`width>0`; corpus contains **zero** harakat entries (only incidental tanween); grep across tests finds no `xAdvance==0`, mark-cluster, or yOffset assertion (only a mock with yOffset:0, p20:242).
3. **Lam-alef**: engine+font produce the ligature as 2 interlocking contextual glyphs (trace: GSUB rlig lookup 38→lookup 2 swaps g70/g9→g71/g10; names `.rlig`; rlig-off differential 15→17px; advance equals U+FEFB). The "1 glyph per ligature" expectation is font-model-specific, not an engine defect.
4. **Determinism ×2 real** (typography-corpus.test.ts:316-328 digest compare; T2-12 uses deltas); **≥200 gate passes only by counting the re-run** (251 = 2×123+5; unique ≈128 vs original spec 205; comment at :46).
5. Digit runs correctly routed LTR (charClass AN→L, bidi.ts:33-43); forced-RTL control reverses ١٢٣٫٤٥ (clusters 5…0) — the R4 setDirection fix is load-bearing.
6. NotoSansArabic-VF tested by probe: shapes fine (14 glyphs, same 2-glyph lam-alef; mark yOffsets POSITIVE +1 vs Naskh negative) but is dead weight in tests/production.

## HYPOTHESES (separated)
- Correct mark consumer formula is likely `translate(x+xOffset, baselineY−yOffset)` given ink ~24px above origin; sign differs per font (Naskh negative, Sans positive) — needs a pixel-level render check before fixing S4-002.
- `shaping.test.ts:16` `toBe(4)` implicitly encodes the 2-glyph lam-alef model; a font swap to a 1-glyph-ligature font breaks it confusingly.
- Arabic comma ، (U+060C) classed R by block range (UAX#9: CS) — "٣،٥" splits into 3 runs vs single AN run in UAX#9; harmless with spaces, edge case without. Same for ؟ (ON).
- The ≥400 floor + corpus v3 expansion (phase-02 rec) would close the counting nuance.

## DEFECTS
- **[P03-A02-D01] HIGH — Mark yOffsets dropped end-to-end (S4-002, extended)**: harakat AND decomposed letter dots render misplaced (stacks collide: fatha/shadda identical translate 354.00,38.40). Evidence: layout.ts:88,189-192; probe P1/P8; engine-bundle output.
- **[P03-A02-D02] HIGH — No linguistic mark assertions (S4-008)**: no test asserts zero-advance, mark-cluster==base, or yOffset; corpus harakat-free. Evidence: shaping.test.ts:45-50; corpus.json (grep).
- **[P03-A02-D03] MED — Assertion floor met via double-counting**: 251 counted ticks = 2×123 battery runs; unique ≈128 < 205 spec. Evidence: typography-corpus.test.ts:47,316-331; engine-bundle line counts.
- **[P03-A02-D04] MED — Lam-alef invariant undocumented/untested**: no corpus entry for لا/لأ/لإ/لآ; glyph-count 4 in shaping.test.ts:16 encodes font-specific 2-glyph composition without comment.
- **[P03-A02-D05] MED — 24-category coverage: 8 missing, 8 partial** (matrix above): joining-states matrix, shadda+sukun, question marks, EN-paragraph-in-AR, fallback fonts, vertical text, irregular bubbles, dedicated lam-alef.
- **[P03-A02-D06] LOW — Arabic punctuation untested & misclassified**: ، ؛ ؟ absent from corpus; block-range R vs UAX#9 CS/ON (bidi.ts:12-20,44).

**Absent from corpus AND code (manga-relevant):** kashida/tatweel justification (align=start/center/end only); «» vs " " typographic policy; Arabic comma/semicolon/question-mark set; ZWJ/ZWNJ controls (probe shows they work but are untested); discretionary ligatures/feature control (`hb.shape` called with no features, shaping.ts:108 — dlig/pnum/tnum unavailable for stylized SFX); harakat color styling (no cluster→source mapping); Persian digits ۰-۹ (classified but untested).

## VERDICT
**GO-WITH-RISKS, linguistic sign-off NOT ready.** Core shaping is genuinely correct (contextual joining, 2-glyph lam-alef ligature composition, digit LTR routing, mark clustering, determinism). But Stage-4 acceptance row 5 ("harakat never separate from bases") is currently **unproven and vertically violated**: every mark — including letter dots — is mispositioned by 1–20px at 32px, and shadda+haraka stacks superimpose. S4-002/S4-008 are the blocking defects; corpus v3 must add the 8 missing categories with mark-level assertions (xAdvance==0, cluster==base, yOffset honored in PositionedGlyph) plus a rendered-pixel harakat golden.

---

# P03-A03 — Unicode & Grapheme Agent

## Files examined
`src/main/services/typesetting/{bidi,layout,shaping}.ts` (full), `src/main/services/editor/textOps.ts` (full), `src/main/services/translation/contextEngine.ts`, `src/main/services/pipeline/runtime.ts`, `src/main/services/editor/engineDispatch.ts`, `src/renderer/state/store.ts`, `src/renderer/editor/PropertiesPanel.tsx`, `src/renderer/editor/LayersPanel.tsx`; tests `unit/{bidi,shaping,typography-corpus}.test.ts`, `fixtures/typography-corpus/corpus.json`; `node_modules/harfbuzzjs/dist/index.mjs` (addText/utf16 path); docs `stage-04/agents/phase-01-reports.md`, `stage-04/requirements-freeze.md` (S4-012, NFR-T4-004).

## Commands executed
1. `git branch --show-current` → `stage-4/arabic-rtl-typesetting` (HEAD 804f67d).
2. Grep sweeps over src/ + tests/: `\.normalize\(` → **0 hits** (S4-012 confirmed); `Intl\.Segmenter` → **0 hits in code** (docs only); `split('')|Array.from(string)` → 0; `substr|substring` → 0; `/u` regexes → 4 sites; `[...str]`, `codePointAt/charCodeAt`, `slice(` → census below; ZWJ/ZWNJ/tatweel handling → 0 code hits, 0 corpus/test hits.
3. Wrote `/tmp/p03a03_probe.ts` (pure ASCII, `\u` escapes) — **charClass + RTL_RANGES + splitRuns copied VERBATIM from bidi.ts** (only Arabic comments replaced by `[ar-comment]` placeholders; logic byte-identical). Ran `node --experimental-strip-types`. Key outputs:
   - `"نص cafe\u0301 مزيد"` base rtl → runs `rtl:"نص "`, `ltr:"cafe"`, `rtl:"\u0301 مزيد"`; visual → mark lands at line's far LEFT. Same string base **ltr** → mark stays inside `ltr:" cafe\u0301 "` (bug is RTL-base-specific).
   - `"م\u200Dر"` → **single** `rtl` run (also `"م\u200Cر"`); `"ab\u0300cd عربي"` → mark kept inside `ltr:"ab\u0300cd"`; `"عربي\u0640tatweel"` → `rtl:"عربيـ"` + `ltr:"tatweel"`; `"\uD800"` → 1 run, class N; `"  leading…"` → `rtl:"  "` + ltr run; `"\u202Babc\u202C"` → 3 runs (controls as neutrals); `"\u0663\u060C\u0665"` → `[ltr ٣][rtl ،][ltr ٥]`, visual **٥،٣ (digits transposed)**; `"ab\u064Bcd عربي"` → 4 runs, visual `…[cd][\u064B][ab]` (harakah floats between Latin words).
   - JS semantics: `[..."\uD800"]` keeps the lone surrogate as 1 element; `split('')`/`slice` split pairs.
   - HarfBuzz (repo harfbuzzjs 1.6.4 + NotoNaskhArabic-VF): lone surrogate → 1 `.notdef` glyph gid=0 adv=65 (no crash, tofu); `"a\uD800b"` → 3 glyphs, clusters = UTF-16 unit offsets; `"م\u200Dر"` whole → meem-initial gid77 + reh gid29 joined (= plain `"مر"`); `"م"` alone → gid72 isolated (proves what a split would cost); orphan `"\u0301 مزيد"` → acute as zero-advance glyph at visual left edge; `"\u064B"` alone → gid384 adv=0; `"٣\u060C٥"` whole-string shaping → correct ٣،٥.

## Unicode-sensitive operations census
| file:line | operation |
|---|---|
| bidi.ts:55 | `[...line]` code-point iteration (cluster-blind; lone surrogate survives as 1 element) |
| bidi.ts:32 | `codePointAt(0)` per char class |
| bidi.ts:45 | `/\p{L}/u` — marks Mn/Cf fall through → 'N' |
| bidi.ts:12-20,44 | RTL ranges: whole 0600-06FF incl. harakat 064B-0652, tatweel 0640, comma 060C → 'R'; FB50-FDFF/FE70-FEFF → 'R' |
| bidi.ts:36-43 | digit classes L (incl. 0660-0669, 06F0-06F9, 066B, 066C) — 060C NOT included |
| bidi.ts:64,75,106,113 | `chars.slice().join('')` run rebuild + same-dir merge |
| bidi.ts:132, layout.ts:104 | `split(/\s+/)` wrapping (duplicate logic) |
| layout.ts:88 | `cluster: g.cluster` — run-relative UTF-16 offsets, no line-absolute map |
| shaping.ts:96 | `buf.addText` → raw UTF-16 units → `hb_buffer_add_utf16` |
| textOps.ts:49,165,273 | `/gu` regex, whole-string replace, `/\p{L}+/gu` + `charAt(0).toUpperCase()` |
| contextEngine.ts:21-22,50-53 | `for..of` + `charCodeAt<128`; glossary mark-stripping (match-only) |
| contextEngine.ts:300 | `String(i.text ?? '')` ingestion — no validity/surrogate check |
| runtime.ts:459,529; LayersPanel.tsx:22 | `slice(0,12/10/18)` cosmetic labels — can cut surrogate pairs |
| store.ts:228/403; PropertiesPanel.tsx:30 | text edits = whole-string patch (no index math) |
| tests: l2-region-ops:66, typography-corpus:62 | `[...text].length`, run-reverse expectations (no ZWJ/tatweel/mark/surrogate corpus coverage) |

## FINDINGS — VERIFIED EVIDENCE
1. **(a) Latin mark at Latin-run end, RTL base: cluster SPLIT.** N-run (mark+space) between opposite-direction strongs resolves to paragraph base (bidi.ts:60-66, 98), detaching U+0301 from "cafe" into the following RTL run; HB shapes it as an orphan zero-advance glyph at the line's far left; "cafe" loses its accent. Not reproduced with base ltr.
2. **(b) Harakat after Latin letter: SPLIT + reorder.** 064B-0652 inside 0600-06FF → strong 'R' (bidi.ts:14,44) — own RTL run between "ab" and "cd"; fathatan floats mid-line as orphan (HB gid384 adv0). UAX#9 W1 (NSM takes previous class) unimplemented.
3. **(c) ZWJ between Arabic letters: hypothesis REFUTED.** N1-lite keeps the neutral inside the same-direction run (single run "م\u200Dر"); HB joins it (meem-initial+reh-final, identical to plain "مر"). ZWNJ and emoji ZWJ-sequences also stay whole.
4. **Tatweel** = 'R' (matches UAX#9 AL) and stays inside the Arabic run — correct. **U+060C** = 'R' (range hit; not in the 066B/066C special case) vs UAX#9 CS → "٣،٥" splits into 3 runs, visual reversal transposes digits to "٥،٣"; whole-string HB shaping (D12) proves the correct result is ٣،٥. Also breaks with a following space.
5. **Lone surrogates:** `[...str]` keeps them; class 'N'; HB renders notdef, no crash; clusters remain accurate.
6. **No ingestion validation** of untrusted translation/OCR text (NFR-T4-004): `String(i.text ?? '')` → DB → layout, unchecked.
7. **Editing path is grapheme-safe by delegation:** textarea/DOM caret; whole-string patches; find/replace is whole-string with /u flags (code-point matching).

## HYPOTHESES
- better-sqlite3 binding of lone-surrogate strings may throw/replace (unprobed) — could fail a pipeline step rather than corrupt layout.
- HB's lone-surrogate handling may be U+FFFD-substitution (font lacks FFFD → gid 0) — indistinguishable from passthrough here; either way benign.
- D01/D02 frequency: café-type loanwords and mixed-script harakat in RTL manga dialogue are realistic but corpus has zero coverage.

## DEFECTS
- **[P03-A03-D01] HIGH** — Combining-mark cluster split at directional boundaries in RTL paragraphs (no W1/NSM handling). Evidence: probe case 1/1b + HB D8/D9; bidi.ts:45,60-66,98.
- **[P03-A03-D02] HIGH** — Harakat hard-classed 'R' via whole Arabic block: own run + reordering when adjacent to non-Arabic letters. Evidence: case 10 + HB D10; bidi.ts:14,44.
- **[P03-A03-D03] MEDIUM** — U+060C as 'R' (should be CS-like between AN digits): "٣،٥" renders "٥،٣". Evidence: case 8 + D12; bidi.ts:36-44.
- **[P03-A03-D04] MEDIUM** — No untrusted-text validation at ingestion (surrogates/invalid Unicode reach DB+shaper). Evidence: contextEngine.ts:300; runtime.ts:459-470.
- **[P03-A03-D05] LOW** — Cluster-blind find/replace can replace a base leaving an orphan mark (textOps.ts:165).
- **[P03-A03-D06] LOW** — Cosmetic `slice(0,n)` on arabic_text can cut surrogate pairs (runtime.ts:459,529; LayersPanel.tsx:22); `transformCase` charAt(0) no-ops on astral letters (textOps.ts:273).
- **[P03-A03-D07] INFO** — Zero `Intl.Segmenter`/grapheme segmentation engine-wide; wrapWords safe only because clusters never contain `\s` (edge: mark-on-space gets orphaned as its own "word").

## VERDICT
**Code-point-safe, grapheme-blind.** No UTF-16 index math corrupts text (DOM-delegated editing, whitespace-only wrapping, code-point iteration; astral chars and even lone surrogates structurally survive; HarfBuzz absorbs invalid input). But there is zero cluster awareness in run splitting: mixed-script text with combining marks splits clusters at directional boundaries in exactly the RTL-paragraph target scenario (D01/D02), and Arabic-Indic digit sequences with U+060C transpose (D03). Grapheme safety level: **WEAK — safe for pure Arabic and pure Latin, unsafe for mixed-script clusters and AN-digit punctuation.** Recommended fixes: treat Mn/Me/Cf (incl. ZWJ/ZWNJ, 200B-200F, 202A-202E, 2060-206F) as transparent/NSM-following in charClass; class 060C as CS; add Intl.Segmenter-backed cluster guards before run splits and find/replace; validate untrusted text at ingestion.

---

# P03-A04 — Bidirectional Text Agent

## Files examined
- `src/main/services/typesetting/bidi.ts` (147 lines, full) — engine under audit
- `src/main/services/typesetting/layout.ts` (204 lines, full) — consumer (visualRuns @67, splitRuns @53)
- `src/main/services/typesetting/shaping.ts` (grep: HB buffer `setDirection` @100–105; no manual mirroring)
- `src/main/services/editor/regionOps.ts` — **NO bidi copy** (grep for splitRuns/visualRuns/charClass/MIRRORS: zero matches)
- `tests/unit/bidi.test.ts` (full), `r4-regressions.test.ts`, `typography-corpus.test.ts` + `corpus.json` (tier1Bidi: 12 vectors)
- `node_modules/bidi-js@1.1.0` (transitive dep of jsdom→dom-selector) — used as UAX#9 reference oracle

## Commands executed
`/tmp/p03a04/bidi_probe{,2,3}.mjs` — engine functions **copied verbatim** from bidi.ts (types stripped) and cross-validated against the real module loaded via jiti (`copy fidelity: OK`); reference = bidi-js (ICU-lineage, conformance-tested). 26 vectors probed; comparison = visual char order (L2, mirroring excluded; marks/Cf stripped) + run-dir sequences.

## UAX#9 rule coverage table

| Rule | Status | Evidence (bidi.ts) |
|---|---|---|
| P2/P3 para level | Absent (caller-supplied) | `splitRuns(line, base)` :54; layout.ts:67 |
| X1–X8 embeddings | **Absent** — RLE/LRE/RLO/PDF → 'N' | :44–46 |
| X9a isolates RLI/LRI/FSI/PDI | **Absent** — → 'N' | :44–46 |
| W1 NSM | Absent; Arabic marks are 'R' via range (accidentally OK in Arabic ctx) | :14, :44 |
| W2 EN→AN after AL | **Absent** — all digits → 'L' | :36–43 |
| W3 AL→R | By-range equivalent | :12–20 |
| W4 CS/ES between numbers | Emergent (neutral lookahead absorbs separators into digit L-run) | :85–97 |
| W5 ET adjacent EN | Emergent (same mechanism) | :85–97 |
| W6 | Implicit (non-digits = N ≡ ON) | :46 |
| W7 EN→L after L | Unconditionally on | :36–43 |
| N0 paired brackets | **Absent** (plain neutrals) | :60–66, :85–97 |
| N1-lite | Implemented | :94–96 |
| N2-lite | Implemented (incl. sos fix) | :60–66, :71–77, :89–92 |
| L1 trailing WS→para | Absent (cosmetic; wrap trims) | — |
| L2-lite | Implemented (run-order reversal only) | :125–127 |
| L3 marks | Delegated to HarfBuzz | layout.ts:69–71 |
| L4 mirroring | Delegated to HB (RTL runs only) | :119–124; shaping.ts:100–105 |
| PL3-092 (٫٬=AN digits LTR) | Verified fixed | :33–43; corpus T1-03/04 |
| PL3-093 (sos leading neutrals) | Verified fixed | :71–77; corpus T1-05 |

## Probe results

| Vector (base) | Engine | UAX#9 | Verdict |
|---|---|---|---|
| V1 `السعر ١٢٣٫٤٥ / 123.45` (rtl) | one LTR run `١٢٣٫٤٥ / 123.45` | `[123.45]L2 [" / "]R1 [١٢٣٫٤٥]L2` — numbers swap across `/` | **DIVERGE** (S4-009 confirmed) |
| V2 `قال: «أهلاً بك!»` (rtl) | 1 RTL run | all R1 | MATCH |
| V3 `(mixed) نص` (rtl) | `[") نص"][mixed]["("]` | same (brackets R1) | MATCH |
| V4 `نص (mixed)` (rtl) | same structure | same | MATCH |
| V5 `الإصدار v2.4.1 متاح الآن` (rtl) | `v2.4.1` one L2 run | same (W4) | MATCH |
| V6 `مرحباً بالعالم 123` (rtl) | digits leftmost L2 | same | MATCH |
| V7 `https://example.com/page?id=5 نص` (rtl) | URL one L2 run | same | MATCH |
| V8 `أدخل A ثم B ثم C` (rtl) | 6 alternating runs | same | MATCH |
| V9 `hello مرحبا world` (ltr) | 3 runs | same | MATCH |
| V10 `⁧ isolated ⁩ نص` (rtl) | controls as neutrals | levels R3/L4 (isolate) — same visual order | MATCH* (no X-rule handling) |
| X1 `مرحبا 123` (ltr) | `مرحبا` left, `123` right | `123` jumps left of `مرحبا` (N1 EN-as-R) | **DIVERGE** |
| X2 `الوقت ١٢:34 الآن` (rtl) | `١٢:34` one L2 run | same (W2 makes `34`→AN, W4 joins `:`) | MATCH |
| X3 `نص hello.` (rtl) | `.` in base run, far-left | same | MATCH |
| V10b `⁦hi!!!⁩ نص` (rtl) | `!!!` leaks into Arabic RTL run | `!!!` stays inside LTR isolate (L2) | **DIVERGE** |
| V10c `نص ‫abc‬ آخر` (RLE, rtl) | visual same | levels L4 vs engine-flat | MATCH* |
| N0b `مرحبا (عربي) world` (ltr) | brackets **split** across RTL/LTR runs | both brackets R1 (N0.c) | **DIVERGE** (garbage) |
| N0a/c, M1–M12 (`50%`, `$5`, `+966…`, `٥٠٪`, LRM, `«»`, `--- نص`, `123ABC`, `42`…) | — | — | 10 MATCH, 1 DIVERGE (M3) |
| M3 `+966 12 345 6789 نص` (rtl) | one LTR run (groups kept) | groups reorder: `6789 345 12 966+` | **DIVERGE** (engine arguably nicer) |

Net: 20/26 MATCH, 6 DIVERGE (V1, X1, M3, V10b, N0b, +M6 mark-detachment hidden by mark-stripping).

## Test-matrix proposal (Phase 07; expected = bidi-js-verified)
1–5: the five DIVERGE vectors above (regression-oracle tests). 6: `latin (عربي) latin` ltr (brackets unmirrored L0). 7: `نص (mixed) نص` rtl. 8: `قال: «أهلاً بك!»`. 9: `v2.4.1` in Arabic. 10: `١٢:34` (AN+EN+W4). 11: `مرحباً بالعالم 123`. 12: URL + Arabic. 13: `أدخل A ثم B ثم C`. 14: `hello مرحبا world` ltr. 15: `⁧ isolated ⁩ نص`. 16: RNE `نص ‫abc‬ آخر`. 17: `خصم 50% اليوم` (%→R1 via N2, `50` L2). 18: `price: $5 فقط` (W5). 19: `نسبة ٥٠٪ الآن` (٥٠ L2, ٪ R1). 20: `نص hello.` (trailing punct at visual end). 21: `abcً نص` (W1 mark attachment — assert mark clusters with `abc`). 22: `٣٫١٤` / `١٬٢٣٤` (PL3-092 guards). 23: `«اقتباس»`, `(نص)`, `--- نص`, `123ABC` (corpus T1-09..12 guards). 24: no-char-loss + determinism invariants over all vectors. Oracle: `bidi-js` (already in node_modules; promote to devDependency for tests).

## HYPOTHESES
- H1: Engine is "visual-order-equivalent" for RTL-base Arabic manga text; divergences cluster exactly where numbers meet neutrals (AN/EN→strong-L) and where brackets meet N0.c.
- H2: D01's unmirrored `)` arises because HB mirrors only RTL-directed runs; any char Unicode would mirror at odd level but assigned to an LTR run renders unmirrored.
- H3: M3 (phone groups) — engine output is preferable to strict UAX#9; product may intentionally keep + document.
- H4: W2 absence is mostly invisible in RTL base (AN and EN are both level 2); harm materializes only via N1 neutral resolution (V1/X1) — matches probes.
- H5: bidi-js could replace the hand-rolled resolver (levels→runs mapping is ~30 lines) if strict conformance is wanted.

## DEFECTS
- **[P03-A04-D01] HIGH — N0.c bracket split (LTR base).** `مرحبا (عربي) world` (ltr): `(` lands in the RTL run, `)` in the LTR run → HB mirrors `(` only → screen shows `عربي) مرحبا) world` (double `)`, no opening bracket). Evidence: probe2 N0b; bidi.ts:85–97 has no bracket-pair awareness; PL3-093 only patched the RTL-base leading-bracket case.
- **[P03-A04-D02] MEDIUM — AN/EN collapse to strong L (S4-009).** `٠-٩`→AN and `0-9`→EN in UAX#9; engine: all 'L' (:36–43). Observable: mixed AN/EN sequences swap position across intervening neutrals (V1: `١٢٣٫٤٥ / 123.45` renders with the two numbers exchanged); LTR-base digits after Arabic stay right instead of jumping left (X1).
- **[P03-A04-D03] MEDIUM — No X1–X10.** RLI/LRI/FSI/PDI/RLE/LRE/PDF/LRM treated as plain neutrals; isolate-scoped neutrals leak (V10b: `!!!` escapes the LTR isolate and renders beside Arabic). Invisible controls also get shaped (harmless, zero-width).
- **[P03-A04-D04] LOW — Phone/number-group order non-conformant (M3).** Engine preserves `966 12 345 6789`; UAX#9 renders `6789 345 12 966+`. Decide: document as intentional or fix via D02.
- **[P03-A04-D05] LOW — W1 absent.** Combining mark after an LTR run detaches (`abcً`: mark renders at wrong end of Latin run; probe3 M6 order-match was an artifact of mark-stripping).
- **[P03-A04-D06] INFO — MIRRORS dead + inaccurate.** Zero consumers in src/tests → no double-mirroring today (comment's warning respected). Table includes `<`/`>` which Unicode BidiMirroring does **not** mirror; remove or fix before any future use.
- **[P03-A04-D07] INFO — L1/P2–P3 absent.** Base direction is style-driven, never first-strong; trailing whitespace rides the last run (cosmetic).

## VERDICT
`bidi.ts` is a well-commented UAX#9-lite that is **visually equivalent to full UAX#9 on 20/26 probed vectors**, including all dominant Arabic-manga patterns and both claimed fixes (PL3-092 verified working; PL3-093 verified working for RTL-base leading brackets). Non-conformance is real and now precisely bounded: bracket-pair splitting under N0.c (D01, produces visibly broken brackets), AN/EN number semantics (D02, confirms Phase-01 S4-009), and explicit-direction controls (D03). Recommended Phase-07 actions: adopt the 24-vector oracle matrix (bidi-js as devDep reference), fix D01 (bracket-pair tracking before neutral resolution) and D02 (split AN/EN classes), and make an explicit product decision on D03/D04. Read-only constraint respected — no repo files modified.

---

# P03-A05 — HarfBuzz & OpenType Agent

## Files examined
- `src/main/services/typesetting/shaping.ts` (all 143 lines), `layout.ts` (203), `bidi.ts` (147)
- `src/main/services/export/exportService.ts:55–224`, `src/main/ipc.ts:137–160,402–448`, `src/main/services/agent/zenithAgent.ts:206–323`
- `node_modules/harfbuzzjs`: `package.json` (v1.6.4, ESM, `main: dist/index.mjs`, TLA), `dist/index.d.mts` (1697 ln), `dist/index.mjs` (2368 ln)
- `resources/fonts/NotoNaskhArabic-VF.ttf` (upem=1000, wght 400–700), `docs/stage-04/requirements-freeze.md:66–79` (FR text)

## Commands executed (probes in /tmp, numeric results)
`node probe.mjs–probe6.mjs` (harfbuzzjs direct, 32px) + esbuild bundle of repo `shaping.ts`/`layout.ts` run app-level (`app-entry.ts`):
- **Features**: `AVATO` default adv=103.0 vs `kern=0` adv=112.0 (−8.7%); `محمد` default 4 glyphs/64.0px contextual forms vs `init/medi/fina=0` isolated forms 65.0px; `mark/mkmk=0` → all mark offsets 0; `dlig=1` on `الله` → 2 glyphs (uniFDF2.2) vs 4.
- **Marks**: `مُحَمَّد` → 8 glyphs; 4 marks (uni064E×2, uni0651, uni064F) xAdvance=0, xOff 3–6, yOff −2/−6 (GPOS mark-to-base + mkmk verified). Mark ink band y[24..30]px@32; bases y[0..12].
- **Guess**: `123 عربي` guess-only ≡ forced RTL (121px); forced LTR degrades forms (uni0639.init→uni0639, adv 121→113).
- **RTL-on-Latin**: `hello` RTL = same gids/advances, reversed order; `(hello)` RTL mirrors parens (gid1421@c6 ↔ gid1422@c0).
- **Coverage**: `日本語 مرحبا` → 3× gid=0 (.notdef, 21px each); `nominalGlyph(U+65E5)=undefined`.
- **Variations**: wght700 adv 64→65, glyphHAdvance 15→16 (setVariations works).
- **Scale**: glyphToPath(77) coordinate-sum ratio 32→64px = exactly 2.00 (honors current setScale).
- **Pool safety**: getGlyphInfos/Positions = plain-object copies; snapshots of run1 preserved after reset+reshape.
- **Memory**: 3000 un-pooled buffers = +11.0MB RSS, −1.2MB after forced GC.
- **App-level**: `layout('مُحَمَّد')` → all 8 glyphs `y=40.96` (single value); segments = `{text,x,width,dir}` only; clusters restart at 0 per run.

## harfbuzzjs 1.6.4 capability matrix (HarfBuzz 15.0.0 WASM)
| API | available? | evidence |
|---|---|---|
| `shape(font, buffer, features?)` | **YES** | typings L1635 `declare function shape(font: Font, buffer: Buffer, features?: Feature[]): void`; runtime L2221–2233 (`feature.writeTo()` → `hb_shape`). Features must be `new hb.Feature(tag,value)` instances — plain `{tag,value}` **throws** `feature.writeTo is not a function` (probe A3) |
| `font.setVariations(Variation[])` | **YES** | typings L1467; runtime L1168–1176 (`hb_font_set_variations`); needs `new hb.Variation('wght',700)` |
| `font.setFeatures` | **NO** | no such method in d.mts/index.mjs; features only via `shape()` 3rd arg |
| `buffer.setScript/setLanguage/setClusterLevel` | **YES** | typings L579/574/586; runtime L1875/1866/1886; ClusterLevel {MONOTONE_GRAPHEMES:0…GRAPHEMES:3} |
| `font.glyphToPath` | **YES** | typings L1372; scale-sensitive (probe) |
| `GetTypeName` | **NO by that name** | equivalents: `font.glyphName(gid)` (runtime L867), `face.getName(nameId,lang)` (typings L414) |
| Draw functions | **YES** | `font.drawGlyph/drawGlyphOrFail(gid, DrawFuncs, data)` typings L1304/1318, runtime L885/906 |
| `font.setScale`, `nominalGlyph`, `face.getAxisInfos/collectUnicodes/getTableFeatureTags`, `shapeWithTrace` | **YES** | typings L1457/1427/352–371/1649 |
| `destroy()` on Blob/Face/Font/Buffer | **NO explicit** | but `track()`+`FinalizationRegistry` registers `hb_*_destroy` finalizers (runtime L8–14, L216/239/816/1800) — GC-latent reclamation into non-shrinking WASM heap |

## FINDINGS — VERIFIED EVIDENCE
1. **Features work but are never used**: `shaping.ts:108` calls `this.hb.shape(font, buf)` — no 3rd arg. Defaults verified ON: kern, liga, rlig, mark, mkmk, calt, ccmp, locl, init/medi/fina (font GSUB: aalt,ccmp,dlig,fina,init,liga,locl×7,medi,ordn,pnum,rlig×3,rtlm,tnum; GPOS: kern,mark,mkmk). `dlig` is OFF and unreachable (needs features arg).
2. **yOffset dropped downstream**: `yOffset` exists only at `shaping.ts:10,116` (grep). `layout.ts:88` sets `y: baselineY` — never `baselineY − yOffset`. App run: `distinct y = [40.96]` for marks+bases. Consequence verified: all mark ink sits in the same pre-positioned band y[24..30]px@32; GPOS offsets (−6 single, −2 stacked) are what separate shadda/fatha stacking — dropping them makes shadda+fatha **overlap** and single marks float ~6px high.
3. **Clusters run-relative**: `addText(runText)` restarts clusters at 0 (probe: `مرحبا` c0..c4). `layout.ts:70` passes only `r.text`; `BidiRun.start` (bidi.ts:64,75,106) discarded; `segments` store `{text,x,width,dir}` (app output). No absolute text↔glyph map → caret/hit-testing impossible (FR-T4-004).
4. **Script/language guessed only**: `shaping.ts:100` `guessSegmentProperties()` then direction override. Guess picks first non-Common script — safe here *because* bidi pre-splits runs; forcing wrong direction (LTR on Arabic) demonstrably breaks joining forms (adv 121→113, wrong gids). Language never set → 7 `locl` langsys variants in font unreachable.
5. **Direction contract**: RTL-on-Latin reverses visual order only (same gids/advances); HB applies bidi mirroring for brackets — consistent with bidi.ts:29 "no manual mirror" policy.
6. **setScale race analysis**: shape() L92 `await font()` → sync L93–121; glyphPath() L129 `await font()` → sync L130–136. Each critical section is atomic on the event loop → **no corruption today**. Real exposure: `composite()` runs `mapLimit(textLayers, 4)` (exportService.ts:130) sharing ONE ShapingService/font (ipc.ts:448); `glyphPath` with `sizePx==null` silently uses a **stale** scale left by another flow; any future await inserted between setScale and use breaks it.
7. **Buffer pooling sound**: reset+single-buffer (PL3-176); `getGlyphInfos/Positions` return fresh plain JS objects copied from HEAPU32/HEAP32 (runtime L1925–1952; probe G) — no aliasing; usage section fully sync. Leak comment (shaping.ts:30–32) slightly overstates ("no reclamation") — FinalizationRegistry finalizers exist but are GC-latent; +11MB/3000 buffers, −1.2MB after gc → pooling justified.
8. **Coverage never queried**: zero `getNominalGlyph|nominalGlyph|collectUnicodes` in src (grep). gid 0 renders as .notdef box path, silently consuming 21px@32.
9. **VF unused**: wght axis present; `setVariations` proven effective; app never calls it (always wght=400 default).
10. **Second ShapingService**: zenithAgent.ts:214/323 lazily creates its own instance (separate fonts Map + buffer) while ipc.ts:158 holds another — duplicate WASM-side font objects, same process.

## HYPOTHESES
- H1: A future bidi edge case producing a mixed-direction run would silently degrade Arabic forms (direction affects form selection — probe C3).
- H2: `GlyphFlag.UNSAFE_TO_BREAK` (flags 0/1 observed in infos) is available but unused — relevant to FR-T4-007 break safety.
- H3: Language-specific locl forms (Urdu/Nastaliq-style) would need `setLanguage`; untested content.
- H4: Cold-cache concurrent `font()` calls can create duplicate Blob/Face/Font (Map last-write-wins, orphans finalized later) — up to 4 transiently under mapLimit(4).

## DEFECTS
- **[P03-A05-D01] HIGH — Mark y-offset dropped at layout/render**: `layout.ts:88` ignores `g.yOffset`; app run shows all glyphs share y=40.96; shadda+fatha overlap in band y[24..30]. FR-T4-005 explicitly requires "mark y-offsets honored". Fix: `y: baselineY − g.yOffset` (+ same in any renderer).
- **[P03-A05-D02] HIGH — No absolute cluster mapping**: clusters restart per run; `BidiRun.start` discarded (layout.ts:70); segments lack start. FR-T4-004 requires absolute indices for caret/hit-testing.
- **[P03-A05-D03] MED — Features never passed to `hb.shape`**: no kern/liga/dlig/mark/mkmk control; per-font feature detection (`getTableFeatureTags`) never called; dlig unreachable. API fully supports `Feature[]`.
- **[P03-A05-D04] MED — Script/language never explicit** (shaping.ts:100): only guessed; language never set; `setScript/setLanguage` unused. Correct today only due to bidi pre-split.
- **[P03-A05-D05] MED — Silent tofu**: no coverage query (nominalGlyph/collectUnicodes); "日本語 مرحبا" → 3× gid 0, 21px advance each; no fallback chain (FR-T4-006).
- **[P03-A05-D06] LOW-MED — setScale shared-mutable-state fragility**: stale-scale path when `sizePx` omitted in `glyphPath`; atomicity is incidental (sync blocks), not documented/enforced; 4-way concurrency shares one font object.
- **[P03-A05-D07] LOW — VF variations unused**: wght axis available and API-verified; app pins default 400.
- **[P03-A05-D08] LOW — fonts Map never evicts / no explicit destroy**: benign with 2 bundled fonts; matters once FR-T4-006 user-font registry lands (WASM heap non-shrinking, finalizers GC-latent).
- **[P03-A05-D09] LOW — Duplicate ShapingService instances** (ipc + zenithAgent) double font cache/buffer per process.
- **[P03-A05-D10] INFO — `getGlyphInfos().flags` (UNSAFE_TO_BREAK) discarded** — free signal for FR-T4-007.

## VERDICT
Integration quality: **solid minimal shaper, half of FR-T4-004/005 unmet**. Verified-good: joining/contextual forms via HB defaults, GPOS mark positioning *in the shaping layer*, pooled-buffer lifecycle (copies verified, no aliasing), direction override (fixes Arabic-Indic digit reversal), no double-mirroring, dynamic ESM/TLA import strategy. Gaps remaining vs the freeze: (FR-T4-004) absolute cluster→source mapping ✗, explicit script/language ✗ — pooled buffers ✓, verified lifecycle ✓; (FR-T4-005) feature detection ✗, feature application ✗ (defaults only), mark y-offsets **honored in ShapedRun but dropped by layout.ts — D01 is the highest-value one-line fix**, font-variation support ✗. Next actions: fix D01 (`baselineY − yOffset`), thread `BidiRun.start` into `ShapedRun`/`PositionedGlyph` clusters (D02), add optional `features?: {tag,value}[]` → `new hb.Feature(...)` passthrough + `getTableFeatureTags` detection (D03), set script from run content and language per project locale (D04), gate `.notdef` via `nominalGlyph` before shape (D05).

---

# P03-A06 — Font Engineering Agent

## Files examined
`resources/fonts/*` (2 TTF + 2 OFL + stat/git attrs); `.gitattributes`; `electron-builder.yml`; `src/renderer/editor/PropertiesPanel.tsx`; `src/renderer/app/EditorWorkspace.tsx`; `src/renderer/styles.css`; `src/shared/domain/types.ts`; `src/shared/contracts/ipc.ts`; `src/main/preload.ts`; `src/main/ipc.ts` (137–175, 440–510, 552); `src/main/db/schema.sql:129–135`; `src/main/services/typesetting/{shaping,layout}.ts`; `src/main/services/export/exportService.ts`; `src/main/services/pipeline/runtime.ts` (430–510, 569–601); `src/main/services/agent/{zenithAgent.ts:185–335, router.ts:48,63}`; `tests/helpers/context.ts`; dep package.json files; `/tmp/p03a06-font-probe{,2,3}.mjs`.

## Commands executed
`stat` resources; `git check-attr -a` / `git ls-files -s` (fonts = plain blobs 100644, `*.ttf binary`, **no LFS**); `diff OFL-Naskh OFL-Sans`; rg: filename refs, `fontsDir`, `fontFamily|FontProfile|font_profiles|fallbackChain`, `getNominalGlyph|notdef|ascent|descent|lineGap`, `lineHeight`, `INTO/FROM font_profiles`, `@font-face|FontFace|queryLocalFonts`, `appInfo` in renderer; node probes in /tmp with harfbuzzjs 1.6.4 (upem, coverage, hExtents, fvar axes, tofu shaping, name table, setVariations).

## Bundled font inventory + license verdicts
| File | Size | License | Copyright | Bundle+redistribute |
|---|---|---|---|---|
| NotoNaskhArabic-VF.ttf | 307,592 B | SIL OFL 1.1 | "Copyright 2022 The Noto Project Authors (github.com/notofonts/arabic)" | ✅ permitted (OFL §2: keep notice+license; no standalone sale; no RFN declared in header) |
| NotoSansArabic-VF.ttf | 844,676 B | SIL OFL 1.1 | same | ✅ |
| OFL-Naskh.txt / OFL-Sans.txt | 4,382 B each | full OFL 1.1 text | — | identical except FAQ URL (openfontlicense.org vs scripts.sil.org) |

Packaging: `electron-builder.yml:10` ships `resources/fonts/**/*` → **OFL files travel with the fonts (compliant)**. Deps: harfbuzzjs 1.6.4 **MIT**; sharp 0.35.5 **Apache-2.0**; better-sqlite3/pdf-lib/ag-psd/fflate MIT. Own package: `UNLICENSED` (private). icon.ico provenance gap noted in prior docs (G-5) — not re-audited here.

Filenames match code exactly (case-sensitive): `NotoNaskhArabic-VF.ttf` at ipc.ts:158, runtime.ts:442, zenithAgent.ts:214/215/323, exportService.ts:101, tests/helpers/context.ts:12 (NASKH), scripts/{visual-evidence,verify-libs}.mjs. `fontsDir` plumbed as claimed in all six files. **`NotoSansArabic-VF.ttf`: zero references in src/ and tests/** — only `scripts/l2-visual-evidence.mjs` + docs. Dormancy confirmed.

## Font selection chain map (UI → style → actual file)
`PropertiesPanel.tsx:5` offers 5 families → written to `TextStyle.fontFamily` (types.ts:101; default `'Noto Naskh Arabic'` types.ts:340, runtime.ts:472) → persisted in `text_blocks.style` JSON. **Readers of fontFamily:** only (a) `EditorWorkspace.tsx:156` as CSS for DOM preview (Chromium shaping; bundled TTFs never loaded in renderer — zero `@font-face`/`FontFace`/`queryLocalFonts`; styles.css:22 stack falls to Segoe UI/Tahoma), and (b) `zenithAgent.ts:195–200` (apply-font intent rewrites the string). **Render/export mapping: NOBODY.** exportService.ts:101, runtime.ts:442, zenithAgent 214/215/323, ipc.ts:158 all hardcode Naskh path.

| UI family | File | Status |
|---|---|---|
| Noto Naskh Arabic | NotoNaskhArabic-VF.ttf | ships, but only via hardcode — name never resolved |
| Noto Sans Arabic | NotoSansArabic-VF.ttf | file bundled, **referenced nowhere** → cosmetic |
| Amiri / Cairo / Tajawal | — | unshipped → cosmetic (OS-dependent preview; always Naskh in export) |

`fonts:dir` handler (ipc.ts:552, contracts:69) not exposed in preload → dead (PL3-009); `appInfo.fontsDir` (ipc.ts:173) never called by renderer.

## FINDINGS — VERIFIED EVIDENCE
1. **font_profiles dormant**: only DDL (schema.sql:129-135, schema.ts:132-137); zero `INTO/FROM font_profiles` in src+tests. `FontProfile` (types.ts:187-194) drifts from table: `projectId` + `fallbackChain[]` vs 4 columns — Phase-10 activation needs ALTER, and no migration runner exists (prior A-report).
2. **Metrics: upem only** — shaping.ts:78 `upem: face.upem || 1000`; rg for ascent/descent/lineGap/hhea/glyphExtents in src = **zero hits**. layout.ts:158 baseline = `(i+0.8)*lineH`; lineH = `size*style.lineHeight`; 1.6 hardcoded at types.ts:348 (DEFAULT), runtime.ts:480, regionOps.ts:139; export clip = box `{w,h}` (exportService.ts:111-116).
3. **Fallback: none.** Single font per `shape()` (shaping.ts:88-92, engine-level `fontPath` layout.ts:45/54/70); no gid-0/.notdef handling in src (only test assertion shaping.test.ts:17 `gid > 0`). Probe: `shape('日本語')` → gids **0,0,0**; mixed `'مرحبا Hello 世界'` → CJK glyphs are gid 0 inline — silent tofu confirmed.
4. **Coverage matrix (probe, shaping-based):** both fonts cover Arabic letters 6/6, harakat 5/5, lam-alef ligatures 8/8, Arabic-Indic digits 10/10, Arabic punctuation 3/3, **full Latin A–Z/a–z/0–9**; both **miss CJK 0/3, emoji 0/1, Greek/Cyrillic 0/2**.
5. **Metrics actually available in pinned harfbuzzjs 1.6.4 but unused**: `Font.prototype` exposes `nominalGlyph`, `glyphExtents`, `hExtents`, `glyphHAdvance`, `setVariations`, `glyphFromName`; `Face` exposes `getAxisInfos`, `listNames`, `referenceTable`. Probe values: Naskh upem=1000, **hExtents asc 1069 / desc −634 / lineGap 0** (natural line 1.703 em); Sans **asc 1374 / desc −738** (2.112 em); fvar: Naskh wght 400–700, Sans wght 100–900 + wdth 62.5–100. `setVariations` rejected plain-object and array-of-object args ("variation.writeTo is not a function") → VF bold needs binding-level investigation.
6. Agent `apply-font` (router.ts:63 free-text regex `خط …`) writes arbitrary family strings into style JSON unvalidated.

## HYPOTHESES
- Switching the engine to Sans VF without metrics work would mis-fit lines: lh=1.6 < Sans natural 2.112 em; first-line baseline 1.28 em vs Sans ascent 1.374 em → possible top-edge clipping under the export clip rect (Naskh at lh1.6 is safe per PL3-147 ink refutation, 0.26 em real descent).
- Unbundling (dropping Sans) would shrink the app by ~845 KB but kill the planned fallback-chain asset; better to wire it.
- Preview/export parity could be cheaply improved by `@font-face`-loading the bundled Naskh in the renderer (no code does this today).

## DEFECTS
- **[P03-A06-D01] HIGH — fontFamily ignored by typesetting/export; 3/5 UI fonts unshipped.** Evidence: exportService.ts:101, runtime.ts:442, zenithAgent 214/215/323, ipc.ts:158; PropertiesPanel.tsx:5; ipc.ts:487 passes `style` incl. fontFamily into `TextLayerSpec` whose `fontFamily` (exportService.ts:44) is dead at rasterize.
- **[P03-A06-D02] HIGH — no family→file registry / discovery; font path hardcoded in 6 sites + tests.**
- **[P03-A06-D03] HIGH — no glyph-coverage detection or fallback chain; silent tofu.** Probe gids 0 for CJK/emoji/Greek-Cyrillic; no gid-0 branch in src.
- **[P03-A06-D04] MEDIUM — font_profiles + FontProfile fully dormant; type/table drift (projectId, fallbackChain); no migration runner for the required ALTER.**
- **[P03-A06-D05] MEDIUM — metrics-blind line layout** (baseline 0.8 heuristic, lh 1.6 hardcoded defaults, no ascent/descent); latent clipping for any font with ascent >1.28 em at first line and descender overflow of last line vs clip rect.
- **[P03-A06-D06] LOW — NotoSansArabic-VF.ttf is dead weight** (844,676 B packaged, zero src references).
- **[P03-A06-D07] LOW — dead `fonts:dir` channel; `appInfo.fontsDir` unused by renderer.**
- **[P03-A06-D08] LOW — agent apply-font writes unvalidated free-text family names.**
- **[P03-A06-D09] INFO — renderer never loads bundled fonts → preview/export WYSIWYG divergence; bold/italic ignored although VF axes exist (setVariations binding friction).**

## VERDICT (FR-T4-006 vs what exists)
FR-T4-006 requires: discovery (bundled + user fonts), font profiles (family/weight/style/size), family→file registry replacing the hardcoded Naskh path, glyph-coverage detection, fallback chain (no silent tofu), per-run font selection, metrics surface, license gating. **What exists:** the legal foundation is complete and solid (2 OFL fonts + license texts shipped in-app; dep licenses MIT/Apache-2.0); plumbing (`fontsDir`, shaper multi-font cache, unused per-call `fontPath` param, dormant `font_profiles` DDL); and the harfbuzzjs primitives needed for the whole feature (`nominalGlyph` for coverage, `hExtents`/`glyphExtents` for metrics, `getAxisInfos` for weight registry) are **verified present** in the pinned 1.6.4. **What's missing is the entire functional half**: registry, selection, fallback, metrics-driven baselines, profile CRUD — Phases 10/20 are a build-from-scratch on top of viable seams (ShapingService.fonts Map, LayoutStyle extension, font_profiles activation + ALTER migration). Recommended next actions: (1) family→path registry seeded from `resources/fonts` (+ user dir via live `fonts:dir`), (2) coverage check via `nominalGlyph` per run with Sans as Arabic fallback and explicit tofu report, (3) baseline from `hExtents` instead of 0.8 heuristic, (4) ship or drop Sans VF deliberately, (5) restrict PropertiesPanel list to registry contents.

---

# P03-A07 — Layout & Geometry Agent

## Files examined
`src/main/services/typesetting/layout.ts` (204 L), `editor/regionOps.ts` (249 L), `pipeline/runtime.ts` (440–566), `agent/zenithAgent.ts` (210–354), `typesetting/bidi.ts` (100–147), `export/exportService.ts` (85–136), `shared/domain/types.ts`, `shared/editor/ballon.ts`, `renderer/app/EditorWorkspace.tsx`, `renderer/editor/PropertiesPanel.tsx`, `renderer/app/AgentDashboard.tsx`, `tests/unit/autofit.test.ts`, `typography-corpus.test.ts`, `l2-region-ops.test.ts`, `docs/stage-04/requirements-freeze.md`.

## Commands executed
Read/Grep/Glob audits (overflow, letterSpacing, `1.6`, `split(`, `fitTextToBubble|wrapWords`, `reviewQueue`, FR-T4 refs); `git branch --show-current` → `stage-4/arabic-rtl-typesetting`; node probe: `'para one\npara two\n\npara three'.split(/\s+/)` → `["para","one","para","two","para","three"]` (newline collapse proven). No files modified.

## FINDINGS — VERIFIED EVIDENCE

1. **Measurement is shaped truth, per-run directional** (PL3-095): `measure()` shapes each `splitRuns()` run with its own direction (`layout.ts:51-57`). But wrapping compares only the full candidate width (`layout.ts:104-115`); a single word wider than `box.w` is never split — detected via `maxW` (`layout.ts:103,112,119`) and used in `fits()` (`layout.ts:130-133`), yet autofit's only remedy is shrinking font.
2. **Font floor**: `lo = Math.max(4, Math.min(style.minFontSize, style.fontSize))` (`layout.ts:136`); regionOps same (`regionOps.ts:144`). 4px is reachable only if `minFontSize < 4` (no validation anywhere; `TextStyle` from DB/import is trusted). `DEFAULT_TEXT_STYLE.minFontSize = 10` (`types.ts:352`), pipeline sets 10 (`runtime.ts:484`), PropertiesPanel exposes no minFontSize input (only fontSize, HTML min=8, `PropertiesPanel.tsx:44-51`). Edge: `fontSize < 4` ⇒ `lo=4 > hi` ⇒ autofit *raises* size to 4; bubble-fit raises size above user's when `block.style.fontSize < 8` (`zenithAgent.ts:338`, `lo=8`). When even min doesn't fit: renders at min size, `overflow=true` honestly (`layout.ts:151-153,161`).
3. **Baseline magic 0.8**: `(i + 0.8) * lineH` (`layout.ts:158`); `ShapingService` exposes only `width`/glyphs, no ascent/descent (`shaping.ts:15,120-121`). At `lineHeight≈1.0`, headroom above first baseline = 0.8em and below last baseline = 0.2em — Naskh stacked marks/ascenders (~1.1em) and descenders (~0.5em) clip; export clipPath rect = raw box bounds (`exportService.ts:111-117`, `layout.ts:179-184`).
4. **Alignment**: start/center/end with RTL logical mapping + PL3-094 spill-left semantics (`layout.ts:76-81`). `TextStyle.align` union has no `justify` (`types.ts:105`) — FR-T4-008 justify/kashida absent.
5. **letterSpacing dead**: defined `types.ts:110`, defaulted `types.ts:349`, written 0 `runtime.ts:481` — zero consumers in shaping/layout/renderer/export.
6. **Multi-paragraph lost**: all wraps split `/\s+/` (`layout.ts:104`, `regionOps.ts:109`, `bidi.ts:132`); probe proves `\n` and blank lines collapse into word separators — no paragraph structure reaches layout.
7. **Padding**: `TextLayoutEngine` takes raw `{w,h}` (`layout.ts:5-8,97`) — none. Margin exists only in `fitTextToBubble` (`regionOps.ts:133-134`). Pipeline uses raw `region.bbox` or fallback `{x:40,y:40,w:width*0.4,h:height*0.2}` (`runtime.ts:494`; `zenithAgent.ts:224`) — no margin.
8. **Region geometry**: `RegionType` is purely semantic (`types.ts:8-16`) — no ellipse shape; `TextRegion.polygon: number[][]|null` (`types.ts:67`), `SpeechBubble.polygon` (`types.ts:83`).
9. **Fitting is bbox-only**: `fitTextToBubble(req.box: BBox)` (`regionOps.ts:129-143`) — no inscribed-area math. `zenithAgent.ts:332-334` derives a polygon, then `void polygon;` (`zenithAgent.ts:339`) discards it; fit uses `region.bbox` (`zenithAgent.ts:338`). For a narrow ellipse: mid line spans bbox.w, but lines near top/bottom exceed the curve — text visually overflows while `fits=true`.
10. **Overflow consumer map**: producer `layout.ts:161` → **(a)** `zenithAgent.ts:235-237` → `reviewQueue` → `AgentDashboard.tsx:97-101` (agent UI only); **(b)** pipeline typesetting writes back only `fontSize`+`renderedAt` — overflow dropped (`runtime.ts:506-512`); **(c)** QC emits a *proxy* warning `fontSize <= minFontSize` as job event, but only if a region exists (`runtime.ts:527-530`); **(d)** export re-runs layout and ignores `overflow`, silently clips (`exportService.ts:103-117`); **(e)** renderer preview never uses the engine (CSS DOM text) — no overflow flag in canvas; PropertiesPanel has autofit checkbox only. Tests consume it (`autofit.test.ts:23,54`; `typography-corpus.test.ts:200,219,235,245`).
11. **Wrap census — 4 implementations, drift confirmed**: (i) `layout.ts:104-121` async shaped, per-run directional measure; (ii) `regionOps.ts:108-123` injected `MeasureFn`; (iii) `bidi.ts:131-147` sync, test-only; (iv) `zenithAgent.ts:335-337` measure closure shaping the *whole candidate as one RTL run* (no `splitRuns`) — regresses the PL3-095 fix on the bubble-fit path, plus dead measurement `const m = …; void m;` (`regionOps.ts:137-138`). All split `/\s+/`; none break long words.
12. **Determinism**: integer binary search (`Math.floor` mid, `layout.ts:140-150`) over monotone predicate; corpus `layoutDeterminism` asserts byte-identical repeats (`typography-corpus.test.ts:270-277`) plus whole-suite ×2 (`:306-332`); `autofit.test.ts` covers shrink/no-shrink/honest-overflow/RTL align (4 cases). Deterministic.
13. **lineHeight 1.6 hardcode sites**: `types.ts:348` (default — legit), `runtime.ts:480` (new block), `regionOps.ts:139`, `regionOps.ts:165`, `zenithAgent.ts:337`. `BubbleFitRequest` has **no lineHeight field** (`ballon.ts:135-143`) → user's lineHeight ignored in bubble-fit.

## HYPOTHESES
- Preview (Chromium CSS bidi/wrap) vs export (engine truth) divergence is structural — two layout systems, no shared result (FR-T4-014 risk, matches phase-01 HIGH finding).
- The 4px floor is likely defensive against `minFontSize=0` from imports; no validation layer exists to enforce a readability floor (FR-T4-009).
- regionOps/zenithAgent `1.6` predates per-block lineHeight; unifying them requires threading `style.lineHeight` into `BubbleFitRequest`.

## DEFECTS
- **[P03-A07-D01] HIGH** — Bubble-aware fitting is bbox-only; inscribed geometry absent; polygon explicitly discarded. Evidence: `regionOps.ts:129-143`, `zenithAgent.ts:332-339`. Narrow/curved bubbles overflow visually while `fits=true`. FR-T4-009 core unmet.
- **[P03-A07-D02] HIGH** — Overflow swallowed on pipeline path and ignored by export; only agent reviewQueue + a region-gated QC proxy consume it. Evidence: `runtime.ts:506-512,527-530`, `exportService.ts:103-117`. FR-T4-009 "reported on every path" unmet; no editor-canvas review flag.
- **[P03-A07-D03] MEDIUM** — No long-word strategy (4 wraps split `/\s+/` only; unbreakable word ⇒ shrink-to-floor + clip). Evidence: `layout.ts:104`, `regionOps.ts:109`, `bidi.ts:132`. FR-T4-007 partial.
- **[P03-A07-D04] MEDIUM** — Multi-paragraph structure lost (`\n` collapsed). Evidence: `layout.ts:104` + node probe. FR-T4-008 unmet.
- **[P03-A07-D05] MEDIUM** — Magic 0.8 baseline, no font metrics; top/bottom clipping at low lineHeight via export clip rect. Evidence: `layout.ts:158`, `shaping.ts:15,121`, `exportService.ts:116`.
- **[P03-A07-D06] MEDIUM** — lineHeight 1.6 hardcoded in bubble-fit paths; `BubbleFitRequest` lacks lineHeight. Evidence: `regionOps.ts:139,165`, `zenithAgent.ts:337`, `ballon.ts:135-143`.
- **[P03-A07-D07] LOW** — letterSpacing dead; justify absent. Evidence: `types.ts:105,110,349`, `runtime.ts:481`.
- **[P03-A07-D08] LOW** — 4px floor without validation; autofit can *increase* size when `fontSize<4`/`<8`; no readability floor. Evidence: `layout.ts:136`, `zenithAgent.ts:338`.
- **[P03-A07-D09] LOW** — Wrap duplication ×4 with drift: bubble-fit measure regresses PL3-095 per-run directional shaping; dead `void m` measurement. Evidence: `zenithAgent.ts:335-337`, `regionOps.ts:137-138`.

## VERDICT
The layout engine is a disciplined prototype (~TRL 4): shaped-truth per-run measurement, honest overflow, deterministic integer autofit, correct RTL logical alignment with spill semantics, and a 39-entry/200+ assertion golden corpus. However, against the Stage-4 freeze: **FR-T4-007 = PARTIAL** (space-only wrap; no long-word strategy, no UAX#14 tailoring), **FR-T4-008 = BLOCKED/PARTIAL** (no justify/kashida, letterSpacing dead, no padding, magic baseline, no multi-paragraph), **FR-T4-009 = PARTIAL** (bbox fitting + binary search exist, but no inscribed geometry, no padding on pipeline/export, overflow dropped on pipeline/export, no editor-facing review flag). Bubble-aware fitting is, today, bbox-aware fitting — the geometry half of the FR is absent. Highest-leverage next actions: (1) thread `overflow` + `lineHeight` through pipeline/export/BubbleFitRequest; (2) inscribed-rect computation for polygon/ellipse regions; (3) single wrap authority (promote `trySize`, add long-word breaking); (4) font-metric baselines from HarfBuzz face metrics.

---

# P03-A08 — Editor Interaction Agent

## Files examined
`src/renderer/state/store.ts` (full), `src/renderer/app/EditorWorkspace.tsx` (full), `src/renderer/editor/PropertiesPanel.tsx` (full), `src/shared/editor/commandStack.ts` (full), `src/main/services/editor/textOps.ts` (full), `src/main/ipc.ts` (228–377), `src/main/services/projects/projectService.ts` (383–414), `src/main/services/typesetting/layout.ts` (full), `src/main/services/editor/engineDispatch.ts` (40–119), `src/shared/contracts/ipc.ts`, `src/shared/domain/types.ts`, `docs/stage-04/requirements-freeze.md` (FR-T4-013).

## Commands executed
Read-only file reads + rg sweeps: `hitTest|caret|selection|glyph|layout|cluster|contentEditable|ime|composition` in `src/renderer` → **zero functional matches** (only the `typing` guard at EditorWorkspace.tsx:23); `textFindReplace|textBatchFormat|historyPush|historyApply|pageUpdateState|pageGet` repo-wide; `\.restore\(|applyPageFindReplace`; FR-T4-013 spec lookup. No files modified.

## Editing operations matrix

| Operation | How it works today | FR-T4-013 verdict |
|---|---|---|
| Text creation | Toolbar button (EditorWorkspace.tsx:118) → `addTextLayer()`; canvas double-click (127–132) computes `x,y` ÷ zoom → **creates a new empty layer** (not edit-entry) | ❌ no in-canvas edit entry |
| Text editing | PropertiesPanel `<textarea dir="rtl">` (26–31) — **confirmed the ONLY edit surface** (no contentEditable, no canvas editing anywhere in renderer) | ❌ side-panel only |
| Cursor/selection | Chromium-managed logical-order caret in textarea; canvas shows a CSS `direction`-rendered div | ❌ no logical↔visual mapping; preview≠export |
| Delete/copy/paste | Native textarea (cluster-aware); persisted as **whole-string patch** — `updateTextBlock` spreads `{text}` with no transformation (store.ts:229) | ⚠️ inherits Chromium cluster-safety, but loses per-cluster info |
| Undo/redo | CommandStack (client) + historyPush (DB) per change; **no coalescing** | ❌ per-keystroke command + DB write (S4-006 **confirmed**) |
| Hit-testing | None — mouse = select layer (163–166) / create layer (127) | ❌ absent |
| IME | Handled by Chromium; **no composition handlers**; onChange fires per composition update | ⚠️ not broken, but floods history/DB |
| Direction toggle | `style.direction` exists (types.ts:111, default 'rtl') but **no UI control**; textarea hardcoded `dir="rtl"` | ❌ absent |

## FINDINGS — VERIFIED EVIDENCE

**Per-keystroke history + DB write (S4-006 verified).** PropertiesPanel.tsx:30: `onChange={(e) => updateTextBlock(tb.id, { text: e.target.value })}`. store.ts:223–233: every call runs `get().applyCmd('text:update', {id, patch}, {id, patch: before}, label); void persistPage();`. applyCmd (363–381) → `cmdStack.execute(...)` **plus** `void api().historyPush({...})` — one SQLite history row per keystroke. persistPage (70–74) → `api().pageUpdateState(currentPageId, { layers, textBlocks, regions })` — a **full-page IPC save per keystroke**; main (ipc.ts:247–255) re-opens the project DB each time and `applyPageState` (projectService.ts:392–413) runs a transaction upserting **all** layers + all text blocks + delete-diff + `UPDATE pages SET status='edited'`. So: 1 keystroke = 1 stack command + 1 history row + 1 whole-page upsert transaction.

**Logical↔visual mapping gap.** `LineLayout` (layout.ts:27–33) carries `glyphs: {x, y, gid, cluster, advance}` and `segments: {text, x, width, dir}` — but `cluster` is **run-relative** (shaper shapes run text only, layout.ts:70). Layout results exist **only in main**: exportService.ts:102–111, pipeline/runtime.ts:442–495, zenithAgent.ts:215–225. No IPC channel returns them: `pageGet → PageState = {page, layers, textBlocks, regions, masks}` and `TextBlock = {id, layerId, regionId, text, style, renderedAt}` — `renderedAt` is only a timestamp. **The renderer holds logical text + style, never glyph positions** → no x→logical-index query → in-canvas caret placement is impossible on today's substrate by construction.

**Preview/export divergence.** Canvas = CSS div (EditorWorkspace:150–162): engine autofit (binary search, layout.ts:134–154) never runs in preview (`fontSize*zoom`, `minHeight`); engine font is hardcoded `NotoNaskhArabic-VF.ttf` while CSS relies on `fontFamily` availability; align mapping (line 159) `start`+`ltr` → `'center'` whereas engine left-aligns (layout.ts:80) — a concrete misrender; bold/outline/letterSpacing partially applied.

**commandStack.ts.** Capacity `private max = 200` (line 18), overflow `this.undoStack.shift()` (56). Redo: `this.redoStack = []` on execute (57); redoStack itself unbounded but bounded implicitly by undos since last execute. **No coalescing of any kind** — `execute()` unconditionally pushes (55). `restore()` (81–85) has **zero call sites** (openPage:180 calls `clear()` instead). Client `SerializedCommand` lacks revision (revision only in DB table).

**Dead/vestigial surfaces.** ipc.ts:375–377: `ipcMain.handle(IPC.historyApply, () => { /* التراجع/الإعادة يجريان في Renderer عبر CommandStack ثم يُحفظ أثرهما هنا */ });` — no-op. Preload exposes `historyApply`/`historyList` — **no renderer call sites**. `textFindReplace`/`textBatchFormat` handlers are live (ipc.ts:265–277 → engineDispatch.ts:52/98, which write DB + history directly with correct one-command inverses from textOps plans) but have **zero UI call sites** — and they bypass the renderer store, so calling them would leave the UI stale. `textOps.transformCase` (Ctrl+Q spec) — no caller in renderer. Selection state: only `selectedLayerId` (store.ts:36); no caret/selection state. makeStack appliers (store.ts:78–83) are documented no-ops — callers mutate state before `execute`, so `undo()/redo()` re-apply via the separate `applyInverse/applyForward` functions (389–434).

## HYPOTHESES
- Native textarea undo (Ctrl+Z passes through because of the `typing` guard, EditorWorkspace:34) fires `onChange` → **pushes a new forward command** into CommandStack — two competing undo systems that pollute history (reasoned from code; not live-tested).
- IME composition survives (zustand `set` is synchronous so the controlled value echoes back), but every composition intermediate pushes command+history+page save.
- A block with `style.direction:'ltr'` (agent/import origin) is typed in a hardcoded `dir="rtl"` textarea → typing surface contradicts preview direction.

## DEFECTS
- **[P03-A08-D01] HIGH — per-keystroke command + historyPush + full-page IPC save**: store.ts:231–232 + 363–381 + ipc.ts:247. S4-006 confirmed at code level.
- **[P03-A08-D02] HIGH — no coalescing in CommandStack**: commandStack.ts:54–59 always pushes, always clears redo.
- **[P03-A08-D03] HIGH — dual undo systems**: browser-native textarea undo vs CommandStack (EditorWorkspace:34 early return).
- **[P03-A08-D04] HIGH — no in-canvas editing / hit-testing / caret**: zero hitTest/caret/selection code in renderer; double-click creates a new layer instead of entering edit mode.
- **[P03-A08-D05] MEDIUM — preview/export divergence**: align `start`+`ltr`→`center` (EditorWorkspace:159 vs layout.ts:80); no autofit/clip/font parity in preview (violates FR-T4-014).
- **[P03-A08-D06] MEDIUM — no direction toggle UI; textarea dir hardcoded 'rtl'** (PropertiesPanel:27).
- **[P03-A08-D07] MEDIUM — IME composition floods history/DB** (no compositionstart/end guards).
- **[P03-A08-D08] LOW — dead surfaces**: historyApply no-op (ipc.ts:375–377), unused historyList/preload bindings, textFindReplace/textBatchFormat orphaned from UI (engineDispatch bypasses store).

## VERDICT
The substrate to extend (per FR-T4-013 "no second editor") is sound: store + CommandStack + pageGet/pageUpdateState + per-block logical text/style, and textOps already produces coalescable multi-block plans with inverses. Phase 16 must build: (1) a **layout query IPC** returning `LineLayout`/`PositionedGlyph` to the renderer, plus an **absolute cluster map** (run-relative clusters are unusable as-is); (2) an in-canvas caret/selection layer driven by that map with hit-testing; (3) **coalescing** (time/label-based merge) in `CommandStack.execute` + debounced `persistPage`/`historyPush` — killing D01/D03; (4) a direction toggle bound to `style.direction` and a dir-aware textarea; (5) reuse `textFindReplace`/`textBatchFormat` through the store (they already emit one-undo plans) instead of leaving them orphaned; (6) preview parity by rendering from layout results rather than CSS approximations.

---

# P03-A09 — Rendering & Export Agent

## Files examined
`src/renderer/app/EditorWorkspace.tsx` (184L), `src/renderer/styles.css` (156L), `src/renderer/index.html`, `src/renderer/editor/PropertiesPanel.tsx`, `src/renderer/state/store.ts` (runExport 328-344), `src/shared/domain/types.ts` (TextStyle 100-114), `src/main/services/export/exportService.ts` (249L, full), `src/main/services/typesetting/{layout,shaping,bidi,effects}.ts`, `src/main/services/images/imageService.ts`, `src/main/ipc.ts` (137-160, 442-509), `src/main/services/pipeline/runtime.ts` (440-516), `src/main/services/editor/{engineDispatch.ts:278, regionOps.ts:205}`, `tests/unit/export.test.ts`, `scripts/visual-evidence.mjs`, `scripts/l2-visual-evidence.mjs`, `resources/fonts/`.

## Commands executed
`git branch --show-current` (→ `stage-4/arabic-rtl-typesetting`, HEAD 804f67d) · `wc -l` on 7 key files · ripgrep: `rotation|rotate|transform`, `renderEffectsSvg|renderEffects\b`, `@font-face|NotoNaskh`, `canvas|fillText|getContext`, `textLayers|TextLayerSpec`, `region-rotate|deltaDeg|effectsValidate`, `parity|3px|Δ` · probe: sharp SVG rasterization (default density **72** → SVG 200×100 rasterizes exactly 200×100; `density:96` → 267×133, i.e. 4/3×).

## Preview path map (properties applied/dropped)
Verified: **pure Chromium DOM/CSS** — zero `<canvas>`/`getContext`/`fillText` in renderer; no `@font-face` anywhere (index.html CSP has no font load; styles.css:22 only names `'Noto Naskh Arabic'` in body font stack). Preview = `<img>` + absolutely-positioned `.text-layer` divs (EditorWorkspace.tsx:147-171).

**Applied (inline 150-162):** `left/top/width/minHeight` (bbox × zoom), `direction`, `fontFamily`, `fontSize` (× zoom), `lineHeight` (unitless), `textAlign` (physical mapping), `color`, `fontWeight` (bold→700).
**Dropped:** `italic` (no `fontStyle`), `letterSpacing`, `outlineColor/Width`, `minFontSize`, `autofit` (no fitting — CSS just renders at set size), effects (none exist in renderer), rotation (not in model).
**Zoom/DPI:** multiplicative CSS math only (lines 126, 151-157); image scales via width/height attrs — text and images scale consistently; fractional px allowed; no `transform:scale`, no `devicePixelRatio`. **Overflow:** `.text-layer` has `white-space: pre-wrap`, **no `overflow:hidden`** (styles.css:107-113) → overflow spills visibly; box grows via `minHeight`.

## Export path map (fields consumed/ignored)
`rasterizeTextLayer` (exportService.ts:95-120): `TextLayoutEngine.layout` consumes **fontSize, minFontSize, lineHeight, align, direction, autofit**; `layoutToSvg` consumes **color** + **clip{w,h}**; box x/y/w/h position the SVG inside a full-page-size wrapper (118) → sharp PNG (no `density` → 1:1 px, probe-verified) → `composite` via `mapLimit(4)` (130).
**Ignored:** `fontFamily` (hardcoded `${fontsDir}/NotoNaskhArabic-VF.ttf`, line 101), `bold`, `italic`, `letterSpacing`, `outlineColor/Width`, effects. `ipc.ts:487` passes full `b.style`, but these fields are never read downstream. **Clipping:** clipPath rect = box (PL3-094). **Rotation:** none — `layoutToSvg` has no rotate; only unwired `effects.ts:175-182` supports `rotationDeg`. **DPI/scale:** none — composite at base-image native px; no 2×. **Box source (ipc.ts:486):** `region.bbox ?? layer.bbox ?? {40,40,300,120}` default.

## Parity axis matrix (FR-T4-015)
| Axis | Preview | Export | Divergent? |
|---|---|---|---|
| a. Font family | CSS family, OS-resolved (2 fonts shipped, not registered via @font-face; 3/5 UI fonts unshipped) | Hardcoded NotoNaskhArabic-VF.ttf; `fontFamily` ignored | **YES** — certain for Amiri/Cairo/Tajawal + OS-dependent Naskh |
| b. Shaping engine | Chromium HB (Electron 45 bundled) | harfbuzzjs 1.6.4 WASM HB | **YES** — different HB builds; advances/mark offsets can differ |
| c. Line breaking | CSS wrap (UAX#14-class + no mid-word break) | Greedy wrap on `\s+` only; newlines collapse (layout.ts:104) | **YES** — break points & line counts differ |
| d. Baseline/line height | CSS half-leading line box | `(i+0.8)*lineH` magic ascent (layout.ts:158) | **YES** — first baseline & block height offset |
| e. Bidi | Chromium full UAX#9 | bidi-lite: R/L/N classes, AN/EN→L, no X/isolates (bidi.ts:31-47) | **YES** — mixed numerals proven divergent (S4-009) |
| f. Alignment | Physical mapping; **bug: LTR `start`→`center`, LTR `end`→`left`** (EditorWorkspace.tsx:159) | Correct logical start/end both directions (layout.ts:77-81) | **YES** — plus preview-internal LTR bug |
| g. Autofit | None — renders raw fontSize, overflows | Binary-search shrink to minFontSize at export time | **YES** — export font size ≤ preview size |
| h. Clipping | No overflow:hidden → visible spill | clipPath to box | **YES** |
| i. Effects | None | None (`renderEffectsSvg` callers = scripts/l2-visual-evidence.mjs + tests; engineDispatch.ts:278 `renderEffects` re-export has **zero callers**; `effectsValidate` IPC only validates) | NO (both drop) — but FR-T4-010 requires both |

## Export formats table
| Format | Text handling | Editable? |
|---|---|---|
| PNG | Rasterized HB glyph paths composited | No |
| JPG | PNG → jpeg q92 | No |
| PDF | `embedPng` of composite per page — **raster only**, page size = px-as-pt (pdf-lib, 156-167) | No (no vector text) |
| CBZ | fflate zipSync of JPGs, level 4, zip64 guard | No |
| ZIP | Same, PNGs | No |
| PSD | ag-psd + canvas shim; flattened composite imageData (P20/PL3-140 black-composite **fixed**, 197-205) + separate raster layers `original`/`clean`/`repair:*`/`text:ar:<id>` | **No** — text layers are raster imageData; no ag-psd `textLayerData` (font/size) attempt; Photoshop-open unverified (honesty note in test) |

**Parity measurement state:** `export.test.ts` asserts structure only (file exists, dims 400×600, non-blank stdev, PDF page count, zip entry names, PSD layer *names*). **No Δ≤3px harness exists anywhere**; acceptance-matrix row 19 ("Export does not move text — parity harness") = PENDING. `visual-evidence.mjs` computes ink-pixel stats but is **manual** (`npx vite-node`), writes docs/reports/evidence/*, never compares preview vs export, not in test suite; `l2-visual-evidence.mjs` same for effects (NotoSansArabic, manual evidence only).

## FINDINGS — VERIFIED EVIDENCE
1. Dual-engine architecture confirmed unchanged on stage-4 branch (S4-001 persists): preview=Chromium, export=harfbuzzjs→SVG→sharp.
2. Preview LTR alignment bug (EditorWorkspace.tsx:159 ternary) — new finding beyond P01-A09.
3. Box-source asymmetry: export uses region→layer→default box; preview renders only when `layer.bbox` exists (EditorWorkspace.tsx:144 returns null otherwise) — same block can export at default {40,40,300,120} while invisible in preview.
4. Autofit asymmetry: pipeline typesetting step writes shrunk fontSize back to DB (runtime.ts:508-512), but IPC exportRun re-runs autofit independently (exportService.ts:109); preview never fits.
5. Sharp probe: default density 72 → SVG units = raster px 1:1 (export correct at 1×); `rasterizeEffects` uses density 96 + resize-fill (effects.ts:197) — inconsistent if ever wired.
6. PSD black-composite defect (P12/PL3-140) is fixed in code; round-trip readPsd verified in-test.

## HYPOTHESES
- H1: routing preview through `layoutToSvg` (SVG-over-IPC data-URL) at zoom=1 would collapse axes a–f to the engine side; cost = ~1 layout IPC per keystroke (mitigable by debounce + cached autofit).
- H2: alignment/baseline deltas (f,d) are the largest *systematic* pixel movers; font-family divergence (a) is largest *content-dependent* mover.
- H3: `mapLimit(4)` + per-layer full-page SVG buffers (pageW×pageH RGBA per text layer) is memory-heavy for many layers — a per-box raster + composite offset would be cheaper.

## DEFECTS
- **[P03-A09-D01] CRITICAL** — Dual layout engines; WYSIWYG parity unattainable (evidence: EditorWorkspace.tsx:134-171 vs exportService.ts:95-120; axes a–h all divergent).
- **[P03-A09-D02] HIGH** — Export drops `fontFamily`/`bold`/`italic`/`letterSpacing`; font hardcoded (exportService.ts:101); 3/5 UI fonts unshipped (PropertiesPanel.tsx:5 vs resources/fonts).
- **[P03-A09-D03] HIGH** — Preview textAlign mapping wrong for LTR: `start`→`center`, `end`→`left` (EditorWorkspace.tsx:159); should use CSS logical `start`/`end`.
- **[P03-A09-D04] HIGH** — No parity harness; export.test.ts structure-only; Δ≤3px unmeasured (FR-T4-015 unmet; acceptance-matrix #19 PENDING).
- **[P03-A09-D05] MEDIUM** — Clipping divergence (clipPath vs no overflow:hidden).
- **[P03-A09-D06] MEDIUM** — Baseline `(i+0.8)*lineH` vs CSS half-leading; also `yOffset` dropped (layout.ts:88, S4-002) — vertical offsets diverge.
- **[P03-A09-D07] MEDIUM** — Autofit asymmetry preview/export (D-g above).
- **[P03-A09-D08] MEDIUM** — Effects rendered in neither production path; `renderEffects` (engineDispatch.ts:278) dead code.
- **[P03-A09-D09] MEDIUM** — Rotation absent from Layer/TextStyle; `region-rotate` command has no applier; FR-T4-010/014 require rotation.
- **[P03-A09-D10] LOW** — No DPI/scale export; PDF px-as-pt; density 72 vs 96 inconsistency in effects.
- **[P03-A09-D11] LOW** — Box-source asymmetry (region/layer/default vs layer-only).

## VERDICT
**Parity status: BROKEN-BY-DESIGN (two engines), structurally clean export.** Export pipeline is real, deterministic, clipped, concurrency-bounded, and 6-format complete, but it and the DOM preview disagree on 8 of 9 axes; nothing measures the gap. Phase 17 must decide the single-source-of-layout-truth architecture (recommend: engine-produced SVG consumed by preview — H1 —, fontFamily→fontPath resolution map, shared autofit result persisted per block). Phase 19 must build the comparison harness (golden glyph positions per corpus entry + Chromium-vs-export pixel diff ≤3px at zoom=1 with bundled font via @font-face), fix D03/D05/D06 alignment-semantics and baseline, and decide PSD editable-text (out of current scope) and DPI/2× export.

---

# P03-A10 — Independent Adversarial QA Agent

## Files examined
`src/main/services/typesetting/{layout,shaping,bidi,effects}.ts`, `export/exportService.ts`, `pipeline/runtime.ts`, `agent/zenithAgent.ts`, `src/renderer/app/EditorWorkspace.tsx`, `state/store.ts`, `editor/PropertiesPanel.tsx`, `styles.css`, `src/shared/domain/types.ts`, `package.json`, `vitest.config.ts`, `tests/unit/{shaping,autofit,bidi,typography-corpus,export}.test.ts`, `tests/helpers/context.ts`, `docs/stage-04/requirements-freeze.md`.

## Commands executed (gates + exact results)
| Command | Exit | Duration | Result |
|---|---|---|---|
| `npm run typecheck` | 0 | 4.83s | clean (node+web tsconfigs) |
| `npx eslint .` (≡`npm run lint`) | 0 | 2.44s | **0 errors / 161 warnings**, 30 files, 100% `no-explicit-any` (matches S4-017) |
| `npm test` | 0 | 11.79s (vitest 11.39s) | **29 files, 242/242 passed**, 0 failures/skips |

Main Agent's 242/242 claim independently reproduced. Gates are genuinely green.

## Phase-01 claim verification table
| Claim | Verdict | Evidence (re-derived) |
|---|---|---|
| S4-001 preview=DOM/CSS, export=HarfBuzz→SVG | **CONFIRMED** | EditorWorkspace.tsx:147–169 renders text as a CSS-styled `<div>`; exportService.ts:95–120 `rasterizeTextLayer` → `TextLayoutEngine.layout` + `layoutToSvg` → sharp PNG |
| S4-002 yOffset dropped layout.ts:88 | **CONFIRMED** | Line 88: `glyphs.push({ x: gx + g.xOffset, y: baselineY, …})` — `g.yOffset` never subtracted. Probe (f): **26/64 glyphs (40%)** of vocalized text carry `yOffset≠0` |
| S4-003 hardcoded Naskh font | **CONFIRMED** | exportService.ts:101 — `spec.style.fontFamily` unread in the function |
| S4-005 textarea-only; BidiRun.start discarded | **CONFIRMED** | PropertiesPanel.tsx:26–30; layout.ts:68–71 — `r.start` never captured |
| S4-006 per-keystroke undo + DB write | **CONFIRMED** | store.ts:363–381 `applyCmd` → `historyPush` (1 INSERT) **and** `persistPage()` (full-page UPDATE) per keystroke via PropertiesPanel.tsx:30 |
| S4-007 bbox-only fit; overflow ignored | **CONFIRMED** | zenithAgent.ts:332–339 computes `polygon` then literal **`void polygon;`**; runtime.ts:508–512 persists only `fontSize`+`renderedAt` — `res.overflow` never read |
| S4-009 EN/AN collapsed to L | **CONFIRMED** | bidi.ts:36–43 |
| S4-011 letterSpacing dead | **CONFIRMED** | types.ts:110 definition; only default (types.ts:349), runtime.ts:481 hardcode `0`, tests — zero consumers |

## Adversarial probe results (method: vitest + real modules — no copy, no bundle; real NotoNaskhArabic-VF.ttf)
**a. Extreme inputs** (all returned in ≤257ms; **zero exceptions, zero hangs**):
| Input | Behavior | Verdict |
|---|---|---|
| `''` shape / layout | 0 glyphs; layout: **fs 24→8 forced, 0 lines, overflow=false** | BUG (D02) |
| `'   '` | same as empty (autofit clobbers fs→8) | BUG (D02) |
| 5000-char Arabic | 256.6ms, fs=11, 32 lines, overflow=false | SAFE (perf note) |
| 1000 combining marks | 4.1ms/3.0ms, 1000 glyphs, width 12px | SAFE |
| `'\u0000'` | gid=1, width 0, no crash; `'\u0000abc\uFFFF'` → gids `[0,1465,1466,1467,1]` — **gid 0 = .notdef tofu** | SAFE w/ tofu (S4-004 evidence) |
| neutrals `'!!! … ???'` | 1 line, segment dir=rtl (paragraph fallback) | SAFE |
| box 5×5 autofit | fs=8, 2 lines, **overflow=true**, line width 13>5 — honest | SAFE |
| box 0×0 | fs=8, overflow=true | SAFE |
| fontSize=0 | **fs=0 returned, overflow=false**, advance=0, x=150 — invisible "success"; `setScale(0,0)` doesn't throw | BUG (D03) |
| minFontSize=0 | binary-search floor `max(4,…)` kicks in, fs=10 | SAFE |
| lineHeight 0.5 / 0 | no div-by-zero; lh=0 → heightPx=0, baseline 0, overflow=false (degenerate silent success) | NUANCED |
| NaN box (w,h / w-only / h-only) | see (e) | **BUG (D01)** |

**b. 200× repeated layout** (mid mixed text): 92.0ms total, **0.46ms/layout**, 199/199 byte-identical (`JSON.stringify`). SAFE — deterministic.
**c. Buffer reuse stress**: 100 alternations of two texts on one ShapingService vs fresh-service controls: **0 mismatches**, `alloc=1, reuse=199`. SAFE — P23/PL3-176 pool claim independently verified, no aliasing.
**d. setScale interleaving**: `glyphPath(gid)` with `sizePx` omitted returns path at **last shape's scale**: after `shape@16` path ≡ 16px control (`true`); after `shape@100` same call returns the 100px path (`==at100: true, ==at16: false`; digit-sums 380.5 vs 2378.0). **Stale-scale footgun CONFIRMED** — but both real callers (layout.ts:187, effects.ts:62) pass explicit `line.fontSize`, so latent, not active.
**e. NaN leak**: verified precisely. `76.8 <= NaN → false` ⇒ `fits()` false ⇒ autofit binary-search can never succeed ⇒ `best=lo` (fs 24→8). Final check `heightPx > NaN → false` and `width > NaN → false` ⇒ **`overflow=false` with NaN geometry**: `w=NaN` ⇒ glyph `x=NaN`; `h=NaN` ⇒ fs clobbered to 8, `heightPx=12.8`, overflow=false. NaN comparisons make both the fit and overflow detectors lie in opposite directions.

## Weakest assertion patterns (top 3)
1. **Positivity/existence smoke**: `glyphs.length>0`, `width>0`, `nonBlank===true` — pass on any garbage ink.
2. **Count/structure-only without content identity**: `lines.length>1`; export.test.ts file-count/size/names — nothing compares glyph positions to a golden reference.
3. **Self-referential determinism + huge numeric bands**: corpus `determinism` compares the engine to *itself* (a systematically wrong engine passes); `total` width band 80–400 (5× range); `assertionCount ≥ 200` measures quantity, not strength.

**Mutation hunt (live)**: reversed glyph arrays of the real engine output and re-evaluated the actual assertions — **7/8 assertion-groups survive**; only `shaping.test.ts#2` (`xOfSeen > xOfMeem`) catches it, plus corpus's 2 ascending-cluster checks. Net: a silent Arabic-order reversal breaks ~3 of 242 tests; ~239 stay green.

## New discoveries (not in Phase-01 register)
- **NaN/invalid box dims** (D01 below) — register has zero robustness entries; region bboxes come from cloud perception (untrusted floats per NFR-T4-004).
- **Empty/whitespace text clobbers persisted fontSize** (D02): runtime.ts:508–512 unconditionally writes `res.fontSize`, so clearing a bubble's text silently rewrites its stored style (24→8).
- **fontSize=0 silent success** (D03): engine reports "fits"; PropertiesPanel `Number('')=0` persists it.
- **Preview textAlign mapping wrong for LTR blocks** (D04): EditorWorkspace.tsx:159 — `(start,ltr)→'center'` (should be left), `(end,ltr)→'left'` (should be right); only RTL mapped correctly.
- Perf: no measure cache ⇒ autofit re-shapes all words per binary-search step (5000 chars = 256ms/layout) — fine for batch, a hazard if ever made interactive.

## DEFECTS
- **[P03-A10-D01] HIGH** — NaN box dims → `overflow=false` + NaN glyph coordinates + fontSize collapse to min (layout.ts:107,130–133,161; probe e). Silent wrong-answer on untrusted perception input.
- **[P03-A10-D02] MEDIUM** — Empty/whitespace text + autofit ⇒ `fontSize` forced to `minFontSize` and **persisted** by the pipeline (layout.ts:130–153 `ls.length>0` gate; runtime.ts:508–512).
- **[P03-A10-D03] MEDIUM** — `fontSize=0` (and `lineHeight=0`) yield degenerate "success" (overflow=false, zero advances) with no validation anywhere (probe a).
- **[P03-A10-D04] LOW** — Preview CSS textAlign wrong for LTR+start/end (EditorWorkspace.tsx:159) — aggravates S4-001 parity gap.
- **[P03-A10-D05] INFO** — `glyphPath()` without `sizePx` returns stale-scale paths (probe d; latent, corroborates S4-016). Control chars render `.notdef` gid 0 silently (corroborates S4-004).

## VERDICT
The quality gates are honestly green (242/242, 0 lint errors, typecheck clean — all replayed independently). The **core engine is genuinely robust and fast** under hostile input: no exceptions, no hangs, byte-deterministic across 200 runs, buffer pool provably alias-free, 5000-char/1000-mark inputs handled in <260ms. However, robustness is asymmetric: the engine fails **gracefully but dishonestly** on degenerate geometry — NaN/empty/zero inputs produce confident `overflow=false` and persist clobbered `fontSize` (D01–D03), which the current test net cannot see because assertions are dominated by positivity smoke, structure counts, and self-referential determinism (~3/242 assertions would catch an order reversal). Priority fixes: input validation at the `layout()` boundary (finite, positive w/h/fontSize), stop persisting `res.fontSize` for empty text, and add golden glyph-order/position assertions. Phase-01's register was accurate — every spot-checked claim re-verified — but it missed the entire invalid-input/honesty class.

---

*End of PHASE 03 verbatim agent archive. Consolidated analysis: `docs/stage-04/audit/existing-engine-inventory.md`, `docs/stage-04/audit/call-graph.md`, `docs/stage-04/audit/current-defects.md`.*
