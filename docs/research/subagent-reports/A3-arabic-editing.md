# Subagent Report A3 — Arabic Editing & Typography Agent

> تقرير وكيل التحليل A3. النطاق: دعم العربية/RTL/التنضيد. للقراءة فقط.
> أُنتج أثناء تحليل Layer 1 بتاريخ 2026-11-01. النص الأصلي بالإنجليزية كما سلّمه الوكيل.

## 1. Rendering technology per repo (Arabic-shaping capability)

| Repo | Text stack | Inherent Arabic shaping |
|---|---|---|
| **Koharu** | Custom Rust engine: **HarfRust (HarfBuzz bindings)** + `unicode-bidi` + ICU4X + fontique + skrifa + vello GPU rasterizer (`crates/koharu-renderer/Cargo.toml:23-30`) | **Full, explicit** — HarfBuzz shapes Arabic with joining, mark positioning, mirroring |
| **BallonsTranslator** | Qt `QTextDocument`/`QTextLayout`/`QPainter` — "Qt remains the editable text model and shaper" (`doc/ui/text_layout.md:18`) | **Full, implicit** — Qt ships HarfBuzz + ICU bidi |
| **KŌMA Studio** | Browser canvas, **grapheme-by-grapheme** measurement and LTR sequential `fillText` (`packages/interface/src/utils/renderText.core.ts:137-193`, `renderText.draw.ts:340-365`) | **None at layout level** — Chromium shapes only the substring passed to each `fillText`; order/placement logic is LTR-only |

## 2. Koharu — deepest verified RTL/Arabic implementation

- **[VERIFIED] Shaping**: `crates/koharu-renderer/src/shape.rs` — `TextShaper::shape()` calls `harfrust::shape` with per-run `Direction`, `Script`, features; `shape_script_runs()` splits text into same-script runs and keeps each Arabic run on **one font so contextual joining is preserved** (test `shape_arabic_with_fallback_preserves_context`, lines 334-368). Fallback subdivides only at **grapheme-cluster** boundaries (ICU `GraphemeClusterSegmenter`), keeping combining marks (tashkeel) attached (lines 172-211).
- **[VERIFIED] Bidi**: `crates/koharu-renderer/src/script.rs:23-33` derives paragraph direction from `unicode_bidi::BidiInfo`. `layout.rs:553-624` splits every wrapped line into constant-bidi-level runs, shapes each with its own direction, and `reorder_visual()` (`layout.rs:2073-2107`) implements **UAX#9 rule L2** reordering. Test: `arabic_text_uses_rtl_shaping` (`script.rs:123-127`); changelog entry "RTL Support and Text Alignment Overhaul" (`CHANGELOG.md:1470`).
- **[VERIFIED] Line breaking**: `crates/koharu-renderer/src/segment.rs` — ICU4X `LineSegmenter` (UAX#14, space-based for Arabic), Korean `KeepAll`, jieba for Chinese, `hypher` hyphenation with LastResort policy (`layout.rs:24-40,391-424`).
- **[VERIFIED] Autofit**: `layout.rs:194-238` `largest_fitting_font_size` = 8 coarse probes + binary refinement (0.01 pt, ≤10 iters); `run_auto` (`layout.rs:436-460`) plain binary search; comic-balloon mode searches **largest→smallest because balloon fit is non-monotonic** (`layout.rs:387-434`); min readable font floor (`with_min_font_size`).
- **[VERIFIED] Bubble model**: `layout.rs:166-171` `ComicBalloon{width,height,contour,minimum_air}`; `bubble.rs` builds contours from region geometry and decomposes bubbles into **flow cells / lobes** (convex hull, neck detection) so text flows into each lobe; break-cost optimizer with overflow penalties (`layout.rs:26-29`).
- **[VERIFIED] Vertical text**: `WritingMode::VerticalRl` with OpenType `vert`/`vrt2` features, centered vertical punctuation (`layout.rs:44-57, 499-506, 592-598`) — for original JP manga.
- **[VERIFIED] Effects/fonts**: stroke = outward-only dilation of glyph outline (`text_renderer.rs:113-130`); `fonts.rs` uses **fontique** for enumeration + script-based fallback + synthetic bold/italic; `TextAlign{Left,Center,Right,Justify}` (`types.rs:68-74`), justify is horizontal-only (`layout.rs:775`).
- **[VERIFIED] Arabic target language**: `crates/koharu-translator/src/language.rs:85-90`; Arabic UI strings: `packages/koharu/public/locales/ar/translation.json`.
- **[MISSING]**: Kashida (only a PSD round-trip constant, `crates/koharu-psd/src/engine_data.rs:450`); tashkeel-specific tuning (no Arabic diacritic tests); **UI RTL mirroring** (`packages/ui/src/components/direction.tsx` exports `DirectionProvider` but nothing in the app consumes it; no `documentElement.dir`); default paragraph alignment is `Left` even for RTL (`layout.rs:747`); vertical mode forces `TopToBottom` for any script.

## 3. BallonsTranslator (BT) — Qt does the Arabic work

- **[VERIFIED]** Horizontal layout is bidi-aware: `ui/text_engine/horizontal_layout.py:338-340` reads `block.textDirection() == Qt.RightToLeft` and lays out caret cells/rows right-to-left; Qt's `QTextLayout` performs shaping + UAX#9 internally. Wrap modes at `horizontal_layout.py:1029-1030` (`WrapAtWordBoundaryOrAnywhere`).
- **[VERIFIED] Vertical Japanese** (the richest reference): custom `VerticalTextDocumentLayout` (`ui/text_engine/vertical_layout.py`), tate-chū-yoko (`rendering/tate_chu_yoko.py`), ruby/furigana (`rendering/ruby.py`), emphasis marks (`rendering/emphasis.py`), with tests (`tests/test_vertical_japanese_punctuation.py`, `test_vertical_hangul.py`, `test_vertical_roman_alignment.py`).
- **[VERIFIED] Effects**: `utils/text_effects.py` — `StrokeEffect` (inside/outside), `ShadowEffect` (drop/inner/long/extrude), gradient/texture paints, alpha masks, filter registry; painted via `QPainterPath` glyph outlines (`ui/text_engine/rendering/native_paint.py`) so effects apply to **shaped** Arabic glyphs.
- **[VERIFIED] Bubble/text model**: `utils/textblock.py` `TextBlock` (vertical, alignment, letter/line spacing, stroke width, rich_text, opacity). Legacy auto-typesetter `utils/text_layout.py::layout_lines_aligncenter` wraps words against the bubble's binary mask (threshold 220) around the mask centroid — language-agnostic word wrap but **accumulates strictly left-to-right** (`Line.append_right`, lines 20-35), i.e., not RTL-aware.
- **[VERIFIED] Reading order**: `textblock.py:754-779` auto-detects RTL reading order; `utils/merger.py:330` merges by RTL direction.
- **[VERIFIED] Font-size "autofit"**: proportional ratio scaling on block resize (`ui/text_engine/formatting/size_edit_session.py:24-108`) — user-driven, not search-based.
- **[VERIFIED] Arabic spellcheck**: `ui/spellcheck.py:79` ships LibreOffice Arabic hunspell dictionary URL.
- **[MISSING]**: Arabic UI locale (`resources/translate/` has en/fr/ru/zh/pt/ko/hu only); no `setLayoutDirection(RightToLeft)` anywhere; no kashida; no Arabic-specific font profile or shaping tests.

## 4. KŌMA Studio — Arabic-friendly UI shell, broken Arabic canvas

- **[VERIFIED] UI RTL**: Arabic is a first class UI locale — `packages/interface/src/i18n/langs/ar.ts`, `config.ts` (ar fallback chain), and `index.tsx:180` sets `document.documentElement.dir = "rtl"`. This is the only RTL-mirrored UI among the three repos.
- **[VERIFIED] Bubble shapes**: `packages/mini-backend/services/typography_shapes.py` classifies bubbles (square/rounded, corner radius, inner safe box, fit profile) for safe zones; frontend `renderText.geometry.ts` uses safe-zone inner boxes.
- **[VERIFIED] Autofit**: `renderText.measure.ts:190-265` — measure at max size, then **linear integer descent** by 1 px to min (not binary search).
- **[MISSING — critical]**: the canvas typesetter is grapheme-based and LTR-sequential: `renderText.unicode.ts` segments via `Intl.Segmenter` (graphemes); `renderText.core.ts:152-189` measures each grapheme alone; `renderText.draw.ts:340-365` advances `cursorX += segment.measuredWidth` left-to-right. Consequences for Arabic: (a) word order on a line is **visually reversed**; (b) per-grapheme measurement uses isolated letter forms (wrong widths, wrong autofit); (c) mixed Arabic/Latin runs are mis-ordered; (d) no bidi, no `ctx.direction`, no mirroring. Zero matches for `bidi|rtl|arabic|harfbuzz` in the renderer. Word-wrapping itself is whitespace-token-based (`renderText.measure.horizontal.ts:32-56`), which is correct in principle for Arabic — only placement breaks it.

## 5. Cross-cutting capability matrix

| Capability | Koharu | BT | KŌMA |
|---|---|---|---|
| Arabic shaping (joining forms) | [VERIFIED] HarfBuzz | [VERIFIED] Qt/HarfBuzz | [MISSING] |
| Mixed RTL/LTR on one line | [VERIFIED] UAX#9 levels + L2 reorder | [VERIFIED] via Qt | [MISSING] |
| Arabic + Latin digits | [VERIFIED] implicit (UAX#9); no dedicated test | [VERIFIED] via Qt | [MISSING] |
| Punctuation/bracket mirroring | [VERIFIED] inherent to HarfBuzz per-run shaping | [VERIFIED] via Qt | [MISSING] |
| Diacritics (tashkeel) | [VERIFIED] grapheme-safe fallback + HB marks; no AR tests | [VERIFIED] via Qt | [MISSING] (cluster kept, but isolated shaping/measurement) |
| Right alignment | [VERIFIED] `TextAlign::Right` (physical; default Left) | [VERIFIED] alignment in FontFormat | [VERIFIED] manual left/center/right math (but wrong glyph order) |
| Arabic line breaking (space-based) | [VERIFIED] UAX#14 | [VERIFIED] Qt wrap | [PARTIAL] whitespace tokens, LTR placement |
| Kashida justification | [MISSING] | [MISSING] | [MISSING] |
| RTL UI | [MISSING] (ar strings only) | [MISSING] | [VERIFIED] |

## 6. RECOMMENDATIONS for Zenith's Arabic-first typesetting engine

1. **Shaping engine**: Build the typesetting core on **harfbuzzjs (HarfBuzz-WASM)** — i.e., port Koharu's proven pipeline (script runs → per-run shape → bidi reorder) to TypeScript. Rely on **Chromium canvas/DOM shaping only for the live editing overlay**; it cannot deliver per-glyph stroke/gradient/contour-fitted rendering that compositing into bubbles requires. No server-side shaping (typesetting must be offline-deterministic; cloud is for AI only).
2. **Bidi segmentation**: adopt Koharu's exact scheme — paragraph direction via a JS UAX#9 implementation, subdivide each wrapped line into constant-level runs, shape each run with its own direction, apply L2 reordering. JS libs: `unicode-bidi` / `bidi-js`; script/itemization via ICU properties (WASM) or regex `\p{Script=Arabic}`.
3. **Autofit**: binary-search largest fitting font size between `min` (readability floor) and `max`, with Koharu's **largest→smallest non-monotonic search when fitting a balloon contour** and its balloon flow-cell lobe decomposition. Prefer shrink-text-first, grow-bubble as explicit user action. For Arabic: **disable hyphenation**; kashida justification is green-field (no reference implements it).
4. **Vertical text**: only needed for JP-source input; implement `VerticalRl` with `vert`/`vrt2` features per Koharu, and study BT's vertical editor UX (ruby, tate-chū-yoko) as design reference. Arabic output is always horizontal RTL.
5. **Font profile & fallback**: fontique-style script-driven fallback chains (Arabic → Latin → symbols), shipped Arabic-first font set (Noto Naskh Arabic, etc.) with per-script "profile" like BT's per-language constants; weight-face resolution à la `utils/font_registry.py`.
6. **Reuse posture**: Koharu (MIT/Apache-2.0) — architecture and algorithms directly transferable (rewrite TS); KŌMA (MIT) — reuse the RTL UI shell pattern and safe-zone geometry; BT (**GPL-3.0**) — design reference only; do not copy code.

**Solved by references**: shaping+bidi pipeline, UAX#14 breaking, binary-search autofit, balloon contour fitting, vertical CJK, stroke/shadow effects. **Zenith must build**: Arabic UI mirroring beyond KŌMA's shell, Arabic font profiles, kashida/tashkeel polish, RTL-aware caret/selection editing in the DOM editor, and the TS port of the layout engine itself.

---

**FILES EXAMINED:**
koharu: `crates/koharu-renderer/src/{shape.rs, script.rs, layout.rs, segment.rs, fonts.rs, text_renderer.rs, bubble.rs, types.rs, frame.rs}`; `crates/koharu-renderer/Cargo.toml`; `crates/koharu-scene/src/components/{text.rs, layers.rs}`; `crates/koharu-translator/src/language.rs`; `crates/koharu-psd/src/engine_data.rs`; `packages/koharu/components/controls/FontPicker.tsx`; `packages/koharu/components/editor/Inspector.tsx`; `packages/ui/src/components/direction.tsx`; `packages/koharu/public/locales/ar/translation.json`; `packages/docs/guides/typesetting.mdx`; `CHANGELOG.md`
BallonsTranslator: `doc/ui/text_layout.md`; `ui/text_engine/horizontal_layout.py`; `ui/text_engine/vertical_layout.py`; `ui/text_engine/item.py`; `ui/text_engine/formatting/size_edit_session.py`; `ui/text_engine/rendering/{native_paint.py, tate_chu_yoko.py, ruby.py}`; `utils/textblock.py`; `utils/text_layout.py`; `utils/text_effects.py`; `utils/font_registry.py`; `ui/spellcheck.py`; `resources/translate/`
koma-studio: `packages/interface/src/utils/renderText.{core, unicode, draw, measure, measure.horizontal}.ts`; `packages/interface/src/i18n/{index.tsx, config.ts, langs/ar.ts}`; `packages/mini-backend/services/typography_shapes.py`; `packages/mini-backend/schemas/typography.py`; `packages/mini-backend/utils/photoshop_text_layers.py`

**UNCERTAINTIES & GAPS:**
- Arabic rendering in Koharu/BT is verified structurally (engine + unit tests), but **no end-to-end Arabic visual fixture** exists in any repo.
- Punctuation mirroring in Koharu relies on HarfBuzz's built-in mirror step; no explicit bracket-miroring test in either Koharu or BT.
- Koharu's paragraph default alignment for RTL is `Left` at engine level (`layout.rs:747`); whether the app layer passes `Right`/`Center` for Arabic translations could not be fully traced.
- BT's QTextLayout bidi behavior is inherited from Qt versions bundled at build time; exact Qt version not inspected.
- No code was run (read-only); claims about visual output of KŌMA's grapheme pipeline are inferred from code paths, not executed.
