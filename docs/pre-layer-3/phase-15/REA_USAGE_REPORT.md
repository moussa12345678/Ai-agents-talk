# REA Usage Report — PHASE 15 (BallonsTranslator Source-Level Forensics)
Agent: P15-09 | Date: 2026-11-01 | Per user rule §7 (use REA only where it actually helps; document version/command/result/limitations; never claim REA is necessary when plain static analysis suffices).

## 0. What "REA" is here
- `/home/z/my-project/reference/rea` **DOES NOT EXIST** (verified: `test -d` → no; reference/ contains only BallonsTranslator, koharu, koma-studio).
- REA is the npm CLI **`rea-agents@6.8.0`** (`rea@6.8.0`, repo morluto/rea per Layer-2 evidence), invoked via `npx`. Confirmed Layer-2 precedent: `docs/layer-2/research/REA_USAGE_REPORT.md`.
- Capability surface (from `rea --help`, ~150 commands): JS/Electron app reconstruction, web bundles, Android APK, Apple/Unity/WASM/binary (needs Ghidra/Hopper/IDA/Rizin providers), Frida/GDB runtime instrumentation, plus `inspect-python-pyc`.

## 1. Commands actually run (read-only, cwd /tmp/rea-p15)
| # | Command | Duration | Result |
|---|---|---|---|
| 1 | `npx -y rea-agents@6.8.0 --help` | ~2s | Full command list. Only Python capability = `inspect-python-pyc` (CPython 3.7–3.13 **.pyc bytecode only**; no .py source/AST support). |
| 2 | `npx -y rea-agents@6.8.0 doctor` | ~2s | `healthy: false` — Hopper/Ghidra/IDA/jadx/Kuna all `missing_analysis_engine` (deliberately not installed; not needed for a Python source audit). |
| 3 | `npx -y rea-agents@6.8.0 inspect-desktop-application /home/z/my-project/reference/BallonsTranslator --detail summary --evidence_output /tmp/rea-p15/bt-desktop-evidence.json` | 2.55s | Examined 673 entries, probed 611 files, read 38,343 B → **candidates: 0, components: 0, next_probes: 0**. Evidence bundle 363,995 B. Useless for a Python source tree (targets packaged runtimes like Electron/Unity). |
| 4 | `npx -y rea-agents@6.8.0 import-reference-source /home/z/my-project/reference/BallonsTranslator --detail summary --outline-depth 2 --format json` | 2.6s | 6,824 tokens / 26.8 KB. Languages: Python, CSS, JSON, JSX, Markdown, SVG, Shell, TOML, Text, TypeScript, YAML. Manifests: pyproject.toml, requirements.txt. 626 entries / 581 files / 45 dirs; 11 parse failures (count only); 2 exclusions (.git/, alphabet-all-*). **relationship_count: 0** — no Python import/call graph. Git head pinned: 7fe9979f. |

Reference repo untouched (read-only probes; REA read 38 KB max). Artifacts copied to: /home/z/my-project/download/zenith-phase15-rea/ (rea_help_full.txt, bt-desktop-evidence.json, bt-refsource.json).

## 2. Per-task verdict (Phase-15)
| Phase-15 task | Verdict | Why |
|---|---|---|
| Source inventory | **REA-REDUNDANT** | `import-reference-source` gives language classification + SHA-256 inventory + git-head pin (minor unique integrity value); plain `find`/AST inventory by siblings is deeper. |
| AST census (classes/functions/LOC) | **REA-INCAPABLE** | REA parses only compiled .pyc; repo has 374 .py, 0 .pyc. Plain `ast` is the only valid approach. |
| Call graph | **REA-INCAPABLE** | `relationship_count: 0`; REA's graph tooling (`analyze-javascript-application`, `trace-javascript-semantics`) is JS-only. Plain AST call census stands. |
| UI deep-dive (PyQt/text engine) | **REA-INCAPABLE** | No Python semantic analysis. |
| Data deep-dive (config/project/JSON) | **REA-INCAPABLE** | No Python semantics; `inspect-sqlite-database` irrelevant (BT data layer is JSON/project files). |
| Detection deep-dive (YOLO/CTD/ONNX) | **REA-INCAPABLE** | REA binary tooling targets Mach-O/ELF/APK, not ONNX models. |
| Translation deep-dive (translators/LLM) | **REA-INCAPABLE** | Python source only; REA web-capture tools need a running app. |
| Inpaint deep-dive (LaMa/mask) | **REA-INCAPABLE** | Same. |

## 3. User checklist coverage
**Python list:** AST → COVERED-BY plain `ast` (siblings). Import graph → COVERED-BY plain AST scans. Call graph → COVERED-BY plain AST best-effort census. Static analysis → COVERED-BY plain tools (REA added only inventory fingerprint). Runtime instrumentation → NOT-COVERED (BT is GUI-only; headless sandbox cannot launch it; REA Frida/GDB would need a live process). Function coverage → NOT-COVERED (no BT test harness; out of static-forensics scope). Dependency mapping → COVERED-BY plain tools (pyproject/requirements); REA confirmed same manifests (redundant).
**Electron list:** ASAR analysis → not applicable to BT (Python app); for zenith, REA `analyze-javascript-application` already used in Layer 2 (preload.cjs complete; main.cjs/renderer.js timed out on 2CPU/4GB — documented there). Module mapping → same Layer-2 partial status.

## 4. Conclusion
For Phase 15, **REA is not needed and cannot add analytic depth**: BallonsTranslator is a Python/PyQt source tree and REA 6.8.0 has no Python source/AST/call-graph analyzer. Plain-Python-AST approach by sibling agents is the correct and sufficient method. REA's honest contributions this phase: (a) versioned confirmation `rea-agents@6.8.0` runs; (b) one integrity inventory (SHA-256 + git head + language census) usable as provenance evidence if desired. No fabricated claims.
