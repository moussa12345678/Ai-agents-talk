// اختبار تكاملي 4: الوكيل — موجّه الأوامر العربية + التنفيذ + الإشراف + الأقفال (PHASE 20/21)
import { describe, expect, it } from 'vitest';
import { parseAgentCommand } from '@main/services/agent/router';
import { ZenithAgent, type PipelineRunner } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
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

  it('supervision: الإيقاف والاستئناف يمران عبر منسق المهام', async () => {
    const records: string[] = [];
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1 });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(records), join(process.cwd(), 'resources', 'fonts'));

    await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'page', params: { pipeline: 'editing' } },
      { projectId: meta.id, chapterId: null, pageId: 'pgX', regionId: null, raw: 'حرر هذه الصفحة' },
    );
    expect(records).toContain('run:editing');

    await agent.pause();
    expect(records.some((r) => r.startsWith('control:pause'))).toBe(true);
    expect(agent.getState().paused).toBe(true);

    await agent.resume();
    expect(records.some((r) => r.startsWith('control:resume'))).toBe(true);

    await agent.stop();
    expect(records.some((r) => r.startsWith('control:cancel'))).toBe(true);
    expect(agent.getState().running).toBe(false);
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
