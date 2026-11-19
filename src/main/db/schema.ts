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
  level TEXT NOT NULL DEFAULT '',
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

-- STAGE 05 / PHASE 05 (FR-T5-005) — نموذج بيانات التنظيف الموحد: ست جداول (مهمات/مصنوفات/وثائق القناع/أصول القناع/نسخ القناع/مراجعات)
-- لا BLOB إطلاقاً (ملفات + مسارات POSIX نسبية + sha256) — مرساة image_hash إلى pages.hash (FR-T5-006)
-- الفهرس الجزئي الفريد يضمن مقبولاً حياً واحداً لكل (صفحة، دور).

CREATE TABLE IF NOT EXISTS mask_documents (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  region_id TEXT,
  kind TEXT NOT NULL,
  image_hash TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  current_version_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mask_documents_page ON mask_documents(page_id);

CREATE TABLE IF NOT EXISTS mask_assets (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  mime TEXT NOT NULL DEFAULT 'image/png',
  bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mask_assets_page ON mask_assets(page_id, sha256);

CREATE TABLE IF NOT EXISTS mask_versions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES mask_documents(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  asset_id TEXT REFERENCES mask_assets(id),
  parent_version_id TEXT,
  source_image_hash TEXT NOT NULL,
  source_width INTEGER NOT NULL,
  source_height INTEGER NOT NULL,
  strokes TEXT NOT NULL DEFAULT '[]',
  painted_px INTEGER,
  author TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(document_id, version)
);
CREATE INDEX IF NOT EXISTS idx_mask_versions_doc ON mask_versions(document_id, created_at);

CREATE TABLE IF NOT EXISTS cleanup_jobs (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  scope TEXT NOT NULL DEFAULT 'region',
  region_ids TEXT NOT NULL DEFAULT '[]',
  intent TEXT NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  image_hash TEXT NOT NULL,
  request TEXT NOT NULL DEFAULT '{}',
  provider_id TEXT,
  provider_meta TEXT NOT NULL DEFAULT '{}',
  cost_usd REAL,
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  started_at TEXT,
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_cleanup_jobs_page ON cleanup_jobs(page_id, status);

CREATE TABLE IF NOT EXISTS cleanup_artifacts (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES cleanup_jobs(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  region_id TEXT,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'CANDIDATE',
  file_path TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  mime TEXT NOT NULL DEFAULT 'image/png',
  input_hash TEXT NOT NULL,
  mask_version_id TEXT,
  provider_id TEXT,
  provider_meta TEXT NOT NULL DEFAULT '{}',
  cost_usd REAL,
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  superseded_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_cleanup_artifacts_page ON cleanup_artifacts(page_id, role, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cleanup_artifacts_live_accepted
  ON cleanup_artifacts(page_id, role) WHERE status = 'ACCEPTED' AND superseded_by IS NULL;

CREATE TABLE IF NOT EXISTS cleanup_reviews (
  id TEXT PRIMARY KEY,
  artifact_id TEXT NOT NULL REFERENCES cleanup_artifacts(id) ON DELETE CASCADE,
  decision TEXT NOT NULL,
  reason TEXT,
  issues TEXT NOT NULL DEFAULT '[]',
  reviewer TEXT NOT NULL,
  reviewed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cleanup_reviews_artifact ON cleanup_reviews(artifact_id);

-- STAGE 5 · PHASE 14 (S5-005): طبقة صورة العمل — مراجع وبصمات لا بايتات
-- (نفس عقيدة «لا BLOB إطلاقاً» أعلاه). صورة العمل مشتقة حتمية من (الأصل +
-- المقبولات الحيّة + إصدار المحرك) فتُبنى عند الطلب ويختم الصف مصدرها.
CREATE TABLE IF NOT EXISTS working_images (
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
);
CREATE INDEX IF NOT EXISTS idx_working_images_page ON working_images(page_id, updated_at);

-- STAGE 06 · PHASE 07 (FR-T6-010 · S6-M) — طابور المراجعة الموحد المثابر:
-- كل المنتجين (أعلام QC، فشل عمليات، سقف فصل مستنفد، needs-cloud)؛ إسقاط
-- AgentState.reviewQueue يُشتق منه حصراً (لا مصفوفة RAM). مرجعية الصفحة/المنطقة
-- نصية فارغة الافتراض لا NULL (NULL يُبطل الفهرس الفريد الجزئي)؛ وبلا ON DELETE
-- CASCADE عمداً (S6-Q): حذف المالك لا يبتلع البند — الفازة 08 تقرأه ORPHANED.
CREATE TABLE IF NOT EXISTS review_queue (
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
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_review_queue_open_dedup
  ON review_queue (family, page_id, region_id, reason_code) WHERE status = 'OPEN';
CREATE INDEX IF NOT EXISTS idx_review_queue_status ON review_queue (status);
-- STAGE 06 · PHASE 08 (FR-T6-014): فهرس غير جزئي لمفتاح العائلة — يجعل MAX(attempts)
-- التراكمي (إرث إعادة الفتح) seek لا مسحاً كاملاً (صيد W21-D/V5)
CREATE INDEX IF NOT EXISTS idx_review_queue_key_all ON review_queue (family, page_id, region_id, reason_code);

-- STAGE 06 · PHASE 15-16 (FR-T6-018/019 · S6-R): سجل قرارات الذاكرة المعلّمة —
-- append-only داخل معاملة القبول/الرفض/التراجع نفسها: لا مصنوع مقبول بلا
-- رقم سجل؛ مراجع نصية جاردوفورم لا بايتات. memory_pins: التثبيت الصريح
-- (prefer|avoid) — append-only والأحدث يفوز على الإحصاء (FR-T6-019).
-- قاعدة المشروع حصراً (FR-T6-020 · L11): بيانات وصفية فقط وحذف المشروع يمحوها.
CREATE TABLE IF NOT EXISTS memory_decisions (
  id TEXT PRIMARY KEY,
  family TEXT NOT NULL,
  engine TEXT NOT NULL,
  path TEXT NOT NULL,
  outcome TEXT NOT NULL,
  refs TEXT NOT NULL DEFAULT '{}',
  reviewer TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memory_decisions_key ON memory_decisions (family, engine, path, created_at);
CREATE TABLE IF NOT EXISTS memory_pins (
  id TEXT PRIMARY KEY,
  family TEXT NOT NULL,
  engine TEXT NOT NULL,
  path TEXT NOT NULL,
  pin TEXT NOT NULL,
  reason TEXT,
  pinned_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memory_pins_key ON memory_pins (family, engine, path, created_at);
`;
