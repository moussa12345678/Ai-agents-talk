# STAGE 06 — BASELINE (repository + tests)

- **Base**: `main @ 2d3113f` (Merge pull request #5 — Stage-5 PASSED WITH DOCUMENTED LIMITATIONS, all four runner runs green on `98e358f`). Branch: `stage-6/autonomous-agent-quality-loop` (cut 2026-11-14, tree clean, `core.fileMode=false` per session-15 documented churn fix).
- **Entry battery (measured at opening, not inherited)**: dual tsc **0/0** · eslint **0 errors / 213 warnings (exact inherited baseline)** · build ✓ · full suite **173 files / 2661 passed + 1 inherited skip** — bitwise-identical counts to the stage-5 closure record (ADR-0025 §البرهان).
- **Inherited floors (must stay green every phase)**: originals-invariant 30 · golden corpus 6 (bitwise) · functional regression 14 · D8 dual-runner gate on every landing.
- **Owner's standing orders in force**: PAT stays on the remote URL (never in tracked files — verified `git grep` zero hits) · audit protocol ≥6 waves × ≥4 merciless subagents during inspections/tests on everything the main agent builds.
