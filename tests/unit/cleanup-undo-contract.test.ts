// ═══════════════════════════════════════════════════════════════════════════
// عقد التراجع/الإعادة لعائلة التنظيف — STAGE 05 · PHASE 18 · FR-T5-013 (row 19)
// ============================================================================
// اختبار العقد النقي src/shared/cleaning/cleanupUndo.ts — يثبت **التحكيم 18-6**
// حرفياً: كومتا التراجع/الإعادة دالة نقية نقية في صفوف history وحدها، تُحسب
// بالمشي بترتيب الإدراج (rowid تصاعدياً — لا revision ولا ts) على أنواع
// المشي الثلاثة حصراً:
//   • 'cleanup:accept'      ⇒ push إلى كومة التراجع + مسح كومة الإعادة
//                            (عقد CommandStack: التنفيذ يبطل الفرع — D04fix).
//   • 'cleanup:undo-accept' ⇒ pop من كومة التراجع ⇒ push إلى كومة الإعادة.
//   • 'cleanup:redo-accept' ⇒ pop من كومة الإعادة ⇒ push إلى كومة التراجع.
// الحالات الوسيطة (بذور manual-repair وسواها) لا تدخل المشي حصراً، والصفوف
// التالفة (بلا artifactId قابل للاستخراج) تُتجاهل بلا رمي — السجل المصاب لا
// يمنع التراجع عن القبولات السليمة اللاحقة. نفس الصفوف ⇒ نفس الكومتين
// حرفياً (حتمية كاملة). هذا الملف صرف بلا قاعدة — المحرك
// (main/services/cleaning/cleanupUndo.ts) والاختبارات التكاملية كلها فوقه.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import {
  CLEANUP_UNDO_HISTORY_KINDS,
  deriveCleanupUndoState,
  undoEntryArtifactId,
} from '@shared/cleaning/cleanupUndo';
import type { CleanupHistoryEntry } from '@shared/cleaning/cleanupUndo';

// ── بذور الصفوف كما تكتبها المحركات الحية (مرايا حرفية للبذر الفعلي) ──

/** صف قبول كما يبذره runCompositionAccept: payload يحمل artifactId وinverse
 *  يحمل previousAcceptedArtifactId (السابق المُزاح وقت القبول — 18-4/2). */
function accept(artifactId: string, previousAcceptedArtifactId: string | null = null): CleanupHistoryEntry {
  return {
    kind: 'cleanup:accept',
    payload: { kind: 'cleanup:accept', jobId: `cj:${artifactId}`, artifactId, report: { bandPx: 1 } },
    inverse: { kind: 'cleanup:accept', jobId: `cj:${artifactId}`, previousAcceptedArtifactId },
  };
}

/** صف تراجع كما يبذره runCleanupUndo (18-4/3). */
function undo(artifactId: string, restoredArtifactId: string | null = null): CleanupHistoryEntry {
  return {
    kind: 'cleanup:undo-accept',
    payload: { kind: 'cleanup:undo-accept', artifactId, restoredArtifactId, role: 'clean' },
    inverse: { kind: 'cleanup:redo-accept', artifactId },
  };
}

/** صف إعادة كما يبذره runCleanupRedo (18-5). */
function redo(artifactId: string): CleanupHistoryEntry {
  return {
    kind: 'cleanup:redo-accept',
    payload: { kind: 'cleanup:redo-accept', artifactId, role: 'clean' },
    inverse: { kind: 'cleanup:undo-accept', artifactId },
  };
}

/** صف تالف: بلا artifactId في payload ولا في inverse (بذرة عتيقة مصابة). */
function corrupted(kind: string): CleanupHistoryEntry {
  return { kind, payload: { kind, jobId: 'cj:old' }, inverse: { kind, jobId: 'cj:old' } };
}

function deriveOf(...entries: CleanupHistoryEntry[]): { undoStack: string[]; redoStack: string[] } {
  return deriveCleanupUndoState(entries);
}

describe('عقد التراجع/الإعادة النقي · التحكيم 18-6 (FR-T5-013 · Phase 18)', () => {
  it('أنواع المشي مجمّدة حرفياً — ثلاثة حصراً بترتيبها الملزم', () => {
    expect(CLEANUP_UNDO_HISTORY_KINDS).toEqual([
      'cleanup:accept',
      'cleanup:undo-accept',
      'cleanup:redo-accept',
    ]);
  });

  it('قائمة فارغة ⇒ كومتان فارغتان', () => {
    expect(deriveOf()).toEqual({ undoStack: [], redoStack: [] });
  });

  it('قبول واحد ⇒ undo=[a] redo=[]', () => {
    expect(deriveOf(accept('a'))).toEqual({ undoStack: ['a'], redoStack: [] });
  });

  it('قبولان متتاليان ⇒ undo=[a,b] redo=[] (ترتيب الإدراج — القمة الأحدث)', () => {
    expect(deriveOf(accept('a'), accept('b'))).toEqual({ undoStack: ['a', 'b'], redoStack: [] });
  });

  it('قبول ثم تراجع ⇒ undo=[] redo=[a]', () => {
    expect(deriveOf(accept('a'), undo('a'))).toEqual({ undoStack: [], redoStack: ['a'] });
  });

  it('قبول/تراجع/إعادة ⇒ undo=[a] redo=[] (الإعادة تعيد الدفع للتراجع)', () => {
    expect(deriveOf(accept('a'), undo('a'), redo('a'))).toEqual({ undoStack: ['a'], redoStack: [] });
  });

  it('متعدد الخطوات: accept a, accept b, undo b, undo a ⇒ undo=[] redo=[b,a] — قمة الإعادة a (LIFO: أقرب تراجع يُعاد أولاً)', () => {
    // undo b يدفع b ثم undo a يدفع a فوقه — مصفوفة الإعادة بترتيب الدفع [b,a]
    // وقمتها (العنصر الأخير = هدف runCleanupRedo) هي a: عكس أقرب تراجع أولاً،
    // وهو ما يثبته الاختبار التالي (redo a قبل redo b يعيد الحالة بالترتيب).
    expect(deriveOf(accept('a'), accept('b'), undo('b'), undo('a'))).toEqual({
      undoStack: [],
      redoStack: ['b', 'a'],
    });
  });

  it('الدورة الكاملة: accept a, accept b, undo b, undo a, redo a, redo b ⇒ undo=[a,b] redo=[]', () => {
    expect(
      deriveOf(accept('a'), accept('b'), undo('b'), undo('a'), redo('a'), redo('b')),
    ).toEqual({ undoStack: ['a', 'b'], redoStack: [] });
  });

  it('قبول جديد يمحو فرع الإعادة (عقد CommandStack — D04fix): accept a, undo a, accept c ⇒ undo=[c] redo=[]', () => {
    expect(deriveOf(accept('a'), undo('a'), accept('c'))).toEqual({
      undoStack: ['c'],
      redoStack: [],
    });
  });

  it('الإعادة بعد محو الفرع: accept a, undo a, accept c, undo c, redo c ⇒ undo=[c] redo=[]', () => {
    // قبول c مسح إعادة a من الأساس (البند السابق) — فبعد undo c تكون كومة
    // الإعادة [c] وحدها (لا [a,c])، والإعادة تعيد c وحدها إلى كومة التراجع.
    expect(deriveOf(accept('a'), undo('a'), accept('c'), undo('c'), redo('c'))).toEqual({
      undoStack: ['c'],
      redoStack: [],
    });
  });

  it('الأنواع الدخيلة خارج المشي حصراً (18-6): manual-repair وtext:edit لا تؤثران إطلاقاً', () => {
    const stranger1: CleanupHistoryEntry = {
      kind: 'cleanup:manual-repair',
      payload: { kind: 'cleanup:manual-repair', artifactId: 'mr-1', opsApplied: 1 },
      inverse: { kind: 'cleanup:manual-repair', artifactId: 'mr-1' },
    };
    const stranger2: CleanupHistoryEntry = {
      kind: 'text:edit',
      payload: { kind: 'text:edit', blockId: 'tb-1' },
      inverse: { kind: 'text:edit', blockId: 'tb-1' },
    };
    expect(
      deriveOf(stranger1, accept('a'), stranger2, accept('b'), stranger1),
    ).toEqual({ undoStack: ['a', 'b'], redoStack: [] });
    // وحدها لا تنتج شيئاً
    expect(deriveOf(stranger1, stranger2)).toEqual({ undoStack: [], redoStack: [] });
  });

  it('الصفوف التالفة (بلا artifactId في payload ولا inverse) تُتجاهل بلا رمي ولا أثر', () => {
    // قبول تالف في الوسط لا يمنع التراجع عن القبولات السليمة (18-6: السجل
    // المصاب لا يمنع التراجع السليم) — ولا يرمي الاشتقاق أبداً.
    expect(() =>
      deriveOf(accept('a'), corrupted('cleanup:accept'), accept('b'), corrupted('cleanup:undo-accept')),
    ).not.toThrow();
    expect(
      deriveOf(accept('a'), corrupted('cleanup:accept'), accept('b'), corrupted('cleanup:undo-accept')),
    ).toEqual({ undoStack: ['a', 'b'], redoStack: [] });
    // كلها تالفة ⇒ كومتان فارغتان (لا انفجار)
    expect(
      deriveOf(corrupted('cleanup:accept'), corrupted('cleanup:redo-accept')),
    ).toEqual({ undoStack: [], redoStack: [] });
  });

  it('تراجع بمعرّف ≠ القمة الحالية يُتجاهل — الكومة لا تنغمس تحت القاع أبداً', () => {
    // undo z وقمة التراجع a ⇒ تجاهل تام
    expect(deriveOf(accept('a'), undo('z'))).toEqual({ undoStack: ['a'], redoStack: [] });
    // تراجع على كومة فارغة ⇒ تجاهل
    expect(deriveOf(undo('a'))).toEqual({ undoStack: [], redoStack: [] });
    // إعادة بمعرّف ≠ قمة الإعادة ⇒ تجاهل
    expect(deriveOf(accept('a'), undo('a'), redo('z'))).toEqual({ undoStack: [], redoStack: ['a'] });
    // إعادة على كومة إعادة فارغة ⇒ تجاهل (لا دفع أعمى)
    expect(deriveOf(accept('a'), undo('a'), redo('a'), redo('a'))).toEqual({
      undoStack: ['a'],
      redoStack: [],
    });
  });

  it('undoEntryArtifactId: payload يفوز، ثم inverse، وnull عند غيابهما أو عدم نصّيتهما', () => {
    // payload يفوز
    expect(
      undoEntryArtifactId({ kind: 'cleanup:accept', payload: { artifactId: 'p1' }, inverse: { artifactId: 'i1' } }),
    ).toBe('p1');
    // الاحتياط إلى inverse
    expect(
      undoEntryArtifactId({ kind: 'cleanup:undo-accept', payload: {}, inverse: { artifactId: 'i1' } }),
    ).toBe('i1');
    // كلاهما غائب ⇒ null
    expect(
      undoEntryArtifactId({ kind: 'cleanup:redo-accept', payload: {}, inverse: {} }),
    ).toBeNull();
    // غير نصّي ⇒ null (لا ائتمان لأي نوع)
    expect(
      undoEntryArtifactId({ kind: 'cleanup:accept', payload: { artifactId: 42 }, inverse: { artifactId: 7 } }),
    ).toBeNull();
    // سلسلة فارغة ⇒ كأنها غائبة: الاحتياط إلى inverse الصالح
    expect(
      undoEntryArtifactId({ kind: 'cleanup:accept', payload: { artifactId: '' }, inverse: { artifactId: 'i1' } }),
    ).toBe('i1');
    // سلسلة فارغة في الاثنين ⇒ null
    expect(
      undoEntryArtifactId({ kind: 'cleanup:accept', payload: { artifactId: '' }, inverse: { artifactId: '' } }),
    ).toBeNull();
  });

  it('حتمية كاملة: نفس الصفوف ⇒ نفس الكومتين حرفياً (اشتقاقان متتاليان)', () => {
    const entries = [
      accept('a'),
      corrupted('cleanup:accept'),
      accept('b'),
      undo('b'),
      redo('b'),
      undo('b'),
      undo('a'),
      accept('c'),
    ];
    const first = deriveCleanupUndoState(entries);
    const second = deriveCleanupUndoState(entries);
    expect(second).toEqual(first);
    expect(second.undoStack).toEqual(first.undoStack);
    expect(second.redoStack).toEqual(first.redoStack);
  });
});
