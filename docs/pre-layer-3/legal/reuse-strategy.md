# Reuse Strategy — BT-Derived Modules in Zenith
**Phase 19 / P19-06 | Zenith repo @ b16d1f6 | Governs every current and future port of BallonsTranslator (BT) functionality**

> **DISCLAIMER — ENGINEERING ANALYSIS, NOT LEGAL ADVICE.** This strategy exists to keep the
> product's licensing options open and honest. It is process documentation, not a legal
> opinion; final distribution/licensing decisions rest with the project owner (and counsel
> before commercial release). Unverifiable claims are flagged 🔴.

## 1. Standing decision (from Phase 13 gate, re-confirmed Phase 19)

**OPTION B — Clean-Room Behavioral Reimplementation, applied per module in a hybrid pattern:**
no BT code, comments, identifiers, or prompt wording ever enter `src/`, `tests/`, `scripts/`
or shipped assets. Behavioral specifications (docs/layer-2/research + docs/pre-layer-3/ballons)
are the *only* interface between "what BT does" and "what Zenith builds."

Four allowed approaches (vocabulary used in the table below):

- **CLEAN-ROOM** — behavioral spec → independent TS implementation (spec written by analysis
  agents; implementer works from spec only).
- **CONCEPT-REF** — BT used as concept/UX reference only; no line-level spec needed.
- **CLOUD-REPLACE** — BT's local-AI function replaced by a cloud provider via the Zenith
  gateway (policy ADR-0002); BT supplies behavioral targets (latency, batching, contract
  shape) but no model code.
- **EXISTS/NEW** — Zenith already had it (Layer 1) or it's a deliberate Zenith addition/gap-fill.

## 2. Per-module strategy table

Independence status: 🟢 = audited this phase (identifier/prompt spot-checks, see
gpl-reuse-analysis §5) / 🟡 = spec-audit only (no full similarity scan yet) / 🔴 = not verified.
Residual risk = licensing risk remaining *after* the approach is followed.

| Module (BT origin, evidence) | Approach | Independence status | Evidence | Residual risk |
|---|---|---|---|---|
| Region/text-block data model (BT `textblock.py:108+`) | CLEAN-ROOM (extends Zenith L1 model) | 🟢 | `src/shared/domain/types.ts`, `ballon.ts` — Zenith field names/structure; header asserts independence; no identifier overlap | Very low — data shapes are functional |
| Text effects on shaped glyphs (BT `renderer.py`, `glyph.py`) | CLEAN-ROOM | 🟢 | `src/main/services/typesetting/effects.ts` — built on Zenith's HarfBuzz pipeline; effects vocabulary (stroke/shadow/glow…) is generic industry terms | Low; keep effect parameter *names* generic |
| Rich text / spacing / alignment incl. RTL | CLEAN-ROOM + EXISTS | 🟢 | `typesetting/{shaping,layout,bidi}.ts` (L1); Arabic-first, BT has no custom RTL code (Qt-provided) — P15 finding | Very low |
| Undo stacks (text + raster), command pattern | EXISTS + CLEAN-ROOM | 🟢 | `src/shared/editor/commandStack.ts` (L1) + P16 raster ops | Very low — command/undo is a standard pattern |
| Project persistence (BT `proj_imgtrans.py` JSON+docx) | EXISTS + CLEAN-ROOM | 🟢 | SQLite schema (L1) + P15 text/JSON import/export; atomic-save regression PL3-084 tracked | Very low |
| Mask brush / wand / shapes / non-AI bubble fill (BT `check_need_inpaint` flat-fill) | CLEAN-ROOM | 🟢 | `src/main/services/editor/maskOps.ts` — behavioral constant 10 (uniform branch) documented in comment as spec citation; adaptive-7 branch registered as Phase-18 parity item | Low — numeric thresholds are unprotectable facts; **the research doc containing the verbatim excerpt is handled per gpl-reuse-analysis §4** |
| Inpainting (BT LaMa/AOT/FLUX/PatchMatch) | **CLOUD-REPLACE** | 🟢 (nothing ported) | `src/main/services/ai/inpaintPolicy.ts` + gateway; zero model code | Zero GPL; provider ToS governs |
| Detection / OCR (BT CTD/mit48px/manga-ocr…) | **CLOUD-REPLACE** | 🟢 (nothing ported) | P18 matrix: 0 FULL, cloud roadmap; no onnx/torch anywhere (CI-enforced) | Zero GPL; structured-output contracts are ours |
| LLM translation contract + context engine + compacted memory + glossary (BT `llm_translation_contract.py`, `trans_llm.py`, `context/*`) | CLEAN-ROOM | 🟢 | `contextEngine.ts` — Zenith prompts independently authored (Arabic), JSON contract v1, message ordering is our own spec; **verified: no verbatim prompt overlap** (string-compare vs BT source) | Low — same *function* (compaction, budgeted window) implemented with original expression; keep prompt diff as release evidence |
| Provider registry / OpenAI-compat / retries / budgets | EXISTS (L1) | 🟢 | `providerRegistry.ts`, `gateway.ts` predate Layer 2 | Zero |
| Official cloud MT providers (DeepL/Baidu/…) | CONCEPT-REF (not adopted for Arabic) | n/a | L1 decision — OpenAI-compatible covers | Zero |
| Unofficial providers (embedded keys, browser-API scraping) | **DROP** | n/a | Violates secure-key model (ADR-0005) | Zero |
| Local models (Sugoi/m2m100/Sakura/Ollama/LM Studio) | **DROP** | n/a | Cloud-only policy (ADR-0002) | Zero |
| PyQt UI shell / frameless window / themes | **DROP** | n/a | Single-Electron-app user decision | Zero |
| Character memory / proofreading pass (Zenith additions; BT lacks them) | NEW | n/a | P17: Zenith superset | Zero |
| Word docx round-trip | CLEAN-ROOM (deferred) | 🟡 | P15: txt/json/md first; npm docx package decision pending | Low — re-evaluate at implementation |
| Photoshop bridge | DEFERRED | 🟡 | low priority for Arabic workflow | Zero while deferred |

## 3. Process rules going forward (binding for every future BT feature port)

1. **Rule 1 — Spec-from-behavior first.** No implementation of a BT-derived feature without a
   written behavioral spec (`file:line → behavior` facts, thresholds, edge cases) placed in
   `docs/pre-layer-3/ballons/` or `docs/layer-2/research/`. The spec may contain *short
   attributed quotes* per gpl-reuse-analysis §4 — prose preferred; never paste whole functions.
2. **Rule 2 — Independent implementation.** The implementer works from the spec, not from BT
   source. New identifiers, comments, and prompts are original. Numeric constants and public
   API names may match (facts); expression may not. Forbidden: copying comments, log strings,
   error messages, prompt text, file layout, or "rename-refactors" of BT code.
3. **Rule 3 — Comparison tests are behavioral, not textual.** Golden/differential tests assert
   Zenith outputs against *pre-written expectations* (and, where explicitly licensed, public
   fixtures) — never against BT's code or its captured outputs as embedded artifacts.
   Test fixtures must be Zenith-generated (see `tests/fixtures/corpus/*` practice 🟢).
4. **Rule 4 — New dependency? License gate first.** Any new runtime dependency must pass the
   §1 census of `third-party-license-inventory.md`: permissive only (MIT/Apache/ISC/BSD/…).
   GPL/AGPL/unknown = automatic reject + escalate to owner. Extend the CI ban-scan to the
   lockfile (gap G-7).
5. **Rule 5 — Assets too.** Fonts/icons/cursors/model-weights: no BT assets ever; every new
   asset ships with provenance recorded in the inventory (icon.ico is the open case, G-5).
6. **Rule 6 — Record-keeping.** Each port adds one row to the §2 table (approach + evidence)
   before its PR merges. The parity matrices (P16/17/18) double as the behavioral evidence
   trail.

## 4. Distribution-readiness checklist (run before ANY distribution — internal build, beta, or release)

**No release artifact may leave the team until every box is checked:**

- [ ] **License decision made** — owner selects the product license (closed-source /
      MIT / other) and a root `LICENSE` file lands (gap G-4). "UNLICENSED + private" is not a
      distributable state.
- [ ] **GPL audit re-run** — (a) dependency census: zero GPL/AGPL in shipped tree
      (`package-lock.json` scan, §1); (b) code-similarity audit: mechanical token-n-gram scan
      of Zenith `src/`/`tests/`/`scripts/` vs BT reference for comments, strings, and code
      (extends the P19-06 spot-check to full coverage); (c) identifier/prompt string check
      (the three BT prompt strings + BT-specific identifiers = 0 hits).
- [ ] **Research-docs decision executed** — if the repo/docs become public: apply
      docs-island-GPL headers or paraphrase pass (gpl-reuse-analysis §4.3).
- [ ] **THIRD_PARTY_NOTICES.md generated** from `third-party-license-inventory.md` §2 (all
      shipped packages incl. Electron runtime) — closes G-1.
- [ ] **License texts bundled** — LGPL-3.0/LGPL-2.1/MPL-1.1/OFL-1.1/Apache-2.0 + libvips &
      cairo notices in `resources/licenses/`, added to `electron-builder.yml:files` — closes G-2;
      Electron/Chromium attribution — closes G-3.
- [ ] **Font obligations verified** — OFL texts accompany fonts in installer payload 🟢 (keep;
      verify in packaged output, not just repo).
- [ ] **Asset provenance closed** — icon.ico authorship confirmed (G-5).
- [ ] **CI license-gate active** — census + ban-scan on lockfile in CI (G-6/G-7) so the audit
      can't silently rot.
- [ ] **Weights/cloud policy re-asserted** — no model files, no local-AI packages in the
      artifact; provider keys remain user-supplied.
- [ ] **Sign-off** — owner's recorded decision + (if commercial) counsel review of this
      checklist's outputs.

## 5. Honest limitations of this document

- The per-module independence statuses 🟢 rest on targeted identifier/prompt audits, not a
  full-text similarity scan (that is checklist item "GPL audit re-run"). 🔴 until run.
- Parity percentages (P16: 3.7% FULL; P17/P18: 0 FULL) describe *functional* coverage, not
  licensing risk — low parity does not increase GPL exposure; it only defers it.
- This strategy assumes the BT reference remains the pinned commit `7fe9979`; a reference
  update re-opens §2 rows marked CLEAN-ROOM only if their specs cite changed files.

---
*Companions: `gpl-reuse-analysis.md` (why), `third-party-license-inventory.md` (what ships),
`docs/layer-2/legal/REUSE_DECISION_MATRIX.md` (Layer-2 gate), Phase 16/17/18 parity matrices
(behavioral evidence).*
