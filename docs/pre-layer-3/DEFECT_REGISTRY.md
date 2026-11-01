# PRE-LAYER-3 — Central Defect Registry
Living document. Every defect requires: evidence, reproduction, root cause, surgical fix, regression test, before/after proof. Status lifecycle: OPEN → ROOT-CAUSED → FIXED → VERIFIED (or BLOCKED with reason).

## Severity Scale
CRITICAL (data loss/security/core function broken) · HIGH (major feature missing/broken vs claims) · MEDIUM (incorrect behavior, latent risk) · LOW (minor bug/hygiene) · INFO (documentation/policy)

---

## Registry

| ID | Sev | Module | Summary | Evidence | Found | Root Cause | Status |
|---|---|---|---|---|---|---|---|
| PL3-001 | HIGH | import | ImportService not wired to any IPC channel or renderer UI — no user-reachable image import path | ipc.ts:11,446 (import only re-exported); renderer has no import UI (P01-02) | P01 | TBD | OPEN |
| PL3-002 | HIGH | editor engines | 6 Layer-2 engines (textOps, maskOps, regionOps, contextEngine, inpaintPolicy, effects) are orphaned: never wired into IPC/agent/UI; L2 report presented them as delivered | P01-02 orphan scan (zero src importers) | P01 | TBD | OPEN |
| PL3-003 | HIGH | ai gateway | No OpenRouter-specific integration: generic openai-compat only; no /models discovery, no runtime capability detection, no streaming, no cross-provider fallback, no OpenRouter headers; defaults point to api.openai.com + gpt-4o-mini | providerRegistry.ts:27-36, openaiCompat.ts:23-31 (P01-06) | P01 | TBD | OPEN |
| PL3-004 | MEDIUM | renderer/editor | WYSIWYG divergence: renderer canvas text uses DOM/Chromium shaping+fonts while export uses HarfBuzz+bundle fonts — editor preview can differ from final output | EditorWorkspace.tsx:110-137 vs shaping.ts (P01-05) | P01 | TBD | OPEN |
| PL3-005 | MEDIUM | security/export | exportRun guard `req.targetDir.startsWith(projectsRoot)` — prefix bypass without separator/`..` normalization | ipc.ts:388 (P01-07) | P01 | TBD | OPEN |
| PL3-006 | MEDIUM | typesetting/bidi | bidi-lite lacks AN/EN classes, embedding controls (RLE/RLI/FSI/PDI), W4–W7; no UAX#9 conformance corpus | bidi.ts:12-111 (P01-05) | P01 | TBD | OPEN |
| PL3-007 | MEDIUM | security/restore | projectService.restore() has no archive size/entry limits (zip-bomb) and unvalidated zipFile path; latent (channel registered but not exposed in preload) | projectService.ts:510 (P01-07) | P01 | TBD | OPEN |
| PL3-008 | LOW | ai/errors | HTTP 501 classified retryable; KŌMA reference policy retries only 429/502/503/504 | errors.ts:56 (P01-04) | P01 | TBD | OPEN |
| PL3-009 | LOW | ipc | Dead IPC channels: projectRestore & fontsDir handled in main but not exposed in preload/ZenithApi | ipc.ts:202,442 (P01-02) | P01 | TBD | OPEN |
| PL3-010 | LOW | typesetting/fonts | Font fallback hardcoded to NotoNaskhArabic; NotoSansArabic bundled but never loaded; PropertiesPanel font list (Amiri/Cairo/Tajawal) cosmetic only | ipc.ts:154, runtime.ts:365, exportService.ts:82, PropertiesPanel.tsx:5 (P01-05) | P01 | TBD | OPEN |
| PL3-011 | LOW | ai/errors | Duplicate error classifiers: classifyHttpStatus (errors.ts:46) dead code vs private classify() in openaiCompat — drift risk | P01-06 | P01 | TBD | OPEN |
| PL3-012 | INFO | legal | No root LICENSE; package.json "UNLICENSEED" private — deliberate deferral, must be decided before any distribution | LICENSE_COMPATIBILITY_MATRIX.md §6.1 (P01-07) | P01 | TBD | OPEN (policy) |
| PL3-013 | INFO | security | CSP style-src 'unsafe-inline'; no setWindowOpenHandler/will-navigate guard | index.html:5, main.ts (P01-07) | P01 | TBD | OPEN |
| PL3-014 | INFO | tests | Static test-count discrepancy between two independent counters (176 vs 177); live run to resolve in Phase 04 | P01-09 vs P01-10 | P01 | TBD | OPEN |
| PL3-015 | INFO | repo hygiene | comms branch = 6 orphan swarm-bus commits (data-only, "never merge"); old local clone had 145 mode-bit-only dirty files (sandbox artifact) | git log origin/comms | P01 | n/a | DOCUMENTED |
| PL3-016 | HIGH | docs integrity | L2 final report overclaims: §12 "commands available to agent+IPC+tests" false (engines test-only); §6 "7 new Arabic agent commands" = parse-only regex; §16 "mask tools via existing IPC" false (no mask-write IPC) | L2_FINAL_REPORT §12/§6/§16 vs import graph (P02-05) | P02 | TBD | OPEN |
| PL3-017 | MEDIUM | agent | 7 new agent intents have NO executor: fall through to L1 stub returning "مخطط تنفيذه الكامل في الطبقة 2/5" | zenithAgent.ts:272-275 default branch (P02-05) | P02 | TBD | OPEN |
| PL3-018 | MEDIUM | multiple | L1-declared defects ALL still open: providerTest bypasses gateway (ipc.ts:329); OCR no dedupe (runtime.ts:249); usage store no eviction; backup >64MB silent skip (projectService.ts:496); hardcoded Arabic App.tsx:22; `any` lint warnings | P02-04 cross-check | P02 | TBD | OPEN |
| PL3-019 | LOW | CI | Secret scan: 3 prefixes only, misses .md/.env.example/.ps1/.sql/root; local-AI scan only exact quoted package names | ci.yml:27-40 (P02-06) | P02 | TBD | OPEN |
| PL3-020 | LOW | git hygiene | .gitignore missing `*.db`, `*.sqlite`, `*.sqlite3`, `*.tsbuildinfo` | P02-09 | P02 | TBD | OPEN |
| PL3-021 | INFO | packaging | NSIS installer never built — only win-unpacked dir; dist:win target not in workflow | P02-03/P02-06 | P02 | TBD | OPEN |
| PL3-022 | INFO | CI | No coverage threshold; eslint warnings pass CI (no --max-warnings=0) | P02-06 | P02 | TBD | OPEN |
| PL3-023 | INFO | CI | No BOM-regression guard (BOM was a real past defect) | P02-06 | P02 | TBD | OPEN |
| PL3-024 | INFO | docs/commits | Cosmetic overstatements: L1 gateway "8"→7, "104 files"→108; 4d09c8c mislabeled docs (contains fonts/CI); e2fa5e8 "agent shaper injection" unverifiable | P02-02/03/04 | P02 | n/a | DOCUMENTED |

---
*Updated by each phase. Phase 20 triages, root-causes and repairs; Phase 21 stress-tests fixes; Phase 22 validates independently.*
