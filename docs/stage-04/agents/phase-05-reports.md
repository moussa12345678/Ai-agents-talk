# STAGE 04 — PHASE 05: SUBAGENT REPORTS (VERBATIM ARCHIVE)

**Phase:** 05 — Unified text data model (+ intake contract, parity architecture decision)
**Executed:** 2026-11-03 (session 3) · 10 real subagents: A01–A07 (design analysis, parallel batch) + A08–A10 (independent verification, parallel batch). Reports archived verbatim as received; Main Agent decisions and diffs are in the commit and the progress ledger.
**Scope rule honored:** analysis agents touched no files; verification agents ran gates read-only (A10 used a throwaway probe file, deleted after).

---

## P05-A01 — Model Architect (design)

Research complete. All five files read; grounding verified: `BidiRun.start` is line-relative (bidi.ts:9) and discarded (layout.ts:68–71), `letterSpacing` dead (types.ts:110, runtime.ts:481), zero `.normalize()` in src, pipeline hardcodes a second style object (runtime.ts:471–485, 495–502), effects.ts consumes `TextLayoutResult`.

### (a) Interfaces

```ts
interface TextSource { original: string; logical: string; form: 'none'|'NFC';
  logicalToOriginal: number[] }            // FR-T4-002: non-destructive
interface TypesetStyle { fontFamily: string; fallbacks: string[];
  fontSize: number; minFontSize: number; lineHeight: number; letterSpacing: number;
  align: 'start'|'center'|'end'|'justify'; direction: 'rtl'|'ltr'; autofit: boolean;
  color: string; effects: TextEffectStack;
  padding: { top: number; right: number; bottom: number; left: number } }
interface CacheKey { textHash: string; fontKey: string; styleHash: string; engineVersion: string }
interface LineSpan { text: string; logicalStart: number }        // absolute offset in logical
interface BidiRun { text: string; dir: 'rtl'|'ltr'; start: number }  // start now ABSOLUTE
interface ShapedGlyph { gid: number; cluster: number; xAdvance: number; xOffset: number; yOffset: number }
interface ShapedRunNode { glyphs: ShapedGlyph[]; logicalStart: number;  // absolute run origin
  direction: 'rtl'|'ltr'; width: number; fontKey: string }
interface PositionedGlyph { x: number; y: number; gid: number;
  absCluster: number; advance: number; line: number }              // S4-005 fix
interface TextLayoutResult { lines: { glyphs: PositionedGlyph[]; segments: …; baselineY: number;
  fontSize: number; width: number }[]; fontSize: number; overflow: boolean; heightPx: number; cacheKey: CacheKey }
interface TextFlow { source: TextSource; style: TypesetStyle; box: LayoutBox;
  lines: LineSpan[]; runs: BidiRun[]; shaped: ShapedRunNode[]; layout: TextLayoutResult }
```

Key invariant: `absCluster = runNode.logicalStart + glyph.cluster` (UTF-16 code units; ligature clusters mark cluster *start* — caret granularity is the cluster, mapped to a grapheme interval via `logicalToOriginal`).

### (b) Mapping old → new

| Old | New | Churn |
|---|---|---|
| `TextBlock.text` | `TextSource`; `text` keeps = `logical` | additive column |
| `TextStyle` (types.ts:100) | `TypesetStyle` superset (padding, effects, fallbacks); bold/italic → font profile | none; defaults extend |
| `LayoutStyle` (layout.ts:10) | deleted; engine takes `TypesetStyle` | internal, 1 caller (runtime.ts:495) |
| `BidiRun.start` line-relative | absolute (add `lineOffset` param to `splitRuns`) | signature only |
| `ShapedRun.text` | `ShapedRunNode.logicalStart` | additive |
| `PositionedGlyph.cluster` | `absCluster` + `line` | keep old field during migration |
| `TextLayoutResult` | + `cacheKey` | additive; effects.ts unaffected |

### (c) Top 3 risks

1. **Index-unit semantics** — HarfBuzz clusters are UTF-16 code-unit offsets; ligatures (lam-alef) and NFC length changes make `absCluster` insufficient for per-codepoint carets without a grapheme-interval map; wrong units silently break hit-testing.
2. **Autofit re-wrap instability** — binary search re-wraps per size (layout.ts:134–153); absolute offsets must be recomputed per attempt, or word-start offsets precomputed once (words never split).
3. **Churn blast radius** — `TextLayoutResult` feeds export + effects.ts + 39 golden-corpus entries; mitigated by additive fields + adapter, never in-place mutation (NFR-T4-002 forbids collapsing stages anyway).

**Main-Agent adoption note:** model landed as `src/shared/typesetting/model.ts` with absCluster invariant exactly as proposed; `line` field omitted (LineLayout already scopes); TextFlow deferred to the Phase-17 IPC contract; UTF-16 unit risk closed by test (`cluster-map.test.ts` — astral-char run start = 2 not 1).

---

## P05-A02 — Intake Contract Designer (design)

Research complete. All four sources read in full, plus the Stage-4 freeze (FR-T4-018 §3, NFR-T4-004), phase-02 P02-A08 verdict, `prerequisites-and-dependencies.md` §2.1, `ballon.ts` (where `StrictTranslationPayload` actually lives — line 186, not `ai.ts` as briefed), the current `typesetting` step (`runtime.ts:440–516`, which hardcodes style — the defect this contract replaces), and corpus/fixture conventions.

### (a) Interfaces

```ts
// src/shared/contracts/intake.ts — FR-T4-018: Stage-3→Stage-4 boundary. Types + pure guard only.
import type { RegionType, TextDirection, TextStyle, TextLanguage } from '../domain/types';

export type TranslationStyleId = 'fluent-modern' | 'classical-formal' | 'white-arabic' | 'user-defined';
export type TranslationQaState  = 'ready' | 'approved' | 'needs-review' | 'rejected' | 'failed';
export type IntakeOrigin        = 'ai' | 'manual';              // matches Mask.source convention

export interface IntakeSourceRef {                               // sacred original (L3 §10)
  text: string; language: TextLanguage; ocrResultId: string | null;
}

export interface IntakeSegment {
  id: string;
  regionId: string; pageId: string;     // association only — geometry stays in regions (single truth)
  type: RegionType;                     // L3 §3: 8 types, 1:1
  text: string;                         // Arabic (untrusted, opaque — never interpreted, NFR-T4-004)
  direction: TextDirection;             // 'rtl' default; 'ltr' for signature edge case
  style: TextStyle;                     // domain 13-key style (replaces runtime.ts:471 hardcode)
  source: IntakeSourceRef | null;       // required when origin === 'ai'
  styleId?: TranslationStyleId;         // optional until Layer-3 lands (P02-A08 risk 3)
  alternatives: string[];               // 0–2 (L3 §8)
  qa: TranslationQaState;               // 5-state superset (P02-A08 risk 1)
  origin: IntakeOrigin;
  reviewReason?: string;                // forward-compatible
}

export const INTAKE_ALLOWED_QA = ['ready', 'approved', 'needs-review'] as const;
export function mapQaToTranslationStatus(qa: TranslationQaState): 'draft' | 'approved' | 'rejected';
export function validateIntakeSegment(s: unknown): IntakeSegment;  // structural-only guard
```

No imports from `contracts/ai.ts` or `services/translation/*` — independence is structural, enforceable by an import-boundary test. Later, Layer-3 writes one adapter `TranslationResponse.items → IntakeSegment[]`.

### (b) Fixture set (`tests/fixtures/intake/` + `tests/unit/intake-contract.test.ts`)

1. **minimal-manual** — smallest valid: origin `manual`, 0 alternatives, passes.
2. **full-ai-dialogue** — ja source + `ocrResultId`, `fluent-modern`, 2 alternatives, `needs-review` + reason, mixed AR/EN text.
3. **signature-ltr** — non-Arabic verbatim ("Studio Kuma"), `direction:'ltr'` (P02-A08 risk 2).
4. **sfx-arabized** — "دوووش", original "ドォン" kept in source (L3 §3).
5. **editing-only** — Mode A: `manual`, `source:null`, no AI fields; pairs with `editing-only-flow.test.ts`.
6. **invalid-empty-text** — `""`/whitespace → reject.
7. **invalid-bad-enum** — unknown `type`/`qa:'failed'` → reject at gate.
8. **invalid-ai-no-source** — origin `ai`, `source:null` (and 3-alternatives variant) → reject.

### (c) Location

`src/shared/contracts/intake.ts`. Rationale: `contracts/` is the established cross-boundary home (`ai.ts` = provider boundary, `ipc.ts` = process boundary); this is a *stage* boundary contract. `shared/` because both main (pipeline `typesetting` step) and renderer (Phase-16 review UI, `review-alternatives` intent) consume it. Types-only + pure guard = renderer-safe, zero runtime/AI deps — provable in Mode A.

**Main-Agent adoption note:** landed verbatim in structure (all 8 fixtures + 3 extra invalid cases: direction-mismatch, missing-ids, whitespace-text); 21 runtime test cases.

---

## P05-A03 — Rendering Parity Architect (design)

**1. IPC channel.** One new batch channel `text:layout`, added in three touchpoints, matching the existing registration pattern: `IPC.textLayout = 'text:layout'` in `src/shared/contracts/ipc.ts:21-73` (+ request/response types + `ZenithApi.textLayout()` at :162-216); handler in `src/main/ipc.ts` `registerAll()` (:166) that calls `await this.ensureShaper()` (:157) then a **shared helper**; exposure in `src/main/preload.ts` (:5-60). Request `{projectId, pageId, blockIds?}`; response per block `{blockId, layout: TextLayoutResult, svg}` — svg baked in page-pixel coords (x0/y0 = box origin, clip on), delivered as `data:image/svg+xml;...` URL. CSP already permits `img-src data:` (`src/renderer/index.html:5`). The helper must own ONE box resolver (today preview uses layer bbox only, `EditorWorkspace.tsx:144`; export uses region→layer→default, `ipc.ts:486` — NEW-03-09).

**2. Preview replacement.** The styled `div.text-layer` spans (`EditorWorkspace.tsx:142-171`) are replaced by an `<img>` per visible block, absolutely positioned at bbox in page pixels; the whole `.page-canvas` zooms via `transform: scale(zoom); transform-origin: top left` instead of per-element `left/fontSize * zoom` (:126, :151-158). A transparent selection overlay div rides above each img. In-canvas editing is NOT lost: caret/hit-test become a Phase-16 DOM overlay positioned from the engine's absolute cluster map; Phase 05 only guarantees the IPC payload carries that data (fixes S4-005 model).

**3. Export reuse.** Extract the duplicated sequence `exportService.ts:102-117` into one `layoutTextBlock(shaper, fontsDir, spec)` in `src/main/services/typesetting/layout.ts`; both the `text:layout` handler and `ExportService.rasterizeTextLayer` call it. Same shaper + same inputs + deterministic engine ⇒ byte-identical glyph coordinates; parameter drift becomes impossible.

**4. Zoom/DPI (FR-T4-014).** `layoutToSvg` emits paths in page-pixel units; zoom becomes a pure post-layout affine on a vector image — coordinates never recomputed per zoom. Export rasters at scale 1 (or `opts.scale` for DPI); devicePixelRatio affects sharpness only.

**5. Risks / OUT of Phase 05.** IPC latency + payload size per edit (debounce 300ms; weak for live IME — accepted bridge-B cost); shared-mutable `ShapingService` setScale under concurrent preview+export (S4-016 — serialize or per-call engine); shaper failure must render a placeholder, never a silent DOM fallback; no text-select/copy in preview until Phase 16. Phase 05 delivers: ADR + channel contract + shared-helper signature + absolute-cluster data model + input validation (NEW-03-01).

**Main-Agent adoption note:** accepted as **ADR-0008** (`docs/architecture/adr/ADR-0008-single-layout-truth.md`); implementation phases 16/17.

---

## P05-A04 — Input Validation & Security (design)

## 1. WHERE validation lives
- **Primary:** `validateTextBlock()` factory in `src/shared/domain/` (new `validation.ts`) — single source imported by renderer store, IPC handlers, agent ops, and the FR-T4-018 intake contract (intake additionally rejects empty/whitespace text).
- **Defense in depth:** `TextLayoutEngine.layout()` re-validates at entry and returns `invalid` — perception floats (agent bbox path) and legacy DB rows bypass factories.
- **IPC:** plain discriminated object — never a thrown `Error` (NFR-T4-004).

## 2. Exhaustive checks
1. `w,h`: `Number.isFinite` → else `BOX_NOT_FINITE`; `> 0` (cap ≤ 20 000) → `BOX_NON_POSITIVE`.
2. `fontSize`: finite, `> 0`, within [1, 512] → `FONT_SIZE_*`.
3. `lineHeight`: finite, `> 0`, within [0.5, 8] → `LINE_HEIGHT_*`.
4. `minFontSize`: finite, `≥ 4`, `minFontSize ≤ fontSize` → `MIN_GT_FONT_SIZE`.
5. `text` empty → distinct **`empty` layout status** (0 lines, fontSize unchanged, no autofit, no persist) — never `overflow`; whitespace-only → same status; intake contract → `TEXT_EMPTY` error. (NEW-03-02)
6. `text.length ≤ 10 000` → `TEXT_TOO_LONG` (perf guard).
7. Control chars: keep `\n` `\t`; normalize `\r\n|\r→\n`; reject other C0/C1 + lone surrogates → `TEXT_CONTROL_CHARS`. NFC-normalize at ingestion.
8. `fontFamily`: non-empty, ≤ 100 chars, registry-name pattern → `FONT_FAMILY_INVALID`; enum guards for `align/direction`.
9. **Interpretation ban:** text is data — never regex/eval/path/command-interpreted.

## 3. Result type sketch
```ts
type ValidationIssue = { code: …; field: string };
type Validated<T> = { ok: true; value: T } | { ok: false; issues: ValidationIssue[] };
type LayoutOutcome = { kind:'ok'; result: TextLayoutResult }
  | { kind:'empty'; fontSize: number } | { kind:'invalid'; issues: ValidationIssue[] };
```

## 4. Defect mapping
Chk 1 → NEW-03-01; Chk 2–4 → NEW-03-03; Chk 5 → NEW-03-02; Chk 6–9 → S4-012/NFR-T4-004.

**Main-Agent adoption note:** landed as specified; lone surrogates implemented as sanitize→U+FFFD (deterministic, documented) rather than reject — decision recorded in validation.ts comments; flattened ok-variant (`{kind:'ok'} & TextLayoutResult`) adopted over the nested form for migration ergonomics.

---

## P05-A05 — Persistence Mapper (design)

**Verified state:** No migration runner exists — `openProjectDb` (database.ts:48-74) runs only `CREATE ... IF NOT EXISTS` DDL + stamps `user_version=1` on new DBs. Added columns silently never applied to existing DBs. `text_blocks(id, layer_id, region_id, text, style[JSON], rendered_at)`; TextStyle JSON = 13 keys (lacks effects/padding). `font_profiles` dormant. Read path `jsonParse(r.style, {})` (projectService.ts:319) does **no default-merge**.

**Mapping (model → storage):** logical Unicode text→`text_blocks.text` (never reversed/gids); normalized text NOT persisted (deterministic derivation); style incl. `effects`, `padding`→`style` JSON blob; autofit result→future `autofit_result` column (style.fontSize becomes user-intent, never overwritten); renderedAt→`rendered_at`; font profile/fallbackChain→`font_profiles` activation.

**Migration list (v2):** `ALTER TABLE text_blocks ADD COLUMN autofit_result TEXT;` + font_profiles columns + schema.sql/schema.ts lockstep (mirror test).

**Runner sketch:** `schema_migrations(version PK, name, applied_at)` created in `openProjectDb`; ordered migrations each in a transaction, guarded by applied-version set AND `pragma table_info` column-existence checks. Runs before any service query.

**Defect closures:** NEW-03-02 — guard at runtime write-back: skip when `live.text.trim()===''`; S4-006 — debounce `persistPage` ~300ms trailing + coalesce consecutive `text:update` history rows.

**Must NOT persist (derived):** bidi runs/visual strings, glyph IDs/arrays, line-break layouts, x/y positions, SVG paths, normalized text.

**Main-Agent adoption note:** read-side default-merge landed THIS phase (`projectService.getTextBlocks`); migration runner + ALTERs deferred to Phase 10/18 as planned; NEW-03-02 write-back guards landed in runtime.ts + zenithAgent.ts (skip persist on empty).

---

## P05-A06 — Test Strategist (design)

**Conventions:** `tests/unit/*.test.ts`, vitest `@main` alias, NASKH from `tests/helpers/context.ts`; assertion target ≈ **140 meaningful assertions**.

1. `text-model-validation.test.ts` (~30) — every check gets a rejecting test with typed code (never bare toThrow): NaN w/h; w=0; fontSize=0/NaN; lineHeight≤0; whitespace-only → 'empty' AND fontSize untouched; 10k/100k bounds; control chars; minimal valid acceptance.
2. `cluster-map.test.ts` (~35) — absCluster indexes the layout string; injectivity per grapheme; coverage; round-trip; ligature/diacritic clusters share cluster.
3. `unicode-normalization.test.ts` (~15) — NFD→NFC; original byte-identical; marks never separated; ZWJ/ZWNJ/tatweel preserved.
4. `intake-contract.test.ts` (~35) + fixtures — round-trips; specific rejection codes; 5→3 QA mapping; forward-compat fields.
5. `order-blindness.test.ts` (~25, kills NEW-03-07) — golden (absCluster,x) digests; pair x-anchors; per-run monotonicity; mutation re-check: reversing glyph arrays must fail.

Anti-blindness pseudocode:
```ts
expect(xAt(absClusterOf('ا'))).toBeGreaterThan(xAt(absClusterOf('ة')));
expect(isMonotonic(run.glyphs.map(g=>g.absCluster), run.dir)).toBe(true);
expect(reconstructLogical(glyphsSortedByXAsc)).toBe('العربية 123 ABC');
```

**Main-Agent adoption note:** all 5 files landed; 21+12+9+23+7 = 72 runtime tests (intake expands 11 static sites → 21 via fixture loops).

---

## P05-A07 — Editor Integration Analyst (design, Explore)

**1. Text data flow (per keystroke):** PropertiesPanel.tsx:30 textarea onChange → updateTextBlock → store.ts:223 set → applyCmd('text:update') → commandStack execute + historyPush IPC per keystroke → ipc.ts:354 → history table; persistPage → page:update-state → ipc.ts:247 (reopens SQLite per keystroke) → applyPageState transaction.

**2. Seam list:** TextStyle (type-only, already carries model fields); `padding`+`effects` (new fields — zero matches repo-wide); getTextBlocks (signature/validation — silent `{}` default); persistPage (new coalescer); preview block (new path store→engine).

**3. S4-006 fix point:** Store level — debounce persistPage (~300ms trailing) + coalesce consecutive text:update before applyCmd/historyPush.

**4. Store gaps:** letterSpacing/direction/bold/italic/outline carried but no UI exposure; padding/effects/validation absent entirely.

**Top-3 churn risks:** preview inversion (B→C); undo semantics under debouncing; style normalization at read (legacy `{}` rows flow wholesale into export).

**Main-Agent adoption note:** read-side normalization landed this phase; the rest is Phase 16 scope as planned.

---

## P05-A08 — Code Review (verification)

Review complete — all evidence gathered from actual code, git diffs, harfbuzzjs internals, and gate replays. No files modified.

## VERDICT: SOUND-WITH-ISSUES

**Verified correct:** UTF-16 arithmetic (u16 array bidi.ts:52-61; absCluster exact vs hb_buffer_add_utf16); yOffset sign (layout.ts:104 + SVG flip); all 3 consumer sites discriminate ok/empty/invalid; backward compat (no stale `.cluster` readers; MIRRORS/LayoutStyle removed cleanly; no circular imports).

**Findings:**
1. **MEDIUM (latent)** — `letterSpacing` unvalidated; when consumed (Phase 10+) NaN reproduces the NEW-03-01 lie.
2. **LOW-MED** — `align`/`direction` enum fields unvalidated from DB rows.
3. **LOW** — duplicated sanitizer (validation.ts ≡ model.ts) — drift hazard.
4. **LOW** — dead `eslint-disable no-control-regex` directives (the +2 lint warnings).
5. **LOW** — `wrapWords` orphaned in src (test-only + dev scripts assume kind 'ok' untyped).

**Single most important fix:** add `letterSpacing` (± enum) validation now.

**Main-Agent resolution:** findings 1+2+3+4 fixed pre-commit (LETTER_SPACING_INVALID / ALIGN_INVALID / DIRECTION_INVALID codes; sanitizer unified in validation.ts; dead directives removed — lint back to 161 baseline); finding 5 accepted as documented INFO (wrapWords is a tested public utility).

---

## P05-A09 — Regression & Integration QA (verification)

**VERDICT: ALL GATES PASS.**

1. Typecheck node + web → **exit 0** both.
2. Full suite → **34 files / 314 tests / 0 failed**, 12.29s.
3. Lint → **0 errors, 163 warnings** = 161 `no-explicit-any` (unchanged baseline) + 2 unused eslint-disable in validation.ts:130,140.
4. New files individually → **72/72 in 867ms**; mutation self-check present (mutatedReverseGlyphs detected for all 8 battery texts).
5. Census honesty: static `it(` = 62; runtime = 72 (intake fixture loops expand 11→21); delta 314−242 = 72 exact.
6. Integration: editing-only-flow + pipeline + project-roundtrip → **9/9 pass, 2.75s**; zero-AI-gateway spy assertion confirmed at line 178. Bonus: build exit 0.

**Main-Agent resolution:** the 2 dead-disable warnings removed post-review (lint → 161, exact baseline); suite now 315 (+1 reviewer-conditions test).

---

## P05-A10 — Independent Adversarial QA (verification)

27 probes + full independent replay. **All five claims UPHELD:**
- Claim 1 (validation): NaN box→BOX_NOT_FINITE; typed rejections; Infinity→LINE_HEIGHT_NON_POSITIVE; NBSP/\r/FEFF→empty; lone surrogate→FFFD policy. Surviving LOW: letterSpacing NaN (fixed post-review); `layout(null)` TypeError (fixed post-review — TEXT_NOT_STRING).
- Claim 2 (absCluster): all clusters in-bounds, never mid-surrogate (astral emoji probe: no cluster 6 inside the pair), monotonic per run; line slices byte-exact.
- Claim 3 (yOffset): sign proven by outline math (damma y∈[14.94,19.79] vs base top 22.56 — snug; opposite sign would detach ~17px). Code comment rationale imprecise (Naskh GPOS pulls marks down: yOffset=-7) but implementation correct.
- Claim 4 (intake): all gate behaviors as specified; exactly one type-only import — structural independence real.
- Claim 5 (compatibility): independent full run 314/314; typecheck clean.

**Surviving defects:** 2 LOW (both fixed pre-commit) + 3 INFO (ZWSP-only text → ok with zero-advance glyph — Phase 06; emoji tofu — Phase 10 font coverage; comment sign rationale).

**Binding verdict: PHASE-05 gate PASS — all five claims withstand adversarial attack.**
