// الخصومة الحتمية لقناع التنظيف: fuzz مصنَّف بأوراكل يدوي + مصفوفة الحواف + تثبيت المصدر
// STAGE 05 · PHASE 07 (P07-F10 · FR-T5-007 · S5-011): الجدار الناري عقد — المدقق النقي
// لا يرمي أبداً بل يصنِّف (ok:true أو ok:false بكود من مفردة مجمّدة حصراً). التوليد بـ
// mulberry32 بثوابت المنزل [1814248701, 2654435761, 1, 0] (نفس متجه lcg في
// geometry-golden.json) وبذرة مجمدة 20261107 — لا Date.now ولا Math.random: كل تسلسل
// قابل لإعادة الإنتاج حرفياً. الأوراكل اليدوي يتوقع كود الرفض لكل تحوير مفرد، والفوضى
// المتراكبة تُعفى من التنبؤ بصدق، ونسبة التوافق تُقاس وتُقفل أدناه. تثبيت المصدر يقرأ
// maskEditor.ts/ipc.ts نصّياً كي يكسر أي تراجع عن الحسم المركزي 07-8 أو تدفيع المدقق
// خلف المحرك. مكمِّل لا مكرِّر لأخوة اللوحة (cleaning-mask-strokes/editor-roundtrip).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  MASK_STROKES_VERSION,
  MAX_STROKES_PER_REQUEST,
  MASK_STROKE_RADIUS_MIN,
  MASK_STROKE_RADIUS_MAX,
  MASK_POLYGON_MIN_VERTS,
  MASK_POLYGON_MAX_VERTS,
  MASK_POINTS_MAX,
  MASK_WAND_TOLERANCE_MIN,
  MASK_WAND_TOLERANCE_MAX,
  MASK_DIMS_MAX,
  decodeEnvelope,
  isMaskEditEnvelope,
  validateMaskStrokesRequest,
} from '@shared/cleaning/maskStrokes';
import type { MaskEditEnvelope } from '@shared/cleaning/maskStrokes';
import type { MaskStroke } from '@shared/editor/ballon';

const MASKEDITOR_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'maskEditor.ts');
const IPC_SOURCE = join(process.cwd(), 'src', 'main', 'ipc.ts');

// ---- الحتمية: mulberry32 بثوابت المنزل (متجه lcg في tests/fixtures/cleaning/geometry-golden.json) ----
const FUZZ_SEED = 20261107;
const LCG_CONSTANTS = [1814248701, 2654435761, 1, 0] as const;

/** mulberry32 بثوابت المنزل الأربعة — البذرة المجمدة مصدر العشوائية الوحيد هنا. */
function mulberry32(seed: number): () => number {
  let a = (seed ^ LCG_CONSTANTS[3]) >>> 0;
  return (): number => {
    a = (a + LCG_CONSTANTS[0]) | 0;
    let t = Math.imul(a ^ (a >>> 15), LCG_CONSTANTS[2] | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    t = Math.imul(t ^ (t >>> 13), LCG_CONSTANTS[1]) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** اختيار حتمي من مجموعة — الفهرس داخل المدى رياضياً (يعالج undefined الفهرسة). */
function pick<T>(rng: () => number, pool: readonly T[]): T {
  return pool[Math.floor(rng() * pool.length)] as T;
}

// ---- العينات القاعدية + مجموعة القيم العدائية + المفردة المجمدة ----
const STROKE: MaskStroke = { tool: 'brush', points: [{ x: 1, y: 1 }], radius: 8 };

/** طلب قاعدي سليم — كل تحوير يتفرع منه بجانب واحد معزول. */
function baseReq(over: Record<string, unknown>): Record<string, unknown> {
  return {
    projectId: 'proj-1', pageId: 'page-1', maskId: 'mask-1',
    strokes: [STROKE], width: 800, height: 600, ...over,
  };
}

/** مجموعة القيم العدائية المجمدة — تُطعَّم في الحقول باختيار LCG. */
const HOSTILE_POOL: readonly unknown[] = [
  null, undefined, NaN, Infinity, -0, 1e10, '', 'x', [], {}, 2 ** 31, -1, 0.5, 12001, 1001,
];

/** مفردة رفض المدقق المجمدة — أي كود خارجها كسر لجدار التصنيف. */
const REJECT_VOCAB: readonly string[] = [
  'REQUEST_NOT_OBJECT', 'ID_INVALID', 'ID_EMPTY', 'IMAGE_DIMS_INVALID', 'MASK_STROKES_INVALID',
  'MASK_STROKE_TOOL_INVALID', 'MASK_STROKE_POINTS_INVALID', 'MASK_STROKE_RADIUS_INVALID',
  'MASK_STROKE_BOX_INVALID', 'MASK_STROKE_POLYGON_INVALID', 'MASK_STROKE_SEED_INVALID',
  'MASK_STROKE_TOLERANCE_INVALID', 'MASK_COMBINE_INVALID',
];

const TOP_FIELDS = ['projectId', 'pageId', 'maskId', 'width', 'height', 'strokes', 'combine'] as const;
const STROKE_FIELDS = ['tool', 'points', 'radius', 'box', 'polygon', 'seed', 'tolerance'] as const;

/** عرض القيمة داخل تسمية الحالة — قابل للقراءة عند الفشل. */
function show(v: unknown): string {
  return typeof v === 'string' ? JSON.stringify(v) : String(v);
}

/** ضربات سليمة بعدد n — لحدود عدد الضربات. */
function validStrokes(n: number): MaskStroke[] {
  return Array.from({ length: n }, () => ({ ...STROKE, points: [{ x: 1, y: 1 }] }));
}

/** نقاط {x,y} سليمة بعدد n. */
function validPoints(n: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, k) => ({ x: k, y: k }));
}

/** رؤوس [x,y] سليمة بعدد n. */
function validVerts(n: number): number[][] {
  return Array.from({ length: n }, (_, k) => [k, k]);
}

// ---- الأوراكل اليدوي: توقع الكود لكل تحوير مفرد (قرار مستقل مكتوب يدوياً) ----
// 'OK' = توقّع قبول · null = تحوير متراكب يعجز الأوراكل عن التنبؤ بصدق.

function oracleDrop(field: string): string {
  if (field === 'projectId' || field === 'pageId' || field === 'maskId') return 'ID_INVALID';
  if (field === 'width' || field === 'height') return 'IMAGE_DIMS_INVALID';
  if (field === 'strokes') return 'MASK_STROKES_INVALID';
  return 'OK'; // combine اختياري: حذفه يُبقي الطلب سليماً
}

function oracleSetTop(field: string, v: unknown): string {
  if (field === 'projectId' || field === 'pageId' || field === 'maskId') {
    if (typeof v !== 'string') return 'ID_INVALID';
    return v.length === 0 ? 'ID_EMPTY' : 'OK'; // 'x' من المجموعة سلسلة غير فارغة ⇒ سليم
  }
  if (field === 'width' || field === 'height') {
    return v === 1001 ? 'OK' : 'IMAGE_DIMS_INVALID'; // 1001 وحدها عدد صحيح داخل 1..12000
  }
  if (field === 'strokes') return 'MASK_STROKES_INVALID'; // غير مصفوفة أو فارغة (طول 0)
  return v === undefined ? 'OK' : 'MASK_COMBINE_INVALID'; // combine اختيارية
}

function oracleSetStroke(field: string, v: unknown): string {
  if (field === 'tool') return 'MASK_STROKE_TOOL_INVALID'; // لا قيمة من المجموعة ضمن الأدوات الثماني
  if (field === 'points') {
    if (Array.isArray(v) && v.length === 0) return 'OK'; // الطول 0 مقبول — الحقيقة الهابطة
    return 'MASK_STROKE_POINTS_INVALID'; // points إلزامية: undefined وغير المصفوفات تُرفض
  }
  if (field === 'radius') return 'MASK_STROKE_RADIUS_INVALID'; // لا عدد صحيح ضمن 1..500 في المجموعة
  // box/polygon/seed/tolerance اختيارية: undefined يُقبل وما عداه يُرفض بكوده
  if (field === 'box') return v === undefined ? 'OK' : 'MASK_STROKE_BOX_INVALID';
  if (field === 'polygon') return v === undefined ? 'OK' : 'MASK_STROKE_POLYGON_INVALID';
  if (field === 'seed') return v === undefined ? 'OK' : 'MASK_STROKE_SEED_INVALID';
  return v === undefined ? 'OK' : 'MASK_STROKE_TOLERANCE_INVALID'; // tolerance
}

interface FuzzCase {
  readonly label: string;
  readonly req: unknown;
  /** 'OK' = توقّع قبول · كود رفض = توقّع تصنيف · null = عجز صادق عن التنبؤ. */
  readonly oracle: string | null;
}

/** تحوير مفرد معزول — الأورالب واثق من كوده حصراً. */
function singleMutation(i: number, rng: () => number): FuzzCase {
  const kind = pick(rng, ['drop', 'set-top', 'set-stroke', 'strokes-count', 'points-count', 'polygon-count'] as const);
  if (kind === 'drop') {
    const field = pick(rng, TOP_FIELDS);
    const req = baseReq({});
    delete req[field];
    return { label: `#${i} drop ${field}`, req, oracle: oracleDrop(field) };
  }
  if (kind === 'set-top') {
    const field = pick(rng, TOP_FIELDS);
    const v = pick(rng, HOSTILE_POOL);
    return { label: `#${i} set ${field}=${show(v)}`, req: baseReq({ [field]: v }), oracle: oracleSetTop(field, v) };
  }
  if (kind === 'set-stroke') {
    const field = pick(rng, STROKE_FIELDS);
    const v = pick(rng, HOSTILE_POOL);
    return {
      label: `#${i} stroke.${field}=${show(v)}`,
      req: baseReq({ strokes: [{ ...STROKE, [field]: v }] }),
      oracle: oracleSetStroke(field, v),
    };
  }
  if (kind === 'strokes-count') {
    const n = pick(rng, [0, MAX_STROKES_PER_REQUEST + 1, 12001] as const);
    return { label: `#${i} strokes[${n}]`, req: baseReq({ strokes: validStrokes(n) }), oracle: 'MASK_STROKES_INVALID' };
  }
  if (kind === 'points-count') {
    const n = pick(rng, [MASK_POINTS_MAX + 1, 12001] as const);
    return {
      label: `#${i} points[${n}]`,
      req: baseReq({ strokes: [{ ...STROKE, points: validPoints(n) }] }),
      oracle: 'MASK_STROKE_POINTS_INVALID',
    };
  }
  const n = pick(rng, [MASK_POLYGON_MIN_VERTS - 1, MASK_POLYGON_MAX_VERTS + 1] as const);
  return {
    label: `#${i} polygon[${n}]`,
    req: baseReq({ strokes: [{ ...STROKE, polygon: validVerts(n) }] }),
    oracle: 'MASK_STROKE_POLYGON_INVALID',
  };
}

/** فوضى متراكبة (2..3 تحويرات) — الأوراكل يعترف بعجزه هنا فلا يتنبأ. */
function kitchenSink(i: number, rng: () => number): FuzzCase {
  const req = baseReq({});
  const depth = 2 + Math.floor(rng() * 2);
  for (let m = 0; m < depth; m++) {
    const roll = rng();
    if (roll < 0.5) {
      req[pick(rng, TOP_FIELDS)] = pick(rng, HOSTILE_POOL);
    } else if (roll < 0.8) {
      req.strokes = [{ ...STROKE, [pick(rng, STROKE_FIELDS)]: pick(rng, HOSTILE_POOL) }];
    } else {
      delete req[pick(rng, TOP_FIELDS)];
    }
  }
  return { label: `#${i} kitchen-sink×${depth}`, req, oracle: null };
}

// ---- مولّدات السليم (للـfuzz الإيجابي والأظرفة) ----
const MASK_TOOLS_ALL = [
  'brush', 'eraser', 'rect', 'ellipse', 'polygon', 'lasso', 'wand', 'inpaint-brush',
] as const satisfies readonly MaskStroke['tool'][];

function randomValidStroke(rng: () => number): MaskStroke {
  const tool = pick(rng, MASK_TOOLS_ALL);
  const stroke: MaskStroke = {
    tool,
    points: Array.from({ length: Math.floor(rng() * 4) }, (_, k) => ({ x: k + rng() * 100, y: rng() * 100 })),
    radius: 1 + Math.floor(rng() * 500), // 1..500 عدد صحيح
  };
  if (tool === 'rect' || tool === 'ellipse' || rng() < 0.25) {
    stroke.box = { x: 0, y: 0, w: 1 + Math.floor(rng() * 500), h: 1 + Math.floor(rng() * 500) };
  }
  if (tool === 'polygon' || tool === 'lasso' || rng() < 0.25) {
    const verts = MASK_POLYGON_MIN_VERTS + Math.floor(rng() * (MASK_POLYGON_MAX_VERTS - MASK_POLYGON_MIN_VERTS + 1));
    stroke.polygon = validVerts(verts); // 3..256
  }
  if (tool === 'wand' || rng() < 0.25) {
    stroke.seed = { x: Math.floor(rng() * 800), y: Math.floor(rng() * 600) };
    stroke.tolerance = MASK_WAND_TOLERANCE_MIN + Math.floor(rng() * (MASK_WAND_TOLERANCE_MAX - MASK_WAND_TOLERANCE_MIN + 1));
  }
  return stroke;
}

function randomValidRequest(rng: () => number): unknown {
  const req: Record<string, unknown> = {
    projectId: `p${Math.floor(rng() * 1000)}`,
    pageId: `g${Math.floor(rng() * 1000)}`,
    maskId: `m${Math.floor(rng() * 1000)}`,
    strokes: Array.from({ length: 1 + Math.floor(rng() * 3) }, () => randomValidStroke(rng)),
    width: 1 + Math.floor(rng() * MASK_DIMS_MAX), // 1..12000
    height: 1 + Math.floor(rng() * MASK_DIMS_MAX),
  };
  if (rng() < 0.5) req.combine = pick(rng, ['replace', 'merge', 'subtract'] as const);
  return req;
}

// ---- إشباع بالنوع: القيم العشر مرآة اتحاد MaskEditEnvelope حرفياً (أي انزياح يكسر tsc) ----
const MASK_CHANGE_VALUES = [
  'create', 'stroke', 'invert', 'merge', 'subtract',
  'expand', 'shrink', 'feather', 'erase', 'restore',
] as const satisfies readonly MaskEditEnvelope['change'][];
type ChangeValue = (typeof MASK_CHANGE_VALUES)[number];
type ExactUnion<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type ChangeUnionFrozen = ExactUnion<ChangeValue, MaskEditEnvelope['change']>;

function randomEnvelope(rng: () => number, change: MaskEditEnvelope['change']): MaskEditEnvelope {
  switch (change) {
    case 'create':
      return { v: 1, change: 'create', params: {} };
    case 'stroke':
      return {
        v: 1, change: 'stroke',
        params: { strokes: [randomValidStroke(rng)], combine: pick(rng, ['replace', 'merge', 'subtract'] as const) },
      };
    case 'invert':
      return { v: 1, change: 'invert', params: {} };
    case 'merge':
      return { v: 1, change: 'merge', params: { sourceDocumentId: `doc${1 + Math.floor(rng() * 50)}` } };
    case 'subtract':
      return { v: 1, change: 'subtract', params: { sourceDocumentId: `doc${1 + Math.floor(rng() * 50)}` } };
    case 'expand':
      return { v: 1, change: 'expand', params: { radius: 1 + Math.floor(rng() * 500) } };
    case 'shrink':
      return { v: 1, change: 'shrink', params: { radius: 1 + Math.floor(rng() * 500) } };
    case 'feather':
      return { v: 1, change: 'feather', params: { radius: 1 + Math.floor(rng() * 500) } };
    case 'erase':
      return { v: 1, change: 'erase', params: { strokes: [randomValidStroke(rng), randomValidStroke(rng)] } };
    case 'restore':
      return { v: 1, change: 'restore', params: { restoreFrom: 1 + Math.floor(rng() * 99) } };
    default: {
      const never: never = change; // إشباع: أي نموّ في الاتحاد يكسر التحوير هنا صراحة
      return never;
    }
  }
}

describe('قناع التنظيف — الخصومة الحتمية: fuzz وحدود وتثبيت المصدر', () => {
  it('fuzz-malformed-requests-classified: 120 طلباً مشوَّهاً بـLCG — الجدار الناري لا يرمي أبداً، والكود من المفردة المجمدة، والأوراكل اليدوي يُقاس توافقه بصدق', () => {
    const rng = mulberry32(FUZZ_SEED);
    const cases: FuzzCase[] = [];
    for (let i = 0; i < 120; i++) {
      // الفوضى المتراكبة في مواضع ثابتة (12.5٪ = 15 حالة) — الأوراكل معفيّ منها بصدق
      cases.push(i % 8 === 5 ? kitchenSink(i, rng) : singleMutation(i, rng));
    }
    let predicted = 0;
    let agreed = 0;
    const disagreements: string[] = [];
    for (const c of cases) {
      let res: ReturnType<typeof validateMaskStrokesRequest>;
      try {
        res = validateMaskStrokesRequest(c.req);
      } catch (err) {
        throw new Error(`كسر الجدار الناري — ${c.label} رمى: ${String(err)}`);
      }
      if (res.ok) {
        if (c.oracle === 'OK') { predicted++; agreed++; }
        else if (c.oracle !== null) { predicted++; disagreements.push(`${c.label}: توقّع ${c.oracle} فجاء ok:true`); }
      } else {
        expect(REJECT_VOCAB.includes(res.code), `${c.label} — الكود "${res.code}" خارج المفردة المجمدة`).toBe(true);
        if (c.oracle === 'OK') { predicted++; disagreements.push(`${c.label}: توقّع ok:true فجاء ${res.code}`); }
        else if (c.oracle !== null) {
          predicted++;
          if (res.code === c.oracle) agreed++;
          else disagreements.push(`${c.label}: توقّع ${c.oracle} فجاء ${res.code}`);
        }
      }
    }
    // التوثيق الصادق: التنبؤ ≥80٪ (البقية فوضى متراكبة معفيّة) والتوافق ≥80٪ —
    // والقفل الأقوى: أوراكل يدوي أمين يتفق دائماً؛ أي خلاف يُحقَّق لا يُدفن.
    const predictionRate = predicted / cases.length;
    const agreementRate = predicted === 0 ? 1 : agreed / predicted;
    expect(cases).toHaveLength(120);
    expect(predictionRate).toBeGreaterThanOrEqual(0.8);
    expect(agreementRate).toBeGreaterThanOrEqual(0.8);
    expect(predicted).toBe(105); // 120 − 15 فوضى متراكبة (i ≡ 5 mod 8)
    expect(agreed).toBe(105); // توافق 105/105 = 100٪ — المقيس حتمياً بهذه البذرة
    expect(disagreements, `خلافات الأوراكل: ${disagreements.join(' | ')}`).toEqual([]);
  });

  it('fuzz-valid-requests-passthrough: 40 طلباً سليماً مولَّداً بـLCG كلها ok:true — والقيمة تُمرَّر كما هي (نفس المرجع، لا طفرة على الطلب الأصلي)', () => {
    const rng = mulberry32(FUZZ_SEED + 1); // بذرة مستقلة كي لا تترابط مع حالة السلبيات
    for (let i = 0; i < 40; i++) {
      const req = randomValidRequest(rng);
      const before = JSON.parse(JSON.stringify(req)) as unknown; // لقطة قبل النداء
      const res = validateMaskStrokesRequest(req);
      expect(res.ok, `#${i}`).toBe(true);
      if (res.ok) {
        expect(res.value, `#${i} — التمرير حرفياً (نفس المرجع)`).toBe(req);
        expect(req, `#${i} — لا طفرة في الطلب بعد النداء`).toEqual(before);
      }
    }
  });

  it('fuzz-envelope-roundtrip: 60 ظرفاً صالحاً عبر الأوامر العشرة — الحارس صادق، والتسلسل/الاسترجاع JSON يحفظها، وdecodeEnvelope يستخرج change حرفياً', () => {
    const rng = mulberry32(FUZZ_SEED + 2);
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      // الأوائل العشرة تمشي الأعضاء بالترتيب (تغطية مضمونة) والبقية باختيار LCG
      const change = i < 10 ? MASK_CHANGE_VALUES[i % 10]! : pick(rng, MASK_CHANGE_VALUES);
      seen.add(change);
      const env = randomEnvelope(rng, change);
      expect(isMaskEditEnvelope(env), `#${i} ${change}`).toBe(true);
      const revived = JSON.parse(JSON.stringify(env)) as unknown;
      expect(isMaskEditEnvelope(revived), `#${i} ${change} — قابلية التسلسل`).toBe(true);
      const dec = decodeEnvelope([env]);
      expect(dec.change, `#${i} ${change}`).toBe(change);
      expect(dec.envelope, `#${i} ${change}`).toEqual(env);
    }
    expect([...seen].sort()).toEqual([...MASK_CHANGE_VALUES].sort()); // الأعضاء العشرة مغطاة فعلاً
  });

  it('codec-hostile-inputs: decodeEnvelope لا يرمي أبداً — null/undefined/سلسلة/كائن فارغ/صفوف فاسدة كلها محايدة {create, null} (الحقيقة المقروءة من الحارس)', () => {
    const hostile: readonly unknown[] = [null, undefined, 'str', {}, [], [null], ['x']];
    for (const input of hostile) {
      let out: ReturnType<typeof decodeEnvelope>;
      try {
        out = decodeEnvelope(input as never);
      } catch (err) {
        throw new Error(`decodeEnvelope رمى على ${show(input)}: ${String(err)}`);
      }
      expect(out, `المدخل ${show(input)}`).toEqual({ change: 'create', envelope: null });
    }
  });

  it('bounds-boundary-matrix: حواف كل حد بدقّة من الثوابت المصدَّرة — الحد نفسه مقبول والتجاوز ±1 مرفوض بكوده المجمد', () => {
    const MATRIX: readonly {
      readonly label: string;
      readonly okAt: readonly number[];
      readonly badAt: readonly number[];
      readonly rejectCode: string;
      readonly build: (n: number) => unknown;
    }[] = [
      {
        label: `strokes-count@${MAX_STROKES_PER_REQUEST}`,
        okAt: [MAX_STROKES_PER_REQUEST],
        badAt: [MAX_STROKES_PER_REQUEST + 1],
        rejectCode: 'MASK_STROKES_INVALID',
        build: (n): unknown => baseReq({ strokes: validStrokes(n) }),
      },
      {
        label: `radius@${MASK_STROKE_RADIUS_MIN}..${MASK_STROKE_RADIUS_MAX}`,
        okAt: [MASK_STROKE_RADIUS_MIN, MASK_STROKE_RADIUS_MAX],
        badAt: [MASK_STROKE_RADIUS_MIN - 1, MASK_STROKE_RADIUS_MAX + 1],
        rejectCode: 'MASK_STROKE_RADIUS_INVALID',
        build: (n): unknown => baseReq({ strokes: [{ ...STROKE, radius: n }] }),
      },
      {
        label: `polygon@${MASK_POLYGON_MIN_VERTS}..${MASK_POLYGON_MAX_VERTS}`,
        okAt: [MASK_POLYGON_MIN_VERTS, MASK_POLYGON_MAX_VERTS],
        badAt: [MASK_POLYGON_MIN_VERTS - 1, MASK_POLYGON_MAX_VERTS + 1],
        rejectCode: 'MASK_STROKE_POLYGON_INVALID',
        build: (n): unknown => baseReq({ strokes: [{ ...STROKE, polygon: validVerts(n) }] }),
      },
      {
        label: `points@${MASK_POINTS_MAX}`,
        okAt: [MASK_POINTS_MAX],
        badAt: [MASK_POINTS_MAX + 1],
        rejectCode: 'MASK_STROKE_POINTS_INVALID',
        build: (n): unknown => baseReq({ strokes: [{ ...STROKE, points: validPoints(n) }] }),
      },
      {
        label: `tolerance@${MASK_WAND_TOLERANCE_MIN}..${MASK_WAND_TOLERANCE_MAX}`,
        okAt: [MASK_WAND_TOLERANCE_MIN, MASK_WAND_TOLERANCE_MAX],
        badAt: [MASK_WAND_TOLERANCE_MIN - 1, MASK_WAND_TOLERANCE_MAX + 1],
        rejectCode: 'MASK_STROKE_TOLERANCE_INVALID',
        build: (n): unknown => baseReq({ strokes: [{ ...STROKE, tolerance: n }] }),
      },
      {
        label: `width@${MASK_DIMS_MAX}`,
        okAt: [MASK_DIMS_MAX],
        badAt: [MASK_DIMS_MAX + 1],
        rejectCode: 'IMAGE_DIMS_INVALID',
        build: (n): unknown => baseReq({ width: n }),
      },
      {
        label: `height@${MASK_DIMS_MAX}`,
        okAt: [MASK_DIMS_MAX],
        badAt: [MASK_DIMS_MAX + 1],
        rejectCode: 'IMAGE_DIMS_INVALID',
        build: (n): unknown => baseReq({ height: n }),
      },
    ];
    for (const row of MATRIX) {
      for (const v of row.okAt) {
        const res = validateMaskStrokesRequest(row.build(v));
        expect(res.ok, `${row.label}@${v} — يجب أن يُقبل`).toBe(true);
      }
      for (const v of row.badAt) {
        const res = validateMaskStrokesRequest(row.build(v));
        expect(res.ok, `${row.label}@${v} — يجب أن يُرفض`).toBe(false);
        if (!res.ok) expect(res.code, `${row.label}@${v}`).toBe(row.rejectCode);
      }
    }
  });

  it('deeply-nested-garbage: 4097 نقطة متطابقة تُرفض بطولها أولاً، و500 مصفوفة مرتّبة كنقاط تُرفض ورقياً، والمفاتيح المجهولة (50) والقيم العميقة تُتسامَل — الحقيقة الهابطة مثبَّتة', () => {
    // الطول يُفحص قبل المحتوى: فيضان 4097 عنصراً متطابقاً {x:1,y:1}
    const flood = validateMaskStrokesRequest(
      baseReq({ strokes: [{ ...STROKE, points: Array.from({ length: MASK_POINTS_MAX + 1 }, () => ({ x: 1, y: 1 })) }] }),
    );
    expect(flood.ok).toBe(false);
    if (!flood.ok) expect(flood.code).toBe('MASK_STROKE_POINTS_INVALID');
    // نقاطٌ "مصفوفات مرتّبة" (ليست {x,y}): 500 عنصراً متداخلاً
    const nestedArrays = validateMaskStrokesRequest(
      baseReq({ strokes: [{ ...STROKE, points: Array.from({ length: 500 }, () => [1, 2]) }] }),
    );
    expect(nestedArrays.ok).toBe(false);
    if (!nestedArrays.ok) expect(nestedArrays.code).toBe('MASK_STROKE_POINTS_INVALID');
    // 50 مفتاحاً مجهولاً على الضربة ⇒ قبول (المجهول يُتسامَح — سلوك فعلي مثبَّت)
    const junkStroke: Record<string, unknown> = { ...STROKE };
    for (let k = 0; k < 50; k++) junkStroke[`junk${k}`] = { deep: [k, { deeper: null }] };
    const extraKeys = validateMaskStrokesRequest(baseReq({ strokes: [junkStroke] }));
    expect(extraKeys.ok).toBe(true);
    // نقطة تحمل مفتاحاً عميقاً مجهولاً: الورقة {x,y} finit تكفي
    const deepPoint = validateMaskStrokesRequest(
      baseReq({ strokes: [{ ...STROKE, points: [{ x: 1, y: 1, z: { deep: [[[[1]]]] } }] }] }),
    );
    expect(deepPoint.ok).toBe(true);
  });

  it('prototype-pollution-shapes: مدخلات __proto__ عبر JSON.parse لا تمرّ عبر السِّتر — المدقق يعيد نتيجة طبيعية وObject.prototype يبقى نظيفاً قبلها وبعدها', () => {
    expect((Object.prototype as Record<string, unknown>).x).toBeUndefined(); // خط الأساس قبل
    const polluted = JSON.parse(
      '{"__proto__":{"x":1},"projectId":"p","pageId":"g","maskId":"m","strokes":[{"tool":"brush","points":[{"x":1,"y":1}],"radius":8}],"width":10,"height":10}',
    ) as unknown;
    const res = validateMaskStrokesRequest(polluted);
    expect(res.ok).toBe(true); // المفتاح المجهول على مستوى الطلب لا يضرّ — الحقيقة الفعلية
    const strokePolluted = JSON.parse(
      '{"tool":"brush","__proto__":{"x":1},"points":[{"x":1,"y":1}],"radius":8}',
    ) as Record<string, unknown>;
    const res2 = validateMaskStrokesRequest(baseReq({ strokes: [strokePolluted] }));
    expect(res2.ok).toBe(true);
    // ظرف create بحاوية params تحوي مفتاح __proto__ ⇒ الحاوية ليست فارغة ⇒ ليس ظرفاً
    const envPolluted = JSON.parse('{"v":1,"change":"create","params":{"__proto__":{"x":1}}}') as unknown;
    expect(isMaskEditEnvelope(envPolluted)).toBe(false);
    // لا تلويث إطلاقاً — بعد كل النداءات
    expect((Object.prototype as Record<string, unknown>).x).toBeUndefined();
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it('envelope-restore-range: restoreFrom عدد صحيح ≥1 حصراً — {0، -1، 1.5، NaN، Infinity، \'1\'} تُرفض و{1، 2، 1e10} تُقبل (لا سقف أعلى — الحقيقة الفعلية)', () => {
    const rejects: readonly unknown[] = [0, -1, 1.5, NaN, Infinity, '1', null, undefined];
    for (const v of rejects) {
      expect(isMaskEditEnvelope({ v: 1, change: 'restore', params: { restoreFrom: v } }), `restoreFrom=${String(v)}`).toBe(false);
    }
    const accepts: readonly unknown[] = [1, 2, 1e10];
    for (const v of accepts) {
      expect(isMaskEditEnvelope({ v: 1, change: 'restore', params: { restoreFrom: v } }), `restoreFrom=${String(v)}`).toBe(true);
    }
  });

  it('type-saturation-union: القيم العشر كـconst تشبع اتحاد MaskEditEnvelope في الاتجاهين — أي حذف أو إضافة عضو يكسر tsc هنا لا في الإنتاج', () => {
    const frozen: ChangeUnionFrozen = true;
    expect(frozen).toBe(true);
    expect(MASK_CHANGE_VALUES).toHaveLength(10);
    expect(new Set(MASK_CHANGE_VALUES).size).toBe(10); // لا تكرار خفياً
  });

  it('version-and-vocabulary-freeze: ختم mstrokes:v1 حرفياً + مفردة رميات المحرك الأحد عشر كلها موجودة نصّياً في maskEditor.ts (grep-pin)', () => {
    expect(MASK_STROKES_VERSION).toBe('mstrokes:v1');
    const src = readFileSync(MASKEDITOR_SOURCE, 'utf-8');
    const ENGINE_CODES = [
      'MASK_DOCUMENT_NOT_FOUND', 'MASK_VERSION_NOT_FOUND', 'MASK_REGION_LOCKED', 'MASK_RESTORE_NOOP',
      'MASK_SOURCE_PAGE_MISMATCH', 'IMAGE_DIMS_INVALID', 'MASK_PROTECT_RATIONALE_REQUIRED',
      'MASK_ORIGINAL_NOT_FOUND', 'MASK_ERASE_TOOL_INVALID', 'MASK_CHAIN_DIVERGED', 'MASK_RADIUS_INVALID',
    ] as const;
    expect(ENGINE_CODES).toHaveLength(11);
    for (const code of ENGINE_CODES) {
      expect(src.includes(code), `كود المحرك ${code} مفقود من المصدر`).toBe(true);
    }
  });

  it('central-fix-07-8-source-pin: loadWandImage يحسم مسار originalPath بمطلقه قبل join(projectDir, …) — والتعليق العربي يشير إلى الحسم المركزي 07-8 حرفياً', () => {
    const src = readFileSync(MASKEDITOR_SOURCE, 'utf-8');
    expect(src.includes('isAbsolute(page.originalPath)'), 'الحسم المركزي: isAbsolute(page.originalPath)').toBe(true);
    expect(src.includes('join(projectDir, page.originalPath)'), 'الوجهة النسبية join(projectDir, page.originalPath)').toBe(true);
    expect(src.includes('الحسم المركزي 07-8'), 'التعليل العربي للحسم').toBe(true);
    const wandIdx = src.indexOf('loadWandImage');
    const resolveIdx = src.indexOf('isAbsolute(page.originalPath)');
    expect(wandIdx).toBeGreaterThanOrEqual(0);
    expect(resolveIdx, 'الحسم داخل loadWandImage لا في مكان آخر').toBeGreaterThan(wandIdx);
  });

  it('ipc-hardening-source-pin: نافذة معالج maskApplyStrokes — المدقق النقي قبل المحرك حرفياً وصوت INVALID_INPUT:<code>@<field> حرفياً (grep-pin)', () => {
    const src = readFileSync(IPC_SOURCE, 'utf-8');
    const marker = 'IPC.maskApplyStrokes';
    const chIdx = src.indexOf(marker);
    expect(chIdx, 'قناة maskApplyStrokes موجودة في ipc.ts').toBeGreaterThanOrEqual(0);
    const nextHandleIdx = src.indexOf('ipcMain.handle(', chIdx + marker.length);
    const handlerWindow = src.slice(chIdx, nextHandleIdx === -1 ? chIdx + 4000 : nextHandleIdx);
    const valIdx = handlerWindow.indexOf('validateMaskStrokesRequest(req)');
    const applyIdx = handlerWindow.indexOf('engines.applyMaskStrokes(');
    expect(valIdx, 'المدقق النقي داخل نافذة المعالج').toBeGreaterThanOrEqual(0);
    expect(applyIdx, 'استدعاء المحرك بعد المدقق — لا قبله').toBeGreaterThan(valIdx);
    expect(handlerWindow.includes('INVALID_INPUT:${check.code}@${check.field}'), 'صوت الرفض المصنَّف حرفياً').toBe(true);
  });
});
