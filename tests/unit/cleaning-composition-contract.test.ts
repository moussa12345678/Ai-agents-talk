// ═══════════════════════════════════════════════════════════════════════════
// عقد التركيب — اختبارات العقد النقي — STAGE 05 · PHASE 13 (FR-T5-009 · صف 15)
//
// الطبقة النقية في src/shared/cleaning/composition.ts تُثبَّت هنا حرفياً:
//   (1) COMPOSITION_BOUNDS — القيم الثلاث المجمدة كلها بالمقاس لا بالافتراض
//       (انحراف أي قيمة = كسر للعقد) وختم الإصدار COMPOSITION_ENGINE_VERSION
//       واتحادي الأكواد: الرفض السبعة عشر والمدخلية الخمسة — تثبيت زمن-التصريف
//       الحرفي (Equal<>) + مسح مصدر العقد للعضوية الكاملة والعدد والترتيب؛
//   (2) validateCompositionParams — كل كود من الخمسة يُطلَق على حقله بترتيب
//       أول-مشكلة حتمي (الحاوية ← artifactId ← reviewer ← reason ← issues
//       بمساراتها المركبة issues.kind/severity/note)؛ سلسلة السبب بطول 2000
//       تمر و2001 ترفض، والسلسلة الفارغة للسبب قانونية (الحدّ للطول حصراً)؛
//   (3) buildCompositionBand — جوهر الصف: (أ) درس P12 مثبَّتاً بالاتجاهين —
//       مضلع بقاع y+h يختم w×h بالضبط ومضلع بقاع y+h−1 يسقط الصف الأخير؛
//       (ب) الاتحاد لا التقاطع — مضلع رأسه خارج bbox يظل مختوماً خارج الصندوق؛
//       (ج) ثنينة القناع: alpha=127 خارج و128 داخل (حدّان شاملان) والقراءة
//       لقناة alpha حصراً؛ (د) مستطيل نصف-مفتوح [x,x+w)×[y,y+h) بfloor/ceil
//       على الكسري؛ (هـ) المدخلات المعدومة كلها ⇒ نطاق فارغ؛ (و) الفشل الصاخب
//       COMPOSITION_BAND:DIMS/BBOX/POLYGON/MASK_DIMS؛ (ز) مضلع دون 3 رؤوس
//       يُتجاهل بلا رمي؛ (ح) الحتمية بتّياً بين نداءين متطابقين؛
//   (4) computeCompositionDiff — بتّي 4 قنوات شاملاً alpha (بكسل يختلف بالألفا
//       فقط يُحسب تغييراً)؛ affected/outside حسب النطاق؛ maxChannelErr أقصى
//       فرق قناة مفردة؛ changedBbox الغلاف أو العدم؛ neighbors تنازلياً بالعدد
//       ثم معجمياً بالمعرف بسقف 8 وبإسقاط الصفري؛ الأبعاد الخاطئة ترمي بصوت؛
//       protectOverlapPx تعاد صفراً من الدالة النقية دائماً (المحرك يملؤها)؛
//   (5) compositeBand — الدمج الثنائي (خارج=أساس، داخل=مرشح حرفياً) وهوية
//       السلامة بالاتجاهين: خارج النطاق صفر تغيير ⇒ merged ≡ candidate بتّياً،
//       وتغيير خارج النطاق ⇒ الهوية تنكسر؛
//   (6) قانون صفر استيراد: مسح ساكر لمصدر العقد (لا import ولا require ولا
//       from 'sharp'/'node:*').
// كل الأرقام هنا محسوبة يدوياً فوق لوحات صغيرة — لا اختراع.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  COMPOSITION_BOUNDS,
  COMPOSITION_ENGINE_VERSION,
  buildCompositionBand,
  compositeBand,
  computeCompositionDiff,
  validateCompositionParams,
} from '@shared/cleaning/composition';
import type {
  CompositionIssueCode,
  CompositionRefusalCode,
  RgbaImage,
} from '@shared/cleaning/composition';

// ---------- مساعدات ----------

/** رفض متوقع — يفشل بصوت عالٍ إن قبل المدققُ المدخلاتِ خطأً. */
function issueOf(p: unknown): { code: CompositionIssueCode; field: string } {
  const res = validateCompositionParams(p);
  if (res === null) {
    throw new Error(`expected a rejection but the params passed validation: ${JSON.stringify(p) ?? 'undefined'}`);
  }
  return { code: res.code, field: res.field };
}

/** قبول متوقع — null حرفياً (لا قيمة عائدية أخرى في العقد). */
function acceptParams(p: unknown): void {
  const res = validateCompositionParams(p);
  if (res !== null) {
    throw new Error(`expected acceptance but got ${res.code}@${res.field}`);
  }
}

/** شكل صالح أدنى — artifactId محرس + reviewer قانوني (البقية غياب). */
function baseParams(): Record<string, unknown> {
  return { artifactId: 'art-1', reviewer: 'user' };
}

/** لوحة RGBA من دالة بكسل — كل قيمها حتمية. */
function img(
  width: number,
  height: number,
  at: (x: number, y: number) => [number, number, number, number],
): RgbaImage {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = at(x, y);
      const o = (y * width + x) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = a;
    }
  }
  return { width, height, data };
}

/** مساواة نطاقين بتّياً بجمع الفروق صاخباً (نمط العائلة — لا فشل صامت). */
function expectBandsEqual(actual: Uint8Array, expected: Uint8Array): void {
  const dirty: string[] = [];
  if (actual.length !== expected.length) dirty.push(`length ${actual.length}≠${expected.length}`);
  for (let i = 0; i < Math.min(actual.length, expected.length); i++) {
    if (actual[i]! !== expected[i]!) dirty.push(`px#${i}: ${expected[i]}→${actual[i]}`);
  }
  expect(dirty, `band mismatch — ${dirty.length} dirty (first: ${dirty[0] ?? 'none'})`).toEqual([]);
}

/** مساواة صورتين بتّياً (ببايتات RGBA الخام). */
function expectImagesEqual(actual: RgbaImage, expected: RgbaImage): void {
  const dirty: string[] = [];
  if (actual.width !== expected.width || actual.height !== expected.height) {
    dirty.push(`dims ${actual.width}x${actual.height}≠${expected.width}x${expected.height}`);
  }
  const n = Math.min(actual.data.length, expected.data.length);
  for (let i = 0; i < n; i++) {
    if (actual.data[i]! !== expected.data[i]!) dirty.push(`byte#${i}: ${expected.data[i]}→${actual.data[i]}`);
  }
  expect(dirty, `image mismatch — ${dirty.length} dirty (first: ${dirty[0] ?? 'none'})`).toEqual([]);
}

/** عدّ بكسلات النطاق المختومة (255). */
function bandPxOf(band: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < band.length; i++) if (band[i]! === 255) n++;
  return n;
}

/** مساواة نوعية حرفية زمن-التصريف (تثبيت الاتحادات المجمدة). */
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type ExpectTrue<T extends true> = T;
const REFUSAL_UNION_PINNED: ExpectTrue<
  Equal<
    CompositionRefusalCode,
    | 'ARTIFACT_NOT_FOUND'
    | 'JOB_NOT_IN_REVIEW'
    | 'CANDIDATE_TAMPERED'
    | 'COMPOSITION_DECODE_FAILED'
    | 'COMPOSITION_FORMAT_INVALID'
    | 'COMPOSITION_DIMS_MISMATCH'
    | 'ANCHOR_STALE'
    | 'INPUT_EVOLVED'
    | 'REGION_NOT_FOUND'
    | 'REGION_CHANGED_AT_ACCEPT'
    | 'REGION_LOCKED'
    | 'MASK_VERSION_NOT_FOUND'
    | 'MASK_DIMS_MISMATCH'
    | 'PROTECTED_TOUCHED'
    | 'NEIGHBOR_LOCKED'
    | 'COMPOSITION_OUT_OF_SCOPE'
    | 'COMPOSITE_IDENTITY_BROKEN'
  >
> = true;
const ISSUE_UNION_PINNED: ExpectTrue<
  Equal<
    CompositionIssueCode,
    'PARAMS_INVALID' | 'ARTIFACT_ID_INVALID' | 'REVIEWER_INVALID' | 'REASON_INVALID' | 'ISSUES_INVALID'
  >
> = true;

// ---------- الحدود المجمدة + ختم الإصدار + الاتحادان ----------

describe('عقد التركيب: الحدود المجمدة وختم الإصدار واتحادا الأكواد', () => {
  it('bounds-literal-freeze: القيم الثلاث مثبَّتة حرفياً بالمقاس — الانحراف كسر للعقد', () => {
    expect(COMPOSITION_BOUNDS).toEqual({ maskAlphaThreshold: 128, guardPx: 0, maxNeighborsReported: 8 });
    expect(Object.keys(COMPOSITION_BOUNDS)).toHaveLength(3); // ثلاثة أعضاء بالمقاس — الإضافة/الحذف كسر.
  });

  it('engine-version-stamp: COMPOSITION_ENGINE_VERSION === 1 حرفياً', () => {
    expect(COMPOSITION_ENGINE_VERSION).toBe(1);
  });

  it('refusal-union-pin: اتحاد الرفض السبعة عشر مثبَّت زمن-التصريف — والعضوية الكاملة والعدد والترتيب من مصدر العقد', () => {
    expect(REFUSAL_UNION_PINNED, 'CompositionRefusalCode union drifted').toBe(true);
    // العضوية والعدد والترتيب (ترتيب البوابات في المحرك) من نص المصدر نفسه:
    const src = readFileSync(join(process.cwd(), 'src', 'shared', 'cleaning', 'composition.ts'), 'utf8');
    const start = src.indexOf('export type CompositionRefusalCode');
    expect(start, 'the refusal union must exist in the contract source').toBeGreaterThanOrEqual(0);
    const block = src.slice(start, src.indexOf(';', start));
    const members = [...block.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]!);
    expect(members).toEqual([
      'ARTIFACT_NOT_FOUND', 'JOB_NOT_IN_REVIEW', 'CANDIDATE_TAMPERED', 'COMPOSITION_DECODE_FAILED',
      'COMPOSITION_FORMAT_INVALID', 'COMPOSITION_DIMS_MISMATCH', 'ANCHOR_STALE', 'INPUT_EVOLVED',
      'REGION_NOT_FOUND', 'REGION_CHANGED_AT_ACCEPT', 'REGION_LOCKED', 'MASK_VERSION_NOT_FOUND',
      'MASK_DIMS_MISMATCH', 'PROTECTED_TOUCHED', 'NEIGHBOR_LOCKED', 'COMPOSITION_OUT_OF_SCOPE',
      'COMPOSITE_IDENTITY_BROKEN',
    ]);
    expect(members).toHaveLength(17); // سبعة عشر بالمقاس — لا كود خارج القائمة يُصدر أبداً.
  });

  it('issue-union-pin: الخمسة المدخلية مثبَّتة زمن-التصريف — والعضوية والعدد من مصدر العقد', () => {
    expect(ISSUE_UNION_PINNED, 'CompositionIssueCode union drifted').toBe(true);
    const src = readFileSync(join(process.cwd(), 'src', 'shared', 'cleaning', 'composition.ts'), 'utf8');
    const start = src.indexOf('export type CompositionIssueCode');
    expect(start, 'the issue union must exist in the contract source').toBeGreaterThanOrEqual(0);
    const block = src.slice(start, src.indexOf(';', start));
    const members = [...block.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]!);
    expect(members).toEqual(['PARAMS_INVALID', 'ARTIFACT_ID_INVALID', 'REVIEWER_INVALID', 'REASON_INVALID', 'ISSUES_INVALID']);
    expect(members).toHaveLength(5); // خمسة بالمقاس — خارج اتحاد السبعة عشر (تصنيف مستوى المدخل).
  });
});

// ---------- validateCompositionParams: الخمسة المدخلية ----------

describe('عقد التركيب: مدقق المدخلات النقي', () => {
  it('container-and-artifact-id: غير الكائن ⇒ PARAMS_INVALID@params؛ والمعرف السيء ⇒ ARTIFACT_ID_INVALID@artifactId — والحدود 1..128 شاملة', () => {
    for (const bad of Object.freeze([null, undefined, 'str', 42, [], [{}]])) {
      expect(issueOf(bad), `params=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'PARAMS_INVALID', field: 'params' });
    }
    // قانون المعرِّف المحروس ID_RE: [\w:.-]{1,128} — الغياب والفراغ والشكل والطول والنوع:
    for (const badId of Object.freeze([undefined, null, '', 'bad id!', 'bad/id', 'x'.repeat(129), 42, true])) {
      expect(issueOf({ ...baseParams(), artifactId: badId }), `artifactId=${JSON.stringify(badId) ?? 'undefined'}`)
        .toEqual({ code: 'ARTIFACT_ID_INVALID', field: 'artifactId' });
    }
    // الحدود شاملة: محرف واحد و128 محرفاً يمران، وكل فئات المحارف القانونية:
    acceptParams({ ...baseParams(), artifactId: 'x' });
    acceptParams({ ...baseParams(), artifactId: 'a'.repeat(128) });
    acceptParams({ ...baseParams(), artifactId: 'art:zone.7-x' });
  });

  it('reviewer-law: غير user/agent/editor ⇒ REVIEWER_INVALID@reviewer — والأعضاء الثلاثة حرفياً', () => {
    for (const bad of Object.freeze(['admin', 'User', 'AGENT', 42, null, undefined, '', 'agent '])) {
      expect(issueOf({ ...baseParams(), reviewer: bad }), `reviewer=${JSON.stringify(bad) ?? 'undefined'}`)
        .toEqual({ code: 'REVIEWER_INVALID', field: 'reviewer' });
    }
    acceptParams({ ...baseParams(), reviewer: 'user' });
    acceptParams({ ...baseParams(), reviewer: 'agent' });
    acceptParams({ ...baseParams(), reviewer: 'editor' });
  });

  it('reason-law: سلسلة ≤ 2000 أو معدومة — 2000 بالضبط تمر و2001 ترفض؛ والسلسلة الفارغة قانونية (الحدّ للطول حصراً)', () => {
    // الغياب بالاصطلاحين (undefined/null) غياب:
    acceptParams(baseParams());
    acceptParams({ ...baseParams(), reason: undefined });
    acceptParams({ ...baseParams(), reason: null });
    acceptParams({ ...baseParams(), reason: '' }); // الفارغة سلسلة طولها 0 — قانونية
    acceptParams({ ...baseParams(), reason: 'x'.repeat(2000) }); // الحد شامل
    for (const bad of Object.freeze([42, {}, true, 'x'.repeat(2001)])) {
      expect(issueOf({ ...baseParams(), reason: bad }), `reason=${typeof bad === 'string' ? `len:${bad.length}` : JSON.stringify(bad) ?? 'undefined'}`)
        .toEqual({ code: 'REASON_INVALID', field: 'reason' });
    }
  });

  it('issues-law: معدومة/فارغة قانونيتان؛ وكل عنصر يفحص kind/severity/note بمساراتها المركبة الحرفية', () => {
    acceptParams(baseParams()); // الغياب الكلي
    acceptParams({ ...baseParams(), issues: undefined });
    acceptParams({ ...baseParams(), issues: null });
    acceptParams({ ...baseParams(), issues: [] }); // الفارغة قانونية
    // عنصر سليم كامل؛ note معدومة بالاصطلاحين؛ وأنواع العشرة كلها تمر:
    acceptParams({ ...baseParams(), issues: [{ kind: 'edge-artifact', severity: 'info', note: 'حدّ بسيط' }] });
    acceptParams({ ...baseParams(), issues: [{ kind: 'damaged-line-art', severity: 'warning' }] }); // note غائب كلياً
    acceptParams({ ...baseParams(), issues: [{ kind: 'color-mismatch', severity: 'error', note: null }] });
    acceptParams({
      ...baseParams(),
      issues: [
        { kind: 'incomplete-removal', severity: 'info', note: null },
        { kind: 'artifact', severity: 'warning', note: 'w' },
        { kind: 'damaged-border', severity: 'error', note: null },
        { kind: 'texture-mismatch', severity: 'info', note: null },
        { kind: 'outside-region-change', severity: 'warning', note: null },
        { kind: 'wrong-dims', severity: 'error', note: null },
        { kind: 'invalid-output', severity: 'info', note: null },
        { kind: 'edge-artifact', severity: 'info', note: null },
      ],
    });
    // الحاوية ليست مصفوفة ⇒ السبب العام؛ والعنصر غير الكائن كذلك؛ ثم المسارات المركبة:
    for (const bad of Object.freeze(['nope', 42, {}])) {
      expect(issueOf({ ...baseParams(), issues: bad }), `issues=${JSON.stringify(bad) ?? 'undefined'}`)
        .toEqual({ code: 'ISSUES_INVALID', field: 'issues' });
    }
    expect(issueOf({ ...baseParams(), issues: [42] })).toEqual({ code: 'ISSUES_INVALID', field: 'issues' });
    expect(issueOf({ ...baseParams(), issues: [{}] })).toEqual({ code: 'ISSUES_INVALID', field: 'issues.kind' });
    expect(issueOf({ ...baseParams(), issues: [{ kind: 'bogus', severity: 'info' }] }))
      .toEqual({ code: 'ISSUES_INVALID', field: 'issues.kind' });
    expect(issueOf({ ...baseParams(), issues: [{ kind: 'edge-artifact', severity: 'fatal' }] }))
      .toEqual({ code: 'ISSUES_INVALID', field: 'issues.severity' });
    expect(issueOf({ ...baseParams(), issues: [{ kind: 'edge-artifact', severity: 'info', note: 42 }] }))
      .toEqual({ code: 'ISSUES_INVALID', field: 'issues.note' });
  });

  it('first-issue-wins: تركيبات متعددة المخالفات تبلغ المشكلة الأسبق حصراً بترتيب المدقق المجمد', () => {
    // الترتيب: الحاوية ← artifactId ← reviewer ← reason ← issues (kind ← severity ← note).
    expect(issueOf({ ...baseParams(), artifactId: 'bad id!', reviewer: 'x', reason: 'y'.repeat(2001), issues: 'nope' }))
      .toEqual({ code: 'ARTIFACT_ID_INVALID', field: 'artifactId' });
    expect(issueOf({ ...baseParams(), reviewer: 'x', reason: 'y'.repeat(2001), issues: 'nope' }))
      .toEqual({ code: 'REVIEWER_INVALID', field: 'reviewer' });
    expect(issueOf({ ...baseParams(), reason: 'y'.repeat(2001), issues: 'nope' }))
      .toEqual({ code: 'REASON_INVALID', field: 'reason' });
    expect(issueOf({ ...baseParams(), issues: 'nope' })).toEqual({ code: 'ISSUES_INVALID', field: 'issues' });
    // داخل العنصر: kind قبل severity قبل note:
    expect(issueOf({ ...baseParams(), issues: [{ kind: 'bogus', severity: 'fatal', note: 42 }] }))
      .toEqual({ code: 'ISSUES_INVALID', field: 'issues.kind' });
    expect(issueOf({ ...baseParams(), issues: [{ kind: 'edge-artifact', severity: 'fatal', note: 42 }] }))
      .toEqual({ code: 'ISSUES_INVALID', field: 'issues.severity' });
    expect(issueOf({ ...baseParams(), issues: [{ kind: 'edge-artifact', severity: 'info', note: 42 }] }))
      .toEqual({ code: 'ISSUES_INVALID', field: 'issues.note' });
  });

  it('happy-paths: الحمل الكامل يمر — reason بطول الحد وissues متعددة ومستويات الشدة الثلاث', () => {
    acceptParams({
      artifactId: 'cart_9',
      reviewer: 'editor',
      reason: 'y'.repeat(2000),
      issues: [
        { kind: 'edge-artifact', severity: 'info', note: 'n1' },
        { kind: 'wrong-dims', severity: 'warning', note: null },
        { kind: 'invalid-output', severity: 'error', note: undefined },
      ],
    });
    acceptParams({ artifactId: 'a', reviewer: 'agent' }); // الأدنى المطلق
  });
});

// ---------- buildCompositionBand: نطاق الاتحاد (13-4) ----------

describe('عقد التركيب: بنّاء نطاق الاتحاد (13-4)', () => {
  it('p12-bottom-row-both-directions: مضلع بقاع y+h يختم w×h بالضبط — وبقاع y+h−1 يسقط الصف الأخير (درس P12)', () => {
    // لوحة 40×30؛ الصندوق {x:10, y:6, w:20, h:8} — مستطيل بكسلات نصف-مفتوح
    // [10,30)×[6,14): الأعمدة 10..29 والصفوف 6..13 = 160 بكسلاً.
    const rect = { x: 10, y: 6, w: 20, h: 8 };
    const bandRect = buildCompositionBand(40, 30, { polygon: null, bboxRect: rect, maskRgba: null });
    expect(bandPxOf(bandRect)).toBe(160); // w×h بالضبط
    // (أ) المضلع بقاع y+h=14: الرؤوس (10,6)(29,6)(29,14)(10,14) — مراكز الصفوف
    // yc=y+0.5 كلها < ymax=14 حتى صف 13 (yc=13.5) فيُختم w×h بالضبط، ويطابق
    // نطاق المصدر المستطيلي بتّياً (اتحاد المصدرين فوق الهندسة نفسها):
    const polyFull = [[10, 6], [29, 6], [29, 14], [10, 14]] as number[][];
    const bandPolyFull = buildCompositionBand(40, 30, { polygon: polyFull, bboxRect: null, maskRgba: null });
    expectBandsEqual(bandPolyFull, bandRect);
    expect(bandPxOf(bandPolyFull)).toBe(160);
    expect(bandPolyFull[13 * 40 + 10]!).toBe(255); // الصف الأخير y+h−1 داخل
    expect(bandPolyFull[14 * 40 + 10]!).toBe(0); // الصف y+h خارج — قاع نصف-مفتوح
    // (ب) المضلع بقاع y+h−1=13: صفوف yc<13 حتى صف 12 (yc=12.5) — الصف الأخير
    // (13) يسقط: الفرق عن نطاق الصندوق = الصف 13 كاملاً (20 بكسلاً) ولا غير:
    const polyShort = [[10, 6], [29, 6], [29, 13], [10, 13]] as number[][];
    const bandPolyShort = buildCompositionBand(40, 30, { polygon: polyShort, bboxRect: null, maskRgba: null });
    const dirty: number[] = [];
    for (let i = 0; i < bandRect.length; i++) {
      if (bandPolyShort[i]! !== bandRect[i]!) dirty.push(i);
    }
    expect(dirty).toEqual([13 * 40 + 10 + 0, 13 * 40 + 11, 13 * 40 + 12, 13 * 40 + 13, 13 * 40 + 14, 13 * 40 + 15, 13 * 40 + 16, 13 * 40 + 17, 13 * 40 + 18, 13 * 40 + 19, 13 * 40 + 20, 13 * 40 + 21, 13 * 40 + 22, 13 * 40 + 23, 13 * 40 + 24, 13 * 40 + 25, 13 * 40 + 26, 13 * 40 + 27, 13 * 40 + 28, 13 * 40 + 29]);
    expect(bandPolyShort[12 * 40 + 10]!).toBe(255); // الصف 12 باقٍ داخل
    expect(bandPolyShort[13 * 40 + 29]!).toBe(0); // والصف 13 سقط كاملاً
    expect(bandPxOf(bandPolyShort)).toBe(140); // 7 صفوف × 20 عموداً
  });

  it('union-not-intersection: مضلع رأسه خارج الصندوق يظل مختوماً خارج النطاق — النطاق يغطيه (الاتحاد لا التقاطع)', () => {
    // لوحة 40×30؛ الصندوق {x:10,y:10,w:12,h:8} (96 بكسلاً: صفوف 10..17)؛
    // ومثلث رأسه فوق الصندوق كلياً: (22,4)(28,4)(25,10) — صفوف 4..9.
    // المثلث ∩ الصندوق = ∅ (صفوف المثلث كلها < 10): فتحت التقاطع لكان النطاق
    // فارغاً؛ تحت الاتحاد هو مجموعهما = 96 + 24 = 120 بكسلاً.
    const rect = { x: 10, y: 10, w: 12, h: 8 };
    const tri = [[22, 4], [28, 4], [25, 10]] as number[][];
    const bandP = buildCompositionBand(40, 30, { polygon: tri, bboxRect: null, maskRgba: null });
    const bandR = buildCompositionBand(40, 30, { polygon: null, bboxRect: rect, maskRgba: null });
    const bandU = buildCompositionBand(40, 30, { polygon: tri, bboxRect: rect, maskRgba: null });
    // قانون الاتحاد بكسلاً-بكسلاً: النطاق = (مضلع) ∪ (صندوق) بالضبط:
    const union: number[] = [];
    for (let i = 0; i < bandU.length; i++) {
      const expected = bandP[i]! === 255 || bandR[i]! === 255 ? 255 : 0;
      if (bandU[i]! !== expected) union.push(i);
    }
    expect(union, 'union must equal polygon ∪ rect exactly').toEqual([]);
    expect(bandPxOf(bandU)).toBe(120); // 96 (صندوق) + 24 (مثلث) — التقاطع معدوم
    expect(bandPxOf(bandP)).toBe(24); // المثلث وحده: صفوف 4..9 بمسح 7+5+5+3+3+1
    expect(bandPxOf(bandR)).toBe(96);
    // بكسلات مفردة: داخل المثلث دون الصندوق ⇒ مختوم (والتقاطع كان سيقصّه):
    expect(bandU[5 * 40 + 25]!).toBe(255); // (25,5) مثلث فقط
    expect(bandU[12 * 40 + 12]!).toBe(255); // (12,12) صندوق فقط
    expect(bandU[5 * 40 + 5]!).toBe(0); // (5,5) لا هذا ولا ذاك
    expect(bandU[20 * 40 + 30]!).toBe(0); // (30,20) بعيد عن الاثنين
  });

  it('mask-alpha-thresholds: alpha=127 خارج و128 داخل (حدّان شاملان) — والقراءة لقناة alpha حصراً مهما كانت القنوات اللونية', () => {
    // لوحة 4×2؛ القناع يضبط alpha حصراً: RGB بيضاء كاملة عند 127 (خارج رغم
    // البياض) وسوداء كاملة عند 128/255 (داخل رغم السواد) — القنوات اللونية
    // لا تُقرأ إطلاقاً (نمط maskFromPng).
    const mask = img(4, 2, (x, y) => {
      const alpha =
        x === 0 && y === 0 ? 127
          : x === 1 && y === 0 ? 128
            : x === 2 && y === 0 ? 127
              : x === 3 && y === 0 ? 128
                : x === 0 && y === 1 ? 255
                  : x === 1 && y === 1 ? 0
                    : x === 2 && y === 1 ? 128
                      : 127; // (3,1)
      const rgb = alpha >= 128 ? 0 : 255; // عمداً معكوسة القنوات
      return [rgb, rgb, rgb, alpha];
    });
    const band = buildCompositionBand(4, 2, { polygon: null, bboxRect: null, maskRgba: mask });
    expectBandsEqual(band, new Uint8Array([0, 255, 0, 255, 255, 0, 255, 0]));
    // (0,0)=127 خارج؛ (1,0)=128 داخل؛ (3,1)=127 خارج؛ (0,1)=255 داخل؛ (1,1)=0 خارج.
  });

  it('half-open-rect: [x,x+w)×[y,y+h) — الحواف الشاملة/المقصية بالضبط وfloor/ceil على الكسري', () => {
    // صحيح: {3,2,4,3} على لوحة 10×8 ⇒ الأعمدة 3..6 والصفوف 2..4 (12 بكسلاً):
    const band = buildCompositionBand(10, 8, { polygon: null, bboxRect: { x: 3, y: 2, w: 4, h: 3 }, maskRgba: null });
    expect(bandPxOf(band)).toBe(12);
    expect(band[2 * 10 + 3]!).toBe(255); // الزاوية الأولى داخل
    expect(band[2 * 10 + 6]!).toBe(255); // آخر عمود داخل (x+w−1)
    expect(band[4 * 10 + 3]!).toBe(255); // آخر صف داخل (y+h−1)
    expect(band[4 * 10 + 6]!).toBe(255);
    expect(band[2 * 10 + 2]!).toBe(0); // x−1 خارج
    expect(band[2 * 10 + 7]!).toBe(0); // x+w خارج — نصف-مفتوح
    expect(band[1 * 10 + 3]!).toBe(0); // y−1 خارج
    expect(band[5 * 10 + 3]!).toBe(0); // y+h خارج — قاع درس P12
    // كسري: {2.2,1.7,3.5,2.3} ⇒ floor(2.2)=2..ceil(5.7)−حدّها 6 مقصوص
    // [2,6) للأعمدة و[1,4) للصفوف ⇒ 12 بكسلاً (4×3):
    const frac = buildCompositionBand(10, 8, { polygon: null, bboxRect: { x: 2.2, y: 1.7, w: 3.5, h: 2.3 }, maskRgba: null });
    expect(bandPxOf(frac)).toBe(12);
    expect(frac[3 * 10 + 5]!).toBe(255); // (5,3) داخل [2.2,5.7)×[1.7,4.0)
    expect(frac[3 * 10 + 6]!).toBe(0); // (6,3) خارج
    expect(frac[4 * 10 + 2]!).toBe(0); // (2,4) خارج — ceil(4.0)=4 مقصوص
  });

  it('null-inputs-empty-band: المدخلات المعدومة كلها ⇒ نطاق فارغ كلي الأصفار بطول w·h', () => {
    const band = buildCompositionBand(7, 5, { polygon: null, bboxRect: null, maskRgba: null });
    expect(band).toHaveLength(35);
    expectBandsEqual(band, new Uint8Array(35)); // كل الأصفار — أي تغيير يُرفض ببوابة الخروج من النطاق.
  });

  it('loud-failures: DIMS/BBOX/POLYGON/MASK_DIMS بصيغها الحرفية — وأسبقية فحص الأبعاد على المصادر', () => {
    const nulls = { polygon: null, bboxRect: null, maskRgba: null };
    // أبعاد اللوحة: غير الصحيحة/السالبة/الكسرية ⇒ DIMS قبل أي مصدر:
    for (const [w, h] of Object.freeze([[0, 5], [5, 0], [-1, 5], [3.5, 5]] as const)) {
      expect(() => buildCompositionBand(w, h, nulls), `dims ${w}x${h}`).toThrowError(/^COMPOSITION_BAND:DIMS$/);
    }
    expect(() => buildCompositionBand(0, 5, { polygon: null, bboxRect: { x: Number.NaN, y: 1, w: 1, h: 1 }, maskRgba: null }))
      .toThrowError(/^COMPOSITION_BAND:DIMS$/); // DIMS يسبق BBOX
    // صندوق فاسد (عدد غير منتهٍ / حقل غائب):
    expect(() => buildCompositionBand(5, 5, { polygon: null, bboxRect: { x: Number.NaN, y: 1, w: 1, h: 1 }, maskRgba: null }))
      .toThrowError(/^COMPOSITION_BAND:BBOX$/);
    expect(() => buildCompositionBand(5, 5, {
      polygon: null,
      bboxRect: { x: 1, y: 1, w: 1 } as unknown as { x: number; y: number; w: number; h: number },
      maskRgba: null,
    })).toThrowError(/^COMPOSITION_BAND:BBOX$/);
    // رؤوس مضلع فاسدة (عدد غير منتهٍ / رأس ليس زوجاً):
    expect(() => buildCompositionBand(5, 5, { polygon: [[0, 0], [Number.NaN, 5], [10, 5]], bboxRect: null, maskRgba: null }))
      .toThrowError(/^COMPOSITION_BAND:POLYGON$/);
    expect(() => buildCompositionBand(5, 5, {
      polygon: [[0, 0], 'ab' as unknown as number, [10, 5]] as unknown as number[][],
      bboxRect: null,
      maskRgba: null,
    })).toThrowError(/^COMPOSITION_BAND:POLYGON$/);
    // قناع بأبعاد ≠ اللوحة أو طول بايتات خاطئ:
    expect(() => buildCompositionBand(5, 5, {
      polygon: null,
      bboxRect: null,
      maskRgba: { width: 4, height: 4, data: new Uint8Array(4 * 4 * 4) },
    })).toThrowError(/^COMPOSITION_BAND:MASK_DIMS$/);
    expect(() => buildCompositionBand(5, 5, {
      polygon: null,
      bboxRect: null,
      maskRgba: { width: 5, height: 5, data: new Uint8Array(10) },
    })).toThrowError(/^COMPOSITION_BAND:MASK_DIMS$/);
  });

  it('subtriangle-ignored: مضلع دون ثلاثة رؤوس يُتجاهل — لا رمي ونطاق فارغ (قانون 11-2)', () => {
    for (const poly of Object.freeze([[], [[0, 0]], [[0, 0], [9, 9]]]) as unknown as number[][][]) {
      const band = buildCompositionBand(6, 6, { polygon: poly, bboxRect: null, maskRgba: null });
      expect(band).toHaveLength(36);
      expectBandsEqual(band, new Uint8Array(36)); // تجاهل كامل — الختم غير معرّف تحته
    }
    // وبمصدر آخر حاضر يعمل المصدر الثاني وحده (التجاهل لا يلغي الاتحاد):
    const withRect = buildCompositionBand(6, 6, { polygon: [[1, 1]], bboxRect: { x: 2, y: 2, w: 2, h: 2 }, maskRgba: null });
    expect(bandPxOf(withRect)).toBe(4);
  });

  it('band-determinism: نداءان متطابقان ⇒ نطاقان متطابقان بتّياً (مصادر مختلطة)', () => {
    const inputs = {
      polygon: [[22, 4], [28, 4], [25, 10]] as number[][],
      bboxRect: { x: 10, y: 10, w: 12, h: 8 },
      maskRgba: img(40, 30, (x, y) => [0, 0, 0, (x + y) % 2 === 0 ? 200 : 100]),
    };
    const a = buildCompositionBand(40, 30, inputs);
    const b = buildCompositionBand(40, 30, inputs);
    expectBandsEqual(a, b);
    expect(bandPxOf(a)).toBe(bandPxOf(b));
  });
});

// ---------- computeCompositionDiff: الفرق البتّي رباعي القنوات ----------

describe('عقد التركيب: الفرق البتّي رباعي القنوات', () => {
  it('alpha-inclusive-change: بكسل يختلف بالألفا فقط يُحسب تغييراً — بتّياً بلا عتبة ولا سماحية', () => {
    // لوحة 3×1؛ النطاق كامل. بكسل (0) يختلف بالألفا فقط (255→254)؛ بكسل (2)
    // يختلف بالأزرق فقط (30→37)؛ بكسل (1) متطابق.
    const base = img(3, 1, () => [10, 20, 30, 255]);
    const cand = img(3, 1, (x) => (x === 0 ? [10, 20, 30, 254] : x === 2 ? [10, 20, 37, 255] : [10, 20, 30, 255]));
    const band = buildCompositionBand(3, 1, { polygon: null, bboxRect: { x: 0, y: 0, w: 3, h: 1 }, maskRgba: null });
    const m = computeCompositionDiff(base, cand, band, 3, 1);
    expect(m.affectedPx).toBe(2); // الألفا الفردية تغيير كامل الأهلية
    expect(m.outsidePx).toBe(0);
    expect(m.bandPx).toBe(3);
    expect(m.maxChannelErr).toBe(7); // أقصى فرق قناة مفردة: |30−37|=7 (وفرق الألفا 1)
    expect(m.changedBbox).toEqual({ x: 0, y: 0, w: 3, h: 1 }); // غلاف المتغير (0 و2)
    expect(m.protectOverlapPx).toBe(0); // الدالة النقية تعيدها صفراً — المحرك يملؤها
  });

  it('affected-outside-split: الفروق داخل النطاق affected وخارجه outside — مع bandPx', () => {
    // لوحة 4×1 كلها متغيرة؛ النطاق يغطي البكسلين 1 و2 فقط.
    const base = img(4, 1, () => [200, 200, 200, 255]);
    const cand = img(4, 1, () => [201, 201, 201, 255]);
    const band = new Uint8Array([0, 255, 255, 0]);
    const m = computeCompositionDiff(base, cand, band, 4, 1);
    expect(m.bandPx).toBe(2);
    expect(m.affectedPx).toBe(2);
    expect(m.outsidePx).toBe(2);
    expect(m.changedBbox).toEqual({ x: 0, y: 0, w: 4, h: 1 });
    expect(m.maxChannelErr).toBe(1);
    expect(m.protectOverlapPx).toBe(0);
  });

  it('max-channel-err: أقصى فرق قناة مفردة فوق المتغير حصراً — 200 و201 ⇒ 201؛ والفرق الصفري لا يخفضها', () => {
    // لوحة 3×1: (0) فرق R=200؛ (1) فرق G=201؛ (2) متطابق.
    const base = img(3, 1, () => [0, 0, 0, 255]);
    const cand = img(3, 1, (x) => (x === 0 ? [200, 0, 0, 255] : x === 1 ? [0, 201, 0, 255] : [0, 0, 0, 255]));
    const band = new Uint8Array(3); // نطاق فارغ — المتغير كله خارج
    const m = computeCompositionDiff(base, cand, band, 3, 1);
    expect(m.maxChannelErr).toBe(201);
    expect(m.outsidePx).toBe(2);
    expect(m.affectedPx).toBe(0);
  });

  it('changed-bbox: الغلاف المحيط أو العدم عند صفر تغيير — مع maxChannelErr=0', () => {
    // متغيران متناثران (2,0) و(0,3) على لوحة 5×4 ⇒ الغلاف {0,0,3,4}:
    const base = img(5, 4, () => [50, 50, 50, 255]);
    const cand = img(5, 4, (x, y) => ((x === 2 && y === 0) || (x === 0 && y === 3) ? [51, 50, 50, 255] : [50, 50, 50, 255]));
    const band = new Uint8Array(20); // فارغ — كلا المتغيرين خارج
    const m = computeCompositionDiff(base, cand, band, 5, 4);
    expect(m.changedBbox).toEqual({ x: 0, y: 0, w: 3, h: 4 });
    // صفر تغيير ⇒ bbox معدوم وكل المقاييس صفر:
    const m0 = computeCompositionDiff(base, base, band, 5, 4);
    expect(m0.changedBbox).toBeNull();
    expect(m0.affectedPx).toBe(0);
    expect(m0.outsidePx).toBe(0);
    expect(m0.maxChannelErr).toBe(0);
  });

  it('neighbors-order-cap-drop: تنازلياً بالعدد ثم معجمياً بالمعرف؛ السقف 8؛ إسقاط الصفري؛ والغياب ⇒ مصفوفة فارغة', () => {
    // لوحة 8×1 كلها متغيرة (فرق 1/قناة)؛ النطاق يغطي 0..3.
    const base = img(8, 1, () => [200, 200, 200, 255]);
    const cand = img(8, 1, () => [201, 201, 201, 255]);
    const band = new Uint8Array([255, 255, 255, 255, 0, 0, 0, 0]);
    const mask = (...px: number[]) => {
      const m = new Uint8Array(8);
      for (const p of px) m[p]! = 255;
      return m;
    };
    const neighbors = [
      { regionId: 'n-aa', mask: mask(0, 1) }, // px=2
      { regionId: 'n-i', mask: mask(0, 1) }, // px=2 — تعادل مع n-aa يُفكّ معجمياً
      { regionId: 'n-a', mask: mask(0) },
      { regionId: 'n-b', mask: mask(1) },
      { regionId: 'n-c', mask: mask(2) },
      { regionId: 'n-d', mask: mask(3) },
      { regionId: 'n-e', mask: mask(4) },
      { regionId: 'n-f', mask: mask(5) },
      { regionId: 'n-g', mask: mask(6) }, // التاسع — يُقتطع بالسقف
      { regionId: 'n-h', mask: mask(7) }, // العاشر — يُقتطع كذلك
      { regionId: 'n-j', mask: mask() }, // صفري — يُسقط قبل الترتيب
    ];
    const m = computeCompositionDiff(base, cand, band, 8, 1, neighbors);
    expect(m.neighborOverlap).toEqual([
      { regionId: 'n-aa', px: 2 },
      { regionId: 'n-i', px: 2 },
      { regionId: 'n-a', px: 1 },
      { regionId: 'n-b', px: 1 },
      { regionId: 'n-c', px: 1 },
      { regionId: 'n-d', px: 1 },
      { regionId: 'n-e', px: 1 },
      { regionId: 'n-f', px: 1 },
    ]);
    expect(m.neighborOverlap).toHaveLength(8); // سقف maxNeighborsReported
    // بدون المعامل ⇒ مصفوفة فارغة (المحرك يملؤها):
    const bare = computeCompositionDiff(base, cand, band, 8, 1);
    expect(bare.neighborOverlap).toEqual([]);
  });

  it('diff-loud-failures: أبعاد خاطئة ترمي بصوت — BASE/CANDIDATE/BAND/NEIGHBOR_DIMS', () => {
    const base = img(8, 1, () => [1, 2, 3, 255]);
    const cand = img(8, 1, () => [1, 2, 3, 255]);
    const band = new Uint8Array(8);
    expect(() => computeCompositionDiff({ width: 7, height: 1, data: base.data }, cand, band, 8, 1))
      .toThrowError(/^COMPOSITION_DIFF:BASE_DIMS$/);
    expect(() => computeCompositionDiff(base, { width: 8, height: 1, data: new Uint8Array(7 * 4) }, band, 8, 1))
      .toThrowError(/^COMPOSITION_DIFF:CANDIDATE_DIMS$/);
    expect(() => computeCompositionDiff(base, cand, new Uint8Array(7), 8, 1))
      .toThrowError(/^COMPOSITION_DIFF:BAND_DIMS$/);
    expect(() => computeCompositionDiff(base, cand, band, 8, 1, [{ regionId: 'n', mask: new Uint8Array(7) }]))
      .toThrowError(/^COMPOSITION_DIFF:NEIGHBOR_DIMS$/);
  });
});

// ---------- compositeBand: الدمج الثنائي 0/1 ----------

describe('عقد التركيب: الدمج الثنائي 0/1', () => {
  it('binary-merge: خارج النطاق بايتات الأساس حرفياً وداخله بايتات المرشح حرفياً — لا مزج', () => {
    // لوحة 3×2؛ النطاق يغطي (1,0) و(0,1) فقط.
    const base = img(3, 2, (x, y) => [10 + x, 20 + y, 30 + x + y, 40]);
    const cand = img(3, 2, (x, y) => [110 + x, 120 + y, 130 + x + y, 140]);
    const band = new Uint8Array([0, 255, 0, 255, 0, 0]);
    const merged = compositeBand(base, cand, band, 3, 2);
    // داخل النطاق: مرشح حرفياً:
    expect([merged.data[4]!, merged.data[5]!, merged.data[6]!, merged.data[7]!]).toEqual([111, 120, 131, 140]); // (1,0)
    expect([merged.data[12]!, merged.data[13]!, merged.data[14]!, merged.data[15]!]).toEqual([110, 121, 131, 140]); // (0,1) — 130+x+y بواقع x=0,y=1
    // خارج النطاق: أساس حرفياً:
    expect([merged.data[0]!, merged.data[1]!, merged.data[2]!, merged.data[3]!]).toEqual([10, 20, 30, 40]); // (0,0)
    expect([merged.data[8]!, merged.data[9]!, merged.data[10]!, merged.data[11]!]).toEqual([12, 20, 32, 40]); // (2,0) — 10+x، 20+y، 30+x+y
    expect([merged.data[16]!, merged.data[17]!, merged.data[18]!, merged.data[19]!]).toEqual([11, 21, 32, 40]); // (1,1)
    expect([merged.data[20]!, merged.data[21]!, merged.data[22]!, merged.data[23]!]).toEqual([12, 21, 33, 40]); // (2,1)
    // النطاق الكامل ⇒ merged ≡ مرشح؛ والنطاق الفارغ ⇒ merged ≡ أساس:
    expectImagesEqual(compositeBand(base, cand, new Uint8Array(6).fill(255), 3, 2), cand);
    expectImagesEqual(compositeBand(base, cand, new Uint8Array(6), 3, 2), base);
  });

  it('safety-identity-both-directions: خارج النطاق صفر تغيير ⇒ merged ≡ candidate بتّياً؛ وتغيير خارج النطاق ⇒ الهوية تنكسر', () => {
    // لوحة 4×1؛ النطاق يغطي 0 و1.
    const base = img(4, 1, () => [100, 100, 100, 255]);
    const band = new Uint8Array([255, 255, 0, 0]);
    // (أ) كل التغيير داخل النطاق (outsidePx=0): المرشح يختلف عند 0 و1 فقط:
    const candA = img(4, 1, (x) => (x < 2 ? [105, 100, 100, 255] : [100, 100, 100, 255]));
    const mergedA = compositeBand(base, candA, band, 4, 1);
    expectImagesEqual(mergedA, candA); // هوية السلامة قائمة بتّياً
    // (ب) تغيير خارج النطاق (البكسل 3): الهوية تنكسر عند 3 حصراً وتبقى قائمة عند 0..2:
    const candB = img(4, 1, (x) => (x < 2 ? [105, 100, 100, 255] : x === 3 ? [100, 109, 100, 255] : [100, 100, 100, 255]));
    const mergedB = compositeBand(base, candB, band, 4, 1);
    expect([mergedB.data[12]!, mergedB.data[13]!, mergedB.data[14]!, mergedB.data[15]!])
      .toEqual([100, 100, 100, 255]); // البكسل 3 = الأساس
    expect([candB.data[12]!, candB.data[13]!, candB.data[14]!, candB.data[15]!])
      .toEqual([100, 109, 100, 255]); // ≠ المرشح — الانكسار
    expect([mergedB.data[0]!, mergedB.data[2]!]).toEqual([candB.data[0]!, candB.data[2]!]); // والباقي مطابق
    let broken = 0;
    for (let i = 0; i < 16; i++) if (mergedB.data[i]! !== candB.data[i]!) broken++;
    expect(broken).toBe(1); // بايت G للبكسل 3 وحده
  });

  it('merge-loud-failures: أبعاد خاطئة ترمي بصوت — BASE/CANDIDATE/BAND_DIMS', () => {
    const base = img(4, 1, () => [1, 2, 3, 4]);
    const cand = img(4, 1, () => [5, 6, 7, 8]);
    expect(() => compositeBand({ width: 3, height: 1, data: base.data }, cand, new Uint8Array(4), 4, 1))
      .toThrowError(/^COMPOSITION_MERGE:BASE_DIMS$/);
    expect(() => compositeBand(base, { width: 4, height: 1, data: new Uint8Array(15) }, new Uint8Array(4), 4, 1))
      .toThrowError(/^COMPOSITION_MERGE:CANDIDATE_DIMS$/);
    expect(() => compositeBand(base, cand, new Uint8Array(3), 4, 1))
      .toThrowError(/^COMPOSITION_MERGE:BAND_DIMS$/);
  });
});

// ---------- نقاء الوحدة ----------

describe('عقد التركيب: نقاء الوحدة', () => {
  it('zero-import-law: مسح ساكر لمصدر العقد — لا import ولا require ولا from sharp/node:*', () => {
    const src = readFileSync(join(process.cwd(), 'src', 'shared', 'cleaning', 'composition.ts'), 'utf8');
    expect(/^import/m.test(src), 'the contract source must contain no import statements').toBe(false);
    expect(src.includes('require('), 'the contract source must contain no require() calls').toBe(false);
    expect(
      /\bfrom\s+['"](sharp|node:[^'"]+)['"]/.test(src),
      'the contract source must import nothing from sharp or node:*',
    ).toBe(false);
    // كل الملف تعليقات وإعلانات نقية — يُستهلك من main والمعاينة معاً بلا وسطاء.
  });
});
