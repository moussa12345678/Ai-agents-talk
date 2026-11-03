# ADR-0011 — OpenType Feature Control: hb.Feature Marshalling + Per-Font Query

**Status:** ACCEPTED (Stage 04 · Phase 09) · **Date:** 2026-11-03 · **Closes:** NEW-03-05 (features half),
S4-016 · **Acceptance:** matrix #7 (feature-detection tests: query + apply kern/mark/mkmk)

## Context

Acceptance criterion #7 requires per-font OpenType feature support proven by test: **query** what the
font supports and **apply** kern/mark/mkmk. Until this phase `ShapingService.shape()` called
`hb.shape(font, buf)` with no features argument (NEW-03-05: "kern/liga/dlig/mark/mkmk uncontrollable;
dlig unreachable for SFX; getTableFeatureTags detection never called") — HarfBuzz's per-script
defaults were the only behavior. Separately S4-016 registered `as any` shaper casts and duplicate
ShapingService instances (ipc + zenithAgent loading the same font twice into the WASM heap).

Probe forensics (P09-A01/A04, load-bearing facts):

- **harfbuzzjs 1.6.4 `shape(font, buf, features?)` accepts ONLY `hb.Feature[]` instances** — plain
  `{tag, value}` objects throw `TypeError: feature.writeTo is not a function` (marshalling is
  `features.forEach(f => f.writeTo(ptr))`). `undefined`/`[]` = all defaults (byte-identical to the
  2-arg call). `new hb.Feature(tag, value)` = global-range toggle; `Feature.fromString('-kern')`
  also works.
- Query lives on **Face** (`getTableFeatureTags('GSUB'/'GPOS')`), not Font; tags repeat per
  script/language record → dedupe required. Naskh GPOS = [kern, mark, mkmk] — exactly the
  acceptance trio; Sans GPOS = kern×3, mark, mkmk.
- **Kerning ground truth:** both fonts kern Latin (Naskh 'AV' +80 font units, 'AVATAR' +28 px @100;
  Sans 'AV' +40); **Sans additionally kerns Arabic** (ر/ز + follower pairs: رمضان +40, زهرة +80
  units); **Naskh Arabic kerning is a verified no-op** (0 of 1936 probed pairs — kern reaches
  HarfBuzz there but has no pairs to apply). A test suite must pin BOTH truths, not claim Arabic
  kerning generally.
- Toggle effects measured: mark=0 zeroes mark offsets ('مُ' damma 12/−20 → 0/0 @100 px, width
  unchanged); mkmk=0 collapses stacking (stacked damma −7 → single-mark position −20 exactly);
  rlig=0 decomposes the lam-alef pair to plain init/fina joined forms (gids 71/10 → 70/9, width
  518→465 font units — joining survives, only the rlig pair breaks); ccmp=0 un-decomposes dots;
  dlig=1 produces the الله ligature; pnum=1 switches digits tabular→proportional.
- `mark=0` on stacked marks leaves residual offsets (mkmk re-anchors on the unpositioned mark) —
  assertions must use single-mark text for the zeroing proof.

## Decision

1. **`shape()` gains `features?: ShapeFeatureSpec`** (`Record<string, number> | Array<{tag, value?}>`)
   marshalled inside the service to `new hb.Feature(tag, value)` — the only form harfbuzzjs
   accepts. Absent/empty → `undefined` third arg → **byte-identical default behavior** (pinned by a
   triple-equality regression test: no-features ≡ `{}` ≡ explicit-on over a 6-string battery).
   No silent swallowing: the marshalling validates the tag (`/^[A-Za-z0-9 ]{1,4}$/`) and **throws
   loudly** on violation — harfbuzzjs itself silently truncates >4-char tags and masks non-ASCII
   (`hb_tag()`), which would fake a no-op (P09-A09 D4; pinned by a rejects-toThrow test).
2. **`fontFeatures(fontPath?)` → `{gsub, gpos}`** (deduped tag lists) + **`hasFeature(tag, table?)`**
   — the query half of acceptance #7, on Face via the existing fonts cache. Unreadable tables →
   declared `{[],[]}`, never a silent fake.
3. **`TypesetStyle.features?: Record<string, number>`** (P05 reserved-optional seam). It threads
   through `layout()` → `tryWrap`/`measure` (autofit binary search sees the same feature geometry
   the final line will render — otherwise autofit diverges) and `layoutLine`. Validation:
   `FEATURES_INVALID` / `FEATURE_TAG_INVALID` (`/^[A-Za-z0-9 ]{1,4}$/`) /
   `FEATURE_VALUE_INVALID` (integer ≥ 0) — classified rejection at the layout boundary, P05-A08
   letterSpacing pattern. **No ENGINE_VERSION bump**: features stay inside `buildCacheKey`'s
   `...core` (JSON.stringify drops `undefined` → default-path cache keys are byte-identical; a set
   features map simply differentiates its own key — nothing persists keys today).
4. **Honest per-font test matrix** (feature-control.test.ts, 12 its): query lists on both fonts
   behind the existing sha256 identity culture; mark/mkmk/rlig application with anti-vacuous
   pre-checks; kern Latin on both fonts (+linearity @200≈2×@100); **kern Arabic asserted to widen
   on Sans AND to be a JSON-identical no-op on Naskh**; default-invariance; A-B-A′ pollution guard;
   pooled-buffer intactness; a mutation self-check proving the net distinguishes toggled output
   from default output. Corpus T2-21..23 add a `features?` field + three structural kinds
   (`featureToggleMark` / `featureToggleRlig` / `featureToggleKern`) — 53→56 entries.
5. **S4-016 closed:** one shared ShapingService — `PipelineRuntimeDeps.shaper: ShapingService | null`
   (the `null as any` lie removed; explicit throw if a path runs unshaped), ipc injects its
   `ensureShaper()` into ZenithAgent via a new optional constructor param (back-compatible: absent
   → self-create, direct-construction tests unaffected). Side effect: 3 `no-explicit-any` warnings
   gone (161 → 158, still 0 errors). The setScale shared-mutable sub-item's concrete hazard was
   already neutralized by P08's load-time metrics capture; remaining exposure is future direct
   `font.hExtents/glyphExtents` callers — registered.
6. **VF axes deferred to Phase 10** (NEW-03-06): `face.getAxisInfos` + `setVariations` are probed
   and working, but variation control belongs with the font registry/profiles work where per-font
   defaults can be persisted. FR-T4-005's "font-variation support where the font provides axes"
   rides that phase.

## Consequences

- Callers unchanged: zenithAgent bubble-fit and all existing shape() sites keep default behavior
  (proven byte-identical); `features` is opt-in at the TypesetStyle/shape level.
- The corpus gains its first engine-config dimension (features in T2) — the double-run digest
  stays deterministic (relational summaries recorded, no raw gids — P08-A07 rule 8).
- Phase 14 (effects/SFX) can now reach `dlig`/`aalt` for stylized text; Phase 16/17 editor wiring
  can expose feature toggles through TypesetStyle without engine changes.
- Lint baseline improves to 0 errors / 158 warnings (was 161).
- `ensureShaper()` promise-memoized (P09-A09 D2): concurrent first-run IPC handlers can no longer
  create two font instances in the WASM heap.
- Gates (canonical `npm run typecheck` — both tsconfig.node + tsconfig.web): 0/0 · lint 0 err/158
  warn (improved) · **39 files / 388 tests** · build 0. Process note recorded: bare `npx tsc
  --noEmit` checks a different config and is NOT the project gate; CI runs `npm run typecheck`.

## Compliance

- Pure local algorithmic processing (NFR-T4-007); zero new dependencies (harfbuzzjs already pinned
  exact 1.6.4 by ADR-0010).
- Panel: 10 real subagents (P09-A01..A07 analysis; A08–A10 verification); verbatim archive in
  `docs/stage-04/agents/phase-09-reports.md`.
