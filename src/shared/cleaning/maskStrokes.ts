// أظرفة تحرير القناع المُسلسَلة (codec فوق MaskVersion.strokes الخام) + المدقق النقي
// لطلب قناة mask:apply-strokes — STAGE 05 · PHASE 07 (FR-T5-007 · S5-011).
// الغرض: عقد بيانات واحد لعشرة أوامر تحرير (اتحاد مميَّز) يُفكّ بلا تخمين — الصفوف
// القديمة غير المحاطة تبقى محايدة (change='create' + null)، وإغلاق ثغرة أبعاد 1e10
// قبل لمس المحرك. نقاء تام: لا node: ولا قاعدة بيانات ولا شبكة ولا إلكترون —
// lib-agnostic يُصرَّف تحت كلا tsconfig (main + renderer) ويُشغَّل في العارض حرفياً.

import type { MaskStroke, MaskCombineOp } from '../editor/ballon';
import type { MaskVersionChange } from './model';

/** نسخة ترميز الأظرفة — تُرفَق مستقبلاً بالصفوف المحاطة لضبط الترحيل. */
export const MASK_STROKES_VERSION = 'mstrokes:v1';

// ---- الحدود المجمدة — تُثبَّت حرفياً بالاختبارات؛ تغييرها كسر للعقد ----
/** أقصى عدد ضربات في طلب mask:apply-strokes واحد. */
export const MAX_STROKES_PER_REQUEST = 1000;
/** نطاق نصف قطر الضربة (بكسل) — عدد صحيح حصراً. */
export const MASK_STROKE_RADIUS_MIN = 1;
export const MASK_STROKE_RADIUS_MAX = 500;
/** رؤوس polygon/lasso — أقلها مثلث، وأقصاها حدّ أداء معقول. */
export const MASK_POLYGON_MIN_VERTS = 3;
export const MASK_POLYGON_MAX_VERTS = 256;
/** أقصى نقاط مسار للضربة الواحدة (brush/eraser/inpaint-brush) — الطول 0 مقبول. */
export const MASK_POINTS_MAX = 4096;
/** تسامح wand بالنسبة المئوية. */
export const MASK_WAND_TOLERANCE_MIN = 0;
export const MASK_WAND_TOLERANCE_MAX = 100;
/** سقف ضلع الصورة — تعادل حرفية مع importService.LIMITS.maxImageSidePx=12000 (نسخ قيمة لا استيراد — النقاء أولاً). */
export const MASK_DIMS_MAX = 12000;

// ---- اتحاد أظرفة التحرير — عشرة أعضاء مرآة MaskVersionChange حرفياً ----
// params لكل عضو مطابق لحقوله الدنيا؛ create/invert بلا معاملات إطلاقاً.
export type MaskEditEnvelope =
  | { v: 1; change: 'create'; params: Record<string, never> }
  | { v: 1; change: 'stroke'; params: { strokes: MaskStroke[]; combine: MaskCombineOp } }
  | { v: 1; change: 'invert'; params: Record<string, never> }
  | { v: 1; change: 'merge'; params: { sourceDocumentId: string } }
  | { v: 1; change: 'subtract'; params: { sourceDocumentId: string } }
  | { v: 1; change: 'expand'; params: { radius: number } }
  | { v: 1; change: 'shrink'; params: { radius: number } }
  | { v: 1; change: 'feather'; params: { radius: number } }
  | { v: 1; change: 'erase'; params: { strokes: MaskStroke[] } }
  | { v: 1; change: 'restore'; params: { restoreFrom: number } };

// مفردات مغلقة مشتقة من الأنواع المستوردة كي لا تنحرف عن ballon.ts/model.ts أبداً.
const MASK_TOOLS: readonly MaskStroke['tool'][] = [
  'brush', 'eraser', 'rect', 'ellipse', 'polygon', 'lasso', 'wand', 'inpaint-brush',
];
const MASK_COMBINE_OPS: readonly MaskCombineOp[] = ['replace', 'merge', 'subtract'];
const MASK_EDIT_CHANGES: readonly MaskEditEnvelope['change'][] = [
  'create', 'stroke', 'invert', 'merge', 'subtract',
  'expand', 'shrink', 'feather', 'erase', 'restore',
];

// ---- مساعدات أوراق نقية (مشتركة بين الأظرفة ومدقق الطلب) ----
function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function isFiniteNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

function isFiniteXY(x: unknown): x is { x: number; y: number } {
  return isPlainObject(x) && isFiniteNumber(x.x) && isFiniteNumber(x.y);
}

/** نتيجة فحص ضربة واحدة: كود الرفض + سبب قصير، أو null إذا سلمت كل الأوراق. */
interface MaskStrokeLeafIssue {
  readonly code: string;
  readonly reason: string;
}

/**
 * فحص ورقة واحد لشكل MaskStroke (tool/points/radius + الحقول الاختيارية
 * box/polygon/seed/tolerance) — نفس العتبات التي يشهدها مدخل IPC؛ الحقول
 * الاختيارية تُقبل بغيابها (توافق قديم: rect بلا box، wand بلا seed).
 */
function maskStrokeLeafIssue(s: unknown): MaskStrokeLeafIssue | null {
  if (!isPlainObject(s)) return { code: 'MASK_STROKE_TOOL_INVALID', reason: 'not-object' };
  if (typeof s.tool !== 'string' || !MASK_TOOLS.includes(s.tool as MaskStroke['tool'])) {
    return { code: 'MASK_STROKE_TOOL_INVALID', reason: `tool ${String(s.tool)}` };
  }
  if (!Array.isArray(s.points)) return { code: 'MASK_STROKE_POINTS_INVALID', reason: 'points not-array' };
  const points: unknown[] = s.points;
  if (points.length > MASK_POINTS_MAX) {
    return { code: 'MASK_STROKE_POINTS_INVALID', reason: `points length ${points.length}` };
  }
  for (let i = 0; i < points.length; i++) {
    if (!isFiniteXY(points[i])) {
      return { code: 'MASK_STROKE_POINTS_INVALID', reason: `points[${i}] not finite {x,y}` };
    }
  }
  if (
    typeof s.radius !== 'number' || !Number.isInteger(s.radius)
    || s.radius < MASK_STROKE_RADIUS_MIN || s.radius > MASK_STROKE_RADIUS_MAX
  ) {
    return { code: 'MASK_STROKE_RADIUS_INVALID', reason: `radius ${String(s.radius)}` };
  }
  if (s.box !== undefined) {
    const b = s.box;
    if (
      !isPlainObject(b) || !isFiniteNumber(b.x) || !isFiniteNumber(b.y)
      || !isFiniteNumber(b.w) || !isFiniteNumber(b.h) || b.w <= 0 || b.h <= 0
    ) {
      return { code: 'MASK_STROKE_BOX_INVALID', reason: 'box not finite {x,y,w>0,h>0}' };
    }
  }
  if (s.polygon !== undefined) {
    if (!Array.isArray(s.polygon)) return { code: 'MASK_STROKE_POLYGON_INVALID', reason: 'polygon not-array' };
    const verts: unknown[] = s.polygon;
    if (verts.length < MASK_POLYGON_MIN_VERTS || verts.length > MASK_POLYGON_MAX_VERTS) {
      return { code: 'MASK_STROKE_POLYGON_INVALID', reason: `polygon ${verts.length} verts` };
    }
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i];
      if (!Array.isArray(v) || v.length !== 2 || !isFiniteNumber(v[0]) || !isFiniteNumber(v[1])) {
        return { code: 'MASK_STROKE_POLYGON_INVALID', reason: `polygon[${i}] not finite [x,y]` };
      }
    }
  }
  if (s.seed !== undefined && !isFiniteXY(s.seed)) {
    return { code: 'MASK_STROKE_SEED_INVALID', reason: 'seed not finite {x,y}' };
  }
  if (s.tolerance !== undefined) {
    const t = s.tolerance;
    if (
      typeof t !== 'number' || !Number.isInteger(t)
      || t < MASK_WAND_TOLERANCE_MIN || t > MASK_WAND_TOLERANCE_MAX
    ) {
      return { code: 'MASK_STROKE_TOLERANCE_INVALID', reason: `tolerance ${String(t)}` };
    }
  }
  return null;
}

// ---- حارس الأظرفة: نمط v/change/params + تحقق ورقي لكل عضو ----
export function isMaskEditEnvelope(x: unknown): x is MaskEditEnvelope {
  if (!isPlainObject(x)) return false;
  if (x.v !== 1) return false;
  if (typeof x.change !== 'string' || !MASK_EDIT_CHANGES.includes(x.change as MaskEditEnvelope['change'])) return false;
  if (!isPlainObject(x.params)) return false;
  const p = x.params;
  switch (x.change) {
    case 'create':
    case 'invert':
      return Object.keys(p).length === 0; // Record<string, never> ⇒ لا معاملات
    case 'stroke':
      if (!Array.isArray(p.strokes)) return false;
      if (typeof p.combine !== 'string' || !MASK_COMBINE_OPS.includes(p.combine as MaskCombineOp)) return false;
      return (p.strokes as unknown[]).every((st) => maskStrokeLeafIssue(st) === null);
    case 'merge':
    case 'subtract':
      return typeof p.sourceDocumentId === 'string' && p.sourceDocumentId.length > 0;
    case 'expand':
    case 'shrink':
    case 'feather':
      return typeof p.radius === 'number' && Number.isInteger(p.radius) && p.radius >= 1;
    case 'erase':
      if (!Array.isArray(p.strokes)) return false;
      return (p.strokes as unknown[]).every((st) => maskStrokeLeafIssue(st) === null);
    case 'restore':
      return typeof p.restoreFrom === 'number' && Number.isInteger(p.restoreFrom) && p.restoreFrom >= 1;
  }
  return false; // اتحاد مغلق — لا يُبلغ نظرياً
}

/**
 * فكّ ترميز صف إصدار: العنصر 0 ظرف صالح ⇒ أمرُه وظرفه؛ غير ذلك ⇒ محايد
 * ('create' + null) — لا تخمين أبداً: الصفوف القديمة/الفاسدة تبقى خالية الدلالة.
 */
export function decodeEnvelope(strokes: unknown[]): { change: MaskVersionChange; envelope: MaskEditEnvelope | null } {
  const first = Array.isArray(strokes) ? strokes[0] : undefined;
  if (isMaskEditEnvelope(first)) {
    return { change: first.change, envelope: first };
  }
  return { change: 'create', envelope: null };
}

// ---- S5-011: التحقق النقي من طلب mask:apply-strokes (قبل بوابة IPC) ----
export interface MaskStrokesRequestShape {
  projectId: string;
  pageId: string;
  maskId: string;
  strokes: MaskStroke[];
  width: number;
  height: number;
  combine?: MaskCombineOp;
}

export type MaskStrokesValidation =
  | { ok: true; value: MaskStrokesRequestShape }
  | { ok: false; code: string; field: string; detail: string };

export function validateMaskStrokesRequest(req: unknown): MaskStrokesValidation {
  if (!isPlainObject(req)) {
    return { ok: false, code: 'REQUEST_NOT_OBJECT', field: 'req', detail: 'not-object' };
  }
  for (const key of ['projectId', 'pageId', 'maskId'] as const) {
    const v = req[key];
    if (typeof v !== 'string') {
      return { ok: false, code: 'ID_INVALID', field: key, detail: `expected string, got ${typeof v}` };
    }
    if (v.length === 0) {
      return { ok: false, code: 'ID_EMPTY', field: key, detail: 'empty string' };
    }
  }
  for (const key of ['width', 'height'] as const) {
    const d = req[key];
    // S5-011 (الحمل الحامل): Number.isInteger(1e10)===true — فالسقف ≤MASK_DIMS_MAX
    // هو ما يصدّ 1e10/2^31/12001، وisInteger+>0 يصدّان NaN/1.5/0/-5.
    if (typeof d !== 'number' || !Number.isInteger(d) || d <= 0 || d > MASK_DIMS_MAX) {
      return { ok: false, code: 'IMAGE_DIMS_INVALID', field: key, detail: String(d) };
    }
  }
  if (!Array.isArray(req.strokes)) {
    return { ok: false, code: 'MASK_STROKES_INVALID', field: 'strokes', detail: 'not-array' };
  }
  const strokes: unknown[] = req.strokes;
  if (strokes.length < 1 || strokes.length > MAX_STROKES_PER_REQUEST) {
    return { ok: false, code: 'MASK_STROKES_INVALID', field: 'strokes', detail: String(strokes.length) };
  }
  for (let i = 0; i < strokes.length; i++) {
    const issue = maskStrokeLeafIssue(strokes[i]);
    if (issue !== null) {
      return { ok: false, code: issue.code, field: 'strokes', detail: `strokes[${i}]: ${issue.reason}` };
    }
  }
  if (
    req.combine !== undefined
    && (typeof req.combine !== 'string' || !MASK_COMBINE_OPS.includes(req.combine as MaskCombineOp))
  ) {
    return { ok: false, code: 'MASK_COMBINE_INVALID', field: 'combine', detail: String(req.combine) };
  }
  // تمرير كما هو (لا افتراض combine هنا): مصدر الافتراض الوحيد يبقى ?? 'merge'
  // في موقع الاستدعاء بالمعالج (ipc.ts) — قرار موثَّق في تقرير P07-F07.
  return { ok: true, value: req as unknown as MaskStrokesRequestShape };
}
