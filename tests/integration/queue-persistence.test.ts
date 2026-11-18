// STAGE 06 · PHASE 07 — شهود مثابرة الطابور الموحد (FR-T6-010 · صف المصفوفة 14 · سدّ S6-M)
// البنود تسكن قاعدة المشروع (هجرة v7): إدراج كل منتج عبر المخزن ⇒ إعادة فتح
// تبقى؛ dedup بالنهر الفريد الجزئي؛ القرار أحادي الاتجاه برفض مصنَّف؛ حذف
// المالك لا يبتلع البند (S6-Q — تصميم بلا CASCADE)؛ إسقاط AgentState مشتق
// دائماً. موسوم (قاعدة 20): سباكة فوق مخزن — لا جودة محتوى تُدَّعى.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import { InMemoryUsageStore } from '../../src/main/services/ai/gateway';
import { ZenithAgent } from '../../src/main/services/agent/zenithAgent';
import {
  enqueueReviewItem,
  listReviewQueue,
  countOpenReviewItems,
  decideReviewItem,
  agentQueueProjection,
} from '../../src/main/services/queue/queueStore';

const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

async function makeRig() {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
  const { db } = ctx.projects.openProject(meta.id);
  const pageIds = ctx.projects.listPages(db, chapterId).map((p) => p.id);
  return { ctx, meta, pageIds, db };
}

describe('FR-T6-010 — الطابور الموحد المثابر (مصفوفة القبول 14)', () => {
  it('الإدراج والقراءة والدورة والديدب — الميكانيكا الكاملة فوق مشروع حقيقي', async () => {
    const rig = await makeRig();
    const { db, pageIds } = rig;
    try {
      // (1) إدراج منتجَي عائلتين
      expect(enqueueReviewItem(db, { family: 'qc', pageId: pageIds[0]!, reasonCode: 'OVERFLOW_GEO', reason: 'النص يجاوز الشريط (تكبير ×1.250)' })).toBe(true);
      expect(enqueueReviewItem(db, { family: 'chapter-budget', reasonCode: 'CHAPTER_BUDGET_EXHAUSTED', reason: 'سقف الفصل مستنفد — الشبكة متوقفة عند الرفض' })).toBe(true);
      expect(countOpenReviewItems(db)).toBe(2);
      const items = listReviewQueue(db, 50);
      expect(items).toHaveLength(2);
      expect(items[0]!.family).toBe('qc');
      expect(items[0]!.pageId).toBe(pageIds[0]);
      expect(items[0]!.status).toBe('OPEN');
      expect(items[0]!.reason).toContain('يجاوز');

      // (2) dedup: نفس المفتاح (عائلة/صفحة/منطقة/كود) ⇒ لا ازدواج
      expect(enqueueReviewItem(db, { family: 'qc', pageId: pageIds[0]!, reasonCode: 'OVERFLOW_GEO', reason: 'النص يجاوز الشريط (تكبير ×1.900)' })).toBe(false);
      expect(countOpenReviewItems(db)).toBe(2);

      // (3) كود مختلف ⇒ بند جديد (النص الحر ليس المفتاح)
      expect(enqueueReviewItem(db, { family: 'qc', pageId: pageIds[0]!, reasonCode: 'CJK_FONT_MISSING', reason: 'CJK بلا خط — سيرسم 20 توفو' })).toBe(true);
      expect(countOpenReviewItems(db)).toBe(3);

      // (4) القرار أحادي الاتجاه برفض مصنَّف — decided_by بشري حصراً
      const id1 = listReviewQueue(db, 1)[0]!.id;
      expect(decideReviewItem(db, id1, 'DECIDED')).toBe('ok');
      expect(decideReviewItem(db, id1, 'DISMISSED')).toBe('QUEUE_ALREADY_DECIDED');
      expect(decideReviewItem(db, 'rq_ghost', 'DISMISSED')).toBe('QUEUE_NOT_FOUND');
      expect(countOpenReviewItems(db)).toBe(2);
      const row = db.prepare(`SELECT decided_by, status FROM review_queue WHERE id = ?`).get(id1) as { decided_by: string; status: string };
      expect(row.decided_by).toBe('user');
      expect(row.status).toBe('DECIDED');

      // (5) DISMISS ثم نفس العيب ⇒ بند جديد (لا تكتيم دائماً — الفهرس الجزئي)
      const id2 = listReviewQueue(db, 1)[0]!.id;
      expect(decideReviewItem(db, id2, 'DISMISSED')).toBe('ok');
      expect(enqueueReviewItem(db, { family: 'qc', pageId: pageIds[0]!, reasonCode: 'OVERFLOW_GEO', reason: 'النص يجاوز الشريط (تكبير ×2.100)' })).toBe(true);
      expect(countOpenReviewItems(db)).toBe(2);

      // (FR-T6-014): عدّاد التكرار المثابر — ديدب ضخّم (+1) وإعادة الفتح ورثت (1+MAX=3)
      const reopened = db.prepare(
        `SELECT attempts FROM review_queue WHERE reason_code = 'OVERFLOW_GEO' AND status = 'OPEN'`,
      ).get() as { attempts: number };
      expect(reopened.attempts).toBe(3);

      // (6) FR-T6-013 (سدّ S6-Q سلوكياً): بند على صفحة ستُحذف — لا ابتلاع بل
      // قراءة يتيمة وقرار حامل للتنفيذ مرفوض مصنَّفاً والاستبعاد البشري مسموح
      expect(enqueueReviewItem(db, { family: 'qc', pageId: pageIds[1]!, reasonCode: 'SHAPE_INVALID', reason: 'مضلع فاسد على الصفحة الثانية' })).toBe(true);
      const beforeDelete = countOpenReviewItems(db);
      rig.ctx.projects.deletePage(rig.meta.id, pageIds[1]!);
      expect(countOpenReviewItems(db)).toBe(beforeDelete); // لا CASCADE — البند باقٍ
      const orphan = listReviewQueue(db, 50).find((i) => i.pageId === pageIds[1]!)!;
      expect(orphan).toBeTruthy();
      expect(orphan.orphaned).toBe(true);
      expect(orphan.status).toBe('OPEN');
      expect(decideReviewItem(db, orphan.id, 'DECIDED')).toBe('QUEUE_ORPHANED');
      expect(countOpenReviewItems(db)).toBe(beforeDelete); // الرفض لا يحسم
      expect(decideReviewItem(db, orphan.id, 'DISMISSED')).toBe('ok'); // لا خلود
      expect(countOpenReviewItems(db)).toBe(beforeDelete - 1);

      // (7) الإسقاط مشتق: بنود OPEN فقط وبالشكل القديم {pageId, reason}
      const proj = agentQueueProjection(db);
      expect(proj.every((p) => typeof p.pageId === 'string' && p.reason.length > 0)).toBe(true);
      expect(proj).toHaveLength(2);
    } finally {
      db.close();
    }
  });

  it('المثابرة: إعادة فتح المشروع ترى البنود بالبايت (إعادة تشغيل ⇒ يبقى)', async () => {
    const rig = await makeRig();
    const { db, meta, pageIds } = rig;
    try {
      enqueueReviewItem(db, { family: 'qc', pageId: pageIds[0]!, reasonCode: 'SHAPE_INVALID', reason: 'مضلع فاسد — سقطت الملاءمة إلى bbox' });
      const before = JSON.stringify(listReviewQueue(db, 50));
      db.close();
      const reopened = rig.ctx.projects.openProject(meta.id).db;
      try {
        expect(JSON.stringify(listReviewQueue(reopened, 50))).toBe(before);
        expect(countOpenReviewItems(reopened)).toBe(1);
      } finally {
        reopened.close();
      }
    } catch (e) {
      db.close();
      throw e;
    }
  });

  it('الإسقاط عبر وكيل جديد فوق المشروع — reloadReviewQueue يملأ الحالة من الجدول', async () => {
    const rig = await makeRig();
    const { db, meta, pageIds } = rig;
    try {
      enqueueReviewItem(db, { family: 'qc', pageId: pageIds[0]!, reasonCode: 'FLOOR_REACHED', reason: 'وصلت أرضية القراءة (10px) والنص لا يلائم' });
    } finally {
      db.close();
    }
    const gw = new (await import('../../src/main/services/ai/gateway')).AiGateway(
      {} as never,
      new InMemoryUsageStore(),
    );
    const agent = new ZenithAgent(rig.ctx.projects, gw, {} as never, FONTS_DIR);
    expect(agent.getState().reviewQueue).toHaveLength(0); // RAM فارغة قبل التحميل
    agent.onProjectOpened(meta.id); // الباب الحقيقي: يختم الهوية ثم يجلب الإسقاط
    const q = agent.getState().reviewQueue;
    expect(q).toHaveLength(1);
    expect(q[0]!.reason).toContain('أرضية القراءة');
  });

  it('سقف الإسقاط: 60 بنداً ⇒ الإسقاط 50 حصراً (البث لا يحمل الجدول كاملاً)', async () => {
    const rig = await makeRig();
    const { db } = rig;
    try {
      for (let i = 0; i < 60; i++) {
        enqueueReviewItem(db, { family: 'qc', reasonCode: `OP_FAILED_${i}`, reason: `فشل تجريبي ${i}` });
      }
      expect(countOpenReviewItems(db)).toBe(60);
      expect(agentQueueProjection(db)).toHaveLength(50);
    } finally {
      db.close();
    }
  });
});
