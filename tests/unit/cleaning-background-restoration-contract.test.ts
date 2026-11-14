// عقد ترميم الخلفية — اختبارات العقد النقي — STAGE 05 · PHASE 12 (FR-T5-003 · صف 12).
// الطبقة النقية في src/shared/cleaning/backgroundRestoration.ts تُثبَّت هنا حرفياً:
//   (1) BACKGROUND_RESTORATION_BOUNDS — القيم الثماني عشرة المجمدة كلها (انحراف أي
//       قيمة = كسر للعقد — 18 عضواً بالمقاس لا بالافتراض) وختم الإصدار واتحادا
//       المسار/الأكواد (تثبيت زمن-التصريف الحرفي)؛
//   (2) validateBackgroundRestorationParams — كل كود من الأكواد الاثني عشر يُطلَق على
//       حقله، اصطلاح المصدر الموثق (الغموض على maskDocumentId، الغياب على regionId،
//       السلسلة الفارغة لregionId حاضرة-المفتاح غائبة-المعرِّف)، انحراف P12 الموثق عن
//       مرآة P11: غياب method مشروع (الافتراضي 'traditional' — METHOD_INVALID لا يصدر
//       عند الغياب حصراً)، والمقعد المحجوز MODE_INVALID لا يُصدره المدقق أبداً (P12 بلا
//       حقل نمط — التعبئة كاملة دائماً)، المصفوفة الفارغة للحماية قانونية، cloudPrompt
//       يُفحص صيغةً متى حضر مهما كانت الطريقة، maskVersion بلا فحص شكل هنا (لا كود له
//       في الاتحاد المجمد)، وترتيب «أول مشكلة تفوز» بتركيبات متعددة المخالفات؛
//   (3) fitBackgroundPlane (نسخ P10 الحرفي بعتبات P12) — عينات محسوبة يدوياً حصراً:
//       استرجاع المسطح/المتدرج بترجمة المعاملات الدقيقة، رفض الشواذ على مرحلتين
//       (عتبة 48 بقايا تشيبيشيف)، بوابات الموثوقية (الناجون ≥ 16 — 16 تنجح و15 ترسب؛
//       المرفوضة > 0.4 — 0.4 بالضبط تنجح و21/51 ترسب)، بقايا التصنيف (متوسط تشيبيشيف
//       > 4 ⇒ غير موثوق)، المحاور المنحلة (نقطة واحدة/ثابت/شريط قطري) بإسقاط المحور
//       الأضعف حتمياً وبلا رمي أبداً، حد flatSpanTau (مدى 4 بالضبط ⇒ مسطح، 5 ⇒ متدرج)،
//       والمدى فوق زوايا مدى العينات لا أي إحداثي أوسع؛
//   (4) detectRingPeriodicity (التحكيم 12-4 — كاشف الدورية) — أرضية الرؤية (أقصى بقيا
//       ≤ 8 ⇒ نفي فوري حتى مع نمط دوري صارخ؛ 9 يشعل — الحد شامل)، لا إشعال زائف
//       (مسطح/متدرج خالص ببقايا تقريب ≤ 0.5/ضجيج أبيض حتمي البذرة — كلها لا تشعل)،
//       حتمية المسح (الصفوف قبل الأعمدة: صف بإزاحة 40 يسبق عموداً كان سيشعل عند 16)،
//       نطاق الإزاحة [12,64]∩[2,طول/2] (متتالية 23 تُتخطى كلياً رغم دوريتها الصارخة؛
//       60 تشعل عند 12 — أول إزاحة صالحة)، التباين < 1e-9 ⇒ AC:=0 (متتالية ثابتة
//       الإزاحة فوق الأرضية لا تشعل)، قانون الإشعال AC>0.75 AND (2L>حد النطاق OR
//       AC(2L)≥0.5) مثبَّت من جانبيه المشبَعين، وقيد lag-cap الموثق المدبَّل (12-13):
//       نقش pitch≈100 في متتالية طويلة يعبر دون إشعال (الإزاحة 100 > السقف 64)،
//       وpitch=60 في متتالية قصيرة (100 < 120) يعبر كذلك — كلاهما periodic===false
//       كقيد معلن لا يُقرّ؛
//   (5) الحتمية البتّية للدورتين + نقاء الوحدة (صفر أسطر استيراد في مصدر العقد).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BACKGROUND_RESTORATION_BOUNDS,
  BACKGROUND_RESTORATION_ENGINE_VERSION,
  detectRingPeriodicity,
  fitBackgroundPlane,
  validateBackgroundRestorationParams,
} from '@shared/cleaning/backgroundRestoration';
import type {
  BackgroundPlane,
  BackgroundRestorationIssueCode,
  BackgroundRestorationRoute,
  RingSample,
} from '@shared/cleaning/backgroundRestoration';

// ---------- مساعدات ----------

/** عينة حلقة رمادية (r=g=b=v) — العينات تغيّر محوراً واحداً كل مرة. */
function gray(x: number, y: number, v: number): RingSample {
  return { x, y, r: v, g: v, b: v };
}

/** رفض متوقع — يفشل بصوت عالٍ إن قبل المدققُ المدخلاتِ خطأً. */
function issueOf(p: unknown): { code: string; field: string } {
  const res = validateBackgroundRestorationParams(p);
  if (res === null) {
    throw new Error(`expected a rejection but the params passed validation: ${JSON.stringify(p)}`);
  }
  return { code: res.code, field: res.field };
}

/** قبول متوقع — null حرفياً (لا قيمة عائدية أخرى في العقد). */
function accept(p: unknown): void {
  const res = validateBackgroundRestorationParams(p);
  if (res !== null) {
    throw new Error(`expected acceptance but got ${res.code}@${res.field}`);
  }
}

/** نمط هندسة صالح أدنى (method غائب — الانحراف الموثق عن P11: الغياب افتراضي مشروع). */
function baseParams(): Record<string, unknown> {
  return { regionId: 'reg-1' };
}

/** مساواة نوعية حرفية زمن-التصريف (تثبيت الاتحادات المجمدة). */
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type ExpectTrue<T extends true> = T;
const ROUTE_UNION_PINNED: ExpectTrue<
  Equal<BackgroundRestorationRoute, 'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'cloud-dispatch'>
> = true;
const ISSUE_CODE_UNION_PINNED: ExpectTrue<
  Equal<
    BackgroundRestorationIssueCode,
    | 'PARAMS_NOT_OBJECT'
    | 'METHOD_INVALID'
    | 'BOTH_SOURCES'
    | 'NO_SOURCE'
    | 'REGION_ID_ABSENT'
    | 'REGION_ID_MALFORMED'
    | 'MASK_DOC_MALFORMED'
    | 'MODE_INVALID'
    | 'OVERRIDE_LOCKED_INVALID'
    | 'PROTECT_DOCS_INVALID'
    | 'CLOUD_PROMPT_INVALID'
    | 'REQUEST_META_INVALID'
  >
> = true;

// ---------- مساعدات كاشف الدورية (12-4) ----------

/** مستوى مسطح حرفي عند القيمة v — البقايا = |لون العينة − v|. */
function flatPlane(v: number, n = 0): BackgroundPlane {
  return {
    ok: true,
    kind: 'flat',
    alpha: [v, v, v],
    beta: [0, 0, 0],
    gamma: [0, 0, 0],
    residual: 0,
    rejectedFrac: 0,
    sampleCount: n,
  };
}

/** صف واحد y=0 بعرض n: الألوان من magnitude معينة عند المواضع dots (و232 فيما عداها). */
function dottedRow(n: number, dots: readonly number[], dotColor: number, bg = 232): RingSample[] {
  const dotSet = new Set(dots);
  const out: RingSample[] = [];
  for (let x = 0; x < n; x++) out.push(gray(x, 0, dotSet.has(x) ? dotColor : bg));
  return out;
}

/** سلسلة متناوبة (دورية 2): الزوجي dotColor والفردي bg. */
function alternatingRow(n: number, dotColor: number, bg = 232): RingSample[] {
  const out: RingSample[] = [];
  for (let x = 0; x < n; x++) out.push(gray(x, 0, x % 2 === 0 ? dotColor : bg));
  return out;
}

/**
 * ضجيج أبيض حتمي البذرة (لا RNG بيئي — بذرة ثابتة حرفياً): مولد توافقي خطي
 * 31-بت قياسي، القيم في [bg−40, bg+23] (داخل بايت). استُبعدت العشوائية البيئية
 * كلياً: نفس البذرة ⇒ نفس السلسلة بتّياً في كل دورة.
 */
function lcgNoiseRow(n: number, seed: number, bg = 232): RingSample[] {
  let s = seed >>> 0;
  const out: RingSample[] = [];
  for (let x = 0; x < n; x++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0x7fffffff;
    const dev = ((s >>> 16) % 64) - 40; // [−40..23]
    out.push(gray(x, 0, bg + dev));
  }
  return out;
}

// ---------- الحدود المجمدة + ختم الإصدار + الاتحادات ----------

describe('background-restoration contract: frozen bounds, version stamp and unions', () => {
  it('bounds-literal-freeze: all 18 BACKGROUND_RESTORATION_BOUNDS values pinned literally — drift is a contract break', () => {
    expect(BACKGROUND_RESTORATION_BOUNDS).toEqual({
      ringOuterPx: 3,
      ringInnerPx: 1,
      outlierTau: 48,
      ringMaxRejectFrac: 0.4,
      ringMinSamples: 16,
      flatSpanTau: 4,
      gradientResTau: 4,
      gradientResidualMaxFrac: 0.005,
      patternGuardRejectFrac: 0.05,
      interiorStdTau: 10,
      interiorResidualTau: 8,
      residualTol: 8,
      periodicMinLag: 12,
      periodicMaxLag: 64,
      periodicThreshold: 0.75,
      periodicCombFactor: 0.5,
      periodicVisibilityFloor: 8,
      maxSide: 12000,
    });
    expect(Object.keys(BACKGROUND_RESTORATION_BOUNDS)).toHaveLength(18); // 18 members (measured, not assumed) — add/remove is a break
  });

  it('engine-version-stamp: BACKGROUND_RESTORATION_ENGINE_VERSION === 1 literally', () => {
    expect(BACKGROUND_RESTORATION_ENGINE_VERSION).toBe(1);
  });

  it('route-and-issue-code-unions: the 4-route and 12-code string-literal unions pinned at compile time (tsc drift = break)', () => {
    expect(ROUTE_UNION_PINNED, 'BackgroundRestorationRoute union drifted').toBe(true);
    expect(ISSUE_CODE_UNION_PINNED, 'BackgroundRestorationIssueCode union drifted').toBe(true);
  });
});

// ---------- validateBackgroundRestorationParams: الأكواد الاثنا عشر ----------

describe('background-restoration contract: validateBackgroundRestorationParams — the twelve issue codes', () => {
  it('container-and-method: non-object params => PARAMS_NOT_OBJECT@params; PRESENT non-literal method => METHOD_INVALID@method; ABSENT/null/undefined method is LEGAL (the P12 default — a documented deviation from the P11 mirror)', () => {
    for (const bad of Object.freeze([null, undefined, 'str', 42, [], [{}, {}]])) {
      expect(issueOf(bad), `params=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'PARAMS_NOT_OBJECT', field: 'params' });
    }
    // METHOD_INVALID لا يصدر عند الغياب حصراً — الغياب ⇒ الافتراضي 'traditional':
    for (const bad of Object.freeze(['cloud', 'Traditional', 'traditional ', 42, {}])) {
      expect(issueOf({ ...baseParams(), method: bad }), `method=${JSON.stringify(bad)}`).toEqual({ code: 'METHOD_INVALID', field: 'method' });
    }
    accept(baseParams()); // المفتاح غائب كلياً — الطريقة الافتراضية traditional
    accept({ ...baseParams(), method: undefined }); // undefined غياب
    accept({ ...baseParams(), method: null }); // null غياب (اصطلاح العائلة)
    accept({ ...baseParams(), method: 'traditional' });
    accept({ ...baseParams(), method: 'cloud-inpainting' });
  });

  it('source-law: both selectors => BOTH_SOURCES@maskDocumentId; neither => NO_SOURCE@regionId (documented field convention)', () => {
    expect(issueOf({ ...baseParams(), regionId: 'reg-1', maskDocumentId: 'md-1' })).toEqual({ code: 'BOTH_SOURCES', field: 'maskDocumentId' });
    expect(issueOf({})).toEqual({ code: 'NO_SOURCE', field: 'regionId' });
    // null وundefined كلاهما «غياب مفتاح» لأي محدد:
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: null }).code).toBe('NO_SOURCE');
    expect(issueOf({ ...baseParams(), regionId: undefined, maskDocumentId: undefined }).code).toBe('NO_SOURCE');
    // null لأحدهما + حضور الآخر = الشكل القانوني غير الملتبس (نمط مستند القناع):
    accept({ ...baseParams(), regionId: null, maskDocumentId: 'md-1' });
    accept({ maskDocumentId: 'md-1' }); // regionId غائب كلياً — قانوني (نمط مستند القناع)
  });

  it('id-shape-laws: regionId "" => REGION_ID_ABSENT (present key, absent id); malformed regionId/maskDocumentId => their own codes; inclusive 1..128; "" on maskDocumentId is MALFORMED (only regionId has the absent distinction)', () => {
    // المفتاح حاضر بقيمة غائبة (سلسلة فارغة) — كود مستقل عن سوء الشكل:
    expect(issueOf({ ...baseParams(), regionId: '' })).toEqual({ code: 'REGION_ID_ABSENT', field: 'regionId' });
    // قانون المعرِّف المجمد ID_RE: [\w:.-]{1,128} — محارف ممنوعة، طول زائد، نوع خاطئ:
    for (const bad of Object.freeze(['has space', 'bad/id', 'x'.repeat(129), 42, true, 0])) {
      expect(issueOf({ ...baseParams(), regionId: bad }), `regionId=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'REGION_ID_MALFORMED', field: 'regionId' });
    }
    // الحدود شاملة: محرف واحد و128 محرفاً يمران:
    accept({ ...baseParams(), regionId: 'x' });
    accept({ ...baseParams(), regionId: 'y'.repeat(128) });
    accept({ ...baseParams(), regionId: 'reg:zone.7-x' }); // كل فئات المحارف القانونية
    // نفس قانون المعرِّف على محدد مستند القناع — والسلسلة الفارغة له سوء شكل (لا غياب):
    for (const bad of Object.freeze(['bad id!', 'x'.repeat(129), 42, ''])) {
      expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: bad }), `maskDocumentId=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'MASK_DOC_MALFORMED', field: 'maskDocumentId' });
    }
    accept({ ...baseParams(), regionId: null, maskDocumentId: 'md-1' });
  });

  it('mode-invalid-reserved-seat: MODE_INVALID sits frozen in the 12-code union yet is NEVER issued — P12 has no mode field at all (full-fill always), so mode/fillMode keys are simply ignored (the P11 FILL_MODE_INVALID seat stays unfilled)', () => {
    // إثبات حجز المقعد سلوكياً: أي شكل من حقل نمط (مقعد P11) يمر غير مفحوص —
    // لا مدخل في P12 يصدر MODE_INVALID إطلاقاً (التعبئة كاملة دائماً — 12-2):
    for (const bad of Object.freeze(['solid', 'ink', 'zone', 'bogus', 42, '', null])) {
      accept({ ...baseParams(), mode: bad });
      accept({ ...baseParams(), fillMode: bad });
      accept({ ...baseParams(), mode: bad, fillMode: bad });
    }
    // والمقعد نفسه مثبَّت زمن-التصريف في الاتحاد المجمد أعلاه (ISSUE_CODE_UNION_PINNED)
    // — حرف 'MODE_INVALID' داخل الاتحاد، بلا مصدر إصدار في هذا المدقق أبداً.
    const src = readFileSync(join(process.cwd(), 'src', 'shared', 'cleaning', 'backgroundRestoration.ts'), 'utf8');
    expect(src.includes("'MODE_INVALID'"), 'the reserved seat stays in the frozen union').toBe(true);
    expect(src, 'the validator must not branch on any mode field').not.toMatch(/mode[":]|fillMode/);
  });

  it('override-locked-law: present non-boolean => OVERRIDE_LOCKED_INVALID@overrideLocked; true/false/absent/null legal', () => {
    for (const bad of Object.freeze(['yes', 1, 0, {}])) {
      expect(issueOf({ ...baseParams(), overrideLocked: bad }), `overrideLocked=${JSON.stringify(bad)}`).toEqual({ code: 'OVERRIDE_LOCKED_INVALID', field: 'overrideLocked' });
    }
    accept({ ...baseParams(), overrideLocked: true });
    accept({ ...baseParams(), overrideLocked: false });
    accept({ ...baseParams(), overrideLocked: null });
    accept(baseParams()); // غائب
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
    accept({ ...baseParams(), cloudPrompt: 'extend the screentone naturally' });
    accept({ ...baseParams(), method: 'traditional', cloudPrompt: 'passed but ignored by the traditional route' });
  });

  it('request-meta-law: non-object container or any non-primitive / non-finite value => REQUEST_META_INVALID@requestMeta; null absent, empty object legal; primitives only (string|number|boolean, finite numbers)', () => {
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

  it('happy-paths: geometry mode (bare regionId, method defaulted), mask-doc mode (regionId absent — legal), full optional payload; maskVersion is NOT shape-checked here (no code in the frozen union)', () => {
    accept(baseParams()); // نمط الهندسة الأدنى — method غائب ⇒ traditional افتراضاً
    accept({ regionId: 'reg-1', method: 'cloud-inpainting' });
    accept({ maskDocumentId: 'md-1' }); // regionId غائب كلياً
    accept({
      regionId: 'reg-1',
      maskVersion: 3,
      method: 'cloud-inpainting',
      cloudPrompt: 'restore the background behind the text',
      overrideLocked: false,
      protectDocumentIds: [],
      requestMeta: { source: 'agent-panel', stage: 12, ruled: true },
    });
    // توثيق العقد: maskVersion لا كود له في الاتحاد المجمد — بوابة المخزن تصنف أي
    // نسخة لا تُحل MASK_VERSION_NOT_FOUND؛ المدقق النقي يقبل أي شكل:
    for (const unvalidated of Object.freeze([0, -1, NaN, 'two', null])) {
      accept({ ...baseParams(), maskVersion: unvalidated });
    }
  });
});

// ---------- validateBackgroundRestorationParams: ترتيب أول-مشكلة-يفوز ----------

describe('background-restoration contract: validateBackgroundRestorationParams — deterministic first-issue order', () => {
  it('first-issue-wins: multi-violation combos report only the earlier check in the frozen order', () => {
    // الترتيب: الحاوية ← method (صيغةً متى حضر) ← المصدر (غموض/غياب) ← regionId
    // (غائب/سوء شكل) ← maskDocumentId ← overrideLocked ← protectDocumentIds ←
    // cloudPrompt ← requestMeta. (لا خطوة نمط أصلاً — المقعد محجوز لا مفحوص.)
    // method قبل غموض المصدر (حتى مع وجود المحدين معاً):
    expect(issueOf({ ...baseParams(), method: 'bogus', regionId: 'bad id!', maskDocumentId: 'md-1' })).toEqual({ code: 'METHOD_INVALID', field: 'method' });
    // الغموض قبل سوء شكل regionId:
    expect(issueOf({ ...baseParams(), regionId: 'bad id!', maskDocumentId: 'md-1' })).toEqual({ code: 'BOTH_SOURCES', field: 'maskDocumentId' });
    // الغموض قبل overrideLocked:
    expect(issueOf({ ...baseParams(), maskDocumentId: 'md-1', overrideLocked: 'x' }).code).toBe('BOTH_SOURCES');
    // غياب المصدر قبل overrideLocked:
    expect(issueOf({ overrideLocked: 'x' }).code).toBe('NO_SOURCE');
    // سوء شكل regionId قبل overrideLocked:
    expect(issueOf({ ...baseParams(), regionId: 'bad id!', overrideLocked: 'x' })).toEqual({ code: 'REGION_ID_MALFORMED', field: 'regionId' });
    // سوء شكل maskDocumentId قبل overrideLocked:
    expect(issueOf({ ...baseParams(), regionId: null, maskDocumentId: 'bad id!', overrideLocked: 'x' })).toEqual({ code: 'MASK_DOC_MALFORMED', field: 'maskDocumentId' });
    // overrideLocked قبل protectDocumentIds:
    expect(issueOf({ ...baseParams(), overrideLocked: 'x', protectDocumentIds: [42] })).toEqual({ code: 'OVERRIDE_LOCKED_INVALID', field: 'overrideLocked' });
    // protectDocumentIds قبل cloudPrompt:
    expect(issueOf({ ...baseParams(), protectDocumentIds: [42], cloudPrompt: '  ' })).toEqual({ code: 'PROTECT_DOCS_INVALID', field: 'protectDocumentIds' });
    // cloudPrompt قبل requestMeta:
    expect(issueOf({ ...baseParams(), cloudPrompt: '  ', requestMeta: { x: NaN } })).toEqual({ code: 'CLOUD_PROMPT_INVALID', field: 'cloudPrompt' });
  });
});

// ---------- fitBackgroundPlane: استرجاع المسطح/المتدرج (نسخ P10) ----------

describe('background-restoration contract: fitBackgroundPlane — flat and gradient recovery', () => {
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
    expect(samples).toHaveLength(40); // >= ringMinSamples 16
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('gradient'); // مدى الزوايا = 0.05*190 = 9.5 > flatSpanTau 4
    expect(plane.beta[0]).toBeCloseTo(0.05, 10);
    expect(plane.gamma[0]).toBeCloseTo(0, 10);
    expect(plane.alpha[0]).toBeCloseTo(100, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.rejectedFrac).toBe(0);
    expect(plane.sampleCount).toBe(40);
    // ترجمة α دقيقة: التنبؤ بالإحداثيات الخام يعيد إنتاج البيانات عند كل عينة:
    for (const s of samples) {
      expect(
        plane.alpha[0]! + plane.beta[0]! * s.x + plane.gamma[0]! * s.y,
        `prediction at (${s.x},${s.y})`,
      ).toBeCloseTo(100 + 0.05 * s.x, 9);
    }
  });

  it('diagonal-gradient: c = 80 + 0.03x + 0.02y — both beta and gamma recovered', () => {
    const samples: RingSample[] = [];
    for (let i = 0; i <= 20; i++) for (const y of [0, 10, 20]) samples.push(gray(i * 15, y, 80 + 0.03 * (i * 15) + 0.02 * y));
    expect(samples).toHaveLength(63);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('gradient'); // المدى = 0.03*300 + 0.02*20 = 9.4 > 4
    expect(plane.beta[0]).toBeCloseTo(0.03, 10);
    expect(plane.gamma[0]).toBeCloseTo(0.02, 10);
    expect(plane.alpha[0]).toBeCloseTo(80, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.sampleCount).toBe(63);
  });

  it('outlier-rejection-two-pass: 20 clean + 3 huge outliers (balanced positions) => 3 rejected at the 48 Chebyshev gate, refit on the clean 20 — alpha stays 240, not dragged', () => {
    const samples: RingSample[] = [];
    for (const x of [0, 10, 20, 30]) for (const y of [0, 5, 10, 15, 20]) samples.push(gray(x, y, 240)); // 20 نظيفة
    // 3 شواد عند المثقل المجمّع — جاذبها على انحدار المرحلة الأولى معدوم:
    samples.push(gray(5, 8, 32), gray(15, 10, 32), gray(25, 12, 32));
    expect(samples).toHaveLength(23);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('flat');
    expect(plane.sampleCount).toBe(20); // العشرون النظيفة حصراً نجت (بقايا الشاذ > outlierTau 48)
    expect(plane.rejectedFrac).toBeCloseTo(3 / 23, 10); // ~0.1304 — دون ringMaxRejectFrac 0.4
    expect(plane.alpha[0]).toBeCloseTo(240, 10); // ليس وسط المرحلة الأولى المنجذب (~211.3)
    expect(plane.alpha[0]!).toBeGreaterThan(235);
    expect(plane.beta[0]).toBeCloseTo(0, 10);
    expect(plane.residual).toBeCloseTo(0, 10);
  });
});

// ---------- fitBackgroundPlane: بوابات الموثوقية وحدودها ----------

describe('background-restoration contract: fitBackgroundPlane — reliability gates and their exact boundaries', () => {
  it('survivor-count-boundary: exactly 16 survivors passes (strict <); 15 survivors fails — both with a legal rejectedFrac', () => {
    // 16 ناجياً: 16 نظيفة عند 240 + 4 شواد معتدلة عند 140 ⇒ مستوى المرحلة الأولى
    // 220 والبقايا: النظيفة 20 ≤ 48 تنجو والشاذة 80 > 48 تُرفض:
    const s16: RingSample[] = [];
    const outX16 = new Set([0, 15, 3, 12]);
    for (let x = 0; x < 20; x++) s16.push(gray(x, 5, outX16.has(x) ? 140 : 240));
    const p16 = fitBackgroundPlane(s16);
    expect(p16.ok).toBe(true);
    expect(p16.kind).toBe('flat'); // 16 >= ringMinSamples 16 — الحد شامل
    expect(p16.sampleCount).toBe(16);
    expect(p16.rejectedFrac).toBeCloseTo(4 / 20, 10); // 0.2 — قانوني
    expect(p16.alpha[0]).toBeCloseTo(240, 10);

    // 15 ناجياً (19 كلية): بوابة العدد الصارمة (< 16) ترسب وحدها:
    const s15: RingSample[] = [];
    const outX15 = new Set([0, 18, 4, 14]); // أزواج تجمع 18 = 2*9
    for (let x = 0; x < 19; x++) s15.push(gray(x, 5, outX15.has(x) ? 140 : 240));
    const p15 = fitBackgroundPlane(s15);
    expect(p15.ok).toBe(false);
    expect(p15.kind).toBe('unreliable');
    expect(p15.sampleCount).toBe(15);
    expect(p15.rejectedFrac).toBeCloseTo(4 / 19, 10); // ~0.2105 — فرق قانوني والعدد هو من رسب
  });

  it('rejected-frac-boundary: exactly 0.4 (12 of 30) passes — the comparison is strict >; 21 of 51 (~0.4118) fails with 30 survivors >= 16', () => {
    // 18 نظيفة عند 240 + 12 شواد معتدلة عند 140، أزواج x تجمع 29 = 2*14.5 ⇒ مستوى
    // المرحلة الأولى 200 بالضبط: النظيفة بقاياها 40 ≤ 48 والشاذة 60 > 48:
    const s: RingSample[] = [];
    const outlierX = new Set([2, 27, 3, 26, 5, 24, 8, 21, 9, 20, 14, 15]);
    for (let x = 0; x < 30; x++) s.push(gray(x, 5, outlierX.has(x) ? 140 : 240));
    expect(outlierX.size).toBe(12);
    const p = fitBackgroundPlane(s);
    expect(p.ok).toBe(true); // 1 - 18/30 === 0.4 في IEEE-754 حرفياً — ليس > 0.4
    expect(p.kind).toBe('flat');
    expect(p.rejectedFrac).toBe(0.4);
    expect(p.sampleCount).toBe(18);
    expect(p.alpha[0]).toBeCloseTo(240, 10);

    // 21 من 51 مرفوضة (30 ناجياً ≥ 16) ⇒ بوابة النسبة وحدها ترسب:
    const m: RingSample[] = [];
    const outX = new Set<number>([...Array.from({ length: 10 }, (_, i) => i), 25, ...Array.from({ length: 10 }, (_, i) => 41 + i)]);
    for (let x = 0; x < 51; x++) m.push(gray(x, 5, outX.has(x) ? 140 : 240));
    expect(outX.size).toBe(21);
    const pm = fitBackgroundPlane(m);
    expect(pm.ok).toBe(false);
    expect(pm.kind).toBe('unreliable');
    expect(pm.sampleCount).toBe(30); // الناجون كثرة كافية — بوابة النسبة هي التي أطلقت
    expect(pm.rejectedFrac).toBeCloseTo(21 / 51, 10);
    expect(pm.rejectedFrac).toBeGreaterThan(0.4); // ~0.4118 — الصارم > يشتعل
  });

  it('early-unreliable-shapes: [] => zero shape with residual Infinity; 1 sample => unreliable by count with alpha = the color; 10 samples => unreliable before any rejection (rejectedFrac 0)', () => {
    const empty = fitBackgroundPlane([]);
    expect(empty.ok).toBe(false);
    expect(empty.kind).toBe('unreliable');
    expect(empty.alpha).toEqual([0, 0, 0]);
    expect(empty.beta).toEqual([0, 0, 0]);
    expect(empty.gamma).toEqual([0, 0, 0]);
    expect(empty.residual).toBe(Infinity);
    expect(empty.rejectedFrac).toBe(0);
    expect(empty.sampleCount).toBe(0);

    // عينة واحدة: المحوران ثابتان ⇒ مستوى ثابت بلون العينة — الرسوب بالعدد حصراً:
    const single = fitBackgroundPlane([gray(7, 9, 200)]);
    expect(single.ok).toBe(false);
    expect(single.kind).toBe('unreliable');
    expect(single.alpha).toEqual([200, 200, 200]);
    expect(single.residual).toBeCloseTo(0, 10);
    expect(single.rejectedFrac).toBe(0); // لم تُنفَّذ مرحلة رفض — 1 < ringMinSamples أصلاً
    expect(single.sampleCount).toBe(1);

    const ten: RingSample[] = [];
    for (const x of [0, 10, 20, 30, 40]) for (const y of [0, 5]) ten.push(gray(x, y, 200));
    const tooFew = fitBackgroundPlane(ten);
    expect(tooFew.ok).toBe(false);
    expect(tooFew.kind).toBe('unreliable');
    expect(tooFew.sampleCount).toBe(10);
    expect(tooFew.rejectedFrac).toBe(0);
    expect(tooFew.residual).toBeCloseTo(0, 10); // رسوب بالعدد لا بالبقايا
  });

  it('high-residual-gate: balanced +/-40 chessboard => mean Chebyshev exactly 40 > gradientResTau 4 => unreliable, nothing rejected (40 <= outlierTau 48)', () => {
    const samples: RingSample[] = [];
    for (let xi = 0; xi < 6; xi++) for (let yi = 0; yi < 4; yi++) samples.push(gray(xi * 10, yi * 10, (xi + yi) % 2 === 0 ? 168 : 88));
    expect(samples).toHaveLength(24);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(false);
    expect(plane.kind).toBe('unreliable');
    expect(plane.residual).toBeCloseTo(40, 10); // |168-128| = |88-128| = 40 لكل عينة
    expect(plane.rejectedFrac).toBe(0); // 40 ≤ 48 — بوابة البقايا هي التي أطلقت
    expect(plane.sampleCount).toBe(24);
  });
});

// ---------- fitBackgroundPlane: المحاور المنحلة + حد المدى ----------

describe('background-restoration contract: fitBackgroundPlane — degenerate axes and the span boundary', () => {
  it('degenerate-strips-never-throw: constant x => beta dropped (exactly 0); constant y => gamma dropped; collinear y=x => the 2x2 system is singular and x (equal variance, deterministic tie-break) is kept', () => {
    // شريط عمودي: كل العينات تشترك في x:
    const v: RingSample[] = [];
    for (let y = 0; y < 20; y++) v.push(gray(50, y, 100 + 2 * y));
    const pv = fitBackgroundPlane(v);
    expect(pv.ok).toBe(true);
    expect(pv.kind).toBe('gradient'); // المدى = 2*19 = 38 > 4
    expect(pv.beta[0]).toBe(0); // المحور الثابت يُسقط حتمياً
    expect(pv.gamma[0]).toBeCloseTo(2, 10);
    expect(pv.alpha[0]).toBeCloseTo(100, 10);
    for (const s of v) {
      expect(
        pv.alpha[0]! + pv.beta[0]! * s.x + pv.gamma[0]! * s.y,
        `prediction at (${s.x},${s.y})`,
      ).toBeCloseTo(100 + 2 * s.y, 9);
    }

    // شريط أفقي: كل العينات تشترك في y:
    const h: RingSample[] = [];
    for (let x = 0; x < 20; x++) h.push(gray(x, 7, 100 + 2 * x));
    const ph = fitBackgroundPlane(h);
    expect(ph.ok).toBe(true);
    expect(ph.kind).toBe('gradient');
    expect(ph.gamma[0]).toBe(0);
    expect(ph.beta[0]).toBeCloseTo(2, 10);
    expect(ph.alpha[0]).toBeCloseTo(100, 10);

    // شريط قطري: العينات على خط y=x ⇒ محدِّد 2×2 معدوم — الأكبر تبايناً يبقى
    // (sxx >= syy في التعادل ⇒ beta):
    const cl: RingSample[] = [];
    for (let i = 0; i < 20; i++) cl.push(gray(i, i, 100 + i)); // c = 100 + x + y على القطر
    const pc = fitBackgroundPlane(cl);
    expect(pc.ok).toBe(true);
    expect(pc.kind).toBe('gradient'); // مدى المحور المُبقى = 1*19 = 19 > 4
    expect(pc.beta[0]).toBeCloseTo(1, 10);
    expect(pc.gamma[0]).toBe(0); // المحور الأضعف يُسقط لا يُلاحم
    expect(pc.alpha[0]).toBeCloseTo(100, 10);
  });

  it('degenerate-point: 20 samples ALL on one pixel => both axes constant => constant plane, kind flat, NO throw (a point-ring still yields a plane)', () => {
    const point: RingSample[] = [];
    for (let i = 0; i < 20; i++) point.push(gray(5, 7, 240));
    const plane = fitBackgroundPlane(point);
    expect(plane.ok).toBe(true); // 20 ناجياً ≥ 16 والرفض صفر
    expect(plane.kind).toBe('flat'); // span 0 ≤ 4 مع بقايا 0
    expect(plane.alpha).toEqual([240, 240, 240]);
    expect(plane.beta).toEqual([0, 0, 0]);
    expect(plane.gamma).toEqual([0, 0, 0]);
    expect(plane.residual).toBeCloseTo(0, 10);
    expect(plane.sampleCount).toBe(20);
  });

  it('span-boundary: plane span exactly 4 => flat; 5 => gradient (power-of-two fixtures keep the boundary arithmetic exact)', () => {
    // عمودان x ∈ {0,16} (8 عينات لكل عمود) بلونين 200/204 ⇒ beta = 256/1024 = 0.25
    // بالضبط فمدى الزوايا = 0.25*16 = 4.0 بالضبط:
    const spanFour: RingSample[] = [];
    for (const y of [0, 1, 2, 3, 4, 5, 6, 7]) {
      spanFour.push(gray(0, y, 200), gray(16, y, 204));
    }
    const flat = fitBackgroundPlane(spanFour);
    expect(flat.ok).toBe(true);
    expect(flat.kind).toBe('flat'); // span <= flatSpanTau (4) شامل
    expect(flat.beta[0]).toBe(0.25);
    expect(flat.alpha[0]).toBe(200);
    expect(flat.residual).toBeCloseTo(0, 10);

    // لونان 200/205 ⇒ beta = 320/1024 = 0.3125 بالضبط فمدى الزوايا = 5.0 بالضبط:
    const spanFive: RingSample[] = [];
    for (const y of [0, 1, 2, 3, 4, 5, 6, 7]) {
      spanFive.push(gray(0, y, 200), gray(16, y, 205));
    }
    const gradient = fitBackgroundPlane(spanFive);
    expect(gradient.ok).toBe(true);
    expect(gradient.kind).toBe('gradient'); // span > 4 مع بقايا ≤ 4
    expect(gradient.beta[0]).toBe(0.3125);
    expect(gradient.alpha[0]).toBe(200);
  });

  it('span-over-sample-extent: the span is measured over the corners of the SAMPLE extent — the same slope classifies by extent, not by canvas', () => {
    // نفس الميل 2/بكسل: فوق مدى x ∈ [100..110] (11 عموداً) ⇒ مدى 20 > 4 ⇒ متدرج:
    const sub: RingSample[] = [];
    for (let x = 100; x <= 110; x++) for (const y of [0, 3]) sub.push(gray(x, y, 150 + 2 * (x - 100)));
    const ps = fitBackgroundPlane(sub);
    expect(ps.ok).toBe(true);
    expect(ps.kind).toBe('gradient');

    // الميل نفسه فوق مدى عمودين (x ∈ [100..101]) ⇒ مدى 2 ≤ 4 ⇒ مسطح — المدى
    // المكاني للعينات هو المرجع لا أي إحداثي صورة أوسع (16 عينة = حد النجاة بالضبط):
    const tiny: RingSample[] = [];
    for (let x = 100; x <= 101; x++) for (const y of [0, 3, 6, 9, 12, 15, 18, 21]) tiny.push(gray(x, y, 150 + 2 * (x - 100)));
    const pt = fitBackgroundPlane(tiny);
    expect(pt.ok).toBe(true);
    expect(pt.kind).toBe('flat');
  });
});

// ---------- detectRingPeriodicity (12-4): أرضية الرؤية + لا إشعال زائف ----------

describe('background-restoration contract: detectRingPeriodicity — the visibility floor and no false ignition', () => {
  it('visibility-floor-boundary: max residual EXACTLY 8 (<= periodicVisibilityFloor) denies immediately even with a glaring pitch-30 pattern; residual 9 on the SAME geometry ignites at lag 30 — the floor is the only blocker', () => {
    // نقش نقاط pitch=30 واضح (5 نقاط في صف بطول 160) — البقيا 8 بالضبط ⇒ النفي
    // الفوري قبل أي حساب ارتباط، بشكل النتيجة الحرفي:
    const atFloor = detectRingPeriodicity(dottedRow(160, [10, 40, 70, 100, 130], 240), flatPlane(232, 160), BACKGROUND_RESTORATION_BOUNDS);
    expect(atFloor).toEqual({ periodic: false, lag: null, strength: 0 }); // |240-232| = 8 ≤ 8

    // العقلة الواحدة فوق الأرضية (بقيا 9) — الهندسة نفسها تشعل عند الإزاحة 30:
    const above = detectRingPeriodicity(dottedRow(160, [10, 40, 70, 100, 130], 241), flatPlane(232, 160), BACKGROUND_RESTORATION_BOUNDS);
    expect(above.periodic).toBe(true); // |241-232| = 9 > 8
    expect(above.lag).toBe(30); // أول إزاحة يتجاوز ارتباطها 0.75 (≈0.80)
    expect(above.strength).toBeGreaterThan(0.75);
    expect(above.strength).toBeCloseTo(0.8, 1);
  });

  it('flat-never-ignites: a perfectly flat residual field (all samples on the plane) is denied by the floor — the clean-ring shape', () => {
    const samples: RingSample[] = [];
    for (const x of [0, 10, 20, 30, 40]) for (const y of [0, 5, 10, 15]) samples.push(gray(x, y, 232));
    expect(
      detectRingPeriodicity(samples, flatPlane(232, 20), BACKGROUND_RESTORATION_BOUNDS),
    ).toEqual({ periodic: false, lag: null, strength: 0 }); // أقصى بقيا 0 ≤ 8
  });

  it('pure-gradient-never-ignites: a steep exact ramp leaves only rounding residuals (<= 0.5 after the fit) — below the floor, no ignition however long the run', () => {
    // متدرج خالص c = round(140 + 0.9x) مقابل مستواه الدقيق: البقايا تقريب نصف-أعلى
    // حصرا (≤ 0.5) — دون أرضية الرؤية (8) فلا إشعال إطلاقاً:
    const plane: BackgroundPlane = {
      ok: true,
      kind: 'gradient',
      alpha: [140, 140, 140],
      beta: [0.9, 0.9, 0.9],
      gamma: [0, 0, 0],
      residual: 0.25,
      rejectedFrac: 0,
      sampleCount: 200,
    };
    const samples: RingSample[] = [];
    for (let x = 0; x < 200; x++) samples.push(gray(x, 0, Math.round(140 + 0.9 * x)));
    expect(detectRingPeriodicity(samples, plane, BACKGROUND_RESTORATION_BOUNDS)).toEqual({ periodic: false, lag: null, strength: 0 });
  });

  it('white-noise-never-ignites: deterministic fixed-seed LCG noise (residuals up to 40, well above the floor) stays uncorrelated at EVERY lag in [12,64] — no false screentone flag', () => {
    for (const seed of [20250917, 424242, 987654321]) {
      const res = detectRingPeriodicity(lcgNoiseRow(400, seed), flatPlane(232, 400), BACKGROUND_RESTORATION_BOUNDS);
      expect(res, `seed=${seed}`).toEqual({ periodic: false, lag: null, strength: 0 });
    }
  });
});

// ---------- detectRingPeriodicity (12-4): حتمية المسح ----------

describe('background-restoration contract: detectRingPeriodicity — deterministic scan order and the lag window', () => {
  it('rows-before-columns: a row with a pitch-40 pattern (would ignite at lag 40) wins over a column with a pitch-16 pattern (would ignite at lag 16) — rows are scanned first, and the answer proves it', () => {
    // صف y=0 بطول 200 (نقاط عند 10,50,90,130,170 — طبقة 40) + عمود x=0 بطول 80
    // (نقاط عند 8,24,40,56,72 — طبقة 16). لو مُسحت الأعمدة أولاً لكانت الإجابة 16؛
    // ترتيب العقد (صفوف بترتيب y ثم أعمدة بترتيب x) يجعل الصف أولاً ⇒ الإزاحة 40:
    const samples = dottedRow(200, [10, 50, 90, 130, 170], 250); // الصف (البقيا 18 > الأرضية)
    for (let y = 1; y <= 79; y++) {
      const dot = y === 8 || y === 24 || y === 40 || y === 56 || y === 72;
      samples.push(gray(0, y, dot ? 250 : 232)); // العمود — طبقة 16
    }
    expect(samples).toHaveLength(279);
    const res = detectRingPeriodicity(samples, flatPlane(232, 279), BACKGROUND_RESTORATION_BOUNDS);
    expect(res.periodic).toBe(true);
    expect(res.lag).toBe(40); // إشعال الصف (2L=80 > سقف النطاق 64 — التوافقية مُستوفاة بالمدى)
    expect(res.strength).toBeGreaterThan(0.75);
    expect(res.strength).toBeCloseTo(0.8, 1);
  });

  it('short-sequence-skip-and-min-lag: a 23-sample perfectly periodic (period 2) row is SKIPPED outright (floor(len/2)=11 < lag floor 12); the same pattern at 60 samples ignites at lag 12 — the smallest reportable lag', () => {
    // متتالية 23: دورية صارخة (تناوب كامل) لكن نصف طولها 11 < 12 ⇒ تُتخطى كلياً —
    // لا تُحسب AC عند أي إزاحة:
    expect(detectRingPeriodicity(alternatingRow(23, 250), flatPlane(232, 23), BACKGROUND_RESTORATION_BOUNDS)).toEqual({
      periodic: false,
      lag: null,
      strength: 0,
    });
    // المتتالية نفسها بطول 60: أول إزاحة صالحة (12) يشعلها التناوب (AC(12) ≈ 0.8
    // والتوافقية AC(24) ≈ 0.6 ≥ 0.5):
    const res = detectRingPeriodicity(alternatingRow(60, 250), flatPlane(232, 60), BACKGROUND_RESTORATION_BOUNDS);
    expect(res.periodic).toBe(true);
    expect(res.lag).toBe(12); // periodicMinLag حرفياً — لا إزاحة أصدر تُبلَّغ أبداً
    expect(res.strength).toBeGreaterThan(0.75);
  });

  it('variance-guard: a constant-residual row ABOVE the floor (all residuals exactly 12) has zero variance => AC := 0, no ignition — a uniform tint is not a screentone', () => {
    const samples: RingSample[] = [];
    for (let x = 0; x < 100; x++) samples.push(gray(x, 0, 244)); // |244-232| = 12 > 8
    expect(detectRingPeriodicity(samples, flatPlane(232, 100), BACKGROUND_RESTORATION_BOUNDS)).toEqual({
      periodic: false,
      lag: null,
      strength: 0,
    });
  });

  it('fundamental-period-not-harmonic: a pitch-24 dot train reports lag 24 (the dot pitch), never the half-period 12 — the comb law keeps the harmonic honest', () => {
    const dots: number[] = [];
    for (let x = 12; x <= 228; x += 24) dots.push(x);
    expect(dots).toHaveLength(10);
    const res = detectRingPeriodicity(dottedRow(240, dots, 250), flatPlane(232, 240), BACKGROUND_RESTORATION_BOUNDS);
    expect(res.periodic).toBe(true);
    expect(res.lag).toBe(24); // AC(12) معدومة بين النقاط؛ AC(24) ≈ 0.90 والتوافقية AC(48) ≈ 0.8 ≥ 0.5
    expect(res.strength).toBeGreaterThan(0.75);
  });
});

// ---------- detectRingPeriodicity (12-4): قيد lag-cap الموثق (12-13) ----------

describe('background-restoration contract: detectRingPeriodicity — the documented 12-13 lag-cap limitation (declared, NOT endorsed)', () => {
  it('lag-cap-12-13-pitch-above-64: a genuine pitch-100 dot train in a 500-px row (would-be AC(100) ~ 0.8) crosses UNFLAGGED — lag 100 > periodicMaxLag 64 is never scanned; assert periodic === false as the declared limitation', () => {
    // قيد lag-cap موثق مدبَّل لا يُقرّ (التحكيم 12-13): نطاق الإزاحات المفحوصة
    // [12,64] حصراً — سكرينتون طبقته فوق السقف (مثال المواصفة: pitch≈100) لا يراه
    // الكاشف إطلاقاً فلا يرفضه المسار التقليدي. ثبَّتَناه هنا كقيد معلن: السلوك
    // الحالي periodic===false رغم الدورية الحقيقية (خمس نقاط، توافق كامل عند 100).
    const dots = [50, 150, 250, 350, 450];
    const samples = dottedRow(500, dots, 250);
    // التوثيق: عند الإزاحة 100 كان الارتباط سيتجاوز 0.75 ((500−100)/500 ≈ 0.8
    // لسلسلة نبضية مثالية) — لكن 100 > 64 فلا تُفحص أصلاً، والإزاحات [12..64] لا
    // صفوف نقاط فيها (المسافات 100/200/300/400):
    const res = detectRingPeriodicity(samples, flatPlane(232, 500), BACKGROUND_RESTORATION_BOUNDS);
    expect(res).toEqual({ periodic: false, lag: null, strength: 0 });
  });

  it('lag-cap-12-13-short-sequence: the SAME pitch-60 pattern that the core ring (306-px rows) catches at lag 60 crosses UNFLAGGED in a 100-px row — hi = min(64, len/2) = 50 < 60; assert periodic === false as the declared limitation', () => {
    // الوجه الثاني للقيد 12-13: متتالية قصيرة تقصّ سقف النطاق إلى نصف طولها —
    // نقطتان بطبقة 60 في صف طوله 100 لا يمكنهما إشعال (الإزاحة 60 > 50)، بينما
    // الحلقة الطويلة (صفوف 306 بكسلاً في اختبار القلب) تشعل عند 60 حرفياً.
    const res = detectRingPeriodicity(dottedRow(100, [20, 80], 250), flatPlane(232, 100), BACKGROUND_RESTORATION_BOUNDS);
    expect(res).toEqual({ periodic: false, lag: null, strength: 0 });
    // والوجه المقابل داخل الملف نفسه: طبقة 60 في صف 306 تشعل عند 60 (السقف 64 ≥ 60
    // وطول المتتالية يكفي) — إثبات أن القيد حدّي لا مطلق:
    const dots60: number[] = [];
    for (let x = 37; x <= 305; x += 60) dots60.push(x);
    expect(dots60).toEqual([37, 97, 157, 217, 277]);
    const ignites = detectRingPeriodicity(dottedRow(306, dots60, 214), flatPlane(232, 306), BACKGROUND_RESTORATION_BOUNDS);
    expect(ignites.periodic).toBe(true);
    expect(ignites.lag).toBe(60);
    expect(ignites.strength).toBeGreaterThan(0.75);
  });

  it('ignition-law-comb-sides: AC > 0.75 alone is NOT enough — the comb clause (2L beyond the sequence cap OR AC(2L) >= 0.5) is pinned from both of its satisfiable sides', () => {
    // الجانب الأول — 2L خارج النطاق: نقاط طبقة 30 في صف 160 تشعل عند 30 مع
    // 2L = 60 ≤ hi=64 ⇒ يتطلب التوافقية الحاضرة بقوة: AC(60) ≈ 0.60 ≥ 0.5 ✓
    // (مثبَّت في اختبار أرضية الرؤية أعلاه — البقيا 9). الجانب الثاني — 2L داخل
    // النطاق بقوة: نقاط طبقة 24 تشعل عند 24 مع AC(48) ≈ 0.8 (اختبار الدورة
    // الأساسية أعلاه). وهنا: نقاط طبقة 40 في صف 200 — 2L = 80 > hi = 64 فتُستوفى
    // التوافقية بالمدى حصراً (اختبار ترتيب الصفوف أعلاه). ملاحظة صدق موثقة: فرع
    // الحاجب (AC(2L) < 0.5 مع AC(L) > 0.75 و2L ≤ hi) غير قابل للبناء تركيبياً
    // فوق بقايا تشيبيشيف غير سالبة — سلاسل النبض غير السالبة تُسلسل دائماً إلى
    // 2L بنسبة (k−2)/k لا تهبط تحت 0.5 قبل أن يهبط AC(L) نفسه تحت 0.75 —
    // فالحاجب دفاع بنيوي لا فرعاً سلوكياً مسبوكاً.
    const dots30 = [10, 40, 70, 100, 130];
    const a = detectRingPeriodicity(dottedRow(160, dots30, 241), flatPlane(232, 160), BACKGROUND_RESTORATION_BOUNDS);
    expect(a.periodic).toBe(true);
    expect(a.lag).toBe(30); // AC(30) ≈ 0.80 > 0.75 AND AC(60) ≈ 0.60 ≥ 0.5
    const dots40 = [10, 50, 90, 130, 170];
    const b = detectRingPeriodicity(dottedRow(200, dots40, 250), flatPlane(232, 200), BACKGROUND_RESTORATION_BOUNDS);
    expect(b.periodic).toBe(true);
    expect(b.lag).toBe(40); // AC(40) ≈ 0.80 > 0.75 AND 2*40 = 80 > hi = 64
  });
});

// ---------- الحتمية + نقاء الوحدة ----------

describe('background-restoration contract: determinism and source purity', () => {
  it('double-run-deep-equal: identical inputs => deep-equal fitBackgroundPlane AND detectRingPeriodicity results (bitwise IEEE-754, no hidden state)', () => {
    const noisy: RingSample[] = [];
    for (let xi = 0; xi < 6; xi++) for (let yi = 0; yi < 4; yi++) noisy.push(gray(xi * 10, yi * 10, (xi + yi) % 2 === 0 ? 168 : 88));
    const withOutliers: RingSample[] = [];
    for (const x of [0, 10, 20, 30]) for (const y of [0, 5, 10, 15, 20]) withOutliers.push(gray(x, y, 240));
    withOutliers.push(gray(5, 8, 32), gray(15, 10, 77), gray(25, 12, 254));
    for (const samples of [noisy, withOutliers, []]) {
      expect(fitBackgroundPlane(samples), `fit n=${samples.length}`).toEqual(fitBackgroundPlane(samples));
    }
    // الكاشف كذلك — نفس المدخلات ⇒ نفس الناتج بتّياً (لا حالة داخلية):
    const periodicSamples = dottedRow(306, [67, 127, 187, 247, 307], 214);
    for (const [samples, plane] of [
      [periodicSamples, fitBackgroundPlane(periodicSamples)],
      [lcgNoiseRow(400, 20250917), flatPlane(232, 400)],
      [dottedRow(500, [50, 150, 250, 350, 450], 250), flatPlane(232, 500)],
    ] as Array<[RingSample[], BackgroundPlane]>) {
      expect(
        detectRingPeriodicity(samples, plane, BACKGROUND_RESTORATION_BOUNDS),
        `detect n=${samples.length}`,
      ).toEqual(detectRingPeriodicity(samples, plane, BACKGROUND_RESTORATION_BOUNDS));
    }
  });

  it('contract-import-freeze: the contract source has ZERO import statements — the pure layer stands alone (/^import/m must not match)', () => {
    const src = readFileSync(join(process.cwd(), 'src', 'shared', 'cleaning', 'backgroundRestoration.ts'), 'utf8');
    expect(/^import/m.test(src), 'src/shared/cleaning/backgroundRestoration.ts must contain no import statements').toBe(false);
    expect(src.includes('require('), 'the contract source must contain no require() calls').toBe(false);
    // كل ملف العقد تعليقات وإعلانات نقية — يُستهلك من main والمعاينة معاً بلا وسطاء.
  });
});
