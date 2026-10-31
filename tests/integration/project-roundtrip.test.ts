// اختبار تكاملي 3: حفظ/استرجاع المشروع + التعافي من كتابة مقطوعة (PHASE 14/21)
import { describe, expect, it } from 'vitest';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';

describe('Project round-trip & durability', () => {
  it('project-roundtrip-preserves-doc: إنشاء → تحرير → حفظ → إغلاق → فتح: كل شيء باقٍ', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 3 });

    // تحرير
    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const layerId = `${page.id}:L1`;
    ctx.projects.upsertLayer(db, {
      id: layerId,
      pageId: page.id,
      kind: 'text',
      name: 'حوار رئيسي',
      order: 5,
      visible: true,
      opacity: 1,
      origin: 'user',
      bbox: { x: 10, y: 20, w: 300, h: 100 },
    });
    // تحرير: طبقة نص + قناع (مراجعة R6: round-trip الأقنعة)
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`,
      layerId,
      regionId: null,
      text: 'تجربة الحفظ والاسترجاع',
      style: { ...DEFAULT_TEXT_STYLE },
      renderedAt: null,
    });
    db.prepare(
      `INSERT INTO masks (id, page_id, layer_id, region_id, kind, polygon, source) VALUES (?, ?, NULL, NULL, 'clean', ?, 'manual')`,
    ).run('mask-1', page.id, JSON.stringify([[1, 2], [3, 4], [5, 6], [1, 2]]));
    ctx.projects.addHistory(db, {
      projectId: meta.id,
      pageId: page.id,
      kind: 'layer:add',
      payload: { layerId },
      inverse: { layerId },
      label: 'إضافة طبقة',
      actor: 'user',
      providerId: null,
      ts: Date.now(),
      revision: 1,
    });
    db.close();
    ctx.projects.saveProject(meta.id);

    // إغلاق ثم فتح (عملية جديدة فعلياً)
    const reopened = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(reopened.db, chapterId);
      expect(pages.length).toBe(3);
      expect(pages.map((p) => p.order)).toEqual([0, 1, 2]);
      const layers = ctx.projects.getLayers(reopened.db, page.id);
      expect(layers.length).toBe(1);
      expect(layers[0]!.name).toBe('حوار رئيسي');
      const blocks = ctx.projects.getTextBlocks(reopened.db, page.id);
      expect(blocks[0]!.text).toBe('تجربة الحفظ والاسترجاع');
      expect(blocks[0]!.style.direction).toBe('rtl');
      const masks = ctx.projects.getMasks(reopened.db, page.id);
      expect(masks.length).toBe(1); // القناع باقٍ
      expect(masks[0]!.polygon).toEqual([[1, 2], [3, 4], [5, 6], [1, 2]]);
      const history = ctx.projects.listHistory(meta.id);
      expect(history.length).toBe(1);
      expect(history[0]!.kind).toBe('layer:add');
    } finally {
      reopened.db.close();
    }

    // الملفات الأصلية بقيت سليمة
    expect(existsSync(page.originalPath)).toBe(true);
  });

  it('project-recovers-from-torn-write: أحدث لقطة تالفة → اللقطة السابقة تعمل (نمط koharu-storage)', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1 });
    // مراجعتان → لقطتان A و B
    ctx.projects.saveProject(meta.id);
    ctx.projects.saveProject(meta.id);

    // أفسد الأحدث (أيّهما كان)
    const a = join(meta.dirPath, 'state-a.json');
    const b = join(meta.dirPath, 'state-b.json');
    const revA = readARev(a);
    const revB = readARev(b);
    const newest = revA! >= revB! ? a : b;
    writeFileSync(newest, '{CORRUPTED!!!', 'utf8');

    const snap = ctx.projects.loadSnapshotRevision(meta.dirPath);
    expect(snap.revision).toBe(1); // اللقطة السابقة السليمة (مراجعة 1) بعد تلف الأحدث (مراجعة 2)
    expect(snap.recoveredFromTornWrite).toBe(true);

    // المشروع يفتح طبيعياً رغم تلف اللقطة (المصدر الحقيقي هو SQLite)
    const opened = ctx.projects.openProject(meta.id);
    expect(opened.meta.id).toBe(meta.id);
    opened.db.close();
  });

  it('backup & restore: نسخة احتياطية كاملة تعيد كل شيء', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2 });
    ctx.projects.saveProject(meta.id);
    const { file } = ctx.projects.backup(meta.id);
    expect(existsSync(file)).toBe(true);

    // استرجاع فوق نفس المشروع
    ctx.projects.restore(meta.id, file);
    const opened = ctx.projects.openProject(meta.id);
    try {
      expect(ctx.projects.listPages(opened.db, chapterId).length).toBe(2);
    } finally {
      opened.db.close();
    }
  });

  it('setMode على المستويات الثلاثة (مشروع/فصل/صفحة) — إيقاف ترجمة صفحة منفردة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const { db } = ctx.projects.openProject(meta.id);
    const page1 = ctx.projects.listPages(db, chapterId)[0]!;
    db.close();

    ctx.projects.setMode(meta.id, 'page', page1.id, 'editing');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const p1 = ctx.projects.getPageById(db2, page1.id)!;
      expect(p1.mode).toBe('editing'); // الصفحة أوقفت الترجمة
      const p2 = ctx.projects.listPages(db2, chapterId)[1]!;
      expect(p2.mode).toBeNull(); // ترث الفصل/المشروع
    } finally {
      db2.close();
    }
    ctx.projects.setMode(meta.id, 'project', null, 'editing');
    expect(ctx.projects.getMeta(meta.id)!.mode).toBe('editing');
  });
});

function readARev(f: string): number | null {
  try {
    return (JSON.parse(readFileSync(f, 'utf8')) as { revision: number }).revision;
  } catch {
    return null;
  }
}
