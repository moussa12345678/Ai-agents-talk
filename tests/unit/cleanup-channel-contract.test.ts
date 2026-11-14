// ═══════════════════════════════════════════════════════════════════════════
// عقد قنوات عائلة التنظيف — جدار النار النقي (STAGE 05 · PHASE 16 · تحكيم 16-3)
// ═══════════════════════════════════════════════════════════════════════════
// شهادة وحدة لمدققات src/shared/contracts/cleanupChannels.ts العشرة النقية —
// المدقق يُستدعى قبل أي فتح قاعدة (نمط P07-F07: الرفض المصنَّف
// INVALID_INPUT:<code>@<field> قبل لمس أي خدمة). لكل مدقق: المسار السعيد
// ok:true بالشكل بالضبط (بلا حقول زائدة)، وكل رفض موثق بالشكل الحرفي
// {ok:false, code, field, detail} بأكواد العقد الحرفية:
//   • كائن-ness (null/عدد/نص/مصفوفة) ⇒ NOT_AN_OBJECT@req
//   • معرفات: غير نصي/فارغ ⇒ NOT_A_STRING، 129 حرفاً ⇒ TOO_LONG، نمط مرفوض ⇒
//     BAD_ID_SHAPE (غطاء ID_RE — وحدّ 128 حرفاً مقبول على الحد).
//   • مراجعة: BAD_DECISION/BAD_REVIEWER، سبب > 2000، ملاحظة > 2000، قضية
//     خارج اتحاد P05 العشرة ⇒ BAD_ISSUE_KIND، شدة مرفوضة ⇒ BAD_SEVERITY،
//     > 64 قضية ⇒ TOO_MANY (و64 على الحد مقبولة).
//   • إرسال: BAD_INTENT (manual-repair محذوف من اتحاد القناة حصراً)،
//     BAD_METHOD (manual كذلك)، قاعدة XOR لإزالة النص (كلاهما/لا شيء) ⇒
//     SCOPE_XOR، REGION_REQUIRED للفقاعات/الخلفية بلا منطقة، وسيلة > 4096
//     مسلسلة ⇒ TOO_LONG أو دائرية ⇒ NOT_SERIALIZABLE.
//   • قناع: BAD_KIND، عملية خارج الاتحاد التساعي ⇒ BAD_CHANGE، أنصاف أقطار
//     خارج 1..500 صحيحاً (0/501/1.5/1e10 — قانون P07: Number.isInteger(1e10)
//     ===true فالحد وحده يحرس)، نقاط غير محدودة ⇒ BAD_POINT، صندوق w<=0 ⇒
//     BAD_BOX، مضلع 2/257 رأساً ⇒ BAD_POLYGON، تسامح 101 ⇒ BAD_TOLERANCE،
//     restoreFrom=0 ⇒ BAD_RESTORE_FROM، فاعل ⇒ BAD_ACTOR.
//   • إصلاح: ops فارغة ⇒ EMPTY، عنصر غير كائن ⇒ NOT_AN_OBJECT، رقع > 32 ⇒
//     TOO_MANY، رقعة > MAX_PATCH_BASE64_CHARS ⇒ TOO_LARGE.
// كل الحدود تُقرأ من ثوابت العقد نفسه (لا أرقام مثبتة هنا) — عهد الشهادة.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import type { CleanupValidation } from '@shared/contracts/cleanupChannels';
import {
  MAX_IDS_LENGTH,
  MAX_ISSUES_PER_REVIEW,
  MAX_NOTE_CHARS,
  MAX_PATCHES_PER_REQUEST,
  MAX_PATCH_BASE64_CHARS,
  MAX_REASON_CHARS,
  MAX_REQUEST_META_CHARS,
  MAX_STROKES_PER_EDIT,
  validateCleanupCandidateImageRequest,
  validateCleanupPageStateRequest,
  validateCleanupReviewRequest,
  validateCleanupRunRequest,
  validateCleanupWorkingImageRequest,
  validateMaskCreateRequest,
  validateMaskDocumentTargetRequest,
  validateMaskEditRequest,
  validateRepairPreviewRequest,
  validateRepairRunRequest,
} from '@shared/contracts/cleanupChannels';

// ── أدوات الشهادة ────────────────────────────────────────────────────────────

const PID = 'proj:16';
const PAGE = 'page:1';

/** رفض بالشكل الحرفي بالضبط — ok:false وأربعة حقول لا خامس لها. */
function refusal(res: CleanupValidation, code: string, field: string): void {
  expect(res).toEqual({ ok: false, code, field, detail: expect.any(String) });
}

/** سعادة بالشكل بالضبط — ok:true وحده لا حقول زائدة. */
function happy(res: CleanupValidation): void {
  expect(res).toEqual({ ok: true });
}

/** معرف بطول الحد الأقصى بالضبط (128 حرفاً — أول حرف حرفي فالنمط يجيزه). */
const EDGE_ID = `a${'x'.repeat(MAX_IDS_LENGTH - 1)}`;

function brushStroke(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { tool: 'brush', points: [{ x: 4, y: 6 }, { x: 10, y: 12 }], radius: 4, ...overrides };
}

function strokeEdit(strokes: unknown, combine = 'merge'): Record<string, unknown> {
  return { change: 'stroke', params: { strokes, combine } };
}

function maskEditReq(edit: unknown, opts?: unknown): Record<string, unknown> {
  return { projectId: PID, documentId: 'mdoc:1', edit, ...(opts === undefined ? {} : { opts }) };
}

/** عملية إصلاح صحيحة بنيوياً (عمق الاتحاد موكول لعقد P15 داخل المحرك). */
const REPAIR_OP: Record<string, unknown> = {
  v: 1,
  tool: 'clone',
  params: { srcBox: { x: 0, y: 0, w: 8, h: 8 }, dstX: 4, dstY: 4 },
};

function repairReq(overrides: Record<string, unknown>): Record<string, unknown> {
  return { projectId: PID, pageId: PAGE, ops: [REPAIR_OP], ...overrides };
}

function reviewReq(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    projectId: PID,
    pageId: PAGE,
    artifactId: 'cand:1',
    decision: 'ACCEPTED',
    reviewer: 'user',
    ...overrides,
  };
}

function runReq(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    projectId: PID,
    pageId: PAGE,
    intent: 'text-removal',
    method: 'traditional',
    regionId: 'page:1:r1',
    ...overrides,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 1) cleanup:page-state
// ═══════════════════════════════════════════════════════════════════════════

describe('validateCleanupPageStateRequest — مدقق cleanup:page-state', () => {
  it('happy: مشروع وصفحة صالحان ⇒ ok:true بالضبط', () => {
    happy(validateCleanupPageStateRequest({ projectId: PID, pageId: PAGE }));
  });

  it('happy-boundary: معرف بطول 128 حرفاً (الحد الأقصى) مقبول', () => {
    happy(validateCleanupPageStateRequest({ projectId: EDGE_ID, pageId: EDGE_ID }));
  });

  it('not-an-object null ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateCleanupPageStateRequest(null), 'NOT_AN_OBJECT', 'req');
  });

  it('not-an-object مصفوفة ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateCleanupPageStateRequest([PID, PAGE]), 'NOT_AN_OBJECT', 'req');
  });

  it('projectId فارغ ⇒ NOT_A_STRING@projectId', () => {
    refusal(validateCleanupPageStateRequest({ projectId: '', pageId: PAGE }), 'NOT_A_STRING', 'projectId');
  });

  it('projectId عدد ⇒ NOT_A_STRING@projectId', () => {
    refusal(validateCleanupPageStateRequest({ projectId: 16, pageId: PAGE }), 'NOT_A_STRING', 'projectId');
  });

  it('projectId بطول 129 ⇒ TOO_LONG@projectId', () => {
    refusal(
      validateCleanupPageStateRequest({ projectId: `a${'x'.repeat(MAX_IDS_LENGTH)}`, pageId: PAGE }),
      'TOO_LONG',
      'projectId',
    );
  });

  it('pageId بنمط مرفوض (مسافة بادئة) ⇒ BAD_ID_SHAPE@pageId', () => {
    refusal(validateCleanupPageStateRequest({ projectId: PID, pageId: ' page1' }), 'BAD_ID_SHAPE', 'pageId');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2) cleanup:candidate-image
// ═══════════════════════════════════════════════════════════════════════════

describe('validateCleanupCandidateImageRequest — مدقق cleanup:candidate-image', () => {
  it('happy: الثلاثية الصالحة ⇒ ok:true بالضبط', () => {
    happy(validateCleanupCandidateImageRequest({ projectId: PID, pageId: PAGE, artifactId: 'cand:1' }));
  });

  it('not-an-object نص ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateCleanupCandidateImageRequest('cleanup'), 'NOT_AN_OBJECT', 'req');
  });

  it('not-an-object عدد ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateCleanupCandidateImageRequest(42), 'NOT_AN_OBJECT', 'req');
  });

  it('pageId بطول 129 ⇒ TOO_LONG@pageId', () => {
    refusal(
      validateCleanupCandidateImageRequest({ projectId: PID, pageId: `a${'x'.repeat(MAX_IDS_LENGTH)}`, artifactId: 'cand:1' }),
      'TOO_LONG',
      'pageId',
    );
  });

  it('artifactId فارغ ⇒ NOT_A_STRING@artifactId', () => {
    refusal(validateCleanupCandidateImageRequest({ projectId: PID, pageId: PAGE, artifactId: '' }), 'NOT_A_STRING', 'artifactId');
  });

  it('artifactId بنمط مرفوض (شرطة بادئة) ⇒ BAD_ID_SHAPE@artifactId', () => {
    refusal(validateCleanupCandidateImageRequest({ projectId: PID, pageId: PAGE, artifactId: '-cand' }), 'BAD_ID_SHAPE', 'artifactId');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3) cleanup:review
// ═══════════════════════════════════════════════════════════════════════════

describe('validateCleanupReviewRequest — مدقق cleanup:review', () => {
  it('happy: الحد الأدنى (بلا سبب/قضايا) ⇒ ok:true بالضبط', () => {
    happy(validateCleanupReviewRequest(reviewReq({})));
  });

  it('happy-boundary: سبب بطول 2000 و64 قضية (حدا العقد) ⇒ ok:true', () => {
    const issues = Array.from({ length: MAX_ISSUES_PER_REVIEW }, () => ({
      kind: 'artifact',
      severity: 'info',
      note: null,
    }));
    happy(validateCleanupReviewRequest(reviewReq({ reason: 'ر'.repeat(MAX_REASON_CHARS), issues })));
  });

  it('not-an-object undefined ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateCleanupReviewRequest(undefined), 'NOT_AN_OBJECT', 'req');
  });

  it('artifactId بطول 129 ⇒ TOO_LONG@artifactId', () => {
    refusal(validateCleanupReviewRequest(reviewReq({ artifactId: `a${'x'.repeat(MAX_IDS_LENGTH)}` })), 'TOO_LONG', 'artifactId');
  });

  it('decision ليست ACCEPTED/REJECTED ⇒ BAD_DECISION@decision', () => {
    refusal(validateCleanupReviewRequest(reviewReq({ decision: 'MAYBE' })), 'BAD_DECISION', 'decision');
  });

  it('reviewer ليس user/agent/editor ⇒ BAD_REVIEWER@reviewer', () => {
    refusal(validateCleanupReviewRequest(reviewReq({ reviewer: 'admin' })), 'BAD_REVIEWER', 'reviewer');
  });

  it('reason عدد ⇒ NOT_A_STRING@reason', () => {
    refusal(validateCleanupReviewRequest(reviewReq({ reason: 7 })), 'NOT_A_STRING', 'reason');
  });

  it('reason بطول 2001 ⇒ TOO_LONG@reason', () => {
    refusal(validateCleanupReviewRequest(reviewReq({ reason: 'x'.repeat(MAX_REASON_CHARS + 1) })), 'TOO_LONG', 'reason');
  });

  it('issues نص ⇒ NOT_AN_ARRAY@issues', () => {
    refusal(validateCleanupReviewRequest(reviewReq({ issues: 'قضايا' })), 'NOT_AN_ARRAY', 'issues');
  });

  it('issues عددها 65 ⇒ TOO_MANY@issues', () => {
    const issues = Array.from({ length: MAX_ISSUES_PER_REVIEW + 1 }, () => ({
      kind: 'artifact',
      severity: 'info',
      note: null,
    }));
    refusal(validateCleanupReviewRequest(reviewReq({ issues })), 'TOO_MANY', 'issues');
  });

  it('issues[0] نص ⇒ NOT_AN_OBJECT@issues[0]', () => {
    refusal(validateCleanupReviewRequest(reviewReq({ issues: ['oops'] })), 'NOT_AN_OBJECT', 'issues[0]');
  });

  it('issues[0].kind خارج اتحاد P05 العشرة ⇒ BAD_ISSUE_KIND@issues[0].kind', () => {
    refusal(
      validateCleanupReviewRequest(reviewReq({ issues: [{ kind: 'typo', severity: 'info', note: null }] })),
      'BAD_ISSUE_KIND',
      'issues[0].kind',
    );
  });

  it('issues[0].severity ليست info/warning/error ⇒ BAD_SEVERITY@issues[0].severity', () => {
    refusal(
      validateCleanupReviewRequest(reviewReq({ issues: [{ kind: 'artifact', severity: 'fatal', note: null }] })),
      'BAD_SEVERITY',
      'issues[0].severity',
    );
  });

  it('issues[0].note عدد ⇒ NOT_A_STRING@issues[0].note', () => {
    refusal(
      validateCleanupReviewRequest(reviewReq({ issues: [{ kind: 'artifact', severity: 'info', note: 3 }] })),
      'NOT_A_STRING',
      'issues[0].note',
    );
  });

  it('issues[0].note بطول 2001 ⇒ TOO_LONG@issues[0].note', () => {
    refusal(
      validateCleanupReviewRequest(reviewReq({ issues: [{ kind: 'artifact', severity: 'info', note: 'ن'.repeat(MAX_NOTE_CHARS + 1) }] })),
      'TOO_LONG',
      'issues[0].note',
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4) cleanup:run
// ═══════════════════════════════════════════════════════════════════════════

describe('validateCleanupRunRequest — مدقق cleanup:run', () => {
  it('happy: إزالة نص بمنطقة ⇒ ok:true بالضبط', () => {
    happy(validateCleanupRunRequest(runReq({})));
  });

  it('happy: إزالة نص بمستند قناع (وجه XOR الآخر) ⇒ ok:true', () => {
    happy(validateCleanupRunRequest(runReq({ regionId: null, maskDocumentId: 'mdoc:1' })));
  });

  it('happy: تنظيف فقاعات بمنطقة + مستند فوقها (المستند إضافة اختيارية) ⇒ ok:true', () => {
    happy(validateCleanupRunRequest(runReq({ intent: 'bubble-cleanup', maskDocumentId: 'mdoc:1' })));
  });

  it('happy: requestMeta داخل سقف 4096 مسلسلة ⇒ ok:true', () => {
    happy(validateCleanupRunRequest(runReq({ requestMeta: { source: 'phase-16', attempt: 1 } })));
  });

  it('not-an-object null ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateCleanupRunRequest(null), 'NOT_AN_OBJECT', 'req');
  });

  it('intent=manual-repair (محذوف من اتحاد القناة حصراً) ⇒ BAD_INTENT@intent', () => {
    refusal(validateCleanupRunRequest(runReq({ intent: 'manual-repair' })), 'BAD_INTENT', 'intent');
  });

  it('intent خارج الاتحاد ⇒ BAD_INTENT@intent', () => {
    refusal(validateCleanupRunRequest(runReq({ intent: 'magic-wand' })), 'BAD_INTENT', 'intent');
  });

  it('method=manual (محذوف حصراً) ⇒ BAD_METHOD@method', () => {
    refusal(validateCleanupRunRequest(runReq({ method: 'manual' })), 'BAD_METHOD', 'method');
  });

  it('method خارج الاتحاد ⇒ BAD_METHOD@method', () => {
    refusal(validateCleanupRunRequest(runReq({ method: 'teleport' })), 'BAD_METHOD', 'method');
  });

  it('text-removal بمنطقة ومستند معاً ⇒ SCOPE_XOR@regionId', () => {
    refusal(validateCleanupRunRequest(runReq({ maskDocumentId: 'mdoc:1' })), 'SCOPE_XOR', 'regionId');
  });

  it('text-removal بلا منطقة وبلا مستند ⇒ SCOPE_XOR@regionId', () => {
    refusal(validateCleanupRunRequest(runReq({ regionId: null })), 'SCOPE_XOR', 'regionId');
  });

  it('bubble-cleanup بلا منطقة ⇒ REGION_REQUIRED@regionId', () => {
    refusal(
      validateCleanupRunRequest(runReq({ intent: 'bubble-cleanup', regionId: null })),
      'REGION_REQUIRED',
      'regionId',
    );
  });

  it('background-restoration بلا منطقة ⇒ REGION_REQUIRED@regionId', () => {
    refusal(
      validateCleanupRunRequest(runReq({ intent: 'background-restoration', regionId: null })),
      'REGION_REQUIRED',
      'regionId',
    );
  });

  it('regionId بطول 129 ⇒ TOO_LONG@regionId', () => {
    refusal(validateCleanupRunRequest(runReq({ regionId: `a${'x'.repeat(MAX_IDS_LENGTH)}` })), 'TOO_LONG', 'regionId');
  });

  it('maskDocumentId بنمط مرفوض ⇒ BAD_ID_SHAPE@maskDocumentId', () => {
    refusal(
      validateCleanupRunRequest(runReq({ regionId: null, maskDocumentId: '!mdoc' })),
      'BAD_ID_SHAPE',
      'maskDocumentId',
    );
  });

  it('requestMeta نص ⇒ NOT_AN_OBJECT@requestMeta', () => {
    refusal(validateCleanupRunRequest(runReq({ requestMeta: 'meta' })), 'NOT_AN_OBJECT', 'requestMeta');
  });

  it('requestMeta دائرية (غير قابلة للتسلسل) ⇒ NOT_SERIALIZABLE@requestMeta', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    refusal(validateCleanupRunRequest(runReq({ requestMeta: circular })), 'NOT_SERIALIZABLE', 'requestMeta');
  });

  it('requestMeta مسلسلتها > 4096 ⇒ TOO_LONG@requestMeta', () => {
    refusal(
      validateCleanupRunRequest(runReq({ requestMeta: { blob: 'x'.repeat(MAX_REQUEST_META_CHARS) } })),
      'TOO_LONG',
      'requestMeta',
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 5) cleanup:working-image
// ═══════════════════════════════════════════════════════════════════════════

describe('validateCleanupWorkingImageRequest — مدقق cleanup:working-image', () => {
  it('happy: قراءة (بلا rebuild) ⇒ ok:true بالضبط', () => {
    happy(validateCleanupWorkingImageRequest({ projectId: PID, pageId: PAGE }));
  });

  it('happy: rebuild:true ⇒ ok:true', () => {
    happy(validateCleanupWorkingImageRequest({ projectId: PID, pageId: PAGE, rebuild: true }));
  });

  it('not-an-object مصفوفة ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateCleanupWorkingImageRequest([]), 'NOT_AN_OBJECT', 'req');
  });

  it('pageId فارغ ⇒ NOT_A_STRING@pageId', () => {
    refusal(validateCleanupWorkingImageRequest({ projectId: PID, pageId: '' }), 'NOT_A_STRING', 'pageId');
  });

  it('rebuild نص ⇒ NOT_A_BOOLEAN@rebuild', () => {
    refusal(validateCleanupWorkingImageRequest({ projectId: PID, pageId: PAGE, rebuild: 'yes' }), 'NOT_A_BOOLEAN', 'rebuild');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 6) mask:create
// ═══════════════════════════════════════════════════════════════════════════

describe('validateMaskCreateRequest — مدقق mask:create', () => {
  it('happy: بمنطقة ⇒ ok:true بالضبط', () => {
    happy(validateMaskCreateRequest({ projectId: PID, pageId: PAGE, regionId: 'page:1:r1', kind: 'clean' }));
  });

  it('happy: بلا منطقة (غائبة ولاغية) ⇒ ok:true', () => {
    happy(validateMaskCreateRequest({ projectId: PID, pageId: PAGE, kind: 'protect' }));
    happy(validateMaskCreateRequest({ projectId: PID, pageId: PAGE, regionId: null, kind: 'inpaint' }));
  });

  it('not-an-object عدد ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateMaskCreateRequest(16), 'NOT_AN_OBJECT', 'req');
  });

  it('regionId بطول 129 ⇒ TOO_LONG@regionId', () => {
    refusal(
      validateMaskCreateRequest({ projectId: PID, pageId: PAGE, regionId: `a${'x'.repeat(MAX_IDS_LENGTH)}`, kind: 'clean' }),
      'TOO_LONG',
      'regionId',
    );
  });

  it('regionId بنمط مرفوض ⇒ BAD_ID_SHAPE@regionId', () => {
    refusal(
      validateMaskCreateRequest({ projectId: PID, pageId: PAGE, regionId: '!r1', kind: 'clean' }),
      'BAD_ID_SHAPE',
      'regionId',
    );
  });

  it('kind خارج clean/repair/inpaint/protect ⇒ BAD_KIND@kind', () => {
    refusal(validateMaskCreateRequest({ projectId: PID, pageId: PAGE, kind: 'magic' }), 'BAD_KIND', 'kind');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 7) mask:edit
// ═══════════════════════════════════════════════════════════════════════════

describe('validateMaskEditRequest — مدقق mask:edit', () => {
  it('happy: ضربة فرشاة بدمج merge ⇒ ok:true بالضبط', () => {
    happy(validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke()]))));
  });

  it('happy: محو (erase) ⇒ ok:true', () => {
    happy(validateMaskEditRequest(maskEditReq({ change: 'erase', params: { strokes: [brushStroke()] } })));
  });

  it('happy: انعكاس (invert) بلا وسائط ⇒ ok:true', () => {
    happy(validateMaskEditRequest(maskEditReq({ change: 'invert', params: {} })));
  });

  it('happy: دمج مستند آخر ⇒ ok:true', () => {
    happy(validateMaskEditRequest(maskEditReq({ change: 'merge', params: { sourceDocumentId: 'mdoc:2' } })));
  });

  it('happy-boundary: تمدد بنصف قطر 500 (حد العقد) ⇒ ok:true', () => {
    happy(validateMaskEditRequest(maskEditReq({ change: 'expand', params: { radius: 500 } })));
  });

  it('happy: استعادة الإصدار 1 ⇒ ok:true', () => {
    happy(validateMaskEditRequest(maskEditReq({ change: 'restore', params: { restoreFrom: 1 } })));
  });

  it('happy: خيارات كاملة (فاعل/حماية/تجاوز/مبرر) ⇒ ok:true', () => {
    happy(
      validateMaskEditRequest(
        maskEditReq(strokeEdit([brushStroke()]), {
          actor: 'agent',
          protectDocumentId: 'mdoc:9',
          overrideLocked: true,
          rationale: 'تحرير وكيل موثق',
        }),
      ),
    );
  });

  it('not-an-object null ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateMaskEditRequest(null), 'NOT_AN_OBJECT', 'req');
  });

  it('documentId فارغ ⇒ NOT_A_STRING@documentId', () => {
    refusal(
      validateMaskEditRequest({ projectId: PID, documentId: '', edit: strokeEdit([brushStroke()]) }),
      'NOT_A_STRING',
      'documentId',
    );
  });

  it('edit نص ⇒ NOT_AN_OBJECT@edit', () => {
    refusal(validateMaskEditRequest(maskEditReq('stroke')), 'NOT_AN_OBJECT', 'edit');
  });

  it('change خارج الاتحاد التساعي ⇒ BAD_CHANGE@edit.change', () => {
    refusal(validateMaskEditRequest(maskEditReq({ change: 'teleport', params: {} })), 'BAD_CHANGE', 'edit.change');
  });

  it('stroke بلا params ⇒ NOT_AN_OBJECT@edit.params', () => {
    refusal(validateMaskEditRequest(maskEditReq({ change: 'stroke' })), 'NOT_AN_OBJECT', 'edit.params');
  });

  it('strokes نص ⇒ NOT_AN_ARRAY@edit.params.strokes', () => {
    refusal(validateMaskEditRequest(maskEditReq(strokeEdit('strokes'))), 'NOT_AN_ARRAY', 'edit.params.strokes');
  });

  it('strokes فارغة ⇒ EMPTY@edit.params.strokes', () => {
    refusal(validateMaskEditRequest(maskEditReq(strokeEdit([]))), 'EMPTY', 'edit.params.strokes');
  });

  it(`strokes عددها ${MAX_STROKES_PER_EDIT + 1} ⇒ TOO_MANY@edit.params.strokes`, () => {
    const strokes = Array.from({ length: MAX_STROKES_PER_EDIT + 1 }, () => brushStroke());
    refusal(validateMaskEditRequest(maskEditReq(strokeEdit(strokes))), 'TOO_MANY', 'edit.params.strokes');
  });

  it('strokes[0] نص ⇒ NOT_AN_OBJECT@edit.params.strokes[0]', () => {
    refusal(validateMaskEditRequest(maskEditReq(strokeEdit(['oops']))), 'NOT_AN_OBJECT', 'edit.params.strokes[0]');
  });

  it('أداة خارج الاتحاد ⇒ BAD_TOOL@edit.params.strokes[0].tool', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ tool: 'hammer' })]))),
      'BAD_TOOL',
      'edit.params.strokes[0].tool',
    );
  });

  it('radius=0 ⇒ BAD_RADIUS@edit.params.strokes[0].radius', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ radius: 0 })]))),
      'BAD_RADIUS',
      'edit.params.strokes[0].radius',
    );
  });

  it('radius=501 ⇒ BAD_RADIUS@edit.params.strokes[0].radius', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ radius: 501 })]))),
      'BAD_RADIUS',
      'edit.params.strokes[0].radius',
    );
  });

  it('radius=1.5 (غير صحيح) ⇒ BAD_RADIUS@edit.params.strokes[0].radius', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ radius: 1.5 })]))),
      'BAD_RADIUS',
      'edit.params.strokes[0].radius',
    );
  });

  it('radius=1e10 (عدد صحيح يحمله Number.isInteger — قانون P07: الحد وحده يحرس) ⇒ BAD_RADIUS', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ radius: 1e10 })]))),
      'BAD_RADIUS',
      'edit.params.strokes[0].radius',
    );
  });

  it('points نص ⇒ BAD_POINTS@edit.params.strokes[0].points', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ points: 'pts' })]))),
      'BAD_POINTS',
      'edit.params.strokes[0].points',
    );
  });

  it('points عددها 4097 ⇒ BAD_POINTS@edit.params.strokes[0].points', () => {
    const points = Array.from({ length: 4097 }, (_, i) => ({ x: i, y: 0 }));
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ points })]))),
      'BAD_POINTS',
      'edit.params.strokes[0].points',
    );
  });

  it('نقطة NaN ⇒ BAD_POINT@edit.params.strokes[0].points[0]', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ points: [{ x: Number.NaN, y: 0 }] })]))),
      'BAD_POINT',
      'edit.params.strokes[0].points[0]',
    );
  });

  it('نقطة لانهائية ⇒ BAD_POINT@edit.params.strokes[0].points[0]', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ points: [{ x: 0, y: Number.POSITIVE_INFINITY }] })]))),
      'BAD_POINT',
      'edit.params.strokes[0].points[0]',
    );
  });

  it('صندوق w=0 ⇒ BAD_BOX@edit.params.strokes[0].box', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ box: { x: 0, y: 0, w: 0, h: 4 } })]))),
      'BAD_BOX',
      'edit.params.strokes[0].box',
    );
  });

  it('صندوق h سالب ⇒ BAD_BOX@edit.params.strokes[0].box', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ box: { x: 0, y: 0, w: 4, h: -1 } })]))),
      'BAD_BOX',
      'edit.params.strokes[0].box',
    );
  });

  it('مضلع برأسين ⇒ BAD_POLYGON@edit.params.strokes[0].polygon', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ polygon: [[0, 0], [4, 0]] })]))),
      'BAD_POLYGON',
      'edit.params.strokes[0].polygon',
    );
  });

  it('مضلع بـ257 رأساً ⇒ BAD_POLYGON@edit.params.strokes[0].polygon', () => {
    const polygon = Array.from({ length: 257 }, (_, i) => [i, 0]);
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ polygon })]))),
      'BAD_POLYGON',
      'edit.params.strokes[0].polygon',
    );
  });

  it('رأس مضلع NaN ⇒ BAD_POLYGON_VERT@edit.params.strokes[0].polygon[0]', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ polygon: [[Number.NaN, 0], [1, 0], [0, 1]] })]))),
      'BAD_POLYGON_VERT',
      'edit.params.strokes[0].polygon[0]',
    );
  });

  it('بذرة لانهائية ⇒ BAD_SEED@edit.params.strokes[0].seed', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ seed: { x: Number.POSITIVE_INFINITY, y: 0 } })]))),
      'BAD_SEED',
      'edit.params.strokes[0].seed',
    );
  });

  it('تسامح 101 ⇒ BAD_TOLERANCE@edit.params.strokes[0].tolerance', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ tolerance: 101 })]))),
      'BAD_TOLERANCE',
      'edit.params.strokes[0].tolerance',
    );
  });

  it('تسامح 1.5 (غير صحيح) ⇒ BAD_TOLERANCE@edit.params.strokes[0].tolerance', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke({ tolerance: 1.5 })]))),
      'BAD_TOLERANCE',
      'edit.params.strokes[0].tolerance',
    );
  });

  it('combine خارج replace/merge/subtract ⇒ BAD_COMBINE@edit.params.combine', () => {
    refusal(validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke()], 'xor'))), 'BAD_COMBINE', 'edit.params.combine');
  });

  it('erase بضربات فارغة ⇒ EMPTY@edit.params.strokes', () => {
    refusal(
      validateMaskEditRequest(maskEditReq({ change: 'erase', params: { strokes: [] } })),
      'EMPTY',
      'edit.params.strokes',
    );
  });

  it('merge بمعرف مستند فارغ ⇒ NOT_A_STRING@edit.params.sourceDocumentId', () => {
    refusal(
      validateMaskEditRequest(maskEditReq({ change: 'merge', params: { sourceDocumentId: '' } })),
      'NOT_A_STRING',
      'edit.params.sourceDocumentId',
    );
  });

  it('expand بنصف قطر 0 ⇒ BAD_RADIUS@edit.params.radius', () => {
    refusal(validateMaskEditRequest(maskEditReq({ change: 'expand', params: { radius: 0 } })), 'BAD_RADIUS', 'edit.params.radius');
  });

  it('restore برقم إصدار 0 ⇒ BAD_RESTORE_FROM@edit.params.restoreFrom', () => {
    refusal(
      validateMaskEditRequest(maskEditReq({ change: 'restore', params: { restoreFrom: 0 } })),
      'BAD_RESTORE_FROM',
      'edit.params.restoreFrom',
    );
  });

  it('restore برقم إصدار غير صحيح ⇒ BAD_RESTORE_FROM@edit.params.restoreFrom', () => {
    refusal(
      validateMaskEditRequest(maskEditReq({ change: 'restore', params: { restoreFrom: 1.5 } })),
      'BAD_RESTORE_FROM',
      'edit.params.restoreFrom',
    );
  });

  it('opts نص ⇒ NOT_AN_OBJECT@opts', () => {
    refusal(validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke()]), 'opts')), 'NOT_AN_OBJECT', 'opts');
  });

  it('opts.actor خارج user/agent ⇒ BAD_ACTOR@opts.actor', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke()]), { actor: 'robot' })),
      'BAD_ACTOR',
      'opts.actor',
    );
  });

  it('opts.protectDocumentId بنمط مرفوض ⇒ BAD_ID_SHAPE@opts.protectDocumentId', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke()]), { protectDocumentId: '!mdoc' })),
      'BAD_ID_SHAPE',
      'opts.protectDocumentId',
    );
  });

  it('opts.overrideLocked نص ⇒ NOT_A_BOOLEAN@opts.overrideLocked', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke()]), { overrideLocked: 'yes' })),
      'NOT_A_BOOLEAN',
      'opts.overrideLocked',
    );
  });

  it('opts.rationale عدد ⇒ NOT_A_STRING@opts.rationale', () => {
    refusal(
      validateMaskEditRequest(maskEditReq(strokeEdit([brushStroke()]), { rationale: 42 })),
      'NOT_A_STRING',
      'opts.rationale',
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 8) mask:preview / mask:state (هدف المستند)
// ═══════════════════════════════════════════════════════════════════════════

describe('validateMaskDocumentTargetRequest — مدقق هدف مستند القناع', () => {
  it('happy ⇒ ok:true بالضبط', () => {
    happy(validateMaskDocumentTargetRequest({ projectId: PID, documentId: 'mdoc:1' }));
  });

  it('not-an-object نص ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateMaskDocumentTargetRequest('mask'), 'NOT_AN_OBJECT', 'req');
  });

  it('projectId فارغ ⇒ NOT_A_STRING@projectId', () => {
    refusal(validateMaskDocumentTargetRequest({ projectId: '', documentId: 'mdoc:1' }), 'NOT_A_STRING', 'projectId');
  });

  it('documentId بطول 129 ⇒ TOO_LONG@documentId', () => {
    refusal(
      validateMaskDocumentTargetRequest({ projectId: PID, documentId: `a${'x'.repeat(MAX_IDS_LENGTH)}` }),
      'TOO_LONG',
      'documentId',
    );
  });

  it('documentId بنمط مرفوض ⇒ BAD_ID_SHAPE@documentId', () => {
    refusal(validateMaskDocumentTargetRequest({ projectId: PID, documentId: ' مdoc:1' }), 'BAD_ID_SHAPE', 'documentId');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 9) repair:preview
// ═══════════════════════════════════════════════════════════════════════════

describe('validateRepairPreviewRequest — مدقق repair:preview', () => {
  it('happy: عملية واحدة بلا رقع ⇒ ok:true بالضبط', () => {
    happy(validateRepairPreviewRequest(repairReq({})));
  });

  it(`happy-boundary: ${MAX_PATCHES_PER_REQUEST} رقعة (حد العقد) ⇒ ok:true`, () => {
    const patchAssets = Array.from({ length: MAX_PATCHES_PER_REQUEST }, () => ({
      patchAssetId: 'patch:1',
      pngBase64: 'iVBORw0KGgo',
    }));
    happy(validateRepairPreviewRequest(repairReq({ patchAssets })));
  });

  it('not-an-object null ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateRepairPreviewRequest(null), 'NOT_AN_OBJECT', 'req');
  });

  it('pageId بطول 129 ⇒ TOO_LONG@pageId', () => {
    refusal(validateRepairPreviewRequest(repairReq({ pageId: `a${'x'.repeat(MAX_IDS_LENGTH)}` })), 'TOO_LONG', 'pageId');
  });

  it('ops نص ⇒ NOT_AN_ARRAY@ops', () => {
    refusal(validateRepairPreviewRequest(repairReq({ ops: 'fill' })), 'NOT_AN_ARRAY', 'ops');
  });

  it('ops فارغة ⇒ EMPTY@ops', () => {
    refusal(validateRepairPreviewRequest(repairReq({ ops: [] })), 'EMPTY', 'ops');
  });

  it('ops[0] نص ⇒ NOT_AN_OBJECT@ops[0]', () => {
    refusal(validateRepairPreviewRequest(repairReq({ ops: ['fill'] })), 'NOT_AN_OBJECT', 'ops[0]');
  });

  it(`ops عددها ${MAX_STROKES_PER_EDIT + 1} ⇒ TOO_MANY@ops`, () => {
    const ops = Array.from({ length: MAX_STROKES_PER_EDIT + 1 }, () => ({ v: 1 }));
    refusal(validateRepairPreviewRequest(repairReq({ ops })), 'TOO_MANY', 'ops');
  });

  it('patchAssets نص ⇒ NOT_AN_ARRAY@patchAssets', () => {
    refusal(validateRepairPreviewRequest(repairReq({ patchAssets: 'patches' })), 'NOT_AN_ARRAY', 'patchAssets');
  });

  it(`patchAssets عددها ${MAX_PATCHES_PER_REQUEST + 1} ⇒ TOO_MANY@patchAssets`, () => {
    const patchAssets = Array.from({ length: MAX_PATCHES_PER_REQUEST + 1 }, () => ({
      patchAssetId: 'patch:1',
      pngBase64: 'iVBORw0KGgo',
    }));
    refusal(validateRepairPreviewRequest(repairReq({ patchAssets })), 'TOO_MANY', 'patchAssets');
  });

  it('patchAssets[0] نص ⇒ NOT_AN_OBJECT@patchAssets[0]', () => {
    refusal(validateRepairPreviewRequest(repairReq({ patchAssets: ['patch'] })), 'NOT_AN_OBJECT', 'patchAssets[0]');
  });

  it('patchAssetId فارغ ⇒ NOT_A_STRING@patchAssets[0].patchAssetId', () => {
    refusal(
      validateRepairPreviewRequest(repairReq({ patchAssets: [{ patchAssetId: '', pngBase64: 'iVBORw0KGgo' }] })),
      'NOT_A_STRING',
      'patchAssets[0].patchAssetId',
    );
  });

  it('pngBase64 فارغة ⇒ NOT_A_STRING@patchAssets[0].pngBase64', () => {
    refusal(
      validateRepairPreviewRequest(repairReq({ patchAssets: [{ patchAssetId: 'patch:1', pngBase64: '' }] })),
      'NOT_A_STRING',
      'patchAssets[0].pngBase64',
    );
  });

  it(`pngBase64 أطول من MAX_PATCH_BASE64_CHARS ⇒ TOO_LARGE@patchAssets[0].pngBase64`, () => {
    refusal(
      validateRepairPreviewRequest(
        repairReq({ patchAssets: [{ patchAssetId: 'patch:1', pngBase64: 'A'.repeat(MAX_PATCH_BASE64_CHARS + 1) }] }),
      ),
      'TOO_LARGE',
      'patchAssets[0].pngBase64',
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 10) repair:run
// ═══════════════════════════════════════════════════════════════════════════

describe('validateRepairRunRequest — مدقق repair:run', () => {
  it('happy: منطقة + عملية + وسيلة ⇒ ok:true بالضبط', () => {
    happy(validateRepairRunRequest(repairReq({ regionId: 'page:1:r1', requestMeta: { tool: 'phase-16' } })));
  });

  it('not-an-object مصفوفة ⇒ NOT_AN_OBJECT@req', () => {
    refusal(validateRepairRunRequest([]), 'NOT_AN_OBJECT', 'req');
  });

  it('regionId بنمط مرفوض ⇒ BAD_ID_SHAPE@regionId', () => {
    refusal(validateRepairRunRequest(repairReq({ regionId: '!r1' })), 'BAD_ID_SHAPE', 'regionId');
  });

  it('ops فارغة ⇒ EMPTY@ops', () => {
    refusal(validateRepairRunRequest(repairReq({ regionId: 'page:1:r1', ops: [] })), 'EMPTY', 'ops');
  });

  it(`patchAssets عددها ${MAX_PATCHES_PER_REQUEST + 1} ⇒ TOO_MANY@patchAssets`, () => {
    const patchAssets = Array.from({ length: MAX_PATCHES_PER_REQUEST + 1 }, () => ({
      patchAssetId: 'patch:1',
      pngBase64: 'iVBORw0KGgo',
    }));
    refusal(validateRepairRunRequest(repairReq({ patchAssets })), 'TOO_MANY', 'patchAssets');
  });

  it('requestMeta مسلسلتها > 4096 ⇒ TOO_LONG@requestMeta', () => {
    refusal(
      validateRepairRunRequest(repairReq({ requestMeta: { blob: 'x'.repeat(MAX_REQUEST_META_CHARS) } })),
      'TOO_LONG',
      'requestMeta',
    );
  });

  it('requestMeta دائرية ⇒ NOT_SERIALIZABLE@requestMeta', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    refusal(validateRepairRunRequest(repairReq({ requestMeta: circular })), 'NOT_SERIALIZABLE', 'requestMeta');
  });
});
