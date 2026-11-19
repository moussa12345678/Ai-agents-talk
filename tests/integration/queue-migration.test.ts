// STAGE 06 · PHASE 07 — شاهد هجرة v7 (FR-T6-010 · تصحيح 06-0: v5 استُهلكت ففازة 05
// وv6 محجوزة لذاكرة FR-T6-018 — رقم الطابور v7). نمط cleanup-migration: قاعدة
// قديمة بالمخطط ناقصة جدول الطابور + ختم 5 ⇒ فتح ⇒ 7 + الجدول + البذرة سليمة
// + إعادة فتح وذنة؛ القاعدة الجديدة تختم 8 مباشرة؛ المستقبلية لا تُخفض أبداً.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { openProjectDb } from '../../src/main/db/database';
const PROJECT_SCHEMA = readFileSync(join(process.cwd(), 'src/main/db/schema.sql'), 'utf8');

function makeDbDir(): string {
  return mkdtempSync(join(tmpdir(), 'queue-mig-'));
}

function buildLegacyDb(file: string, version: number): void {
  const db = new Database(file);
  // المخطط الحالي ناقصاً جدول الطابور (محاكاة قاعدة ما قبل v7) — الجداول
  // الأخرى (cleanup مثلاً) تبقى بDROP انتقائي حرفياً كما في cleanup-migration
  db.exec(PROJECT_SCHEMA);
  db.exec(`DROP TABLE IF EXISTS review_queue; DROP INDEX IF EXISTS idx_review_queue_open_dedup; DROP INDEX IF EXISTS idx_review_queue_status;`);
  db.prepare(`INSERT INTO chapters (id, title, sort_order) VALUES ('ch-legacy', 'فصل قديم', 1)`).run();
  db.pragma(`user_version = ${version}`);
  db.close();
}

describe('هجرة v7 — طابور المراجعة الموحد (تصحيح 06-0)', () => {
  it('قاعدة v5 قديمة بلا الجدول ⇒ فتحها يرقّي إلى 8 (v7 الجدول + v8 فهرس العدّاد) وينشئ الجدول والبذرة سليمة', () => {
    const dir = makeDbDir();
    try {
      const file = join(dir, 'proj.db');
      buildLegacyDb(file, 5);
      const db = openProjectDb(file, PROJECT_SCHEMA);
      try {
        expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: v7 (الجدول) + v8 (فهرس العدّاد — P08);
        expect(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='review_queue'`).get()).toBeTruthy();
        expect(db.prepare(`SELECT title FROM chapters WHERE id='ch-legacy'`).get()).toEqual({ title: 'فصل قديم' });
        // الكتابة تعمل فوراً (الفهرس الفريد الجزئي حاضر)
        db.prepare(
          `INSERT INTO review_queue (id, family, page_id, region_id, reason_code, reason, status, attempts, created_at, updated_at)
           VALUES ('rq_t1', 'qc', '', '', 'OP_FAILED', 'سبب', 'OPEN', 0, '2026-11-18T00:00:00Z', '2026-11-18T00:00:00Z')`,
        ).run();
        expect((db.prepare(`SELECT COUNT(*) c FROM review_queue WHERE status='OPEN'`).get() as { c: number }).c).toBe(1);
      } finally {
        db.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('قاعدة جديدة ⇒ تختم 8 مباشرة والجدول حاضر', () => {
    const dir = makeDbDir();
    try {
      const db = openProjectDb(join(dir, 'fresh.db'), PROJECT_SCHEMA);
      try {
        expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: v7 (الجدول) + v8 (فهرس العدّاد — P08);
        expect(db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='review_queue'`).get()).toBeTruthy();
      } finally {
        db.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('إعادة الفتح وذنة: الفتح الثاني لا يكسر شيئاً (idempotent)', () => {
    const dir = makeDbDir();
    try {
      const file = join(dir, 'proj.db');
      buildLegacyDb(file, 5);
      const first = openProjectDb(file, PROJECT_SCHEMA);
      first.close();
      const second = openProjectDb(file, PROJECT_SCHEMA);
      try {
        expect(second.pragma('user_version', { simple: true })).toBe(9); // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: الجدول + فهرس العدّاد
        expect((second.prepare(`SELECT COUNT(*) c FROM review_queue`).get() as { c: number }).c).toBe(0);
      } finally {
        second.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('النسخة المستقبلية لا تُخفض أبداً (سابقة PL3-091)', () => {
    const dir = makeDbDir();
    try {
      const file = join(dir, 'future.db');
      buildLegacyDb(file, 99);
      const db = openProjectDb(file, PROJECT_SCHEMA);
      try {
        expect(db.pragma('user_version', { simple: true })).toBe(99);
      } finally {
        db.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
