// App-level database (فهرس المشاريع + مزودو الخدمة) — PHASE 14
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const APP_SCHEMA = `
CREATE TABLE IF NOT EXISTS project_index (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  dir_path TEXT NOT NULL,
  mode TEXT NOT NULL,
  source_lang TEXT NOT NULL DEFAULT 'unknown',
  autonomy TEXT NOT NULL DEFAULT 'manual',
  revision INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS provider_configs (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  kind TEXT NOT NULL,
  capabilities TEXT NOT NULL,
  production INTEGER NOT NULL,
  enabled INTEGER NOT NULL,
  base_url TEXT,
  model TEXT,
  key_ref TEXT,
  pricing TEXT
);
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export function openAppDb(file: string): Database.Database {
  mkdirSync(dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(APP_SCHEMA);
  // P20/PL3-091: لا ندوس على user_version (كان يُخفّض قاعدة أحدث إلى 1)
  if ((db.pragma('user_version', { simple: true }) as number) === 0) db.pragma('user_version = 1');
  return db;
}

/** قاعدة بيانات مشروع + migrations (تصاعدية عبر user_version) */
export function openProjectDb(file: string, schemaSql: string): Database.Database {
  mkdirSync(dirname(file), { recursive: true });
  const db = new Database(file);
  // P23/PL3-182: قاعدة تالفة (قصاصة 512B مثلاً) كانت تفتح «بنجاح» — SQLite كسول
  // والفسح يظهر لاحقاً كأعطال غامضة. quick_check عند الفتح يرفضها فوراً برسالة صريحة.
  try {
    const check = db.pragma('quick_check', { simple: true });
    if (check !== 'ok') {
      db.close();
      throw new Error(`DB_CORRUPT:${file}:${String(check).slice(0, 120)}`);
    }
    db.exec(schemaSql);
  } catch (e) {
    try {
      db.close();
    } catch {
      /* مغلقة سلفاً */
    }
    if (e instanceof Error && e.message.startsWith('DB_CORRUPT')) throw e;
    // فشل تنفيذ المخطط على قاعدة قائمة = بنية/مخطط تالف (نص SQL داخل sqlite_master معطوب مثلاً)
    throw new Error(`DB_CORRUPT:${file}:${String((e as Error)?.message ?? e).slice(0, 120)}`);
  }
  db.pragma('journal_mode = WAL');
  // P20/PL3-091: ختم نسخة المخطط للقواعد الجديدة فقط — لا تخفيض لقواعد أحدث
  if ((db.pragma('user_version', { simple: true }) as number) === 0) db.pragma('user_version = 1');
  return db;
}

export function jsonParse<T>(s: string, fallback: T): T {
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
