# Third-Party License Inventory — Zenith AI Manga Studio
**Phase 19 / P19-06 | Zenith repo @ b16d1f6 | Scan basis: `package-lock.json` (527 packages) + `node_modules/` direct reads + `electron-builder.yml`**

> **DISCLAIMER — ENGINEERING ANALYSIS, NOT LEGAL ADVICE.**
> This inventory is a factual census produced by tooling (`npm` lockfile parse + direct
> `package.json`/LICENSE reads). License fields in package metadata can be wrong or stale;
> items where metadata is the *only* source are marked. Distribution decisions need human
> (and where commercial, counsel) confirmation. Unverifiable items are flagged 🔴.

Scan method 🟢: every `node_modules/**` entry in `package-lock.json` parsed for
`license`/`version`; totals cross-checked; permissive-license census run over all 527;
copyleft-pattern grep (GPL/AGPL/LGPL) over the full tree; sharp/libvips binary packages
opened and their bundled-library license table read directly.

## 1. Census summary (all 527 lockfile packages)

| License | Count | Notes |
|---|---|---|
| MIT | 377 | |
| ISC | 39 | |
| Apache-2.0 | 35 | |
| BSD-2-Clause | 13 | |
| BSD-3-Clause | 12 | |
| MPL-2.0 | 12 | **lightningcss family — ALL dev-only, not shipped** |
| BlueOak-1.0.0 | 11 | joi chain (dev) |
| **LGPL-3.0-or-later** | **10 + 4 mixed** | **exclusively sharp's bundled libvips binaries — PROD** |
| (MIT AND Zlib) / Zlib / MIT-0 / 0BSD / Python-2.0 / CC0-1.0 / WTFPL variants | ~13 | pako, tslib, etc. — all permissive |

**GPL/AGPL anywhere in the entire dependency tree: ZERO.** 🟢 (verified by license-field grep
over all 527 packages — the only copyleft is the LGPL libvips set analyzed in §4.)

## 2. Runtime dependencies — complete table (everything that can ship in the product)

### 2.1 Direct dependencies (`package.json:dependencies`)

| Package | Version (locked) | License | Shipped? | Obligations if shipped | Status |
|---|---|---|---|---|---|
| ag-psd | 34.1.0 | MIT 🟢 | Yes (bundled) | Keep copyright notice | ✅ clear |
| better-sqlite3 | 13.0.3 | MIT 🟢 | Yes (asarUnpack, prebuilt) | Notice | ✅ clear |
| fflate | 0.8.3 | MIT 🟢 | Yes | Notice | ✅ clear |
| harfbuzzjs | 1.6.4 | MIT 🟢 | Yes (asarUnpack) | Notice (HarfBuzz itself is MIT-old) | ✅ clear |
| pdf-lib | 1.17.1 | MIT 🟢 | Yes | Notice | ✅ clear |
| react | 19.3.1 | MIT 🟢 | Yes | Notice | ✅ clear |
| react-dom | 19.3.1 | MIT 🟢 | Yes | Notice | ✅ clear |
| sharp | 0.35.5 | Apache-2.0 🟢 | Yes (asarUnpack + @img binaries) | Notice + Apache §4(b) attribution | ⚠️ see §4 (libvips) |
| zustand | 5.0.16 | MIT 🟢 | Yes | Notice | ✅ clear |

### 2.2 Transitive production dependencies (52 non-dev entries total)

| Package | Version | License | Pulled by | Obligations | Status |
|---|---|---|---|---|---|
| @emnapi/runtime | 1.11.3 | MIT 🟢 | @img/sharp-wasm32 | Notice | ✅ |
| @img/sharp-libvips-{platform} | 1.3.4 | **LGPL-3.0-or-later** 🟢 | sharp (optional) | **See §4 — LGPL distribution obligations** | ⚠️ |
| @img/sharp-{platform} (binaries incl. win32-x64) | 0.35.5 | Apache-2.0 (+LGPL-3.0-or-later where libvips bundled) 🟢 | sharp (optional) | Notice; LGPL for bundled libvips | ⚠️ see §4 |
| @img/sharp-wasm32 | 0.35.5 | Apache-2.0 AND LGPL-3.0-or-later AND MIT 🟢 | sharp (optional; not used on win build) | as above (wasm path) | ⚠️ |
| @pdf-lib/standard-fonts | 1.0.0 | MIT 🟢 | pdf-lib | Notice (embeds Adobe standard-font **metrics**/programs — see note) | ✅ (note below) |
| @pdf-lib/upng | 1.0.1 | MIT 🟢 | pdf-lib | Notice | ✅ |
| @types/react | 19.3.0 | MIT 🟢 | (types; lockfile marks non-dev) | None (types only) | ✅ |
| base64-js | 1.5.1 | MIT 🟢 | ag-psd → (via react-native compat chain) | Notice | ✅ |
| csstype | 3.2.3 | MIT 🟢 | react | Notice | ✅ |
| detect-libc | 2.1.2 | Apache-2.0 🟢 | sharp install | Notice | ✅ |
| node-addon-api | 8.9.2 | MIT 🟢 | better-sqlite3 | Notice | ✅ |
| pako | 2.1.0 (+nested 1.0.11) | (MIT AND Zlib) 🟢 | pdf-lib / @pdf-lib/* | Notice | ✅ |
| scheduler | 0.28.0 | MIT 🟢 | react-dom | Notice | ✅ |
| semver | 7.8.5 | ISC 🟢 | (sharp/detect-libc chain) | Notice | ✅ |
| tslib | 2.9.1 (+nested 1.14.1 0BSD) | 0BSD 🟢 | various | None required | ✅ |

**Note on `@pdf-lib/standard-fonts`:** ships the 14 Adobe PDF standard-font data sets under
MIT packaging 🟢; Adobe's original fonts are freely embeddable per Adobe's historical
licence 🟡 — the MIT package wrapper is what we distribute; acceptable, keep notice.

### 2.3 Shipped-but-dev-marked (packaging nuance — do not overlook)

| Item | License | Why shipped despite `devDependencies` | Obligations |
|---|---|---|---|
| **electron** 45.2.1 | MIT 🟢 | electron-builder bundles the Electron runtime from the dev install | Notice for Electron + Chromium stack ⚠️ see gap G-3 |
| (electron-builder, app-builder-lib, esbuild, etc.) | MIT 🟢 | Build-time only — NOT shipped | None |

## 3. Fonts (OFL section)

| Asset | Source | License | Evidence 🟢 | Obligations |
|---|---|---|---|---|
| `resources/fonts/NotoNaskhArabic-VF.ttf` | google/fonts ofl/notonaskharabic | **SIL OFL 1.1** | `resources/fonts/OFL-Naskh.txt` present, header: "Copyright 2022 The Noto Project Authors (https://github.com/notofonts/arabic)" | (1) keep OFL.txt with any redistribution — ✅ done, files are inside `resources/fonts/` which `electron-builder.yml` includes (`resources/fonts/**/*`); (2) modified versions must stay OFL and must NOT use reserved names "Noto Naskh Arabic"; (3) fonts may not be sold standalone as fonts; bundling in an app is explicitly permitted |
| `resources/fonts/NotoSansArabic-VF.ttf` | google/fonts ofl/notosansarabic | **SIL OFL 1.1** | `resources/fonts/OFL-Sans.txt` present, same header | Same; reserved name "Noto Sans Arabic" |
| OFL notice gaps | — | — | Verified: both OFL copies present and complete 🟢 | ⚠️ The two OFL .txt files sit **next to** the fonts but are NOT shown in any About/license UI; acceptable for OFL (license must accompany the font — it does, in the installer payload) — optional improvement: surface in an About dialog at L6 |
| `resources/icon.ico` | **unverified provenance** 🔴 | **unknown** | No LICENSE/NOTICE covering it | **GAP G-5** — verify authorship (in-house?) before distribution; if sourced from a third party, obtain rights |

## 4. LGPL libvips section (the only copyleft shipped)

**Facts verified by direct package reads 🟢:**

- `sharp@0.35.5` is Apache-2.0; it loads prebuilt binaries from optional `@img/*` packages.
- On Windows the build pulls `@img/sharp-win32-x64@0.35.5` (declared **"Apache-2.0 AND
  LGPL-3.0-or-later"**) which bundles libvips; Linux CI/test uses
  `@img/sharp-libvips-linux-x64@1.3.4` (declared **LGPL-3.0-or-later**), containing
  **libvips 8.18.7** plus 27 companion libraries.
- The packages ship **no license text files** — only a README license table (this is gap G-2).

**Bundled libraries inside `@img/sharp-libvips-*` (from its README, read directly 🟢):**

| Copyleft components | License |
|---|---|
| **libvips 8.18.7** | LGPLv3 (upstream LGPL-2.1+, "used under the terms of LGPLv3 via the later-version clause") |
| glib 2.90.0, fribidi 1.0.17, pango 1.58.2, librsvg 2.63.2, libheif 1.23.5, libexif 0.6.26, proxy-libintl 0.5 | **LGPLv3** |
| **cairo 1.18.6** | **MPL-1.1** ⚠️ (file-level copyleft) |
| Permissive components | aom (BSD-2 + AOM patent license), cgif/expat/harfbuzz/lcms/libnsgif/libultrahdr/libxml2/pixman (MIT), fontconfig (BSD-like), freetype (FTL, BSD-like), highway/libimagequant/libwebp (BSD), libarchive (BSD-2), libpng/libtiff/mozjpeg/zlib-ng (zlib/BSD/IJG variants), libffi (MIT) |

**LGPL-3.0 obligations for Zenith binary distribution (engineering statement 🟡):**

1. Include the LGPL-3.0 (and LGPL-2.1) license text in the distribution.
2. Identify libvips and its LGPL companions in THIRD-PARTY-NOTICES with copyright lines.
3. Use via **dynamic linkage** (sharp loads `libvips-42.dll` at runtime — satisfied by design 🟢);
   closed-source app code remains closed. LGPL §4 "Combined Works" terms: allow reverse
   engineering for debugging/interoperation, don't restrict modification of the library,
   and provide the library's source (or a written offer / link to the exact source release —
   sharp-libvips publishes buildable sources per version).
4. State that we use an **unmodified** prebuilt (no source-offer burden beyond pointing at
   `lovell/sharp-libvips` release tag 1.3.4) 🟢.
5. **MPL-1.1 cairo**: file-level copyleft — for *unmodified* object code, the obligation is
   notice + source availability of the MPL files (point at upstream cairo 1.18.6) 🟡.

**Errata impact:** the Phase-05 matrix described libvips as "LGPL-2.1+ dynamic linking" —
incomplete: the shipped prebuilt is licensed **LGPL-3.0-or-later** and **bundles MPL-1.1 cairo**
and six LGPLv3 companions, which the matrix does not mention. See errata list.

## 5. Development-only dependencies (not shipped — obligations: none)

Direct dev deps (verified in lockfile 🟢): vitest MIT, jsdom MIT, esbuild MIT,
electron-builder MIT (app-builder-lib MIT), eslint MIT, prettier MIT, typescript Apache-2.0,
typescript-eslint **MIT** (⚠️ Phase-05 matrix said BSD-2 — errata E-2), @types/* MIT,
electron MIT (shipped — §2.3).
Notable in-tree but dev-only copyleft: **lightningcss ×12 MPL-2.0** (from the vitest/vite
chain) — MPL-2.0 would require file-level source sharing **only if shipped**; it is not
shipped (build tooling) 🟢. Flag it so nobody ever bundles it.

## 6. Missing-notices gap list (action items before ANY distribution)

| # | Gap | Evidence | Severity | Fix |
|---|---|---|---|---|
| **G-1** | **No `THIRD_PARTY_NOTICES.md` exists** (promised "at Layer 6 packaging" in Phase-05 matrix §7) | `ls` repo root + docs: absent 🟢 | **BLOCKER for distribution** | Generate from this inventory: every §2 package + Electron/Chromium + fonts + libvips table |
| **G-2** | **LGPL license text not shipped anywhere**: `@img/sharp-libvips-*` packages contain no LICENSE/COPYING files, only a README table; nothing in repo `resources/` carries LGPL-3.0 text | direct `ls` of package 🟢 | **BLOCKER (LGPL §4/distribution terms)** | Add `resources/licenses/` with LGPL-3.0, LGPL-2.1, MPL-1.1, OFL-1.1, Apache-2.0, MIT template + libvips/cairo notices; include in `electron-builder.yml:files` |
| **G-3** | **Electron/Chromium attribution absent**: Electron ships Chromium+Node under their licenses (BSD-style + many sub-licenses). electron-builder's `electron-license` output not surfaced | 🟢 (no file) | HIGH | Run `electron-builder` license collection / vendor `ELECTRON_LICENSE` + Chromium AUTHORS/LICENSES at packaging |
| **G-4** | **No LICENSE file at repo root** (`package.json:license = "UNLICENSED"`) | 🟢 | Medium (fine while private; decision needed before distribution — user decision D-6.1) | Owner picks final license (options preserved: closed / MIT / GPL — see gpl-reuse-analysis §3) |
| **G-5** | `resources/icon.ico` provenance **unverified** | 🔴 | Medium | Confirm in-house authorship or document source+license |
| **G-6** | CI has **no dependency-license audit** (`npm ls`/license-checker) — matrix §7 claims one exists | `.github/workflows/ci.yml` (40 lines: typecheck/lint/build/test/secrets/local-AI scan only) 🟢 | Medium (process gap) | Add CI step: license census + fail on GPL/AGPL/unknown in prod deps (script exists conceptually in this doc's scan) |
| **G-7** | Local-AI ban scan checks only `package.json`, **not the transitive lockfile** | ci.yml grep pattern targets package.json 🟢 | Low | Extend scan to `package-lock.json` |
| **G-8** | No per-file/aggregate notice for the two OFL fonts inside any About UI | 🟢 (OFL files exist on disk — legal minimum met) | Low | Optional L6 UX improvement |

## 7. BT's own dependency stack (for the record — NOT Zenith dependencies)

BT's Python stack (PyQt GPL, ultralytics AGPL-optional, py7zr/pillow-jxl LGPL 🔴, etc.) is
recorded in `docs/layer-2/legal/BALLONSTRANSLATOR_LICENSE_ANALYSIS.md` §3 and is **irrelevant
to Zenith's obligations** — nothing from it enters our tree. It matters only as evidence for
the "don't copy from BT" rule (see `gpl-reuse-analysis.md` §6).

---
*Generated by P19-06 from the lockfile at b16d1f6. Re-run the census (§1) on every dependency
change; regeneration command preserved in phase-19 notes: node one-liner parsing
`package-lock.json` `packages[].license`.*
