// ProjectService — إنشاء/فتح/حفظ/استرجاع المشاريع + نسخ احتياطي + لقطات ذرية (PHASE 14)
// لا تستورد electron — تُختبر في Node مباشرة (قاعدة DEVELOPMENT.md).
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { zipSync, unzipSync } from 'fflate';
import { makeZipFilter, ZipCapsError } from '../security/zipGuard';
import { isPathInside } from '../security/containment';
import type {
  Chapter,
  HistoryEntry,
  Layer,
  Mask,
  Page,
  ProjectMeta,
  TextBlock,
  TextRegion,
  WorkMode,
  AutonomyLevel,
  StepState,
  JobRecord,
  FontProfile,
} from '@shared/domain/types';
import { DEFAULT_TEXT_STYLE, AUTONOMY_LEVELS, normalizeAutonomyLevel } from '@shared/domain/types';
import { openProjectDb, jsonParse, newId } from '../../db/database';
import { PROJECT_SCHEMA } from '../../db/schema';
// P19 (قائمة مراجعة المحرر): سجل الحدث كما يقرؤه المحرر عبر jobs:events.
import type { JobEventRecord } from '@shared/contracts/ipc';

const SCHEMA = PROJECT_SCHEMA;
const SNAPSHOT_A = 'state-a.json';
const SNAPSHOT_B = 'state-b.json';

export interface OpenProject {
  meta: ProjectMeta;
  db: Database.Database;
}

export class ProjectService {
  constructor(
    private appDb: Database.Database,
    private projectsRoot: string, // <userData>/projects
  ) {
    mkdirSync(projectsRoot, { recursive: true });
  }

  // ---- فهرس المشاريع ----

  listProjects(): ProjectMeta[] {
    const rows = this.appDb
      .prepare(
        `SELECT id, name, dir_path, created_at, updated_at, mode, source_lang, autonomy, revision
         FROM project_index ORDER BY updated_at DESC`,
      )
      .all() as any[];
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      dirPath: r.dir_path,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      mode: r.mode as WorkMode,
      sourceLang: r.source_lang,
      targetLang: 'ar',
      // STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): التطبيع على حد القراءة —
      // القواعد القديمة تحمل manual/ai-assisted/full-auto فتُسقط على L0/L1/L3؛
      // المخزن يُكتب دائماً بالاتحاد الجديد عبر setAutonomy/الإنشاء.
      autonomy: normalizeAutonomyLevel(r.autonomy),
      revision: r.revision,
    }));
  }

  createProject(name: string, mode: WorkMode): ProjectMeta {
    const id = newId('proj');
    const dir = join(this.projectsRoot, id);
    for (const sub of ['originals', 'work', 'backups']) mkdirSync(join(dir, sub), { recursive: true });
    const now = new Date().toISOString();
    // STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): مصدر الحقيقة الوحيد للمستوى هو
    // صف المشروع — المشاريع الجديدة ترث الافتراضي من إعدادات التطبيق (مفتاح
    // autonomy في app_settings بنفس قاعدة appDb؛ قيمة قديمة/مجهولة تُطبَّع
    // هبوطاً إلى L0). كان الإنشاء يصلّب 'manual' بلا أي مستهلك.
    const defaultLevel = this.defaultAutonomy();
    this.appDb
      .prepare(
        `INSERT INTO project_index (id, name, dir_path, mode, autonomy, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, name, dir, mode, defaultLevel, now, now);
    const db = openProjectDb(join(dir, 'zenith.db'), SCHEMA);
    db.prepare(`INSERT INTO project_state (key, value) VALUES ('meta', ?)`).run(
      JSON.stringify({ name, mode }),
    );
    db.close();
    this.writeSnapshot(dir, { revision: 0, savedAt: now });
    return this.getMeta(id)!;
  }

  /** STAGE 06 · PHASE 05 (FR-T6-015): الافتراضي للمشاريع الجديدة — من مفتاح
   *  autonomy في app_settings (نفس قاعدة appDb؛ الصف قد لا يوجد بعد فيُرفض
   *  إلى L0). القيمة القديمة تُطبَّع بنفس خريطة التطبيع الموحدة. */
  private defaultAutonomy(): AutonomyLevel {
    try {
      const row = this.appDb.prepare(`SELECT value FROM app_settings WHERE key = 'autonomy'`).get() as
        | { value: string }
        | undefined;
      if (!row) return 'L0';
      try {
        return normalizeAutonomyLevel(JSON.parse(row.value));
      } catch {
        return 'L0';
      }
    } catch {
      return 'L0';
    }
  }

  /** STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): كاتب المستوى الوحيد — قائمة سماح
   *  بالاتحاد المجمد (كل قيمة خارج الاتحاد تُرفض مصنّفة قبل أي كتابة)؛ لا
   *  يلمس updated_at (تغيير سياسة لا محتوى — قائمة المشاريع لا تُعاد ترتيبها
   *  بتغيير المستوى، بنمط setMode عند مستوى المشروع). */
  setAutonomy(projectId: string, level: AutonomyLevel): ProjectMeta {
    if (!(AUTONOMY_LEVELS as readonly string[]).includes(level)) {
      throw new Error(`BAD_AUTONOMY_LEVEL:${String(level)}`);
    }
    const res = this.appDb.prepare(`UPDATE project_index SET autonomy = ? WHERE id = ?`).run(level, projectId);
    if (res.changes === 0) throw new Error(`PROJECT_NOT_FOUND:${projectId}`);
    return this.getMeta(projectId)!;
  }

  getMeta(id: string): ProjectMeta | null {
    const all = this.listProjects();
    return all.find((p) => p.id === id) ?? null;
  }

  openProject(id: string): OpenProject {
    const meta = this.getMeta(id);
    if (!meta) throw new Error(`PROJECT_NOT_FOUND:${id}`);
    const db = openProjectDb(join(meta.dirPath, 'zenith.db'), SCHEMA);
    return { meta, db };
  }

  // ---- لقطات ذرية A/B (تعافٍ من كتابة مقطوعة — نمط koharu-storage) ----

  private writeSnapshot(dir: string, snap: { revision: number; savedAt: string }): void {
    const a = join(dir, SNAPSHOT_A);
    const b = join(dir, SNAPSHOT_B);
    // تناوب A/B: اكتب دائماً في الخانة الأقدم (تبقى نسخة سليمة واحدة على الأقل دائماً)
    const revA = this.readSnapshot(a)?.revision ?? -1;
    const revB = this.readSnapshot(b)?.revision ?? -1;
    const target = revA >= revB ? b : a;
    const tmp = `${target}.tmp`;
    writeFileSync(tmp, JSON.stringify(snap), 'utf8');
    renameSync(tmp, target); // ذري على مستوى نظام الملفات
  }

  private readSnapshot(file: string): { revision: number; savedAt: string } | null {
    try {
      return jsonParse(readFileSync(file, 'utf8'), null as any);
    } catch {
      return null; // ملف تالف → تجاهل
    }
  }

  loadSnapshotRevision(dir: string): { revision: number; recoveredFromTornWrite: boolean } {
    const a = this.readSnapshot(join(dir, SNAPSHOT_A));
    const b = this.readSnapshot(join(dir, SNAPSHOT_B));
    const valid = [a, b].filter(Boolean) as { revision: number; savedAt: string }[];
    if (valid.length === 0) return { revision: -1, recoveredFromTornWrite: false };
    valid.sort((x, y) => y.revision - x.revision);
    return { revision: valid[0]!.revision, recoveredFromTornWrite: valid.length === 1 };
  }

  // ---- حفظ/إغلاق ----

  saveProject(id: string): { revision: number } {
    const meta = this.getMeta(id);
    if (!meta) throw new Error(`PROJECT_NOT_FOUND:${id}`);
    const rev = meta.revision + 1;
    const now = new Date().toISOString();
    this.appDb
      .prepare(`UPDATE project_index SET revision = ?, updated_at = ? WHERE id = ?`)
      .run(rev, now, id);
    this.writeSnapshot(meta.dirPath, { revision: rev, savedAt: now });
    return { revision: rev };
  }

  closeProject(db: Database.Database): void {
    db.close();
  }

  setMode(
    projectId: string,
    level: 'project' | 'chapter' | 'page',
    targetId: string | null,
    mode: WorkMode | null,
  ): void {
    if (level === 'project') {
      this.appDb.prepare(`UPDATE project_index SET mode = ? WHERE id = ?`).run(mode ?? 'editing', projectId);
      return;
    }
    if (!targetId) throw new Error('TARGET_ID_REQUIRED');
    const { db } = this.openProject(projectId);
    try {
      const table = level === 'chapter' ? 'chapters' : 'pages';
      db.prepare(`UPDATE ${table} SET mode = ? WHERE id = ?`).run(mode, targetId);
    } finally {
      db.close();
    }
  }

  // ---- فصول/صفحات ----

  addChapter(projectId: string, title: string): Chapter {
    const { db } = this.openProject(projectId);
    try {
      const id = newId('ch');
      const order =
        ((db.prepare(`SELECT MAX(sort_order) m FROM chapters`).get() as any)?.m ?? -1) + 1;
      db.prepare(`INSERT INTO chapters (id, title, sort_order) VALUES (?, ?, ?)`).run(id, title, order);
      return { id, title, order, mode: null };
    } finally {
      db.close();
    }
  }

  listChapters(projectId: string): Chapter[] {
    const { db } = this.openProject(projectId);
    try {
      const rows = db.prepare(`SELECT * FROM chapters ORDER BY sort_order, rowid`).all() as any[];
      return rows.map((r) => ({ id: r.id, title: r.title, order: r.sort_order, mode: r.mode }));
    } finally {
      db.close();
    }
  }

  insertPage(
    db: Database.Database,
    p: {
      chapterId: string;
      order: number;
      fileName: string;
      originalPath: string;
      width: number;
      height: number;
      hash: string;
      mode?: WorkMode | null;
    },
  ): Page {
    const id = newId('pg');
    db.prepare(
      `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, p.chapterId, p.order, p.fileName, p.originalPath, p.width, p.height, p.hash, p.mode ?? null);
    return {
      id,
      chapterId: p.chapterId,
      order: p.order,
      fileName: p.fileName,
      originalPath: p.originalPath,
      width: p.width,
      height: p.height,
      hash: p.hash,
      mode: p.mode ?? null,
      status: 'imported',
    };
  }

  listPages(db: Database.Database, chapterId: string): Page[] {
    const rows = db.prepare(`SELECT * FROM pages WHERE chapter_id = ? ORDER BY sort_order, rowid`).all(chapterId) as any[];
    return rows.map((r) => ({
      id: r.id,
      chapterId: r.chapter_id,
      order: r.sort_order,
      fileName: r.file_name,
      originalPath: r.original_path,
      width: r.width,
      height: r.height,
      hash: r.hash,
      mode: r.mode,
      status: r.status,
    }));
  }

  getPageDb(projectId: string, pageId: string): Page | null {
    const { db } = this.openProject(projectId);
    try {
      return this.getPageById(db, pageId);
    } finally {
      db.close();
    }
  }

  getPageById(db: Database.Database, pageId: string): Page | null {
    const r = db.prepare(`SELECT * FROM pages WHERE id = ?`).get(pageId) as any;
    if (!r) return null;
    return {
      id: r.id,
      chapterId: r.chapter_id,
      order: r.sort_order,
      fileName: r.file_name,
      originalPath: r.original_path,
      width: r.width,
      height: r.height,
      hash: r.hash,
      mode: r.mode,
      status: r.status,
    };
  }

  // ---- حالة الصفحة (طبقات/نصوص/مناطق/أقنعة) ----

  getLayers(db: Database.Database, pageId: string): Layer[] {
    const rows = db
      .prepare(`SELECT * FROM layers WHERE page_id = ? ORDER BY sort_order`)
      .all(pageId) as any[];
    return rows.map((r) => ({
      id: r.id,
      pageId: r.page_id,
      kind: r.kind,
      name: r.name,
      order: r.sort_order,
      visible: !!r.visible,
      opacity: r.opacity,
      origin: r.origin,
      bbox: r.bbox ? jsonParse(r.bbox, null) : null,
    }));
  }

  upsertLayer(db: Database.Database, l: Layer): void {
    db.prepare(
      `INSERT INTO layers (id, page_id, kind, name, sort_order, visible, opacity, origin, bbox)
       VALUES (@id, @pageId, @kind, @name, @order, @visible, @opacity, @origin, @bbox)
       ON CONFLICT(id) DO UPDATE SET name=@name, sort_order=@order, visible=@visible,
         opacity=@opacity, bbox=@bbox`,
    ).run({
      ...l,
      visible: l.visible ? 1 : 0,
      bbox: l.bbox ? JSON.stringify(l.bbox) : null,
    });
  }

  getTextBlocks(db: Database.Database, pageId: string): (TextBlock & { layerId: string })[] {
    const rows = db
      .prepare(
        // P20/PL3-112: ترتيب حتمي للتصدير (كان بلا ORDER BY = ترتيب صف عشوائي)
        `SELECT tb.* FROM text_blocks tb JOIN layers l ON l.id = tb.layer_id WHERE l.page_id = ? ORDER BY l.sort_order ASC, tb.rowid ASC`,
      )
      .all(pageId) as any[];
    return rows.map((r) => ({
      id: r.id,
      layerId: r.layer_id,
      regionId: r.region_id,
      text: r.text,
      // STAGE 04 · PHASE 05 (P05-A05): دمج الافتراضيات عند القراءة — الصفوف القديمة
      // كانت تصل المحرك بنمط فارغ/ناقص من jsonParse(r.style, {}) فيتفشى التحقيق؛
      // الغائب يأخذ الافتراضي والحاضر يُحترم (لا إعادة كتابة هنا — القراءة فقط)
      style: { ...DEFAULT_TEXT_STYLE, ...jsonParse(r.style, {} as any) },
      renderedAt: r.rendered_at,
    }));
  }

  upsertTextBlock(db: Database.Database, tb: TextBlock): void {
    db.prepare(
      `INSERT INTO text_blocks (id, layer_id, region_id, text, style, rendered_at)
       VALUES (@id, @layerId, @regionId, @text, @style, @renderedAt)
       ON CONFLICT(id) DO UPDATE SET text=@text, style=@style, rendered_at=@renderedAt`,
    ).run({ ...tb, style: JSON.stringify(tb.style) });
  }

  deleteTextBlock(db: Database.Database, id: string): void {
    db.prepare(`DELETE FROM text_blocks WHERE id = ?`).run(id);
  }

  // ---- P23/PL3-078: واجهات حذف كانت غائبة كلياً (deleteTextBlock بلا مستدعٍ أيضاً) ----
  // الحذف يتتال عبر FK ON DELETE CASCADE (المخطط): layer→text_blocks،
  // region→ocr_results/translations، page→layers/regions/masks، chapter→pages

  deleteLayer(db: Database.Database, id: string): void {
    db.prepare(`DELETE FROM layers WHERE id = ?`).run(id);
  }

  deleteRegion(db: Database.Database, id: string): void {
    db.prepare(`DELETE FROM regions WHERE id = ?`).run(id);
  }

  deletePage(projectId: string, pageId: string): void {
    const { db } = this.openProject(projectId);
    try {
      db.prepare(`DELETE FROM pages WHERE id = ?`).run(pageId);
    } finally {
      db.close();
    }
  }

  deleteChapter(projectId: string, chapterId: string): void {
    const { db } = this.openProject(projectId);
    try {
      db.prepare(`DELETE FROM chapters WHERE id = ?`).run(chapterId);
    } finally {
      db.close();
    }
  }

  /** P23/PL3-078: كان للأقنعة قراءة بلا كتابة إطلاقاً */
  upsertMask(db: Database.Database, m: Mask): void {
    db.prepare(
      `INSERT INTO masks (id, page_id, layer_id, region_id, kind, polygon, source)
       VALUES (@id, @pageId, @layerId, @regionId, @kind, @polygon, @source)
       ON CONFLICT(id) DO UPDATE SET kind=@kind, polygon=@polygon, source=@source`,
    ).run({
      ...m,
      polygon: JSON.stringify(m.polygon),
    });
  }

  deleteMask(db: Database.Database, id: string): void {
    db.prepare(`DELETE FROM masks WHERE id = ?`).run(id);
  }

  /**
   * P23/PL3-183/M2: منطق pageUpdateState مُستخرج من ipc.ts إلى هنا — كان الاختبار
   * القديم يعيد تنفيذ المنطق داخله (يتحقق من نسخة لا من المعالج الحقيقي).
   * معاملة واحدة ذرّية: upsert + delete-diff لكتل/طبقات المستخدم فقط.
   */
  applyPageState(
    db: Database.Database,
    pageId: string,
    state: { layers?: Layer[]; textBlocks?: TextBlock[]; regions?: TextRegion[] },
  ): void {
    const tx = db.transaction(() => {
      for (const l of state.layers ?? []) this.upsertLayer(db, l);
      for (const tb of state.textBlocks ?? []) this.upsertTextBlock(db, tb);
      for (const r of state.regions ?? []) this.upsertRegion(db, r);
      if (Array.isArray(state.layers)) {
        const ids = (state.layers as { id: string }[]).map((l) => l.id);
        const ph = ids.length ? ids.map(() => '?').join(',') : "''";
        db.prepare(
          `DELETE FROM layers WHERE page_id = ? AND origin = 'user' AND id NOT IN (${ph})`,
        ).run(pageId, ...ids);
      }
      if (Array.isArray(state.textBlocks)) {
        const ids = (state.textBlocks as { id: string }[]).map((t) => t.id);
        const ph = ids.length ? ids.map(() => '?').join(',') : "''";
        db.prepare(
          `DELETE FROM text_blocks WHERE id NOT IN (${ph}) AND layer_id IN
           (SELECT id FROM layers WHERE page_id = ? AND origin = 'user')`,
        ).run(...ids, pageId);
      }
      db.prepare(`UPDATE pages SET status = 'edited' WHERE id = ?`).run(pageId);
    });
    tx();
  }

  getRegions(db: Database.Database, pageId: string): TextRegion[] {
    // P20/PL3-112: ترتيب حتمي (ترتيب الإدراج المستقر) بدل ترتيب غير معرّف
    const rows = db.prepare(`SELECT * FROM regions WHERE page_id = ? ORDER BY rowid ASC`).all(pageId) as any[];
    return rows.map((r) => ({
      id: r.id,
      pageId: r.page_id,
      type: r.type,
      bbox: jsonParse(r.bbox, { x: 0, y: 0, w: 0, h: 0 }),
      polygon: r.polygon ? jsonParse(r.polygon, null) : null,
      direction: r.direction,
      script: r.script,
      orientation: r.orientation,
      language: r.language,
      bubbleId: r.bubble_id,
      confidence: r.confidence,
      locked: !!r.locked,
      editStatus: r.edit_status,
      procStatus: r.proc_status,
    }));
  }

  upsertRegion(db: Database.Database, r: TextRegion): void {
    db.prepare(
      `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation,
         language, bubble_id, confidence, locked, edit_status, proc_status)
       VALUES (@id, @pageId, @type, @bbox, @polygon, @direction, @script, @orientation,
         @language, @bubbleId, @confidence, @locked, @editStatus, @procStatus)
       ON CONFLICT(id) DO UPDATE SET type=@type, bbox=@bbox,
         confidence=@confidence,
         polygon=CASE
           -- P13-E04 (CASE رباعي الفروع — إغلاق B01/PL3-119 بلا تجميد أبدي):
           -- 1) قفل المستخدم صامد: لا دهس لمضلع منطقة مقفلة.
           WHEN regions.locked=1 THEN regions.polygon
           -- 2) مضلع جديد يعلو: الكشف (والتحرير النشط) يرسل polygon فيكتبه
           --    ما لم يطابق القائم حرفياً (استثناء بلا أثر لتحديثات المقاطع الأخرى).
           WHEN excluded.polygon IS NOT NULL AND (regions.polygon IS NULL OR excluded.polygon<>regions.polygon)
             THEN excluded.polygon
           -- 3) تقادم هندسي: تحر bbox (نقل/تحجيم المحرر — engineDispatch) بلا
           --    مضلع جديد ⇒ الإصفار NULL (polygon بكسل مطلق يقادم خارج المكان —
           --    S7): السقوط الكنسي إلى bbox فوراً، وكشف جديد يعيد الاشتقاق.
           WHEN regions.bbox<>excluded.bbox THEN NULL
           -- 4) لا دهس لما سواه: بقية التحديثات تحفظ المضلع القائم.
           ELSE regions.polygon END
       -- locked/edit_status/proc_status تبقى بيد المستخدم (P23/PL3-119)`,
    ).run({
      ...r,
      bbox: JSON.stringify(r.bbox),
      polygon: r.polygon ? JSON.stringify(r.polygon) : null,
      locked: r.locked ? 1 : 0,
    });
  }

  getMasks(db: Database.Database, pageId: string): Mask[] {
    const rows = db.prepare(`SELECT * FROM masks WHERE page_id = ?`).all(pageId) as any[];
    return rows.map((r) => ({
      id: r.id,
      pageId: r.page_id,
      layerId: r.layer_id,
      regionId: r.region_id,
      kind: r.kind,
      polygon: jsonParse(r.polygon, []),
      source: r.source,
    }));
  }

  // ---- سجل التراجع (يبقى بعد الإغلاق — درس R8) ----

  addHistory(db: Database.Database, e: Omit<HistoryEntry, 'id'>): HistoryEntry {
    const id = newId('h');
    db.prepare(
      `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      e.pageId,
      e.kind,
      JSON.stringify(e.payload),
      JSON.stringify(e.inverse),
      e.label,
      e.actor,
      e.providerId,
      e.ts,
      e.revision,
    );
    return { ...e, id };
  }

  listHistory(projectId: string): HistoryEntry[] {
    const { db } = this.openProject(projectId);
    try {
      // الأحدث أولاً ثم نعيد الترتيب الزمني — مراجعة R2 (كان يعرض الأقدم ٥٠٠ فقط)
      const rows = db
        .prepare(`SELECT * FROM history ORDER BY ts DESC LIMIT 500`)
        .all() as any[];
      return rows.reverse().map((r) => ({
        id: r.id,
        projectId,
        pageId: r.page_id,
        kind: r.kind,
        payload: jsonParse(r.payload, {}),
        inverse: jsonParse(r.inverse, {}),
        label: r.label,
        actor: r.actor,
        providerId: r.provider_id,
        ts: r.ts,
        revision: r.revision,
      }));
    } finally {
      db.close();
    }
  }

  // ---- ملفات الخطوط (PHASE 10 — قبولية #9: font_profiles موصولة) ----

  /** سرد ملفات الخطوط — projectId يُحقن عند القراءة (قاعدة لكل مشروع —
   *  النمط المتبع في listHistory/listJobs: لا عمود project_id في المخطط). */
  listFontProfiles(projectId: string): FontProfile[] {
    const { db } = this.openProject(projectId);
    try {
      const rows = db.prepare(`SELECT * FROM font_profiles ORDER BY rowid ASC`).all() as any[];
      return rows.map((r) => ({
        id: r.id,
        projectId,
        name: r.name,
        family: r.family,
        size: r.size,
        fallbackChain: jsonParse<string[]>(r.fallback_chain, []),
      }));
    } finally {
      db.close();
    }
  }

  /** نسخة بمرور قاعدة مفتوحة — لمسارات الوكيل/المسار الساخنة */
  getFontProfiles(db: Database.Database, projectId: string): FontProfile[] {
    const rows = db.prepare(`SELECT * FROM font_profiles ORDER BY rowid ASC`).all() as any[];
    return rows.map((r) => ({
      id: r.id,
      projectId,
      name: r.name,
      family: r.family,
      size: r.size,
      fallbackChain: jsonParse<string[]>(r.fallback_chain, []),
    }));
  }

  /** إنشاء/تحديث ملف خط — سلسلة الاحتياط JSON عند حدود TEXT (نمط layers.bbox) */
  upsertFontProfile(
    projectId: string,
    p: { id?: string; name: string; family: string; size: number; fallbackChain?: string[] },
  ): FontProfile {
    const { db } = this.openProject(projectId);
    try {
      const id = p.id ?? newId('fp');
      db.prepare(
        `INSERT INTO font_profiles (id, name, family, size, fallback_chain)
         VALUES (@id, @name, @family, @size, @fallbackChain)
         ON CONFLICT(id) DO UPDATE SET name=@name, family=@family, size=@size, fallback_chain=@fallbackChain`,
      ).run({
        id,
        name: p.name,
        family: p.family,
        size: p.size,
        fallbackChain: JSON.stringify(p.fallbackChain ?? []),
      });
      return { id, projectId, name: p.name, family: p.family, size: p.size, fallbackChain: p.fallbackChain ?? [] };
    } finally {
      db.close();
    }
  }

  deleteFontProfile(projectId: string, id: string): void {
    const { db } = this.openProject(projectId);
    try {
      db.prepare(`DELETE FROM font_profiles WHERE id = ?`).run(id);
    } finally {
      db.close();
    }
  }

  // ---- الوظائف ----

  upsertJob(db: Database.Database, job: JobRecord): void {
    db.prepare(
      `INSERT INTO jobs (id, chapter_id, page_ids, pipeline, mode, status, steps, current_step,
         current_page_id, progress, error, started_at, ended_at)
       VALUES (@id, @chapterId, @pageIds, @pipeline, @mode, @status, @steps, @currentStep,
         @currentPageId, @progress, @error, @startedAt, @endedAt)
       ON CONFLICT(id) DO UPDATE SET status=@status, steps=@steps, current_step=@currentStep,
         current_page_id=@currentPageId, progress=@progress, error=@error,
         -- (W4-A/V-1): started_at=COALESCE — الإدراج المبكر للفازة 03 (سلامة FK لحدث
         -- warn) يسبق ضبط startedAt؛ بدون هذا السطر تبقى مهام الاستئناف/no-op بNULL
         -- في قاعدة البيانات (تّهبط لذيل listJobs وتغادر نافذة الـ100)
         started_at=COALESCE(jobs.started_at, @startedAt), ended_at=@endedAt`,
    ).run({
      ...job,
      pageIds: JSON.stringify(job.pageIds),
      steps: JSON.stringify(job.steps),
      progress: JSON.stringify(job.progress),
      startedAt: job.startedAt,
      endedAt: job.endedAt,
    });
  }

  addJobEvent(db: Database.Database, jobId: string, kind: string, data: Record<string, unknown>): void {
    db.prepare(`INSERT INTO job_events (id, job_id, ts, kind, data) VALUES (?, ?, ?, ?, ?)`).run(
      newId('ev'),
      jobId,
      Date.now(),
      kind,
      JSON.stringify(data),
    );
  }

  /** STAGE 06 · PHASE 03 (FR-T6-001 · عزل الصفحة): تعليم صفحة فاشلة + إدراج حدث
   *  page-failed (السبب) في معاملة واحدة — نمط recordCleanupReview حرفياً: لا فرق
   *  اتصالين بين تحديث الحالة وإدراج الحدث (الثلمة التي رصدها تحليل الفازة).
   *  علامة 'failed' على pages.status ليست محطة محتوى بل خرج قابل للإصلاح: إعادة
   *  التشغيل تعيد معالجة الصفحة (تخطي الاستئناف يشمل 'exported' حصراً).
   *  (V03-5/m5): الحدث يحمل الحالة السابقة للصفحة — مرآة job-interrupted (L8:
   *  قابلية اشتقاق حالة المحتوى قبل الفشل من السجل وحده). */
  markPageFailed(db: Database.Database, jobId: string, pageId: string, step: string, error: string): void {
    const tx = db.transaction(() => {
      const previous = db.prepare(`SELECT status AS s FROM pages WHERE id = ?`).get(pageId) as
        | { s: string }
        | undefined;
      db.prepare(`UPDATE pages SET status = 'failed' WHERE id = ?`).run(pageId);
      db.prepare(`INSERT INTO job_events (id, job_id, ts, kind, data) VALUES (?, ?, ?, 'page-failed', ?)`).run(
        newId('ev'),
        jobId,
        Date.now(),
        JSON.stringify({ step, pageId, error, previousPageStatus: previous?.s ?? 'unknown' }),
      );
    });
    tx();
  }

  /** STAGE 06 · PHASE 03 (FR-T6-002 · S6-J): المسح الإقلاعي — كل مهمة حية متقادمة
   *  من جلسة منهارة (queued/running/paused/awaiting-user — كل الحالات الحية؛
   *  التجميد نصّ على running/paused والتوسيع الموثّق يشمل أختيهما الحيتين) تُعلَّم
   *  interrupted مع حدث job-interrupted يحمل الحالة السابقة (L8: سجل حتمي).
   *  fail-soft: فشل فتح مشروع واحد لا يمنع مسح البقية ولا يُسقط الإقلاع.
   *  يعيد العدد الكلي للصفوف المعلَّمة (شاهد الاختبار). لا يمر عبر listJobs —
   *  سقفه 100 صف (سقف listJobs في هذا الملف)؛ SQL مباشر بلا سقف. */
  sweepInterruptedJobs(): number {
    let swept = 0;
    for (const meta of this.listProjects()) {
      let db: Database.Database | null = null;
      try {
        db = openProjectDb(join(meta.dirPath, 'zenith.db'), SCHEMA);
        const conn = db; // التثبيت لنشر التضييق داخل إغلاق المعاملة
        const stale = conn
          .prepare(`SELECT id, status FROM jobs WHERE status IN ('queued','running','paused','awaiting-user')`)
          .all() as { id: string; status: string }[];
        if (stale.length === 0) continue;
        const tx = conn.transaction(() => {
          for (const row of stale) {
            conn.prepare(`UPDATE jobs SET status = 'interrupted', error = 'INTERRUPTED: stale live job swept at boot', ended_at = ? WHERE id = ?`).run(
              new Date().toISOString(),
              row.id,
            );
            conn.prepare(`INSERT INTO job_events (id, job_id, ts, kind, data) VALUES (?, ?, ?, 'job-interrupted', ?)`).run(
              newId('ev'),
              row.id,
              Date.now(),
              JSON.stringify({ reason: 'boot-sweep', previousStatus: row.status }),
            );
          }
        });
        tx();
        swept += stale.length;
      } catch (err) {
        // (V03-5/m2) مرئية التشخيص: فشل مسح مشروع لا يمنع البقية ولا الإقلاع،
        // لكنه لا يختفي بصمت — الصفوف المتقادمة ستبقى حية بلا مسح
        console.warn('[sweepInterruptedJobs] project sweep failed:', meta.id, err);
      } finally {
        db?.close();
      }
    }
    return swept;
  }

  listJobs(projectId: string): JobRecord[] {
    const { db } = this.openProject(projectId);
    try {
      const rows = db.prepare(`SELECT * FROM jobs ORDER BY started_at DESC LIMIT 100`).all() as any[];
      return rows.map((r) => ({
        id: r.id,
        projectId,
        chapterId: r.chapter_id,
        pageIds: jsonParse(r.page_ids, []),
        pipeline: r.pipeline,
        mode: r.mode,
        status: r.status,
        steps: jsonParse(r.steps, []) as StepState[],
        currentStep: r.current_step,
        currentPageId: r.current_page_id,
        progress: jsonParse(r.progress, { done: 0, total: 0 }),
        error: r.error,
        startedAt: r.started_at,
        endedAt: r.ended_at,
      }));
    } finally {
      db.close();
    }
  }

  /** P19 (قائمة مراجعة المحرر — بند المصفوفة المؤجل من #11/#12/#13): أحداث
   *  المهام للمشروع، أحدثها أولاً — مستهلك القناة jobs:events (ipc.ts) ويُغذي
   *  ReviewListPanel. قاعدة البيانات هي المشروع (نمط listJobs — لا مرشّح
   *  project_id)؛ JOIN jobs للسياق (pipeline/jobStatus) وLEFT يبقي الأحداث
   *  اليتيمة (وظيفة حُذفت) بnull لا إسقاطاً. limit محصور [1,1000] · افتراضي 200
   *  (حد قراءة واحد في استدعاء IPC — لا صفحات/مؤشرات: قائمة مراجعة لا دفتر
   *  أحداث). data JSON مُفسَّر بfallback كائن فارغ (نمط listJobs). */
  listJobEvents(projectId: string, opts: { limit?: number } = {}): JobEventRecord[] {
    const { db } = this.openProject(projectId);
    try {
      const limit = Math.max(1, Math.min(opts.limit ?? 200, 1000));
      const rows = db.prepare(
        `SELECT e.id AS id, e.job_id AS jobId, e.ts AS ts, e.kind AS kind, e.data AS data,
                j.pipeline AS pipeline, j.status AS jobStatus
         FROM job_events e LEFT JOIN jobs j ON j.id = e.job_id
         ORDER BY e.ts DESC LIMIT ?`,
      ).all(limit) as any[];
      return rows.map((r) => ({
        id: r.id,
        jobId: r.jobId,
        ts: r.ts,
        kind: r.kind,
        data: jsonParse(r.data, {} as Record<string, unknown>),
        pipeline: r.pipeline ?? null,
        jobStatus: r.jobStatus ?? null,
      }));
    } finally {
      db.close();
    }
  }

  // ---- نسخ احتياطي/استرجاع (non-destructive) ----

  backup(projectId: string): { file: string } {
    const meta = this.getMeta(projectId);
    if (!meta) throw new Error(`PROJECT_NOT_FOUND:${projectId}`);
    const files: Record<string, Uint8Array> = {};
    // مفاتيح POSIX دائماً ('/') — مراجعة R3: join ينتج '\' على Windows فيكسر restore
    const walk = (relParts: string[]) => {
      const abs = join(meta.dirPath, ...relParts);
      const st = statSync(abs);
      if (st.isDirectory()) {
        for (const e of readdirSync(abs)) walk([...relParts, e]);
      } else if (st.isFile() && st.size < 64 * 1024 * 1024) {
        files[relParts.join('/')] = new Uint8Array(readFileSync(abs));
      }
    };
    for (const entry of readdirSync(meta.dirPath)) {
      if (entry === 'backups') continue; // لا نسخ احتياطية داخل النسخ الاحتياطية
      walk([entry]);
    }
    const zipped = zipSync(files, { level: 6 });
    const file = join(meta.dirPath, 'backups', `backup-${Date.now()}.zip`);
    writeFileSync(file, zipped);
    return { file };
  }

  restore(projectId: string, zipFile: string): void {
    const meta = this.getMeta(projectId);
    if (!meta) throw new Error(`PROJECT_NOT_FOUND:${projectId}`);
    // P23/PL3-130+067: قبعات معلنة قبل التخصيص (فلتر fflate قبل new u8) —
    // قنبلة أرشيف داخل نسخة احتياطية لا تمر، ولا تُقتل العملية.
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(new Uint8Array(readFileSync(zipFile)), {
        filter: makeZipFilter({
          maxEntryDeclaredBytes: 64 * 1024 * 1024, // backup() نفسه لا يضع مدخلاً أكبر من 64MB
          maxTotalDeclaredBytes: 2 * 1024 * 1024 * 1024,
          maxEntries: 5000,
        }),
      });
    } catch (err) {
      if (err instanceof ZipCapsError) throw new Error(`UNSAFE_BACKUP_ARCHIVE:${err.message}`);
      throw err;
    }
    // السلامة: لا مسارات خارجة (المفاتيح نسبية دائماً في أرشيفنا) — نتحقق مع ذلك
    for (const key of Object.keys(entries)) {
      // P18-A1: ':' مرفوض أيضاً - فاصل ADS على NTFS (Zip-Slip-ADS) - نسخنا الذاتية POSIX بلا نقطتين
      if (key.includes('..') || key.startsWith('/') || key.includes('\\') || key.includes(':')) {
        throw new Error(`UNSAFE_BACKUP_ENTRY:${key}`);
      }
    }
    // P23/PL3-067: لا نكتب zenith.db قبل التحقق منه — قاعدة مسمومة تسمم originalPath
    // ثم تسلّب ملفات المستخدم إلى التصدير (سلسلة P21-08 الحية). تحقق كامل في ملف مؤقت.
    if (entries['zenith.db']) {
      validateRestoredProjectDb(meta.dirPath, entries['zenith.db']!);
    }
    for (const [rel, data] of Object.entries(entries)) {
      const target = join(meta.dirPath, rel);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, data);
    }
  }
}

/** الجداول الجوهرية التي لا يقوم بدونها مشروع — النسخ الأقدم تُقبل إن احتتها */
const RESTORE_REQUIRED_TABLES = [
  'project_state',
  'chapters',
  'pages',
  'layers',
  'text_blocks',
  'regions',
  'masks',
  'history',
];

/**
 * P23/PL3-067: تحقق قاعدة بيانات مشروع مستعادة قبل كتابتها في مكانها:
 * سلامة SQLite (quick_check) + وجود الجداول الجوهرية + احتواء original_path
 * داخل مجلد المشروع (يقطع سلسلة تسريب الملفات عبر exportRun).
 */
function validateRestoredProjectDb(projectDir: string, dbBytes: Uint8Array): void {
  const tmp = join(projectDir, `.restore-validate-${process.pid}-${Date.now()}.db`);
  writeFileSync(tmp, dbBytes);
  let db: Database.Database | null = null;
  try {
    try {
      db = new Database(tmp, { readonly: true });
    } catch (e) {
      throw new Error(`UNSAFE_BACKUP_DB:NOT_SQLITE:${String((e as Error).message).slice(0, 80)}`);
    }
    const check = (() => {
      try {
        return db!.pragma('quick_check', { simple: true });
      } catch (e) {
        // ملف ليس SQLite أصلاً → رسالة مميزة
        if (/not a database/i.test(String((e as Error).message))) {
          throw new Error(`UNSAFE_BACKUP_DB:NOT_SQLITE:${String((e as Error).message).slice(0, 60)}`);
        }
        throw new Error(`UNSAFE_BACKUP_DB:CORRUPT:${String((e as Error).message).slice(0, 60)}`);
      }
    })();
    if (check !== 'ok') {
      throw new Error(`UNSAFE_BACKUP_DB:CORRUPT:${String(check).slice(0, 80)}`);
    }
    const have = new Set(
      (db.prepare(`SELECT name FROM sqlite_master WHERE type='table'`).all() as { name: string }[]).map(
        (r) => r.name,
      ),
    );
    const missing = RESTORE_REQUIRED_TABLES.filter((t) => !have.has(t));
    if (missing.length > 0) {
      throw new Error(`UNSAFE_BACKUP_DB:SCHEMA:${missing.join(',')}`);
    }
    // احتواء original_path — كل صفحة يجب أن تشير إلى ملف داخل مجلد المشروع نفسه
    const rows = db.prepare(`SELECT id, original_path FROM pages`).all() as {
      id: string;
      original_path: string | null;
    }[];
    for (const r of rows) {
      if (typeof r.original_path === 'string' && r.original_path.length > 0) {
        if (!isPathInside(projectDir, r.original_path)) {
          throw new Error(`UNSAFE_BACKUP_DB:PATH_ESCAPE:${r.id}`);
        }
      }
    }
  } finally {
    try {
      db?.close();
    } catch {
      /* أفضل جهد */
    }
    try {
      rmSync(tmp, { force: true });
    } catch {
      /* أفضل جهد */
    }
  }
}

export function hashFile(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

export { newId, basename };
