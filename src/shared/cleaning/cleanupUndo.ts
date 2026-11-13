// عقد التراجع/الإعادة لعائلة التنظيف — STAGE 05 · PHASE 18 · FR-T5-013 (row 19)
// ============================================================================
// عقد نقي صفر اعتمادات تشغيلية: كومة التراجع/الإعادة **دالة نقية في صفوف
// history وحدها** (تحكيم 18-6 — لا جدول جديد، لا عمود مؤشر، لا حالة خارج
// السجل؛ تعافٍ من الانهيار بلا حالة إضافية وحتمية كاملة). المحرك
// (main/services/cleaning/cleanupUndo.ts) والاختبارات كلها تستورد من هنا —
// هذا الملف هو المرجع الوحيد لقانون الاشتقاق.
//
// قانون المشي الملزم (تحكيم 18-6):
//   المشي بترتيب rowid تصاعدياً (ترتيب الإدراج — العمود الوحيد المضمون
//   الرتابة؛ revision غير صالح للترتيب لاختلاف قانوني الترقيم الموثّقين في
//   الشجرة، وts مختلط ISO/epoch بين البذور) على أنواع السجل الثلاثة حصراً:
//     • 'cleanup:accept'       ⇒ push إلى كومة التراجع + مسح كومة الإعادة
//                               (عقد CommandStack: التنفيذ يبطل الفرع — D04fix).
//     • 'cleanup:undo-accept'  ⇒ pop من كومة التراجع ⇒ push إلى كومة الإعادة.
//     • 'cleanup:redo-accept'  ⇒ pop من كومة الإعادة ⇒ push إلى كومة التراجع.
//   كل الأنواع الأخرى (بذور manual-repair وسواها) لا تدخل المشي حصراً.
// ============================================================================

// ---- اتحاد أكواد رفض التراجع/الإعادة (مغلق — لا كود خارج القائمة يُصدر أبداً) ----

/**
 * اتحاد أكواد رفض التراجع/الإعادة — الترتيب ترتيب البوابات في المحرك:
 */
export type CleanupUndoRedoRefusalCode =
  | 'PAGE_NOT_FOUND'            // (1) الصفحة مفقودة — لا سجل ولا أهداف
  | 'UNDO_EMPTY'                // (2) لا قبول قابل للعكس (الكومة فارغة)
  | 'UNDO_TARGET_NOT_LIVE'      // (3) دفاعي: هدف التراجع ليس مقبولاً حيّاً
  | 'UNDO_TARGET_STALE'         // (4) بصمة ملف الهدف على القرص ≠ المسجلة (تدويس)
  | 'REDO_EMPTY'                // (5) لا تراجع قابل للإعادة (الكومة فارغة)
  | 'REDO_TARGET_NOT_REVIEWABLE'// (6) هدف الإعادة لم يعد REVIEW_REQUIRED
  | 'REDO_TARGET_STALE';        // (7) بصمة/أبعاد هدف الإعادة تغيّرت بينهما

/** رفض تراجع/إعادة — كود مصنَّف + تفصيل نصي. */
export interface CleanupUndoRedoRefusal {
  code: CleanupUndoRedoRefusalCode;
  detail: string;
}

// ---- كيانات العقد ----

/** صف history كما يدخل الاشتقاق — المسقط الأدنى من صف القاعدة (بلا rowid
 *  الناقل: المنادى يمرر الصفوف مرتبة بترتيب الإدراج تصاعدياً حصراً). */
export interface CleanupHistoryEntry {
  kind: string;
  /** JSON.parse(inverse) لصف قبول: {kind, jobId, previousAcceptedArtifactId}. */
  payload: Record<string, unknown>;
  inverse: Record<string, unknown>;
}

/** حالة الكومتين المشتقة — نقية من الصفوف وحدها. */
export interface CleanupUndoState {
  /** أهداف التراجع بالترتيب (القمة = الأخير — عكس أقرب قبول). */
  undoStack: string[];
  /** أهداف الإعادة بالترتيب (القمة = الأخير — إعادة أقرب تراجع). */
  redoStack: string[];
}

/** أنواع السجل الداخلة في المشي حصراً (تحكيم 18-6). */
export const CLEANUP_UNDO_HISTORY_KINDS = [
  'cleanup:accept',
  'cleanup:undo-accept',
  'cleanup:redo-accept',
] as const;

/** استخراج artifactId من payload/inverse صف دخيل في المشي — null إن غاب. */
export function undoEntryArtifactId(entry: CleanupHistoryEntry): string | null {
  const fromPayload = entry.payload?.artifactId;
  if (typeof fromPayload === 'string' && fromPayload.length > 0) return fromPayload;
  const fromInverse = entry.inverse?.artifactId;
  if (typeof fromInverse === 'string' && fromInverse.length > 0) return fromInverse;
  return null;
}

/**
 * deriveCleanupUndoState — القلب النقي لقانون الاشتقاق (تحكيم 18-6).
 * المدخلات: صفوف history للصفحة (أنواع المشي حصراً) **بترتيب الإدراج
 * تصاعدياً**؛ المخرجات: الكومتان. دالة خالصة: نفس الصفوف ⇒ نفس الكومتين
 * حرفياً — تُختبر صرفة بلا قاعدة، والمحرك يستعملها قبل كل انتقال.
 *
 * صفوف قبول بلا artifactId قابل للاستخراج (بذور عتيقة تالفة) تُتجاهل
 * توثيقاً لا صمتاً: الاشتقاق لا يرمي أبداً — السجل التاريخي المصاب لا يمنع
 * التراجع عن القبولات السليمة اللاحقة.
 */
export function deriveCleanupUndoState(entries: readonly CleanupHistoryEntry[]): CleanupUndoState {
  const undoStack: string[] = [];
  const redoStack: string[] = [];
  for (const e of entries) {
    if (e.kind === 'cleanup:accept') {
      const id = undoEntryArtifactId(e);
      if (id === null) continue; // صف تالف موثّق التجاهل — لا رمي
      undoStack.push(id);
      redoStack.length = 0; // قبول جديد يمحو فرع الإعادة (عقد CommandStack)
      continue;
    }
    if (e.kind === 'cleanup:undo-accept') {
      const id = undoEntryArtifactId(e);
      if (id === null) continue;
      // pop التراجع: أقرب قبول غير معكوس؛ إن كان السجل مصاباً (تراجع بلا
      // قبول قبله) فالصف يُتجاهل — الكومة لا تنغمس تحت القاع أبداً.
      const top = undoStack[undoStack.length - 1];
      if (top === id) {
        undoStack.pop();
        redoStack.push(id);
      }
      continue;
    }
    if (e.kind === 'cleanup:redo-accept') {
      const id = undoEntryArtifactId(e);
      if (id === null) continue;
      const top = redoStack[redoStack.length - 1];
      if (top === id) {
        redoStack.pop();
        undoStack.push(id);
      }
      continue;
    }
    // كل الأنواع الأخرى: خارج المشي حصراً (تحكيم 18-6)
  }
  return { undoStack, redoStack };
}
