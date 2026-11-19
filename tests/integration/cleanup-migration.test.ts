// هجرات قاعدة المشروع عبر السلسلة (آخرها v5) — STAGE 05 · PHASE 05 (FR-T5-005)
// محاكاة git-free لقواعد الإصدارات القديمة: تُبنى بتنفيذ PROJECT_SCHEMA الحالي ثم
// إسقاط جداول التنظيف الستة (الأبناء أولاً) + صف بذرة + ختم user_version — ثم الفتح
// عبر openProjectDb: المُشغّل يرقّي إلى آخر السلسلة (فازة 05: v5 — عمود المستوى
// في agent_decisions) ويعيد الجداول والبذرة سليمة والكتابة تعمل،
// وإعادة الفتح لا تفعل شيئاً (وذن). والنسخة المستقبلية (99) لا تُخفض أبداً (PL3-091).
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openProjectDb } from '@main/db/database';
import { PROJECT_SCHEMA } from '@main/db/schema';
import { insertCleanupJob, listCleanupJobs } from '@main/services/cleaning/cleanupStore';

const SIX_TABLES = [
  'cleanup_reviews',
  'cleanup_artifacts',
  'cleanup_jobs',
  'mask_versions',
  'mask_assets',
  'mask_documents',
] as const;

/** بناء قاعدة إصدار قديم: المخطط الكامل ثم إسقاط جداول التنظيف + صفحة بذرة + ختم النسخة */
function buildLegacyDb(file: string, version: number): void {
  const legacy = new Database(file);
  try {
    legacy.exec(PROJECT_SCHEMA);
    for (const table of SIX_TABLES) legacy.exec(`DROP TABLE ${table}`); // الأبناء أولاً
    legacy.exec(`INSERT INTO chapters (id, title, sort_order) VALUES ('ch1', 'فصل البذرة', 0)`);
    legacy.exec(
      `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode)
       VALUES ('pg_seed', 'ch1', 0, 'p001.png', 'originals/p001.png', 600, 900, 'aabbccdd1234', 'editing')`,
    );
    legacy.pragma(`user_version = ${version}`);
  } finally {
    legacy.close();
  }
}

function cleanupTableNames(db: Database.Database): string[] {
  const rows = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${SIX_TABLES.map(() => '?').join(',')})`,
    )
    .all(...SIX_TABLES) as Array<{ name: string }>;
  return rows.map((r) => r.name).sort();
}

describe('هجرات التنظيف: الترقية عبر user_version (آخر السلسلة)', () => {
  it('cleanup-migration-from-v2: قاعدة v2 (بلا جداول التنظيف) → فتح → آخر السلسلة + الجداول أعيدت + البذرة باقية + الكتابة تعمل + إعادة الفتح وذنة', () => {
    const root = mkdtempSync(join(tmpdir(), 'cleanup-mig-v2-'));
    const file = join(root, 'proj.db');
    buildLegacyDb(file, 2);

    const db = openProjectDb(file, PROJECT_SCHEMA);
    try {
      expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)
      expect(cleanupTableNames(db)).toEqual([...SIX_TABLES].sort());
      // صف البذرة سليم بعد الترقية
      const seed = db
        .prepare(`SELECT id, hash, width, height FROM pages WHERE id = 'pg_seed'`)
        .get() as { id: string; hash: string; width: number; height: number } | undefined;
      expect(seed?.id).toBe('pg_seed');
      expect(seed?.hash).toBe('aabbccdd1234');
      expect(seed?.width).toBe(600);
      expect(seed?.height).toBe(900);
      // الكتابة في جداول التنظيف تعمل بعد الهجرة — عبر المخزن نفسه
      const job = insertCleanupJob(db, {
        projectId: 'proj_mig',
        pageId: 'pg_seed',
        scope: 'page',
        regionIds: [],
        intent: 'text-removal',
        method: 'cloud-inpainting',
        imageHash: 'aabbccdd1234',
      });
      expect(job.status).toBe('PENDING');
    } finally {
      db.close();
    }

    // إعادة الفتح: لا تكرار هجرة — النسخة ثابتة والصفوف كما هي
    const again = openProjectDb(file, PROJECT_SCHEMA);
    try {
      expect(again.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)
      const jobs = (again.prepare(`SELECT COUNT(*) c FROM cleanup_jobs`).get() as { c: number }).c;
      expect(jobs).toBe(1);
      const pages = (again.prepare(`SELECT COUNT(*) c FROM pages`).get() as { c: number }).c;
      expect(pages).toBe(1);
      expect(listCleanupJobs(again, 'pg_seed', 'proj_mig')).toHaveLength(1);
    } finally {
      again.close();
    }
  });

  it('cleanup-migration-from-v1: المسار الأبعد (ختم 1) → يرقّي عبر السلسلة كلها إلى آخرها', () => {
    const root = mkdtempSync(join(tmpdir(), 'cleanup-mig-v1-'));
    const file = join(root, 'proj.db');
    buildLegacyDb(file, 1);

    const db = openProjectDb(file, PROJECT_SCHEMA);
    try {
      expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)
      expect(cleanupTableNames(db)).toEqual([...SIX_TABLES].sort());
      const seed = db.prepare(`SELECT id FROM pages WHERE id = 'pg_seed'`).get() as { id: string } | undefined;
      expect(seed?.id).toBe('pg_seed');
    } finally {
      db.close();
    }
  });

  it('cleanup-migration-fresh: ملف فارغ جديد → يختم آخر السلسلة مباشرة (لا حالة وسيطة)', () => {
    const root = mkdtempSync(join(tmpdir(), 'cleanup-mig-fresh-'));
    const file = join(root, 'fresh.db');
    writeFileSync(file, ''); // ملف فارغ — SQLite ينشئ من الصفر
    const db = openProjectDb(file, PROJECT_SCHEMA);
    try {
      expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)
      expect(cleanupTableNames(db)).toEqual([...SIX_TABLES].sort());
    } finally {
      db.close();
    }
  });

  it('cleanup-migration-future-version: قاعدة بختم مستقبلي 99 → تبقى 99 (PL3-091: لا تخفيض أبداً)', () => {
    const root = mkdtempSync(join(tmpdir(), 'cleanup-mig-future-'));
    const file = join(root, 'future.db');
    const stamp = new Database(file);
    try {
      stamp.exec(PROJECT_SCHEMA);
      stamp.pragma('user_version = 99');
    } finally {
      stamp.close();
    }
    const db = openProjectDb(file, PROJECT_SCHEMA);
    try {
      expect(db.pragma('user_version', { simple: true })).toBe(99);
    } finally {
      db.close();
    }
  });
});
