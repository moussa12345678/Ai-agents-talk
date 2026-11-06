# STAGE 04 — PHASE 04: FONT & LIBRARY LICENSE INVENTORY (LEGAL)

**Auditors:** P04-A10 (independent dependency audit, local node_modules evidence) + P04-A07 (web font
licensing research) + P03-A06 (Phase-03 font forensics). Branch `stage-4/arabic-rtl-typesetting @ ed02d36`.
App: proprietary (`private: true`, `UNLICENSED`), Windows desktop (Electron 45).

---

## 1. Runtime dependency licenses (evidence: `node_modules/<pkg>/package.json`, read locally)

| Dependency | Version | License | Proprietary-app safe |
|---|---|---|---|
| harfbuzzjs | 1.6.4 | MIT | ✅ |
| ag-psd | 34.1.0 | MIT | ✅ |
| better-sqlite3 | 13.0.3 | MIT | ✅ |
| fflate | 0.8.3 | MIT | ✅ |
| pdf-lib | 1.17.1 | MIT | ✅ |
| react / react-dom | 19.3.1 | MIT | ✅ |
| sharp | 0.35.5 | Apache-2.0 | ✅ (wrapper) — see §2 |
| zustand | 5.0.16 | MIT | ✅ |

**Dev-only isolation (verified):** `scripts/build.mjs` externalizes only `electron, better-sqlite3, sharp,
harfbuzzjs`; all other runtime deps are esbuild-bundled; no devDependency reaches the production bundle.
Copyleft sweep over all 395 top-level packages: **zero GPL/AGPL/SSPL**; runtime copyleft limited to §2;
`lightningcss` (MPL-2.0) is dev-only (vitest→vite chain).

## 2. sharp prebuilt binaries — LGPL cluster (the one obligation to discharge)

- `@img/sharp-libvips-linux-x64` / `@img/sharp-libvips-win32-x64` (1.3.4) = **LGPL-3.0-or-later**; companions
  LGPLv3: libvips, glib, **fribidi**, pango, librsvg, libheif, libexif, proxy-libintl; **cairo = MPL-1.1**;
  aom/freetetype/fontconfig/libpng = BSD/MIT/zlib. (Confirms Layer-2/P19 erratum E-1; no SVT-AV1.)
- LGPLv3 as **separate, unmodified, dynamically linked DLLs (asarUnpacked)** is distributable in a proprietary
  app **provided**: (1) LGPL-3.0 (and MPL-1.1) license texts ship, (2) user-replaceable-binary notice or at
  minimum prominent attribution, (3) no renaming/trimming of the binaries.
- **Known open blocker (G-2/E-5, unchanged): no `THIRD_PARTY_NOTICES.md` and no bundled LGPL/MPL texts.**
  Required before any distribution — enumerate: MIT set (§1), Apache-2.0 (sharp, Electron), LGPL-3.0-or-later +
  MPL-1.1 tables from `@img/sharp-libvips-*` README, OFL-1.1 fonts (§4).

## 3. Proposed Stage-4 additions — license verdicts

| Package | License | Verdict |
|---|---|---|
| bidi-js 1.1.0 (promote from transitive) | MIT (local node_modules) | ✅ approved |
| @cto.af/linebreak 5.0.0 | MIT (registry) | ✅ approved |
| linebreak 1.1.0 (fallback option) | MIT (registry) | ✅ approved |
| graphemer 1.4.0 (only if a non-Intl runtime appears) | MIT (registry) | ✅ approved, currently unnecessary |

## 4. Fonts

### 4.1 Currently bundled (verified compliant)
`resources/fonts/`: NotoNaskhArabic-VF.ttf (307,592 B) + NotoSansArabic-VF.ttf (844,676 B), both **SIL OFL 1.1**
("Copyright 2022 The Noto Project Authors"), with full OFL texts (`OFL-Naskh.txt`, `OFL-Sans.txt`) shipped
alongside; `electron-builder.yml` includes `resources/fonts/**/*`. OFL §2 explicitly permits bundling with any
software, including commercial. No RFN declared in either header. **Compliant as-is** (continue to never sell
fonts standalone; keep license texts next to files; unmodified files keep RFN obligations moot).


### 4.1-bis CJK fallback bundled in Phase 15 (verified compliant)
`resources/fonts/`: **NotoSansSC-Regular.ttf (10,595,936 B = 10.11 MiB), SIL OFL 1.1** ("Copyright 2014-2021
Adobe (https://www.adobe.com/), with Reserved Font Name 'Source'."), sha256
`4f06173a48466b1060724bf8490fcbef3883b706c04d19446b55f0e3982ce732` — byte-identical to the official system
OFL font (/usr/share/fonts/truetype/chinese/NotoSansSC-Regular.ttf; license verified from the binary's own
name tables, nameID 13 = SIL OFL 1.1). Full OFL text shipped alongside (`OFL-SC.txt`, 4,390 B — Adobe
copyright header from nameID 0 + OFL 1.1 body byte-identical to `OFL-Naskh.txt`); `electron-builder.yml`
includes `resources/fonts/**/*` (zero build changes). OFL §2 explicitly permits bundling with any software,
including commercial. **RFN "Source" IS declared — unlike the Arabic pair:** the unmodified file keeps RFN
obligations moot, but any subsetting/modification would oblige dropping the RFN and renaming (OFL §1/§2 +
FAQ) — the measured reason the full, unmodified 10.11 MiB file ships (open-manga corpus + no subsetting
toolchain; P15-B07/D05 decision under ADR-0017). Known declared limits: Hangul is not covered (declared tofu
pending a separate KR decision); Han renders in CN-style glyph forms (documented typographic deviation, not
tofu). **Compliant as-is** (continue to never sell fonts standalone; keep license text next to the file;
guard = `tests/unit/fonts-manifest.test.ts`).
### 4.2 Vision-document fonts — **BLOCKED (do not bundle)**
- **Felfel**: commercial Ruq'ah display face by Abdo Mohamed / foundry Boharat (boharat.com/felfel — live paid
  product page; also myfonts.com). Aggregator copies (arfonts.net) grant no rights. **Proprietary — excluded.**
- **Abdo Free**: freeware from Abdofonts.com (Abdu Samie Rajab Salem) with **no license text anywhere**;
  arfonts.net terms prohibit redistribution; abdofonts.com has no public terms. **Copyright-default applies —
  excluded absent written permission.**

### 4.3 Recommended Stage-4 bundle set (all OFL-1.1, all bundle-safe — Phase 10 input)
CJK fallback: Noto Sans SC bundled in Phase 15 (OFL, RFN "Source" — see §4.1-bis); JP/KR remain later.
1. Noto Naskh Arabic VF *(have — default dialogue)* · 2. Noto Sans Arabic VF *(have — modern dialogue)* ·
3. **Amiri** (aliftype/amiri; static ×4; narration + best-in-class tashkeel) · 4. **Cairo VF** ([slnt,wght] —
dialogue+SFX) · 5. **Tajawal** (statics; clean bubbles) · 6. **Noto Kufi Arabic VF** (titles/SFX) ·
7. **El Messiri VF** (flavored titles) · 8. **Lalezar** (display SFX).
Excluded as redundant/risky: IBM Plex Sans Arabic (RFN, statics), Scheherazade New/Lateef (RFN; Amiri covers),
Nastaliq Urdu (Urdu-only), Mada/Almarai/Changa/Reem Kufi. CJK fallback later: Noto Sans SC/JP (OFL, RFN "Source").
OFL closed-source embedding duties (already satisfied by repo pattern): ship per-family copyright + full OFL
text; no standalone sale; if ever subsetting/renaming → drop RFN names per OFL FAQ.

## 5. Clean-room status (reference projects)

| Project | License | Zenith rule |
|---|---|---|
| BallonsTranslator | GPL-3.0-or-later | **Behavioral study only — zero code copied** (Layer-2/P19 verdict re-verified; upstream frozen at audit pin 7fe9979) |
| Koharu | MIT OR Apache-2.0 | Legally copyable; project ADR-0001 decision: reimplement patterns in TypeScript, no code copying |
| KŌMA Studio | MIT | Legally copyable with notice; same no-copy policy applies |

## 6. Verdict (NFR-T4-006)

**COMPLIANT-CONDITIONAL.** All code dependencies are permissive (MIT/Apache-2.0) except the known sharp
LGPLv3 prebuild cluster, which is distributable under §2 conditions. Fonts are OFL-clean. No GPL code is
bundled or copied anywhere; clean-room discipline intact. **The single mandatory action before any
distribution: ship `THIRD_PARTY_NOTICES.md` + LGPL-3.0/MPL-1.1 texts for the sharp prebuilds** (Phase 10/22
checklist item). Felfel and Abdo Free remain legally blocked — the recommended OFL set in §4.3 replaces them
without functional loss.
