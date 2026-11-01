# PRE-LAYER-3 — PHASE 12: Export & Visual Integrity Audit
**Status: PASSED (export subsystem: 6.5/10)** | Agents: P12-01 … P12-10 (independent PSD parsing ACHIEVED: psd-tools + custom byte-parser + custom PackBits decoder; poppler/qpdf/gs for PDF)

## الملخص التنفيذي
أول تحقق مستقل حقيقي في المشروع: فُحص PSD بثلاث طرق مستقلة عن ag-psd (بما فيها محلل بايتات مكتوب خصيصاً) — **البنية سليمة** (الأسماء العربية عبر luni، الترتيب، الإحداثيات، ألفا، نقطية النص bit-exact). لكن نفس التحقق كشف **عيب HIGH موثق بالدليل**: **المركّب المفلطح داخل PSD أسود 100%** (كل صفوف RLE أصفار — psd.imageData لا يُمرَّر أبداً؛ حتى ملف الأدلة المرفق في المستودع أسود!). كذلك: **تصدير متعدد الفصول يمسح ملفات بعضها** (ترقيم عام لكن الترتيب لكل فصل!)، PDF نصعه **صور نقطية فقط** (لا تحديد/بحث/نسخ)، JPG يفلطح الشفافية إلى **أسود** ويحرق الأحمر (4:2:0)، و**3000 طبقة نص = قتل العملية بالذاكرة** (Promise.all غير محدود). الإخلاص الهندسي لكل طبقة ممتاز (Δ≤3px عبر كل الصيغ) — الوعد البصري يكسره: انتقال النص (region-bbox)، تناقض z-order بين 4 ترتيبات، والأسود المركّب.

## 1. Independent-Verification Achievements (a first for this repo)
PSD: psd-tools 1.26 (Python) + custom 130-line header/layer-records parser + custom PackBits RLE decoder — all 3 agree. PDF: pdftotext/pdffonts/pdfinfo/pdftoppm/pdfimages/qpdf/Ghostscript. CBZ/ZIP: `unzip -l/-t` + python zipfile. PNG/JPG: sharp raw pixel forensics + SOF/DQT marker parsing.

## 2. New Defects
| ID | Sev | Defect |
|---|---|---|
| PL3-140 | HIGH | **PSD composite 100% BLACK** (all-zero RLE; psd.imageData never passed → ag-psd zero-fills; the SHIPPED evidence PSD in docs/reports/evidence/ is black too!). Fix proven live: `psd.imageData = await composite(spec)` works. Thumbnails/previews/third-party readers show black; Photoshop re-renders layers so it opens "fine". |
| PL3-141 | MED | PSD >30000px → uncaught throw (webtoon-tall pages); no PSB; no ICC profile; no ResolutionInfo; text layers rasterized only (kind=pixel — not Photoshop-editable; ag-psd text capability unused); 3× redundant metadata() per page; production readPsd verify = +28% time/RSS. |
| PL3-142 | HIGH | **Multi-chapter export collision**: page order is per-chapter (importService:174) but export numbers `order+1` across ALL chapters → ch2's 0001.png OVERWRITES ch1's (runtime-proven: 2 same-order pages → one file). |
| PL3-143 | MED | JPG: quality 92 hardcoded, 4:2:0 chroma → ~35% red desaturation on red text (PSNR 29.4dB), ink shrink 1-2px; **transparent → BLACK flatten** (no white matte; CBZ too, since it wraps JPGs); zero user options (no quality/DPI/scale/subsampling). |
| PL3-144 | MED | PDF: text raster-only (zero Tj/TJ, no fonts — not selectable/searchable/copyable, zero accessibility); pixelated at zoom; producer leaks "pdf-lib"; 0-page export → silent 1-page blank A4; px=pt (no DPI; 15000px page > Acrobat 14400pt limit); no sort guard in exportPages. |
| PL3-145 | HIGH | Export adversarial: **3k text layers/page → SIGKILL** (unbounded Promise.all, ~0.7MB/layer, 1k=1.7GB RSS); duplicate page order → silent loss (PNG overwrite + CBZ object-key collision); **format:'exe' → 0 files + 'completed' row + success toast (false success)**; symlink+traversal escape 5/5 past startsWith guard; no zip64 in fflate writer (>4GB silently corrupts); locked-only regions exported unfiltered. |
| PL3-146 | MED | CBZ deflate-on-JPEG (measured: larger AND slower than store); silent clobber of existing outputs; archive entry order = input order (unsorted); PSD +276MB/page retained never freed; concurrent same-dir exports both "succeed" (loser clobbered); same-ms job IDs UNIQUE-fail after files written. |
| PL3-147 | INFO | **PL3-099 RE-SCOPED (magnitude refuted)**: real ink descent = 0.26em (not 0.31em); at lh1.6 overflow impossible; at lh1.1 only +1.2px. Mechanism (autofit ignores ink extents) still real; registry corrected. |
| PL3-148 | INFO | Fidelity verdict (user's question "does export match editor?"): per-layer geometry/alignment = YES (Δ≤3px, RTL flush-right 2px, autofit faithful 36→35); composite promise = NO (region-teleport Δx+151/Δy+300 [PL3-101 proven at scale], z-order contradicts LayersPanel [4 orderings], PSD preview black, CBZ black-bg). PNG↔PDF pixel diff mean 0.46/255. |
| PL3-149 | INFO | BT parity: BT = WYSIWYG by construction (QGraphicsScene.render same engine as preview); saves 4 artifacts/page (imgtrans JSON incl. FULL effects + masks + text_alpha_mask, mask/, inpainted/, result/) + DOCX/TXT/MD + PS-bridge; quality controls exposed (webp lossless >100, jxl effort). BT users miss in Zenith: webp/jxl/bmp out + quality, mask sidecars, effects persistence, DOCX/TXT, WYSIWYG. Zenith superset: layered PSD/PDF/CBZ/ZIP. |
| PL3-150 | INFO | Perf budget: 800×600 pg = png 18ms/jpg 24/cbz 35/zip 45/psd 69/pdf 109 (sequential; 8-page parallel = 1.69× speedup). 3000×4000: pdf-flat 4816ms vs jpg-embed 56ms (**86× quick win**); PSD raw = W×H×4 exactly, working set 4-5×, 12000×20000 = OOM-killed (PL3-038 confirmed); 118 shape calls/region (autofit×wordwrap — optimization target); png lvl9 5× slower for 3× smaller. Ceilings (60s/4GB): pdf-flat ≈27pg @3k×4k. |

## 3. Verified-SOUND (honest positives)
PNG export: full fidelity (ink Δ2px, AA ramp 10→106→255, alpha preserved, zero metadata, 1:1 dims). PSD layers: names (luni Arabic intact), order bottom→top, bboxes, alpha −1 channels, opacity, bit-exact raster vs direct render. PDF: page images bit-exact vs PNG ground truth, linear scaling, no failure at 200 pages. CBZ/ZIP: standard zip, CRCs pass, 4-digit zero-padded (page2<page10 correct), no junk entries. Composite Δ≤3px per layer across ALL formats. 5/5 export tests green live.

## 4. Atomicity Spec (P12-06 — Phase-20 ready)
Per-run staging dir + manifest + per-file atomic rename commit + stale cleanup (manifest-diff) + 'running'→'failed'/'cancelled' rows with mapped errors + uuid ids + export:cancel channel + per-target mutex + position-based numbering.

**GATE: PASSED — proceed to PHASE 13.**
