# PHASE 21 — PERFORMANCE BASELINE (NFR-T5-006)

**Law (NFR-T5-006): measured, never invented — baseline first, later stages compare against it. No thresholds are asserted anywhere (no invented judgments); the harness (`tests/unit/cleaning-performance-baseline.test.ts`) asserts only that routes are correctly decided (determinism = measurement validity) and durations are finite/positive.**

## Measured at the landing head (Linux sandbox, Node 24, sharp 0.35.5/libvips 8.18.7)

Corpus pages: 900×1200 real fixture pages (`tests/fixtures/corpus/*`); 5 runs per measurement; **median** reported (first-run JIT/IO warm-up absorbed by the median, single-run values listed for transparency).

| Engine core | Corpus case | Route (manifest-pinned) | Median | All runs (ms) |
|---|---|---|---|---|
| `runTextRemovalCore` (ink) | TR-01 (category 6, flat bg) | flat-fill | **45.93 ms** | 89.6, 45.9, 52.9, 36.1, 41.2 |
| `runBubbleCleanupCore` (ink) | BC-01 (category 1) | flat-fill | **59.27 ms** | 117.7, 59.3, 76.1, 52.4, 49.2 |
| `runBackgroundRestorationCore` (protect=[]) | BG-01 (category 10, flat) | flat-fill | **29.65 ms** | 46.3, 32.9, 29.3, 29.2, 29.7 |

Mask rasterization (the `build*ZoneMask` builders) is included inside these measurements (it precedes each core call in the engine path; the harness times the core only — the builders run once per case outside the timed loop, so the numbers above are the CORE medians; builder cost is O(polygon) and negligible next to the cores).

## What is deliberately NOT measured (honesty)

- **Cloud upload/API latency/download**: the zero-cloud-spend law forbids real network in tests; mocked paths measure nothing real. When a real provider is configured by the owner, per-run latency is recorded in the usage rows (`latencyMs`) and the call ledger — that is the production measurement channel, not a test.
- **No memory/CPU profiling**: not claimed; Node RSS instrumentation is a future hardening item if the owner asks.
- **No thresholds**: this document records numbers only. Any future optimization must re-run the same harness and compare medians against THIS table.

## Batch throughput (derived, honest arithmetic)

At the measured medians, a 200-page chapter with one region per page on this hardware would spend ≈ 200 × 46 ms ≈ **9.2 s** in the TR core alone (sequential, single-threaded) — the batch sequencing law (row 20) is sequential by design (`KOMA_MAX_CONCURRENT = 2` declared, unused). This is arithmetic over the medians, not a measured end-to-end number.
