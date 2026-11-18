// STAGE 06 · PHASE 08 — شهود عائلة cleanup في الطابور الموحد (FR-T6-012/013).
// السباكة فوق مخزن حقيقي (قاعدة مشروع فعلية) موسومة بقاعدة 20: لا جودة محتوى
// تُدَّعى. التغطية: (1) المنتج — enqueueCleanupReviewQueueItem يدرج بنداً
// مربوطاً بالمصنوع (region_id=artifactId)؛ (2) الحسم — settleCleanupQueueRow
// يغلق بند المصنوع بقرار بشري موسوم؛ (3) اليُتم المزدوج — حذف الصفحة يقتل
// المهمة (CASCADE القائم) ويُبقي بند الطابور (بلا CASCADE عمداً) يُقرأ
// orphaned وقرار DECIDED عليه مرفوض مصنَّفاً والاستبعاد البشري مسموح.
// مسار القبول الكامل (runCompositionAccept ببواباته الست عشرة) تحمله بطارية
// cleanup-channels القائمة فوق نفس الدالة — الطابور يسلكها لا يستنسخها
// (يثبته tests/unit/queue-routing-guard.test.ts).
import { describe, it, expect } from 'vitest';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import {
  enqueueReviewItem,
  listReviewQueue,
  countOpenReviewItems,
  decideReviewItem,
} from '../../src/main/services/queue/queueStore';
import Database from 'better-sqlite3';
import { settleCleanupQueueRow } from '../../src/main/services/queue/queueStore';
import { enqueueCleanupReviewQueueItem } from '../../src/main/services/cleaning/cleanupStore';

function seedCleanupJob(db: Database.Database, jobId: string, pageId: string): void {
  db.prepare(
    `INSERT INTO cleanup_jobs (id, page_id, scope, region_ids, intent, method, status, image_hash, request, provider_meta, created_at, updated_at)
     VALUES (?, ?, 'region', '[]', 'manual-repair', 'inpaint', 'REVIEW_REQUIRED', 'hash-x', '{}', '{}', ?, ?)`,
  ).run(jobId, pageId, new Date().toISOString(), new Date().toISOString());
}

describe('FR-T6-012/013 — عائلة cleanup في الطابور الموحد', () => {
  it('المنتج: هبوط مهمة في REVIEW_REQUIRED يدرج بنداً مربوطاً بالمصنوع', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pageId = ctx.projects.listPages(db, chapterId).map((p) => p.id)[0]!;
      seedCleanupJob(db, 'cj-1', pageId);
      enqueueCleanupReviewQueueItem(db, 'cj-1', 'art-1', 'مصنوع إصلاح يدوي بانتظار مراجعتك');
      const items = listReviewQueue(db, 50);
      expect(items).toHaveLength(1);
      expect(items[0]!.family).toBe('cleanup');
      expect(items[0]!.regionId).toBe('art-1');
      expect(items[0]!.pageId).toBe(pageId);
      expect(items[0]!.reasonCode).toBe('REVIEW_REQUIRED');
      expect(items[0]!.orphaned).toBe(true); // مصنوع غير مزروع بعد ⇒ يُقرأ يتيماً (صيد W21-D/V4: يُتم المصنوع مكشوف لا الصفحة وحدها)
      expect(items[0]!.attempts).toBe(1);
    } finally {
      db.close();
    }
  });

  it('الحسم: settleCleanupQueueRow يغلق بند المصنوع بوسم بشري — لا زومبي بين السطحين', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pageId = ctx.projects.listPages(db, chapterId).map((p) => p.id)[0]!;
      seedCleanupJob(db, 'cj-2', pageId);
      enqueueCleanupReviewQueueItem(db, 'cj-2', 'art-2', 'بانتظار مراجعة');
      const id = listReviewQueue(db, 1)[0]!.id;
      expect(settleCleanupQueueRow(db, 'art-2', 'DECIDED')).toBe(1);
      expect(countOpenReviewItems(db)).toBe(0);
      const row = db.prepare(`SELECT status, decided_by FROM review_queue WHERE id = ?`).get(id) as { status: string; decided_by: string };
      expect(row.status).toBe('DECIDED');
      expect(row.decided_by).toBe('user'); // L5 — القرار بشري حصراً
      expect(settleCleanupQueueRow(db, 'art-2', 'DISMISSED')).toBe(0); // لا زومبي: الحسم الثاني لا يلمس شيئاً
    } finally {
      db.close();
    }
  });

  it('FR-T6-013: حذف الصفحة يقتل المهمة ويُبقي البند يتيماً — DECIDED مرفوض، DISMISSED مسموح (لا خلود)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pageIds = ctx.projects.listPages(db, chapterId).map((p) => p.id);
      seedCleanupJob(db, 'cj-3', pageIds[1]!);
      enqueueCleanupReviewQueueItem(db, 'cj-3', 'art-3', 'بانتظار مراجعة على صفحة ستُحذف');
      expect(countOpenReviewItems(db)).toBe(1);
      // المهمة تموت بتسلسل CASCADE القائم — البند لا يموت (بلا CASCADE عمداً)
      expect((db.prepare(`SELECT COUNT(*) c FROM cleanup_jobs WHERE id='cj-3'`).get() as { c: number }).c).toBe(1);
      db.close();
      ctx.projects.deletePage(meta.id, pageIds[1]!);
      const db2 = ctx.projects.openProject(meta.id).db;
      try {
        expect((db2.prepare(`SELECT COUNT(*) c FROM cleanup_jobs WHERE id='cj-3'`).get() as { c: number }).c).toBe(0); // ماتت بالمهمة
        expect(countOpenReviewItems(db2)).toBe(1); // البند باقٍ — fail-visible لا ابتلاع
        const item = listReviewQueue(db2, 50)[0]!;
        expect(item.orphaned).toBe(true); // الصفحة والمصنوع كلاهما مفقود
        expect(decideReviewItem(db2, item.id, 'DECIDED')).toBe('QUEUE_ORPHANED'); // قرار حامل للتنفيذ ⇒ رفض مصنَّف
        expect(countOpenReviewItems(db2)).toBe(1); // لم يُحسم بالرفض
        expect(decideReviewItem(db2, item.id, 'DISMISSED')).toBe('ok'); // الاستبعاد البشري مسموح — لا خلود
        expect(countOpenReviewItems(db2)).toBe(0);
      } finally {
        db2.close();
      }
    } catch (e) {
      db.close();
      throw e;
    }
  });

  it('صيد W21-A/ث3: هوية الفصل في مفتاح ديدب الميزانية — الفصلان بندان لا بند واحد', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      expect(enqueueReviewItem(db, { family: 'chapter-budget', regionId: 'ch-a', reasonCode: 'CHAPTER_BUDGET_EXHAUSTED', reason: 'سقف الفصل الأول' })).toBe(true);
      expect(enqueueReviewItem(db, { family: 'chapter-budget', regionId: 'ch-b', reasonCode: 'CHAPTER_BUDGET_EXHAUSTED', reason: 'سقف الفصل الثاني' })).toBe(true);
      expect(countOpenReviewItems(db)).toBe(2); // الفصل الثاني لا يُبتلع بالأول
      expect(enqueueReviewItem(db, { family: 'chapter-budget', regionId: 'ch-a', reasonCode: 'CHAPTER_BUDGET_EXHAUSTED', reason: 'استنفاد ثانٍ للفصل الأول' })).toBe(false); // ديدب يضخم لا يكرر
      expect(countOpenReviewItems(db)).toBe(2);
      const a = listReviewQueue(db, 50).find((i) => i.regionId === 'ch-a')!;
      expect(a.attempts).toBe(2); // «استنفاد ثانٍ ⇒ بند exhausted لا إعادة إدراج»
    } finally {
      db.close();
    }
  });
});
