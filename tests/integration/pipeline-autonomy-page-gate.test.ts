// STAGE 06 · PHASE 05 — FR-T6-015 · L2: بوابة تأكيد-لصفحة داخل مسار الأنبوب
// (run-pipeline): المنسق يستدعي pageGate قبل كل صفحة في كل خطوة صفحية،
// ومجموعة الإزالة عند الوكيل تضمن تأكيداً واحداً بالضبط لكل صفحة في الجولة
// (لا تأكيد لكل خطوة×صفحة). فوق الأنبوب الحقيقي (PipelineRuntime + المنسق)
// بالمزود الوهمي — وسم قاعدة 20: plumbing سلوكي لا جودة محتوى.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { ShapingService } from '@main/services/typesetting/shaping';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

async function waitFor(pred: () => boolean, timeoutMs: number, what: string): Promise<void> {
  const t0 = Date.now();
  while (!pred()) {
    if (Date.now() - t0 > timeoutMs) throw new Error(`waitFor timeout: ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

async function makeRig(level: 'L2' | 'L3', count = 2) {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count, mode: 'translation', autonomy: level });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  registry.upsert({ ...mock, enabled: true });
  const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 10000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS_DIR });
  const agent = new ZenithAgent(ctx.projects, gateway, runtime, FONTS_DIR);
  return { ctx, meta, chapterId, agent, projects: ctx.projects };
}

/** أحداث إنجاز صفحات **بعينها** ل missionة (شاهد حي لِما عُولج ومتى — الخطوات
 *  غير الصفحية تصدر page-done بpageId=null ولا تُحسب — W14-E/م3) */
function pageCountedDoneEvents(projects: { openProject(id: string): { db: import('better-sqlite3').Database } }, projectId: string, jobId: string): number {
  const { db } = projects.openProject(projectId);
  try {
    const rows = db.prepare(`SELECT data FROM job_events WHERE job_id = ? AND kind = 'page-done'`).all(jobId) as { data: string }[];
    return rows.filter((r) => {
      try {
        const d = JSON.parse(r.data) as { pageId?: unknown };
        return typeof d.pageId === 'string' && d.pageId.length > 0;
      } catch {
        return false;
      }
    }).length;
  } finally {
    db.close();
  }
}

describe('STAGE 06 · PHASE 05 — FR-T6-015 · L2: بوابة الصفحة داخل مسار الأنبوب', () => {
  it('run-pipeline عند L2: كل صفحة تنتظر تأكيداً واحداً بالضبط (لا لكل خطوة) — وصفر معالجة قبل التأكيد الأول', async () => {
    const { ctx, meta, chapterId, agent, projects } = await makeRig('L2', 2);
    const p = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    // الصفحة 1: البوابة قبل أي معالجة — شاهد حي من أحداث المهمة نفسها: عند
    // قيام البوابة الأولى صفر أحداث page-done (لم تُنجز أي صفحة أي خطوة بعد)
    await waitFor(() => agent.getState().awaitingPageConfirm !== null, 20000, 'بوابة الصفحة الأولى');
    expect(agent.getState().awaitingPageConfirm).toMatchObject({ index: 1, total: 2 });
    const jobIdAtGate = agent.getState().currentJobId!;
    expect(jobIdAtGate).toBeTruthy();
    expect(pageCountedDoneEvents(projects, meta.id, jobIdAtGate)).toBe(0); // لا صفحة عولجت قبل الرضا
    // مسار الترجمة فيه 7 خطوات صفحية (detect/ocr/translate/typeset/qc/export/
    // context) — إزالة التكرار عند الوكيل تجعل تأكيد الصفحة الواحد يفتح
    // خطواتها كلها: اكتمال التشغيلة بتأكيدين اثنين فقط هو الشاهد الحتمي
    // (لو كانت بوابة لكل خطوة×صفحة لتعذّر الاكتمال وتعطل الاختبار بمهلة)
    await agent.approve();
    await waitFor(() => agent.getState().awaitingPageConfirm?.index === 2, 60000, 'بوابة الصفحة الثانية');
    await agent.approve();
    const res = await p;
    expect(res.note).toContain('انتهى المسار (translation)');
    // المهمة اكتملت بلا إلغاء (التأكيدات أفرجت عن كل الصفحات)
    const { db } = projects.openProject(meta.id);
    try {
      const row = db.prepare(`SELECT status FROM jobs WHERE id = ?`).get(res.jobId!) as { status: string };
      expect(row.status).toBe('completed');
    } finally {
      db.close();
    }
    expect(agent.getState().awaitingPageConfirm).toBeNull();
    // وتعداد أحداث إنجاز الصفحات مؤهل بالكامل بعد الجولة (كل الصفحات عملت)
    expect(pageCountedDoneEvents(projects, meta.id, res.jobId!)).toBeGreaterThanOrEqual(2);
    void ctx;
  });

  it('L9 على مسار الأنبوب الحقيقي: قلب المستوى إلى L4 منتصف الجولة لا يفتح البوابات (اللقطة في الخطاف المجسّد)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation', autonomy: 'L2' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 10000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS_DIR });
    const agent = new ZenithAgent(ctx.projects, gateway, runtime, FONTS_DIR);
    const p = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    await waitFor(() => agent.getState().awaitingPageConfirm !== null, 20000, 'بوابة 1');
    await agent.approve();
    // منتصف الجولة: القلب إلى L4 — الخطاف بُني بلقطة L2 ومجموعة الإيقاف محكومة به
    ctx.projects.setAutonomy(meta.id, 'L4');
    expect(ctx.projects.getMeta(meta.id)!.autonomy).toBe('L4'); // القلب حدث فعلاً
    await waitFor(() => agent.getState().awaitingPageConfirm !== null, 60000, 'بوابة 2 بعد القلب إلى L4');
    expect(agent.getState().awaitingPageConfirm?.index).toBe(2); // ما زالت تبوّب
    await agent.approve();
    const res = await p;
    expect(res.note).toContain('انتهى المسار (translation)');
  });

  it('stop أثناء بوابة أنبوب L2 ⇒ إلغاء عند حد الصفحة — لا تعليق ولا وعد متدلٍ', async () => {
    const { meta, chapterId, agent } = await makeRig('L2', 2);
    const p = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    await waitFor(() => agent.getState().awaitingPageConfirm !== null, 20000, 'بوابة الصفحة الأولى');
    await agent.stop();
    const res = await p;
    expect(res.note).toContain('cancelled'); // إلغاء أمين بحالة المهمة النهائية
    expect(agent.getState().running).toBe(false);
    expect(agent.getState().awaitingPageConfirm).toBeNull();
  });

  it('run-pipeline عند L3: صفر بوابات — ذاتي كامل (التمييز عن L2 حرفي)', async () => {
    const { meta, chapterId, agent } = await makeRig('L3', 2);
    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(res.note).toContain('انتهى المسار (translation) بحالة: completed');
    // ما ظهرت بوابة صفحة واحدة طوال الجولة (أمر await حتى الاكتمال)
    expect(agent.getState().awaitingPageConfirm).toBeNull();
    expect(agent.getState().pendingApproval).toBeNull();
  });

  // ── شواهد أقفال الأنبوب (W17-B/م2/م3/م4): العقيدة موحدة عبر خطواته ──
  it('أقفال أنبوب L3: AutoFit لا يلمس المقفل والOCR لا يدخله والكشف لا يدهس هندسته (مصفوفة الممنوع مطلقاً)', async () => {
    const { ctx, meta, chapterId, projects } = await makeRig('L3', 1);
    let pageId = '';
    const { db } = projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      pageId = page.id;
      // منطقة مقفلة بمعرف يصطدم بالكشف الحتمي للموك (mock-r1) وبكتلة فائضة —
      // هندسة مميزة تشهد أي دهس: الكشف يعيد r1 بنسب 8/6/32/11 كانت ستنقلبه
      ctx.projects.upsertRegion(db, {
        id: `${pageId}:mock-r1`, pageId, type: 'narration', bbox: { x: 111, y: 222, w: 333, h: 444 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.55, locked: true, editStatus: 'new', procStatus: 'pending',
      });
      // كتلة المنطقة المقفلة (بلا منطقة حرة أولى — أول كتلة بالصفحة)
      const layerLocked = `${pageId}:txt:lkd17`;
      ctx.projects.upsertLayer(db, { id: layerLocked, pageId, kind: 'text', name: 'مقفلة', order: 5, visible: true, opacity: 1, origin: 'user', bbox: { x: 111, y: 222, w: 333, h: 444 } });
      ctx.projects.upsertTextBlock(db, {
        id: 'b-lkd17', layerId: layerLocked, regionId: `${pageId}:mock-r1`, text: 'نص منطقة مقفلة فوق الأنبوب',
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 77, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
        renderedAt: null,
      });
      // منطقة حرة بكتلة — شاهد موجب: هذه تُعالج
      ctx.projects.upsertRegion(db, {
        id: 'r-free17', pageId, type: 'dialogue', bbox: { x: 10, y: 10, w: 200, h: 150 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
      });
      const layerFree = `${pageId}:txt:free17`;
      ctx.projects.upsertLayer(db, { id: layerFree, pageId, kind: 'text', name: 'حرة', order: 6, visible: true, opacity: 1, origin: 'user', bbox: { x: 10, y: 10, w: 200, h: 150 } });
      ctx.projects.upsertTextBlock(db, {
        id: 'b-free17', layerId: layerFree, regionId: 'r-free17', text: 'نص حر',
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 20, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
        renderedAt: null,
      });
    } finally {
      db.close();
    }
    // تشغيلة الترجمة الكاملة عبر وكيل فوق أنبوب حقيقي عند L3
    // (detect/ocr/translate/typeset/qc/export — كل الخطوات الصفحية)
    const res = await new ZenithAgent(projects, await rigGateway(ctx), await rigRuntime(ctx), FONTS_DIR).executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(res.note).toContain('انتهى المسار (translation)');
    const { db: dbV } = projects.openProject(meta.id);
    try {
      // (1) الكشف لا يدهس المقفل: الهندسة/النوع/الثقة كما زُرعت (كان ستقلبها مخرجات mock-r1)
      const locked = dbV.prepare(`SELECT type, bbox, confidence FROM regions WHERE id = ?`).get(`${pageId}:mock-r1`) as { type: string; bbox: string; confidence: number };
      expect(locked.type).toBe('narration'); // mock كان سيرجع dialogue
      expect(locked.confidence).toBe(0.55); // mock كان سيرجع 0.92
      const bbox = JSON.parse(locked.bbox) as { x: number };
      expect(bbox.x).toBe(111); // mock كان سيرجع 8% محوّلة
      // (2) OCR لا يدخل المقفل: لا صف نتائج له بينما الحرة دخلت (translate يفلتر المقفل سلفاً)
      const ocrLocked = (dbV.prepare(`SELECT COUNT(*) c FROM ocr_results WHERE region_id = ?`).get(`${pageId}:mock-r1`) as { c: number }).c;
      expect(ocrLocked).toBe(0);
      // (3) AutoFit لا يلمس كتلة المقفل: النمط كما زُرع (كان سيكتب fontSize/renderedAt)
      const lockedRow = dbV.prepare(`SELECT style, rendered_at FROM text_blocks WHERE id = 'b-lkd17'`).get() as { style: string; rendered_at: string | null };
      const lockedStyle = JSON.parse(lockedRow.style) as { fontSize?: number };
      expect(lockedStyle.fontSize).toBe(77); // بالبت — لم تُلمس
      expect(lockedRow.rendered_at).toBeNull(); // ولا خُتمت معالجةً
      // (4) الشاهد الموجب: الحرة عولجت (renderedAt خُتم)
      const freeRow = dbV.prepare(`SELECT rendered_at FROM text_blocks WHERE id = 'b-free17'`).get() as { rendered_at: string | null };
      expect(freeRow.rendered_at).not.toBeNull();
    } finally {
      dbV.close();
    }
  });

  // ── (W18-B/م3) شاهد حارس مسودات التنضيد: ترجمة قائمة لمنطقة قُفلت بعد
  // ترجمتها (بلا كتلة بعد) لا تُموَّد كتلة — قفل المالك يعني لا مسّ أنبوبيا ──
  it('typesetting: ترجمة سابقة لمنطقة قُفلت لاحقاً لا تنشئ كتلة مسودة فوق القفل', async () => {
    const { ctx, meta, chapterId, projects } = await makeRig('L3', 1);
    let pageId = '';
    const { db } = projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      pageId = page.id;
      // منطقة مقفلة + ترجمة قائمة لها (قُفلت بعد الترجمة — قبل إنشاء الكتلة)
      ctx.projects.upsertRegion(db, {
        id: 'r-lkd-draft', pageId, type: 'dialogue', bbox: { x: 10, y: 10, w: 200, h: 150 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: true, editStatus: 'new', procStatus: 'pending',
      });
      db.prepare(
        `INSERT INTO translations (id, region_id, source_text, arabic_text, provider_id, status, created_at)
         VALUES ('tr-lkd', 'r-lkd-draft', 'SOURCE', 'ترجمة سابقة للقفل', 'mock', 'translated', ?)`,
      ).run(new Date().toISOString());
    } finally {
      db.close();
    }
    const res = await new ZenithAgent(projects, await rigGateway(ctx), await rigRuntime(ctx), FONTS_DIR).executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(res.note).toContain('انتهى المسار (translation)');
    const { db: dbV } = projects.openProject(meta.id);
    try {
      // لا كتلة أُنشئت للمنطقة المقفلة من ترجمتها السابقة (الحارس الجديد)
      const blocks = (dbV.prepare(`SELECT COUNT(*) c FROM text_blocks WHERE region_id = 'r-lkd-draft'`).get() as { c: number }).c;
      expect(blocks).toBe(0);
      // والترجمة لم تُعتّم تزييفاً (update translations SET status='approved' لم يمسها)
      const trStatus = (dbV.prepare(`SELECT status FROM translations WHERE id = 'tr-lkd'`).get() as { status: string }).status;
      expect(trStatus).toBe('translated');
    } finally {
      dbV.close();
    }
  });
});

/** بوابة/أنبوب مبنيان فوق سياق قائم (شواهد أقفال الأنبوب) */
async function rigGateway(ctx: ReturnType<typeof makeContext>) {
  const { AiGateway, InMemoryUsageStore } = await import('@main/services/ai/gateway');
  const { ProviderRegistry } = await import('@main/services/ai/providerRegistry');
  const { MemoryVault } = await import('@main/services/ai/secureStore');
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  registry.upsert({ ...mock, enabled: true });
  return new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 10000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
}
async function rigRuntime(ctx: ReturnType<typeof makeContext>) {
  const { PipelineRuntime } = await import('@main/services/pipeline/runtime');
  const { ShapingService } = await import('@main/services/typesetting/shaping');
  const { NASKH } = await import('../helpers/context');
  const shaper = await ShapingService.create(NASKH);
  return new PipelineRuntime({ projects: ctx.projects, gateway: await rigGateway(ctx), shaper, fontsDir: FONTS_DIR });
}
