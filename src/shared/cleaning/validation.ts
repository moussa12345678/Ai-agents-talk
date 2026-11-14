// التحقق من مدخلات نموذج التنظيف الموحد — STAGE 05 · PHASE 05 (FR-T5-005/006)
// كل كيان يصل من قناة غير موثوقة (IPC / صفوف قاعدة البيانات / ردود مزوّدي السحابة)
// يمرّ من هنا قبل لمس حالة التشغيل: المسارات نسبية POSIX داخل المشروع حصراً —
// لا data: URIs ولا مسارات مطلقة ولا اجتياز مجلدات (FR-T5-005: أبداً base64 على
// القرص)؛ والحالات تتبع آلة الانتقال المجمدة حرفياً؛ والهندسة مرساة ببكسل المصدر
// وفضاء إحداثيات معلَن (FR-T5-006). كل مدخل فاسد يُرفض بصوت عالٍ بكود مصنَّف
// لا بجواب صامت خاطئ (نمط domain/validation.ts).
// دوال نقية حصراً — لا حالة ولا ساعة ولا شبكة؛ الاستيراد الوحيد ./model (أنواع
// + حرّاس الحالة). الحرّاس الورقية (مرساة/منطقة/هندسة/انتقال) تعيد مصفوفة
// مشكلات والكيانات الكاملة تعيد مغلّف CleanupValidated — نفس تقسيم المجال
// (validateTextBox مقابل validateTextBlock). المشكلات الورقية تُجمَّع مسطّحة
// بلا بادئات كما يجمع validateTextBlock مشكلات الصندوق والنمط.

import type {
  Artifact,
  CleanupHistoryEntry,
  CleanupIntentEntity,
  CleanupJob,
  InpaintingRequestEntity,
  InpaintingResultEntity,
  MaskDocument,
  MaskVersion,
  Review,
} from './model';
import { canTransition, isCleanupStatus } from './model';

// ---- الاتحاد المغلق لأكواد الرفض — لا كود خارج القائمة يُصدر أبداً ----
export type CleanupValidationIssueCode =
  | 'ID_EMPTY'
  | 'ID_INVALID'
  | 'PATH_EMPTY'
  | 'PATH_TOO_LONG'
  | 'PATH_IS_DATA_URI'
  | 'PATH_NOT_RELATIVE_POSIX'
  | 'PATH_TRAVERSAL'
  | 'TIMESTAMP_INVALID'
  | 'STATUS_INVALID'
  | 'TRANSITION_ILLEGAL'
  | 'SCOPE_INVALID'
  | 'REGIONS_EMPTY_FOR_SCOPE'
  | 'REGION_TYPE_INVALID'
  | 'VERSION_NEGATIVE'
  | 'LINEAGE_INVALID'
  | 'HASH_INVALID'
  | 'IMAGE_DIMS_INVALID'
  | 'COORD_SPACE_INVALID'
  | 'BBOX_NOT_FINITE'
  | 'BBOX_NON_POSITIVE'
  | 'BBOX_OUT_OF_BOUNDS'
  | 'POLYGON_INVALID'
  | 'POLYGON_DEGENERATE'
  | 'POLYGON_OUT_OF_BOUNDS'
  | 'PERSISTED_MASK_NOT_PAGE_SPACE'
  | 'INTENT_KIND_INVALID'
  | 'METHOD_INVALID'
  | 'TIER_INVALID'
  | 'PROTECTED_ASPECT_INVALID'
  | 'MASK_DOC_KIND_INVALID'
  | 'MASK_CHANGE_INVALID'
  | 'MIME_INVALID'
  | 'ARTIFACT_KIND_INVALID'
  | 'DECISION_INVALID'
  | 'ISSUE_KIND_INVALID'
  | 'SEVERITY_INVALID'
  | 'COST_INVALID'
  | 'LATENCY_INVALID'
  | 'IDEMPOTENCY_KEY_INVALID'
  | 'ACTOR_INVALID'
  | 'NOT_CLONABLE'
  // [الطور 06 · FR-T5-006] الكود 42: أبعاد ردّ المزوّد تخالف خطة فضاء المزوّد — يقابلها آلياً نوع المراجعة 'wrong-dims'.
  | 'PROVIDER_DIMS_MISMATCH';

export interface CleanupValidationIssue {
  code: CleanupValidationIssueCode;
  field: string;
}

export interface CleanupValidated<T> {
  ok: boolean;
  value?: T;
  issues: CleanupValidationIssue[];
}

// ---- حدود مسمّاة (نمط domain/validation.ts — لا أرقام سحرية داخل الفحوص) ----
export const ID_MAX_LENGTH = 128;
export const PATH_MAX_LENGTH = 1024;
/** أرضية مساحة المضلع بالبكسل — دونها مضلع منحل لا قناع */
export const MASK_MIN_POLYGON_AREA_PX = 1;
/** سماحية حدود الصندوق بالبكسل — صناديق الكشف الواصلة لحدود المصدر بقصّ تُقبل */
export const BBOX_BOUNDS_EPS_PX = 1;

// ---- قواعد الإعراب (تُطبع مرة — نقية بلا حالة) ----
/** معرف: يقبل صيغة newId ومراجع `${pageId}:${id}` ومعرفات الاختبار الموصوطة */
const ID_RE = /^[\w:.-]{1,128}$/;
const ISO_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;
const HASH_RE = /^[0-9a-f]{8,128}$/i;
const POSIX_PATH_RE = /^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;
const DRIVE_RE = /^[A-Za-z]:/;

// ---- لقطات حرفية لاتحادات النموذج (تُقرأ محلياً: المجال يصدّر الأنواع لا الجداول،
// والاعتماد الوحيد المسموح هنا هو ./model — الأنواع الثمانية مصدرها domain/types) ----
const REGION_TYPES: readonly string[] = [
  'dialogue', 'narration', 'caption', 'thought',
  'sfx', 'small-text', 'outside-bubble', 'signature',
];
const IMAGE_LINEAGES: readonly string[] = ['original', 'clean', 'repair', 'text', 'mask-overlay'];
const COORD_SPACES: readonly string[] = ['page', 'image', 'display', 'canvas', 'zoom', 'crop', 'provider'];
const INTENT_KINDS: readonly string[] = ['text-removal', 'bubble-cleanup', 'background-restoration', 'manual-repair'];
const TIERS: readonly string[] = ['simple', 'pattern', 'texture', 'line-art', 'complex', 'large'];
const PROTECTED_ASPECTS: readonly string[] = [
  'bubble-border', 'tail', 'shading', 'texture', 'screentone',
  'face', 'hair', 'clothing', 'shadow',
];
const METHODS: readonly string[] = ['traditional', 'cloud-inpainting', 'manual'];
const MASK_DOC_KINDS: readonly string[] = ['clean', 'repair', 'inpaint', 'protect'];
const MASK_CHANGES: readonly string[] = [
  'create', 'stroke', 'invert', 'merge', 'subtract',
  'expand', 'shrink', 'feather', 'erase', 'restore',
];
const MIME_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];
const ARTIFACT_KINDS: readonly string[] = ['clean', 'repair', 'mask', 'diff'];
const DECISIONS: readonly string[] = ['ACCEPTED', 'REJECTED'];
const ISSUE_KINDS: readonly string[] = [
  'incomplete-removal', 'artifact', 'damaged-line-art', 'damaged-border',
  'color-mismatch', 'texture-mismatch', 'edge-artifact',
  'outside-region-change', 'wrong-dims', 'invalid-output',
];
const SEVERITIES: readonly string[] = ['info', 'warning', 'error'];
const ACTORS: readonly string[] = ['user', 'agent'];
const SCOPES: readonly string[] = ['region', 'page', 'batch'];

// ---- أدوات نقية داخلية (لا تُصدَّر — تفاصيل الحرّاس) ----

/** عضوية سلسلة في مجموعة حرفية مغلقة */
function isOneOf(set: readonly string[], v: unknown): boolean {
  return typeof v === 'string' && set.includes(v);
}

/** قراءة أي قيمة كسجل حقول — غير الكائنات تُقرأ فارغة فتُرفض حقولها بصوت عالٍ */
function toRecord(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
}

function finiteNumber(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** بُعد بكسلي: عدد صحيح موجب منتهٍ */
function isPositiveInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v) && v > 0;
}

function checkId(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (typeof v !== 'string') {
    issues.push({ code: 'ID_INVALID', field });
  } else if (v.length === 0) {
    issues.push({ code: 'ID_EMPTY', field });
  } else if (v.length > ID_MAX_LENGTH || !ID_RE.test(v)) {
    issues.push({ code: 'ID_INVALID', field });
  }
}

function checkNullableId(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (v !== null) checkId(v, field, issues);
}

function checkTimestamp(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (typeof v !== 'string' || !ISO_TS_RE.test(v)) {
    issues.push({ code: 'TIMESTAMP_INVALID', field });
  }
}

function checkNullableTimestamp(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (v !== null) checkTimestamp(v, field, issues);
}

/** بصمة المحتوى: سداسي عشري بطول [8..128] */
function checkHash(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (typeof v !== 'string' || !HASH_RE.test(v)) {
    issues.push({ code: 'HASH_INVALID', field });
  }
}

/** مسار أصل على القرص (FR-T5-005): نسبي POSIX داخل المشروع حصراً — أبداً data:/
 *  ولا مطلق ولا حرف قرص ولا Backslash ولا اجتياز '..'. ترتيب الفحوص بترتيب
 *  المواصفة: فراغ ← طول ← data: ← مطلق/فاصل ويندوز ← اجتياز ← قواعد POSIX. */
function checkAssetPath(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (typeof v !== 'string' || v.length === 0) {
    issues.push({ code: 'PATH_EMPTY', field });
    return;
  }
  if (v.length > PATH_MAX_LENGTH) {
    issues.push({ code: 'PATH_TOO_LONG', field });
    return;
  }
  if (v.startsWith('data:')) {
    issues.push({ code: 'PATH_IS_DATA_URI', field });
    return;
  }
  if (v.startsWith('/') || DRIVE_RE.test(v) || v.includes('\\')) {
    issues.push({ code: 'PATH_NOT_RELATIVE_POSIX', field });
    return;
  }
  if (v.split('/').some((seg) => seg === '..')) {
    issues.push({ code: 'PATH_TRAVERSAL', field });
    return;
  }
  if (!POSIX_PATH_RE.test(v)) {
    issues.push({ code: 'PATH_NOT_RELATIVE_POSIX', field });
  }
}

/** إصدار عدّادي: عدد منتهٍ غير سالب (0 = البكر) */
function checkVersion(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
    issues.push({ code: 'VERSION_NEGATIVE', field });
  }
}

function checkDim(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (!isPositiveInt(v)) {
    issues.push({ code: 'IMAGE_DIMS_INVALID', field });
  }
}

function checkActor(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (!isOneOf(ACTORS, v)) {
    issues.push({ code: 'ACTOR_INVALID', field });
  }
}

/** مفتاح التكرار: 3 مقاطع مفصولة بـ':' غير فارغة — `${runId}:${pageId}:${regionId|'-'}` */
function checkIdempotencyKey(v: unknown, field: string, issues: CleanupValidationIssue[]): void {
  if (typeof v !== 'string') {
    issues.push({ code: 'IDEMPOTENCY_KEY_INVALID', field });
    return;
  }
  const parts = v.split(':');
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) {
    issues.push({ code: 'IDEMPOTENCY_KEY_INVALID', field });
  }
}

/** تحويل خام المضلع إلى رؤوس [x,y] منتهية — null إذا فسد أي رأس أو قلّت عن 3 */
function parsePolygonVerts(poly: unknown): Array<[number, number]> | null {
  if (!Array.isArray(poly) || poly.length < 3) return null;
  const verts: Array<[number, number]> = [];
  for (const raw of poly as unknown[]) {
    if (!Array.isArray(raw) || raw.length < 2) return null;
    const pair: unknown[] = raw;
    const x = pair[0];
    const y = pair[1];
    if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
      return null;
    }
    verts.push([x, y]);
  }
  return verts;
}

// ---- الحرّاس الورقية — تعيد مصفوفة مشكلات (نمط validateTextBox) ----

/** مرساة الصورة (FR-T5-006): صفحة + سلالة + إصدار + بصمة + أبعاد بكسلية. */
export function validateImageVersionRef(ref: unknown): CleanupValidationIssue[] {
  const r = toRecord(ref);
  const issues: CleanupValidationIssue[] = [];
  checkId(r.pageId, 'pageId', issues);
  if (!isOneOf(IMAGE_LINEAGES, r.lineage)) {
    issues.push({ code: 'LINEAGE_INVALID', field: 'lineage' });
  }
  checkVersion(r.version, 'version', issues);
  checkHash(r.contentHash, 'contentHash', issues);
  checkDim(r.width, 'width', issues);
  checkDim(r.height, 'height', issues);
  return issues;
}

/** مرجع منطقة: معرفان + إصدار + نوع من أنواع المناطق الثمانية المجالية. */
export function validateRegionRef(region: unknown): CleanupValidationIssue[] {
  const r = toRecord(region);
  const issues: CleanupValidationIssue[] = [];
  checkId(r.pageId, 'pageId', issues);
  checkId(r.regionId, 'regionId', issues);
  checkVersion(r.version, 'version', issues);
  if (!isOneOf(REGION_TYPES, r.regionType)) {
    issues.push({ code: 'REGION_TYPE_INVALID', field: 'regionType' });
  }
  return issues;
}

/** هندسة القناع (FR-T5-006): bbox منتهٍ موجب الأبعاد داخل المصدر بسماحية eps؛
 *  ومضلع ≥3 رؤوس منتهية غير منحلة (مساحة shoelace ≥ MASK_MIN_POLYGON_AREA_PX)
 *  داخل المصدر حصراً؛ وفضاء من السبعة. requirePolygon يُسقط حساب مستطيل الـbbox،
 *  وenforcePageSpace يشترط 'page' للقناع المثابر. */
export function validateMaskGeometry(
  g: unknown,
  opts?: { requirePolygon?: boolean; enforcePageSpace?: boolean },
): CleanupValidationIssue[] {
  const r = toRecord(g);
  const issues: CleanupValidationIssue[] = [];
  // أبعاد المصدر أولاً — هي مرجع كل فحوص الحدود بعدها
  checkDim(r.sourceWidth, 'sourceWidth', issues);
  checkDim(r.sourceHeight, 'sourceHeight', issues);
  const srcW = isPositiveInt(r.sourceWidth) ? r.sourceWidth : null;
  const srcH = isPositiveInt(r.sourceHeight) ? r.sourceHeight : null;
  // bbox: منتهٍ ← موجب (الأبعاد) ← داخل الحدود بسماحية eps
  const b = toRecord(r.bbox);
  const x = finiteNumber(b.x);
  const y = finiteNumber(b.y);
  const w = finiteNumber(b.w);
  const h = finiteNumber(b.h);
  if (x === null) issues.push({ code: 'BBOX_NOT_FINITE', field: 'x' });
  if (y === null) issues.push({ code: 'BBOX_NOT_FINITE', field: 'y' });
  if (w === null) issues.push({ code: 'BBOX_NOT_FINITE', field: 'w' });
  else if (w <= 0) issues.push({ code: 'BBOX_NON_POSITIVE', field: 'w' });
  if (h === null) issues.push({ code: 'BBOX_NOT_FINITE', field: 'h' });
  else if (h <= 0) issues.push({ code: 'BBOX_NON_POSITIVE', field: 'h' });
  if (x !== null && y !== null && w !== null && h !== null && srcW !== null && srcH !== null) {
    if (
      x < -BBOX_BOUNDS_EPS_PX ||
      y < -BBOX_BOUNDS_EPS_PX ||
      x + w > srcW + BBOX_BOUNDS_EPS_PX ||
      y + h > srcH + BBOX_BOUNDS_EPS_PX
    ) {
      issues.push({ code: 'BBOX_OUT_OF_BOUNDS', field: 'bbox' });
    }
  }
  // المضلع: null ⇒ مستطيل الـbbox (إلا إذا طُلب صراحة)
  const poly = r.polygon;
  if (poly === null) {
    if (opts?.requirePolygon === true) {
      issues.push({ code: 'POLYGON_INVALID', field: 'polygon' });
    }
  } else {
    const verts = parsePolygonVerts(poly);
    if (verts === null) {
      issues.push({ code: 'POLYGON_INVALID', field: 'polygon' });
    } else {
      // مساحة shoelace — بالقيمة المطلقة (اتجاه الرؤوس CW/CCW ليس فساداً)
      let twice = 0;
      let prev = verts[verts.length - 1]!;
      for (const v of verts) {
        twice += prev[0] * v[1] - v[0] * prev[1];
        prev = v;
      }
      if (Math.abs(twice) / 2 < MASK_MIN_POLYGON_AREA_PX) {
        issues.push({ code: 'POLYGON_DEGENERATE', field: 'polygon' });
      }
      if (srcW !== null && srcH !== null) {
        for (const [px, py] of verts) {
          if (px < 0 || px > srcW || py < 0 || py > srcH) {
            issues.push({ code: 'POLYGON_OUT_OF_BOUNDS', field: 'polygon' });
            break;
          }
        }
      }
    }
  }
  // فضاء الإحداثيات: من السبعة حرفياً؛ القناع المثابر يجب أن يكون 'page'
  const space = r.space;
  if (!isOneOf(COORD_SPACES, space)) {
    issues.push({ code: 'COORD_SPACE_INVALID', field: 'space' });
  } else if (opts?.enforcePageSpace === true && space !== 'page') {
    issues.push({ code: 'PERSISTED_MASK_NOT_PAGE_SPACE', field: 'space' });
  }
  return issues;
}

/** الانتقال from → to بطرفين مجهولَي النوع (unknown-guarded): طرف غير صالح ⇒
 *  STATUS_INVALID (من الطرفين معاً إن فسدا معاً)؛ وإلا فالخريطة المجمدة حرفياً
 *  هي الحكم — الانتقال غير القانوني ⇒ TRANSITION_ILLEGAL. */
export function validateTransition(from: unknown, to: unknown): CleanupValidationIssue[] {
  const issues: CleanupValidationIssue[] = [];
  const fromStatus = isCleanupStatus(from) ? from : null;
  const toStatus = isCleanupStatus(to) ? to : null;
  if (fromStatus === null) issues.push({ code: 'STATUS_INVALID', field: 'from' });
  if (toStatus === null) issues.push({ code: 'STATUS_INVALID', field: 'to' });
  if (fromStatus === null || toStatus === null) return issues;
  if (!canTransition(fromStatus, toStatus)) {
    issues.push({ code: 'TRANSITION_ILLEGAL', field: 'to' });
  }
  return issues;
}

// ---- الكيانات الكاملة — مغلّف CleanupValidated (نمط validateTextBlock) ----

/** مهمة التنظيف: المعرفات والطوابع والحالة والنطاق والمناطق (غير فارغة لنطاق
 *  'region' — كل منطقة تُفحص ورقياً) وشرعية الانتقال من الحالة السابقة إن قُدّمت. */
export function validateCleanupJob(job: unknown, prevStatus?: unknown): CleanupValidated<CleanupJob> {
  const j = toRecord(job);
  const issues: CleanupValidationIssue[] = [];
  checkId(j.id, 'id', issues);
  checkId(j.projectId, 'projectId', issues);
  checkId(j.pageId, 'pageId', issues);
  if (!isOneOf(SCOPES, j.scope)) {
    issues.push({ code: 'SCOPE_INVALID', field: 'scope' });
  }
  const status = j.status;
  if (!isCleanupStatus(status)) {
    issues.push({ code: 'STATUS_INVALID', field: 'status' });
  }
  const regions = j.regions;
  if (!Array.isArray(regions)) {
    issues.push({ code: 'REGIONS_EMPTY_FOR_SCOPE', field: 'regions' });
  } else {
    for (const region of regions as unknown[]) {
      issues.push(...validateRegionRef(region));
    }
    if (j.scope === 'region' && regions.length === 0) {
      issues.push({ code: 'REGIONS_EMPTY_FOR_SCOPE', field: 'regions' });
    }
  }
  checkNullableId(j.intentId, 'intentId', issues);
  checkNullableId(j.maskDocumentId, 'maskDocumentId', issues);
  checkNullableId(j.candidateArtifactId, 'candidateArtifactId', issues);
  checkNullableId(j.acceptedArtifactId, 'acceptedArtifactId', issues);
  checkTimestamp(j.createdAt, 'createdAt', issues);
  checkTimestamp(j.updatedAt, 'updatedAt', issues);
  checkNullableTimestamp(j.startedAt, 'startedAt', issues);
  checkNullableTimestamp(j.endedAt, 'endedAt', issues);
  // شرعية الانتقال من الحالة السابقة إن قُدّمت (unknown-guarded أيضاً)
  if (prevStatus !== undefined) {
    if (!isCleanupStatus(prevStatus)) {
      issues.push({ code: 'STATUS_INVALID', field: 'prevStatus' });
    } else if (isCleanupStatus(status) && !canTransition(prevStatus, status)) {
      issues.push({ code: 'TRANSITION_ILLEGAL', field: 'status' });
    }
  }
  return issues.length === 0 ? { ok: true, value: job as CleanupJob, issues: [] } : { ok: false, issues };
}

/** نية التنظيف: معرف + نوع من الأربعة + منطقة ورقية + طريقة + طبقة (أو null)
 *  + جوانب محمية من التسعة + طابع زمني. */
export function validateIntent(intent: unknown): CleanupValidated<CleanupIntentEntity> {
  const t = toRecord(intent);
  const issues: CleanupValidationIssue[] = [];
  checkId(t.id, 'id', issues);
  if (!isOneOf(INTENT_KINDS, t.kind)) {
    issues.push({ code: 'INTENT_KIND_INVALID', field: 'kind' });
  }
  issues.push(...validateRegionRef(t.region));
  if (!isOneOf(METHODS, t.method)) {
    issues.push({ code: 'METHOD_INVALID', field: 'method' });
  }
  if (t.tier !== null && !isOneOf(TIERS, t.tier)) {
    issues.push({ code: 'TIER_INVALID', field: 'tier' });
  }
  const pa = t.protectedAspects;
  if (!Array.isArray(pa) || (pa as unknown[]).some((a) => !isOneOf(PROTECTED_ASPECTS, a))) {
    issues.push({ code: 'PROTECTED_ASPECT_INVALID', field: 'protectedAspects' });
  }
  checkTimestamp(t.createdAt, 'createdAt', issues);
  return issues.length === 0 ? { ok: true, value: intent as CleanupIntentEntity, issues: [] } : { ok: false, issues };
}

/** مستند القناع: معرفات + نوع من الأربعة + مرساة الصورة الورقية + الإصدار النشط. */
export function validateMaskDocument(doc: unknown): CleanupValidated<MaskDocument> {
  const d = toRecord(doc);
  const issues: CleanupValidationIssue[] = [];
  checkId(d.id, 'id', issues);
  checkId(d.pageId, 'pageId', issues);
  checkNullableId(d.regionId, 'regionId', issues);
  if (!isOneOf(MASK_DOC_KINDS, d.kind)) {
    issues.push({ code: 'MASK_DOC_KIND_INVALID', field: 'kind' });
  }
  issues.push(...validateImageVersionRef(d.imageVersion));
  checkVersion(d.activeVersion, 'activeVersion', issues);
  checkTimestamp(d.createdAt, 'createdAt', issues);
  checkTimestamp(d.updatedAt, 'updatedAt', issues);
  return issues.length === 0 ? { ok: true, value: doc as MaskDocument, issues: [] } : { ok: false, issues };
}

/** إصدار قناع: معرفات + إصدار صحيح ≥1 + تغيير من العشرة + ضربات مصفوفة قابلة
 *  للتسلسل (NOT_CLONABLE لغير المصفوفات) + فاعل user/agent + أب ورقي. */
export function validateMaskVersion(v: unknown): CleanupValidated<MaskVersion> {
  const m = toRecord(v);
  const issues: CleanupValidationIssue[] = [];
  checkId(m.id, 'id', issues);
  checkId(m.documentId, 'documentId', issues);
  checkId(m.assetId, 'assetId', issues);
  const version = m.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    issues.push({ code: 'VERSION_NEGATIVE', field: 'version' });
  }
  if (!isOneOf(MASK_CHANGES, m.change)) {
    issues.push({ code: 'MASK_CHANGE_INVALID', field: 'change' });
  }
  if (!Array.isArray(m.strokes)) {
    issues.push({ code: 'NOT_CLONABLE', field: 'strokes' });
  }
  checkActor(m.actor, 'actor', issues);
  checkNullableId(m.parentVersionId, 'parentVersionId', issues);
  checkTimestamp(m.createdAt, 'createdAt', issues);
  return issues.length === 0 ? { ok: true, value: v as MaskVersion, issues: [] } : { ok: false, issues };
}

/** طلب الترقيم السحابي: معرفات + مرساة الصورة + طريقة + مرجع مزوّد + كلفة
 *  منتهية غير سالبة + مفتاح تكرار بثلاثة مقاطع + طوابع الإرسال. */
export function validateInpaintingRequestEntity(req: unknown): CleanupValidated<InpaintingRequestEntity> {
  const q = toRecord(req);
  const issues: CleanupValidationIssue[] = [];
  checkId(q.id, 'id', issues);
  checkId(q.jobId, 'jobId', issues);
  checkNullableId(q.intentId, 'intentId', issues);
  issues.push(...validateImageVersionRef(q.imageVersion));
  checkId(q.maskAssetId, 'maskAssetId', issues);
  if (!isOneOf(METHODS, q.method)) {
    issues.push({ code: 'METHOD_INVALID', field: 'method' });
  }
  const provider = toRecord(q.provider);
  checkId(provider.providerId, 'providerId', issues);
  const cost = q.estimatedCostUsd;
  if (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0) {
    issues.push({ code: 'COST_INVALID', field: 'estimatedCostUsd' });
  }
  checkIdempotencyKey(q.idempotencyKey, 'idempotencyKey', issues);
  checkTimestamp(q.requestedAt, 'requestedAt', issues);
  checkNullableTimestamp(q.dispatchedAt, 'dispatchedAt', issues);
  return issues.length === 0 ? { ok: true, value: req as InpaintingRequestEntity, issues: [] } : { ok: false, issues };
}

/** نتيجة الترقيم: أبعاد صورة صحيحة موجبة + حارس الأبعاد منطقي أو null + زمن
 *  كمون صحيح ≥0 + مقاطع صحيحة ≥0 + MIME من الثلاثة + مسار آمن + مرجع مزوّد.
 *  (لا كود مستقل للمقاطع في الاتحاد المجمد — LATENCY_INVALID هو كود مقاييس
 *  كتلة الاستخدام؛ والقيمة المطلقة للحارس على dimsMatch ضمن IMAGE_DIMS_INVALID.) */
export function validateInpaintingResultEntity(res: unknown): CleanupValidated<InpaintingResultEntity> {
  const s = toRecord(res);
  const issues: CleanupValidationIssue[] = [];
  checkId(s.id, 'id', issues);
  checkId(s.requestId, 'requestId', issues);
  const provider = toRecord(s.provider);
  checkId(provider.providerId, 'providerId', issues);
  const image = toRecord(s.image);
  checkAssetPath(image.path, 'path', issues);
  checkDim(image.width, 'width', issues);
  checkDim(image.height, 'height', issues);
  if (!isOneOf(MIME_TYPES, image.mimeType)) {
    issues.push({ code: 'MIME_INVALID', field: 'mimeType' });
  }
  const usage = toRecord(s.usage);
  const cost = usage.costUsd;
  if (cost !== null && (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0)) {
    issues.push({ code: 'COST_INVALID', field: 'costUsd' });
  }
  const latency = usage.latencyMs;
  if (typeof latency !== 'number' || !Number.isInteger(latency) || latency < 0) {
    issues.push({ code: 'LATENCY_INVALID', field: 'latencyMs' });
  }
  const segments = usage.segments;
  if (typeof segments !== 'number' || !Number.isInteger(segments) || segments < 0) {
    issues.push({ code: 'LATENCY_INVALID', field: 'segments' });
  }
  const dimsMatch = s.dimsMatch;
  if (dimsMatch !== null && typeof dimsMatch !== 'boolean') {
    issues.push({ code: 'IMAGE_DIMS_INVALID', field: 'dimsMatch' });
  }
  checkTimestamp(s.receivedAt, 'receivedAt', issues);
  return issues.length === 0 ? { ok: true, value: res as InpaintingResultEntity, issues: [] } : { ok: false, issues };
}

/** مصنوع التنظيف: مسار آمن (FR-T5-005) + نوع من الأربعة + أبعاد + MIME + سلسلة
 *  الأب/النتيجة الاختيارية. */
export function validateArtifact(a: unknown): CleanupValidated<Artifact> {
  const r = toRecord(a);
  const issues: CleanupValidationIssue[] = [];
  checkId(r.id, 'id', issues);
  if (!isOneOf(ARTIFACT_KINDS, r.kind)) {
    issues.push({ code: 'ARTIFACT_KIND_INVALID', field: 'kind' });
  }
  checkId(r.jobId, 'jobId', issues);
  checkNullableId(r.regionId, 'regionId', issues);
  checkAssetPath(r.path, 'path', issues);
  checkDim(r.width, 'width', issues);
  checkDim(r.height, 'height', issues);
  if (!isOneOf(MIME_TYPES, r.mimeType)) {
    issues.push({ code: 'MIME_INVALID', field: 'mimeType' });
  }
  checkNullableId(r.parentArtifactId, 'parentArtifactId', issues);
  checkNullableId(r.resultId, 'resultId', issues);
  checkTimestamp(r.createdAt, 'createdAt', issues);
  return issues.length === 0 ? { ok: true, value: a as Artifact, issues: [] } : { ok: false, issues };
}

/** مراجعة بشرية: قرار من الاثنين + مراجع user/agent + مشكلات مصنّفة
 *  (أنواع من العشرة وشدات من الثلاثة). */
export function validateReview(review: unknown): CleanupValidated<Review> {
  const r = toRecord(review);
  const issues: CleanupValidationIssue[] = [];
  checkId(r.id, 'id', issues);
  checkId(r.jobId, 'jobId', issues);
  checkId(r.artifactId, 'artifactId', issues);
  if (!isOneOf(DECISIONS, r.decision)) {
    issues.push({ code: 'DECISION_INVALID', field: 'decision' });
  }
  checkActor(r.reviewer, 'reviewer', issues);
  const reviewIssues = r.issues;
  if (!Array.isArray(reviewIssues)) {
    issues.push({ code: 'ISSUE_KIND_INVALID', field: 'issues' });
  } else {
    for (const item of reviewIssues as unknown[]) {
      const it = toRecord(item);
      if (!isOneOf(ISSUE_KINDS, it.kind)) {
        issues.push({ code: 'ISSUE_KIND_INVALID', field: 'kind' });
      }
      if (!isOneOf(SEVERITIES, it.severity)) {
        issues.push({ code: 'SEVERITY_INVALID', field: 'severity' });
      }
    }
  }
  checkTimestamp(r.reviewedAt, 'reviewedAt', issues);
  return issues.length === 0 ? { ok: true, value: review as Review, issues: [] } : { ok: false, issues };
}

/** مدخل تاريخ تنظيفي: الأمر من التنظيف حصراً (بادئة 'cleanup:')، والحمولة/العكس
 *  كائنات قابلة للتسلسل — لا دوال أبداً (عقد structuredClone لأمر التراجع)،
 *  والطابع الزمني عدد صحيح موجب. (لا كود مستقل لصنف الأمر في الاتحاد المجمد —
 *  NOT_CLONABLE يغطي مدخلاً لا يستوفي عقد كومة التنظيف.) */
export function validateCleanupHistoryEntry(entry: unknown): CleanupValidated<CleanupHistoryEntry> {
  const e = toRecord(entry);
  const issues: CleanupValidationIssue[] = [];
  if (typeof e.kind !== 'string' || !e.kind.startsWith('cleanup:')) {
    issues.push({ code: 'NOT_CLONABLE', field: 'kind' });
  }
  for (const field of ['payload', 'inverse'] as const) {
    const v = e[field];
    if (typeof v !== 'object' || v === null) {
      issues.push({ code: 'NOT_CLONABLE', field });
    }
  }
  const ts = e.ts;
  if (typeof ts !== 'number' || !Number.isInteger(ts) || ts <= 0) {
    issues.push({ code: 'TIMESTAMP_INVALID', field: 'ts' });
  }
  return issues.length === 0 ? { ok: true, value: entry as CleanupHistoryEntry, issues: [] } : { ok: false, issues };
}
