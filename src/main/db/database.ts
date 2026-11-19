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
  autonomy TEXT NOT NULL DEFAULT 'L0',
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
  // STAGE 06 · PHASE 05 (W14-D/م4 + W15-D/م4): المنطقة الحرجة كاملة —
  // pragmas التهيئة + الختم الأولي + المُشغّل — داخل try/catch واحد بنمط
  // القاعدي أعلاه: فشل أي منها (SQLITE_BUSY من كاتب خارجي عند تبديل
  // اليومة، أو هجرة قابلة للفشل كALTER بعمود مكرر — v5 أولها العملي)
  // يغلق الاتصال ويرمي مصنّفاً باسم الملف — لا مقبض متسرب في أي مسار.
  try {
    db.pragma('journal_mode = WAL');
    // P05: تفعيل صريح للمفاتيح الأجنبية (نمط openAppDb) — الفهارس المتتالية للجداول الجديدة تعتمد عليه
    db.pragma('foreign_keys = ON');
    // P20/PL3-091: ختم نسخة المخطط للقواعد الجديدة فقط — لا تخفيض لقواعد أحدث
    if ((db.pragma('user_version', { simple: true }) as number) === 0) db.pragma('user_version = 1');
    runProjectMigrations(db);
  } catch (e) {
    try {
      db.close();
    } catch {
      /* مغلقة سلفاً */
    }
    throw new Error(`DB_MIGRATION_FAILED:${file}:${String((e as Error)?.message ?? e).slice(0, 160)}`);
  }
  return db;
}

/**
 * مُشغّل هجرات قاعدة المشروع (PHASE 10 — قبولية #9): تصاعدي عبر user_version.
 * كل هجرة {to, sql} تُنفَّذ داخل معاملة مع ختم النسخة — لا downgrade أبداً
 * (P20/PL3-091) والهجرات المنفَّذة تتخطى بالنسخة. قاعدة SQLite: ADD COLUMN
 * NOT NULL يستلزم افتراضاً غير معدوم (يملأ الصفوف القائمة).
 */
const PROJECT_MIGRATIONS: Array<{ to: number; sql: string[]; when?: (db: Database.Database) => boolean }> = [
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
  // v5 (STAGE 6 / PHASE 05 — FR-T6-015 · S6-N): سجل قرارات الوكيل يحمل مستوى
  // الاستقلالية الذي جرى الأمر تحته. عمود واحد على جدول قائم — نمط جديد في
  // هذه السلسلة (v2 فارغة، v3/v4 جداول جديدة بـ CREATE IF NOT EXISTS وذنة):
  // ALTER TABLE ADD COLUMN ليس وذناً في SQLite (لا IF NOT EXISTS له)، فالعمود
  // أُضيف إلى المخطط القاعدي (schema.ts + مرآة schema.sql — للقواعد الجديدة)
  // وتحرس الهجرة بشرط وجودي `when` قبل التنفيذ على القواعد القديمة — القاعدة
  // الجديدة تنفّذ القاعدي بالعمود فتتخطى الهجرة بالشرط، والقاعدة v4 القديمة
  // تنفّذ ALTER. الصفوف القديمة تحمل '' (لا مستوى مسجّلا — أمين للتاريخ، لا
  // يُخترع مستوى بأثر رجعي). ملاحظة العدّ: v6 حجوزت-ميتة (سطر التخطي
  // v >= m.to)؛ v8 استُهلكت بفهرس عدّاد الطابور (P08) وv9 استُهلكت
  // بذاكرة FR-T6-018 (جلسة 36) — التسلسل متصالح وكل هجرة لاحقة تأخذ v10.
  // (W15-D/م5 — توثيق نافذة التحقق-ثم-التنفيذ): فحص `when` يُقيّم خارج المعاملة
  // (تحقق-ثم-تصرف بحسب الأسطر) — تصادم كاتب خارجي في النافذة يجعل ALTER يفشل
  // ب«duplicate column» داخل المعاملة فيتراجع كاملاً (DDL+ختم) ويُلتقط اليوم
  // بـDB_MIGRATION_FAILED ذاتي الالتئام (الفتح التالي يجد العمود فيختم فقط).
  // التطبيق أحادي العملية بقفل مثيل (main.ts) فالكاتب المنافس الوحيد أداة
  // SQLite خارجية — الخطر نظري مقبول هندسياً وموثق هنا بدل نقله داخل
  // المعاملة (فحص داخل معاملة قرائية لا يحسم السباق أصلاً دون BEGIN IMMEDIATE
  // الذي يقفل كل فتح — كلفة دائمة على كل مشروع مقابل نافذة نظرية).
  {
    to: 5,
    sql: [`ALTER TABLE agent_decisions ADD COLUMN level TEXT NOT NULL DEFAULT ''`],
    when: (db) => {
      const cols = db.prepare(`PRAGMA table_info(agent_decisions)`).all() as { name: string }[];
      return !cols.some((c) => c.name === 'level');
    },
  },
  // v7 (STAGE 06 · PHASE 07 — FR-T6-010 · S6-M): طابور المراجعة الموحد المثابر
  // — جدول review_queue + فهارسه. جدول جديد بلا when (CREATE IF NOT EXISTS وذن
  // أصيلاً؛ على القواعد القديمة ينشئه المخطط القاعدي عند الفتح قبل المُشغّل فمهمة
  // الإدخالة الختم الصادق بـ7 — تعليق v3 نفسه). ملاحظة العدّ: v6 محجوزة-ميتة (سطر التخطي v >= m.to)؛
  // v8 استُهلكت بفهرس عدّاد الطابور (P08) وFR-T6-018 (ذاكرة PHASE 15-16 — جلسة 36) أخذت v9؛
  // من يهبط بعنصر جديد بعد هذه يأخذ v10.
  // وتجميد FR-T6-010 («هجرة v5») تقادم بالتصحيح المؤرخ 06-0 (المصفوفة صف 14).
  {
    to: 7,
    sql: [
      `CREATE TABLE IF NOT EXISTS review_queue (
        id TEXT PRIMARY KEY,
        family TEXT NOT NULL,
        page_id TEXT NOT NULL DEFAULT '',
        region_id TEXT NOT NULL DEFAULT '',
        reason_code TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'OPEN',
        attempts INTEGER NOT NULL DEFAULT 0,
        decided_by TEXT,
        decided_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_review_queue_open_dedup
        ON review_queue (family, page_id, region_id, reason_code) WHERE status = 'OPEN';
      CREATE INDEX IF NOT EXISTS idx_review_queue_status ON review_queue (status);`,
    ],
  },
  // v8 (STAGE 06 · PHASE 08 — FR-T6-014): فهرس غير جزئي لمفتاح الطابور —
  // عدّاد التكرار التراكمي (MAX عبر OPEN+DECIDED+DISMISSED) يصبح seek؛
  // جدول بلا تقليم بفهرس جزئي فقط كان سيمسح الجدول كاملاً مع كل إدراج.
  {
    to: 8,
    sql: [
      `CREATE INDEX IF NOT EXISTS idx_review_queue_key_all ON review_queue (family, page_id, region_id, reason_code);`,
    ],
  },
  // v9 (STAGE 06 · PHASE 15-16 — FR-T6-018): سجل قرارات الذاكرة المعلّمة —
  // append-only داخل معاملة القبول/الرفض/التراجع نفسها (S6-R: لا مصنوع مقبول بلا رقم سجل).
  // memory_decisions: family (CleanupIntent) / engine (CleanupMethod) / path (المزوّد الحي أو
  // local-engine) / outcome (ACCEPTED|REJECTED|UNDO) / refs (مراجع نصية جاردوفورم — لا
  // BLOB إطلاقاً) / reviewer / created_at. memory_pins: التثبيت الصريح (prefer|avoid) —
  // append-only أيضاً والأحدث يفوز. جداول جديدة بلا when (CREATE IF NOT EXISTS وذن أصيلاً
  // — نفس نمط v7)؛ قاعدة المشروع حصراً (FR-T6-020 · L11: عزل وأمانة — بيانات وصفية
  // فقط وصفر egress بنَفغًا) وحذف المشروع يمحوها مع الملف نفسه.
  {
    to: 9,
    sql: [
      `CREATE TABLE IF NOT EXISTS memory_decisions (
        id TEXT PRIMARY KEY,
        family TEXT NOT NULL,
        engine TEXT NOT NULL,
        path TEXT NOT NULL,
        outcome TEXT NOT NULL,
        refs TEXT NOT NULL DEFAULT '{}',
        reviewer TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      'CREATE INDEX IF NOT EXISTS idx_memory_decisions_key ON memory_decisions (family, engine, path, created_at);',
      `CREATE TABLE IF NOT EXISTS memory_pins (
        id TEXT PRIMARY KEY,
        family TEXT NOT NULL,
        engine TEXT NOT NULL,
        path TEXT NOT NULL,
        pin TEXT NOT NULL,
        reason TEXT,
        pinned_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      'CREATE INDEX IF NOT EXISTS idx_memory_pins_key ON memory_pins (family, engine, path, created_at);',
    ],
  },
];

function runProjectMigrations(db: Database.Database): void {
  let v = db.pragma('user_version', { simple: true }) as number;
  for (const m of PROJECT_MIGRATIONS) {
    if (v >= m.to) continue;
    // STAGE 06 · PHASE 05 (v5): شرط وجودي اختياري — الهجرة التي تحمل `when`
    // تُختم دون تنفيذ sql حين يخبر الشرط أن أثرها موجود سلفاً (عمود في القاعدي
    // الجديد)؛ الختم صادق لأثر الهجرة تحقق بأي مسار، والنسخة تتقدم فلا يُعاد
    // الفحص كل فتح. الهجرات بلا `when` (v2-v4) لا تتغير بسلوكها إطلاقاً.
    const needsSql = m.when ? m.when(db) : true;
    db.transaction(() => {
      if (needsSql) for (const stmt of m.sql) db.exec(stmt);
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
