# PRE-LAYER-3 — PHASE 01: Repository Acquisition & Immutable Baseline
**Status: PASSED** | Date: 2026-11-01 | Branch: `pre-layer-3/full-hardening` | Base: `a12ae17`

## الملخص التنفيذي (Arabic Executive Summary)
تم تنزيل المستودع الخاص `moussa12345678/Ai-agents-talk` تنزيلاً أصلياً كاملاً عبر PAT (بدون كتابة التوكن في أي ملف أو Remote URL أو Logs). التحقق المستقل بواسطة 10 وكلاء حقيقيين متوازيين أثبت: سلامة Git الكاملة (fsck نظيف)، اكتمال الدمج (شجرة main مطابقة تماماً لرأس فرع الطبقة الثانية)، وعدم فقدان أي ملف. سُجّل Baseline ثابت عبر التاغ `pre-layer-3/baseline-input`. في المقابل اكتشف الوكلاء **عيوباً جوهرية** يجب إصلاحها في مرحلة PHASE 20: مسار استيراد الصور غير موصول بالواجهة، 6 محركات Layer-2 غير موصولة بالـ IPC/UI، و"تكامل OpenRouter" موجود بصورة عامة فقط (openai-compat) دون أي تكامل مخصص (لا /models، لا Capability Detection، لا Streaming، لا Fallback بين المزودين).

## 1. Acquisition Facts (verified)
| Item | Value | Evidence |
|---|---|---|
| Repo | moussa12345678/Ai-agents-talk (private) | GitHub API HTTP 200 |
| Default branch | main @ `a12ae179f55d7a177aa5ec2e0bb62e688fe2a47d` | fresh clone |
| PR #1 | MERGED (GitHub `merged_at` 2026-11-01T09:31:52Z; merge commit author date 09:31:52 +0100), merge commit `a12ae17`, head `bcebb5e`, 5 commits, 42 files, +4330/−5 | GitHub API + git object |
| Tag `layer-1/baseline` | → `23ece58`, tree byte-identical to `61cddbd` (`3ce938e`) | git rev-parse |
| Tag `pre-layer-3/baseline-input` | → `a12ae17` (NEW, pushed, immutable reference) | git tag/push |
| Branches | main, comms (data-only orphan, "never merge"), layer-2/independent-audit | git branch -a |
| Merge completeness | `a12ae17^{tree}` == `bcebb5e^{tree}` == `f9da5c6` — PR content 100% in main | git rev-parse |
| Integrity | `git fsck --full` clean; 145 tracked files; 0 empty; 0 >1MB; no submodules/LFS | P01-01 |
| No secrets in history | full-history `git log --all -p` scan (all 18 commits: 12 main-line + 6 comms): clean | P01-07 |
| Old local clone | 0 unpushed commits; 145 dirty files are **mode-bit only (644→755)**, zero content changes | verified |

## 2. The 5 Deletions in PR #1 (explained)
1 line in `scripts/windows-smoke-test.ps1` (UTF-8 BOM fix, commit 2baf498), 2 lines in `src/main/services/ai/providers/openaiCompat.ts`, 2 lines in `tests/unit/schema-mirror.test.ts` (CRLF fix, commit e1aa8cf). No file deletions anywhere in history.

## 3. Ten-Agent Independent Verification (P01-01 … P01-10)
| Agent | Verdict | Key findings |
|---|---|---|
| P01-01 Forensics | PASS | Acquisition bit-identical, tags verified, merge sane, no file loss |
| P01-02 Architecture | PASS w/ defects | Clean layering; **ImportService NOT wired to IPC** (ipc.ts:11,446); **6 L2 engines orphaned** (textOps, maskOps, regionOps, contextEngine, inpaintPolicy, effects); 2 dead IPC channels (projectRestore, fontsDir) |
| P01-03 BallonsTranslator | PASS | Clean-room claim substantiated at first pass; BT pinned @7fe9979 v1.5.20 matches reference clone; citation drift to re-verify in P15 |
| P01-04 KŌMA/Koharu | PASS w/ defects | No copied code, attribution present; **501 classified retryable** (errors.ts:56); snapshot integrity weaker than koharu (JSON.parse only) |
| P01-05 Arabic RTL | PASS w/ defects | HB shaping + bidi-lite in main process; **renderer canvas uses DOM/Chromium shaping — WYSIWYG divergence**; NotoSansArabic never loaded (Naskh hardcoded fallback); PropertiesPanel fonts cosmetic; no Kashida; bidi-lite missing AN/EN classes |
| P01-06 Cloud AI | PASS w/ defects | **No OpenRouter-specific integration** (generic openai-compat; no openrouter.ai URL, no /models, no capability probe, no streaming, no cross-provider fallback); gpt-4o-mini + api.openai.com defaults; keys/vault/budget/usage well implemented |
| P01-07 Security | PASS w/ defects | No secrets; Electron posture strong; **exportRun `startsWith` prefix-bypass** (ipc.ts:388); restore() no archive limits (latent, unexposed); no root LICENSE (deferred) |
| P01-08 Functional QA | PASS | Headless replay feasible; zero tests import electron; CI node24 ubuntu + Windows build workflow; old clone node_modules reuse-safe (identical lockfile) |
| P01-09 Adversarial | PASS w/ defects | **Zero coverage of ipc.ts/preload.ts/main.ts bridge**; UI tests run against hand-rolled fake `window.zenith` (drift risk); cloud AI tested only via fetch stubs; obfuscated assertion gateway.test.ts:172; static count 176 by its method |
| P01-10 Regression | PASS | Static count **177 exactly** (127 unit + 47 integration + 3 UI, it.each expanded ×14); 88+89=177 ✓; 80/80 @1b7e64e ✓; 88/88 @61cddbd ✓; no skips/todos |

**Open question (→ Phase 04 live replay):** P01-09 static method yields 176, P01-10 yields 177 (bidi file counted 8 vs 9). The live vitest run is the authoritative resolver.

## 4. Defect Candidates Registered (→ Phase 20 registry)
See `../DEFECT_REGISTRY.md` (seeded with PL3-001…PL3-015 from these findings).

## 5. Acceptance Gate
- [x] Authentic download via PAT (token stored `~/.zenith-secrets`-style location outside repo, never in files/remote/logs)
- [x] Repository identity verified (API + clone)
- [x] All branches/tags/PR/commits audited (12 commits, 3 branches, 2 tags, 1 PR)
- [x] Immutable baseline created and pushed (`pre-layer-3/baseline-input`)
- [x] Working branch created (`pre-layer-3/full-hardening` from main)
- [x] 10 real parallel subagents executed (agent IDs logged in commit)
- [x] No code modified before baseline (report-only phase)

**GATE: PASSED — proceed to PHASE 02.**
