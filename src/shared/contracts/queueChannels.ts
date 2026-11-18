// ═══════════════════════════════════════════════════════════════════════════
// src/shared/contracts/queueChannels.ts — STAGE 06 · PHASE 07 (FR-T6-011)
// ═══════════════════════════════════════════════════════════════════════════
// عقد قناتي الطابور الموحد بنمط cleanupChannels حرفياً: نقية صفر اعتمادات
// تشغيلية؛ مدققات صرفة تُستدعى قبل أي فتح قاعدة (الرفض المصنَّف
// INVALID_INPUT:<code>@<field> قبل لمس أي خدمة — نمط P07-F07). الرندرر يبني
// الطلبات بهذه الأنواع وmain يستدعي المدقق نفسه — مصدر وحيد للتحقق الشكلي.
//
// قوانين ملزدة:
//   • اتحاد القرار مجمد: DECIDED | DISMISSED حصراً — القرار بشري ('user')
//     لا مساراً آلياً يغلق بنوداً خلسة (L5/FR-T6-015).
//   • كل حد رقمي صريح ومسمّى.
//   • مساحات آمنة IPC: لا أبعاد ولا بايتات عبر القناة — معرفات نصية فقط.
export const QUEUE_IPC = {
  queueList: 'queue:list',
  queueDecide: 'queue:decide',
} as const;

export type QueueChannelName = (typeof QUEUE_IPC)[keyof typeof QUEUE_IPC];

// ---- الحدود المجمدة (كل حد مسمّى — لا سحر أرقام) ----

/** حد القراءة الافتراضي والقصوي — مرآة listJobEvents [1,1000] بافتراضي 200 */
export const MAX_QUEUE_LIMIT = 200;
export const MIN_QUEUE_LIMIT = 1;
/** سقف نص السبب المخزَّن — مرآة MAX_REASON_CHARS في cleanupChannels */
export const MAX_QUEUE_REASON_CHARS = 2000;
/** سقف إسقاط AgentState.reviewQueue — البث لا يحمل الجدول كاملاً أبداً */
export const MAX_AGENT_QUEUE_PROJECTION = 50;

/** اتحاد القرار المجمد (OPEN→DECIDED/DISMISSED أحادي الاتجاه — لا REOPENED) */
export type QueueDecision = 'DECIDED' | 'DISMISSED';

/** بند الطابور كما يُقرأ عبر queue:list (أعمدة العرض — القرار لا يعيد البند) */
export interface QueueItemRecord {
  id: string;
  family: string;
  pageId: string;
  regionId: string;
  reasonCode: string;
  reason: string;
  status: string;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

/** شكل الرفض الموحد — أربعة حقول لا خامس لها (مرآة CleanupValidation) */
export interface QueueRefusal {
  ok: false;
  code: string;
  field: string;
  detail: string;
}

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

// ---- مدقق queue:list ----

export function validateQueueListRequest(
  req: unknown,
): { ok: true; projectId: string; limit: number } | QueueRefusal {
  if (typeof req !== 'object' || req === null || Array.isArray(req)) {
    return { ok: false, code: 'NOT_AN_OBJECT', field: 'req', detail: 'الطلب كائن لا مصفوفة ولا قيمة أولية' };
  }
  const r = req as { projectId?: unknown; limit?: unknown };
  if (typeof r.projectId !== 'string') {
    return { ok: false, code: 'NOT_A_STRING', field: 'projectId', detail: 'معرف المشروع نص إلزامي' };
  }
  if (!ID_RE.test(r.projectId)) {
    return { ok: false, code: 'BAD_ID_SHAPE', field: 'projectId', detail: `شكل المعرف فاسد: ${r.projectId.slice(0, 32)}` };
  }
  let limit = MAX_QUEUE_LIMIT;
  if (r.limit !== undefined) {
    if (typeof r.limit !== 'number' || !Number.isInteger(r.limit)) {
      return { ok: false, code: 'NOT_AN_INT', field: 'limit', detail: 'الحد عدد صحيح اختياري' };
    }
    if (r.limit < MIN_QUEUE_LIMIT || r.limit > MAX_QUEUE_LIMIT) {
      return {
        ok: false,
        code: 'LIMIT_RANGE',
        field: 'limit',
        detail: `الحد خارج النطاق [${MIN_QUEUE_LIMIT}, ${MAX_QUEUE_LIMIT}]: ${r.limit}`,
      };
    }
    limit = r.limit;
  }
  return { ok: true, projectId: r.projectId, limit };
}

// ---- مدقق queue:decide ----

export function validateQueueDecideRequest(
  req: unknown,
): { ok: true; projectId: string; itemId: string; decision: QueueDecision } | QueueRefusal {
  if (typeof req !== 'object' || req === null || Array.isArray(req)) {
    return { ok: false, code: 'NOT_AN_OBJECT', field: 'req', detail: 'الطلب كائن لا مصفوفة ولا قيمة أولية' };
  }
  const r = req as { projectId?: unknown; itemId?: unknown; decision?: unknown };
  if (typeof r.projectId !== 'string') {
    return { ok: false, code: 'NOT_A_STRING', field: 'projectId', detail: 'معرف المشروع نص إلزامي' };
  }
  if (!ID_RE.test(r.projectId)) {
    return { ok: false, code: 'BAD_ID_SHAPE', field: 'projectId', detail: `شكل المعرف فاسد: ${r.projectId.slice(0, 32)}` };
  }
  if (typeof r.itemId !== 'string') {
    return { ok: false, code: 'NOT_A_STRING', field: 'itemId', detail: 'معرف البند نص إلزامي' };
  }
  if (!ID_RE.test(r.itemId)) {
    return { ok: false, code: 'BAD_ID_SHAPE', field: 'itemId', detail: `شكل معرف البند فاسد: ${r.itemId.slice(0, 32)}` };
  }
  if (r.decision !== 'DECIDED' && r.decision !== 'DISMISSED') {
    return {
      ok: false,
      code: 'BAD_DECISION',
      field: 'decision',
      detail: `القرار من الاتحاد المجمد DECIDED|DISMISSED حصراً — القرار بشري (L5): ${String(r.decision).slice(0, 32)}`,
    };
  }
  return { ok: true, projectId: r.projectId, itemId: r.itemId, decision: r.decision };
}
