// STAGE 06 · PHASE 05 — FR-T6-015 · S6-N: هجرة v5 (عمود level في agent_decisions)
// + تطبيع القيم + افتراضي المشاريع الجديدة + ثابت الاتحاد.
// أنماط القبول: قاعدة جديدة (القاعدي يحمل العمود فتتخطى الهجرة بالشرط
// الوجودي) · قاعدة v4 قديمة (ALTER يضيف العمود) · فتح مزدوج (الختم لا
// يُعيد التنفيذ) · الصفوف القديمة تحمل '' لا مستوى مخترعاً.
import { describe, expect, it } from 'vitest';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { openProjectDb } from '@main/db/database';
import { PROJECT_SCHEMA } from '@main/db/schema';
import { AUTONOMY_LEVELS, normalizeAutonomyLevel, type AutonomyLevel } from '@shared/domain/types';
import { makeContext } from '../helpers/context';

/** قاعدة مشروع قديمة (v4 بلا عمود level) — تُبنى يدوياً: مخطط ناقص + ختم 4 */
function makeOldV4Db(file: string): void {
  mkdirSync(join(file, '..'), { recursive: true });
  // المخطط القديم: agent_decisions بلا عمود level (نص v4 حرفياً قبل الفازة 05)
  const OLD_SCHEMA = `
CREATE TABLE IF NOT EXISTS project_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS agent_decisions (
  id TEXT PRIMARY KEY,
  command TEXT NOT NULL,
  intent TEXT NOT NULL,
  scope TEXT NOT NULL,
  accepted INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
`;
  const db = new Database(file);
  db.exec(OLD_SCHEMA);
  db.prepare(
    `INSERT INTO agent_decisions (id, command, intent, scope, accepted, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run('dec_old', 'أمر قديم قبل الفازة', 'detect', 'chapter', 1, '2026-01-01T00:00:00.000Z');
  db.pragma('user_version = 4');
  db.close();
}

describe('STAGE 06 · PHASE 05 — هجرة v5: agent_decisions.level (FR-T6-015 · S6-N)', () => {
  it('قاعدة جديدة: القاعدي يحمل العمود والهجرة تُختم بلا ALTER (الشرط الوجودي) — والفتح المزدوج حتمي', () => {
    const dir = join(makeContext().root, 'fresh');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'zenith.db');
    const db = openProjectDb(file, PROJECT_SCHEMA);
    const v1 = db.pragma('user_version', { simple: true }) as number;
    const cols1 = (db.prepare(`PRAGMA table_info(agent_decisions)`).all() as { name: string }[]).map((c) => c.name);
    db.close();
    expect(v1).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // سلسلة الهجرات وصلت آخرها
    expect(cols1).toContain('level');
    // فتح ثانٍ: الختم يمنع إعادة التنفيذ (ALTER على عمود موجود كان سيرمي)
    const db2 = openProjectDb(file, PROJECT_SCHEMA);
    const v2 = db2.pragma('user_version', { simple: true }) as number;
    const cols2 = (db2.prepare(`PRAGMA table_info(agent_decisions)`).all() as { name: string }[]).map((c) => c.name);
    db2.close();
    expect(v2).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة);
    expect(cols2).toContain('level');
  });

  it('قاعدة v4 قديمة: الهجرة تضيف العمود — والصفوف القديمة تحمل \'\' (لا مستوى يُخترع بأثر رجعي)', () => {
    const root = makeContext().root;
    const file = join(root, 'old', 'zenith.db');
    makeOldV4Db(file);
    const db = openProjectDb(file, PROJECT_SCHEMA);
    try {
      expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة);
      const cols = (db.prepare(`PRAGMA table_info(agent_decisions)`).all() as { name: string }[]).map((c) => c.name);
      expect(cols).toContain('level');
      const old = db.prepare(`SELECT command, level FROM agent_decisions WHERE id = 'dec_old'`).get() as { command: string; level: string };
      expect(old.level).toBe(''); // أمين للتاريخ الموجود
      // والكتابة الجديدة بالعمود تعمل
      db.prepare(
        `INSERT INTO agent_decisions (id, command, intent, scope, accepted, level, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run('dec_new', 'أمر جديد', 'detect', 'chapter', 1, 'L2', new Date().toISOString());
      const nu = db.prepare(`SELECT level FROM agent_decisions WHERE id = 'dec_new'`).get() as { level: string };
      expect(nu.level).toBe('L2');
    } finally {
      db.close();
    }
  });

  it('فشل الهجرة يرمي مصنّفاً DB_MIGRATION_FAILED ويغلق الاتصال (لا مقبض متسرب — W15-D/م4)', () => {
    const root = makeContext().root;
    const file = join(root, 'bad', 'zenith.db');
    mkdirSync(join(root, 'bad'), { recursive: true });
    // قاعدة v4 قديمة بعمود LEVEL **بأحرف كبيرة**: مقارنة when حساسة لحالة
    // الأحرف في JS بينما أسماء أعمدة SQLite غير حساسة — الشرط يرى العمود
    // «مفقوداً» فينفّذ ALTER فيفشل ب«duplicate column name» (نفس مسبار
    // المدقق W15-D) — المسار الواقعي الوحيد لفشل هجرة اليوم
    const db = new Database(file);
    db.exec(`CREATE TABLE agent_decisions (id TEXT PRIMARY KEY, command TEXT, intent TEXT, scope TEXT, accepted INTEGER, created_at TEXT, LEVEL TEXT);`);
    db.pragma('user_version = 4');
    db.close();
    let threw: Error | null = null;
    try {
      openProjectDb(file, PROJECT_SCHEMA);
    } catch (e) {
      threw = e as Error;
    }
    expect(threw).toBeTruthy();
    expect(threw!.message).toMatch(/DB_MIGRATION_FAILED:/);
    expect(threw!.message).toContain('bad'); // اسم الملف في التصنيف
    expect(threw!.message).toMatch(/duplicate column/i); // السبب الأصلي عابر
    // الاتصال أُغلق فعلاً: كاتب ثانٍ يكتب الملف فوراً (لا قفل متسرب)
    const second = new Database(file);
    try {
      second.exec(`CREATE TABLE probe_closure (k TEXT);`);
      second.exec(`INSERT INTO probe_closure VALUES ('ok');`);
      expect((second.prepare(`SELECT k FROM probe_closure`).get() as { k: string }).k).toBe('ok');
    } finally {
      second.close();
    }
  });

  it('normalizeAutonomyLevel: الخمسة يمرون · القيم القديمة تسقط · كل مجهول/فارغ ⇒ L0 (فشل إلى التحفظ)', () => {
    for (const lv of AUTONOMY_LEVELS) expect(normalizeAutonomyLevel(lv)).toBe(lv);
    expect(normalizeAutonomyLevel('manual')).toBe('L0');
    expect(normalizeAutonomyLevel('ai-assisted')).toBe('L1');
    expect(normalizeAutonomyLevel('full-auto')).toBe('L3');
    expect(normalizeAutonomyLevel('banana')).toBe('L0');
    expect(normalizeAutonomyLevel('')).toBe('L0');
    expect(normalizeAutonomyLevel(undefined)).toBe('L0');
    expect(normalizeAutonomyLevel(null)).toBe('L0');
    expect(normalizeAutonomyLevel(42)).toBe('L0');
  });

  it('createProject يرث افتراضي المستوى من إعدادات التطبيق (الغائب ⇒ L0)', () => {
    // بلا صف autonomy في app_settings ⇒ L0
    const ctx1 = makeContext();
    const m1 = ctx1.projects.createProject('بلا افتراضي', 'editing');
    expect(m1.autonomy).toBe('L0');
    // افتراضي مضبوط L2 ⇒ المشروع الجديد يولد عليه
    const ctx2 = makeContext();
    ctx2.appDb.prepare(`INSERT INTO app_settings (key, value) VALUES ('autonomy', ?)`).run(JSON.stringify('L2'));
    const m2 = ctx2.projects.createProject('بافتراضي', 'editing');
    expect(m2.autonomy).toBe('L2');
    // وقيمة قديمة في الإعدادات تُطبَّع عند الإنشاء (full-auto ⇒ L3)
    const ctx3 = makeContext();
    ctx3.appDb.prepare(`INSERT INTO app_settings (key, value) VALUES ('autonomy', ?)`).run(JSON.stringify('full-auto'));
    const m3 = ctx3.projects.createProject('افتراضي قديم', 'editing');
    expect(m3.autonomy).toBe('L3');
  });

  it('ثابت الاتحاد المجمد: خمسة مستويات حصراً بترتيبها — لا اتساع صامت', () => {
    expect([...AUTONOMY_LEVELS]).toEqual(['L0', 'L1', 'L2', 'L3', 'L4']);
    const typeWitness: AutonomyLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4'];
    expect(typeWitness.every((v) => AUTONOMY_LEVELS.includes(v))).toBe(true);
  });

  it('مرآة مخططي schema.ts/schema.sql تحملان العمود الجديد بالبايت (عقد المرآة القائم)', async () => {
    const { readFileSync } = await import('node:fs');
    const ts = readFileSync(join(process.cwd(), 'src/main/db/schema.ts'), 'utf-8');
    const sql = readFileSync(join(process.cwd(), 'src/main/db/schema.sql'), 'utf-8');
    const block = 'CREATE TABLE IF NOT EXISTS agent_decisions (\n  id TEXT PRIMARY KEY,\n  command TEXT NOT NULL,\n  intent TEXT NOT NULL,\n  scope TEXT NOT NULL,\n  accepted INTEGER NOT NULL,\n  level TEXT NOT NULL DEFAULT \'\',\n  created_at TEXT NOT NULL\n);';
    expect(ts).toContain(block);
    expect(sql).toContain(block);
  });
});

describe('STAGE 06 · PHASE 05 — setAutonomy في خدمة المشاريع (سلوك القائمة)', () => {
  it('الكاتب يرفض خارج الاتحاد ويكتب داخله — وبدون تحريك updated_at (سياسة لا محتوى)', () => {
    const ctx = makeContext();
    const m = ctx.projects.createProject('مشروع', 'editing');
    const before = ctx.projects.getMeta(m.id)!.updatedAt;
    expect(() => ctx.projects.setAutonomy(m.id, 'L9' as never)).toThrow(/BAD_AUTONOMY_LEVEL/);
    const after = ctx.projects.setAutonomy(m.id, 'L4');
    expect(after.autonomy).toBe('L4');
    expect(ctx.projects.getMeta(m.id)!.updatedAt).toBe(before); // لا إعادة ترتيب قائمة المشاريع
  });
});
