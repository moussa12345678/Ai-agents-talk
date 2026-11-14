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
  // P05: تفعيل صريح للمفاتيح الأجنبية (نمط openAppDb) — الفهارس المتتالية للجداول الجديدة تعتمد عليه
  db.pragma('foreign_keys = ON');
  // P20/PL3-091: ختم نسخة المخطط للقواعد الجديدة فقط — لا تخفيض لقواعد أحدث
  if ((db.pragma('user_version', { simple: true }) as number) === 0) db.pragma('user_version = 1');
  runProjectMigrations(db);
  return db;
}

/**
 * مُشغّل هجرات قاعدة المشروع (PHASE 10 — قبولية #9): تصاعدي عبر user_version.
 * كل هجرة {to, sql} تُنفَّذ داخل معاملة مع ختم النسخة — لا downgrade أبداً
 * (P20/PL3-091) والهجرات المنفَّذة تتخطى بالنسخة. قاعدة SQLite: ADD COLUMN
 * NOT NULL يستلزم افتراضاً غير معدوم (يملأ الصفوف القائمة).
 */
const PROJECT_MIGRATIONS: Array<{ to: number; sql: string[] }> = [
  // v2 (PHASE 10): لا أعمدة جديدة مطلوبة — font_profiles منذ الخط القاعدي بلا
  // project_id (قاعدة لكل مشروع — الحقن عند القراءة كنمط listHistory). الهجرة
  // الفارغة تُثبّت المُشغّل وتُختم النسخة كي تُبنى سلسلة الهجرات القادمة عليها.
  { to: 2, sql: [] },
  // v3 (STAGE 5 / PHASE 05 — FR-T5-005): ركيزة نموذج بيانات التنظيف الموحد.
  // DDL وذن (CREATE IF NOT EXISTS — نفس نمط التنفيذ القاعدي في openProjectDb):
  // على قواعد v2 يكون التنفيذ القاعدي قد أنشأ الجداول سلفاً، فمهمة الهجرة الحقيقية
  // هي ختم user_version=3 بصدق + تحصين أية قاعدة قفزت فوق الخط القاعدي. لا تغيير أعمدة في جداول قائمة.
  {
    to: 3,
    sql: [
      'CREATE TABLE IF NOT EXISTS mask_documents (id TEXT PRIMARY KEY, page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE, region_id TEXT, kind TEXT NOT NULL, image_hash TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, current_version_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);',
      'CREATE INDEX IF NOT EXISTS idx_mask_documents_page ON mask_documents(page_id);',
      "CREATE TABLE IF NOT EXISTS mask_assets (id TEXT PRIMARY KEY, page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE, file_path TEXT NOT NULL, sha256 TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, mime TEXT NOT NULL DEFAULT 'image/png', bytes INTEGER NOT NULL, created_at TEXT NOT NULL);",
      'CREATE INDEX IF NOT EXISTS idx_mask_assets_page ON mask_assets(page_id, sha256);',
      "CREATE TABLE IF NOT EXISTS mask_versions (id TEXT PRIMARY KEY, document_id TEXT NOT NULL REFERENCES mask_documents(id) ON DELETE CASCADE, version INTEGER NOT NULL, asset_id TEXT REFERENCES mask_assets(id), parent_version_id TEXT, source_image_hash TEXT NOT NULL, source_width INTEGER NOT NULL, source_height INTEGER NOT NULL, strokes TEXT NOT NULL DEFAULT '[]', painted_px INTEGER, author TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(document_id, version));",
      'CREATE INDEX IF NOT EXISTS idx_mask_versions_doc ON mask_versions(document_id, created_at);',
      "CREATE TABLE IF NOT EXISTS cleanup_jobs (id TEXT PRIMARY KEY, page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE, scope TEXT NOT NULL DEFAULT 'region', region_ids TEXT NOT NULL DEFAULT '[]', intent TEXT NOT NULL, method TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING', image_hash TEXT NOT NULL, request TEXT NOT NULL DEFAULT '{}', provider_id TEXT, provider_meta TEXT NOT NULL DEFAULT '{}', cost_usd REAL, error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, started_at TEXT, ended_at TEXT);",
      'CREATE INDEX IF NOT EXISTS idx_cleanup_jobs_page ON cleanup_jobs(page_id, status);',
      "CREATE TABLE IF NOT EXISTS cleanup_artifacts (id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES cleanup_jobs(id) ON DELETE CASCADE, page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE, region_id TEXT, role TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'CANDIDATE', file_path TEXT NOT NULL, sha256 TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, mime TEXT NOT NULL DEFAULT 'image/png', input_hash TEXT NOT NULL, mask_version_id TEXT, provider_id TEXT, provider_meta TEXT NOT NULL DEFAULT '{}', cost_usd REAL, created_at TEXT NOT NULL, accepted_at TEXT, superseded_by TEXT);",
      'CREATE INDEX IF NOT EXISTS idx_cleanup_artifacts_page ON cleanup_artifacts(page_id, role, status);',
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_cleanup_artifacts_live_accepted ON cleanup_artifacts(page_id, role) WHERE status = 'ACCEPTED' AND superseded_by IS NULL;",
      "CREATE TABLE IF NOT EXISTS cleanup_reviews (id TEXT PRIMARY KEY, artifact_id TEXT NOT NULL REFERENCES cleanup_artifacts(id) ON DELETE CASCADE, decision TEXT NOT NULL, reason TEXT, issues TEXT NOT NULL DEFAULT '[]', reviewer TEXT NOT NULL, reviewed_at TEXT NOT NULL);",
      'CREATE INDEX IF NOT EXISTS idx_cleanup_reviews_artifact ON cleanup_reviews(artifact_id);',
    ],
  },
  // v4 (STAGE 5 / PHASE 14 — S5-005): طبقة صورة العمل. جدول working_images
  // يخزّن البصمات والمراجع لا البايتات (نفس عقيدة «لا BLOB إطلاقاً» schema.sql:208):
  // صورة العمل مشتقة حتمية من (الأصل + المقبولات الحيّة + إصدار المحرك) فتُبنى
  // عند الطلب؛ الصف يختم مصدرها للتحقق وإعادة البناء المتطابقة. DDL وذن كالعادة
  // (CREATE IF NOT EXISTS) — لا تغيير أعمدة في جداول قائمة.
  {
    to: 4,
    sql: [
      `CREATE TABLE IF NOT EXISTS working_images (
         id TEXT PRIMARY KEY,
         page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
         width INTEGER NOT NULL,
         height INTEGER NOT NULL,
         engine_version INTEGER NOT NULL,
         original_hash TEXT NOT NULL,
         live_artifact_ids TEXT NOT NULL,
         sha256 TEXT NOT NULL,
         file_path TEXT NOT NULL,
         created_at TEXT NOT NULL,
         updated_at TEXT NOT NULL
       );`,
      'CREATE INDEX IF NOT EXISTS idx_working_images_page ON working_images(page_id, updated_at);',
    ],
  },
];

function runProjectMigrations(db: Database.Database): void {
  let v = db.pragma('user_version', { simple: true }) as number;
  for (const m of PROJECT_MIGRATIONS) {
    if (v >= m.to) continue;
    db.transaction(() => {
      for (const stmt of m.sql) db.exec(stmt);
      db.pragma(`user_version = ${m.to}`);
    })();
    v = m.to;
  }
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
