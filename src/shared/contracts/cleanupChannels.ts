// ═══════════════════════════════════════════════════════════════════════════
// src/shared/contracts/cleanupChannels.ts — STAGE 05 · PHASE 16
// ═══════════════════════════════════════════════════════════════════════════
// عقود قنوات عائلة التنظيف (13 قناة: 11 للطور 16 · تحكيم 16-3 + قناتا
// التراجع/الإعادة للطور 18 · تحكيم 18-8) + جدار النار النقي — تحكيم 16-3.
// هذا الملف نقية صفر اعتمادات تشغيلية: أنواع من نموذج P05 المجمد +
// مدققات صرفة تُستدعى قبل أي فتح قاعدة (نمط P07-F07 حرفياً — الرفض
// المصنَّف INVALID_INPUT:<code>@<field> قبل لمس أي خدمة). الرندرر يبني
// الطلبات بهذه الأنواع؛ وmain يستدعي المدقق نفسه قبل التوزيع — مصدر
// وحيد للحقيقة الشكلية (لا ازدواج تحقق).
//
// قوانين ملزمة (تحكيمات 16-1..16-5):
//   • الرندرر لا يرسل أبعاداً/بصمات أبداً — المراسي تُشتق main-side.
//   • بايتات المرشّح base64 بسقف MAX_CANDIDATE_BASE64_CHARS مع تحقق بصمة.
//   • اتحاد القضايا = CleanupIssueKind المجمد (P05) — لا إعادة تجميد.
//   • كل حد رقمي صريح ومسمّى (الأصل 1e10: Number.isInteger(1e10)===true —
//     الحدود على الأعداد حاملة، مرآة P07).
// ═══════════════════════════════════════════════════════════════════════════
import type {
  CleanupIntent,
  CleanupIssueKind,
  CleanupMethod,
  CleanupStatus,
  MaskDocumentKind,
} from '../cleaning/model';
import type { MaskStroke } from '../editor/ballon';

// ---- 1. أسماء القنوات (تُسجل في IPC بالعقد نفسه — مصدر وحيد) ----

export const CLEANUP_IPC = {
  cleanupPageState: 'cleanup:page-state',
  cleanupCandidateImage: 'cleanup:candidate-image',
  cleanupReview: 'cleanup:review',
  cleanupRun: 'cleanup:run',
  cleanupWorkingImage: 'cleanup:working-image',
  cleanupUndo: 'cleanup:undo',
  cleanupRedo: 'cleanup:redo',
  maskCreate: 'mask:create',
  maskEdit: 'mask:edit',
  maskPreview: 'mask:preview',
  maskState: 'mask:state',
  repairPreview: 'repair:preview',
  repairRun: 'repair:run',
} as const;

export type CleanupChannelName =
  (typeof CLEANUP_IPC)[keyof typeof CLEANUP_IPC];

// ---- 2. الحدود المجمدة (كل حد مسمّى — لا سحر أرقام) ----

/** تحكيم 16-1: سقف base64 المرشّح المرمّزة — 16 MiB × 4/3 تقريباً */
export const MAX_CANDIDATE_BASE64_CHARS = 22_369_621; // ceil(16 * 1024 * 1024 * 4 / 3)
/** سقف رقع الإصلاح المرمّزة لكل رقعة — 8 MiB فكّاً */
export const MAX_PATCH_BASE64_CHARS = 11_184_811; // ceil(8 * 1024 * 1024 * 4 / 3)
export const MAX_PATCHES_PER_REQUEST = 32;
export const MAX_ISSUES_PER_REVIEW = 64;
export const MAX_REASON_CHARS = 2000;
export const MAX_NOTE_CHARS = 2000;
export const MAX_REQUEST_META_CHARS = 4096;
export const MAX_STROKES_PER_EDIT = 1000; // مرآة MAX_STROKES_PER_REQUEST (P07)
export const MAX_IDS_LENGTH = 128;

/** غطاء المعرفات — نمط newId: بادئة_زمن36_عشوائي36 + معرفات العناصر الأجنبية */
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/;

// ---- 3. نتيجة التحقق الموحدة (نمط maskStrokes) ----

export interface CleanupValidationOk {
  ok: true;
}
export interface CleanupValidationIssue {
  ok: false;
  code: string;
  field: string;
  detail: string;
}
export type CleanupValidation = CleanupValidationOk | CleanupValidationIssue;

const ok: CleanupValidationOk = { ok: true };
const issue = (code: string, field: string, detail: string): CleanupValidationIssue => ({
  ok: false,
  code,
  field,
  detail,
});

function isIdString(v: unknown, field: string): CleanupValidation {
  if (typeof v !== 'string' || v.length === 0) return issue('NOT_A_STRING', field, 'معرف غير نصي أو فارغ');
  if (v.length > MAX_IDS_LENGTH) return issue('TOO_LONG', field, `> ${MAX_IDS_LENGTH} حرفاً`);
  if (!ID_RE.test(v)) return issue('BAD_ID_SHAPE', field, 'نمط معرف مرفوض');
  return ok;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// ---- 4. أشكال الطلبات + المدققات ----

export interface CleanupPageStateRequest {
  projectId: string;
  pageId: string;
}
export function validateCleanupPageStateRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  return isIdString(req.pageId, 'pageId');
}

export interface CleanupCandidateImageRequest {
  projectId: string;
  pageId: string;
  artifactId: string;
}
export function validateCleanupCandidateImageRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  const pageId = isIdString(req.pageId, 'pageId');
  if (!pageId.ok) return pageId;
  return isIdString(req.artifactId, 'artifactId');
}

/** اتحاد القضايا المجمد — يعاد تصديره هنا ليسهل على الرندرر الاستيراد من مكان واحد */
export type { CleanupIssueKind };

export interface CleanupReviewIssueInput {
  kind: CleanupIssueKind;
  severity: 'info' | 'warning' | 'error';
  note: string | null;
}

const ISSUE_KINDS: readonly string[] = [
  'incomplete-removal', 'artifact', 'damaged-line-art', 'damaged-border',
  'color-mismatch', 'texture-mismatch', 'edge-artifact', 'outside-region-change',
  'wrong-dims', 'invalid-output',
];
const ISSUE_SEVERITIES: readonly string[] = ['info', 'warning', 'error'];

export interface CleanupReviewRequest {
  projectId: string;
  pageId: string;
  artifactId: string;
  decision: 'ACCEPTED' | 'REJECTED';
  reviewer: 'user' | 'agent' | 'editor';
  reason?: string | null;
  issues?: CleanupReviewIssueInput[];
}
export function validateCleanupReviewRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  const pageId = isIdString(req.pageId, 'pageId');
  if (!pageId.ok) return pageId;
  const artifactId = isIdString(req.artifactId, 'artifactId');
  if (!artifactId.ok) return artifactId;
  if (req.decision !== 'ACCEPTED' && req.decision !== 'REJECTED') {
    return issue('BAD_DECISION', 'decision', 'القرار ليس ACCEPTED/REJECTED');
  }
  if (req.reviewer !== 'user' && req.reviewer !== 'agent' && req.reviewer !== 'editor') {
    return issue('BAD_REVIEWER', 'reviewer', 'المراجع ليس user/agent/editor');
  }
  if (req.reason !== undefined && req.reason !== null) {
    if (typeof req.reason !== 'string') return issue('NOT_A_STRING', 'reason', 'السبب ليس نصاً');
    if (req.reason.length > MAX_REASON_CHARS) return issue('TOO_LONG', 'reason', `> ${MAX_REASON_CHARS}`);
  }
  if (req.issues !== undefined && req.issues !== null) {
    if (!Array.isArray(req.issues)) return issue('NOT_AN_ARRAY', 'issues', 'القضايا ليست مصفوفة');
    if (req.issues.length > MAX_ISSUES_PER_REVIEW) {
      return issue('TOO_MANY', 'issues', `> ${MAX_ISSUES_PER_REVIEW} قضية`);
    }
    for (let i = 0; i < req.issues.length; i++) {
      const it = req.issues[i];
      if (!isPlainObject(it)) return issue('NOT_AN_OBJECT', `issues[${i}]`, 'القضية ليست كائناً');
      if (typeof it.kind !== 'string' || !ISSUE_KINDS.includes(it.kind)) {
        return issue('BAD_ISSUE_KIND', `issues[${i}].kind`, 'صنف قضية خارج الاتحاد المجمد (P05)');
      }
      if (typeof it.severity !== 'string' || !ISSUE_SEVERITIES.includes(it.severity)) {
        return issue('BAD_SEVERITY', `issues[${i}].severity`, 'الشدة ليست info/warning/error');
      }
      if (it.note !== undefined && it.note !== null) {
        if (typeof it.note !== 'string') return issue('NOT_A_STRING', `issues[${i}].note`, 'الملاحظة ليست نصاً');
        if (it.note.length > MAX_NOTE_CHARS) return issue('TOO_LONG', `issues[${i}].note`, `> ${MAX_NOTE_CHARS}`);
      }
    }
  }
  return ok;
}

/** نيّات الإرسال من الواجهة — الإصلاح اليدوي له قنواته الخاصة (repair:*) */
export type CleanupRunIntent = Exclude<CleanupIntent, 'manual-repair'>;
const RUN_INTENTS: readonly string[] = ['text-removal', 'bubble-cleanup', 'background-restoration'];
const RUN_METHODS: readonly string[] = ['traditional', 'cloud-inpainting'];

export interface CleanupRunRequest {
  projectId: string;
  pageId: string;
  intent: CleanupRunIntent;
  method: Exclude<CleanupMethod, 'manual'>;
  /** تحكيم 16-5: أحدهما بالضبط — المحرك يقرأ المراسي main-side */
  regionId?: string | null;
  maskDocumentId?: string | null;
  requestMeta?: Record<string, unknown> | null;
}
export function validateCleanupRunRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  const pageId = isIdString(req.pageId, 'pageId');
  if (!pageId.ok) return pageId;
  if (typeof req.intent !== 'string' || !RUN_INTENTS.includes(req.intent)) {
    return issue('BAD_INTENT', 'intent', 'النية ليست إزالة نص/تنظيف فقاعات/ترميم خلفية');
  }
  if (typeof req.method !== 'string' || !RUN_METHODS.includes(req.method)) {
    return issue('BAD_METHOD', 'method', 'الطريقة ليست traditional/cloud-inpainting');
  }
  const hasRegion = req.regionId !== undefined && req.regionId !== null;
  const hasDoc = req.maskDocumentId !== undefined && req.maskDocumentId !== null;
  // مرآة عقود المحركات المجمدة: text-removal يقبل أحدهما بالضبط (منطقة أو
  // مستند قناع)؛ bubble-cleanup وbackground-restoration تطلبان regionId
  // (المستند إضافة اختيارية فوق المنطقة) — عقود P10/P11/P12 حرفياً.
  if (req.intent === 'text-removal') {
    if (hasRegion === hasDoc) {
      return issue('SCOPE_XOR', 'regionId', 'حدد regionId أو maskDocumentId أحدهما بالضبط (لا كليهما ولا كلاهما)');
    }
  } else {
    if (!hasRegion) {
      return issue('REGION_REQUIRED', 'regionId', 'تنظيف الفقاعات/ترميم الخلفية يتطلبان منطقة (regionId) — عقد المحرك');
    }
  }
  if (hasRegion) {
    const r = isIdString(req.regionId, 'regionId');
    if (!r.ok) return r;
  }
  if (hasDoc) {
    const d = isIdString(req.maskDocumentId, 'maskDocumentId');
    if (!d.ok) return d;
  }
  if (req.requestMeta !== undefined && req.requestMeta !== null) {
    if (!isPlainObject(req.requestMeta)) return issue('NOT_AN_OBJECT', 'requestMeta', 'الوسيلة ليست كائناً');
    let size = 0;
    try {
      size = JSON.stringify(req.requestMeta).length;
    } catch {
      return issue('NOT_SERIALIZABLE', 'requestMeta', 'الوسيلة غير قابلة للتسلسل');
    }
    if (size > MAX_REQUEST_META_CHARS) return issue('TOO_LONG', 'requestMeta', `> ${MAX_REQUEST_META_CHARS}`);
  }
  return ok;
}

export interface CleanupWorkingImageRequest {
  projectId: string;
  pageId: string;
  rebuild?: boolean;
}
export function validateCleanupWorkingImageRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  const pageId = isIdString(req.pageId, 'pageId');
  if (!pageId.ok) return pageId;
  if (req.rebuild !== undefined && typeof req.rebuild !== 'boolean') {
    return issue('NOT_A_BOOLEAN', 'rebuild', 'إعادة البناء ليست منطقية');
  }
  return ok;
}

// ---- 4-ج. قناتا التراجع/الإعادة (STAGE 05 · PHASE 18 · تحكيم 18-8) ----
// الطلب على شكل page-state نفسه؛ الرد يحمل الانتقال + صورة العمل الجديدة
// (إعادة البناء داخل النداء — تحكيم 18-4/6) + عمقَي الكومتين الجاريين.

export interface CleanupUndoRedoRequest {
  projectId: string;
  pageId: string;
}
export function validateCleanupUndoRedoRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  return isIdString(req.pageId, 'pageId');
}

// ---- 5. قنوات القناع: إنشاء/تحرير/معاينة/حالة ----

const MASK_KINDS: readonly string[] = ['clean', 'repair', 'inpaint', 'protect'];

export interface MaskCreateRequest {
  projectId: string;
  pageId: string;
  regionId?: string | null;
  kind: MaskDocumentKind;
}
export function validateMaskCreateRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  const pageId = isIdString(req.pageId, 'pageId');
  if (!pageId.ok) return pageId;
  if (req.regionId !== undefined && req.regionId !== null) {
    const r = isIdString(req.regionId, 'regionId');
    if (!r.ok) return r;
  }
  if (typeof req.kind !== 'string' || !MASK_KINDS.includes(req.kind)) {
    return issue('BAD_KIND', 'kind', 'صنف المستند ليس clean/repair/inpaint/protect');
  }
  return ok;
}

/** اتحاد عملية التحرير — مرآة MaskEditInput في المحرك (لا استيراد من main) */
export type MaskEditChange =
  | { change: 'stroke'; params: { strokes: MaskStroke[]; combine: 'replace' | 'merge' | 'subtract' } }
  | { change: 'invert'; params: Record<string, never> }
  | { change: 'merge'; params: { sourceDocumentId: string } }
  | { change: 'subtract'; params: { sourceDocumentId: string } }
  | { change: 'expand'; params: { radius: number } }
  | { change: 'shrink'; params: { radius: number } }
  | { change: 'feather'; params: { radius: number } }
  | { change: 'erase'; params: { strokes: MaskStroke[] } }
  | { change: 'restore'; params: { restoreFrom: number } };

export interface MaskEditOptionsInput {
  actor?: 'user' | 'agent';
  protectDocumentId?: string | null;
  overrideLocked?: boolean;
  rationale?: string;
}

const MASK_COMBINE_OPS: readonly string[] = ['replace', 'merge', 'subtract'];
const MASK_TOOL_KINDS: readonly string[] = [
  'brush', 'eraser', 'rect', 'ellipse', 'polygon', 'lasso', 'wand', 'inpaint-brush',
];

function isStrokeArray(v: unknown, field: string): CleanupValidation {
  if (!Array.isArray(v)) return issue('NOT_AN_ARRAY', field, 'المسارات ليست مصفوفة');
  if (v.length === 0) return issue('EMPTY', field, 'مصفوفة مسارات فارغة');
  if (v.length > MAX_STROKES_PER_EDIT) return issue('TOO_MANY', field, `> ${MAX_STROKES_PER_EDIT}`);
  for (let i = 0; i < v.length; i++) {
    const s = v[i];
    if (!isPlainObject(s)) return issue('NOT_AN_OBJECT', `${field}[${i}]`, 'المسار ليس كائناً');
    if (typeof s.tool !== 'string' || !MASK_TOOL_KINDS.includes(s.tool)) {
      return issue('BAD_TOOL', `${field}[${i}].tool`, 'أداة مسار خارج الاتحاد');
    }
    if (typeof s.radius !== 'number' || !Number.isInteger(s.radius) || s.radius < 1 || s.radius > 500) {
      return issue('BAD_RADIUS', `${field}[${i}].radius`, 'نصف القطر خارج 1..500 (حد P07 المجمد)');
    }
    // مرآة P07: points مصفوفة يجوز فراغها لأدوات box/polygon (توافق قديم)، ≤ 4096
    if (!Array.isArray(s.points) || s.points.length > 4096) {
      return issue('BAD_POINTS', `${field}[${i}].points`, 'النقاط ليست مصفوفة ≤ 4096 (حد P07)');
    }
    for (let j = 0; j < s.points.length; j++) {
      const p = s.points[j];
      if (
        !isPlainObject(p) || typeof p.x !== 'number' || typeof p.y !== 'number'
        || !Number.isFinite(p.x) || !Number.isFinite(p.y)
      ) {
        return issue('BAD_POINT', `${field}[${i}].points[${j}]`, 'نقطة غير محدودة');
      }
    }
    // الحقول الاختيارية عند حضورها — نفس عتبات P07
    if (s.box !== undefined) {
      const b = s.box;
      if (
        !isPlainObject(b) || typeof b.x !== 'number' || typeof b.y !== 'number'
        || typeof b.w !== 'number' || typeof b.h !== 'number'
        || !Number.isFinite(b.x) || !Number.isFinite(b.y)
        || !Number.isFinite(b.w) || !Number.isFinite(b.h) || b.w <= 0 || b.h <= 0
      ) {
        return issue('BAD_BOX', `${field}[${i}].box`, 'صندوق غير صالح {x,y,w>0,h>0}');
      }
    }
    if (s.polygon !== undefined) {
      if (!Array.isArray(s.polygon) || s.polygon.length < 3 || s.polygon.length > 256) {
        return issue('BAD_POLYGON', `${field}[${i}].polygon`, 'مضلع خارج 3..256 رأساً (حد P07)');
      }
      for (let j = 0; j < s.polygon.length; j++) {
        const vert = s.polygon[j];
        if (
          !Array.isArray(vert) || vert.length !== 2
          || typeof vert[0] !== 'number' || typeof vert[1] !== 'number'
          || !Number.isFinite(vert[0]) || !Number.isFinite(vert[1])
        ) {
          return issue('BAD_POLYGON_VERT', `${field}[${i}].polygon[${j}]`, 'رأس غير محدود');
        }
      }
    }
    if (s.seed !== undefined) {
      const sd = s.seed;
      if (
        !isPlainObject(sd) || typeof sd.x !== 'number' || typeof sd.y !== 'number'
        || !Number.isFinite(sd.x) || !Number.isFinite(sd.y)
      ) {
        return issue('BAD_SEED', `${field}[${i}].seed`, 'بذرة غير محدودة {x,y}');
      }
    }
    if (s.tolerance !== undefined) {
      if (typeof s.tolerance !== 'number' || !Number.isInteger(s.tolerance) || s.tolerance < 0 || s.tolerance > 100) {
        return issue('BAD_TOLERANCE', `${field}[${i}].tolerance`, 'تسامح خارج 0..100 (حد P07)');
      }
    }
  }
  return ok;
}

export interface MaskEditRequest {
  projectId: string;
  documentId: string;
  edit: MaskEditChange;
  opts?: MaskEditOptionsInput;
}
export function validateMaskEditRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  const documentId = isIdString(req.documentId, 'documentId');
  if (!documentId.ok) return documentId;
  const e = req.edit;
  if (!isPlainObject(e)) return issue('NOT_AN_OBJECT', 'edit', 'العملية ليست كائناً');
  const p = isPlainObject(e.params) ? e.params : null;
  switch (e.change) {
    case 'stroke': {
      if (p === null) return issue('NOT_AN_OBJECT', 'edit.params', 'الوسائط ليست كائناً');
      const strokes = isStrokeArray(p.strokes, 'edit.params.strokes');
      if (!strokes.ok) return strokes;
      if (typeof p.combine !== 'string' || !MASK_COMBINE_OPS.includes(p.combine)) {
        return issue('BAD_COMBINE', 'edit.params.combine', 'نمط الدمج ليس replace/merge/subtract');
      }
      break;
    }
    case 'erase': {
      if (p === null) return issue('NOT_AN_OBJECT', 'edit.params', 'الوسائط ليست كائناً');
      const strokes = isStrokeArray(p.strokes, 'edit.params.strokes');
      if (!strokes.ok) return strokes;
      break;
    }
    case 'invert':
      break; // بلا وسائط
    case 'merge':
    case 'subtract': {
      if (p === null) return issue('NOT_AN_OBJECT', 'edit.params', 'الوسائط ليست كائناً');
      const d = isIdString(p.sourceDocumentId, 'edit.params.sourceDocumentId');
      if (!d.ok) return d;
      break;
    }
    case 'expand':
    case 'shrink':
    case 'feather': {
      if (p === null) return issue('NOT_AN_OBJECT', 'edit.params', 'الوسائط ليست كائناً');
      if (
        typeof p.radius !== 'number' || !Number.isInteger(p.radius) || p.radius < 1 || p.radius > 500
      ) {
        return issue('BAD_RADIUS', 'edit.params.radius', 'نصف القطر خارج 1..500');
      }
      break;
    }
    case 'restore': {
      if (p === null) return issue('NOT_AN_OBJECT', 'edit.params', 'الوسائط ليست كائناً');
      if (typeof p.restoreFrom !== 'number' || !Number.isInteger(p.restoreFrom) || p.restoreFrom < 1) {
        return issue('BAD_RESTORE_FROM', 'edit.params.restoreFrom', 'رقم إصدار غير صحيح');
      }
      break;
    }
    default:
      return issue('BAD_CHANGE', 'edit.change', 'عملية تحرير خارج الاتحاد التساعي');
  }
  if (req.opts !== undefined && req.opts !== null) {
    if (!isPlainObject(req.opts)) return issue('NOT_AN_OBJECT', 'opts', 'الخيارات ليست كائناً');
    if (req.opts.actor !== undefined && req.opts.actor !== 'user' && req.opts.actor !== 'agent') {
      return issue('BAD_ACTOR', 'opts.actor', 'الفاعل ليس user/agent');
    }
    if (req.opts.protectDocumentId !== undefined && req.opts.protectDocumentId !== null) {
      const d = isIdString(req.opts.protectDocumentId, 'opts.protectDocumentId');
      if (!d.ok) return d;
    }
    if (req.opts.overrideLocked !== undefined && typeof req.opts.overrideLocked !== 'boolean') {
      return issue('NOT_A_BOOLEAN', 'opts.overrideLocked', 'تجاوز القفل ليس منطقياً');
    }
    if (req.opts.rationale !== undefined && typeof req.opts.rationale !== 'string') {
      return issue('NOT_A_STRING', 'opts.rationale', 'المبرر ليس نصاً');
    }
  }
  return ok;
}

export interface MaskDocumentTargetRequest {
  projectId: string;
  documentId: string;
}
export function validateMaskDocumentTargetRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  return isIdString(req.documentId, 'documentId');
}

// ---- 6. قنوات الإصلاح اليدوي (P15 فوق IPC) ----

/** رقعة عبر IPC — base64 (قابل للتسلسل في jsdom) يُفك main-side */
export interface RepairPatchAssetInput {
  patchAssetId: string;
  pngBase64: string;
}

export interface RepairPreviewRequest {
  projectId: string;
  pageId: string;
  ops: unknown[];
  patchAssets?: RepairPatchAssetInput[];
}
export interface RepairRunRequest {
  projectId: string;
  pageId: string;
  regionId?: string | null;
  ops: unknown[];
  patchAssets?: RepairPatchAssetInput[];
  requestMeta?: Record<string, unknown> | null;
}

function isPatchAssets(v: unknown, field: string): CleanupValidation {
  if (v === undefined || v === null) return ok;
  if (!Array.isArray(v)) return issue('NOT_AN_ARRAY', field, 'الرقع ليست مصفوفة');
  if (v.length > MAX_PATCHES_PER_REQUEST) return issue('TOO_MANY', field, `> ${MAX_PATCHES_PER_REQUEST}`);
  for (let i = 0; i < v.length; i++) {
    const a = v[i];
    if (!isPlainObject(a)) return issue('NOT_AN_OBJECT', `${field}[${i}]`, 'الرقعة ليست كائناً');
    const id = isIdString(a.patchAssetId, `${field}[${i}].patchAssetId`);
    if (!id.ok) return id;
    if (typeof a.pngBase64 !== 'string' || a.pngBase64.length === 0) {
      return issue('NOT_A_STRING', `${field}[${i}].pngBase64`, 'بايتات الرقعة ليست base64 نصياً');
    }
    if (a.pngBase64.length > MAX_PATCH_BASE64_CHARS) {
      return issue('TOO_LARGE', `${field}[${i}].pngBase64`, `> ${MAX_PATCH_BASE64_CHARS}`);
    }
  }
  return ok;
}

function isOpsArray(v: unknown, field: string): CleanupValidation {
  if (!Array.isArray(v)) return issue('NOT_AN_ARRAY', field, 'العمليات ليست مصفوفة');
  if (v.length === 0) return issue('EMPTY', field, 'مصفوفة عمليات فارغة');
  if (v.length > MAX_STROKES_PER_EDIT) return issue('TOO_MANY', field, `> ${MAX_STROKES_PER_EDIT}`);
  // التحقق البنيوي العميق للاتحاد موكول لعقد P15 النقي (validateRepairOps داخل
  // المحرك) — جدار النار هنا شكلي فقط: عناصر كائنات (لا كائنات دالة/رموز).
  for (let i = 0; i < v.length; i++) {
    if (!isPlainObject(v[i])) return issue('NOT_AN_OBJECT', `${field}[${i}]`, 'العملية ليست كائناً');
  }
  return ok;
}

export function validateRepairPreviewRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  const pageId = isIdString(req.pageId, 'pageId');
  if (!pageId.ok) return pageId;
  const ops = isOpsArray(req.ops, 'ops');
  if (!ops.ok) return ops;
  return isPatchAssets(req.patchAssets, 'patchAssets');
}

export function validateRepairRunRequest(req: unknown): CleanupValidation {
  if (!isPlainObject(req)) return issue('NOT_AN_OBJECT', 'req', 'الطلب ليس كائناً');
  const projectId = isIdString(req.projectId, 'projectId');
  if (!projectId.ok) return projectId;
  const pageId = isIdString(req.pageId, 'pageId');
  if (!pageId.ok) return pageId;
  if (req.regionId !== undefined && req.regionId !== null) {
    const r = isIdString(req.regionId, 'regionId');
    if (!r.ok) return r;
  }
  const ops = isOpsArray(req.ops, 'ops');
  if (!ops.ok) return ops;
  const patches = isPatchAssets(req.patchAssets, 'patchAssets');
  if (!patches.ok) return patches;
  if (req.requestMeta !== undefined && req.requestMeta !== null) {
    if (!isPlainObject(req.requestMeta)) return issue('NOT_AN_OBJECT', 'requestMeta', 'الوسيلة ليست كائناً');
    let size = 0;
    try {
      size = JSON.stringify(req.requestMeta).length;
    } catch {
      return issue('NOT_SERIALIZABLE', 'requestMeta', 'الوسيلة غير قابلة للتسلسل');
    }
    if (size > MAX_REQUEST_META_CHARS) return issue('TOO_LONG', 'requestMeta', `> ${MAX_REQUEST_META_CHARS}`);
  }
  return ok;
}

// ---- 7. مساقط النتائج (IPC-safe — لا صفوف خام) ----

export interface CleanupJobView {
  id: string;
  scope: 'region' | 'page' | 'batch';
  regionIds: string[];
  intent: CleanupIntent;
  method: CleanupMethod;
  status: CleanupStatus;
  providerId: string | null;
  costUsd: number | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CleanupArtifactView {
  id: string;
  jobId: string;
  pageId: string;
  regionId: string | null;
  role: 'clean' | 'repair' | 'mask' | 'diff';
  status: 'CANDIDATE' | 'REVIEW_REQUIRED' | 'ACCEPTED' | 'REJECTED' | 'FAILED';
  width: number;
  height: number;
  sha256: string;
  createdAt: string;
  acceptedAt: string | null;
  supersededBy: string | null;
}

export interface CleanupReviewView {
  id: string;
  artifactId: string;
  decision: 'ACCEPTED' | 'REJECTED';
  reviewer: string;
  reason: string | null;
  issues: CleanupReviewIssueInput[];
  reviewedAt: string;
}

export interface CleanupPageStateResponse {
  jobs: CleanupJobView[];
  artifacts: CleanupArtifactView[];
  /** المراجعات مجمعة لكل مصنوع (مفتاح = artifactId) */
  reviewsByArtifact: Record<string, CleanupReviewView[]>;
}

export interface CleanupCandidateImageResponse {
  pngBase64: string;
  width: number;
  height: number;
  sha256: string;
}

export interface CleanupReviewResponse {
  review: CleanupReviewView;
  artifactStatus: CleanupArtifactView['status'];
  jobStatus: CleanupStatus;
}

/** ناتج الإرسال الموحد عبر المحركات الثلاثة (union مخروط لسطح الواجهة) */
export interface CleanupRunResponse {
  jobId: string;
  status: 'CANDIDATE' | 'FAILED';
  intent: CleanupRunIntent;
  method: Exclude<CleanupMethod, 'manual'>;
  artifactId: string | null;
  error: string | null;
  affectedPx: number;
}

export interface CleanupWorkingImageOk {
  ok: true;
  pageId: string;
  width: number;
  height: number;
  mergedArtifacts: number;
  /** null ⇒ لا مقبولات حيّة — الرندرر يعرض الأصل مباشرة (د2 في workingImage) */
  pngBase64: string | null;
}
export interface CleanupWorkingImageRefusal {
  ok: false;
  code: string;
  detail: string;
}
export type CleanupWorkingImageResponse = CleanupWorkingImageOk | CleanupWorkingImageRefusal;

/** رد قناتي التراجع/الإعادة (تحكيم 18-8) — صورة العمل الجديدة مدمجة. */
export interface CleanupUndoRedoOk {
  ok: true;
  kind: 'cleanup:undo-accept' | 'cleanup:redo-accept';
  pageId: string;
  artifactId: string;
  restoredArtifactId: string | null;
  undoDepth: number;
  redoDepth: number;
  /** null ⇒ لا مقبولات حيّة بعد الانتقال — الرندرر يعرض الأصل مباشرة. */
  pngBase64: string | null;
  width: number;
  height: number;
  mergedArtifacts: number;
  /** رفض إعادة بناء صورة العمل بعد انتقال ناجح (فصل صادق — تحكيم 18-4/6). */
  workingImageRefusal: { code: string; detail: string } | null;
}
export interface CleanupUndoRedoRefusalResponse {
  ok: false;
  code: string;
  detail: string;
}
export type CleanupUndoRedoResponse = CleanupUndoRedoOk | CleanupUndoRedoRefusalResponse;

export interface MaskDocumentView {
  id: string;
  pageId: string;
  regionId: string | null;
  kind: MaskDocumentKind;
  width: number;
  height: number;
  currentVersionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MaskVersionView {
  id: string;
  documentId: string;
  version: number;
  paintedPx: number | null;
  author: string;
  createdAt: string;
}

export interface MaskCreateResponse {
  document: MaskDocumentView;
  version: MaskVersionView;
}

export interface MaskEditResponse {
  version: MaskVersionView;
}

export interface MaskPreviewResponse {
  pngBase64: string;
  version: number;
  paintedPx: number | null;
  width: number;
  height: number;
  contentHash: string;
}

export interface MaskStateResponse {
  document: MaskDocumentView;
  activeVersionId: string | null;
  regionLocked: boolean | null;
  versionCount: number;
  versions: MaskVersionView[];
}

export interface RepairPreviewResponse {
  pngBase64: string;
  width: number;
  height: number;
  opsApplied: number;
  affectedPx: number;
}

export interface RepairRunResponse {
  jobId: string;
  status: CleanupStatus;
  artifactId: string;
  opsApplied: number;
  affectedPx: number;
  historyRevision: number;
}
