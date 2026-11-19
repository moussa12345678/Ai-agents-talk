// MemoryEngine — الذاكرة المعلَّمة (STAGE 06 · PHASE 15-16 · FR-T6-018/019/020).
// قانون L11: الذاكرة = إحصاء حتمي + تثبيتات صريحة؛ لا استنتاج LLM ولا «رؤية» من
// مستهلك سخرية — مشتقات قرارات وثائقية حصراً. المحرك لا يحدَّث قيوداً ولا يرقّي
// شيئاً تلقائياً (L5): هو استعلام حتمي فوق سجل append-only فقط، وصف القرار
// يُكتب داخل معاملة القبول/الرفض/التراجع نفسها (S6-R — لا مصنوع مقبول بلا صف سجل).
// صفر egress بَنْياً: لا استيراد الشبكة/بوابة/مزود إطلاقاً — قاعدة المشروع حصراً
// (FR-T6-020) فحذف المشروع يمحو الذاكرة مع الملف نفسه، والبيانات وصفية فقط
// (معرّفات/نتائج دون أي محتوى مستند).
import type Database from 'better-sqlite3';
import { newId } from '../../db/database';

/** عتبة الترقية الحتمية: N≥3 قبولات متسقة بعد آخر خفض (هستيريسيس إعادة الترقية). */
export const MEMORY_PROMOTION_STREAK = 3;

export const MEMORY_OUTCOMES = ['ACCEPTED', 'REJECTED', 'UNDO'] as const;
export type MemoryOutcome = (typeof MEMORY_OUTCOMES)[number];

export const MEMORY_PINS = ['prefer', 'avoid'] as const;
export type MemoryPin = (typeof MEMORY_PINS)[number];

export interface MemoryDecisionRow {
  id: string;
  family: string;
  engine: string;
  path: string;
  outcome: MemoryOutcome;
  refs: Record<string, string | boolean | null>;
  reviewer: string;
  createdAt: string;
}

export interface MemoryPinRow {
  id: string;
  family: string;
  engine: string;
  path: string;
  pin: MemoryPin;
  reason: string | null;
  pinnedBy: string;
  createdAt: string;
}

/** أساس كل تفضيل معروض — حرفياً (FR-T6-020): لا استنتاج، فقط عدّ واقعي. */
export interface MemoryBasis {
  decisionIds: string[];
  decisionCount: number;
  pins: number;
}

export interface MemoryPreference {
  family: string;
  engine: string;
  path: string;
  active: boolean;
  pinned: MemoryPin | null;
  accepts: number;
  rejects: number;
  undos: number;
  streak: number;
  basis: MemoryBasis;
}

interface MemoryDecisionRaw {
  id: string;
  family: string;
  engine: string;
  path: string;
  outcome: string;
  refs: string;
  reviewer: string;
  created_at: string;
}

interface MemoryPinRaw {
  id: string;
  family: string;
  engine: string;
  path: string;
  pin: string;
  reason: string | null;
  pinned_by: string;
  created_at: string;
}

export interface MemoryDecisionInput {
  family: string;
  engine: string;
  path: string;
  outcome: MemoryOutcome;
  refs: MemoryDecisionRow['refs'];
  reviewer: string;
  /** حقن حتمي للاختبارات فقط — مسارات الإنتاج تُسجل ساعة حية. */
  createdAt?: string;
}

export interface MemoryPinInput {
  family: string;
  engine: string;
  path: string;
  pin: MemoryPin;
  reason?: string | null;
  pinnedBy: string;
  /** حقن حتمي للاختبارات فقط. */
  createdAt?: string;
}

function requireKeyPart(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 200) {
    throw new Error(`MEMORY_INVALID:${field}`);
  }
  return value;
}

/** مفاتيح الاتحاد المغلق — رفض بصوت عالٍ لأي قيمة خارجها (لا اتحاد مفتوح). */
function requireEnum<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    throw new Error(`MEMORY_INVALID:${field}:${String(value)}`);
  }
  return value as T;
}

function mapDecision(row: MemoryDecisionRaw): MemoryDecisionRow {
  return {
    id: row.id,
    family: row.family,
    engine: row.engine,
    path: row.path,
    outcome: row.outcome as MemoryOutcome,
    refs: JSON.parse(row.refs) as MemoryDecisionRow['refs'],
    reviewer: row.reviewer,
    createdAt: row.created_at,
  };
}

function mapPin(row: MemoryPinRaw): MemoryPinRow {
  return {
    id: row.id,
    family: row.family,
    engine: row.engine,
    path: row.path,
    pin: row.pin as MemoryPin,
    reason: row.reason,
    pinnedBy: row.pinned_by,
    createdAt: row.created_at,
  };
}

/**
 * appendMemoryDecision — إدخال صف قرار ذاكرة (إدخال-فقط). حارس مغلق: يجب أن
 * يُستدعى داخل معاملة حاضرة (db.inTransaction) وإلا رفض بصوت عالٍ
 * MEMORY_TX_REQUIRED — صف الذاكرة يقتسم مصير معاملة القرار ذاتها
 * (FR-T6-018 »داخل معاملة القبول/الرفض/التراجع نفسها«) فتراجع قاعدة كامل
 * يتراجع بالسجل معها.
 */
export function appendMemoryDecision(
  db: Database.Database,
  input: MemoryDecisionInput,
): MemoryDecisionRow {
  if (!db.inTransaction) throw new Error('MEMORY_TX_REQUIRED:appendMemoryDecision');
  const family = requireKeyPart(input.family, 'family');
  const engine = requireKeyPart(input.engine, 'engine');
  const path = requireKeyPart(input.path, 'path');
  const outcome = requireEnum(input.outcome, MEMORY_OUTCOMES, 'outcome');
  if (typeof input.reviewer !== 'string' || input.reviewer.length === 0) {
    throw new Error('MEMORY_INVALID:reviewer');
  }
  const row: MemoryDecisionRow = {
    id: newId('memdec'),
    family,
    engine,
    path,
    outcome,
    refs: input.refs ?? {},
    reviewer: input.reviewer,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO memory_decisions (id, family, engine, path, outcome, refs, reviewer, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    row.id, row.family, row.engine, row.path, row.outcome,
    JSON.stringify(row.refs), row.reviewer, row.createdAt,
  );
  return row;
}

/**
 * pinMemoryPreference — تثبيت صريح (append-only؛ الأحدث يفوز على القديم وأي
 * إحصاء: FR-T6-019».تثبيت يغلب الإحصاء«). بنفس الحارس المغلق لصف الذاكرة.
 */
export function pinMemoryPreference(
  db: Database.Database,
  input: MemoryPinInput,
): MemoryPinRow {
  if (!db.inTransaction) throw new Error('MEMORY_TX_REQUIRED:pinMemoryPreference');
  const family = requireKeyPart(input.family, 'family');
  const engine = requireKeyPart(input.engine, 'engine');
  const path = requireKeyPart(input.path, 'path');
  const pin = requireEnum(input.pin, MEMORY_PINS, 'pin');
  if (typeof input.pinnedBy !== 'string' || input.pinnedBy.length === 0) {
    throw new Error('MEMORY_INVALID:pinnedBy');
  }
  const row: MemoryPinRow = {
    id: newId('mempin'),
    family,
    engine,
    path,
    pin,
    reason: input.reason ?? null,
    pinnedBy: input.pinnedBy,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO memory_pins (id, family, engine, path, pin, reason, pinned_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(row.id, row.family, row.engine, row.path, row.pin, row.reason, row.pinnedBy, row.createdAt);
  return row;
}

/** سجل قرار واحد للقراءة المباشرة (تدقيق FR-T6-018 — القبول⇒الرفض⇒التراجع). */
export function readMemoryDecisions(
  db: Database.Database,
  family?: string,
): MemoryDecisionRow[] {
  const rows = (
    family === undefined
      ? db.prepare(
          `SELECT * FROM memory_decisions ORDER BY created_at ASC, id ASC`,
        ).all()
      : db.prepare(
          `SELECT * FROM memory_decisions WHERE family = ? ORDER BY created_at ASC, id ASC`,
        ).all(family)
  ) as MemoryDecisionRaw[];
  return rows.map(mapDecision);
}

/**
 * deriveMemoryPreferences — الإحصاء الحتمي (FR-T6-019): ترتيب الأحداث
 * (created_at, id) حرفياً؛ عدّاد تسلسل قبول متتالٍ؛ السلبيتان (الرفض/التراجع)
 * تخفضان فوراً وترجعان العدّاد — التناقض الواحد يخفض نشطاً فوراً وإعادة
 * الترقية تتطلب تسلسلاً كاملاً من جديد (هستيريسيس). التثبيت الأحدث يغلب
 * الإحصاء كله (prefer ⇒ نشط دوماً، avoid ⇒ خامل دوماً).
 */
export function deriveMemoryPreferences(
  db: Database.Database,
  family?: string,
): MemoryPreference[] {
  const decisions = readMemoryDecisions(db, family);
  const pinRows = (
    family === undefined
      ? db.prepare(
          `SELECT * FROM memory_pins ORDER BY created_at ASC, id ASC`,
        ).all()
      : db.prepare(
          `SELECT * FROM memory_pins WHERE family = ? ORDER BY created_at ASC, id ASC`,
        ).all(family)
  ) as MemoryPinRaw[];

  // المفاتيح حسب أول ظهور (Map — ترتيب إدراج)؛ الترتيب الزمني العالمي المقيد
  // بمفاتيح الكتلف الواحد يطابق ترتيبها الخاص حتمياً.
  const grouped = new Map<string, MemoryPreference>();
  for (const row of decisions) {
    const rowKey = `${row.family}\u0000${row.engine}\u0000${row.path}`;
    let current = grouped.get(rowKey);
    if (!current) {
      current = {
        family: row.family, engine: row.engine, path: row.path,
        active: false, pinned: null,
        accepts: 0, rejects: 0, undos: 0, streak: 0,
        basis: { decisionIds: [], decisionCount: 0, pins: 0 },
      };
      grouped.set(rowKey, current);
    }
    current.basis.decisionIds.push(row.id);
    current.basis.decisionCount += 1;
    if (row.outcome === 'ACCEPTED') {
      current.accepts += 1;
      current.streak += 1;
    } else {
      if (row.outcome === 'REJECTED') current.rejects += 1;
      else current.undos += 1;
      current.streak = 0;
    }
  }
  const prefs: MemoryPreference[] = [...grouped.values()];
  // الحتمية الأساسية (بلا تثبيتات): تثبيت prefer ⇒ نشط دوماً؛ بعده حصرا تسلسل
  // متتالٍ ≥ 3 بعد آخر خفض. تُعاد الترقية تتطلب التسلسل كامل من جديد (هستيريسيس).
  for (const p of prefs) {
    p.active = p.streak >= MEMORY_PROMOTION_STREAK;
  }

  for (const pinRow of pinRows.map(mapPin)) {
    const target = prefs.find(
      (p) => p.family === pinRow.family && p.engine === pinRow.engine && p.path === pinRow.path,
    );
    if (!target) continue;
    target.pinned = pinRow.pin;
    target.basis.pins += 1;
    target.active = pinRow.pin === 'prefer';
  }
  return prefs;
}

/**
 * rankPaths — ترتيب التفضيلات داخل عائلة (FR-T6-019»:الإحصاء يغطي ترتيب
 * المسارات«): تثبيت prefer أولاً ⇒ نشط ⇒ قبولات نازلة ⇒ رفضات صاعدة ⇒
 * المفتاح حرفياً (family/engine/path تصاعدياً). حتمي كلياً بلا مصدر عشوائي.
 */
export function rankPaths(
  db: Database.Database,
  family: string,
): Array<MemoryPreference & { rank: number }> {
  const prefs = deriveMemoryPreferences(db, family);
  prefs.sort((a, b) => {
    const aPrefer = a.pinned === 'prefer';
    const bPrefer = b.pinned === 'prefer';
    if (aPrefer !== bPrefer) return aPrefer ? -1 : 1;
    const aAvoid = a.pinned === 'avoid';
    const bAvoid = b.pinned === 'avoid';
    if (aAvoid !== bAvoid) return bAvoid ? -1 : 1;
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (a.accepts !== b.accepts) return b.accepts - a.accepts;
    if (a.rejects !== b.rejects) return a.rejects - b.rejects;
    const ka = `${a.family}\u0000${a.engine}\u0000${a.path}`;
    const kb = `${b.family}\u0000${b.engine}\u0000${b.path}`;
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  return prefs.map((p, i) => ({ ...p, rank: i }));
}
