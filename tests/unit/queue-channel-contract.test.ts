// STAGE 06 · PHASE 07 — شهود عقد قناتي الطابور (FR-T6-011 · صف المصفوفة 15)
// مرآة حرفية لبطارية cleanup-channel-contract: رفض مصنَّف بأربعة حقول لا خامس
// لها قبل أي خدمة؛ الحدود تُستورد من العقد (لا أرقام مثبتة)؛ حدّ الحد مقبول.
import { describe, it, expect } from 'vitest';
import {
  validateQueueListRequest,
  validateQueueDecideRequest,
  MAX_QUEUE_LIMIT,
  MIN_QUEUE_LIMIT,
  type QueueRefusal,
} from '../../src/shared/contracts/queueChannels';

function refusal<T extends { ok: boolean }>(res: T): asserts res is T & QueueRefusal {
  if (res.ok) throw new Error('expected refusal');
}
function happy(res: { ok: boolean }): void {
  expect(res.ok).toBe(true);
}

describe('عقد queue:list — محقق مصنَّف قبل أي خدمة', () => {
  it('happy: مشروع صالح بلا حد ⇒ الافتراضي 200', () => {
    const r = validateQueueListRequest({ projectId: 'p-abc_1' });
    happy(r);
    expect(r.ok && r.limit).toBe(200);
    expect(r.ok && r.projectId).toBe('p-abc_1');
  });

  it('happy-boundary: الحد = الحدان الأدنى والأقصى مقبولان', () => {
    happy(validateQueueListRequest({ projectId: 'p1', limit: MIN_QUEUE_LIMIT }));
    happy(validateQueueListRequest({ projectId: 'p1', limit: MAX_QUEUE_LIMIT }));
  });

  it('not-an-object: null/مصفوفة/نص/عدد ⇒ NOT_AN_OBJECT@req', () => {
    for (const bad of [null, [], 'x', 5]) {
      const r = validateQueueListRequest(bad);
      refusal(r);
      expect(r.code).toBe('NOT_AN_OBJECT');
      expect(r.field).toBe('req');
    }
  });

  it('projectId ليس نصاً ⇒ NOT_A_STRING@projectId', () => {
    const r = validateQueueListRequest({ projectId: 7 });
    refusal(r);
    expect(r.code).toBe('NOT_A_STRING');
    expect(r.field).toBe('projectId');
  });

  it('projectId شكل فاسد (طويل/رموز) ⇒ BAD_ID_SHAPE@projectId', () => {
    refusal(validateQueueListRequest({ projectId: 'x'.repeat(65) }));
    refusal(validateQueueListRequest({ projectId: 'has space' }));
  });

  it('limit ليس عدداً صحيحاً ⇒ NOT_AN_INT@limit', () => {
    refusal(validateQueueListRequest({ projectId: 'p1', limit: 'ten' }));
    refusal(validateQueueListRequest({ projectId: 'p1', limit: 1.5 }));
    refusal(validateQueueListRequest({ projectId: 'p1', limit: NaN }));
  });

  it('limit خارج النطاق (0 / الحد+1) ⇒ LIMIT_RANGE@limit', () => {
    const a = validateQueueListRequest({ projectId: 'p1', limit: 0 });
    refusal(a);
    expect(a.code).toBe('LIMIT_RANGE');
    const b = validateQueueListRequest({ projectId: 'p1', limit: MAX_QUEUE_LIMIT + 1 });
    refusal(b);
    expect(b.code).toBe('LIMIT_RANGE');
  });

  it('شكل الرفض أربعة حقول بالضبط مع detail نصي', () => {
    const r = validateQueueListRequest(null);
    refusal(r);
    expect(Object.keys(r).sort()).toEqual(['code', 'detail', 'field', 'ok']);
    expect(typeof r.detail).toBe('string');
  });
});

describe('عقد queue:decide — القرار بشري حصراً (L5)', () => {
  it('happy: بند صالح بقرار من الاتحاد المجمد', () => {
    const r = validateQueueDecideRequest({ projectId: 'p1', itemId: 'rq_xyz-1', decision: 'DISMISSED' });
    happy(r);
    expect(r.ok && r.decision).toBe('DISMISSED');
  });

  it('happy: القرار الآخر من الاتحاد', () => {
    happy(validateQueueDecideRequest({ projectId: 'p1', itemId: 'rq1', decision: 'DECIDED' }));
  });

  it('not-an-object ⇒ NOT_AN_OBJECT@req', () => {
    const r = validateQueueDecideRequest('nope');
    refusal(r);
    expect(r.code).toBe('NOT_AN_OBJECT');
  });

  it('قرار خارج الاتحاد ⇒ BAD_DECISION@decision', () => {
    for (const bad of ['OPEN', 'accept', 'REOPENED', '', null]) {
      const r = validateQueueDecideRequest({ projectId: 'p1', itemId: 'rq1', decision: bad });
      refusal(r);
      expect(r.code).toBe('BAD_DECISION');
      expect(r.field).toBe('decision');
    }
  });

  it('itemId ليس نصاً/شكل فاسد ⇒ NOT_A_STRING أو BAD_ID_SHAPE@itemId', () => {
    refusal(validateQueueDecideRequest({ projectId: 'p1', itemId: 9, decision: 'DECIDED' }));
    const r = validateQueueDecideRequest({ projectId: 'p1', itemId: 'id with spaces', decision: 'DECIDED' });
    refusal(r);
    expect(r.code).toBe('BAD_ID_SHAPE');
    expect(r.field).toBe('itemId');
  });

  it('projectId فاسد يرفض قبل فحص البقية (ترتيب الحقول ثابت)', () => {
    const r = validateQueueDecideRequest({ projectId: '', itemId: '', decision: 'X' });
    refusal(r);
    expect(r.field).toBe('projectId');
  });

  it('الاتحاد المجمد لا يقبل lowercase', () => {
    const r = validateQueueDecideRequest({ projectId: 'p1', itemId: 'rq1', decision: 'decided' });
    refusal(r);
    expect(r.code).toBe('BAD_DECISION');
  });
});
