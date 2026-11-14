// عقد تنظيف الفقاعات — اختبارات العقد النقي — STAGE 05 · PHASE 11 (FR-T5-002 · صف 11).
// الطبقة النقية في src/shared/cleaning/bubbleCleanup.ts تُثبَّت هنا حرفياً:
//   (1) BUBBLE_CLEANUP_BOUNDS — القيم الخمس عشرة المجمدة كلها (انحراف أي قيمة =
//       كسر للعقد — 15 عضواً بالمقاس لا بالافتراض) وختم الإصدار واتحادا
//       المسار/الأكواد (تثبيت زمن-التصريف الحرفي)؛
//   (2) validateBubbleCleanupParams — كل كود من الأكواد الاثني عشر يُطلَق على حقله،
//       اصطلاح المصدر الموثق (الغموض على maskDocumentId، الغياب على regionId،
//       السلسلة الفارغة لregionId حاضرة-المفتاح غائبة-المعرِّف)، المسارات
//       السعيدة (نمط الهندسة، نمط مستند القناع بغياب regionId — قانوني، المصفوفة
//       الفارغة للحماية، cloudPrompt يُفحص صيغةً متى حضر مهما كانت الطريقة،
//       maskVersion بلا فحص شكل هنا — لا كود له في الاتحاد المجمد)، وترتيب
//       «أول مشكلة تفوز» بتركيبات متعددة المخالفات؛
//   (3) fitInteriorPlane — عينات محسوبة يدوياً حصراً (مرآة حرفية لاختبارات
//       fitBackgroundPlane في P10 بعتبات الفقاعة): استرجاع المسطح/المتدرج بترجمة
//       المعاملات الدقيقة، رفض الشواذ على مرحلتين، بوابات الموثوقية (الناجون ≥ 16
//       — 16 تنجح و15 ترسب؛ المرفوضة > 0.4 — 0.4 بالضبط تنجح و21/51 ترسب)، بقايا
//       التصنيف (متوسط تشيبيشيف > 4 ⇒ غير موثوق)، المحاور المنحلة (ثابت/شريط
//       قطري) بإسقاط المحور الأضعف حتمياً، حد flatSpanTau (مدى 4 بالضبط ⇒ مسطح،
//       5 ⇒ متدرج)، المدى فوق زوايا مدى العينات (منحدر محصور في نطاق فرعي)،
//       أشكال الصفر/الواحدة/الأقل من 16، وحتمية الدورتين بالتساوي العميق؛
//   (4) countSmallInkBlobs — قانون الصندوق (≤ 8 عرضاً وارتفاعاً)، الاتصال
//       الرباعي (قطريان منفصلان)، قصّ المدى (الجزء داخل النافذة هو الموسوم)،
//       قانون الحبر (> 0)، والمخزن الأقصر من الأبعاد يُعامل خلفاً؛
//   (5) نقاء الوحدة — صفر أسطر استيراد في مصدر العقد حرفياً.
// قانون النقاء (مرآة ملف العقد نفسه): لا sharp ولا شبكة — استيرادات vitest
// ووحدة الخضوع للفحص حصراً (+ قراءة المصدر لنقائه).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BUBBLE_CLEANUP_BOUNDS,
  BUBBLE_CLEANUP_ENGINE_VERSION,
  countSmallInkBlobs,
  fitInteriorPlane,
  validateBubbleCleanupParams,
} from '@shared/cleaning/bubbleCleanup';
import type {
  BubbleCleanupIssueCode,
  BubbleCleanupRoute,
  BubblePlaneSample,
} from '@shared/cleaning/bubbleCleanup';

// ---------- مساعدات ----------

/** عينة جوف رمادية (r=g=b=v) — العينات تغيّر محوراً واحداً كل مرة. */
function gray(x: number, y: number, v: number): BubblePlaneSample {
  return { x, y, r: v, g: v, b: v };
}

/** رفض متوقع — يفشل بصوت عالٍ إن قبل المدققُ المدخلاتِ خطأً. */
function issueOf(p: unknown): { code: string; field: string } {
  const res = validateBubbleCleanupParams(p);
  if (res === null) {
    throw new Error(`expected a rejection but the params passed validation: ${JSON.stringify(p)}`);
  }
  return { code: res.code, field: res.field };
}

/** قبول متوقع — null حرفياً (لا قيمة عائدية أخرى في العقد). */
function accept(p: unknown): void {
  const res = validateBubbleCleanupParams(p);
  if (res !== null) {
    throw new Error(`expected acceptance but got ${res.code}@${res.field}`);
  }
}

/** نمط هندسة صالح أدنى — كل حالة سلبية تغيّر حقلاً واحداً بالضبط. */
function baseParams(): Record<string, unknown> {
  return { regionId: 'reg-1', method: 'traditional' };
}

/** مساواة نوعية حرفية زمن-التصريف (تثبيت الاتحادات المجمدة). */
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type ExpectTrue<T extends true> = T;
const ROUTE_UNION_PINNED: ExpectTrue<
  Equal<BubbleCleanupRoute, 'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'cloud-dispatch'>
> = true;
const ISSUE_CODE_UNION_PINNED: ExpectTrue<
  Equal<
    BubbleCleanupIssueCode,
    | 'PARAMS_NOT_OBJECT'
    | 'METHOD_INVALID'
    | 'BOTH_SOURCES'
    | 'NO_SOURCE'
    | 'REGION_ID_ABSENT'
    | 'REGION_ID_MALFORMED'
    | 'MASK_DOC_MALFORMED'
    | 'FILL_MODE_INVALID'
    | 'OVERRIDE_LOCKED_INVALID'
    | 'PROTECT_DOCS_INVALID'
    | 'CLOUD_PROMPT_INVALID'
    | 'REQUEST_META_INVALID'
  >
> = true;

/** قناع ثنائي خام للعدّاد (بنية كائن عادية — العقد بنيوي لا يستورد MaskBuffer). */
function blobMask(width: number, height: number, data: readonly number[]): { width: number; height: number; data: readonly number[] } {
  return { width, height, data };
}

/** تعبئة مستطيل داخل قناع العدّاد بالقيمة v. */
function paintRect(
  m: { width: number; data: number[] },
  x0: number,
  y0: number,
  w: number,
  h: number,
  v = 255,
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) m.data[y * m.width + x] = v;
  }
}

const FULL_BOUNDS = { minX: 0, minY: 0, maxX: 29, maxY: 29 };

// ---------- الحدود المجمدة + ختم الإصدار + الاتحادات ----------

describe('bubble-cleanup contract: frozen bounds, version stamp and unions', () => {
  it('bounds-literal-freeze: all 15 BUBBLE_CLEANUP_BOUNDS values pinned literally — drift is a contract break', () => {
    expect(BUBBLE_CLEANUP_BOUNDS).toEqual({
      borderGuardPx: 4,
      inkTau: 32,
      inkDilatePx: 1,
      smallBlobMaxDim: 8,
      textureBlobMinCount: 12,
      flatSpanTau: 4,
      gradientResTau: 4,
      outlierTau: 48,
      maxRejectFrac: 0.4,
      minSamples: 16,
      interiorStdTau: 10,
      interiorResidualTau: 8,
      residualTol: 8,
      gradientResidualMaxFrac: 0.005,
      maxSide: 12000,
    });
    expect(Object.keys(BUBBLE_CLEANUP_BOUNDS)).toHaveLength(15); // 15 members (measured, not assumed) — add/remove is a break
  });

  it('engine-version-stamp: BUBBLE_CLEANUP_ENGINE_VERSION === 1 literally', () => {
    expect(BUBBLE_CLEANUP_ENGINE_VERSION).toBe(1);
  });

  it('route-and-issue-code-unions: the 4-route and 12-code string-literal unions pinned at compile time (tsc drift = break)', () => {
    expect(ROUTE_UNION_PINNED, 'BubbleCleanupRoute union drifted').toBe(true);
    expect(ISSUE_CODE_UNION_PINNED, 'BubbleCleanupIssueCode union drifted').toBe(true);
  });
});

// ---------- validateBubbleCleanupParams: الأكواد الاثنا عشر ----------

describe('bubble-cleanup contract: validateBubbleCleanupParams — the twelve issue codes', () => {
  it('container-and-method: non-object params => PARAMS_NOT_OBJECT@params; anything but the two literal methods => METHOD_INVALID@method', () => {
    for (const bad of Object.freeze([null, undefined, 'str', 42, [], [{}, {}]])) {
      expect(issueOf(bad), `params=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'PARAMS_NOT_OBJECT', field: 'params' });
    }
    for (const bad of Object.freeze([undefined, null, 'cloud', 'Traditional', 'traditional ', 42, {}])) {
      expect(issueOf({ ...baseParams(), method: bad }), `method=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'METHOD_INVALID', field: 'method' });
    }
    accept({ ...baseParams(), method: 'traditional' });
    accept({ ...baseParams(), method: 'cloud-inpainting' });
  });

  it('source-law: both selectors => BOTH_SOURCES@maskDocumentId; neither => NO_SOURCE@regionId (documented field convention)', () => {
    expect(issueOf({ ...baseParams(), regionId: 'reg-1', maskDocumentId: 'md-1' })).toEqual({ code: 'BOTH_SOURCES', field: 'maskDocumentId' });
    expect(issueOf({ method: 'traditional' })).toEqual({ code: 'NO_SOURCE', field: 'regionId' });
    // null وundefined كلاهما «غياب مفتاح» لأي محدد:
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: null }).code).toBe('NO_SOURCE');
    expect(issueOf({ ...baseParams(), regionId: undefined, maskDocumentId: undefined }).code).toBe('NO_SOURCE');
    // null لأحدهما + حضور الآخر = الشكل القانوني غير الملتبس (نمط مستند القناع):
    accept({ ...baseParams(), regionId: null, maskDocumentId: 'md-1' });
    accept({ maskDocumentId: 'md-1', method: 'traditional' }); // regionId غائب كلياً — قانوني (11-8)
  });

  it('id-shape-laws: regionId "" => REGION_ID_ABSENT (present key, absent id); malformed regionId/maskDocumentId => their own codes; inclusive 1..128', () => {
    // المفتاح حاضر بقيمة غائبة (سلسلة فارغة) — كود مستقل عن سوء الشكل (مرآة P10 حيث كانت '' شكلاً سيئاً؛ هنا العقد يميزها):
    expect(issueOf({ ...baseParams(), regionId: '' })).toEqual({ code: 'REGION_ID_ABSENT', field: 'regionId' });
    // قانون المعرِّف المجمد ID_RE: [\w:.-]{1,128} — محارف ممنوعة، طول زائد، نوع خاطئ:
    for (const bad of Object.freeze(['has space', 'bad/id', 'x'.repeat(129), 42, true])) {
      expect(issueOf({ ...baseParams(), regionId: bad }), `regionId=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'REGION_ID_MALFORMED', field: 'regionId' });
    }
    // الحدود شاملة: محرف واحد و128 محرفاً يمران:
    accept({ ...baseParams(), regionId: 'x' });
    accept({ ...baseParams(), regionId: 'y'.repeat(128) });
    accept({ ...baseParams(), regionId: 'reg:zone.7-x' }); // كل فئات المحارف القانونية
    // نفس قانون المعرِّف على محدد مستند القناع (نمط مستند القناع — regionId غائب):
    for (const bad of Object.freeze(['bad id!', 'x'.repeat(129), 42, ''])) {
      expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: bad }), `maskDocumentId=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'MASK_DOC_MALFORMED', field: 'maskDocumentId' });
    }
    accept({ ...baseParams(), regionId: null, maskDocumentId: 'md-1' });
  });

  it('fill-mode-law: present non-ink/zone value => FILL_MODE_INVALID@fillMode; absent/null/ink/zone legal (shape-only — the engine derives the effective mode, 11-8)', () => {
    for (const bad of Object.freeze(['solid', 'INK', 'zone ', 42, ''])) {
      expect(issueOf({ ...baseParams(), fillMode: bad }), `fillMode=${JSON.stringify(bad)}`).toEqual({ code: 'FILL_MODE_INVALID', field: 'fillMode' });
    }
    accept({ ...baseParams() }); // غائب
    accept({ ...baseParams(), fillMode: undefined });
    accept({ ...baseParams(), fillMode: null });
    accept({ ...baseParams(), fillMode: 'ink' });
    accept({ ...baseParams(), fillMode: 'zone' });
  });

  it('override-locked-law: present non-boolean => OVERRIDE_LOCKED_INVALID@overrideLocked; true/false/absent/null legal', () => {
    for (const bad of Object.freeze(['yes', 1, 0, {}])) {
      expect(issueOf({ ...baseParams(), overrideLocked: bad }), `overrideLocked=${JSON.stringify(bad)}`).toEqual({ code: 'OVERRIDE_LOCKED_INVALID', field: 'overrideLocked' });
    }
    accept({ ...baseParams(), overrideLocked: true });
    accept({ ...baseParams(), overrideLocked: false });
    accept({ ...baseParams(), overrideLocked: null });
    accept({ ...baseParams() }); // غائب
  });

  it('protect-docs-law: non-array or ANY bad element (one bad element inside a good array) => PROTECT_DOCS_INVALID; empty array and valid ids legal', () => {
    for (const bad of Object.freeze(['nope', 42, {}, [42], ['ok', 'bad id'], [null], ['']])) {
      expect(issueOf({ ...baseParams(), protectDocumentIds: bad }), `protectDocumentIds=${JSON.stringify(bad)}`).toEqual({ code: 'PROTECT_DOCS_INVALID', field: 'protectDocumentIds' });
    }
    accept({ ...baseParams(), protectDocumentIds: [] }); // الفارغة = بلا حماية إضافية — قانونية
    accept({ ...baseParams(), protectDocumentIds: ['doc-1', 'doc:2.x'] });
  });

  it('cloud-prompt-law: non-string or blank-after-trim => CLOUD_PROMPT_INVALID@cloudPrompt — format checked whenever present, ANY method', () => {
    for (const bad of Object.freeze([42, '', '   ', '\t\n'])) {
      expect(issueOf({ ...baseParams(), cloudPrompt: bad }), `cloudPrompt=${JSON.stringify(bad)}`).toEqual({ code: 'CLOUD_PROMPT_INVALID', field: 'cloudPrompt' });
    }
    // تُفحص الصيغة متى حضرت حتى على المسار التقليدي (المسار يتجاهله لكن البوابة لا):
    expect(issueOf({ ...baseParams(), method: 'traditional', cloudPrompt: '   ' })).toEqual({ code: 'CLOUD_PROMPT_INVALID', field: 'cloudPrompt' });
    accept({ ...baseParams(), cloudPrompt: 'keep the screentone intact' });
    accept({ ...baseParams(), method: 'traditional', cloudPrompt: 'passed but ignored by the traditional route' });
  });

  it('request-meta-law: non-object container or any non-primitive / non-finite value => REQUEST_META_INVALID@requestMeta; null absent, empty object legal', () => {
    for (const bad of Object.freeze(['x', 42, []])) {
      expect(issueOf({ ...baseParams(), requestMeta: bad }), `requestMeta=${JSON.stringify(bad)}`).toEqual({ code: 'REQUEST_META_INVALID', field: 'requestMeta' });
    }
    accept({ ...baseParams(), requestMeta: null }); // null = غياب
    for (const badValue of Object.freeze([NaN, Infinity, -Infinity, null, undefined, {}, ['a']])) {
      expect(issueOf({ ...baseParams(), requestMeta: { origin: 'panel', bad: badValue } }), `value=${JSON.stringify(badValue) ?? 'undefined'}`).toEqual({ code: 'REQUEST_META_INVALID', field: 'requestMeta' });
    }
    accept({ ...baseParams(), requestMeta: { origin: 'panel', attempt: 2, dryRun: false, ratio: 0.25 } });
    accept({ ...baseParams(), requestMeta: {} }); // الكائن الفارغ خريطة فارغة قانونية
  });

  it('happy-paths: geometry mode, mask-doc mode (regionId absent — legal), full optional payload; maskVersion is NOT shape-checked here (no code in the frozen union)', () => {
    accept(baseParams()); // نمط الهندسة الأدنى
    accept({ regionId: 'reg-1', method: 'cloud-inpainting' });
    accept({ maskDocumentId: 'md-1', method: 'traditional' }); // regionId غائب كلياً
    accept({
      regionId: 'reg-1',
      maskVersion: 3,
      method: 'cloud-inpainting',
      fillMode: 'ink',
      cloudPrompt: 'remove the text only',
      overrideLocked: false,
      protectDocumentIds: [],
      requestMeta: { source: 'agent-panel', stage: 11, ruled: true },
    });
    // توثيق العقد: maskVersion لا كود له في الاتحاد المجمد — بوابة المخزن تصنف أي
    // نسخة لا تُحل MASK_VERSION_NOT_FOUND؛ المدقق النقي يقبل أي شكل:
    for (const unvalidated of Object.freeze([0, -1, NaN, 'two', null])) {
      accept({ ...baseParams(), maskVersion: unvalidated });
    }
  });
});

// ---------- validateBubbleCleanupParams: ترتيب أول-مشكلة-يفوز ----------

describe('bubble-cleanup contract: validateBubbleCleanupParams — deterministic first-issue order', () => {
  it('first-issue-wins: multi-violation combos report only the earlier check in the frozen order', () => {
    // الترتيب: الحاوية ← method ← المصدر (غموض/غياب) ← regionId (غائب/سوء شكل) ←
    // maskDocumentId ← fillMode ← overrideLocked ← protectDocumentIds ← cloudPrompt ← requestMeta.
    // method قبل غموض المصدر (حتى مع وجود المحدين معاً):
    expect(issueOf({ ...baseParams(), method: 'bogus', regionId: 'bad id!', maskDocumentId: 'md-1' })).toEqual({ code: 'METHOD_INVALID', field: 'method' });
    // الغموض قبل سوء شكل regionId:
    expect(issueOf({ ...baseParams(), regionId: 'bad id!', maskDocumentId: 'md-1' })).toEqual({ code: 'BOTH_SOURCES', field: 'maskDocumentId' });
    // الغموض قبل fillMode:
    expect(issueOf({ ...baseParams(), maskDocumentId: 'md-1', fillMode: 'bogus' }).code).toBe('BOTH_SOURCES');
    // غياب المصدر قبل fillMode:
    expect(issueOf({ method: 'traditional', fillMode: 'bogus' }).code).toBe('NO_SOURCE');
    // سوء شكل regionId قبل fillMode:
    expect(issueOf({ ...baseParams(), regionId: 'bad id!', fillMode: 'bogus' })).toEqual({ code: 'REGION_ID_MALFORMED', field: 'regionId' });
    // سوء شكل maskDocumentId قبل fillMode:
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: 'bad id!', fillMode: 'bogus' })).toEqual({ code: 'MASK_DOC_MALFORMED', field: 'maskDocumentId' });
    // fillMode قبل overrideLocked:
    expect(issueOf({ ...baseParams(), fillMode: 'bogus', overrideLocked: 'x' })).toEqual({ code: 'FILL_MODE_INVALID', field: 'fillMode' });
    // overrideLocked قبل protectDocumentIds:
    expect(issueOf({ ...baseParams(), overrideLocked: 'x', protectDocumentIds: [42] })).toEqual({ code: 'OVERRIDE_LOCKED_INVALID', field: 'overrideLocked' });
    // protectDocumentIds قبل cloudPrompt:
    expect(issueOf({ ...baseParams(), protectDocumentIds: [42], cloudPrompt: '  ' })).toEqual({ code: 'PROTECT_DOCS_INVALID', field: 'protectDocumentIds' });
    // cloudPrompt قبل requestMeta:
    expect(issueOf({ ...baseParams(), cloudPrompt: '  ', requestMeta: { x: NaN } })).toEqual({ code: 'CLOUD_PROMPT_INVALID', field: 'cloudPrompt' });
  });
});

// ---------- fitInteriorPlane: استرجاع المسطح/المتدرج ----------

describe('bubble-cleanup contract: fitInteriorPlane — flat and gradient recovery', () => {
  it('perfectly-flat: 24 uniform samples => kind flat, beta=gamma=0, span 0, residual 0, rejectedFrac 0, sampleCount 24', () => {
    const samples: BubblePlaneSample[] = [];
    for (const x of [0, 10, 20, 30]) for (const y of [0, 5, 10, 15, 20, 25]) samples.push(gray(x, y, 240));
    expect(samples).toHaveLength(24);
    const plane = fitInteriorPlane(samples);
    expect(plane.kind).toBe('flat');
    expect(plane.coefficients.alpha).toEqual([240, 240, 240]);
    expect(plane.coefficients.beta).toEqual([0, 0, 0]);
    expect(plane.coefficients.gamma).toEqual([0, 0, 0]);
    expect(plane.span).toBe(0);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.rejectedFrac).toBe(0);
    expect(plane.sampleCount).toBe(24);
  });

  it('linear-gradient-x: c = 100 + 0.05x recovered exactly — kind gradient, beta 0.05, span 9.5, alpha translation exact at every sample point', () => {
    const samples: BubblePlaneSample[] = [];
    for (let i = 0; i < 20; i++) for (const y of [0, 5]) samples.push(gray(i * 10, y, 100 + 0.05 * (i * 10)));
    expect(samples).toHaveLength(40); // >= minSamples 16
    const plane = fitInteriorPlane(samples);
    expect(plane.kind).toBe('gradient'); // span = 0.05*190 = 9.5 > flatSpanTau 4
    expect(plane.span).toBeCloseTo(9.5, 10);
    expect(plane.coefficients.beta[0]).toBeCloseTo(0.05, 10);
    expect(plane.coefficients.gamma[0]).toBeCloseTo(0, 10);
    expect(plane.coefficients.alpha[0]).toBeCloseTo(100, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.rejectedFrac).toBe(0);
    expect(plane.sampleCount).toBe(40);
    // ترجمة α دقيقة: التنقأ بالإحداثيات الخام يعيد إنتاج البيانات عند كل عينة:
    for (const s of samples) {
      expect(
        plane.coefficients.alpha[0]! + plane.coefficients.beta[0]! * s.x + plane.coefficients.gamma[0]! * s.y,
        `prediction at (${s.x},${s.y})`,
      ).toBeCloseTo(100 + 0.05 * s.x, 9);
    }
  });

  it('diagonal-gradient: c = 80 + 0.03x + 0.02y — both beta and gamma recovered, span ~9.4', () => {
    const samples: BubblePlaneSample[] = [];
    for (let i = 0; i <= 20; i++) for (const y of [0, 10, 20]) samples.push(gray(i * 15, y, 80 + 0.03 * (i * 15) + 0.02 * y));
    expect(samples).toHaveLength(63);
    const plane = fitInteriorPlane(samples);
    expect(plane.kind).toBe('gradient'); // span = 0.03*300 + 0.02*20 = 9.4 > 4
    expect(plane.span).toBeCloseTo(9.4, 10);
    expect(plane.coefficients.beta[0]).toBeCloseTo(0.03, 10);
    expect(plane.coefficients.gamma[0]).toBeCloseTo(0.02, 10);
    expect(plane.coefficients.alpha[0]).toBeCloseTo(80, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.sampleCount).toBe(63);
  });

  it('outlier-rejection-works: 20 clean + 3 huge outliers (balanced positions) => 3 rejected, refit on the clean 20 — alpha stays 240, not dragged', () => {
    const samples: BubblePlaneSample[] = [];
    for (const x of [0, 10, 20, 30]) for (const y of [0, 5, 10, 15, 20]) samples.push(gray(x, y, 240)); // 20 نظيفة
    // 3 شواد عند المثقل المجمّع — جاذبها على انحدار المرحلة الأولى معدوم:
    samples.push(gray(5, 8, 32), gray(15, 10, 32), gray(25, 12, 32));
    expect(samples).toHaveLength(23);
    const plane = fitInteriorPlane(samples);
    expect(plane.kind).toBe('flat');
    expect(plane.sampleCount).toBe(20); // العشرون النظيفة حصراً نجت
    expect(plane.rejectedFrac).toBeCloseTo(3 / 23, 10); // ~0.1304 — دون maxRejectFrac 0.4
    expect(plane.coefficients.alpha[0]).toBeCloseTo(240, 10); // ليس وسط المرحلة الأولى المنجذب (~211.3)
    expect(plane.coefficients.alpha[0]!).toBeGreaterThan(235);
    expect(plane.coefficients.beta[0]).toBeCloseTo(0, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
  });
});

// ---------- fitInteriorPlane: بوابات الموثوقية وحدودها ----------

describe('bubble-cleanup contract: fitInteriorPlane — reliability gates and their exact boundaries', () => {
  it('survivor-count-boundary: exactly 16 survivors passes (strict <); 15 survivors fails — both with a legal rejectedFrac', () => {
    // 16 ناجياً: 16 نظيفة عند 240 + 4 شواد معتدلة عند 140 بأزواج x متوازنة حول
    // الوسط (0..19) ⇒ مستوى المرحلة الأولى 220 بالضبط: النظيفة بقاياها 20 ≤ 48
    // تنجو والشاذة بقاياها 80 > 48 تُرفض:
    const s16: BubblePlaneSample[] = [];
    const outX16 = new Set([0, 15, 3, 12]); // أزواج تجمع 15 = 2*7.5
    for (let x = 0; x < 20; x++) s16.push(gray(x, 5, outX16.has(x) ? 140 : 240));
    const p16 = fitInteriorPlane(s16);
    expect(p16.kind).toBe('flat'); // 16 >= minSamples 16 — الحد شامل
    expect(p16.sampleCount).toBe(16);
    expect(p16.rejectedFrac).toBeCloseTo(4 / 20, 10); // 0.2 — قانوني
    expect(p16.coefficients.alpha[0]).toBeCloseTo(240, 10);

    // 15 ناجياً: 15 نظيفة + 4 شواد (19 كلية) ⇒ بوابة العدد الصارمة (< 16) ترسب:
    const s15: BubblePlaneSample[] = [];
    const outX15 = new Set([0, 18, 4, 14]); // أزواج تجمع 18 = 2*9
    for (let x = 0; x < 19; x++) s15.push(gray(x, 5, outX15.has(x) ? 140 : 240));
    const p15 = fitInteriorPlane(s15);
    expect(p15.kind).toBe('unreliable');
    expect(p15.sampleCount).toBe(15);
    expect(p15.rejectedFrac).toBeCloseTo(4 / 19, 10); // ~0.2105 — فرق قانوني والعدد هو من رسب
  });

  it('rejected-frac-boundary: exactly 0.4 (12 of 30) passes — the comparison is strict >; 21 of 51 (~0.4118) fails with 30 survivors >= 16', () => {
    // 18 نظيفة عند 240 + 12 شواد معتدلة عند 140، أزواج x تجمع 29 = 2*14.5 ⇒ مستوى
    // المرحلة الأولى 200 بالضبط: النظيفة بقاياها 40 ≤ 48 والشاذة 60 > 48:
    const s: BubblePlaneSample[] = [];
    const outlierX = new Set([2, 27, 3, 26, 5, 24, 8, 21, 9, 20, 14, 15]);
    for (let x = 0; x < 30; x++) s.push(gray(x, 5, outlierX.has(x) ? 140 : 240));
    expect(outlierX.size).toBe(12);
    const p = fitInteriorPlane(s);
    expect(p.kind).toBe('flat'); // 1 - 18/30 === 0.4 في IEEE-754 حرفياً — ليس > 0.4
    expect(p.rejectedFrac).toBe(0.4);
    expect(p.sampleCount).toBe(18);
    expect(p.coefficients.alpha[0]).toBeCloseTo(240, 10);

    // 21 من 51 مرفوضة (30 ناجياً ≥ 16) ⇒ بوابة النسبة وحدها ترسب:
    const m: BubblePlaneSample[] = [];
    const outX = new Set<number>([...Array.from({ length: 10 }, (_, i) => i), 25, ...Array.from({ length: 10 }, (_, i) => 41 + i)]);
    for (let x = 0; x < 51; x++) m.push(gray(x, 5, outX.has(x) ? 140 : 240));
    expect(outX.size).toBe(21);
    const pm = fitInteriorPlane(m);
    expect(pm.kind).toBe('unreliable');
    expect(pm.sampleCount).toBe(30); // الناجون كثرة كافية — بوابة النسبة هي التي أطلقت
    expect(pm.rejectedFrac).toBeCloseTo(21 / 51, 10);
    expect(pm.rejectedFrac).toBeGreaterThan(0.4); // ~0.4118 — الصارم > يشتعل
  });

  it('early-unreliable-shapes: [] => zero shape with residual Infinity; 1 sample => unreliable by count with alpha = the color; 10 samples => unreliable before any rejection', () => {
    const empty = fitInteriorPlane([]);
    expect(empty.kind).toBe('unreliable');
    expect(empty.coefficients.alpha).toEqual([0, 0, 0]);
    expect(empty.coefficients.beta).toEqual([0, 0, 0]);
    expect(empty.coefficients.gamma).toEqual([0, 0, 0]);
    expect(empty.span).toBe(0);
    expect(empty.residual).toBe(Infinity);
    expect(empty.rejectedFrac).toBe(0);
    expect(empty.sampleCount).toBe(0);

    // عينة واحدة: المحوران ثابتان ⇒ مستوى ثابت بلون العينة — الرسوب بالعدد حصراً:
    const single = fitInteriorPlane([gray(7, 9, 200)]);
    expect(single.kind).toBe('unreliable');
    expect(single.coefficients.alpha).toEqual([200, 200, 200]);
    expect(single.span).toBe(0);
    expect(single.residual).toBeCloseTo(0, 10);
    expect(single.rejectedFrac).toBe(0); // لم تُنفَّذ مرحلة رفض — 1 < minSamples أصلاً
    expect(single.sampleCount).toBe(1);

    const ten: BubblePlaneSample[] = [];
    for (const x of [0, 10, 20, 30, 40]) for (const y of [0, 5]) ten.push(gray(x, y, 200));
    const tooFew = fitInteriorPlane(ten);
    expect(tooFew.kind).toBe('unreliable');
    expect(tooFew.sampleCount).toBe(10);
    expect(tooFew.rejectedFrac).toBe(0);
    expect(tooFew.residual).toBeCloseTo(0, 10); // رسوب بالعدد لا بالبقايا
  });

  it('high-residual-gate: balanced +/-40 chessboard => mean Chebyshev exactly 40 > gradientResTau 4 => unreliable, nothing rejected (40 <= outlierTau 48)', () => {
    const samples: BubblePlaneSample[] = [];
    for (let xi = 0; xi < 6; xi++) for (let yi = 0; yi < 4; yi++) samples.push(gray(xi * 10, yi * 10, (xi + yi) % 2 === 0 ? 168 : 88));
    expect(samples).toHaveLength(24);
    const plane = fitInteriorPlane(samples);
    expect(plane.kind).toBe('unreliable');
    expect(plane.span).toBe(0); // مستوى ثابت (لا ميل) — الرسوب بالبقايا لا بالمدى
    expect(plane.residual).toBeCloseTo(40, 10); // |168-128| = |88-128| = 40 لكل عينة
    expect(plane.rejectedFrac).toBe(0); // 40 ≤ outlierTau 48 — بوابة البقايا هي التي أطلقت
    expect(plane.sampleCount).toBe(24);
  });
});

// ---------- fitInteriorPlane: المحاور المنحلة + حد المدى ----------

describe('bubble-cleanup contract: fitInteriorPlane — degenerate axes and the span boundary', () => {
  it('degenerate-strips: constant x => beta dropped (exactly 0); constant y => gamma dropped; collinear y=x => the 2x2 system is singular and x (equal variance, deterministic tie-break) is kept', () => {
    // شريط عمودي: كل العينات تشترك في x:
    const v: BubblePlaneSample[] = [];
    for (let y = 0; y < 20; y++) v.push(gray(50, y, 100 + 2 * y));
    const pv = fitInteriorPlane(v);
    expect(pv.kind).toBe('gradient'); // span = 2*19 = 38 > 4
    expect(pv.span).toBeCloseTo(38, 10);
    expect(pv.coefficients.beta[0]).toBe(0); // المحور الثابت يُسقط حتمياً
    expect(pv.coefficients.gamma[0]).toBeCloseTo(2, 10);
    expect(pv.coefficients.alpha[0]).toBeCloseTo(100, 10);
    for (const s of v) {
      expect(
        pv.coefficients.alpha[0]! + pv.coefficients.beta[0]! * s.x + pv.coefficients.gamma[0]! * s.y,
        `prediction at (${s.x},${s.y})`,
      ).toBeCloseTo(100 + 2 * s.y, 9);
    }

    // شريط أفقي: كل العينات تشترك في y:
    const h: BubblePlaneSample[] = [];
    for (let x = 0; x < 20; x++) h.push(gray(x, 7, 100 + 2 * x));
    const ph = fitInteriorPlane(h);
    expect(ph.kind).toBe('gradient');
    expect(ph.span).toBeCloseTo(38, 10);
    expect(ph.coefficients.gamma[0]).toBe(0);
    expect(ph.coefficients.beta[0]).toBeCloseTo(2, 10);
    expect(ph.coefficients.alpha[0]).toBeCloseTo(100, 10);

    // شريط قطري: العينات على خط y=x ⇒ محدِّد 2×2 معدوم — الأكبر تبايناً يبقى
    // (sxx >= syy في التعادل ⇒ beta):
    const cl: BubblePlaneSample[] = [];
    for (let i = 0; i < 20; i++) cl.push(gray(i, i, 100 + i)); // c = 100 + x + y على القطر
    const pc = fitInteriorPlane(cl);
    expect(pc.kind).toBe('gradient'); // مدى المحور المُبقى = 1*19 = 19 > 4
    expect(pc.span).toBeCloseTo(19, 10);
    expect(pc.coefficients.beta[0]).toBeCloseTo(1, 10);
    expect(pc.coefficients.gamma[0]).toBe(0); // المحور الأضعف يُسقط لا يُلاحم
    expect(pc.coefficients.alpha[0]).toBeCloseTo(100, 10);
  });

  it('span-boundary: plane span exactly 4 => flat; 5 => gradient (power-of-two fixtures keep the boundary arithmetic exact)', () => {
    // عمودان x ∈ {0,16} (8 عينات لكل عمود) بلونين 200/204 ⇒ beta = 256/1024 = 0.25
    // بالضبط فمدى الزوايا = 0.25*16 = 4.0 بالضبط:
    const spanFour: BubblePlaneSample[] = [];
    for (const y of [0, 1, 2, 3, 4, 5, 6, 7]) {
      spanFour.push(gray(0, y, 200), gray(16, y, 204));
    }
    const flat = fitInteriorPlane(spanFour);
    expect(flat.kind).toBe('flat'); // span <= flatSpanTau (4) شامل
    expect(flat.span).toBe(4);
    expect(flat.coefficients.beta[0]).toBe(0.25);
    expect(flat.coefficients.alpha[0]).toBe(200);
    expect(flat.residual).toBeCloseTo(0, 10);

    // لونان 200/205 ⇒ beta = 320/1024 = 0.3125 بالضبط فمدى الزوايا = 5.0 بالضبط:
    const spanFive: BubblePlaneSample[] = [];
    for (const y of [0, 1, 2, 3, 4, 5, 6, 7]) {
      spanFive.push(gray(0, y, 200), gray(16, y, 205));
    }
    const gradient = fitInteriorPlane(spanFive);
    expect(gradient.kind).toBe('gradient'); // span > 4 مع بقايا ≤ 4
    expect(gradient.span).toBe(5);
    expect(gradient.coefficients.beta[0]).toBe(0.3125);
    expect(gradient.coefficients.alpha[0]).toBe(200);
  });

  it('span-over-sample-extent: the span is measured over the corners of the SAMPLE extent — the same slope classifies by extent, not by canvas', () => {
    // نفس الميل 2/بكسل: فوق مدى x ∈ [100..110] (11 عموداً) ⇒ مدى 20 > 4 ⇒ متدرج:
    const sub: BubblePlaneSample[] = [];
    for (let x = 100; x <= 110; x++) for (const y of [0, 3]) sub.push(gray(x, y, 150 + 2 * (x - 100)));
    const ps = fitInteriorPlane(sub);
    expect(ps.kind).toBe('gradient');
    expect(ps.span).toBeCloseTo(20, 10);

    // الميل نفسه فوق مدى عمودين (x ∈ [100..101]) ⇒ مدى 2 ≤ 4 ⇒ مسطح — المدى
    // المكاني للعينات هو المرجع لا أي إحداثي صورة أوسع:
    const tiny: BubblePlaneSample[] = [];
    for (let x = 100; x <= 101; x++) for (const y of [0, 3, 6, 9, 12, 15, 18, 21]) tiny.push(gray(x, y, 150 + 2 * (x - 100)));
    const pt = fitInteriorPlane(tiny);
    expect(pt.kind).toBe('flat');
    expect(pt.span).toBeCloseTo(2, 10);
  });
});

// ---------- countSmallInkBlobs (بدائية وسم النقش — 11-5) ----------

describe('bubble-cleanup contract: countSmallInkBlobs — the 11-5 texture primitive', () => {
  it('bbox-size-law: small <=> bbox width AND height <= maxDim — 8x8 counts, 9x8 (too wide) and 8x9 (too tall) do not', () => {
    // كتلة 8×8 وحيدة في المنتصف وكل ما عداها فارغ:
    let m = { width: 30, height: 30, data: new Array<number>(30 * 30).fill(0) };
    paintRect(m, 11, 11, 8, 8);
    expect(countSmallInkBlobs(blobMask(30, 30, m.data), FULL_BOUNDS, 8)).toBe(1);
    // أعرض بعقلة واحدة ⇒ ليست صغيرة (قانون العرض):
    m = { width: 30, height: 30, data: new Array<number>(30 * 30).fill(0) };
    paintRect(m, 11, 11, 9, 8);
    expect(countSmallInkBlobs(blobMask(30, 30, m.data), FULL_BOUNDS, 8)).toBe(0);
    // أطول بعقلة واحدة ⇒ ليست صغيرة (قانون الارتفاع):
    m = { width: 30, height: 30, data: new Array<number>(30 * 30).fill(0) };
    paintRect(m, 11, 11, 8, 9);
    expect(countSmallInkBlobs(blobMask(30, 30, m.data), FULL_BOUNDS, 8)).toBe(0);
  });

  it('connectivity-law: 13 isolated single-pixel blobs => 13; two pixels touching DIAGONALLY ONLY are two blobs (4-connectivity); an L (corner-turning path) is one', () => {
    // 13 بكسلاً معزولاً:
    const iso = { width: 40, height: 40, data: new Array<number>(40 * 40).fill(0) };
    for (let d = 0; d < 13; d++) iso.data[(2 + Math.floor(d / 7) * 3) * 40 + (2 + (d % 7) * 3)] = 255;
    expect(countSmallInkBlobs(blobMask(40, 40, iso.data), { minX: 0, minY: 0, maxX: 39, maxY: 39 }, 8)).toBe(13);
    // قطريان يلتقيان زاويةً فقط: الارتباط الرباعي لا يصلهما ⇒ كتلتان:
    const diag = { width: 20, height: 20, data: new Array<number>(20 * 20).fill(0) };
    diag.data[5 * 20 + 5] = 255;
    diag.data[6 * 20 + 6] = 255;
    expect(countSmallInkBlobs(blobMask(20, 20, diag.data), { minX: 0, minY: 0, maxX: 19, maxY: 19 }, 8)).toBe(2);
    // L: ذراع رأسية + ذراع أفقية تلتقيان ببكسل الزاوية ⇒ كتلة واحدة بصندوق 8×8 ⇒ صغيرة:
    const ell = { width: 30, height: 30, data: new Array<number>(30 * 30).fill(0) };
    paintRect(ell, 10, 0, 1, 8); // x=10, y=0..7
    paintRect(ell, 10, 7, 8, 1); // y=7, x=10..17
    expect(countSmallInkBlobs(blobMask(30, 30, ell.data), FULL_BOUNDS, 8)).toBe(1);
  });

  it('bounds-window-law: labeling is restricted to the bounds window — a straddling blob counts by its IN-WINDOW part; a fully-outside blob is invisible', () => {
    // شريط 12×4: داخل المدى الكامل ليس صغيراً (12 > 8):
    const m = { width: 30, height: 30, data: new Array<number>(30 * 30).fill(0) };
    paintRect(m, 5, 10, 12, 4);
    expect(countSmallInkBlobs(blobMask(30, 30, m.data), FULL_BOUNDS, 8)).toBe(0);
    // القصّ على الأعمدة [0..10]: الجزء داخل النافذة 6×4 ⇒ يوسَم صغيراً — سلوك
    // التسمية داخل نافذة المدى حرفياً (المستدعي السليم يمر مدى الجوف المرسوم):
    expect(countSmallInkBlobs(blobMask(30, 30, m.data), { minX: 0, minY: 0, maxX: 10, maxY: 29 }, 8)).toBe(1);
    // كتلة خارج المدى كلياً ⇒ غير مرئية:
    expect(countSmallInkBlobs(blobMask(30, 30, m.data), { minX: 0, minY: 0, maxX: 4, maxY: 29 }, 8)).toBe(0);
  });

  it('ink-value-law-and-short-data: any value > 0 is ink (1 counts); pixels beyond a short data array are background; double-run determinism', () => {
    // القيمة 1 حبرٌ (القانون: بيانات[i] > 0 لا ثنينة مسبقة):
    let m = { width: 20, height: 20, data: new Array<number>(20 * 20).fill(0) };
    paintRect(m, 5, 5, 2, 2, 1);
    expect(countSmallInkBlobs(blobMask(20, 20, m.data), { minX: 0, minY: 0, maxX: 19, maxY: 19 }, 8)).toBe(1);
    // مخزن أقصر من الأبعاد: البكسل خارج البيانات يُعامل خلفاً — بكسل واحد فقط:
    const short = blobMask(10, 10, [255]);
    expect(countSmallInkBlobs(short, { minX: 0, minY: 0, maxX: 9, maxY: 9 }, 8)).toBe(1);
    // الحتمية — دورتان متساويتان على مشهد مختلط:
    m = { width: 30, height: 30, data: new Array<number>(30 * 30).fill(0) };
    paintRect(m, 11, 11, 8, 8);
    paintRect(m, 3, 3, 9, 8);
    m.data[0] = 255;
    m.data[29 * 30 + 29] = 1;
    const bounds = FULL_BOUNDS;
    expect(countSmallInkBlobs(blobMask(30, 30, m.data), bounds, 8)).toBe(countSmallInkBlobs(blobMask(30, 30, m.data), bounds, 8));
  });
});

// ---------- الحتمية + نقاء الوحدة ----------

describe('bubble-cleanup contract: determinism and source purity', () => {
  it('double-run-deep-equal: identical sample lists => deep-equal fitInteriorPlane results (bitwise IEEE-754, no hidden state)', () => {
    const noisy: BubblePlaneSample[] = [];
    for (let xi = 0; xi < 6; xi++) for (let yi = 0; yi < 4; yi++) noisy.push(gray(xi * 10, yi * 10, (xi + yi) % 2 === 0 ? 168 : 88));
    const withOutliers: BubblePlaneSample[] = [];
    for (const x of [0, 10, 20, 30]) for (const y of [0, 5, 10, 15, 20]) withOutliers.push(gray(x, y, 240));
    withOutliers.push(gray(5, 8, 32), gray(15, 10, 77), gray(25, 12, 254));
    for (const samples of [noisy, withOutliers, []]) {
      expect(fitInteriorPlane(samples), `samples n=${samples.length}`).toEqual(fitInteriorPlane(samples));
    }
  });

  it('contract-import-freeze: the contract source has ZERO import statements — the pure layer stands alone (/^import/m must not match)', () => {
    const src = readFileSync(join(process.cwd(), 'src', 'shared', 'cleaning', 'bubbleCleanup.ts'), 'utf8');
    expect(/^import/m.test(src), 'src/shared/cleaning/bubbleCleanup.ts must contain no import statements').toBe(false);
    expect(src.includes('require('), 'the contract source must contain no require() calls').toBe(false);
    // كل ملف العقد تعليقات وإعلانات نقية — تُستهلك من main والمعاينة معاً بلا وسطاء.
  });
});
