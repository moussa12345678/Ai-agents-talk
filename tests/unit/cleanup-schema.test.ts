// مراجعة مخطط v3 للتنظيف — STAGE 05 · PHASE 05 (FR-T5-005/006)
// «مراجعة المخطط» كدليل قبول: تجميد قوائم أعمدة الجداول الستة بترتيبها الدقيق
// من schema.ts عبر PRAGMA table_info — أي انحراف لاحق (عمود زائد/ناقص/معاد ترتيبه)
// يُفشل الاختبار فوراً. ولا BLOB إطلاقاً (ملفات + مسارات + sha256 حصراً)، والفهرس
// الجزئي الفريد للمقبول الحيّ مفعّل في sqlite_master نفسه.
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openProjectDb } from '@main/db/database';
import { PROJECT_SCHEMA } from '@main/db/schema';

const CLEANUP_TABLES = [
  'mask_documents',
  'mask_assets',
  'mask_versions',
  'cleanup_jobs',
  'cleanup_artifacts',
  'cleanup_reviews',
] as const;

// القوائم المجمدة من src/main/db/schema.ts (v3) — بترتيب الأعمدة الدقيق
const EXPECTED_COLUMNS: Record<(typeof CLEANUP_TABLES)[number], readonly string[]> = {
  mask_documents: [
    'id', 'page_id', 'region_id', 'kind', 'image_hash', 'width', 'height',
    'current_version_id', 'created_at', 'updated_at',
  ],
  mask_assets: [
    'id', 'page_id', 'file_path', 'sha256', 'width', 'height', 'mime', 'bytes', 'created_at',
  ],
  mask_versions: [
    'id', 'document_id', 'version', 'asset_id', 'parent_version_id', 'source_image_hash',
    'source_width', 'source_height', 'strokes', 'painted_px', 'author', 'created_at',
  ],
  cleanup_jobs: [
    'id', 'page_id', 'scope', 'region_ids', 'intent', 'method', 'status', 'image_hash',
    'request', 'provider_id', 'provider_meta', 'cost_usd', 'error', 'created_at',
    'updated_at', 'started_at', 'ended_at',
  ],
  cleanup_artifacts: [
    'id', 'job_id', 'page_id', 'region_id', 'role', 'status', 'file_path', 'sha256',
    'width', 'height', 'mime', 'input_hash', 'mask_version_id', 'provider_id',
    'provider_meta', 'cost_usd', 'created_at', 'accepted_at', 'superseded_by',
  ],
  cleanup_reviews: [
    'id', 'artifact_id', 'decision', 'reason', 'issues', 'reviewer', 'reviewed_at',
  ],
};

interface ColumnInfo {
  name: string;
  type: string;
}

function columnsOf(db: Database.Database, table: string): ColumnInfo[] {
  return db.pragma(`table_info(${table})`) as ColumnInfo[];
}

describe('مخطط قاعدة المشروع v3: جداول التنظيف الستة', () => {
  it('cleanup-schema-freeze: ختم آخر السلسلة + الجداول الستة بأعمدتها المجمدة حرفياً + لا BLOB + لا كسر مفاتيح أجنبية', () => {
    const root = mkdtempSync(join(tmpdir(), 'cleanup-schema-'));
    const file = join(root, 'proj.db');
    const db = openProjectDb(file, PROJECT_SCHEMA);
    try {
      // آخر السلسلة مباشرة (الخط القاعدي يختم 1 ثم المُشغّل يرقّي)
      expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)

      // الجداول الستة موجودة
      const tables = db
        .prepare(
          `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${CLEANUP_TABLES.map(() => '?').join(',')})`,
        )
        .all(...CLEANUP_TABLES) as Array<{ name: string }>;
      expect(tables.map((t) => t.name).sort()).toEqual([...CLEANUP_TABLES].sort());

      // القوائم المرتبة الدقيقة لكل جدول — دليل مراجعة المخطط
      for (const table of CLEANUP_TABLES) {
        const cols = columnsOf(db, table);
        expect(cols.map((c) => c.name), table).toEqual(EXPECTED_COLUMNS[table]);
      }

      // لا عمود BLOB في أي من الجداول الستة (FR-T5-005: أبداً بيانات ثنائية في القاعدة)
      const blobColumns: string[] = [];
      for (const table of CLEANUP_TABLES) {
        for (const col of columnsOf(db, table)) {
          if (col.type.toUpperCase() === 'BLOB') blobColumns.push(`${table}.${col.name}`);
        }
      }
      expect(blobColumns).toEqual([]);

      // لا كسر مفاتيح أجنبية في القاعدة كلها
      expect(db.pragma('foreign_key_check')).toEqual([]);

      // الفهرس الجزئي الفريد للمقبول الحيّ مفعّل — بنصه في sqlite_master
      const idx = db
        .prepare(`SELECT type, sql FROM sqlite_master WHERE name = 'idx_cleanup_artifacts_live_accepted'`)
        .get() as { type: string; sql: string } | undefined;
      expect(idx).toBeDefined();
      expect(idx!.type).toBe('index');
      expect(idx!.sql).toContain('ACCEPTED');
      expect(idx!.sql).toMatch(/CREATE\s+UNIQUE\s+INDEX/i);
      expect(idx!.sql).toMatch(/WHERE/i);
    } finally {
      db.close();
    }
  });

  it('cleanup-migration-ddl-idempotent: عبارات هجرة v3 الثلاث عشرة تُنفَّذ مرتين على :memory: بلا خطأ (IF NOT EXISTS)', () => {
    // PROJECT_MIGRATIONS خاص بالوحدة (غير مُصدَّر من database.ts) — استخراج عبارات v3
    // الفعلية من نص المصدر نفسه: نفس السلاسل المشحونة حرفياً التي ينفذها المُشغّل.
    // (مرساة الإغلاق `], }` — لا `]` الأولى — لأن DEFAULT '[]' داخل العبارات يحوي `]`)
    const src = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'database.ts'), 'utf8');
    const block = /\{\s*to:\s*3,\s*sql:\s*\[([\s\S]*?)\]\s*,\s*\}/.exec(src);
    expect(block).not.toBeNull();
    const body = block![1] ?? '';
    const statements = [...body.matchAll(/'([^']*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2] ?? '');
    expect(statements).toHaveLength(13);

    const mem = new Database(':memory:');
    try {
      // التنفيذ الأول: الإنشاء من العدم
      for (const stmt of statements) mem.exec(stmt);
      // التنفيذ الثاني: الوذن IF NOT EXISTS يبتلع الإعادة كاملة — لا خطأ
      for (const stmt of statements) mem.exec(stmt);
      // والجداول الستة وُلدت فعلاً من عبارات الهجرة ذاتها
      const tables = mem
        .prepare(
          `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${CLEANUP_TABLES.map(() => '?').join(',')})`,
        )
        .all(...CLEANUP_TABLES) as Array<{ name: string }>;
      expect(tables.map((t) => t.name).sort()).toEqual([...CLEANUP_TABLES].sort());
    } finally {
      mem.close();
    }
  });
});
