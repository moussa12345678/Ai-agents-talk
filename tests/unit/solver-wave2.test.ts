// P18-R1 (wave-2 · المرحلة 18 · FR-T4-015) — اختبارات توحيد حلّال صندوق النص + بوابة العوازل
// ═══════════════════════════════════════════════════════════════════════════
// قرار D1/D5 (P18-C01-DECISIONS.md): المواضع الثلاثة القديمة (runtime.ts:535 autofit ·
// runtime.ts:786 مركّب التصدير · zenithAgent.ts:252) صارت تستدعي الحلّال الموحد
// resolveTextBox (region?.bbox ?? layer?.bbox ?? الذيل النسبي) + إعلان isolateBalance
// الاستشاري غير الحاجب (الأنبوب: invalidWarnings→jobEvent 'warn' · الوكيل: reviewQueue).
//
// كيف يُرصد الصندوق (توثيق صادق): المحرك يُنشأ داخل runtime/الوكيل فلا يمكن حقنه،
// لكن layout طريقة نموذجية (prototype) — vi.spyOn(TextLayoutEngine.prototype,'layout')
// يسجل كل نداء (نص، صندوق) مع تشغيل الأصل بلا تعديل (نمط تجسس البروكسي القائم في
// p23-pipeline-regressions/agent). مركّب التصدير يُرصد بالمثل فوق exportPages.
//
// البطارية (عقد المواصفة):
//   1. التكافؤ بالبت: region موجود ⇒ القديم ≡ الجديد (pin عبر pipelineReferenceBox + المسار الحي).
//   2. إعادة التوجيه: بلا region مع layer.bbox ⇒ المحرك استُدعي بصندوق الطبقة (تجسس layout
//      + الحصيلة عبر fontSize المثبَّت ≡ نداء مباشر بنفس الصندوق).
//   3. null-page للوكيل ⇒ {40,40,320,240} — بدائل 800/1200 القائمة محفوظة (pin).
//   4. العوازل: RLI بلا PDI عبر المسارين ⇒ تحذير/صف مراجعة؛ المتوازن ⇒ لا شيء.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { join } from 'node:path';
import type { Database } from 'better-sqlite3';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { resolveTextBox, pipelineReferenceBox } from '@main/services/typesetting/computeTextLayout';
import { ExportService, type PageExportSpec } from '@main/services/export/exportService';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { ZenithAgent, type PipelineRunner } from '@main/services/agent/zenithAgent';
import { isolateBalance } from '@shared/domain/isolates';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { DEFAULT_TEXT_STYLE, type BBox, type Layer, type TextRegion } from '@shared/domain/types';
import type { ProjectService } from '@main/services/projects/projectService';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

const FONTS = join(process.cwd(), 'resources', 'fonts');
/** مقاس صفحات makeProjectWithPages (600×900) ⇒ الذيل النسبي {40,40,240,180} */
const PAGE_WH = { width: 600, height: 900 };
const RLI = '\u2067';
const PDI = '\u2069';

afterEach(() => {
  vi.restoreAllMocks();
});

// ─── أدوات (بنمط p23-pipeline-regressions.test.ts) ───

function makeGateway(ctx: ReturnType<typeof makeContext>): AiGateway {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  registry.upsert({ ...mock, enabled: true });
  return new AiGateway(registry, new InMemoryUsageStore(), {
    timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
  });
}

function runReq(meta: { id: string }, chapterId: string, opts: { exportFormat?: string | null } = {}) {
  return {
    projectId: meta.id,
    chapterId,
    pageIds: null,
    pipeline: 'translation' as const,
    options: { runCleanup: false, runQc: false, exportFormat: opts.exportFormat ?? null },
  };
}

/** يزرع طبقة+كتلة (بلا افتراضات خفية): regionId/bbox الطبقة/النص من Caller */
function seedBlock(
  ctx: ReturnType<typeof makeContext>, db: Database, pageId: string, id: string,
  opts: { regionId?: string | null; layerBbox?: BBox | null; text: string },
): void {
  ctx.projects.upsertLayer(db, {
    id: `l-${id}`, pageId, kind: 'text', name: `طبقة ${id}`, order: 3,
    visible: true, opacity: 1, origin: 'user', bbox: opts.layerBbox ?? null,
  });
  ctx.projects.upsertTextBlock(db, {
    id: `tb-${id}`, layerId: `l-${id}`, regionId: opts.regionId ?? null, text: opts.text,
    style: { ...DEFAULT_TEXT_STYLE } as never, renderedAt: null,
  });
}

function seedRegion(
  ctx: ReturnType<typeof makeContext>, db: Database, pageId: string, id: string, bbox: BBox,
): string {
  ctx.projects.upsertRegion(db, {
    id: `r-${id}`, pageId, type: 'dialogue', bbox, polygon: null,
    direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
    bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending', // (فازة 05 · تحريك أرضية موثق): كان locked:true عرضياً (القفل ليس موضوع هذا الاختبار) — فلتر الأقفال لخطوة التنضيد كان سيطفئ تحذيراته
  });
  return `r-${id}`;
}

function warnEvents(db: Database): { pageId: string; warnings: string[] }[] {
  const rows = db.prepare(`SELECT data FROM job_events WHERE kind = 'warn'`).all() as { data: string }[];
  return rows.map((r) => JSON.parse(r.data) as { pageId: string; warnings: string[] });
}
const warnBlob = (db: Database): string => warnEvents(db).map((e) => e.warnings.join('\n')).join('\n');

function makeRunner(meta: { id: string }): PipelineRunner {
  return {
    run: async (req) => ({
      id: 'job_p18r1', projectId: meta.id, chapterId: null, pageIds: req.pageIds ?? [],
      pipeline: req.pipeline, mode: 'editing', status: 'completed', steps: [],
      currentStep: null, currentPageId: null, progress: { done: 1, total: 1 }, error: null,
      startedAt: new Date().toISOString(), endedAt: new Date().toISOString(),
    }),
    control: async () => ({} as never),
  };
}

// ═══ 1+3: unit pins — التكافؤ بالبت وبدائل null-page (الحلّال الموحد مباشرة) ═══

describe('P18-R1 (wave-2) — pins وحدوية للحلّال الموحد (تكافؤ انحداري)', () => {
  it('region موجود ⇒ resolveTextBox ≡ التعبير القديم بالبت (pipelineReferenceBox) — layer.bbox مختلف يُتجاهل', () => {
    const region = { bbox: { x: 11, y: 22, w: 234, h: 56 } } as TextRegion;
    const layer = { bbox: { x: 0, y: 0, w: 999, h: 999 } } as Layer;
    const unified = resolveTextBox(region, layer, PAGE_WH);
    expect(unified).toEqual(pipelineReferenceBox(region, PAGE_WH)); // pin انحداري حرفي
    expect(unified).toEqual({ x: 11, y: 22, w: 234, h: 56 });
  });

  it('لا region ولا layer.bbox ⇒ الذيل النسبي نفسه بالبت {40,40,240,180} (مسار القديم المطابق)', () => {
    expect(resolveTextBox(null, undefined, PAGE_WH)).toEqual(pipelineReferenceBox(null, PAGE_WH));
    expect(resolveTextBox(null, undefined, PAGE_WH)).toEqual({ x: 40, y: 40, w: 240, h: 180 });
    // طبقة موجودة لكن bbox=null (الشائع في قاعدة البيانات) ⇒ الذيل نفسه — لا انكسار
    expect(resolveTextBox(null, { bbox: null } as unknown as Layer, PAGE_WH)).toEqual({ x: 40, y: 40, w: 240, h: 180 });
  });

  it('null-page بدائل الوكيل {800,1200} ⇒ {40,40,320,240} — نفس القديم بالبت (pin)', () => {
    expect(resolveTextBox(null, undefined, { width: 800, height: 1200 })).toEqual({ x: 40, y: 40, w: 320, h: 240 });
  });
});

// ═══ 2: الأنبوب — autofit (runtime.ts:535) عبر مشروع حقيقي + تجسس layout ═══

describe('P18-R1 (wave-2 · A): الأنبوب — autofit بالمحرك الحقيقي فوق المواضع الثلاثة', () => {
  const TEXT_REGION = 'منطقة مثبتة يقيسها الحلّال القديم والجديد بالتكافؤ';
  const TEXT_LAYER = 'طبقة بلا منطقة يستدعيها المحرك بصندوق الطبقة نفسها';
  const TEXT_TAIL = 'لا منطقة ولا صندوق طبقة فيرجع الذيل النسبي للصفحة';

  it('المواضع الثلاثة في تشغيلة واحدة: region ⇒ region.bbox بالبت · بلا region+layer.bbox ⇒ صندوق الطبقة · لا كليهما ⇒ الذيل النسبي {240,180}', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const gateway = makeGateway(ctx);
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });

    const { db } = ctx.projects.openProject(meta.id);
    const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
    const REGION_BBOX = { x: 11, y: 22, w: 234, h: 56 };
    const LAYER_BBOX = { x: 0, y: 0, w: 200, h: 100 };
    try {
      seedRegion(ctx, db, pageId, 'eq', REGION_BBOX);
      seedBlock(ctx, db, pageId, 'eq', { regionId: 'r-eq', layerBbox: { x: 0, y: 0, w: 999, h: 999 }, text: TEXT_REGION });
      seedBlock(ctx, db, pageId, 'layer', { regionId: null, layerBbox: LAYER_BBOX, text: TEXT_LAYER });
      seedBlock(ctx, db, pageId, 'tail', { regionId: null, layerBbox: null, text: TEXT_TAIL });
    } finally {
      db.close();
    }

    // التجسس الموثق: طريقة نموذجية — كل نداء engine.layout (نص، صندوق) يسجل مع تشغيل الأصل
    const spy = vi.spyOn(TextLayoutEngine.prototype, 'layout');
    const job = await runtime.run(runReq(meta, chapterId));
    expect(job.status).toBe('completed');
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(3);
    const boxFor = (text: string) => spy.mock.calls.find((c) => c[0] === text)?.[1];

    // (1) التكافؤ الانحداري: region يغلب — نفس صندوق التعبير القديم بالبت
    expect(boxFor(TEXT_REGION)).toEqual({ w: REGION_BBOX.w, h: REGION_BBOX.h });
    // (2) إعادة التوجيه (إغلاق H05-M2): layer.bbox لا الذيل النسبي {240,180}
    expect(boxFor(TEXT_LAYER)).toEqual({ w: 200, h: 100 });
    expect(boxFor(TEXT_LAYER)).not.toEqual({ w: 240, h: 180 });
    // (3) لا region ولا layer.bbox ⇒ الذيل النسبي للصفحة 600×900 — مطابق للقديم بالبت
    expect(boxFor(TEXT_TAIL)).toEqual({ w: 240, h: 180 });

    // (2-مكرر بالحصيلة): الحجم المثبَّت ≡ نداء المحرك المباشر بصندوق الطبقة (نفس النمط
    // والكلمة) — autofit اشتغل فعلاً على هندسة الطبقة لا على هندسة الذيل
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const persisted = ctx.projects.getTextBlocks(db2, pageId).find((b) => b.id === 'tb-layer')!;
      const reg = FontRegistry.create(FONTS);
      const direct = unwrapOk(await new TextLayoutEngine(shaper, reg.defaultFontPath(), reg)
        .layout(TEXT_LAYER, { w: LAYER_BBOX.w, h: LAYER_BBOX.h }, { ...DEFAULT_TEXT_STYLE }));
      expect(persisted.style.fontSize).toBe(direct.fontSize);
      expect(persisted.renderedAt).not.toBeNull();
    } finally {
      db2.close();
    }
  }, 60000);

  it('مركّب التصدير (runtime.ts:786): textLayers[].box من الحلّال الموحد — layer.bbox للكتلة البلا region وregion.bbox لصاحبة المنطقة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const gateway = makeGateway(ctx);
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });

    const { db } = ctx.projects.openProject(meta.id);
    const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
    const REGION_BBOX = { x: 11, y: 22, w: 234, h: 56 };
    const LAYER_BBOX = { x: 0, y: 0, w: 200, h: 100 };
    try {
      seedRegion(ctx, db, pageId, 'exp', REGION_BBOX);
      seedBlock(ctx, db, pageId, 'exp-layer', { regionId: null, layerBbox: LAYER_BBOX, text: TEXT_LAYER });
      seedBlock(ctx, db, pageId, 'exp-region', { regionId: 'r-exp', layerBbox: { x: 0, y: 0, w: 999, h: 999 }, text: TEXT_REGION });
    } finally {
      db.close();
    }

    // التجسس فوق exportPages: يلتقط spec.textLayers ويمنع الرسم الفعلي (لا ملفات)
    const specs: PageExportSpec[] = [];
    vi.spyOn(ExportService.prototype, 'exportPages').mockImplementation(async (pages) => {
      specs.push(...pages);
      return { files: [], format: 'png', fxWarnings: [] };
    });

    const job = await runtime.run(runReq(meta, chapterId, { exportFormat: 'png' }));
    expect(job.status).toBe('completed');
    expect(specs.length).toBeGreaterThanOrEqual(1);
    const spec = specs.find((s) => s.textLayers.some((tl) => tl.name === 'tb-exp-layer'))!;

    const layerTl = spec.textLayers.find((tl) => tl.name === 'tb-exp-layer')!;
    expect(layerTl.box).toEqual(LAYER_BBOX); // إعادة التوجيه — إغلاق H05-M2
    expect(layerTl.box).not.toEqual({ x: 40, y: 40, w: 240, h: 180 });

    const regionTl = spec.textLayers.find((tl) => tl.name === 'tb-exp-region')!;
    expect(regionTl.box).toEqual(REGION_BBOX); // التكافؤ — region يغلب
  }, 60000);
});

// ═══ 4-أنبوب: بوابة العوازل (D5) — invalidWarnings ⇒ jobEvent 'warn' ═══

describe('P18-R1 (wave-2 · D5): الأنبوب — إعلان توازن العوازل الاستشاري غير الحاجب', () => {
  it('RLI بلا PDI ⇒ تحذير «عوازل اتجاه غير متوازنة (tb-iso)» في قناة warn؛ المتوازن والماكة mock ⇒ صفر إعلانات عوازل أخرى', async () => {
    // sanity الوحدة النقية: نفس المدخل الذي يمر في الحلقة
    expect(isolateBalance(`${RLI}نص`).balanced).toBe(false);
    expect(isolateBalance(`${RLI}سلام${PDI}`).balanced).toBe(true);

    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const gateway = makeGateway(ctx);
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });

    const { db } = ctx.projects.openProject(meta.id);
    const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
    try {
      seedBlock(ctx, db, pageId, 'iso', { regionId: null, layerBbox: null, text: `${RLI}نص` });
      seedBlock(ctx, db, pageId, 'bal', { regionId: null, layerBbox: null, text: `${RLI}سلام${PDI}` });
    } finally {
      db.close();
    }

    const job = await runtime.run(runReq(meta, chapterId));
    expect(job.status).toBe('completed'); // الاستشارية لا تحجب المهمة أبداً

    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      // إعلان واحد بالضبط — للكتلة غير المتوازنة حصراً، بقالب المواصفة والرسالة الحرفية
      expect(blob).toContain('عوازل اتجاه غير متوازنة (tb-iso):');
      expect(blob).toContain('عوازل مفتوحة بلا إغلاق — العمق النهائي 1');
      expect(blob).not.toContain('عوازل اتجاه غير متوازنة (tb-bal)');
      expect((blob.match(/عوازل اتجاه غير متوازنة/g) ?? []).length).toBe(1);
      // pageId صحيح — الإعلان مرتبط بصفحته (بنية الدفع القائمة)
      expect(warnEvents(db2).some((e) => e.pageId === pageId
        && e.warnings.some((w) => w.startsWith('عوازل اتجاه غير متوازنة (tb-iso):')))).toBe(true);
    } finally {
      db2.close();
    }
  }, 60000);
});

// ═══ 2+3+4-وكيل: zenithAgent.ts:252 — null-page وlayer.bbox والعوازل ═══

describe('P18-R1 (wave-2 · B): الوكيل — مسار typeset/fix-formatting بالحلّال الموحد والعوازل', () => {
  it('null-page (بروكسي getPageById→null): بلا region ولا layer.bbox ⇒ المحرك استُدعي بـ{w:320,h:240} — بدائل 800/1200 القائمة (pin)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const gateway = makeGateway(ctx);
    // تجسس بنمط البروكسي القائم (p23:87): الخدمة حقيقية إلا getPageById ⇒ null —
    // يحاكي صفحة معدومة في مسار الوكيل (page?.width ?? 800 سابقاً)
    const projectsNoPage = new Proxy(ctx.projects, {
      get(target, prop, receiver) {
        if (prop === 'getPageById') return () => null;
        return Reflect.get(target, prop, receiver);
      },
    }) as unknown as ProjectService;
    const agent = new ZenithAgent(projectsNoPage, gateway, makeRunner(meta), FONTS);

    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    seedBlock(ctx, db, page.id, 'np', { regionId: null, layerBbox: null, text: 'سلام' });
    db.close();

    const spy = vi.spyOn(TextLayoutEngine.prototype, 'layout');
    const res = await agent.executeCommand(
      { intent: 'typeset', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId: page.id, regionId: null, raw: 'ضع النصوص العربية داخل الفقاعات' },
    );
    expect(res.note).toContain('تم التنضيد');
    const call = spy.mock.calls.find((c) => c[0] === 'سلام');
    expect(call?.[1]).toEqual({ w: 320, h: 240 }); // 800×0.4 / 1200×0.2 — القديم بالبت
  }, 30000);

  it('بلا region مع layer.bbox ⇒ الوكيل يستدعي بصندوق الطبقة {200,100}؛ ولا كليهما ⇒ الذيل النسبي الحقيقي {240,180}', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const gateway = makeGateway(ctx);
    const agent = new ZenithAgent(ctx.projects, gateway, makeRunner(meta), FONTS);

    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const TEXT_LAYER = 'طبقة بلا منطقة يستدعيها المحرك بصندوق الطبقة نفسها';
    const TEXT_TAIL = 'لا منطقة ولا صندوق طبقة فيرجع الذيل النسبي للصفحة';
    seedBlock(ctx, db, page.id, 'ag-layer', { regionId: null, layerBbox: { x: 0, y: 0, w: 200, h: 100 }, text: TEXT_LAYER });
    seedBlock(ctx, db, page.id, 'ag-tail', { regionId: null, layerBbox: null, text: TEXT_TAIL });
    db.close();

    const spy = vi.spyOn(TextLayoutEngine.prototype, 'layout');
    const res = await agent.executeCommand(
      { intent: 'fix-formatting', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId: page.id, regionId: null, raw: 'صحح جميع أخطاء التنسيق' },
    );
    expect(res.note).toContain('تم التنضيد');
    const boxFor = (text: string) => spy.mock.calls.find((c) => c[0] === text)?.[1];
    expect(boxFor(TEXT_LAYER)).toEqual({ w: 200, h: 100 });   // إعادة التوجيه — إغلاق H05-M2
    expect(boxFor(TEXT_LAYER)).not.toEqual({ w: 320, h: 240 }); // ليس ذيل بدائل 800/1200
    expect(boxFor(TEXT_TAIL)).toEqual({ w: 240, h: 180 });   // صفحة حقيقية 600×900 — القديم بالبت
  }, 30000);

  it('العوازل (D5): RLI بلا PDI ⇒ صف مراجعة بعوازل مفتوحة (pageId صحيح)؛ المتوازن ⇒ لا صف عوازل', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const gateway = makeGateway(ctx);

    // (أ) غير متوازن ⇒ reviewQueue
    {
      const agent = new ZenithAgent(ctx.projects, gateway, makeRunner(meta), FONTS);
      const { db } = ctx.projects.openProject(meta.id);
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      seedBlock(ctx, db, page.id, 'iso', { regionId: null, layerBbox: null, text: `${RLI}نص` });
      db.close();
      const res = await agent.executeCommand(
        { intent: 'typeset', scope: 'page', params: {} },
        { projectId: meta.id, chapterId, pageId: page.id, regionId: null, raw: 'ضع النصوص العربية' },
      );
      expect(res.note).toContain('تم التنضيد');
      const review = agent.getState().reviewQueue;
      // الكتلة تلائم (لا فيض) ⇒ الصف الوحيد هو الإعلان الاستشاري للعوازل
      expect(review.some((q) => q.pageId === page.id && q.reason.includes('عوازل مفتوحة بلا إغلاق — العمق النهائي 1'))).toBe(true);
      expect(review).toHaveLength(1);
    }

    // (ب) متوازن ⇒ صمت تام في طابور المراجعة (مشروع مستقل — لا كتلة غير متوازة مجاورة)
    {
      const ctx2 = makeContext();
      const { meta: meta2, chapterId: chapterId2 } = await makeProjectWithPages(ctx2, { count: 1, mode: 'translation' });
      const agent2 = new ZenithAgent(ctx2.projects, makeGateway(ctx2), makeRunner(meta2), FONTS);
      const { db } = ctx2.projects.openProject(meta2.id);
      const page = ctx2.projects.listPages(db, chapterId2)[0]!;
      seedBlock(ctx2, db, page.id, 'bal', { regionId: null, layerBbox: null, text: `${RLI}سلام${PDI}` });
      db.close();
      const res = await agent2.executeCommand(
        { intent: 'typeset', scope: 'page', params: {} },
        { projectId: meta2.id, chapterId: chapterId2, pageId: page.id, regionId: null, raw: 'ضع النصوص العربية' },
      );
      expect(res.note).toContain('تم التنضيد');
      const review = agent2.getState().reviewQueue;
      expect(review.every((q) => !q.reason.includes('عوازل'))).toBe(true);
      expect(review).toHaveLength(0); // تلائم عند 18 — لا فيض ولا عوازل
    }
  }, 30000);
});
