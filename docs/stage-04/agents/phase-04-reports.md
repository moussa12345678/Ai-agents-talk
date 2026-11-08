# STAGE 04 — PHASE 04 AGENT REPORTS (CONDENSED ARCHIVE)

**Reference Implementation & Technical Research — 10 real independent subagents (P04-A01..A10), run in
parallel on 2026-11-03.** Full conclusions + adoption decisions are consolidated in
`docs/stage-04/references/reference-analysis.md` (§ references) and
`docs/stage-04/legal/font-and-library-licenses.md` (§ legal). This archive preserves each agent's method,
core findings and source URLs (condensed; every factual claim below was produced by the named agent from
live fetches or local evidence — no fabrication).

---

# P04-A01 — Koharu Reference Analysis (koharu-rs/koharu v0.83.5)

**Sources:** github.com/koharu-rs/koharu (+ raw README, Cargo.toml, LICENSE-MIT, crates/koharu-renderer/src/{shape,script,segment,layout,bubble,fonts}.rs, koharu-rasterizer, koharu-app/desktop) · local docs/research/KOHARU_AUDIT.md.

**What it is:** Rust manga translator, 23 crates + 4 JS packages (Next.js 16 UI), Tauri+CEF desktop, local ML + 10 cloud providers; pipeline detection→OCR→translation→inpaint→typeset→PSD.
**Text stack (facts):** HarfBuzz via `harfrust`; `unicode-bidi` (UAX#9); per-line constant-bidi-level runs shaped per direction + `reorder_visual` (L2); ICU `LineSegmenter` (UAX#14) + jieba + bounded hyphenation (`hypher`, suffix drawn only on actual break); **`largest_fitting_font_size` = 8 descending probes + bisection (0.01) because balloon fit is non-monotonic (layout.rs:390)**, clean fit before hyphenated, readability floor (test asserts ≥8.0); `fontique` script-based discovery/fallback + `skrifa` parse + pinned HF font repo + 64 MiB byte cache + symbol/emoji families; bubble contour → non-overlapping polygon "lobes"; `WritingMode::VerticalRl` + vert/vrt2 + centered punctuation; composition = Vello/WGPU GPU (no sharp/canvas); PSD via koharu-psd.
**License:** MIT OR Apache-2.0 (dual permissive — copy legal; Zenith ADR-0001: reimplement, don't copy).
**Already adopted in Zenith:** run model + per-run shaping direction + bisection autofit (bidi.ts:2, shaping.ts:2 cites, KOHARU_AUDIT §2, ADR-0006).
**Adopt next:** UAX#14; non-monotonic autofit; hyphenation ladder; fontique-style per-script fallback + font profile/catalog w/ byte budget; bubble lobes; vertical writing mode; keep deliberate divergences (RTL default align Right, persisted undo).
**Hypotheses:** repo moved mayocream→koharu-rs org (audit cites 21 crates @ cba6e46 vs 23 today — line drift possible); sharp in root package.json = asset tooling only.

# P04-A02 — KŌMA Studio Reference Analysis (klaus-2/koma-studio v1.3.1)

**Sources:** repo + raw files (packages/interface/src/utils/renderText.*.ts, typography/renderStyle.ts, hooks/useWorkspaceHistory.ts, useRenderFontCatalog.ts, export-download*.ts, packages/types/workspace-package.ts, packages/mini-backend/services/typography_shapes.py) · issue search API · local docs/research/KOMA_AUDIT.md.

**What it is:** local-first scanlation toolkit; Bun/Turborepo; v1 = Electron 44 + Vite 6 + React 19 + TS 5.3 + zustand 5 (v2 WIP = Tauri/Rust); Python FastAPI sidecar w/ runtime-downloaded models. No code relation to BT (CTD compat only; CTD = GPL).
**Text stack:** Canvas 2D only; `Intl.Segmenter` graphemes; per-grapheme isolated measurement cache → re-compressed into same-style runs measured joined; one fillText/strokeText per run; textAlign left; **zero RTL/Arabic engine support** (no ctx.direction/bidi; vertical & circular per code point → isolated forms; Latin-only hyphenation inserting "-"); fonts = system list + `FontFace` data-URL custom fonts; autofit = `inferAutoFontBounds` (max=min(h·0.95,w·0.88), min 15%, clamp 1–300) + linear 1px descent else `TEXT_DOES_NOT_FIT`; bubble fit = Python square/rounded classification + inner safe box + per-row `widthAt(y)` band narrowing.
**Editing:** region text layers (text + RenderTextStyle + style ranges) in ZIP+manifest workspace; **undo/redo exists now** (snapshot mementos, limit 40, 300ms queueCommit debounce, isRestoring guard — contradicts stale Phase-02 audit note); inline contentEditable overlay + line-box selection + IME.
**Export:** per-image MIME-preserving + ZIP (texts/raw|translated|notes) + pdf-lib PDF + experimental CB7; no PSD/vector.
**License:** MIT (© 2026 Klaus) — reuse permitted w/ notice; CTD adapter/weights GPL (irrelevant: Zenith cloud-only).
**Adopt:** run-compression draw (but measure *shaped* runs, never per-grapheme); fitProfile `widthAt(y)` + insets (rounded ~5%w/16px cap, 20%h/60px cap; square 2%/15px); inferAutoFontBounds as bounds; debounced snapshot history; RenderTextStyleRange model. **Anti-patterns:** Latin-only hyphenation on Arabic; per-code-point vertical draws; ghost effects via ctx.filter (cheap but run-unsafe… verify).
**Hypotheses:** uniform-style Arabic may render correctly by accident (single joined fillText lets Chromium shape); undo landed between 9f07faf and v1.3.1; monitor Tauri v2 shell.

# P04-A03 — BallonsTranslator: Local Prior Art + Upstream Delta

**Local docs found:** docs/layer-2/research/BT_EDITOR_RE.md (QGraphicsScene/QTextDocument/QRawFont.pathForGlyph RE) · BT_INVENTORY.md (374 Py ≈236K LOC @7fe9979 v1.5.20) · FEATURE_PARITY_MATRIX_L2.md · docs/pre-layer-3/phase-15/BT_FORENSICS_REPORT.md (**BT has zero custom bidi/shaping — Qt does everything**) · ballons/architecture-ui-textengine.md · phase-16/EDITOR_PARITY_MATRIX.md · legal/BALLONSTRANSLATOR_LICENSE_ANALYSIS.md + phase-19/LICENSE_DECISION_REPORT.md (clean-room verdict).
**Upstream state:** actively maintained (v1.5.11 2026-08-10 → v1.5.20 2026-10-18, ~8-10d cadence); **HEAD = 7fe9979 (2026-10-31) = exactly our audit pin → delta since Layer-2 audit: ZERO** (all recent text-relevant items already in local forensics). No re-audit needed.
**Arabic/RTL user issues:** #422 (closed; Arabic MT added via PR #423) · #592 (closed; **letter dots blur at small sizes**, font "Hayah" — raster-quality pain, not bidi) · #407 (open; dual-language) · #766 (open; autofit overshoot from OCR-trusted sizes) · #818 (closed; detector flips vertical→horizontal). Nobody reports bidi bugs — Qt hides them.
**License:** GPL-3.0-or-later confirmed at HEAD — clean-room unchanged (zero BT code in Zenith).
**Insights:** parity targets stable; prioritize hinting-quality fonts + conservative autofit clamp + OCR-size sanity bounds; Zenith's own bidi/shaping stack is the differentiator and the risk — keep golden tests.

# P04-A04 — Shaping Engine Libraries

**harfbuzzjs:** latest npm = 1.6.4 (2026-10-22, HarfBuzz 15.0.0 WASM) — **repo already at latest, no upgrade exists**; cadence 1.4→1.6.4 documented; typings expose `ClusterLevel` + `setClusterLevel()`, `shape(font,buffer,features?)`, `hExtents()/vExtents()/getMetricPosition`, `nominalGlyph/variationGlyph`, `glyphToPath/drawGlyph`; ESM+TLA (Node 22 require(esm) throws ERR_REQUIRE_ASYNC_MODULE) → keep `__zenithDynamicImport` bridge; v1 auto-reclaims via FinalizationRegistry.
**Matrix:** fontkit 2.0.4 (own HarfBuzz-ported ArabicShaper w/ isol/fina/medi/init + GSUB/GPOS; paths/metrics/coverage; **stale ~2.2 yrs**, no UAX#9, no cluster levels) · opentype.js 2.0.0 (hand-rolled bidi.mjs + features/arab; **issue #364 documents wrong tashkeel/mark positions**) · typr.js (naive 1:1 shape; full shaping only via embedded HB WASM; dormant since 2018) · forks (@konghayao, @fekit) — none supersede official.
**Recommendation:** stay harfbuzzjs 1.6.4 (only candidate meeting all 4 needs); fontkit = emergency fallback only; opentype/typr disqualified for production Arabic.
**Sources:** npmjs/registry (harfbuzzjs, fontkit, opentype.js, typr.js, forks), github.com/harfbuzz/harfbuzzjs (+MIGRATING.md), foliojs/fontkit (ArabicShaper.js, LayoutEngine.js), opentypejs issue #364, photopea/typr.js.

# P04-A05 — Bidi Libraries

**bidi-js 1.1.0:** MIT (© 2021 lojjic); **UAX#9 rev 13.0.0, bundles official BidiTest/BidiCharacterTest-13.0.0, README claims UAX-C1 conformance** — verified live in our node_modules: X-rules, isolates, N0 paired brackets, W1, W2, AN/EN separation (every failure class of our resolver); API `getEmbeddingLevels(text,'ltr'|'rtl'|'auto') → {levels, paragraphs}` + `getReorderSegments/getReorderedIndices/getReorderedString/getMirroredCharacter(s)Map/getBidiCharTypeName`; `auto` = spec-exact P2/P3 incl. isolate skipping + AN-not-strong; 12KB min/5.8KB gzip; fresh maintenance (1.1.0 2026-09-06); used by jsdom 30 + troika-three-text; already our transitive dep (jsdom→@asamuzakjp/dom-selector→bidi-js) → promotion license-safe.
**Alternatives:** unicode-bidi (404/unpublished) · direction (wooorm; first-strong only, wrongly counts AN digits as strong) · rtl-detect (locale strings) · icu-bidi/gal-icu-bidi (stale native ICU 53/55) · bidi-shaper/@bidiscope (immature). **bidi-js is the de-facto pure-JS UAX#9 standard.**
**Integration pattern (verified in-repo + troika Typesetter.js):** levels once → per wrapped line `getReorderSegments(lineStart,lineEnd)` → parity runs `{text: line.slice(start,end), dir, start}` — logical order, absolute UTF-16 indices, drop-in for BidiRun (switch our code-point iteration to code units; surrogate pairs share a level).
**Verdict:** adopt bidi-js as resolver, retire hand-rolled core (keep bidi.ts thin wrapper); re-baseline 20/26 corpus via dual-implementation diff harness; keep HB mirroring; expect net conformance gain.

# P04-A06 — Line Breaking & Grapheme Segmentation

**UAX#14 libs:** `linebreak` 1.1.0 (foliojs/linebreaker — attribution "fbeeper" wrong; MIT, 2022-05, Unicode 13, PDFKit engine, no types) · `css-line-break` 2.1.0 (MIT, 2022-01, Unicode 13-era, html2canvas) · `@foliojs-fork/linebreak` 1.1.2 (2024-03) · **`@cto.af/linebreak` 5.0.0 (MIT, 2026-10-25, Unicode 18.0.0, rules-based + tailorable, TS types)**.
**Arabic correctness:** block 0620–06FF = AL+CM+NU/PO; LB9/LB28/LB18 ⇒ no intra-word breaks; class AL stable 13→18 in all libs; tatweel = AL ⇒ no kashida break points in any JS lib (Chromium has kashida tailoring — divergence note).
**Intl.Segmenter:** Chrome 87+/Firefox 125+/Safari 14.1+/Node 16+; Electron 45 = Chromium 156/V8 15.6/ICU 78.2 (Unicode 17); Node 22 = V8 12.4 full-ICU. **Verdict: Intl.Segmenter only; no graphemer fallback** (second path + data downgrade to Unicode 15).
**Word pre-pass:** `Intl.Segmenter('ar',{granularity:'word'})` on «السلام عليكم» → correct word split; ≈ UAX#14 break set for plain Arabic prose (fails on LB25 digit runs, hyphens/slashes, CJK) — Phase-06 stopgap.
**Chromium = ICU line breaking (text_break_iterator_icu.cc) ⇒ CSS vs JS-lib divergence unavoidable → single-layout-authority is the only mitigation.**
**Recommendation:** Phase 06 Intl.Segmenter + word pre-pass; Phase 11 @cto.af/linebreak (linebreak 1.1.0 conservative fallback) + corpus diffed vs ICU expectations, locales pinned.

# P04-A07 — Arabic Font Licensing Research

**Verified bundle-safe OFL-1.1 families (source-of-truth fetched):** Amiri (aliftype/amiri; statics; narration, best tashkeel) · Cairo VF ([slnt,wght]; google/fonts/ofl/cairo) · Tajawal (statics; Boutros) · IBM Plex Sans Arabic (OFL + RFN "Plex"; statics) · Noto Naskh/Sans/Kufi Arabic VF + Nastaliq Urdu (notofonts) · Scheherazade New & Lateef (SIL; RFN) · Reem Kufi VF · El Messiri VF · Changa VF · Lalezar · Mada VF · Almarai. No RFN declared for Amiri/Cairo/Tajawal/Changa/Lalezar/Almarai/El Messiri/Noto ("Noto"/"IBM" remain trademarks — never rename).
**BLOCKED:** **Felfel** = commercial Ruq'ah by Abdo Mohamed / Boharat (boharat.com/felfel paid product; myfonts; aggregator copies grant no rights) → **do not bundle**. **Abdo Free** = Abdofonts.com freeware with **no license text** (arfonts.net prohibits redistribution; abdofonts.com Cloudflare-gated, no public terms) → **copyright-default applies — do not bundle absent written permission**.
**OFL in closed-source apps:** §2 explicitly permits bundling with any software incl. commercial; duties = ship copyright + full OFL text per family (repo pattern compliant), never sell standalone; RFN obligations moot while files unmodified (subsetting/renaming would force dropping RFN names).
**Recommended 8-family set:** 2 Noto VFs (have) + Amiri + Cairo VF + Tajawal + Noto Kufi VF + El Messiri VF + Lalezar. CJK fallback later: Noto Sans SC/JP (OFL).
**Sources:** aliftype/amiri, google/fonts/ofl/* (per-family OFL.txt + METADATA.pb), IBM/plex, notofonts/arabic + nastaliq, software.sil.org, boharat.com/felfel, myfonts.com/fonts/boharat-cairo/felfel-arabic, arfonts.net (pages + terms), openfontlicense.org FAQ.

# P04-A08 — WYSIWYG Preview Architecture Options

**Prior art:** **Figma** — one C++/WASM text engine + WebGL/WebGPU for screen AND export ("CSS has no way to read back the result" — Evan Wallace) · **tldraw** — browser-as-single-truth (DOM text; SVG export via foreignObject; zoom = transform:scale on unscaled fonts) · **Excalidraw** — canvas measureText/fillText pair (internally consistent; shaping = whatever Chromium does; caret via textarea overlay) · **Photopea/Skia** — one engine feeding screen + all exports (Skia: shaping = explicit swappable stage).
**Electron facts:** `file://` @font-face CORS-opaque + webSecurity must stay on → privileged custom protocol + CSP font-src, or `new FontFace(family, arrayBuffer)`, or no webfonts at all (HB blobs/Path2D); `ctx.direction` sets only base direction/anchoring; `ctx.letterSpacing` Chrome 99+; zoom via transform:scale (NOT fontSize×zoom — that's NEW-03-04).
**Options:** A renderer fillText (second shaper; no clusters → caret unsolvable — reject as target) · **B engine-SVG→`<img>` (single truth NOW via existing layoutToSvg; typst-style; IPC per edit — Phase-05 bridge)** · **C harfbuzzjs+OffscreenCanvas worker (same module as export; glyphToPath→Path2D; kills S4-003 preview half — Phase-17 target)** · D replicate geometry in CSS (fragile — reject).
**Caret/IME:** DOM editable overlay (tldraw/Excalidraw wysiwyg patterns) positioned from the engine's absolute cluster map.
**Sources:** figma.com/blog (×2), tldraw TextShapeUtil.tsx, excalidraw textMeasurements/renderElement/textWysiwyg.tsx, photopea.com, skia.org text_overview, electronjs.org (security + protocol), MDN (CORS, FontFace, letterSpacing, direction, OffscreenCanvas), chrome canvas2d blog, harfbuzzjs README, typst.app.

# P04-A09 — Vertical Text Support Research

**HarfBuzz (verified from harfbuzzjs 1.6.4 dist/index.d.mts + official docs):** `Direction.TTB=6`; `setDirection`; `shape(font,buf,features?)` accepts `{tag:'vert'|'vrt2'}`; `GlyphPosition` returns yAdvance/yOffset for TTB; `Font.vExtents()/glyphVAdvance()/glyphVOrigin()/glyphExtents()`; MetricsTag.VERTICAL_*; fonts w/o vertical data → HarfBuzz synthesizes from horizontal.
**CSS:** `writing-mode: vertical-rl` + `text-orientation` + `text-combine-upright` (tate-chu-yoko) mature in Chromium — behavioral reference only for our SVG engine.
**Prior art:** Koharu = TTB shaping + vert/vrt2 + `center_vertical_punctuation` pass (model to copy); BT = 113KB vertical_layout.py implementing UAX#50/JLREQ punctuation classes + tate-chu-yoko via hwid/twid/qwid/halt (test-category source); BT issue #818 = detection-stage direction bug (lesson: preserve declared direction through pipeline).
**Arabic vertical:** no tradition; only rotated-horizontal in the wild (CSS models non-CJK as sideways) → **out of scope; if ever required, rotate the shaped horizontal run 90°, never shape TTB**.
**Minimal implementation (outline):** direction 'ttb' in shaping opts + vert/vrt2 features → layout consumes yAdvance/yOffset, pen moves down, columns right-to-left → Latin runs rotated 90° as glyph groups → centered punctuation post-pass via glyphExtents ink bounds → metrics from vExtents → contract `writingMode:'vertical-rl'` → port BT's vertical punctuation test categories.

# P04-A10 — License & Dependency Audit

**Runtime deps (local node_modules evidence):** harfbuzzjs/ag-psd/better-sqlite3/fflate/pdf-lib/react/react-dom/zustand = MIT; sharp = Apache-2.0 (wrapper). All safe.
**sharp prebuilts:** `@img/sharp-libvips-{linux,win32}-x64` = **LGPL-3.0-or-later** (companions libvips/glib/fribidi/pango/librsvg/libheif/libexif/proxy-libintl LGPLv3; cairo MPL-1.1; aom/freetype/… BSD/MIT/zlib; no SVT-AV1). Distributable as separate unmodified dynamically-linked DLLs (asarUnpacked) **iff** LGPL/MPL texts ship + replaceability/attribution notice. **Open blocker: no THIRD_PARTY_NOTICES.md** (G-2/E-5).
**Dev isolation:** build.mjs externals = electron/better-sqlite3/sharp/harfbuzzjs; rest esbuild-bundled; no devDep reaches production.
**Additions:** bidi-js 1.1.0 MIT (local) ✅ · @cto.af/linebreak 5.0.0 MIT ✅ · linebreak 1.1.0 MIT ✅ · graphemer 1.4.0 MIT ✅ (unnecessary).
**Copyleft sweep (395 pkgs):** zero GPL/AGPL/SSPL; runtime copyleft = sharp LGPL cluster only; lightningcss MPL-2.0 dev-only.
**Fonts:** 2 Noto OFL + license texts in-repo; electron-builder ships resources/fonts/**/* ✅.
**Verdict:** **COMPLIANT-CONDITIONAL** — mandatory action: THIRD_PARTY_NOTICES.md + LGPL/MPL texts before distribution.

---

*End of PHASE 04 condensed archive. Decisions: `references/reference-analysis.md` §5 table. Legal: `legal/font-and-library-licenses.md`.*
