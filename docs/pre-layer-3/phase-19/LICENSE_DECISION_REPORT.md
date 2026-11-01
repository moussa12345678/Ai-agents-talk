# PRE-LAYER-3 — PHASE 19: BallonsTranslator License & Reuse Decision
**Status: PASSED (decision documented; required legal docs delivered)** | Agents: P19-01 … P19-10 | Deliverables: legal/gpl-reuse-analysis.md, legal/third-party-license-inventory.md, legal/reuse-strategy.md, legal/license-matrix-errata.md (507 lines total)

## الملخص التنفيذي
الحقيقة القانونية الموثقة: **BallonsTranslator = GPL-3.0-or-later** (LICENSE قياسي + pyproject؛ YOLOv5 المدمج GPL-3.0 وليس AGPL؛ ultralytics اختياري عند الطلب). **القرار: الاستمرار في Option B (Clean-Room)** — لأن مستقبل التوزيع غير محدد، وB وحده يحفظ كل الخيارات (بما فيها التجاري المغلق)، بينما A (النسخ المباشر) قانونياً مجاني للاستخدام الخاص فقط لكنه يقفل التوزيع المغلق نهائياً. **نتيجة التدقيق العميق المطمئنة**: صفر كود GPL في Zenith — قائمة إعادة الكتابة **فارغة** عدى بند تجميلي واحد (estimateTokens يشبه BT fallback_token_count بنيوياً لكنه قاعدة صناعية قياسية). مستندات البحث ضمن حدود الاقتباس المشروعة. **اكتشاف حاجز توزيعي جديد**: prebuilds الخاصة بـ Windows لـ sharp غير مثبتة → dist:win من لينكس سيشحن **ثنائيات لينكس** (عطل وظيفي + إخلال بتراخيص)؛ وTHIRD_PARTY_NOTICES غائب (حاجز توزيع، ليس ترفاً).

## 1. The Decision (P19-10, documented)
(i) **KEEP Clean-Room Option B** + cosmetic rewrite of `estimateTokens` (industry-standard heuristic echo, mitigated). (ii) License: stay private/UNLICENSEED NOW; choose **at-distribution** (all options open — zero GPL inside). (iii) Immediate actions: keep OFL shipping ✓ (verified); THIRD_PARTY_NOTICES at distribution (+ libvips **LGPL-3.0** — correcting L1's "LGPL-2.1" erratum); fix PL3-172 win32 prebuilds. (iv) **Never copy BT code even for glyph masks** — v1 prototype (IoU 0.866) built from existing Zenith primitives; BT masks used as ground-truth comparison only (permitted). (v) USER DECISIONS pending (intentionally not ours): distribution intent (closed/MIT/GPL), code-signing, public-repo.
Option C (quarantined GPL subprocess bridge — user-installed BT, arm's-length IPC) documented as a legal hybrid for harvesting BT quality without foreclosure.

## 2. Clean-Room Independence Verdicts (P19-02 + P19-04 deep scan)
| Engine | Verdict | Key evidence |
|---|---|---|
| textOps | CLEAN | Different regex machinery (JS + \p{L}\p{N} vs re.escape+\b — BT's own whole-word bug absent); different undo model |
| maskOps | CONCEPT-ONLY | Hand-rolled scanline+Euclid-RGB vs cv2 per-channel; morph separable vs cv2; only shared: threshold 10 (a parameter; BT's adaptive 7/10 NOT copied) |
| regionOps | CONCEPT-ONLY | BT sort_regions NOT implemented at all (PL3-169!); association argmax different; constant 0.4 flagged+documented |
| contextEngine | CONCEPT-ONLY + 1 echo | Arabic prompts independently worded; ⚠ estimateTokens ≈ BT fallback_token_count (structural twin; industry-standard rule) → cosmetic rewrite; lowWaterRatio rename |
| effects | CLEAN | Relative units/polar/multi-stop (BT) vs px/hex/2-stop/fixed-order (Zenith); no shared constants |
| inpaintPolicy | CLEAN | Budget/tiling constants grep-absent from BT; 1800/160 provenance = KŌMA (MIT/Apache) not BT |
Comment-translation scan: **0 pairs** ≥60% semantic overlap (381 Arabic vs 2903 BT comments). Constant tables: no accumulated match. Docs: quotes within norms (one 11-line pseudocode at boundary — trim optional). **Required-rewrite list: EMPTY (1 cosmetic).**

## 3. License Inventory Highlights (P19-03, 527 lockfile packages censused)
**Zero GPL/AGPL dependencies.** Shipped set = 52 packages: MIT/Apache/0BSD (notices needed at distribution) + sharp (Apache JS) + **@img/sharp-libvips LGPL-3.0-or-later** (NOT 2.1 — L1 matrix erratum E-1; includes MPL-1.1 cairo + 6 LGPLv3 companions; dynamic linking OK; README table = the notice) + better-sqlite3 (MIT + public-domain SQLite) + harfbuzzjs (MIT) + electron (MIT + Chromium auto-notices) + OFL fonts (**verified shipping**: OFL-Naskh.txt/OFL-Sans.txt in resources, packaged ✓).
8-item gap list (notices file, LGPL texts, win32 prebuilds, icon provenance...) + 8 errata to L1 matrix (incl. E-3: L1 claimed a CI license-check that doesn't exist).

## 4. KŌMA/Koharu Attribution (P19-07)
8-row compliance table: all credits ACCURATE (5/5 L1 spot-checks verified); minor fixes: consolidate the dead-code/duplicate classifier credit (PL3-011 tie-in); soften "adopted literally" for SecretVault (Zenith is stricter); stale KOHARU_AUDIT claim ("same strict-JSON contract" — reality diverges, tracked PL3-152). MIT obligations untriggered while private.

## 5. Font Compliance (P19-08)
OFL-1.1 verified via fontTools name tables; **no Reserved Font Name declared** but "Noto" trademark → never rename; subsetting trap documented (OFL FAQ: subset = modification → cannot use "Noto"); Phase-20 font additions checklist (Sans JP, Amiri/Cairo/Tajawal — all OFL).

## 6. Distribution Readiness (P19-09 — the 10-step checklist)
1) clean-room sign-off (DONE this phase) → 2) owner license decision → 3) THIRD_PARTY_NOTICES.md → 4) legal files in electron-builder → 5) purge comms+GC (pre-public) → 6) fix fail-open scan → 7) privacy mitigations → 8) EULA (commercial) → 9) NSIS build+verify → 10) short-quote policy enforcement.

## 7. Legal-Position Statement (P19-10, verbatim — engineering analysis, NOT legal advice)
"Zenith contains no BT code, quotes, or GPL/AGPL dependencies; BT was studied behaviorally only, and the closest structural echo (token heuristic) uses an industry-standard idea slated for cosmetic rewrite. Current posture supports any future license, including closed-source. Risk is not zero — clean-room discipline relies on process honesty — so the rewrite list, no-BT-code rule, and at-distribution license gate must remain enforced."

**GATE: PASSED — proceed to PHASE 20 (Master Defect Triage & Surgical Repair).**
