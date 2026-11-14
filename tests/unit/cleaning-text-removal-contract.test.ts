// Text-removal contract tests — STAGE 05 · PHASE 10 (FR-T5-001, acceptance-matrix row 10).
// The pure layer in src/shared/cleaning/textRemoval.ts is pinned literally here:
//   (1) TEXT_REMOVAL_BOUNDS — all 15 frozen values (bound drift = contract break) and the
//       engine version stamp;
//   (2) validateTextRemovalParams — each of the 10 issue codes triggered on its own field,
//       the deterministic first-issue order pinned with two-violation combos, the documented
//       zone convention (ambiguity reported on maskDocumentId, absence on regionId), the
//       happy paths (region mode, mask-doc mode, perPageUsd:null budget, empty protect
//       list), and the requestMeta value-type law (string|number|boolean, finite numbers);
//   (3) fitBackgroundPlane — hand-computable fixtures only: flat/gradient recovery with
//       exact coefficient translation, two-pass outlier rejection, reliability gates
//       (<16 survivors, rejectedFrac > 0.4 — boundary 0.4 exactly passes), residual
//       classification (mean Chebyshev > 4 => unreliable), degenerate axes (constant /
//       collinear) with deterministic axis drop, the flatSpanTau boundary (span exactly 4
//       => flat, 5 => gradient), the empty-sample shape, and double-run float determinism.
// Purity law (mirrors the contract file itself): no sharp, no node:, no network — only
// the vitest imports and the unit under test.
import { describe, expect, it } from 'vitest';
import {
  TEXT_REMOVAL_BOUNDS,
  TEXT_REMOVAL_ENGINE_VERSION,
  fitBackgroundPlane,
  validateTextRemovalParams,
  type RingSample,
} from '@shared/cleaning/textRemoval';

// ---------- helpers ----------

/** A grayscale ring sample (r=g=b=v) — the fixtures vary one axis at a time. */
function gray(x: number, y: number, v: number): RingSample {
  return { x, y, r: v, g: v, b: v };
}

/** Expected rejection — fails loudly if the validator unexpectedly accepts. */
function issueOf(p: unknown): { code: string; field: string } {
  const res = validateTextRemovalParams(p);
  if (res === null) {
    throw new Error(`expected a rejection but the params passed validation: ${JSON.stringify(p)}`);
  }
  return { code: res.code, field: res.field };
}

/** Expected acceptance — null literally (the contract has no other return value). */
function accept(p: unknown): void {
  const res = validateTextRemovalParams(p);
  if (res !== null) {
    throw new Error(`expected acceptance but got ${res.code}@${res.field}`);
  }
}

/** Minimal valid region-mode params — every negative case mutates exactly one field. */
function baseParams(): Record<string, unknown> {
  return { projectId: 'proj-1', pageId: 'page-01', regionId: 'reg-1', method: 'traditional' };
}

// ---------- frozen bounds + version stamp ----------

describe('text-removal contract: frozen bounds and version stamp', () => {
  it('bounds-literal-freeze: all 15 TEXT_REMOVAL_BOUNDS values pinned literally — drift is a contract break', () => {
    expect(TEXT_REMOVAL_BOUNDS).toEqual({
      ringPx: 2,
      outlierTau: 48,
      ringMaxRejectFrac: 0.4,
      ringMinSamples: 16,
      flatSpanTau: 4,
      gradientResTau: 4,
      inkTau: 32,
      inkDilatePx: 1,
      thoughtErodePx: 4,
      residualTol: 8,
      gradientResidualMaxFrac: 0.005,
      interiorStdTau: 10,
      interiorResidualTau: 8,
      patternGuardRejectFrac: 0.05,
      maxSide: 12000,
    });
    expect(Object.keys(TEXT_REMOVAL_BOUNDS)).toHaveLength(15); // 15 members — add/remove is a break
  });

  it('engine-version-stamp: TEXT_REMOVAL_ENGINE_VERSION === 1 literally', () => {
    expect(TEXT_REMOVAL_ENGINE_VERSION).toBe(1);
  });
});

// ---------- validateTextRemovalParams: the ten issue codes ----------

describe('text-removal contract: validateTextRemovalParams — the ten issue codes', () => {
  it('container-and-ids: non-object params => BOUNDS_INVALID@params; bad projectId/pageId => BOUNDS_INVALID on their own field', () => {
    for (const bad of Object.freeze([null, undefined, 'str', 42, [], [{}, {}]])) {
      expect(issueOf(bad), `params=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'BOUNDS_INVALID', field: 'params' });
    }
    // id law (frozen ID_RE): [\w:.-]{1,128} — empty, spaced, foreign chars, 129 chars:
    for (const badId of Object.freeze(['', 'has space', 'bad/id', 'x'.repeat(129), 42, null])) {
      expect(issueOf({ ...baseParams(), projectId: badId }), `projectId=${JSON.stringify(badId) ?? 'undefined'}`).toEqual({ code: 'BOUNDS_INVALID', field: 'projectId' });
      expect(issueOf({ ...baseParams(), pageId: badId }), `pageId=${JSON.stringify(badId) ?? 'undefined'}`).toEqual({ code: 'BOUNDS_INVALID', field: 'pageId' });
    }
    // inclusive bounds: 1 char and 128 chars both pass (checked against the sibling field):
    accept({ ...baseParams(), projectId: 'x', pageId: 'y'.repeat(128) });
  });

  it('method-invalid: anything but the two literal methods => METHOD_INVALID@method', () => {
    for (const bad of Object.freeze([undefined, null, 'cloud', 'Traditional', 'traditional ', 42, {}])) {
      expect(issueOf({ ...baseParams(), method: bad }), `method=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'METHOD_INVALID', field: 'method' });
    }
    accept({ ...baseParams(), method: 'traditional' });
    accept({ ...baseParams(), method: 'cloud-inpainting' });
  });

  it('zone-ambiguity-and-absence: both selectors => ZONE_AMBIGUOUS@maskDocumentId; neither => ZONE_ABSENT@regionId (documented field convention)', () => {
    expect(issueOf({ ...baseParams(), regionId: 'reg-1', maskDocumentId: 'md-1' })).toEqual({ code: 'ZONE_AMBIGUOUS', field: 'maskDocumentId' });
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: null })).toEqual({ code: 'ZONE_ABSENT', field: 'regionId' });
    expect(issueOf({ projectId: 'proj-1', pageId: 'page-01', method: 'traditional' })).toEqual({ code: 'ZONE_ABSENT', field: 'regionId' });
    // null and undefined are both "absent" for either selector:
    expect(issueOf({ ...baseParams(), regionId: undefined, maskDocumentId: undefined }).code).toBe('ZONE_ABSENT');
    // one null + one present is the unambiguous legal shape:
    accept({ ...baseParams(), regionId: 'reg-1', maskDocumentId: null });
    accept({ ...baseParams(), regionId: null, maskDocumentId: 'md-1' });
  });

  it('region-and-mask-doc-ids: malformed selectors => REGION_ID_INVALID@regionId / MASK_DOC_ID_INVALID@maskDocumentId', () => {
    expect(issueOf({ ...baseParams(), regionId: 'bad id!' })).toEqual({ code: 'REGION_ID_INVALID', field: 'regionId' });
    expect(issueOf({ ...baseParams(), regionId: '' })).toEqual({ code: 'REGION_ID_INVALID', field: 'regionId' });
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: 'bad id!' })).toEqual({ code: 'MASK_DOC_ID_INVALID', field: 'maskDocumentId' });
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: 'x'.repeat(129) })).toEqual({ code: 'MASK_DOC_ID_INVALID', field: 'maskDocumentId' });
    accept({ ...baseParams(), regionId: 'reg:zone.7-x' }); // every legal id char class
  });

  it('mask-version: 0 / negative / fractional / NaN / non-number => MASK_VERSION_INVALID@maskVersion; 1 (inclusive) and null legal', () => {
    for (const bad of Object.freeze([0, -1, 1.5, NaN, Infinity, '2'])) {
      expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: 'md-1', maskVersion: bad }), `maskVersion=${String(bad)}`).toEqual({ code: 'MASK_VERSION_INVALID', field: 'maskVersion' });
    }
    accept({ ...baseParams(), regionId: null, maskDocumentId: 'md-1', maskVersion: 1 });
    accept({ ...baseParams(), regionId: null, maskDocumentId: 'md-1', maskVersion: 41 });
    accept({ ...baseParams(), regionId: null, maskDocumentId: 'md-1', maskVersion: null });
  });

  it('override-locked: non-boolean value => OVERRIDE_INVALID@overrideLocked; true/false/undefined/null legal', () => {
    for (const bad of Object.freeze(['yes', 1, 0, {}])) {
      expect(issueOf({ ...baseParams(), overrideLocked: bad }), `overrideLocked=${JSON.stringify(bad)}`).toEqual({ code: 'OVERRIDE_INVALID', field: 'overrideLocked' });
    }
    accept({ ...baseParams(), overrideLocked: true });
    accept({ ...baseParams(), overrideLocked: false });
    accept({ ...baseParams() }); // absent
  });

  it('protect-document-ids: non-array or any bad element => PROTECT_IDS_INVALID; empty array and valid ids legal', () => {
    for (const bad of Object.freeze(['nope', 42, {}, [42], ['ok', 'bad id'], [null], ['']])) {
      expect(issueOf({ ...baseParams(), protectDocumentIds: bad }), `protectDocumentIds=${JSON.stringify(bad)}`).toEqual({ code: 'PROTECT_IDS_INVALID', field: 'protectDocumentIds' });
    }
    accept({ ...baseParams(), protectDocumentIds: [] }); // empty = no extra protection — legal
    accept({ ...baseParams(), protectDocumentIds: ['doc-1', 'doc:2.x'] });
  });

  it('cloud-prompt: non-string or blank-after-trim => CLOUD_PARAMS_INVALID@cloudPrompt (format checked whenever present, any method)', () => {
    for (const bad of Object.freeze([42, '', '   ', '\t\n'])) {
      expect(issueOf({ ...baseParams(), cloudPrompt: bad }), `cloudPrompt=${JSON.stringify(bad)}`).toEqual({ code: 'CLOUD_PARAMS_INVALID', field: 'cloudPrompt' });
    }
    accept({ ...baseParams(), cloudPrompt: 'keep the screentone intact' });
    accept({ ...baseParams(), method: 'traditional', cloudPrompt: 'passed but ignored by the traditional route' });
  });

  it('cloud-budget: container and the three leaf fields => CLOUD_PARAMS_INVALID@cloudBudget[.leaf]; perPageUsd:null is legal (no cap); cloudBudget:null is the absent convention', () => {
    for (const bad of Object.freeze([42, 'x', []])) {
      expect(issueOf({ ...baseParams(), cloudBudget: bad }), `cloudBudget=${JSON.stringify(bad)}`).toEqual({ code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget' });
    }
    accept({ ...baseParams(), cloudBudget: null }); // null = absent — the convention shared by every optional field
    // estimatedCostUsd / spentUsd: finite non-negative numbers only:
    for (const bad of Object.freeze([-0.01, NaN, Infinity, '0.5', undefined])) {
      expect(issueOf({ ...baseParams(), cloudBudget: { estimatedCostUsd: bad, spentUsd: 0, perPageUsd: null } }), `estimatedCostUsd=${String(bad)}`).toEqual({ code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget.estimatedCostUsd' });
      expect(issueOf({ ...baseParams(), cloudBudget: { estimatedCostUsd: 0, spentUsd: bad, perPageUsd: null } }), `spentUsd=${String(bad)}`).toEqual({ code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget.spentUsd' });
    }
    // perPageUsd: null (no cap — legal here) or a finite positive number; zero/negative/NaN/string rejected:
    for (const bad of Object.freeze([0, -5, NaN, '0.5'])) {
      expect(issueOf({ ...baseParams(), cloudBudget: { estimatedCostUsd: 0.5, spentUsd: 0, perPageUsd: bad } }), `perPageUsd=${String(bad)}`).toEqual({ code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget.perPageUsd' });
    }
    accept({ ...baseParams(), cloudBudget: { estimatedCostUsd: 0.5, spentUsd: 0, perPageUsd: null } });
    accept({ ...baseParams(), cloudBudget: { estimatedCostUsd: 0, spentUsd: 12.5, perPageUsd: 0.02 } });
  });

  it('request-meta-value-law: only string|number|boolean values with finite numbers => BOUNDS_INVALID@requestMeta otherwise; null is the absent convention', () => {
    for (const bad of Object.freeze(['x', 42, []])) {
      expect(issueOf({ ...baseParams(), requestMeta: bad }), `requestMeta=${JSON.stringify(bad)}`).toEqual({ code: 'BOUNDS_INVALID', field: 'requestMeta' });
    }
    accept({ ...baseParams(), requestMeta: null }); // null = absent
    for (const badValue of Object.freeze([NaN, Infinity, -Infinity, null, undefined, {}, ['a']])) {
      expect(issueOf({ ...baseParams(), requestMeta: { origin: 'panel', bad: badValue } }), `value=${JSON.stringify(badValue) ?? 'undefined'}`).toEqual({ code: 'BOUNDS_INVALID', field: 'requestMeta' });
    }
    accept({ ...baseParams(), requestMeta: { origin: 'panel', attempt: 2, dryRun: false, ratio: 0.25 } });
    accept({ ...baseParams(), requestMeta: {} }); // empty object is a legal empty map
  });

  it('happy-paths: region mode, mask-doc mode and full optional payload => null', () => {
    accept(baseParams());
    accept({ projectId: 'proj-1', pageId: 'page-01', maskDocumentId: 'md-1', maskVersion: 3, method: 'cloud-inpainting' });
    accept({
      projectId: 'proj-1',
      pageId: 'page-01',
      regionId: 'reg-1',
      method: 'cloud-inpainting',
      cloudPrompt: 'remove the text only',
      cloudBudget: { estimatedCostUsd: 0.5, spentUsd: 0.25, perPageUsd: null },
      overrideLocked: false,
      protectDocumentIds: [],
      requestMeta: { source: 'agent-panel', stage: 10, ruled: true },
    });
  });
});

// ---------- validateTextRemovalParams: deterministic first-issue order ----------

describe('text-removal contract: validateTextRemovalParams — deterministic first-issue order', () => {
  it('first-issue-wins: two-violation combos report only the earlier check in the frozen order', () => {
    // container -> projectId/pageId (BOUNDS_INVALID) -> method -> zone -> ids/version -> override -> protect -> cloud -> requestMeta
    expect(issueOf({ projectId: '', pageId: 'page-01', method: 'bogus' })).toEqual({ code: 'BOUNDS_INVALID', field: 'projectId' });
    expect(issueOf({ projectId: 'proj-1', pageId: '', method: 'bogus' })).toEqual({ code: 'BOUNDS_INVALID', field: 'pageId' });
    // method before zone ambiguity (even with both selectors present and invalid):
    expect(issueOf({ ...baseParams(), method: 'bogus', regionId: 'bad id!', maskDocumentId: 'md-1' })).toEqual({ code: 'METHOD_INVALID', field: 'method' });
    // method before zone absence:
    expect(issueOf({ projectId: 'proj-1', pageId: 'page-01', method: 'bogus' }).code).toBe('METHOD_INVALID');
    // zone ambiguity before regionId validity (the ambiguity itself is the first zone issue):
    expect(issueOf({ ...baseParams(), regionId: 'bad id!', maskDocumentId: 'md-1' })).toEqual({ code: 'ZONE_AMBIGUOUS', field: 'maskDocumentId' });
    // zone ambiguity before maskVersion shape:
    expect(issueOf({ ...baseParams(), regionId: 'reg-1', maskDocumentId: 'md-1', maskVersion: 0 })).toEqual({ code: 'ZONE_AMBIGUOUS', field: 'maskDocumentId' });
    // maskDocumentId shape before maskVersion shape:
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: 'bad id!', maskVersion: 0 })).toEqual({ code: 'MASK_DOC_ID_INVALID', field: 'maskDocumentId' });
    // maskVersion before overrideLocked:
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: 'md-1', maskVersion: 0, overrideLocked: 'x' })).toEqual({ code: 'MASK_VERSION_INVALID', field: 'maskVersion' });
    // overrideLocked before protectDocumentIds:
    expect(issueOf({ ...baseParams(), overrideLocked: 'x', protectDocumentIds: [42] })).toEqual({ code: 'OVERRIDE_INVALID', field: 'overrideLocked' });
    // protectDocumentIds before cloudPrompt:
    expect(issueOf({ ...baseParams(), protectDocumentIds: [42], cloudPrompt: '  ' })).toEqual({ code: 'PROTECT_IDS_INVALID', field: 'protectDocumentIds' });
    // cloudPrompt before cloudBudget:
    expect(issueOf({ ...baseParams(), cloudPrompt: '  ', cloudBudget: 42 })).toEqual({ code: 'CLOUD_PARAMS_INVALID', field: 'cloudPrompt' });
    // cloudBudget.estimatedCostUsd before requestMeta:
    expect(issueOf({ ...baseParams(), cloudBudget: { estimatedCostUsd: -1, spentUsd: 0, perPageUsd: null }, requestMeta: { x: NaN } })).toEqual({ code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget.estimatedCostUsd' });
    // requestMeta: the first offending value in Object.values order wins:
    expect(issueOf({ ...baseParams(), requestMeta: { a: NaN, b: null } })).toEqual({ code: 'BOUNDS_INVALID', field: 'requestMeta' });
  });
});

// ---------- fitBackgroundPlane: flat / gradient recovery ----------

describe('text-removal contract: fitBackgroundPlane — flat and gradient recovery', () => {
  it('perfectly-flat: 24 uniform samples => kind flat, beta=gamma=0, residual 0, rejectedFrac 0, sampleCount 24', () => {
    const samples: RingSample[] = [];
    for (const x of [0, 10, 20, 30]) for (const y of [0, 5, 10, 15, 20, 25]) samples.push(gray(x, y, 240));
    expect(samples).toHaveLength(24);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('flat');
    expect(plane.alpha).toEqual([240, 240, 240]);
    expect(plane.beta).toEqual([0, 0, 0]);
    expect(plane.gamma).toEqual([0, 0, 0]);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.rejectedFrac).toBe(0);
    expect(plane.sampleCount).toBe(24);
  });

  it('linear-gradient-x: c = 100 + 0.05x recovered exactly — kind gradient, beta 0.05, alpha translation exact at every sample point', () => {
    const samples: RingSample[] = [];
    for (let i = 0; i < 20; i++) for (const y of [0, 5]) samples.push(gray(i * 10, y, 100 + 0.05 * (i * 10)));
    expect(samples).toHaveLength(40); // >= ringMinSamples
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('gradient'); // plane span across the ring bbox = 0.05*190 = 9.5 > flatSpanTau 4
    expect(plane.beta[0]).toBeCloseTo(0.05, 10);
    expect(plane.gamma[0]).toBeCloseTo(0, 10);
    expect(plane.alpha[0]).toBeCloseTo(100, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.rejectedFrac).toBe(0);
    expect(plane.sampleCount).toBe(40);
    // alpha translation is exact: the raw-coordinate prediction reproduces the data at every sample:
    for (const s of samples) {
      expect(plane.alpha[0]! + plane.beta[0]! * s.x + plane.gamma[0]! * s.y, `prediction at (${s.x},${s.y})`).toBeCloseTo(100 + 0.05 * s.x, 9);
    }
  });

  it('diagonal-gradient: c = 80 + 0.03x + 0.02y — both beta and gamma recovered', () => {
    const samples: RingSample[] = [];
    for (let i = 0; i <= 20; i++) for (const y of [0, 10, 20]) samples.push(gray(i * 15, y, 80 + 0.03 * (i * 15) + 0.02 * y));
    expect(samples).toHaveLength(63);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('gradient'); // span = 0.03*300 + 0.02*20 = 9.4 > 4
    expect(plane.beta[0]).toBeCloseTo(0.03, 10);
    expect(plane.gamma[0]).toBeCloseTo(0.02, 10);
    expect(plane.alpha[0]).toBeCloseTo(80, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.sampleCount).toBe(63);
  });

  it('outlier-rejection-works: 20 clean + 3 huge outliers (balanced positions) => 3 rejected, plane refit on the clean 20 — alpha stays at the clean value, not dragged', () => {
    const samples: RingSample[] = [];
    for (const x of [0, 10, 20, 30]) for (const y of [0, 5, 10, 15, 20]) samples.push(gray(x, y, 240)); // 20 clean
    // 3 outliers at the pooled centroid (5,8)/(15,10)/(25,12) => zero slope pull on pass 1:
    samples.push(gray(5, 8, 32), gray(15, 10, 32), gray(25, 12, 32));
    expect(samples).toHaveLength(23);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('flat');
    expect(plane.sampleCount).toBe(20); // exactly the clean twenty survived
    expect(plane.rejectedFrac).toBeCloseTo(3 / 23, 10); // ~0.1304 — below ringMaxRejectFrac 0.4
    expect(plane.alpha[0]).toBeCloseTo(240, 10); // NOT the dragged first-pass mean (~211.3)
    expect(plane.alpha[0]!).toBeGreaterThan(235);
    expect(plane.beta[0]).toBeCloseTo(0, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
  });

  it('reliability-gate-boundary: rejectedFrac exactly 0.4 (12 of 30, mild outliers) passes the gate — the comparison is strict >', () => {
    // 18 clean at 240 + 12 mild outliers at 140, x-balanced pairs around the mean => pass-1 plane
    // sits at 200 (clean residual 40 <= 48 survives, outlier residual 60 > 48 rejected):
    const samples: RingSample[] = [];
    const outlierX = new Set([2, 27, 3, 26, 5, 24, 8, 21, 9, 20, 14, 15]); // 6 pairs, each summing to 29 = 2*14.5
    for (let x = 0; x < 30; x++) samples.push(gray(x, 5, outlierX.has(x) ? 140 : 240));
    expect(samples).toHaveLength(30);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true); // 1 - 18/30 === 0.4 exactly in IEEE-754 — NOT > 0.4
    expect(plane.kind).toBe('flat');
    expect(plane.rejectedFrac).toBe(0.4);
    expect(plane.sampleCount).toBe(18);
    expect(plane.alpha[0]).toBeCloseTo(240, 10);
  });

  it('reliability-gates: <16 samples => unreliable (count gate); 50% rejected => unreliable (frac gate); 14 survivors => unreliable even at rejectedFrac 0.3', () => {
    // (1) too few samples outright — rejectedFrac reported 0 (no rejection pass ran), sampleCount = total:
    const ten: RingSample[] = [];
    for (const x of [0, 10, 20, 30, 40]) for (const y of [0, 5]) ten.push(gray(x, y, 200));
    const tooFew = fitBackgroundPlane(ten);
    expect(tooFew.ok).toBe(false);
    expect(tooFew.kind).toBe('unreliable');
    expect(tooFew.sampleCount).toBe(10);
    expect(tooFew.rejectedFrac).toBe(0);
    expect(tooFew.residual).toBeCloseTo(0, 10); // unreliable by COUNT, not by residual

    // (2) 21 of 51 rejected (41.2% > 0.4) with 30 survivors (>= 16) — the FRAC gate fires on its
    // own: x-balanced mild outliers at 140 vs clean 240 put the pass-1 plane at ~198.8, so the
    // clean residual is ~41.2 (survives) while the outlier residual is ~58.8 (rejected):
    const mixed: RingSample[] = [];
    const outlierX = new Set<number>([...Array.from({ length: 10 }, (_, i) => i), 25, ...Array.from({ length: 10 }, (_, i) => 41 + i)]);
    for (let x = 0; x < 51; x++) mixed.push(gray(x, 5, outlierX.has(x) ? 140 : 240));
    expect(outlierX.size).toBe(21);
    const mixedPlane = fitBackgroundPlane(mixed);
    expect(mixedPlane.ok).toBe(false);
    expect(mixedPlane.kind).toBe('unreliable');
    expect(mixedPlane.rejectedFrac).toBeCloseTo(21 / 51, 10);
    expect(mixedPlane.rejectedFrac!).toBeGreaterThan(0.4); // 1 - 30/51 = 0.4118 — the strict > fires
    expect(mixedPlane.sampleCount).toBe(30); // survivors >= 16 — the FRAC gate is what fired

    // (3) 14 survivors (< 16) at rejectedFrac 0.3 — the survivor-count gate fires despite a legal frac:
    const few: RingSample[] = [];
    const outX = new Set([0, 1, 9, 10, 18, 19]); // pairs summing to 19 = 2*9.5
    for (let x = 0; x < 20; x++) few.push(gray(x, 5, outX.has(x) ? 150 : 240));
    const fewPlane = fitBackgroundPlane(few);
    expect(fewPlane.ok).toBe(false);
    expect(fewPlane.kind).toBe('unreliable');
    expect(fewPlane.sampleCount).toBe(14);
    expect(fewPlane.rejectedFrac).toBeCloseTo(0.3, 10);
  });
});

// ---------- fitBackgroundPlane: unreliable + degenerate fixtures ----------

describe('text-removal contract: fitBackgroundPlane — unreliable and degenerate cases', () => {
  it('high-residual: balanced +/-40 chessboard => mean Chebyshev residual exactly 40 > gradientResTau 4 => unreliable', () => {
    const samples: RingSample[] = [];
    for (let xi = 0; xi < 6; xi++) for (let yi = 0; yi < 4; yi++) samples.push(gray(xi * 10, yi * 10, (xi + yi) % 2 === 0 ? 168 : 88));
    expect(samples).toHaveLength(24);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(false);
    expect(plane.kind).toBe('unreliable');
    expect(plane.residual).toBeCloseTo(40, 10); // |168-128| = |88-128| = 40 for every sample
    expect(plane.rejectedFrac).toBe(0); // 40 <= outlierTau 48 — nothing rejected; the residual gate fires
    expect(plane.sampleCount).toBe(24);
  });

  it('empty-samples: [] => unreliable with the zero shape — sampleCount 0, residual Infinity, rejectedFrac 0', () => {
    const plane = fitBackgroundPlane([]);
    expect(plane.ok).toBe(false);
    expect(plane.kind).toBe('unreliable');
    expect(plane.alpha).toEqual([0, 0, 0]);
    expect(plane.beta).toEqual([0, 0, 0]);
    expect(plane.gamma).toEqual([0, 0, 0]);
    expect(plane.residual).toBe(Infinity);
    expect(plane.rejectedFrac).toBe(0);
    expect(plane.sampleCount).toBe(0);
  });

  it('degenerate-vertical-strip: all samples share one x => beta dropped (exactly 0), gradient along y still recovered', () => {
    const samples: RingSample[] = [];
    for (let y = 0; y < 20; y++) samples.push(gray(50, y, 100 + 2 * y));
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('gradient'); // span along y = 2*19 = 38 > 4
    expect(plane.beta[0]).toBe(0); // the constant axis is dropped deterministically
    expect(plane.gamma[0]).toBeCloseTo(2, 10);
    expect(plane.alpha[0]).toBeCloseTo(100, 10);
    expect(plane.sampleCount).toBe(20);
    for (const s of samples) {
      expect(plane.alpha[0]! + plane.beta[0]! * s.x + plane.gamma[0]! * s.y, `prediction at (${s.x},${s.y})`).toBeCloseTo(100 + 2 * s.y, 9);
    }
  });

  it('degenerate-horizontal-strip: all samples share one y => gamma dropped (exactly 0), gradient along x still recovered', () => {
    const samples: RingSample[] = [];
    for (let x = 0; x < 20; x++) samples.push(gray(x, 7, 100 + 2 * x));
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('gradient');
    expect(plane.gamma[0]).toBe(0);
    expect(plane.beta[0]).toBeCloseTo(2, 10);
    expect(plane.alpha[0]).toBeCloseTo(100, 10);
  });

  it('collinear-diagonal-strip: samples on the line y=x => the 2x2 system is singular and the x axis (equal variance, first in the deterministic tie-break) is kept', () => {
    const samples: RingSample[] = [];
    for (let i = 0; i < 20; i++) samples.push(gray(i, i, 100 + i)); // c = 100 + x + y along the diagonal
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('gradient'); // kept-axis span = 1*19 = 19 > 4
    expect(plane.beta[0]).toBeCloseTo(1, 10); // sxx >= syy => beta kept deterministically
    expect(plane.gamma[0]).toBe(0); // the weaker axis is dropped, not fitted
    expect(plane.alpha[0]).toBeCloseTo(100, 10);
    // the dropped-axis prediction still reproduces the data because y=x on every sample:
    for (const s of samples) {
      expect(plane.alpha[0]! + plane.beta[0]! * s.x + plane.gamma[0]! * s.y, `prediction at (${s.x},${s.y})`).toBeCloseTo(100 + s.x, 9);
    }
  });

  it('span-boundary: plane span exactly 4 => flat; span 5 => gradient (power-of-two fixtures keep the boundary arithmetic exact)', () => {
    // Two columns x in {0,16} (8 samples each, y 0..7 identical in both columns) — colors 200 vs 204
    // give beta = 256/1024 = 0.25 exactly, so the corner span = 0.25*16 = 4.0 exactly:
    const spanFour: RingSample[] = [];
    for (const y of [0, 1, 2, 3, 4, 5, 6, 7]) {
      spanFour.push(gray(0, y, 200), gray(16, y, 204));
    }
    const flat = fitBackgroundPlane(spanFour);
    expect(flat.ok).toBe(true);
    expect(flat.kind).toBe('flat'); // span <= flatSpanTau (4) is inclusive
    expect(flat.beta[0]).toBe(0.25);
    expect(flat.alpha[0]).toBe(200);
    expect(flat.residual).toBeCloseTo(0, 10);

    // colors 200 vs 205 => beta = 320/1024 = 0.3125 exactly, corner span = 5.0 exactly:
    const spanFive: RingSample[] = [];
    for (const y of [0, 1, 2, 3, 4, 5, 6, 7]) {
      spanFive.push(gray(0, y, 200), gray(16, y, 205));
    }
    const gradient = fitBackgroundPlane(spanFive);
    expect(gradient.ok).toBe(true);
    expect(gradient.kind).toBe('gradient'); // span > 4 with residual <= 4
    expect(gradient.beta[0]).toBe(0.3125);
    expect(gradient.alpha[0]).toBe(200);
  });
});

// ---------- determinism ----------

describe('text-removal contract: determinism', () => {
  it('double-run-deep-equal: identical sample lists => deep-equal results (bitwise IEEE-754 determinism, no hidden state)', () => {
    const noisy: RingSample[] = [];
    for (let xi = 0; xi < 6; xi++) for (let yi = 0; yi < 4; yi++) noisy.push(gray(xi * 10, yi * 10, (xi + yi) % 2 === 0 ? 168 : 88));
    const withOutliers: RingSample[] = [];
    for (const x of [0, 10, 20, 30]) for (const y of [0, 5, 10, 15, 20]) withOutliers.push(gray(x, y, 240));
    withOutliers.push(gray(5, 8, 32), gray(15, 10, 77), gray(25, 12, 254));
    for (const samples of [noisy, withOutliers, []]) {
      expect(fitBackgroundPlane(samples), `samples n=${samples.length}`).toEqual(fitBackgroundPlane(samples));
    }
  });
});
