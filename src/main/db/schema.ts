// مخطط قاعدة بيانات المشروع — المصدر الوحيد للحقيقة (PHASE 14)
// المرآة الموثقة: schema.sql (يتحقق اختبار schema-mirror من التطابق التام)
export const PROJECT_SCHEMA = `
CREATE TABLE IF NOT EXISTS project_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chapters (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  mode TEXT
);

CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL,
  file_name TEXT NOT NULL,
  original_path TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  hash TEXT NOT NULL,
  mode TEXT,
  status TEXT NOT NULL DEFAULT 'imported'
);
CREATE INDEX IF NOT EXISTS idx_pages_chapter ON pages(chapter_id, sort_order);

CREATE TABLE IF NOT EXISTS bubbles (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  polygon TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS regions (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  bbox TEXT NOT NULL,
  polygon TEXT,
  direction TEXT NOT NULL,
  script TEXT NOT NULL,
  orientation TEXT NOT NULL,
  language TEXT NOT NULL,
  bubble_id TEXT,
  confidence REAL,
  locked INTEGER NOT NULL DEFAULT 0,
  edit_status TEXT NOT NULL DEFAULT 'new',
  proc_status TEXT NOT NULL DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS layers (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  visible INTEGER NOT NULL DEFAULT 1,
  opacity REAL NOT NULL DEFAULT 1,
  origin TEXT NOT NULL DEFAULT 'user',
  bbox TEXT
);

CREATE TABLE IF NOT EXISTS text_blocks (
  id TEXT PRIMARY KEY,
  layer_id TEXT NOT NULL REFERENCES layers(id) ON DELETE CASCADE,
  region_id TEXT,
  text TEXT NOT NULL,
  style TEXT NOT NULL,
  rendered_at TEXT
);

CREATE TABLE IF NOT EXISTS ocr_results (
  id TEXT PRIMARY KEY,
  region_id TEXT NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
  source_text TEXT NOT NULL,
  language TEXT NOT NULL,
  confidence REAL NOT NULL,
  provider_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS translations (
  id TEXT PRIMARY KEY,
  region_id TEXT NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
  ocr_result_id TEXT,
  source_text TEXT NOT NULL,
  arabic_text TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  model TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  alternatives TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS masks (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  layer_id TEXT,
  region_id TEXT,
  kind TEXT NOT NULL,
  polygon TEXT NOT NULL,
  source TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  names TEXT NOT NULL DEFAULT '[]',
  gender TEXT,
  relationships TEXT NOT NULL DEFAULT '[]',
  speech_style TEXT
);

CREATE TABLE IF NOT EXISTS glossary (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  target_ar TEXT NOT NULL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS story_context (
  id TEXT PRIMARY KEY,
  chapter_id TEXT,
  summary TEXT NOT NULL,
  keywords TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS font_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  family TEXT NOT NULL,
  size REAL NOT NULL,
  fallback_chain TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS history (
  id TEXT PRIMARY KEY,
  page_id TEXT,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL,
  inverse TEXT NOT NULL,
  label TEXT NOT NULL,
  actor TEXT NOT NULL,
  provider_id TEXT,
  ts INTEGER NOT NULL,
  revision INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  chapter_id TEXT,
  page_ids TEXT NOT NULL,
  pipeline TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  steps TEXT NOT NULL,
  current_step TEXT,
  current_page_id TEXT,
  progress TEXT NOT NULL,
  error TEXT,
  started_at TEXT,
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS job_events (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL,
  kind TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_decisions (
  id TEXT PRIMARY KEY,
  command TEXT NOT NULL,
  intent TEXT NOT NULL,
  scope TEXT NOT NULL,
  accepted INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS export_jobs (
  id TEXT PRIMARY KEY,
  format TEXT NOT NULL,
  target_path TEXT NOT NULL,
  pages TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT
);

CREATE TABLE IF NOT EXISTS api_usage (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  capability TEXT NOT NULL,
  status TEXT NOT NULL,
  latency_ms INTEGER NOT NULL,
  segments INTEGER NOT NULL DEFAULT 0,
  in_tokens INTEGER,
  out_tokens INTEGER,
  images INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL,
  created_at TEXT NOT NULL
);
`;
