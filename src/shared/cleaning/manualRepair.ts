// عقد الإصلاح اليدوي المشترك (FR-T5-010) — STAGE 05 · PHASE 15.
// تحكيمات 15-1..15-10 (docs/stage-05/cleaning/manual-repair-adjudications.md):
// أظرفة عمليات مُسلسَلة عديمة الحالة (15-8 — عشرة أعضاء مرآة الأدوات السبعة
// المجمدة) فوق أفعال P08 المجمدة حصراً؛ القيم سلمية JSON حصراً (15-2 — رقع
// البكسل تُشار بمعرّف أصل لا ببايتات مضمّنة)؛ نقاء تام: لا node: ولا قاعدة
// بيانات ولا شبكة ولا إلكترون — lib-agnostic يُصرَّف تحت كلا tsconfig ويُشغَّل
// في العارض حرفياً (نمط maskStrokes.ts).

/** نسخة عقد الإصلاح اليدوي — تُثبَّت بالاختبارات؛ تغييرها كسر للعقد. */
export const MANUAL_REPAIR_ENGINE_VERSION = 1;

/** ترميز أظرفة العمليات — يُرفَق بالصفوف لضبط الترحيل مستقبلاً. */
export const REPAIR_OPS_VERSION = 'rops:v1';

// ---- الحدود المجمدة (15-4) — مرآة عائلة MASK_* — تُثبَّت حرفياً ----
/** أقصى عدد عمليات في طلب إصلاح واحد. */
export const MAX_REPAIR_OPS_PER_REQUEST = 64;
/** أقصى ضربات في العملية الواحدة (repair-brush/mask-eraser). */
export const MAX_STROKES_PER_OP = 64;
/** أقصى نقاط مسار للضربة الواحدة — الطول 0 مقبول (ضربة نقطة). */
export const REPAIR_POINTS_MAX = 4096;
/** نطاق نصف قطر الضربة (بكسل) — عدد صحيح حصراً. */
export const REPAIR_RADIUS_MIN = 1;
export const REPAIR_RADIUS_MAX = 500;
/** رؤوس polygon/lasso — أقلها مثلث. */
export const REPAIR_POLYGON_MIN_VERTS = 3;
export const REPAIR_POLYGON_MAX_VERTS = 256;
/** رقع لصق patch-replacement في العملية الواحدة. */
export const REPAIR_PATCHES_MAX = 16;
/** تسامح wand بالنسبة المئوية. */
export const REPAIR_WAND_TOLERANCE_MIN = 0;
export const REPAIR_WAND_TOLERANCE_MAX = 100;
/** ريش الحواف — مرآة TRADITIONAL_BOUNDS.featherRadius. */
export const REPAIR_FEATHER_MIN = 0;
export const REPAIR_FEATHER_MAX = 100;
/** سقف ضلع الصورة — تعادل importService.LIMITS.maxImageSidePx (نسخ قيمة لا استيراد). */
export const REPAIR_DIMS_MAX = 12000;

// ---- الأنواع المطلوبة محلياً (نسخ نقية — لا استيراد، قانون النقاء) ----
export type RepairRgb = { r: number; g: number; b: number };
export type RepairPoint = { x: number; y: number };
export type RepairBox = { x: number; y: number; w: number; h: number };
/** نقاط/رؤوس مزدوجة [x,y] — شكل رؤوس polygon في maskOps. */
export type RepairVertex = [number, number];

/**
 * ضربة قلم واحدة داخل عملية — مرآة مقلَّصة لـ MaskStroke (ballon.ts:85) بحقول
 * الأدوات السبعة فقط. لا ترث MaskStroke كي يبقى العقد خالي الاستيراد.
 */
export interface RepairStroke {
  tool: 'brush' | 'eraser' | 'rect' | 'ellipse' | 'polygon' | 'lasso' | 'wand';
  points: RepairPoint[];
  radius: number;
  box?: RepairBox;
  polygon?: RepairVertex[];
  seed?: RepairPoint;
  tolerance?: number;
}

// ---- اتحاد أظرفة عمليات الإصلاح — سبعة أدوات (15-4) ----
export type RepairOpEnvelope =
  | { v: 1; tool: 'repair-brush'; params: { strokes: RepairStroke[]; fill: { kind: 'color'; color: RepairRgb } | { kind: 'sample'; sample: RepairPoint } } }
  | { v: 1; tool: 'clone'; params: { srcBox: RepairBox; dstX: number; dstY: number } }
  | { v: 1; tool: 'mask-eraser'; params: { strokes: RepairStroke[]; featherRadius?: number } }
  | { v: 1; tool: 'color-sampling'; params: { sample: RepairPoint } }
  | { v: 1; tool: 'local-fill'; params: { strokes: RepairStroke[]; fill: { kind: 'color'; color: RepairRgb } | { kind: 'sample'; sample: RepairPoint } | { kind: 'gradient'; from: RepairRgb; to: RepairRgb; a: RepairPoint; b: RepairPoint } } }
  | { v: 1; tool: 'region-restore'; params: { strokes: RepairStroke[]; featherRadius?: number } }
  | { v: 1; tool: 'patch-replacement'; params: { patches: Array<{ patchAssetId: string; left: number; top: number }> } };

// مفردات مغلقة مشتقة من الاتحاد كي لا تنحرف الأدوات أبداً.
const REPAIR_TOOLS: readonly RepairOpEnvelope['tool'][] = [
  'repair-brush', 'clone', 'mask-eraser', 'color-sampling', 'local-fill', 'region-restore', 'patch-replacement',
];

// ---- رموز الرفض/المشاكل — اتحاد مغلق مرآة عائلة المحركات ----
export type ManualRepairIssueCode =
  | 'VERSION' | 'OPS_COUNT' | 'TOOL_UNKNOWN' | 'STROKES_COUNT' | 'POINTS_COUNT'
  | 'RADIUS' | 'BOX' | 'POLYGON' | 'PATCHES_COUNT' | 'PATCH_ASSET'
  | 'TOLERANCE' | 'FEATHER' | 'FILL_SHAPE' | 'COLOR' | 'POINT' | 'COORDS' | 'DIMS'
  | 'OP_INVALID';

/** مشكلة تحقق مصنَّفة — أول مشكلة تفوز (ترتيب الفحص مجمد أدناه). */
export interface ManualRepairIssue {
  code: ManualRepairIssueCode;
  field: string;
}

// ---- مساعدات أوراق نقية ----
function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function isFiniteNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

function isIntegerIn(x: unknown, min: number, max: number): boolean {
  return typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
}

function isRgb(x: unknown): x is RepairRgb {
  return isPlainObject(x)
    && isIntegerIn(x.r, 0, 255) && isIntegerIn(x.g, 0, 255) && isIntegerIn(x.b, 0, 255);
}

function isPoint(x: unknown): x is RepairPoint {
  return isPlainObject(x) && isFiniteNumber(x.x) && isFiniteNumber(x.y);
}

function isBox(x: unknown): x is RepairBox {
  return isPlainObject(x) && isFiniteNumber(x.x) && isFiniteNumber(x.y)
    && isFiniteNumber(x.w) && isFiniteNumber(x.h) && x.w > 0 && x.h > 0;
}

/** فحص فهرس بكسل داخل الأبعاد (الإحداثيات الهندسية للمرساة). */
function inBounds(p: RepairPoint, dims: { width: number; height: number }): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < dims.width && p.y < dims.height;
}

// ---- فحص ضربة واحدة بترتيب مجمد ----
function checkStroke(
  s: unknown,
  dims: { width: number; height: number },
  field: string,
  allowWand: boolean,
): ManualRepairIssue | null {
  if (!isPlainObject(s)) return { code: 'STROKES_COUNT', field: `${field}` };
  const tool = s.tool;
  const TOOLS: readonly string[] = ['brush', 'eraser', 'rect', 'ellipse', 'polygon', 'lasso', ...(allowWand ? ['wand'] : [])];
  if (typeof tool !== 'string' || !TOOLS.includes(tool)) {
    return { code: 'TOOL_UNKNOWN', field: `${field}.tool` };
  }
  if (!Array.isArray(s.points)) return { code: 'POINTS_COUNT', field: `${field}.points` };
  if (s.points.length > REPAIR_POINTS_MAX) return { code: 'POINTS_COUNT', field: `${field}.points` };
  for (let i = 0; i < s.points.length; i++) {
    const p = s.points[i]!;
    if (!isPoint(p)) return { code: 'POINT', field: `${field}.points[${i}]` };
    // الإحداثيات داخل اللوحة (تُقصّ عند التحويل — لكن لا قيم هائلة 1e9 تُمرَّر).
    if (p.x < -REPAIR_DIMS_MAX || p.y < -REPAIR_DIMS_MAX || p.x > REPAIR_DIMS_MAX * 2 || p.y > REPAIR_DIMS_MAX * 2) {
      return { code: 'COORDS', field: `${field}.points[${i}]` };
    }
  }
  if (!isIntegerIn(s.radius, REPAIR_RADIUS_MIN, REPAIR_RADIUS_MAX)) {
    return { code: 'RADIUS', field: `${field}.radius` };
  }
  if (tool === 'rect' || tool === 'ellipse') {
    if (!isBox(s.box)) return { code: 'BOX', field: `${field}.box` };
  }
  if (tool === 'polygon' || tool === 'lasso') {
    if (!Array.isArray(s.polygon) || s.polygon.length < REPAIR_POLYGON_MIN_VERTS || s.polygon.length > REPAIR_POLYGON_MAX_VERTS) {
      return { code: 'POLYGON', field: `${field}.polygon` };
    }
    for (let i = 0; i < s.polygon.length; i++) {
      const v = s.polygon[i]!;
      if (!Array.isArray(v) || v.length !== 2 || !isFiniteNumber(v[0]) || !isFiniteNumber(v[1])) {
        return { code: 'POLYGON', field: `${field}.polygon[${i}]` };
      }
    }
  }
  if (tool === 'wand') {
    if (!isPoint(s.seed)) return { code: 'POINT', field: `${field}.seed` };
    if (!inBounds(s.seed, dims)) return { code: 'COORDS', field: `${field}.seed` };
    if (!isIntegerIn(s.tolerance, REPAIR_WAND_TOLERANCE_MIN, REPAIR_WAND_TOLERANCE_MAX)) {
      return { code: 'TOLERANCE', field: `${field}.tolerance` };
    }
  }
  return null;
}

// ---- فحص شكل التعبئة ----
function checkFill(
  fill: unknown,
  dims: { width: number; height: number },
  field: string,
): ManualRepairIssue | null {
  if (!isPlainObject(fill)) return { code: 'FILL_SHAPE', field };
  if (fill.kind === 'color') {
    if (!isRgb(fill.color)) return { code: 'COLOR', field: `${field}.color` };
    return null;
  }
  if (fill.kind === 'sample') {
    if (!isPoint(fill.sample)) return { code: 'POINT', field: `${field}.sample` };
    if (!inBounds(fill.sample, dims)) return { code: 'COORDS', field: `${field}.sample` };
    return null;
  }
  if (fill.kind === 'gradient') {
    if (!isRgb(fill.from) || !isRgb(fill.to)) return { code: 'COLOR', field: `${field}.from|to` };
    if (!isPoint(fill.a) || !isPoint(fill.b)) return { code: 'POINT', field: `${field}.a|b` };
    return null;
  }
  return { code: 'FILL_SHAPE', field };
}

/**
 * المدقق النقي لقائمة أظرفة عمليات الإصلاح — أول مشكلة تفوز. الترتيب المجمد:
 * النسخة → العدد → كل عملية (وسمها ثم معاملاتها بترتيب أعضائها). الأبعاد
 * مطلوبة لأن كل الفحوص الهندسية نسبية إليها.
 */
export function validateRepairOps(
  ops: unknown[],
  dims: { width: number; height: number },
): ManualRepairIssue | null {
  if (!Array.isArray(ops)) return { code: 'OPS_COUNT', field: 'ops' };
  if (ops.length === 0) return { code: 'OPS_COUNT', field: 'ops' };
  if (ops.length > MAX_REPAIR_OPS_PER_REQUEST) return { code: 'OPS_COUNT', field: 'ops' };
  if (!Number.isInteger(dims.width) || !Number.isInteger(dims.height)
    || dims.width <= 0 || dims.height <= 0
    || dims.width > REPAIR_DIMS_MAX || dims.height > REPAIR_DIMS_MAX) {
    return { code: 'DIMS', field: 'dims' };
  }
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]!;
    const field = `ops[${i}]`;
    if (!isPlainObject(op)) return { code: 'OP_INVALID', field };
    if (op.v !== 1) return { code: 'VERSION', field: `${field}.v` };
    const tool = op.tool;
    if (typeof tool !== 'string' || !(REPAIR_TOOLS as readonly string[]).includes(tool)) {
      return { code: 'TOOL_UNKNOWN', field: `${field}.tool` };
    }
    const params = op.params;
    if (!isPlainObject(params)) return { code: 'OP_INVALID', field: `${field}.params` };
    switch (tool as RepairOpEnvelope['tool']) {
      case 'repair-brush': {
        if (!Array.isArray(params.strokes) || params.strokes.length === 0 || params.strokes.length > MAX_STROKES_PER_OP) {
          return { code: 'STROKES_COUNT', field: `${field}.params.strokes` };
        }
        for (let k = 0; k < params.strokes.length; k++) {
          const iss = checkStroke(params.strokes[k]!, dims, `${field}.params.strokes[${k}]`, false);
          if (iss !== null) return iss;
        }
        const fiss = checkFill(params.fill, dims, `${field}.params.fill`);
        if (fiss !== null) return fiss;
        break;
      }
      case 'clone': {
        if (!isBox(params.srcBox)) return { code: 'BOX', field: `${field}.params.srcBox` };
        if (!Number.isInteger(params.dstX) || !Number.isInteger(params.dstY)) {
          return { code: 'COORDS', field: `${field}.params.dstX|dstY` };
        }
        break;
      }
      case 'mask-eraser':
      case 'region-restore': {
        if (!Array.isArray(params.strokes) || params.strokes.length === 0 || params.strokes.length > MAX_STROKES_PER_OP) {
          return { code: 'STROKES_COUNT', field: `${field}.params.strokes` };
        }
        for (let k = 0; k < params.strokes.length; k++) {
          const iss = checkStroke(params.strokes[k]!, dims, `${field}.params.strokes[${k}]`, false);
          if (iss !== null) return iss;
        }
        if (params.featherRadius !== undefined && !isIntegerIn(params.featherRadius, REPAIR_FEATHER_MIN, REPAIR_FEATHER_MAX)) {
          return { code: 'FEATHER', field: `${field}.params.featherRadius` };
        }
        break;
      }
      case 'color-sampling': {
        if (!isPoint(params.sample)) return { code: 'POINT', field: `${field}.params.sample` };
        if (!inBounds(params.sample, dims)) return { code: 'COORDS', field: `${field}.params.sample` };
        break;
      }
      case 'local-fill': {
        if (!Array.isArray(params.strokes) || params.strokes.length === 0 || params.strokes.length > MAX_STROKES_PER_OP) {
          return { code: 'STROKES_COUNT', field: `${field}.params.strokes` };
        }
        for (let k = 0; k < params.strokes.length; k++) {
          const iss = checkStroke(params.strokes[k]!, dims, `${field}.params.strokes[${k}]`, true);
          if (iss !== null) return iss;
        }
        const fiss = checkFill(params.fill, dims, `${field}.params.fill`);
        if (fiss !== null) return fiss;
        break;
      }
      case 'patch-replacement': {
        if (!Array.isArray(params.patches) || params.patches.length === 0 || params.patches.length > REPAIR_PATCHES_MAX) {
          return { code: 'PATCHES_COUNT', field: `${field}.params.patches` };
        }
        for (let k = 0; k < params.patches.length; k++) {
          const p = params.patches[k]!;
          if (!isPlainObject(p)) return { code: 'PATCH_ASSET', field: `${field}.params.patches[${k}]` };
          if (typeof p.patchAssetId !== 'string' || p.patchAssetId.length === 0 || p.patchAssetId.length > 128) {
            return { code: 'PATCH_ASSET', field: `${field}.params.patches[${k}].patchAssetId` };
          }
          if (!Number.isInteger(p.left) || !Number.isInteger(p.top)) {
            return { code: 'COORDS', field: `${field}.params.patches[${k}].left|top` };
          }
        }
        break;
      }
    }
  }
  return null;
}

/** حارس نوع وقت التشغيل لأظرف واحد (مُستخدم في فك الطلب من JSON). */
export function isRepairOpEnvelope(x: unknown): x is RepairOpEnvelope {
  if (!isPlainObject(x) || x.v !== 1) return false;
  const tool = x.tool;
  if (typeof tool !== 'string' || !(REPAIR_TOOLS as readonly string[]).includes(tool)) return false;
  return validateRepairOps([x], { width: REPAIR_DIMS_MAX, height: REPAIR_DIMS_MAX }) === null;
}

/** خلاصة العمليات لحمولة التاريخ (15-2): العدد + بصمة تجزئة كانونية. */
export function repairOpsDigestInput(ops: RepairOpEnvelope[]): string {
  // كانونية: JSON بمفاتيح مرتبة حرفياً — قابل لإعادة البناء في أي بيئة.
  const canonical = JSON.stringify(ops, (_k, v) => {
    if (isPlainObject(v)) {
      const sorted: Record<string, unknown> = {};
      for (const key of Object.keys(v).sort()) sorted[key] = v[key];
      return sorted;
    }
    return v;
  });
  return `${REPAIR_OPS_VERSION}:${ops.length}:${canonical.length}:${simpleHash(canonical)}`;
}

/** تجزئة FNV-1a نقية (53-بت آمنة) — للتوقيع فقط لا للأمان. */
function simpleHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    // ضرب آمن داخل 2^53 عبر تقسيم الضرب.
    h = (h * 0x01000193) % 0x2000000 + ((h % 0x2000000) * 0x01000193 % 0x2000000) * 0x1000000 % 0x20000000000000;
    h = Math.abs(h % 0x20000000000000);
  }
  return h.toString(16).padStart(12, '0');
}
