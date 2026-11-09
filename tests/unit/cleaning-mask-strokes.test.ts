// مدقق طلب mask:apply-strokes + ترميز أظرفة التحرير — تجميد الحدود والرفض المصنَّف
// STAGE 05 · PHASE 07 (FR-T5-007 · S5-011): السلبيات تطالب بأكواد مصنَّفة لا برسائل،
// والحدود تُقارن بجداول حرفية مجمّدة (تغييرها = كسر عقد)، والحقول الاختيارية تُوثَّق
// بسلوكها الفعلي الهابط (rect بلا box مقبول — box اختياري)، والنقاء يُثبت بقراءة
// المصدر نفسه (سطرا استيراد type-only حرفياً — لا node: ولا main ولا validation).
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
  isMaskEditEnvelope,
  decodeEnvelope,
  validateMaskStrokesRequest,
} from '@shared/cleaning/maskStrokes';
import type { MaskStrokesRequestShape } from '@shared/cleaning/maskStrokes';
import type { MaskStroke } from '@shared/editor/ballon';

const MASKSTROKES_SOURCE = join(process.cwd(), 'src', 'shared', 'cleaning', 'maskStrokes.ts');

/** ضربة قاعدية سليمة — كل سلبي يتفرع منها بحقل واحد معطوب حصراً. */
const STROKE: MaskStroke = { tool: 'brush', points: [{ x: 1, y: 1 }], radius: 8 };

/** طلب قاعدي سليم — الدفعات تُفسده بحقل واحد لكل مرة (سلبي معزول). */
function baseReq(over: Record<string, unknown>): unknown {
  return {
    projectId: 'proj-1', pageId: 'page-1', maskId: 'mask-1',
    strokes: [STROKE], width: 800, height: 600, ...over,
  };
}

/** رفض متوقع — يضيق النتيجة إلى {code, field} ويفشل فوراً إن مُرِّر الطلب. */
function rejection(r: unknown): { code: string; field: string } {
  const res = validateMaskStrokesRequest(r);
  if (res.ok) throw new Error('expected rejection but the request passed validation');
  return { code: res.code, field: res.field };
}

/** قبول متوقع — يضيق إلى القيمة الممرَّرة (pass-through). */
function acceptance(r: unknown): MaskStrokesRequestShape {
  const res = validateMaskStrokesRequest(r);
  if (!res.ok) throw new Error(`expected acceptance but got ${res.code}@${res.field}`);
  return res.value;
}

// ---------- الحدود المجمدة حرفياً ----------
describe('مدقق ضربات القناع: الحدود المجمدة', () => {
  it('constants-frozen-numeric: الحدود التسعة مثبتة حرفياً — تغيير أيّها كسر للعقد', () => {
    const FROZEN: readonly (readonly [string, number, number])[] = Object.freeze([
      ['MAX_STROKES_PER_REQUEST', MAX_STROKES_PER_REQUEST, 1000],
      ['MASK_STROKE_RADIUS_MIN', MASK_STROKE_RADIUS_MIN, 1],
      ['MASK_STROKE_RADIUS_MAX', MASK_STROKE_RADIUS_MAX, 500],
      ['MASK_POLYGON_MIN_VERTS', MASK_POLYGON_MIN_VERTS, 3],
      ['MASK_POLYGON_MAX_VERTS', MASK_POLYGON_MAX_VERTS, 256],
      ['MASK_POINTS_MAX', MASK_POINTS_MAX, 4096],
      ['MASK_WAND_TOLERANCE_MIN', MASK_WAND_TOLERANCE_MIN, 0],
      ['MASK_WAND_TOLERANCE_MAX', MASK_WAND_TOLERANCE_MAX, 100],
      ['MASK_DIMS_MAX', MASK_DIMS_MAX, 12000],
    ]);
    for (const [name, actual, literal] of FROZEN) {
      expect(actual, name).toBe(literal);
    }
    expect(FROZEN).toHaveLength(9); // تسعة حدود رقمية + ختم الإصدار في الاختبار التالي
  });

  it('strokes-version-stamp: ختم إصدار الترميز "mstrokes:v1" حرفياً', () => {
    expect(MASK_STROKES_VERSION).toBe('mstrokes:v1');
  });
});

// ---------- أبعاد الصورة: جدول الرفض والقبول ----------
describe('مدقق ضربات القناع: أبعاد الصورة', () => {
  it('dims-reject-width: الجدول التسعي كله يُرفض بـ IMAGE_DIMS_INVALID على الحقل width', () => {
    // خط الحمل (S5-011): 1e10 يمر Number.isInteger — فالسقف ≤12000 هو ما يمسكه:
    expect(Number.isInteger(1e10)).toBe(true);
    const BAD_DIMS: readonly number[] = Object.freeze([0, -5, NaN, 1.5, -0.5, 1e10, 12001, 2 ** 31, Infinity]);
    for (const v of BAD_DIMS) {
      const x = rejection(baseReq({ width: v }));
      expect(x.code, `width=${String(v)}`).toBe('IMAGE_DIMS_INVALID');
      expect(x.field, `width=${String(v)}`).toBe('width');
    }
  });

  it('dims-reject-height: الجدول التسعي نفسه يُرفض بـ IMAGE_DIMS_INVALID على الحقل height', () => {
    const BAD_DIMS: readonly number[] = Object.freeze([0, -5, NaN, 1.5, -0.5, 1e10, 12001, 2 ** 31, Infinity]);
    for (const v of BAD_DIMS) {
      const x = rejection(baseReq({ height: v }));
      expect(x.code, `height=${String(v)}`).toBe('IMAGE_DIMS_INVALID');
      expect(x.field, `height=${String(v)}`).toBe('height');
    }
  });

  it('dims-accept-passthrough: {1,2,7,800,12000} تمر — والقيمة تُمرَّر كما هي بلا افتراض combine', () => {
    const GOOD_DIMS: readonly number[] = Object.freeze([1, 2, 7, 800, 12000]); // 12000 = السقف الشامل
    for (const v of GOOD_DIMS) {
      const value = acceptance(baseReq({ width: v, height: v }));
      expect(value.width, `width=${String(v)}`).toBe(v);
      expect(value.height, `height=${String(v)}`).toBe(v);
    }
    // التمرير كما هو: لا افتراض combine هنا — المصدر الوحيد للافتراض هو ?? 'merge' في المعالج:
    expect(acceptance(baseReq({})).combine).toBeUndefined();
  });
});

// ---------- شكل الضربات: السلبيات المصنَّفة ----------
describe('مدقق ضربات القناع: شكل الضربات — السلبيات', () => {
  it('strokes-not-array-and-count-bounds: ليس مصفوفة/الفارغ (0)/1001 ⇒ MASK_STROKES_INVALID', () => {
    expect(rejection(baseReq({ strokes: 'not-array' }))).toEqual({ code: 'MASK_STROKES_INVALID', field: 'strokes' });
    // الحقيقة الهابطة الموثقة بصدق: المصفوفة الفارغة مرفوضة — الحدود 1..1000 تطبَّق على الطول:
    expect(rejection(baseReq({ strokes: [] })).code).toBe('MASK_STROKES_INVALID');
    const thousand = Array.from({ length: MAX_STROKES_PER_REQUEST }, () => STROKE);
    expect(acceptance(baseReq({ strokes: thousand })).strokes).toHaveLength(1000); // الحد الأعلى نفسه يمر
    expect(rejection(baseReq({ strokes: [...thousand, STROKE] })).code).toBe('MASK_STROKES_INVALID'); // 1001
  });

  it('stroke-tool-invalid: أداة مجهولة "spray" ⇒ MASK_STROKE_TOOL_INVALID — وكذا الضربة غير الكائن', () => {
    expect(rejection(baseReq({ strokes: [{ ...STROKE, tool: 'spray' }] })).code).toBe('MASK_STROKE_TOOL_INVALID');
    // سلوك هابط موثق: غير الكائن يُصنَّف بنفس كود الأداة (reason 'not-object' في المصدر):
    expect(rejection(baseReq({ strokes: [null] })).code).toBe('MASK_STROKE_TOOL_INVALID');
  });

  it('stroke-points-invalid: points ليست مصفوفة/عنصر لا نهائي/4097 نقطة ⇒ MASK_STROKE_POINTS_INVALID', () => {
    expect(rejection(baseReq({ strokes: [{ ...STROKE, points: 'nope' }] })).code).toBe('MASK_STROKE_POINTS_INVALID');
    expect(rejection(baseReq({ strokes: [{ ...STROKE, points: [{ x: 1, y: NaN }] }] })).code).toBe('MASK_STROKE_POINTS_INVALID');
    const fat = Array.from({ length: MASK_POINTS_MAX + 1 }, (_, i) => ({ x: i, y: 0 })); // عناصر سليمة — الطول وحده يتجاوز
    expect(rejection(baseReq({ strokes: [{ ...STROKE, points: fat }] })).code).toBe('MASK_STROKE_POINTS_INVALID');
  });

  it('stroke-radius-invalid: {0,501,NaN,2.5} ⇒ MASK_STROKE_RADIUS_INVALID — عدد صحيح ضمن 1..500 حصراً', () => {
    for (const r of Object.freeze([0, 501, NaN, 2.5] as const)) {
      expect(rejection(baseReq({ strokes: [{ ...STROKE, radius: r }] })).code, `radius=${String(r)}`).toBe('MASK_STROKE_RADIUS_INVALID');
    }
  });

  it('stroke-polygon-invalid: polygon برأسين / ليس مصفوفة ⇒ MASK_STROKE_POLYGON_INVALID', () => {
    const twoVerts = { tool: 'polygon', points: [], radius: 8, polygon: [[0, 0], [9, 9]] };
    expect(rejection(baseReq({ strokes: [twoVerts] })).code).toBe('MASK_STROKE_POLYGON_INVALID'); // 2 < 3 (مثلث)
    expect(rejection(baseReq({ strokes: [{ ...STROKE, polygon: 'nope' }] })).code).toBe('MASK_STROKE_POLYGON_INVALID');
  });

  it('rect-box-optional-truth: الحقيقة الهابطة — box اختياري: rect بلا box يُقبل، والفاسد يُرفض بكوده', () => {
    // box اختياري في التحقق (توافق قديم) — rect بلا box يمر فعلاً:
    expect(acceptance(baseReq({ strokes: [{ tool: 'rect', points: [], radius: 8 }] })).strokes).toHaveLength(1);
    // لكن box الموجود الفاسد (w=0) يُرفض بالكود المصنَّف لا بالرسالة:
    expect(rejection(baseReq({ strokes: [{ tool: 'rect', points: [], radius: 8, box: { x: 0, y: 0, w: 0, h: 5 } }] })).code).toBe('MASK_STROKE_BOX_INVALID');
  });
});

// ---------- التوافق القديم: الإيجابيات ----------
describe('مدقق ضربات القناع: التوافق القديم — الإيجابيات', () => {
  it('legacy-strokes-accepted: brush بلا box/polygon (ونقاط فارغة) وwand بseed+tolerance وeraser سليم', () => {
    // brush بلا box/polygon + طول نقاط 0 مقبول (MASK_POINTS_MAX يشترط سقفاً لا حداً أدنى):
    expect(acceptance(baseReq({ strokes: [{ tool: 'brush', points: [], radius: 8 }] })).strokes).toHaveLength(1);
    // wand ببذرة + تسامح مئوي صحيح:
    expect(acceptance(baseReq({ strokes: [{ tool: 'wand', points: [], radius: 8, seed: { x: 3, y: 4 }, tolerance: 30 }] })).strokes).toHaveLength(1);
    // eraser شكلياً سليم:
    expect(acceptance(baseReq({ strokes: [{ tool: 'eraser', points: [{ x: 0, y: 0 }], radius: 2 }] })).strokes).toHaveLength(1);
  });

  it('combine-passthrough: الثلاثة الشرعية تمر كما هي — لا إعادة كتابة ولا افتراض', () => {
    for (const op of Object.freeze(['replace', 'merge', 'subtract'] as const)) {
      expect(acceptance(baseReq({ combine: op })).combine, op).toBe(op);
    }
  });
});

// ---------- المعرفات وcombine: الأكواد المسجلة فعلاً ----------
describe('مدقق ضربات القناع: المعرفات وcombine', () => {
  it('ids-reject-codes: الفارغ ⇒ ID_EMPTY وغير السلسلة ⇒ ID_INVALID وغير الكائن ⇒ REQUEST_NOT_OBJECT', () => {
    // الأكواد المقروءة من الوحدة نفسها (لا تخمين): ID_EMPTY/ID_INVALID/REQUEST_NOT_OBJECT
    expect(rejection(baseReq({ projectId: '' }))).toEqual({ code: 'ID_EMPTY', field: 'projectId' });
    expect(rejection(baseReq({ projectId: 42 }))).toEqual({ code: 'ID_INVALID', field: 'projectId' });
    expect(rejection(baseReq({ pageId: '' }))).toEqual({ code: 'ID_EMPTY', field: 'pageId' });
    expect(rejection(baseReq({ maskId: null }))).toEqual({ code: 'ID_INVALID', field: 'maskId' });
    expect(rejection('not-object')).toEqual({ code: 'REQUEST_NOT_OBJECT', field: 'req' });
  });

  it('combine-invalid: "xor" ⇒ MASK_COMBINE_INVALID على الحقل combine', () => {
    expect(rejection(baseReq({ combine: 'xor' }))).toEqual({ code: 'MASK_COMBINE_INVALID', field: 'combine' });
  });
});

// ---------- حارس الأظرفة: الاتحاد العشري ----------
describe('حارس أظرفة التحرير', () => {
  it('envelope-ten-shapes-valid: الأشكال العشرة كلها isMaskEditEnvelope===true — جدول مجمّد', () => {
    const ENV: readonly (readonly [string, unknown])[] = Object.freeze([
      ['create', { v: 1, change: 'create', params: {} }],
      ['stroke', { v: 1, change: 'stroke', params: { strokes: [STROKE], combine: 'merge' } }],
      ['invert', { v: 1, change: 'invert', params: {} }],
      ['merge', { v: 1, change: 'merge', params: { sourceDocumentId: 'doc-1' } }],
      ['subtract', { v: 1, change: 'subtract', params: { sourceDocumentId: 'doc-1' } }],
      ['expand', { v: 1, change: 'expand', params: { radius: 4 } }],
      ['shrink', { v: 1, change: 'shrink', params: { radius: 4 } }],
      ['feather', { v: 1, change: 'feather', params: { radius: 4 } }],
      ['erase', { v: 1, change: 'erase', params: { strokes: [STROKE] } }],
      ['restore', { v: 1, change: 'restore', params: { restoreFrom: 2 } }],
    ]);
    for (const [label, env] of ENV) {
      expect(isMaskEditEnvelope(env), label).toBe(true);
    }
    expect(ENV).toHaveLength(10); // اتحاد مغلق — عشرة أعضاء حرفياً
  });

  it('envelope-shape-negatives: {v:2} و{change:"bogus"} وnull و{} و"str" ⇒ false', () => {
    const BAD: readonly (readonly [string, unknown])[] = Object.freeze([
      ['v2', { v: 2, change: 'invert', params: {} }],
      ['bogus-change', { v: 1, change: 'bogus', params: {} }],
      ['null', null],
      ['empty-object', {}],
      ['string', 'str'],
    ]);
    for (const [label, x] of BAD) {
      expect(isMaskEditEnvelope(x), label).toBe(false);
    }
  });

  it('envelope-field-negatives: معاملات create غير فارغة/معرف فارغ/restoreFrom=0/فروع stroke فاسدة ⇒ false', () => {
    expect(isMaskEditEnvelope({ v: 1, change: 'create', params: { extra: 1 } })).toBe(false); // Record<string, never> — لا معاملات
    expect(isMaskEditEnvelope({ v: 1, change: 'merge', params: { sourceDocumentId: '' } })).toBe(false); // سلسلة فارغة مرفوضة
    expect(isMaskEditEnvelope({ v: 1, change: 'restore', params: { restoreFrom: 0 } })).toBe(false); // عدد صحيح ≥1
    expect(isMaskEditEnvelope({ v: 1, change: 'stroke', params: { strokes: [STROKE], combine: 'xor' } })).toBe(false);
    expect(isMaskEditEnvelope({ v: 1, change: 'stroke', params: { strokes: 'nope', combine: 'merge' } })).toBe(false);
    expect(isMaskEditEnvelope({ v: 1, change: 'erase', params: { strokes: [{ ...STROKE, radius: 0 }] } })).toBe(false); // الورقة تُفحص داخل الحارس أيضاً
  });
});

// ---------- فكّ الترميز ----------
describe('فكّ ترميز الأظرفة', () => {
  it('decode-valid-envelope: العنصر 0 صالح ⇒ أمره وظرفه كاملين (invert)', () => {
    const invert = { v: 1, change: 'invert', params: {} };
    const out = decodeEnvelope([invert, { foo: 1 }]); // ما بعد العنصر 0 لا يُقرأ
    expect(out.change).toBe('invert');
    expect(out.envelope).toEqual(invert); // الظرف كامل — تمرير كما هو
  });

  it('decode-neutral-fallback: [{foo:1}] و[] وnull-ish ⇒ محايد آمن {change:"create", envelope:null}', () => {
    expect(decodeEnvelope([{ foo: 1 }])).toEqual({ change: 'create', envelope: null }); // قديم غير محاط = محايد
    expect(decodeEnvelope([])).toEqual({ change: 'create', envelope: null });
    // الحارس موجود فعلاً (Array.isArray داخل decodeEnvelope): غير المصفوفة يهبط بلا رمي:
    expect(decodeEnvelope(null as unknown as unknown[])).toEqual({ change: 'create', envelope: null });
    expect(decodeEnvelope(undefined as unknown as unknown[])).toEqual({ change: 'create', envelope: null });
  });
});

// ---------- قاعدة نصف قطر الأظرفة مقابل حد الطلب ----------
describe('قاعدة نصف قطر الأظرفة', () => {
  it('envelope-radius-rule: radius=0/1.5 ⇒ false — قاعدة المغلف عدد صحيح ≥1 مفصولة عن حد الطلب 1..500', () => {
    // الفرق الموثق: MASK_STROKE_RADIUS_MIN/MAX (1..500) يحكمان MaskStroke.radius في طلب
    // mask:apply-strokes؛ أما params.radius للأظرفة (expand/shrink/feather) فقاعدته:
    // عدد صحيح ≥1 بلا سقف أعلى — طبقتان منفصلتان بلا تسريب بينهما:
    expect(isMaskEditEnvelope({ v: 1, change: 'expand', params: { radius: 0 } })).toBe(false);
    expect(isMaskEditEnvelope({ v: 1, change: 'expand', params: { radius: 1.5 } })).toBe(false);
    expect(isMaskEditEnvelope({ v: 1, change: 'shrink', params: { radius: NaN } })).toBe(false);
    expect(isMaskEditEnvelope({ v: 1, change: 'shrink', params: { radius: 2.5 } })).toBe(false);
    expect(isMaskEditEnvelope({ v: 1, change: 'expand', params: { radius: 1 } })).toBe(true); // الحد الأدنى شامل
    expect(isMaskEditEnvelope({ v: 1, change: 'feather', params: { radius: 501 } })).toBe(true); // لا سقف أعلى هنا — الفصل الحرفي عن 1..500
  });
});

// ---------- نقاء الوحدة: تجميد استيرادات المصدر ----------
describe('نقاء الوحدة: تجميد استيرادات المصدر', () => {
  it('purity-import-freeze: سطران type-only حرفياً — لا node: ولا ../main ولا ./validation', () => {
    const src = readFileSync(MASKSTROKES_SOURCE, 'utf8');
    const importLines = src.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('import '));
    // المستوردات كما هي موجودة فعلاً — سطران type-only حرفيان:
    expect(importLines).toEqual([
      "import type { MaskStroke, MaskCombineOp } from '../editor/ballon';",
      "import type { MaskVersionChange } from './model';",
    ]);
    const specifiers = importLines.map((l) => /from\s+'([^']+)'/.exec(l)?.[1] ?? '');
    expect(specifiers).toEqual(['../editor/ballon', './model']);
    // كلمة node: ترد في تعليق النقاء أعلى الملف لا في الاستيراد — فالتجميد يمسك المحدِّدات:
    expect(importLines.join('\n')).not.toContain('node:');
    for (const spec of specifiers) {
      expect(spec.startsWith('node:'), spec).toBe(false); // لا أي وحدة عقدية
      expect(spec).not.toMatch(/\.\.\/main|validation/); // لا main ولا validation
    }
  });
});
