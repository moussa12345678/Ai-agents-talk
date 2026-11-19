// ملفات الخطوط: الاستمرارية والهجرات — STAGE 04 · PHASE 10 (قبولية #9)
//
// font_profiles خامدة منذ الخط القاعدي (S4-004) — تُنشط هنا: CRUD كامل عبر
// ProjectService مع حقن projectId عند القراءة (قاعدة لكل مشروع — نمط listHistory)،
// ومُشغّل الهجرات user_version يُثبَّت بمقطوعة «قاعدة قديمة → فتح → ترقية».
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectService } from '@main/services/projects/projectService';
import { openAppDb, openProjectDb } from '@main/db/database';
import { PROJECT_SCHEMA } from '@main/db/schema';

function makeCtx() {
  const root = mkdtempSync(join(tmpdir(), 'zenith-fp-'));
  const appDb = openAppDb(join(root, 'app.db'));
  return { root, appDb, projects: new ProjectService(appDb, join(root, 'projects')) };
}

describe('font profiles persistence (acceptance #9 — PHASE 10)', () => {
  it('دورة كاملة: إنشاء → سرد → تحديث (تعارض id) → حذف — مع حقن projectId', () => {
    const ctx = makeCtx();
    const meta = ctx.projects.createProject('مشروع الخطوط', 'editing');
    const created = ctx.projects.upsertFontProfile(meta.id, {
      name: 'حوار',
      family: 'Noto Naskh Arabic',
      size: 20,
      fallbackChain: ['Noto Sans Arabic'],
    });
    expect(created.id).toMatch(/^fp_/); // نمط newId: بادئة_طابع_عشوائي
    expect(created.projectId).toBe(meta.id); // حقن عند القراءة — لا عمود في المخطط
    expect(created.fallbackChain).toEqual(['Noto Sans Arabic']);
    // سرد
    let list = ctx.projects.listFontProfiles(meta.id);
    expect(list).toHaveLength(1);
    expect(list[0]!.name).toBe('حوار');
    // تحديث بتعارض id (upsert)
    ctx.projects.upsertFontProfile(meta.id, {
      id: created.id,
      name: 'حوار محدث',
      family: 'Noto Sans Arabic',
      size: 22,
      fallbackChain: [],
    });
    list = ctx.projects.listFontProfiles(meta.id);
    expect(list).toHaveLength(1); // لا تكرار
    expect(list[0]!.name).toBe('حوار محدث');
    expect(list[0]!.family).toBe('Noto Sans Arabic');
    // ملف ثانٍ ثم حذف الأول
    const second = ctx.projects.upsertFontProfile(meta.id, { name: 'تأثيرات', family: 'Noto Sans Arabic', size: 28 });
    expect(ctx.projects.listFontProfiles(meta.id)).toHaveLength(2);
    ctx.projects.deleteFontProfile(meta.id, created.id);
    const after = ctx.projects.listFontProfiles(meta.id);
    expect(after).toHaveLength(1);
    expect(after[0]!.id).toBe(second.id);
  });

  it('عبر الفتح والإغلاق: الاستمرارية على القرص (round-trip)', () => {
    const ctx = makeCtx();
    const meta = ctx.projects.createProject('مشروع الاستمرارية', 'editing');
    ctx.projects.upsertFontProfile(meta.id, {
      name: 'عناوين',
      family: 'Noto Naskh Arabic',
      size: 32,
      fallbackChain: ['Noto Sans Arabic', 'Noto Naskh Arabic'],
    });
    // خدمة جديدة على نفس القرص (محاكاة إعادة تشغيل)
    const reopened = new ProjectService(ctx.appDb, join(ctx.root, 'projects'));
    const list = reopened.listFontProfiles(meta.id);
    expect(list).toHaveLength(1);
    expect(list[0]!.fallbackChain).toEqual(['Noto Sans Arabic', 'Noto Naskh Arabic']);
  });

  it('JSON تالف في fallback_chain → [] دفاعياً (لا انفجار)', () => {
    const ctx = makeCtx();
    const meta = ctx.projects.createProject('مشروع التلف', 'editing');
    const created = ctx.projects.upsertFontProfile(meta.id, { name: 'أ', family: 'Noto Naskh Arabic', size: 20 });
    // حقن تلف مباشر في العمود
    const { db } = ctx.projects.openProject(meta.id);
    try {
      db.prepare(`UPDATE font_profiles SET fallback_chain = '{ليس JSON' WHERE id = ?`).run(created.id);
    } finally {
      db.close();
    }
    const list = ctx.projects.listFontProfiles(meta.id);
    expect(list[0]!.fallbackChain).toEqual([]); // jsonParse الدفاعي
  });

  it('الهجرة: قاعدة قديمة (user_version=1) → فتح → ختم آخر السلسلة + البيانات باقية', () => {
    const root = mkdtempSync(join(tmpdir(), 'zenith-mig-'));
    const file = join(root, 'old.db');
    // ابنِ قاعدة بالمخطط القديم (نفس PROJECT_SCHEMA — الجدول منذ القاعدة القاعدي)
    // وختم يدوي user_version=1 (قاعدة ما قبل PHASE 10) + صف مزروع — يُرقّى لآخر السلسلة (v5 حالياً)
    const old = new Database(file);
    old.exec(`
      CREATE TABLE IF NOT EXISTS font_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        family TEXT NOT NULL,
        size REAL NOT NULL,
        fallback_chain TEXT NOT NULL DEFAULT '[]'
      );
      INSERT INTO font_profiles (id, name, family, size, fallback_chain)
        VALUES ('fp-legacy', 'قديم', 'Noto Naskh Arabic', 18, '["Noto Sans Arabic"]');
    `);
    old.pragma('user_version = 1');
    old.close();
    // الفتح عبر openProjectDb → المُشغّل يرفع إلى آخر السلسلة (فازة 05: v5) والبيانات باقية
    const db = openProjectDb(file, PROJECT_SCHEMA);
    try {
      expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)
      const row = db.prepare(`SELECT * FROM font_profiles WHERE id = 'fp-legacy'`).get() as any;
      expect(row.name).toBe('قديم');
      expect(row.fallback_chain).toBe('["Noto Sans Arabic"]');
      // والكتابة تعمل بعد الهجرة
      db.prepare(
        `INSERT INTO font_profiles (id, name, family, size, fallback_chain) VALUES ('fp-new', 'جديد', 'x', 20, '[]')`,
      ).run();
    } finally {
      db.close();
    }
    // إعادة الفتح: لا تكرار هجرة (النسخة محفوظة)
    const again = openProjectDb(file, PROJECT_SCHEMA);
    try {
      expect(again.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)
      const count = (again.prepare(`SELECT COUNT(*) c FROM font_profiles`).get() as any).c;
      expect(count).toBe(2);
    } finally {
      again.close();
    }
  });

  it('قاعدة جديدة تُختم مباشرة عبر المُشغّل (لا حالة وسيطة)', () => {
    const root = mkdtempSync(join(tmpdir(), 'zenith-new-'));
    const file = join(root, 'fresh.db');
    writeFileSync(file, ''); // ملف فارغ — SQLite ينشئ من الصفر
    const db = openProjectDb(file, PROJECT_SCHEMA);
    try {
      // CREATE يختم 1 (الخط القاعدي) ثم المُشغّل يرفع إلى 3 مباشرة
      expect(db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)
    } finally {
      db.close();
    }
  });
});
