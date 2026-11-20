// ═══════════════════════════════════════════════════════════════════════════
// tests/integration/agent-apply-font-chapter-s6ac.test.ts — S6-AC (MEDIUM):
// apply-font كان يكتب عبر كل الفصول — «اجعل جميع الخطوط متناسقة» فوق فصل
// يفتح كتل نصوص فصول أخرى ويُعدِّلها أيضاً (عبور حدود الفصل).
// الإصلاح: التطبيق محصور بفصل السياق — الفصل المعروض صراحةً، وإلا فصل
// الصفحة المعروضة، وبلا الاثنين رفض أمين بلا أي كتابة (نمط S6-C).
// استثناء المناطق المثبتة يبقى كما هو، وسجل التاريخ يبقى كما هو.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import { ZenithAgent, type PipelineRunner } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages } from '../helpers/context';

type Ctx = ReturnType<typeof makeContext>;

function makeRunner(): PipelineRunner {
  return {
    run: async (req) => ({
      id: `job_${Date.now()}`,
      projectId: req.projectId,
      chapterId: req.chapterId,
      pageIds: req.pageIds ?? [],
      pipeline: req.pipeline,
      mode: 'editing',
      status: 'completed',
      steps: [],
      currentStep: null,
      currentPageId: null,
      progress: { done: 0, total: 0 },
      error: null,
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
    }),
    control: async () => ({}) as any,
  };
}

function makeAgent(ctx: Ctx): ZenithAgent {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  registry.upsert({ ...mock, enabled: true });
  const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
  return new ZenithAgent(ctx.projects, gateway, makeRunner(), 'resources/fonts');
}

/** غرس كتلة نص واحدة بأسلوب قديم على صفحة (طبقة + كتلة) عبر SQL الحقيقي */
function plantBlock(ctx: Ctx, projectId: string, pageId: string, tag: string) {
  const { db } = ctx.projects.openProject(projectId);
  try {
    db.prepare(`INSERT INTO layers (id, page_id, kind, name, sort_order, visible, opacity, origin)
                VALUES (?, ?, 'text', 'طبقة', 1, 1, 1, 'user')`).run(`L:${tag}`, pageId);
    db.prepare(`INSERT INTO text_blocks (id, layer_id, region_id, text, style, rendered_at)
                VALUES (?, ?, NULL, 'نص أصلي', ?, NULL)`).run(
      `TB:${tag}`,
      `L:${tag}`,
      JSON.stringify({ fontFamily: 'OldFont', fontSize: 24, color: '#000000' }),
    );
  } finally {
    db.close();
  }
}

function fontOfProject(ctx: Ctx, projectId: string): string[] {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (db.prepare(`SELECT style FROM text_blocks ORDER BY id`).all() as { style: string }[]).map(
      (r) => JSON.parse(r.style).fontFamily,
    );
  } finally {
    db.close();
  }
}

function historyCount(ctx: Ctx, projectId: string, kind: string): number {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (db.prepare(`SELECT COUNT(*) c FROM history WHERE kind = ?`).get(kind) as any).c;
  } finally {
    db.close();
  }
}

describe('S6-AC — apply-font محصور بفصل السياق ولا يعبر الفصول', () => {
  it('فصل صريح: الخط يُطبق على فصله فقط — كتل الفصل الآخر بأسلوبها القديم', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    const pageA = ctx.projects.listPages(db, chapterId)[0]!;
    const otherCh = ctx.projects.addChapter(meta.id, 'الفصل الثاني');
    const otherPage = ctx.projects.insertPage(db, { chapterId: otherCh.id, order: 0, fileName: 'other.png', originalPath: `${meta.dirPath}/other.png`, width: 600, height: 900, hash: 'other' });
    db.close();
    plantBlock(ctx, meta.id, pageA.id, 'a1');
    plantBlock(ctx, meta.id, otherPage.id, 'o1');

    const agent = makeAgent(ctx);
    const res = await agent.executeCommand(
      { intent: 'apply-font', scope: 'chapter', params: { fontFamily: 'Amiri' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اجعل الخطوط متناسقة' },
    );
    expect(res.note).toContain('Amiri');

    const fonts = fontOfProject(ctx, meta.id).sort();
    expect(fonts).toEqual(['Amiri', 'OldFont']);
    expect(fontOfProject(ctx, meta.id).filter((f) => f === 'Amiri')).toHaveLength(1);
  });

  it('chapterId غير معروف مع pageId: الاشتقاق من فصل الصفحة المعروضة — لا عبور ولا تخمين أول فصل', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    const pageB = ctx.projects.addChapter(meta.id, 'الفصل الثاني') && null;
    void pageB;
    const otherCh = ctx.projects.addChapter(meta.id, 'الفصل الثالث');
    const page = ctx.projects.insertPage(db, { chapterId: otherCh.id, order: 0, fileName: 'third.png', originalPath: `${meta.dirPath}/third.png`, width: 600, height: 900, hash: 't' });
    db.close();
    plantBlock(ctx, meta.id, page.id, 'p1');
    void chapterId;

    const agent = makeAgent(ctx);
    const res = await agent.executeCommand(
      { intent: 'apply-font', scope: 'chapter', params: { fontFamily: 'Cairo' } },
      { projectId: meta.id, chapterId: null, pageId: page.id, regionId: null, raw: 'اجعل الخطوط متناسقة' },
    );
    expect(res.note).toContain('Cairo');
    expect(fontOfProject(ctx, meta.id)).toEqual(['Cairo']);
  });

  it('بلا فصل وبلا صفحة: رفض أمين — لن أخمّن — بلا أي كتابة في أي كتلة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    const pageA = ctx.projects.listPages(db, chapterId)[0]!;
    db.close();
    plantBlock(ctx, meta.id, pageA.id, 'a1');

    const agent = makeAgent(ctx);
    const res = await agent.executeCommand(
      { intent: 'apply-font', scope: 'chapter', params: { fontFamily: 'Cairo' } },
      { projectId: meta.id, chapterId: null, pageId: null, regionId: null, raw: 'اجعل الخطوط متناسقة' },
    );
    expect(res.note).toContain('لن أخمّن');
    expect(fontOfProject(ctx, meta.id)).toEqual(['OldFont']);
    expect(historyCount(ctx, meta.id, 'agent:apply-font')).toBe(0);
  });

  it('استثناء المناطق المثبتة يبقى قائماً داخل نطاق الفصل وسجل التاريخ واحداً لكل تنفيذ', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    const pages = ctx.projects.listPages(db, chapterId);
    db.close();
    plantBlock(ctx, meta.id, pages[0]!.id, 'locked');
    plantBlock(ctx, meta.id, pages[1]!.id, 'free');
    const { db: db0 } = ctx.projects.openProject(meta.id);
    db0.prepare(`INSERT INTO regions (id, page_id, type, bbox, direction, script, orientation, language, locked)
                 VALUES ('rg:locked', ?, 'text', '{}', 'rtl', 'arabic', 'horizontal', 'ar', 1)`).run(pages[0]!.id);
    db0.prepare(`UPDATE text_blocks SET region_id = 'rg:locked' WHERE id = 'TB:locked'`).run();
    db0.close();

    const agent = makeAgent(ctx);
    const res = await agent.executeCommand(
      { intent: 'apply-font', scope: 'chapter', params: { fontFamily: 'Amiri' } },
      { projectId: meta.id, chapterId, pageId: pages[0]!.id, regionId: null, raw: 'اجعل الخطوط متناسقة' },
    );
    expect(res.note).toContain('Amiri');
    const fonts = fontOfProject(ctx, meta.id);
    expect(fonts.filter((f) => f === 'Amiri')).toHaveLength(1); // الكتلة الحرة فقط
    expect(historyCount(ctx, meta.id, 'agent:apply-font')).toBe(1);
  });
});
