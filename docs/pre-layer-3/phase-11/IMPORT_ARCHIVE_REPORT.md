# PRE-LAYER-3 — PHASE 11: Import & Archive Security Audit
**Status: PASSED (engine 7/10 · shippable UX 2/10 · overall 4/10)** | Agents: P11-01 … P11-10 (all runtime on real ImportService + crafted files)

## الملخص التنفيذي
حارس zip-slip **قوي فعلاً** (24 متجهاً هجومياً جديداً كُللت بلا أي تسريب مسار). لكن **القنبلة الأرشيفية لها سبب جذري أعمق من ترتيب الفحوص**: fflate يخصص buffer بحجم "المُعلن" في ZIP (كذباً) ويعيد subarray — القبعات تفحص طول الـview وليس الـbacking store → **أرشيف 11KB يمسك 4GB في الذاكرة**، وادعاء 4GB = RangeError غير ممسك، و3MB→3GB = OOM قتل العملية قبل أي فحص. كذلك: استيراد متزامن = **تلوث متقاطع 15/15** (نفس المجلد المؤقت)، وملفات غير zip (7z/PDF) = رمي خام غير ممسك. لا ادعاءات كاذبة عن الصيغ (7Z/PDF/PSD "قيد الدراسة" بصدق)، والتصدير **يفوق BT** (PSD/PDF/CBZ/ZIP). الفجوة الكبرى تبقى PL3-001: **المستخدم لا يستطيع استيراد صورة واحدة اليوم** — والمواصفة جاهزة كأول إنجاز للمرحلة 20.

## 1. Format Truth Table (declared vs actual, runtime-verified)
| Format | Declared | Runtime verdict |
|---|---|---|
| PNG (16-bit/interlaced/APNG) | yes | SUPPORTED-VERIFIED (animated→1 page) |
| JPEG (progressive/CMYK/EXIF) | yes | SUPPORTED-PARTIAL (EXIF dims stored un-rotated 60×40) |
| WEBP (lossy/lossless/animated) | yes | SUPPORTED-VERIFIED (animated behavior: CONFLICTING observations 1 vs 3 pages — P11-01/P11-08; resolve in P20) |
| ZIP store/deflate, CBZ | yes | SUPPORTED-VERIFIED (engine) — UNWIRED to UI |
| PDF / PSD / 7Z | "underStudy" only | REJECTED (honestly declared; .7z as archive = uncaught throw) |
| GIF/BMP/TIFF/AVIF/SVG | no | silently skipped (extension gate cosmetic — content-spoof imports if renamed .png) |
| docx/txt/md (BT has) | no | ABSENT (parity gap, documented) |

## 2. Security Findings
| ID | Sev | Finding |
|---|---|---|
| PL3-130 | HIGH | **Archive-bomb root cause**: fflate 0.8.3 unzipSync preallocates `new u8(declared_usize)` per entry, returns subarray views — caps check view length, not backing store. Measured: 11KB zip → 4002MB external RSS held; 4GB claim → uncaught RangeError; **2GB claim passes 100MB cap (buffer 2GB, view 64MB)**; 3MB→3GB = OOM SIGKILL before any guard; 400MB cap = compressed-size only; no cumulative-uncompressed cap (~400GB theoretical). Realistic manga CBZ 188MB → 635MB peak (OK); 2001×1MB → 2092MB burned then rejected (count check AFTER decompress — PL3-054 confirmed). |
| PL3-131 | MED | Non-zip archives (7z/PDF/PSD/corrupt zip) → raw uncaught `Error: invalid zip data` (no envelope, no filename); corrupt central-dir name → silent 0-imported-0-rejected. |
| PL3-132 | MED | basename >255 bytes → uncaught ENAMETOOLONG, whole import dies (0/2 good pages), tmp leaks (persisted). |
| PL3-133 | MED | Concurrent imports: fixed shared tmpDir `work/import-tmp` + index-based names → **cross-contamination 15/15** (chA stores 100% of chB's images; chB loses pages). |
| PL3-134 | MED | Lazy validation: metadata-only check at import → corrupt pixel bodies (999 garbage IDATs, truncated JPEG scan) import cleanly, throw LATER in pipeline (deferred failure at decode). fflate never verifies CRC. |
| PL3-135 | MED | EXIF-rotated JPEG stored un-rotated (display bite later); WEBP export absent (BT has); animated-webp flatten warning absent. |
| PL3-136 | LOW | Dedupe semantics: per-project cross-chapter dedupe BLOCKS legit reuse (same art in ch1+ch2 impossible); same-name-different-content → silent duplicate append; delete+re-import forgets hash + orphans originals; literal dup-name zip entries → last-wins silently (first content lost, zero report). |
| PL3-137 | LOW | Silent skips of undeclared extensions (zero user feedback); false missing-page detection ({1,2,10} → "missing 3-9"); Windows ADS names (`page.png:ads.png`) accepted; content-spoof via rename imports (extension gate cosmetic). |
| PL3-138 | INFO | importService.ts:2 comment claims "tested: PNG/JPG/JPEG/WEBP" but in-suite tests exercise PNG only (agent runtime-verified the rest OK — add real tests); import wiring spec READY (P11-09: dialog+token security+progress+cancel; effort M; FIRST Phase-20 deliverable). |
| PL3-139 | INFO | BT parity: Zenith EXPORT = strict superset (PSD/PDF/CBZ/ZIP vs BT png/jpg/webp/jxl); no .bmt format in BT (folder+JSON+mask dirs); Zenith corrupt-file handling MORE robust than BT (skip-continue vs 5-retry-dialog); gaps: folder-open mode (BT primary) unwired, BMP/JXL import, webp export, docx/txt/md round-trip. |

## 3. Verified-SOUND (honest positives)
Zip-slip: 24 new attack vectors ALL blocked (dot-segments, absolute/UNC/drive/backslash, reserved names, NUL, 1000× prefixes, overlong UTF-8 → U+FFFD containment, fullwidth/RTL/BOM → contained inside originals, 401-unit names); symlinks impossible (fflate pure in-memory, 0 fs calls); dimensions triple-guarded (sharp 16384² + 12000 cap + libpng); batch continues past failures; temp cleaned in finally; no path leaks in errors; no async-after-return; no handle leaks; no memory leak across 50-page/20-repeat imports (plateaus); DB opened once per import; 1.02× disk (no format conversion); natural ordering exact (page2<page10); 13/13 import tests green live; 12000px cap confirmed (144MP still accepted — PL3-038).

## 4. Resource Behavior (P11-05)
Import does NOT pixel-decode (metadata+sha256+copy only — 37ms/30MB for 12000×12000; "sharp decode" hypothesis REFUTED); no leak; staging in project dir (crash → 40 files residue; DB-insert failure → permanent invisible orphan copy); no cancel API; sync unzipSync froze event loop 1451ms (cancel couldn't be serviced anyway).

**GATE: PASSED — proceed to PHASE 12.**
