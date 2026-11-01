# GPL Reuse Analysis — BallonsTranslator (BT) vs Zenith
**Phase 19 / P19-06 (Legal Docs Drafting) | Zenith repo @ b16d1f6 | BT reference pinned @ `7fe9979` (v1.5.20)**

> **DISCLAIMER — ENGINEERING ANALYSIS, NOT LEGAL ADVICE.**
> This document is written by engineers, for engineering decision-making. It records verified
> file/line facts and applies a good-faith reading of the GNU GPL-3.0. It is **not** a legal
> opinion, and nothing here should be relied on as legal advice. Final licensing/distribution
> decisions belong to the project owner and, before any commercial distribution, to qualified
> counsel. Every unverifiable claim is explicitly flagged **🔴 UNVERIFIED**.

Evidence grades: 🟢 = verified by direct file read (this phase, by P19-06, or by the Layer-2
licensing agent with file:line citations) | 🟡 = well-established common knowledge of famous
licenses | 🔴 = requires external verification (not verifiable in this sandbox).

---

## 1. BT License — Verified Facts (re-verified by P19-06 against `/home/z/my-project/reference/BallonsTranslator`)

| Fact | Value | Evidence |
|---|---|---|
| Top-level LICENSE | **GNU GPL Version 3, 29 June 2007** — standard full text, 674 lines, **no additional terms or exceptions** (all "additional" matches are standard §7) | `LICENSE:1-674` 🟢 |
| Declared license | `license = {text = "GPL-3.0-or-later"}` | `pyproject.toml:11` 🟢 |
| Version pinned for reference | v1.5.20 @ commit `7fe9979` | `pyproject.toml:7`, `git log` 🟢 |
| "or-later" effect | Does **not** weaken copyleft; it only permits upgrading to GPL-4+ | GPL §14 🟢 |
| Copyright owner | dmMaze (GitHub identity, `utils/updater.py:17-18`); legal name/entity **🔴 UNVERIFIED** | 🟢/🔴 |
| SPDX notices in BT sources | **None** (repo-wide grep) — BT itself has no per-file SPDX headers | 🟢 |
| CLA / CONTRIBUTOR agreements | None found in `AGENTS.md`, `doc/` | 🟢 |
| Embedded third-party code inside BT | YOLOv5 `common.py:1` (GPL-3.0 header) 🟢; manga-image-translator derivatives 🟡 GPL-3.0; FLUX pipeline header Apache-2.0 🟢; patch_match MIT 🟢; FFC 🔴; OnnxOCR 🔴 (likely Apache-2.0); owocr 🔴; Chromium Lens/ScreenAI protos 🟡/🔴 (headers **stripped locally**); PyQt-Frameless-Window MIT 🟡; JSON2 (Crockford) public domain, embedded **without attribution** 🟡 | Layer-2 legal analysis §2 🟢/🟡/🔴 |
| Core runtime deps | **PyQt6/PyQt5 are GPL-3.0** 🟡; `ultralytics` (optional) is **AGPL-3.0** 🟡; pillow-jxl-plugin & py7zr LGPL 🔴 | `requirements.txt` 🟢 (license claims as marked) |
| Fonts shipped by BT | `fonts/` is **empty** (placeholder); Abel-Regular under SIL OFL 1.1 | 🟢 |
| Model weights | **None embedded** — all runtime downloads (incl. FLUX.2-klein, highest commercial risk 🔴) | 🟢 |

**Bottom line:** BT is a **pure GPL-3.0 codebase with no carve-outs**. Any copy of its code
into a distributed Zenith product would make the combined work GPL-3.0 (GPL §5) and require
complete corresponding source (§6) for the *entire* derivative work, not just the copied part.

---

## 2. GPL-3.0 Obligations Matrix (what triggers what)

GPL-3.0 obligations attach **only when you "convey"** (GPL §9: propagation that enables
others to make or receive copies). This yields four materially different rows:

| Scenario | GPL obligations triggered? | Required actions | Risk if ignored |
|---|---|---|---|
| **(1) Private use** (Zenith runs locally; BT read only inside the team; nothing leaves) | **NO** — GPL §9 excludes private use; no source, no notices, no license header duties | None (still bound by §8 "non-circumvention" and by honest internal records) | None from GPL itself |
| **(2) Source distribution** (publishing a repo/archive containing BT-derived code or verbatim excerpts) | **YES** — conveying source | License the combined work GPL-3.0 (§5); provide complete corresponding source (§6); keep copyright notices; document modifications (§5a); carry the license text; no further restrictions (§10) | Copyright infringement — injunction + statutory damages in many jurisdictions 🟡 |
| **(3) Binary/object distribution** (shipping an installer embedding BT-derived code) | **YES** — conveying non-source form | All of (2) **plus** machine-readable corresponding source offer (§6), installation information for user products (§6), license text within the distribution | Same as (2); "we'll publish later" does not cure shipping first |
| **(4) SaaS / network service** (serving BT-derived logic over a network, no distribution) | **NO for plain GPL-3.0** — the "ASP/SaaS loophole" is real for GPL-3.0 | None | ⚠️ **Trap:** AGPL-3.0 components (BT's optional `ultralytics` path) DO trigger §13 network-source obligations. Zenith's cloud-AI gateway calls *commercial third-party APIs* and embeds no AGPL code, so this does not apply today 🟢 — but any future embedded AGPL dependency would change that |

*(Scenario (4) matters only if Zenith itself ever embedded AGPL code — policy ADR-0002 cloud-only
+ dependency ban list currently prevents this; verified: no AGPL package exists in the lockfile —
see `third-party-license-inventory.md`.)*

GPL-3.0 **never** requires: releasing code you merely *read* and re-implemented from an
independent spec (ideas/algorithms are not copyrightable — 17 U.S.C. §102(b) idea/expression
dichotomy 🟡), nor does it restrict *learning* from behavior.

---

## 3. Reuse Decision Analysis — Option A vs Option B vs Hybrid

Inherited from the Layer-2 decision gate (`docs/layer-2/legal/REUSE_DECISION_MATRIX.md`,
Phase 13), re-stated with P19 verification:

| Criterion | **A — Direct GPL reuse** (copy/embed BT code) | **B — Clean-room behavioral re-implementation** | **Hybrid (adopted)** |
|---|---|---|---|
| License posture | Forces whole-product GPL-3.0 on distribution; kills the closed-distribution option the project is preserving | Zero GPL obligations in code | Same as B, provided discipline holds |
| Speed | Looks fast, actually slow in Electron/TS: BT is Python/PyQt → subprocess bridge, second runtime, dual updates | Slower per module; Zenith architecture absorbs it | Mixed |
| Architecture fit | Second UI stack (PyQt) — explicitly forbidden by user decision (single Electron app) | Native | Native + cloud substitution for all local-AI functionality |
| Dependency fallout | PyQt GPL/commercial, torch, onnxruntime, ultralytics **AGPL** | Existing permissive stack only | Existing stack only |
| Cloud-only policy (ADR-0002) | ~90% of BT's AI code paths are local-model code that policy **bans anyway** — A is hollow | Compliant | Compliant |

**Decision (unchanged, re-confirmed): OPTION B with per-module hybrid strategy** —
clean-room re-implementation for editor/typesetting behaviors; cloud-provider substitution for
all perception/AI behaviors; nothing copied. Per-module table: see `reuse-strategy.md`.

### What Zenith MAY do with BT (all verified as current practice):

1. **Read** BT source internally (private use, GPL §9) and record behavioral facts
   (file:line citations, algorithms' numeric constants, call flows) in research docs. ✅ happening
2. **Re-implement** behaviors from those behavioral specs, in Zenith's own TypeScript, with
   independently authored expression. ✅ happening (see §5 audit)
3. **Quote small excerpts** in internal analysis documents for documentation/criticism —
   the gray zone analyzed in §4 below.
4. **State factual comparisons** ("BT uses thresholds 7/10; Zenith uses 10") — facts and
   numbers are not copyrightable (merger doctrine 🟡).
5. **Run BT as an external tool** for testing/comparison, unmodified, in private. ✅ allowed
   (no conveyance). **⚠️ but shipping BT alongside Zenith to end users** (bundling,
   auto-download of BT) IS conveyance of BT — that conveys BT's source obligations for BT
   itself; Zenith's own code stays separate **only** if the two communicate at arm's length
   (exec/CLI/sockets, no shared-memory/static linking) — the "one program or two" question
   is a genuine litigation risk 🟡 and the architecture (single Electron app) already rejects it.

### What Zenith may NOT do (without accepting GPL for the distributed product):

1. ❌ Copy any BT source line into `src/`, `tests/`, `scripts/`, or bundled assets.
2. ❌ Rename/reformat BT code and ship it ("cosmetic rewriting" is still a derivative).
3. ❌ Copy BT's literal prompt texts into Zenith code (prompts are creative expression;
   Zenith's are independently authored in Arabic — verified different, §5).
4. ❌ Ship BT's optional AGPL-path (ultralytics) or PyQt anywhere inside the product.
5. ❌ Redistribute BT's `data/font_demo_cache.bin` (derived from YuzuMarker 🔴 license unknown)
   or any BT model weights (none exist in repo anyway — Zenith is cloud-only).
6. ❌ Present BT-derived architecture diagrams/code text in a **publicly distributed** doc
   without resolving §4 first.

---

## 4. THE HONEST GRAY ZONE: GPL source quotes inside Zenith's research docs

This section was explicitly requested. The BT research corpus in Zenith's repo
(`docs/layer-2/research/BT_*.md`, `docs/pre-layer-3/ballons/*.md`) documents BT's behavior
with file:line citations. **We audited it for verbatim quoting. Findings:**

### 4.1 What the docs actually contain (P19-06 audit)

| Doc | Content type | Verbatim GPL material? |
|---|---|---|
| `docs/pre-layer-3/ballons/architecture-inpaint.md:50-62` | Python block transcribing `check_need_inpaint` | **YES — ~5 lines verbatim or near-verbatim** out of a 12-line block (`inpaint/base.py:148-160`: `inpaint_thresh = 7 if np.std(std_rgb) > 1 else 10`, `std_rgb = np.std(...)`, etc.), rest paraphrased, exact constants reproduced |
| `docs/pre-layer-3/ballons/architecture-translation.md` | Prompt texts marked `QUOTE` | **YES — 3 verbatim prompt excerpts** (2-3 sentences each: "Translate the following JSON array…" `llm_translation_contract.py:156`; vision guidance `:305`; compaction prompt `translation_context.py:244`) |
| `docs/layer-2/research/BT_ARCHITECTURE.md` | Fenced launch-sequence / import-graph blocks | **No code** — sequences of `file:line → behavior` facts; identifiers + facts |
| `docs/pre-layer-3/ballons/call-graph.md` | 6 fenced call-flow traces | **No code** — function names + file:line call order (facts; low expression) |
| `docs/pre-layer-3/ballons/data-flow.md:96-103` | JSON schema sketch of BT's project file | **Borderline** — field names/structure (facts) in JSON syntax Zenith wrote |
| All other BT research docs | Prose + tables with citations | No verbatim material found |

### 4.2 The two competing readings (stated honestly)

**Reading 1 — "Docs are distributions of source snippets; the snippets inherit GPL."**
GPL-3.0 + FSF's strong-copyleft position: a work "that contains or is derived from"
GPL-covered material, conveyed to others, must itself be GPL-licensed. Under the strictest
version of this reading, *publishing* the repo (it lives on a remote 🟢) conveys the verbatim
excerpts, and the containing document is a derivative; remediation = license the *research
docs* (not the code) GPL-3.0, or excise/paraphrase the excerpts. **Counter-weight inside GPL
itself:** §5(b) explicitly says a mere **aggregate** of separate works does not propagate GPL
between the parts — a docs folder is exactly such an aggregate; this cuts against Reading 1
contaminating anything beyond the individual doc file.

**Reading 2 — "Quotation-right / fair-use sized quotes."** Copyright law in most
jurisdictions grants a quotation exception (Berne Convention Art. 10(1); EU InfoSoc
2001/29/EC Art. 5(3)(d) "quotation for criticism or review"; U.S. 17 U.S.C. §107 fair use for
commentary). A 5-line algorithmic excerpt or 2-sentence prompt, quoted **with attribution and
file:line provenance**, inside an analysis that could not make its point otherwise, is the
paradigm quotation case. GPL grants freedoms; a license cannot contract away statutory user
rights 🟡. Under this reading the research docs are lawful as-is.

**Honest assessment:** Reading 2 is the mainstream view for small, attributed, analytical
quotes, and the FSF's own FAQ acknowledges fair use is not overridden by the GPL 🟡. Reading 1
is nevertheless genuinely advanced by strict copyleft proponents, and there is **no
bright-line rule** for how many lines are "safe." Even under Reading 1, exposure is
**confined to the individual research doc files** (aggregate doctrine), NOT to Zenith `src/`
— no code dependency exists between the two. Risk today = LOW but NON-ZERO; it is a
**documentation-distribution question, not a product question**.

### 4.3 Decision + required actions (before any *public* distribution of these docs or the repo)

1. **Status quo acceptable** while the repo stays a limited-access working repo (GPL §9 —
   no conveyance to the general public). Treat "make repo public" as a trigger event.
2. **On/after public release of docs:** choose one and record it:
   - **(a) Docs-island GPL (recommended):** add a NOTICE header to each BT research doc:
     "Contains short verbatim quotations from BallonsTranslator (GPL-3.0-or-later, © dmMaze),
     used under quotation right for analysis; **this documentation file** is distributed under
     GPL-3.0." Zero engineering cost; fully safe under Reading 1. Code remains untouched.
   - **(b) Paraphrase pass:** rewrite the single Python block (architecture-inpaint.md) as
     prose + constants; shorten prompt QUOTEs to ≤1 sentence. Cost ~30 min.
3. **Never:** paste BT excerpts into code, tests, or user-facing UI strings (rule already in
   force — `src/shared/editor/ballon.ts:6` header asserts it; §5 verifies no leakage).
4. Facts (thresholds 7/10, API names, call orders, schema field names) need **no** remediation
   — unprotectable facts / merger doctrine. 🟡

---

## 5. Zenith Code Independence Audit (spot-check performed by P19-06)

- 🟢 `rg` over `src/`, `tests/`, `scripts/` for distinctive BT identifiers
  (`check_need_inpaint`, `extract_ballon_mask`, `ballon_msk`, `non_text_msk`,
  `inpaint_thresh`): **zero code matches**; the only hit is a *comment* in
  `src/main/services/editor/maskOps.ts` citing the behavioral spec — comments citing behavior
  are documentation, not copied expression.
- 🟢 "ballon" occurrences in `src/` resolve to Zenith's own module
  `src/shared/editor/ballon.ts` (Zenith's domain-type file; header comment:
  "no single line copied from any GPL source").
- 🟢 Prompt independence: Zenith's prompts (`contextEngine.ts:138-163` compaction, and the
  translation contract) are **independently authored in Arabic** — no verbatim overlap with
  BT's English prompts (verified by direct string comparison of both sources).
- 🟢 No verbatim BT prompt fragments anywhere in `src/` (`rg` for the three quoted strings: 0 hits).
- 🟡 **Limitation (flagged):** this was a targeted spot-check (distinctive identifiers +
  prompt strings), **not** a full plagiarism/similarity scan of all ~248K BT lines vs
  Zenith's TS sources. A mechanical similarity audit (token-n-gram overlap on
  comments/strings) must run before first distribution — added to the checklist in
  `reuse-strategy.md`.

## 6. BT's own embedded-license risks — why "copy from BT" would be worse than GPL alone

Copying BT code would not just import GPL: it would import **unknown-licensed** embedded
material (FFC 🔴, OnnxOCR 🔴, owocr 🔴, Chromium protos with headers stripped 🟡 — header
stripping is itself a notice violation we must never replicate), plus AGPL (ultralytics) and
PyQt commercial-license traps. The clean-room wall protects against all of these
simultaneously. This is a decisive independent argument for Option B.

## 7. Open items requiring external verification before any BT-derived distribution

1. Legal identity of BT copyright holder (for notices/contact). 🔴
2. Licenses of HF model repos (dreMaz/mit_models, zyddnys, BFL FLUX.2-klein …) — moot while
   Zenith ships no weights (cloud-only), but blocks any future local-AI pivot. 🔴
3. A definitive counsel read on the doc-quotation question (§4) if research docs will be
   publicly distributed. 🔴
4. `py7zr` / `pillow-jxl-plugin` LGPL status — **irrelevant to Zenith** (Python stack,
   excluded); listed only to keep the BT record honest. 🔴

---
*Related: `third-party-license-inventory.md` (dependency facts), `reuse-strategy.md`
(per-module plan + distribution gate), `docs/layer-2/legal/BALLONSTRANSLATOR_LICENSE_ANALYSIS.md`
(Layer-2 deep license record), errata in the summary report.*
