// اختبار تكاملي 4: الوكيل — موجّه الأوامر العربية + التنفيذ + الإشراف + الأقفال (PHASE 20/21)
import { describe, expect, it } from 'vitest';
import { parseAgentCommand } from '@main/services/agent/router';
import { ZenithAgent, type PipelineRunner } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { JobRecord } from '@shared/domain/types';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

describe('CommandRouter — أوامر عربية طبيعية (قائمة برومجت المشروع §6)', () => {
  const cases: [string, string, string][] = [
    ['حرر هذا الفصل بالكامل', 'run-pipeline', 'chapter'],
    ['حرر هذا الفصل بالكامل دون ترجمة', 'run-pipeline', 'chapter'],
    ['اكتشف جميع النصوص الموجودة في هذه الصفحة', 'detect', 'page'],
    ['اكتشف الفقاعات', 'detect', 'page'],
    ['أزل النصوص الأصلية ونظف الخلفيات', 'cleanup', 'chapter'],
    ['ضع النصوص العربية داخل الفقاعات', 'typeset', 'chapter'],
    ['صحح جميع أخطاء التنسيق', 'fix-formatting', 'chapter'],
    ['اجعل جميع الخطوط متناسقة', 'apply-font', 'chapter'],
    ['راجع الصفحات التي تحتوي على أخطاء', 'review', 'chapter'],
    ['لا تترجم هذا الفصل، أريد التحرير فقط', 'set-mode-editing', 'chapter'],
    ['احتفظ بهذه الفقاعة كما هي', 'lock-region', 'region'],
    ['لا تعدّل هذه المنطقة', 'lock-region', 'region'],
    ['أعد معالجة الصفحات التي فشل تنظيفها', 'retry-page', 'page'],
    ['توقف', 'stop', 'page'],
  ];
  it.each(cases)('%s → %s/%s', (cmd, intent, scope) => {
    const parsed = parseAgentCommand(cmd);
    expect(parsed.intent).toBe(intent);
    expect(parsed.scope).toBe(scope);
  });

  it('"دون ترجمة" يجعل المسار editing', () => {
    const p = parseAgentCommand('حرر هذا الفصل بالكامل دون ترجمة');
    expect(p.params.pipeline).toBe('editing');
  });

  it('الأمر المجهول لا يفسد شيئاً', () => {
    expect(parseAgentCommand('طقس اليوم جميل').intent).toBe('unknown');
  });
});

describe('ZenithAgent — تنفيذ وإشراف', () => {
  function makeRunner(records: string[] = []): PipelineRunner {
    return {
      run: async (req) => {
        records.push(`run:${req.pipeline}`);
        return {
          id: `job_${records.length}`,
          projectId: 'p',
          chapterId: null,
          pageIds: req.pageIds ?? [],
          pipeline: req.pipeline,
          mode: 'editing',
          status: 'completed',
          steps: [],
          currentStep: null,
          currentPageId: null,
          progress: { done: 1, total: 1 },
          error: null,
          startedAt: new Date().toISOString(),
          endedAt: new Date().toISOString(),
        };
      },
      control: async (jobId, action) => {
        records.push(`control:${action}:${jobId}`);
        return {} as any;
      },
    };
  }

  it('agent-detect: يكتشف عبر المزود الوهمي ويخزن المناطق بقاعدة البيانات', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const agent = new ZenithAgent(ctx.projects, gateway, makeRunner(), join(process.cwd(), 'resources', 'fonts'));

    const res = await agent.executeCommand(
      { intent: 'detect', scope: 'chapter', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف النصوص' },
    );
    expect(res.note).toContain('اكتشف');
    const state = agent.getState();
    expect(state.detectedRegions).toBe(6); // 3 مناطق × صفحتان
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(ctx.projects.getRegions(db, pages[0]!.id).length).toBe(3);
    } finally {
      db.close();
    }
  });

  it('lock-region: المنطقة المثبتة تُستثنى من الترجمة (إشراف المستخدم)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const agent = new ZenithAgent(ctx.projects, gateway, makeRunner(), join(process.cwd(), 'resources', 'fonts'));

    // اكتشف أولاً
    await agent.executeCommand(
      { intent: 'detect', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف' },
    );
    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const regions = ctx.projects.getRegions(db, page.id);
    db.close();

    // ثبّت أول منطقة
    await agent.executeCommand(
      { intent: 'lock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page.id, regionId: regions[0]!.id, raw: 'لا تعدل هذه المنطقة' },
    );

    // شغّل خطوة الترجمة عبر المنسق (تستثني المقفلة)
    const { PipelineRuntime } = await import('@main/services/pipeline/runtime');
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });
    await runtime.run({
      projectId: meta.id,
      chapterId,
      pageIds: [page.id],
      pipeline: 'translation',
      options: { runCleanup: false, runQc: false, exportFormat: null },
    });

    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const lockedTranslations = (db2
        .prepare(`SELECT COUNT(*) c FROM translations WHERE region_id = ?`)
        .get(regions[0]!.id) as any).c;
      expect(lockedTranslations).toBe(0); // المقفلة لم تُترجم
      const total = (db2.prepare(`SELECT COUNT(*) c FROM translations`).get() as any).c;
      expect(total).toBe(2); // الباقي ترجم
      // المنطقة مقفلة فعلاً
      expect(ctx.projects.getRegions(db2, page.id)[0]!.locked).toBe(true);
    } finally {
      db2.close();
    }
  });

  it('supervision: الإيقاف والاستئناف يمران عبر منسق المهام — خلال تشغيل حي (تحديث أرضية الفازة 04)', async () => {
    // STAGE 06 · PHASE 04 (FR-T6-003 · S6-A — تحديث أرضية بقانون العيب): الاختبار
    // (وسم قاعدة 20: مشغّل معلق اصطناعي هنا — لا مزود أصلاً، فلا جودة تدّعى)
    // القديم كان يثبّت التسريب — currentJobId يظل معلقاً بعد اكتمال run فيصل
    // control المهمة المنتهية بعد فوات الأوان (الإشراف الميت نفسه). الآن:
    // jobId يُكشف عند البدء (hook onJobId) وcurrentJobId حي حصراً أثناء التشغيل،
    // فالتحكم يبلغ المنسق وهو حي — والاختبار يقود مهمة معلقة عمداً كي يلتقط
    // لحظة التشغيل بالضبط.
    const records: string[] = [];
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1 });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());

    // مشغّل معلق عمداً: يكشف jobId عبر hook البدء ثم ينتظر الإفراج اليدوي —
    // نافذة «التشغيل الحي» التي يُختبر فيها الإشراف كله (حامل كائن كي لا يضيّق
    // TS التعيين داخل callback إلى null عند الاستدعاء)
    const gate: { resolve: ((j: JobRecord) => void) | null } = { resolve: null };
    const gatedRunner: PipelineRunner = {
      run: async (_req, hooks) => {
        records.push('run:editing');
        hooks?.onJobId?.('job_live');
        return new Promise<JobRecord>((resolve) => {
          gate.resolve = resolve;
        });
      },
      control: async (jobId, action) => {
        records.push(`control:${action}:${jobId}`);
        return {} as JobRecord;
      },
    };
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), gatedRunner, join(process.cwd(), 'resources', 'fonts'));

    const exec = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'page', params: { pipeline: 'editing' } },
      { projectId: meta.id, chapterId: null, pageId: 'pgX', regionId: null, raw: 'حرر هذه الصفحة' },
    );
    // jobId مكشوف قبل الاكتمال (S6-A الحرفي) — التشغيل ما زال معلقاً
    await new Promise((r) => setTimeout(r, 30));
    expect(agent.getState().currentJobId).toBe('job_live');
    expect(agent.getState().running).toBe(true);

    await agent.pause();
    expect(records.some((r) => r.startsWith('control:pause:job_live'))).toBe(true);
    expect(agent.getState().paused).toBe(true);

    await agent.resume();
    expect(records.some((r) => r.startsWith('control:resume:job_live'))).toBe(true);

    await agent.stop();
    expect(records.some((r) => r.startsWith('control:cancel:job_live'))).toBe(true);
    expect(agent.getState().running).toBe(false);
    expect(agent.getState().currentJobId).toBeNull();

    // الإفراج عن المهمة المعلقة — الوعد يستقر والحالة تبقى ساكنة
    gate.resolve?.({
      id: 'job_live', projectId: meta.id, chapterId: null, pageIds: ['pgX'], pipeline: 'editing',
      mode: 'editing', status: 'cancelled', steps: [], currentStep: null, currentPageId: null,
      progress: { done: 0, total: 1 }, error: null, startedAt: null, endedAt: null,
    });
    const res = await exec;
    expect(res.note).toContain('cancelled');
    expect(agent.getState().running).toBe(false);
    expect(agent.getState().currentJobId).toBeNull();
  });

  it('قرارات الوكيل مسجلة (agent_decisions) للتتبع', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1 });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), join(process.cwd(), 'resources', 'fonts'));
    await agent.executeCommand(
      { intent: 'set-mode-editing', scope: 'chapter', params: {} },
      { projectId: meta.id, chapterId: null, pageId: null, regionId: null, raw: 'التحرير فقط' },
    );
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const count = (db.prepare(`SELECT COUNT(*) c FROM agent_decisions`).get() as any).c;
      expect(count).toBe(1);
    } finally {
      db.close();
    }
  });
});

describe('ZenithAgent — PHASE 11: تقارب ملاءمة الفقاعة على المحرك الواحد (PL3-095)', () => {
  it('bubble-fit: حجم الوكيل المثبَّت = حجم المحرك المباشر على النص المختلط (لا تضخم القياس الأحادي)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const fontsDir = join(process.cwd(), 'resources', 'fonts');
    const runner: PipelineRunner = {
      run: async (req) => ({
        id: 'job_bf', projectId: meta.id, chapterId: null, pageIds: req.pageIds ?? [],
        pipeline: req.pipeline, mode: 'editing', status: 'completed', steps: [],
        currentStep: null, currentPageId: null, progress: { done: 1, total: 1 }, error: null,
        startedAt: new Date().toISOString(), endedAt: new Date().toISOString(),
      }),
      control: async () => ({} as any),
    };
    const agent = new ZenithAgent(ctx.projects, gateway, runner, fontsDir);

    // اكتشف (مناطق وهمية) ثم زرع كتلة نصية مختلطة الاتجاه في أول منطقة
    await agent.executeCommand(
      { intent: 'detect', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف' },
    );
    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const region = ctx.projects.getRegions(db, page.id)[0]!;
    const layerId = `${page.id}:txt:bf`;
    ctx.projects.upsertLayer(db, {
      id: layerId, pageId: page.id, kind: 'text', name: 'حوار', order: 10,
      visible: true, opacity: 1, origin: 'user', bbox: region.bbox,
    });
    const mixedText = '٣٫١٤ يساوي 3.14 تماماً'; // PL3-095: مختلط عربي/أرقام/لاتيني
    const blockStyle = { ...DEFAULT_TEXT_STYLE, fontSize: 40, minFontSize: 8, autofit: true };
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`, layerId, regionId: region.id,
      text: mixedText, style: blockStyle, renderedAt: null,
    });
    db.close();

    const res = await agent.executeCommand(
      { intent: 'bubble-fit', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page.id, regionId: region.id, raw: 'اجعل النص يلائم الفقاعة' },
    );
    expect(res.note).toContain('ملاءمة');

    // اقرأ الحجم المثبَّت ثم قارنه بتخطيط مباشر بنفس الصندوق الداخلي والنمط
    const { db: db2 } = ctx.projects.openProject(meta.id);
    let persisted: number;
    let historyRows: number;
    try {
      const blocks = ctx.projects.getTextBlocks(db2, page.id);
      persisted = blocks.find((b) => b.regionId === region.id)!.style.fontSize;
      historyRows = (db2
        .prepare(`SELECT COUNT(*) c FROM history WHERE kind = 'agent:bubble-fit'`)
        .get() as any).c;
    } finally {
      db2.close();
    }
    expect(historyRows).toBeGreaterThanOrEqual(1); // أثر تراجع محفوظ

    const shaper = await ShapingService.create(NASKH);
    const { FontRegistry } = await import('@main/services/typesetting/fontRegistry');
    const { TextLayoutEngine, unwrapOk } = await import('@main/services/typesetting/layout');
    const reg = FontRegistry.create(fontsDir);
    const engine = new TextLayoutEngine(shaper, reg.defaultFontPath(), reg);
    // PHASE 13 (E02/F05 — إعادة دبوس): الملاءمة الآن على هندسة inscribed —
    // الكشف يزرع مضلعاً اصطناعياً (D05) فالشريط الكتابي = bbox − الحشية
    // المشتقة (لا inner اليدوي −8)، والأرضية 10 (C03). التقارب نفسه:
    // حجم الوكيل المثبَّت = حجم المحرك المباشر على نفس المدخلات بالضبط.
    // P20/ADR-0022 (إعادة قفل المرآة): الوكيل يمر الشكل بياناتً في shapeProfile
    // والحشية الخام user⊕effect — النداء المباشر يطابق تعبيره الجديد حرفياً
    // (effectAwareProfile بلا كومة ⇒ الشكل الخام؛ mergePad بZERO ⇒ userPad بالمرجع).
    const { classifyRegionShape, MIN_READABLE_FONT_PX } =
      await import('@shared/typesetting/bubbleShape');
    const { effectAwareProfile, effectPadOf, mergePad } =
      await import('@shared/typesetting/effectPad');
    const shape = classifyRegionShape(region);
    const userPad = { top: 4, right: 4, bottom: 4, left: 4 };
    const pad = shape ? mergePad(userPad, effectPadOf(undefined)) : userPad;
    const profile = shape ? effectAwareProfile(shape, region.bbox, undefined) : undefined;
    const floor = Math.max(blockStyle.minFontSize ?? 0, MIN_READABLE_FONT_PX);
    const direct = unwrapOk(await engine.layout(mixedText, { w: region.bbox.w, h: region.bbox.h }, { ...blockStyle, padding: pad, shapeProfile: profile ?? undefined, minFontSize: floor, fontSize: 40 }));
    // المسار القديم (مخزن واحد اتجاه rtl صلب + 1.6 صلبة) كان يعطي حجماً أصغر
    // بتضخم القياس ~7% — التقارب يعني التساوي الحرفي الآن
    expect(persisted).toBe(direct.fontSize);
  });

  // P13-V02/it-أ (H03 §2 — سد فجوة قتل M8): إسقاط حقن الأرضية عند الوكيل
  // (zenithAgent.ts — حقن minFontSize: floor — minFontSize: floor → 8) نجا من المستودع كله (702
  // اختباراً خضراء تحت الطفرة): الكناري أعلاه يلائم عند 18 فالأرضية غير رابطة،
  // وبطارية floor-autofit تمرر minFontSize صراحة للمحرك فلا تمر بموضع الحقن.
  // هنا يُختبر الحد لا السهل: بذر بلا مضلع (عزل هندسي — pad=userPad{4,4,4,4}
  // بالبت، F05 §4) ونص TEXT100 (495 محرفاً — عينة G02) في شريط 184×91:
  // الاستنفاد حتمي حتى عند 8 (12×12.8=153.6 ≫ 91) فالحجم المثبَّت هو الحضيض
  // الفعّال حصراً: 10 (max(8, MIN_READABLE_FONT_PX)) — لا 8 ولا 6.
  it('bubble-fit يستنفد الملاءمة عند الأرضية المقروءة: الحجم المثبَّت = 10 بالضبط (لا 8) مع علم FLOOR_REACHED (10px)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const runner: PipelineRunner = {
      run: async (req) => ({
        id: 'job_bf_floor', projectId: meta.id, chapterId: null, pageIds: req.pageIds ?? [],
        pipeline: req.pipeline, mode: 'editing', status: 'completed', steps: [],
        currentStep: null, currentPageId: null, progress: { done: 1, total: 1 }, error: null,
        startedAt: new Date().toISOString(), endedAt: new Date().toISOString(),
      }),
      control: async () => ({} as any),
    };
    const agent = new ZenithAgent(ctx.projects, gateway, runner, join(process.cwd(), 'resources', 'fonts'));

    // منطقة بلا مضلع (هوية P12): الشريط الكتابي = bbox − {4,4,4,4} = 184×91
    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const regionId = `${page.id}:r:floor`;
    const FLOOR_BBOX = { x: 40, y: 40, w: 192, h: 99 };
    ctx.projects.upsertRegion(db, {
      id: regionId, pageId: page.id, type: 'dialogue', bbox: FLOOR_BBOX, polygon: null,
      direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
      bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
    });
    const layerId = `${page.id}:txt:floor`;
    ctx.projects.upsertLayer(db, {
      id: layerId, pageId: page.id, kind: 'text', name: 'حوار الأرضية', order: 10,
      visible: true, opacity: 1, origin: 'user', bbox: FLOOR_BBOX,
    });
    // TEXT100 (عينة G02 §A حرفياً): 101 كلمة/495 محرفاً — استحالة ملاءمة هنا
    const TEXT100 =
      'قال المعلم لتلميذه ذات صباح إن الطريق إلى القمة طويل وشاق لكن من صبر وواصل السير بلا توقف وصل في النهاية إلى ما كان يحلم به منذ طفولته فلا تستعجل النتائج يا بني واعلم أن العلم نور يضيء درب صاحبه ويزيل عن قلبه ظلمة الجهل فاطلب العلم من المهد إلى اللحد واجتهد في كل يوم جديد تتعلم فيه شيئا لم تكن تعرفه من قبل وشارك ما تعلمته مع من حولك لأن العلم يزيد بالعطاء ولا ينقص أبدا مهما أنفقت منه وفي نهاية المطاف ستجد أن كل لحظة صبرتها وكل كلمة قرأتها كانت حجرا في بناء شخصيتك التي ستحملها معك طوال حياتك';
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`, layerId, regionId,
      text: TEXT100,
      style: { ...DEFAULT_TEXT_STYLE, fontSize: 40, minFontSize: 8, autofit: true },
      renderedAt: null,
    });
    db.close();

    const res = await agent.executeCommand(
      { intent: 'bubble-fit', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page.id, regionId, raw: 'اجعل النص يلائم الفقاعة' },
    );
    expect(res.note).toContain('ملاءمة');

    // (1) القاتل: الحضيض الفعّال = max(8, 10) = 10 بالضبط — إسقاط الحقن ⇒ 8 ⇒ أحمر
    const { db: db2 } = ctx.projects.openProject(meta.id);
    let persisted: number;
    try {
      persisted = ctx.projects.getTextBlocks(db2, page.id).find((b) => b.regionId === regionId)!.style.fontSize;
    } finally {
      db2.close();
    }
    expect(persisted).toBe(10);
    // (2) إعلان لا صمت: علم المراجعة بقالب C05 §5-3 والقيمة (10px) حرفياً
    const review = agent.getState().reviewQueue;
    expect(review.some((q) => q.reason.startsWith('FLOOR_REACHED') && q.reason.includes('(10px)'))).toBe(true);
    // (3) الفيض معلَن حتى عند الأرضية (استنفاد ≠ ملاءمة — قبول #12)
    expect(review.some((q) => q.reason.startsWith('OVERFLOW_GEO'))).toBe(true);
  });

  // P13-V07/it-ج (H03 §3 — كاشف الطيّ التراكمي لطفرة M10): تشغيلتان متتاليتان
  // لbubble-fit على نفس الكتلة (بلا إعادة detect — سيناريو «أعد الملاءمة بعد
  // التحرير»). عقد E06 «خيار-2» (في zenithAgent.ts): الحفظ يكتب userPad حصراً لا الحشية
  // المشتقة — فالجولة الثانية تقرأ userPad نفسه ({4×4}) ⇒ نفس مفتاح كاش insc:v1
  // ⇒ quad₂ ≡ quad₁ بالبت ⇒ persisted₂ ≡ persisted₁ = 18 (الدبوس المقفل F05:
  // quad₁ = {18.335938, 31.430486, 18.335938, 31.430486} على شريط 129.139×62.328).
  // تحت الطفرة (حفظ quad بدل userPad): savedPad₁ = quad₁ ⇒ (2) أحمر فوراً،
  // والجولة الثانية تشتق فوق quad₁ (رتابة رأسية) ⇒ persisted₂ < 18 ⇒ (3)/(4) أحمر.
  it('bubble-fit ثنائية (idempotence): الملاءمة الثانية على نفس الكتلة ⇒ نفس الحجم بالبت وuserPad المحفوظ {4,4,4,4} — لا طيّ تراكمي', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const fontsDir = join(process.cwd(), 'resources', 'fonts');
    const runner: PipelineRunner = {
      run: async (req) => ({
        id: 'job_bf2', projectId: meta.id, chapterId: null, pageIds: req.pageIds ?? [],
        pipeline: req.pipeline, mode: 'editing', status: 'completed', steps: [],
        currentStep: null, currentPageId: null, progress: { done: 1, total: 1 }, error: null,
        startedAt: new Date().toISOString(), endedAt: new Date().toISOString(),
      }),
      control: async () => ({}) as unknown as Awaited<ReturnType<PipelineRunner['control']>>,
    };
    const agent = new ZenithAgent(ctx.projects, gateway, runner, fontsDir);

    // اكتشف (mock-r1 بمضلع ellipse-24 المشتق — D05) ثم ازرع الكتلة (نمط الكناري نفسه)
    await agent.executeCommand(
      { intent: 'detect', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف' },
    );
    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const region = ctx.projects.getRegions(db, page.id)[0]!;
    const layerId = `${page.id}:txt:bf2`;
    ctx.projects.upsertLayer(db, {
      id: layerId, pageId: page.id, kind: 'text', name: 'حوار', order: 10,
      visible: true, opacity: 1, origin: 'user', bbox: region.bbox,
    });
    const mixedText = '٣٫١٤ يساوي 3.14 تماماً';
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`, layerId, regionId: region.id,
      text: mixedText, style: { ...DEFAULT_TEXT_STYLE, fontSize: 40, minFontSize: 8, autofit: true }, renderedAt: null,
    });
    db.close();

    const fitOnce = async () => {
      const res = await agent.executeCommand(
        { intent: 'bubble-fit', scope: 'region', params: {} },
        { projectId: meta.id, chapterId, pageId: page.id, regionId: region.id, raw: 'اجعل النص يلائم الفقاعة' },
      );
      expect(res.note).toContain('ملاءمة');
      const { db: db2 } = ctx.projects.openProject(meta.id);
      try {
        const block = ctx.projects.getTextBlocks(db2, page.id).find((b) => b.regionId === region.id)!;
        const savedPad = (block.style as { padding?: import('@shared/typesetting/model').Padding }).padding;
        return { persisted: block.style.fontSize, savedPad };
      } finally {
        db2.close();
      }
    };

    // الجولة الأولى: persisted₁ = 24 (إعادة قفل P20/ADR-0022 — مسار widthAtY
    // يسترد الأفق: كان 18 على الحشية الرباعية P13/F05 ⇒ +6px/+33% مقيسة) وsavedPad₁
    // = userPad {4×4} حصراً (الحشية الخام — لا طيّ تراكمي).
    const r1 = await fitOnce();
    expect(r1.persisted).toBe(24);
    expect(r1.savedPad).toEqual({ top: 4, right: 4, bottom: 4, left: 4 });
    // الجولة الثانية (نفس الكتلة — لا إعادة detect ولا إعادة بناء): idempotence تام
    const r2 = await fitOnce();
    expect(r2.persisted).toBe(r1.persisted); // جوهر الكاشف: لا انكماش تراكمي
    expect(r2.savedPad).toEqual(r1.savedPad); // لا طيّ للحشية — userPad كما هو
  });
});

describe('ZenithAgent — PHASE 15 (S17 · FR-T4-011 · CP4): استهلاك res.tofu — علم CJK_FONT_MISSING في reviewQueue', () => {
  // الكتلة اليابانية (F03 §4 مقيسة): 20 محرفاً — كلها توفو بخط عربي (هي تُكرر
  // فـ19 نقطة فريدة): tofuCount=20 غليفات ≠ cjkCount=16 نقطة∩(Han+Kana) — وعلامات
  // الترقيم CJK (、U+3001 · 。U+3002 · ！U+FF01) خارج نطاق كشف S17 أصلاً.
  const JP = 'こんにちは、世界！今日は良い天気ですね。';

  it('bubble-fit على منطقة يابانية بسلسلة صريحة فارغة (fallbacks:[]) → علم CJK_FONT_MISSING:منطقة reg-jp بالسطر الحرفي — والعلم مستقل عن الملاءمة (الكتلة تلائم عند 18: بنمط SHAPE_INVALID إعلان دائماً لا يوقف)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const runner: PipelineRunner = {
      run: async (req) => ({
        id: 'job_s17', projectId: meta.id, chapterId: null, pageIds: req.pageIds ?? [],
        pipeline: req.pipeline, mode: 'editing', status: 'completed', steps: [],
        currentStep: null, currentPageId: null, progress: { done: 1, total: 1 }, error: null,
        startedAt: new Date().toISOString(), endedAt: new Date().toISOString(),
      }),
      control: async () => ({}) as any,
    };
    const agent = new ZenithAgent(ctx.projects, gateway, runner, join(process.cwd(), 'resources', 'fonts'));

    // منطقة يابانية بلا مضلع (هوية P12 — الشريط = bbox − {4,4,4,4}: it الأرضية المقروءة)
    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    ctx.projects.upsertRegion(db, {
      id: 'reg-jp', pageId: page.id, type: 'dialogue', bbox: { x: 60, y: 80, w: 300, h: 160 },
      polygon: null, direction: 'ltr', script: 'cjk', orientation: 'horizontal', language: 'ja',
      bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
    });
    const layerId = `${page.id}:txt:jp`;
    ctx.projects.upsertLayer(db, {
      id: layerId, pageId: page.id, kind: 'text', name: 'حوار ياباني', order: 10,
      visible: true, opacity: 1, origin: 'user', bbox: { x: 60, y: 80, w: 300, h: 160 },
    });
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`, layerId, regionId: 'reg-jp', text: JP,
      // fallbacks:[] صريحة — عقد S13: بعد CP3 الغائبُ يُنقَذ بسلسلة SC الافتراضية
      // فينطفئ العلم؛ المصفوفة الفارغة [] = قرار صريح بلا سلسلة ⇒ 20 توفو ⇒ علم.
      style: { ...DEFAULT_TEXT_STYLE, fallbacks: [] } as never,
      renderedAt: null,
    });
    db.close();

    const res = await agent.executeCommand(
      { intent: 'bubble-fit', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page.id, regionId: 'reg-jp', raw: 'اجعل النص يلائم الفقاعة' },
    );
    expect(res.note).toContain('ملاءمة');

    const review = agent.getState().reviewQueue;
    // (1) النمط القائم بتوكيدات bubble-fit (startsWith + includes) — عقد التحقق E03 2-د
    expect(review.some((q) => q.reason.startsWith('CJK_FONT_MISSING') && q.reason.includes('أضف خطاً صينياً'))).toBe(true);
    // (2) السطر الحرفي كاملاً (B04-خطر-7) — بقيمة basename (تصحيح F03-تنبيه 2:
    //     fontTried يحمل مساراً مطلقاً متغيراً بالآلة — غير قابل للتثبيت الحرفي)
    expect(review.some((q) => q.reason === 'CJK_FONT_MISSING:منطقة reg-jp: CJK بلا خط في السلسلة (جرّب: NotoNaskhArabic-VF.ttf) — سيرسم 20 توفو؛ أضف خطاً صينياً')).toBe(true);
    // (3) tofuCount=20 = عدّ الغليفات (F03-تنبيه 3: الرقم غليفات لا نقاط فريدة —
    //     cjkCount=16 لا يظهر في علم الوكيل أصلاً، يثبّته مسبار المحاكاة)
    expect(review.some((q) => q.reason.includes('سيرسم 20 توفو'))).toBe(true);
    // (4) pageId صحيح — العلم مرتبط بصفحته (بنية الدفع في zenithAgent.ts)
    expect(review.some((q) => q.pageId === page.id && q.reason.startsWith('CJK_FONT_MISSING'))).toBe(true);
    // (5) الاستقلالية: العلم غير مشروط بـ!fit.fits (حقن S17 بين عقد E06 وحقن S17 — فوق
    //     كتلة الفيض) — الكتلة تلائم عند 18 (F03 §4) فلا أعلام أخرى تجاوره
    expect(review).toHaveLength(1);
  });

  it('سلبية: منطقة عربية خالصة تلائم → صفر أعلام CJK في reviewQueue (لا إنذار كاذب على العربية — res.tofu غائب بتغطية كاملة)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const runner: PipelineRunner = {
      run: async (req) => ({
        id: 'job_s17n', projectId: meta.id, chapterId: null, pageIds: req.pageIds ?? [],
        pipeline: req.pipeline, mode: 'editing', status: 'completed', steps: [],
        currentStep: null, currentPageId: null, progress: { done: 1, total: 1 }, error: null,
        startedAt: new Date().toISOString(), endedAt: new Date().toISOString(),
      }),
      control: async () => ({}) as any,
    };
    const agent = new ZenithAgent(ctx.projects, gateway, runner, join(process.cwd(), 'resources', 'fonts'));

    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    ctx.projects.upsertRegion(db, {
      id: 'reg-ar', pageId: page.id, type: 'dialogue', bbox: { x: 60, y: 80, w: 300, h: 160 },
      polygon: null, direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
      bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
    });
    const layerId = `${page.id}:txt:ar`;
    ctx.projects.upsertLayer(db, {
      id: layerId, pageId: page.id, kind: 'text', name: 'حوار عربي', order: 10,
      visible: true, opacity: 1, origin: 'user', bbox: { x: 60, y: 80, w: 300, h: 160 },
    });
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`, layerId, regionId: 'reg-ar', text: 'سلام',
      style: { ...DEFAULT_TEXT_STYLE } as never,
      renderedAt: null,
    });
    db.close();

    const res = await agent.executeCommand(
      { intent: 'bubble-fit', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page.id, regionId: 'reg-ar', raw: 'اجعل النص يلائم الفقاعة' },
    );
    expect(res.note).toContain('ملاءمة');

    // العربية الخالصة: لا gid-0 أصلاً ⇒ res.tofu غائب ⇒ شرط S17 الأول لا يتحقق.
    // والكتلة تلائم عند 18 فلا علم فيض/أرضية — طابور مراجعة فارغ بالكامل.
    const review = agent.getState().reviewQueue;
    expect(review.every((q) => !q.reason.startsWith('CJK_FONT_MISSING'))).toBe(true);
    expect(review).toHaveLength(0);
  });
});
