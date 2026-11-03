// اختبار تكاملي 1: مشروع Editing Only من الإنشاء حتى التصدير — صفر استدعاءات AI (PHASE 17/21)
// هذا هو الاختبار الإلزامي: "اختبر أن إنشاء مشروع وتحريره وتصديره لا يتطلب أي استدعاء ترجمة".
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { ExportService } from '@main/services/export/exportService';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

describe('MODE A — Editing Only end-to-end (purity)', () => {
  it('mode-a-makes-zero-ai-calls: إنشاء → استيراد → نص عربي → تنضيد → حفظ → إعادة فتح → تصدير، دون أي نداء AI', async () => {
    const ctx = makeContext();
    const { meta, chapterId, report } = await makeProjectWithPages(ctx, { count: 3, mode: 'editing' });
    expect(report.imported.length).toBe(3);
    expect(meta.mode).toBe('editing');

    // ---- تجسس كامل على البوابة (يجب أن تسجل صفراً) ----
    const spyCalls: string[] = [];
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault()); // لا مزود مفعّل
    const realGateway = new AiGateway(registry, new InMemoryUsageStore());
    const gatewayProxy = new Proxy(realGateway, {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return (capability: string, req: unknown, opts: unknown) => {
            spyCalls.push(capability);
            return (target as any).call(capability, req, opts);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    // ---- تحرير: إنشاء طبقة نص عربي ----
    const { db } = ctx.projects.openProject(meta.id);
    const pages = ctx.projects.listPages(db, chapterId);
    const page1 = pages[0]!;
    const layerId = `${page1.id}:txt:1`;
    const bbox = { x: 60, y: 60, w: 340, h: 140 };
    ctx.projects.upsertLayer(db, {
      id: layerId,
      pageId: page1.id,
      kind: 'text',
      name: 'حوار',
      order: 10,
      visible: true,
      opacity: 1,
      origin: 'user',
      bbox,
    });
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`,
      layerId,
      regionId: null,
      text: 'هذا نص عربي داخل فقاعة الحوار للاختبار',
      style: { ...DEFAULT_TEXT_STYLE, fontSize: 22 },
      renderedAt: null,
    });
    // سجل تراجع (بقاء التاريخ)
    ctx.projects.addHistory(db, {
      projectId: meta.id,
      pageId: page1.id,
      kind: 'text:update',
      payload: { id: `tb:${layerId}`, patch: { text: 'هذا نص عربي داخل فقاعة الحوار للاختبار' } },
      inverse: { id: `tb:${layerId}`, patch: { text: '' } },
      label: 'كتابة نص',
      actor: 'user',
      providerId: null,
      ts: Date.now(),
      revision: 1,
    });
    db.close();

    // ---- تنضيد (AutoFit) — محلي تماماً ----
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    {
      const { db: db2 } = ctx.projects.openProject(meta.id);
      try {
        const blocks = ctx.projects.getTextBlocks(db2, page1.id);
        expect(blocks.length).toBe(1);
        const res = unwrapOk(await engine.layout(blocks[0]!.text, { w: bbox.w, h: bbox.h }, {
          fontSize: blocks[0]!.style.fontSize,
          minFontSize: blocks[0]!.style.minFontSize,
          lineHeight: blocks[0]!.style.lineHeight,
          align: blocks[0]!.style.align,
          direction: blocks[0]!.style.direction,
          autofit: blocks[0]!.style.autofit,
        }));
        expect(res.overflow).toBe(false);
        ctx.projects.upsertTextBlock(db2, { ...blocks[0]!, style: { ...blocks[0]!.style, fontSize: res.fontSize }, renderedAt: new Date().toISOString() });
      } finally {
        db2.close();
      }
    }

    // ---- حفظ وإغلاق وإعادة فتح ----
    ctx.projects.saveProject(meta.id);
    const afterReopen = ctx.projects.listProjects().find((p) => p.id === meta.id)!;
    expect(afterReopen.revision).toBe(1);
    {
      const { db: db3 } = ctx.projects.openProject(meta.id);
      try {
        const blocks = ctx.projects.getTextBlocks(db3, page1.id);
        expect(blocks.length).toBe(1);
        expect(blocks[0]!.text).toContain('عربي');
        const history = ctx.projects.listHistory(meta.id);
        expect(history.length).toBe(1);
        // التراجع يعمل بعد إعادة الفتح (استرجاع الحالة السابقة عبر inverse)
        const inv = history[0]!.inverse as { id: string; patch: { text: string } };
        expect(inv.patch.text).toBe('');
      } finally {
        db3.close();
      }
    }

    // ---- تشغيل مسار Editing كاملاً (توقف تحرير → استئناف → تصدير) عبر الوكيل المتجسس ----
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway: gatewayProxy as unknown as AiGateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });
    const jobPromise = runtime.run({
      projectId: meta.id,
      chapterId,
      pageIds: null,
      pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    jobPromise.catch(() => {}); // حراسة: منع unhandled rejection لو فشل مبكراً قبل الاستئناف
    // الخطوة التفاعلية (editing) تتوقف بانتظار المستخدم → نستأنف بعد لحظة
    await new Promise((r) => setTimeout(r, 150));
    expect(runtime.lastJobId).toBeTruthy();
    await runtime.control(runtime.lastJobId!, 'resume');
    const job = await jobPromise;
    expect(job.status).toBe('completed');

    // ---- تصدير مستقل ----
    const exporter = new ExportService(shaper, join(process.cwd(), 'resources', 'fonts'));
    {
      const { db: db4 } = ctx.projects.openProject(meta.id);
      try {
        const page = ctx.projects.listPages(db4, chapterId)[0]!;
        const blocks = ctx.projects.getTextBlocks(db4, page.id);
        const out = join('tests', 'tmp', `modeA-export-${Date.now()}`);
        await exporter.exportPages(
          [
            {
              pageId: page.id,
              order: 0,
              originalBuffer: readFileSync(page.originalPath),
              cleanBuffer: null,
              repairBuffers: [],
              textLayers: blocks.map((b) => ({
                name: b.id,
                text: b.text,
                box: bbox,
                style: b.style,
              })),
            },
          ],
          'png',
          out,
        );
        expect(existsSync(join(out, '0001.png'))).toBe(true);
      } finally {
        db4.close();
      }
    }

    // ---- الحسم: صفر استدعاءات AI في كل المسار ----
    expect(spyCalls.length).toBe(0); // ← الإثبات الجوهري
    expect(spyCalls).not.toContain('translation');
    expect(spyCalls).not.toContain('ocr');
    expect(spyCalls).not.toContain('detection');

    // جدول الاستخدام في قاعدة المشروع فارغ تماماً
    const { db: db5 } = ctx.projects.openProject(meta.id);
    try {
      const usage = db5.prepare(`SELECT COUNT(*) c FROM api_usage`).get() as any;
      expect(usage.c).toBe(0);
    } finally {
      db5.close();
    }
  });

  it('مسار الترجمة مرفوض صراحة في مشروع editing', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'editing' });
    const shaper = await ShapingService.create(NASKH);
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway: new AiGateway(registry, new InMemoryUsageStore()),
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });
    await expect(
      runtime.run({
        projectId: meta.id,
        chapterId,
        pageIds: null,
        pipeline: 'translation',
        options: { runCleanup: false, runQc: false, exportFormat: null },
      }),
    ).rejects.toMatchObject({ code: 'MODE_A_NO_AI' });
  });
});
