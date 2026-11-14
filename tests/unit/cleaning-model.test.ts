// نموذج التنظيف الموحد — سلسلة الحالات المجمدة + حرّاسها + مدققات الكيانات
// STAGE 05 · PHASE 05 (FR-T5-005/006) — دوال نقية حصراً: المصدر الوحيد للحقيقة هو
// الجدول الحرفي STATUS_TRANSITIONS؛ كل اختبار يقارن ضده لا ضد نسخة معاد بناؤها.
import { describe, expect, it } from 'vitest';
import { CLEANUP_STATUSES, STATUS_TRANSITIONS, canTransition, isCleanupStatus, isTerminalCleanupStatus } from '@shared/cleaning/model';
import type { Artifact, CleanupHistoryEntry, CleanupJob, InpaintingRequestEntity, Review } from '@shared/cleaning/model';
import { validateArtifact, validateCleanupJob, validateCleanupHistoryEntry, validateInpaintingRequestEntity, validateMaskGeometry, validateReview } from '@shared/cleaning/validation';
import type { CleanupValidated, CleanupValidationIssue } from '@shared/cleaning/validation';

/** أكواد مشكلات نتيجة تحقق — للتوكيد بأكواد مصنَّفة لا برسائل نصية */
function codes(r: CleanupValidated<unknown>): string[] {
  return r.issues.map((i: CleanupValidationIssue) => i.code);
}

// ---------- سلسلة الحالات المجمدة حرفياً (FR-T5-005) ----------
describe('نموذج التنظيف: سلسلة الحالات المجمدة', () => {
  it('cleanup-statuses-frozen: القائمة التسعة بالترتيب الحرفي — لا إضافة ولا حذف ولا إعادة ترتيب', () => {
    expect(CLEANUP_STATUSES).toEqual([
      'PENDING', 'READY', 'RUNNING', 'CANDIDATE',
      'REVIEW_REQUIRED', 'ACCEPTED', 'REJECTED', 'FAILED', 'CANCELLED',
    ]);
    expect(CLEANUP_STATUSES).toHaveLength(9);
  });

  it('cleanup-transitions-frozen: خريطة الانتقالات مطابقة حرفياً للمواصفة', () => {
    expect(STATUS_TRANSITIONS).toEqual({
      PENDING: ['READY', 'CANCELLED'],
      READY: ['RUNNING', 'FAILED', 'CANCELLED'],
      RUNNING: ['CANDIDATE', 'FAILED', 'CANCELLED'],
      CANDIDATE: ['REVIEW_REQUIRED', 'FAILED', 'CANCELLED'],
      REVIEW_REQUIRED: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
      ACCEPTED: [], REJECTED: [], FAILED: [], CANCELLED: [],
    });
    // كل حالة في القائمة مفتاح في الجدول (المصدر الوحيد لعضوية الحالات)
    for (const s of CLEANUP_STATUSES) {
      expect(Object.prototype.hasOwnProperty.call(STATUS_TRANSITIONS, s)).toBe(true);
    }
  });

  it('cleanup-transition-matrix: 9×9 — canTransition يطابق الجدول في كل خانة بلا انحراف', () => {
    const edges: string[] = [];
    for (const from of CLEANUP_STATUSES) {
      for (const to of CLEANUP_STATUSES) {
        const legal = STATUS_TRANSITIONS[from].includes(to);
        expect(canTransition(from, to)).toBe(legal);
        if (legal) edges.push(`${from}>${to}`);
      }
    }
    // عدد الأضلاع = مجموع أطوال القوائم (لا ازدواج ولا فقد)
    const expected = CLEANUP_STATUSES.flatMap((s) => STATUS_TRANSITIONS[s].map((t) => `${s}>${t}`));
    expect(edges).toEqual(expected);
    expect(edges).toHaveLength(14); // 2+3+3+3+3 — المحطات الأربع بلا مخرجات
    for (const s of CLEANUP_STATUSES) {
      expect(new Set(STATUS_TRANSITIONS[s]).size).toBe(STATUS_TRANSITIONS[s].length); // لا تكرار أهداف
    }
  });

  it('cleanup-terminal-statuses: المحطات الأربع بالضبط — لا غير', () => {
    const terminals = CLEANUP_STATUSES.filter(isTerminalCleanupStatus).sort();
    expect(terminals).toEqual(['ACCEPTED', 'CANCELLED', 'FAILED', 'REJECTED']);
    for (const s of CLEANUP_STATUSES) {
      expect(isTerminalCleanupStatus(s)).toBe(STATUS_TRANSITIONS[s].length === 0);
    }
  });

  it('cleanup-status-guard: العضوية من جدول الانتقالات حصراً — لا حالة دخيلة تُقبل', () => {
    for (const s of CLEANUP_STATUSES) expect(isCleanupStatus(s)).toBe(true);
    expect(isCleanupStatus('completed')).toBe(false); // ليست من عالم التنظيف
    expect(isCleanupStatus('pending')).toBe(false); // الحالة حساسة لحالة الأحرف
    expect(isCleanupStatus('')).toBe(false);
    expect(isCleanupStatus(42)).toBe(false); // ليس سلسلة
    expect(isCleanupStatus(null)).toBe(false);
    expect(isCleanupStatus('__proto__')).toBe(false); // حارس الممتلكات الذاتية — لا تلوث نموذج أولي
  });
});

// ---------- مدققات الكيانات (FR-T5-005/006) ----------
describe('نموذج التنظيف: مدققات الكيانات', () => {
  const TS = '2026-11-09T10:00:00Z';

  it('validate-cleanup-job: كيان سليم يمر — والفاسد يُرفض بأكواد مصنَّفة', () => {
    const valid: CleanupJob = {
      id: 'cj_test-1', projectId: 'proj_1', pageId: 'pg_1', scope: 'page', status: 'PENDING',
      regions: [], intentId: null, maskDocumentId: null, candidateArtifactId: null,
      acceptedArtifactId: null, error: null,
      createdAt: TS, updatedAt: TS, startedAt: null, endedAt: null,
    };
    // ≥1 حالة صالحة — بالانتقال الشرعي أيضاً
    expect(validateCleanupJob(valid).ok).toBe(true);
    expect(validateCleanupJob(valid).issues).toEqual([]);
    expect(validateCleanupJob({ ...valid, status: 'READY' }, 'PENDING').ok).toBe(true);

    // سالب 1: حالة دخيلة
    const badStatus = validateCleanupJob({ ...valid, status: 'completed' });
    expect(badStatus.ok).toBe(false);
    expect(codes(badStatus)).toContain('STATUS_INVALID');
    expect(badStatus.issues).toContainEqual({ code: 'STATUS_INVALID', field: 'status' });

    // سالب 2: انتقال غير قانوني عبر prevStatus (PENDING → RUNNING)
    const badTransition = validateCleanupJob({ ...valid, status: 'RUNNING' }, 'PENDING');
    expect(badTransition.ok).toBe(false);
    expect(badTransition.issues).toContainEqual({ code: 'TRANSITION_ILLEGAL', field: 'status' });

    // سالب 3: نطاق 'region' بلا مناطق
    const badScope = validateCleanupJob({ ...valid, scope: 'region', regions: [] });
    expect(badScope.ok).toBe(false);
    expect(badScope.issues).toContainEqual({ code: 'REGIONS_EMPTY_FOR_SCOPE', field: 'regions' });
  });

  it('validate-mask-geometry: هندسة سليمة تمر — والمنحلة/الخارجة/الفضاء الخاطئ تُرفض', () => {
    // ≥1 حالة صالحة: مستطيل الـbbox (polygon=null) بفضاء page
    expect(validateMaskGeometry({
      bbox: { x: 1, y: 2, w: 10, h: 20 }, polygon: null,
      sourceWidth: 100, sourceHeight: 200, space: 'page',
    })).toEqual([]);
    // صالحة بمضلع فعلي + فرض فضاء page (خيار القناع المثابر)
    expect(validateMaskGeometry({
      bbox: { x: 5, y: 5, w: 45, h: 55 }, polygon: [[5, 5], [50, 5], [50, 60], [5, 60]],
      sourceWidth: 100, sourceHeight: 200, space: 'page',
    }, { enforcePageSpace: true })).toEqual([]);

    // سالب 1: مضلع منحل (رؤوس على استقامة واحدة — مساحة shoelace صفر)
    const degenerate = validateMaskGeometry({
      bbox: { x: 0, y: 0, w: 60, h: 10 }, polygon: [[0, 0], [30, 0], [60, 0]],
      sourceWidth: 100, sourceHeight: 200, space: 'page',
    });
    expect(degenerate).toContainEqual({ code: 'POLYGON_DEGENERATE', field: 'polygon' });

    // سالب 2: bbox خارج حدود المصدر (بلا سماحية eps)
    const oob = validateMaskGeometry({
      bbox: { x: 0, y: 0, w: 150, h: 10 }, polygon: null,
      sourceWidth: 100, sourceHeight: 200, space: 'page',
    });
    expect(oob).toContainEqual({ code: 'BBOX_OUT_OF_BOUNDS', field: 'bbox' });

    // سالب 3: فضاء غير 'page' مع enforcePageSpace (القناع المثابر يجب أن يكون بفضاء الصفحة)
    const wrongSpace = validateMaskGeometry({
      bbox: { x: 1, y: 1, w: 10, h: 10 }, polygon: null,
      sourceWidth: 100, sourceHeight: 200, space: 'image',
    }, { enforcePageSpace: true });
    expect(wrongSpace).toContainEqual({ code: 'PERSISTED_MASK_NOT_PAGE_SPACE', field: 'space' });
  });

  it('validate-artifact: مسار نسبي POSIX سليم يمر — وdata:/مطلق/اجتياز تُرفض بأكوادها', () => {
    const valid: Artifact = {
      id: 'cart_1', kind: 'clean', jobId: 'cj_1', regionId: null,
      path: 'assets/cleanup/candidates/cj_1/pg_1.png',
      width: 100, height: 200, mimeType: 'image/png',
      parentArtifactId: null, resultId: null, createdAt: TS,
    };
    expect(validateArtifact(valid).ok).toBe(true);
    expect(validateArtifact(valid).issues).toEqual([]);

    // سالب 1: مسار data: URI — أبداً base64 على القرص (FR-T5-005)
    const dataUri = validateArtifact({ ...valid, path: 'data:image/png;base64,iVBORw0KGgo=' });
    expect(dataUri.ok).toBe(false);
    expect(dataUri.issues).toContainEqual({ code: 'PATH_IS_DATA_URI', field: 'path' });

    // سالب 2: مسار مطلق
    const absolute = validateArtifact({ ...valid, path: '/etc/passwd.png' });
    expect(absolute.ok).toBe(false);
    expect(absolute.issues).toContainEqual({ code: 'PATH_NOT_RELATIVE_POSIX', field: 'path' });

    // سالب 3: اجتياز مجلدات
    const traversal = validateArtifact({ ...valid, path: 'assets/cleanup/../../secret.png' });
    expect(traversal.ok).toBe(false);
    expect(traversal.issues).toContainEqual({ code: 'PATH_TRAVERSAL', field: 'path' });
  });

  it('validate-inpainting-request: مفتاح تكرار بثلاثة مقاطع يمر — والناقص/الزائد يُرفض', () => {
    const valid: InpaintingRequestEntity = {
      id: 'creq_1', jobId: 'cj_1', intentId: null,
      imageVersion: { pageId: 'pg_1', lineage: 'original', version: 0, contentHash: 'aabbccdd', width: 100, height: 200 },
      maskAssetId: 'masset_1', method: 'cloud-inpainting',
      provider: { providerId: 'openai', model: 'gpt-image-2.5' },
      params: { prompt: 'remove text' }, estimatedCostUsd: 0.05,
      idempotencyKey: 'run_1:pg_1:-',
      requestedAt: TS, dispatchedAt: null,
    };
    expect(validateInpaintingRequestEntity(valid).ok).toBe(true);
    expect(validateInpaintingRequestEntity(valid).issues).toEqual([]);

    // سالب 1: مقطعان فقط (ليس `${runId}:${pageId}:${regionId|'-'}`)
    const twoSegments = validateInpaintingRequestEntity({ ...valid, idempotencyKey: 'run_1:pg_1' });
    expect(twoSegments.ok).toBe(false);
    expect(twoSegments.issues).toContainEqual({ code: 'IDEMPOTENCY_KEY_INVALID', field: 'idempotencyKey' });

    // سالب 2: أربعة مقاطع
    const fourSegments = validateInpaintingRequestEntity({ ...valid, idempotencyKey: 'run_1:pg_1:r1:extra' });
    expect(fourSegments.ok).toBe(false);
    expect(fourSegments.issues).toContainEqual({ code: 'IDEMPOTENCY_KEY_INVALID', field: 'idempotencyKey' });
  });

  it('validate-review: قرار وشدة سليمان يمران — والقرار/الشدة الدخيلة تُرفض', () => {
    const valid: Review = {
      id: 'crev_1', jobId: 'cj_1', artifactId: 'cart_1', decision: 'ACCEPTED', reviewer: 'user',
      issues: [{ kind: 'artifact', severity: 'warning', note: 'حواف خشنة' }],
      notes: null, reviewedAt: TS,
    };
    expect(validateReview(valid).ok).toBe(true);
    expect(validateReview(valid).issues).toEqual([]);

    // سالب 1: قرار ليس ACCEPTED/REJECTED
    const badDecision = validateReview({ ...valid, decision: 'MAYBE' });
    expect(badDecision.ok).toBe(false);
    expect(badDecision.issues).toContainEqual({ code: 'DECISION_INVALID', field: 'decision' });

    // سالب 2: شدة ليست info/warning/error
    const badSeverity = validateReview({
      ...valid, issues: [{ kind: 'artifact', severity: 'critical', note: null }],
    });
    expect(badSeverity.ok).toBe(false);
    expect(badSeverity.issues).toContainEqual({ code: 'SEVERITY_INVALID', field: 'severity' });
  });

  it('validate-cleanup-history-entry: أمر تنظيف سليم يمر — والصنف الدخيل/الطابع الكسري يُرفض', () => {
    const valid: CleanupHistoryEntry = {
      kind: 'cleanup:accept',
      payload: { jobId: 'cj_1', artifactId: 'cart_1' },
      inverse: { jobId: 'cj_1', previousAcceptedArtifactId: null },
      label: 'قبول التنظيف', actor: 'user', providerId: null, ts: 1731142800,
      id: 'h_1', projectId: 'proj_1', pageId: 'pg_1', revision: 1,
    };
    expect(validateCleanupHistoryEntry(valid).ok).toBe(true);
    expect(validateCleanupHistoryEntry(valid).issues).toEqual([]);

    // سالب 1: صنف أمر ليس من بادئة 'cleanup:' — ليس من كومة التنظيف (عقد structuredClone)
    const badKind = validateCleanupHistoryEntry({ ...valid, kind: 'layer:add' });
    expect(badKind.ok).toBe(false);
    expect(badKind.issues).toContainEqual({ code: 'NOT_CLONABLE', field: 'kind' });

    // سالب 2: طابع زمني غير صحيح (كسري)
    const badTs = validateCleanupHistoryEntry({ ...valid, ts: 1731142800.5 });
    expect(badTs.ok).toBe(false);
    expect(badTs.issues).toContainEqual({ code: 'TIMESTAMP_INVALID', field: 'ts' });
  });
});
