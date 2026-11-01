// P23 — اختبارات انحدار خط الأنابيب (بوابة ما قبل الطبقة 3)
// PL3-120 (تصادم المعرفات المتزامنة — ساعة مجمّدة)، PL3-118 (استجابة ناقصة + بوابة تنظيف موثقة)،
// PL3-077 (دهس لقطة قديمة أثناء انتظار التنضيد)، PL3-119 (حفظ المضلع + قناع المضلع)،
// PL3-085 (سقف تكلفة الصفحة — decideInpaint موصول فعلاً).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Database } from 'better-sqlite3';
import { ShapingService, type ShapedRun } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createMockProvider } from '@main/services/ai/providers/mock';
import type { AnyAiProvider, OcrRequest, OcrResponse } from '@shared/contracts/ai';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

const FONTS = join(process.cwd(), 'resources', 'fonts');

function enableMock(registry: ProviderRegistry) {
  const mock = registry.list().find((p) => p.id === 'mock')!;
  return registry.upsert({ ...mock, enabled: true });
}

function makeRuntime(ctx: ReturnType<typeof makeContext>, gateway: AiGateway, shaper: ShapingService) {
  return new PipelineRuntime({
    projects: ctx.projects,
    gateway,
    shaper,
    fontsDir: FONTS,
  });
}

function runReq(meta: { id: string }, chapterId: string, opts: { runCleanup?: boolean } = {}) {
  return {
    projectId: meta.id,
    chapterId,
    pageIds: null as null,
    pipeline: 'translation' as const,
    options: { runCleanup: opts.runCleanup ?? false, runQc: false, exportFormat: null },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('P23/PL3-120: تصادم المعرفات المتزامنة (ساعة مجمّدة)', () => {
  it('دفعة 3 صفحات بساعة مجمّدة كلياً — لا UNIQUE crash (كانت تنهار في الصفحة 2)', async () => {
    vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ['Date'] });
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 3, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    const runtime = makeRuntime(ctx, gateway, shaper);

    const job = await runtime.run(runReq(meta, chapterId));
    expect(job.status).toBe('completed');
    expect(job.error).toBeNull();

    const { db } = ctx.projects.openProject(meta.id);
    try {
      expect((db.prepare(`SELECT COUNT(*) c FROM story_context`).get() as any).c).toBe(3); // صف لكل صفحة
      expect((db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as any).c).toBe(9); // 3 مناطق × 3 صفحات
      expect((db.prepare(`SELECT COUNT(*) c FROM translations`).get() as any).c).toBe(9);
    } finally {
      db.close();
    }
  }, 30000);
});

describe('P23/PL3-118: استجابة ترجمة ناقصة = فشل صريح لا نجاح صامت', () => {
  it('إسقاط آخر مقطع من رد المزود → المهمة تفشل بـ PARTIAL_TRANSLATION ولا تنظيف', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    // بوابة تعترض رد الترجمة وتُسقط آخر مقطع — محاكاة استجابة ناقصة من مزود حقيقي
    const droppingGateway = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return async (...args: any[]) => {
            const res = await (target as any).call(...args);
            if (args[0] === 'translation' && Array.isArray(res?.items) && res.items.length > 1) {
              res.items = res.items.slice(0, -1);
            }
            return res;
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AiGateway;
    const shaper = await ShapingService.create(NASKH);
    const runtime = makeRuntime(ctx, droppingGateway, shaper);

    const job = await runtime.run(runReq(meta, chapterId, { runCleanup: true }));
    expect(job.status).toBe('failed');
    expect(String(job.error)).toContain('PARTIAL_TRANSLATION');
    // لا ملف تنظيف — الرسم الأصلي لم يُمس
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(existsSync(join(meta.dirPath, 'work', 'clean', `${pages[0]!.id}.png`))).toBe(false);
    } finally {
      db.close();
    }
  }, 30000);

  it('منطقة بلا ترجمة عند التنظيف → تخطٍّ موثّق بحدث warn لا صمت', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    // مزود يعيد OCR لمنطقتين فقط من 3 → الثالثة تبقى pending → تنظيف متخطى موثقاً
    registry.registerKind('partial-ocr', (cfg) => {
      const mock = createMockProvider(cfg) as any;
      return {
        ...mock,
        async recognize(req: OcrRequest, ctx2: any): Promise<OcrResponse> {
          const full = await mock.recognize(req, ctx2);
          return { ...full, items: full.items.slice(0, -1) };
        },
      } as AnyAiProvider;
    });
    registry.upsert({
      id: 'partial',
      label: 'OCR ناقص',
      kind: 'partial-ocr',
      capabilities: ['detection', 'ocr', 'translation', 'context'],
      production: false,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    registry.upsert({ ...registry.list().find((p) => p.id === 'mock')!, enabled: false });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    const runtime = makeRuntime(ctx, gateway, shaper);

    const job = await runtime.run(runReq(meta, chapterId, { runCleanup: true }));
    expect(job.status).toBe('completed');
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const events = db.prepare(`SELECT kind, data FROM job_events WHERE kind = 'warn'`).all() as any[];
      const skip = events.find((e) => String(e.data).includes('cleanup-skipped-incomplete'));
      expect(skip).toBeTruthy(); // التخطي مرئي للمستخدم — ليس عودة صامتة
      const pages = ctx.projects.listPages(db, chapterId);
      expect(existsSync(join(meta.dirPath, 'work', 'clean', `${pages[0]!.id}.png`))).toBe(false);
    } finally {
      db.close();
    }
  }, 30000);
});

describe('P23/PL3-077: لا دهس لنص المستخدم أثناء انتظار التنضيد', () => {
  it('تحرير المستخدم أثناء layout await يبقى — الكتابة الخلفية تدمج الحقول المملوكة فقط', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const realShaper = await ShapingService.create(NASKH);
    let userEditInjected = false;
    const USER_TEXT = 'نص المستخدم الذي حرره أثناء الانتظار';
    // مشكّل يعترض أول نداء shape (بداية AutoFit) فيكتب نص المستخدم من اتصال ثانٍ —
    // محاكاة تحرير متزامن من الواجهة أثناء انتظار التخطيط غير المتزامن
    const shaper = new Proxy(realShaper, {
      get(target, prop, receiver) {
        if (prop === 'shape') {
          return async (text: string, opts: any): Promise<ShapedRun> => {
            if (!userEditInjected) {
              userEditInjected = true;
              const { db } = ctx.projects.openProject(meta.id);
              try {
                db.prepare(`UPDATE text_blocks SET text = ?`).run(USER_TEXT);
              } finally {
                db.close();
              }
            }
            return (target as any).shape(text, opts);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as ShapingService;
    const runtime = makeRuntime(ctx, gateway, shaper);

    const job = await runtime.run(runReq(meta, chapterId));
    expect(job.status).toBe('completed');

    const { db } = ctx.projects.openProject(meta.id);
    try {
      const blocks = db.prepare(`SELECT text FROM text_blocks`).all() as { text: string }[];
      expect(blocks.length).toBeGreaterThan(0);
      // القديم: اللاقطة الكاملة كانت تعيد نص المزود الوهمي وتدهس تحرير المستخدم
      for (const b of blocks) expect(b.text).toBe(USER_TEXT);
    } finally {
      db.close();
    }
  }, 30000);
});

describe('P23/PL3-119: المضلع محفوظ ويُستخدم كقناع', () => {
  it('إعادة الكشف لا تمسح polygon، والتنظيف يستخدم المضلع لا الصندوق', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const inpaintCalls: { maskPolygon: number[][] }[] = [];
    const spyingGateway = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return async (...args: any[]) => {
            if (args[0] === 'inpainting') inpaintCalls.push({ maskPolygon: args[1].maskPolygon });
            return (target as any).call(...args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AiGateway;
    const shaper = await ShapingService.create(NASKH);
    const runtime = makeRuntime(ctx, spyingGateway, shaper);

    // تشغيل أول (ينشئ المناطق)
    await runtime.run(runReq(meta, chapterId));
    const seededPolygon = [
      [11, 12], [34, 12], [34, 56], [11, 56], [20, 70],
    ];
    const { db } = ctx.projects.openProject(meta.id);
    let pageId: string;
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      pageId = pages[0]!.id;
      db.prepare(`UPDATE regions SET polygon = ? WHERE page_id = ?`).run(JSON.stringify(seededPolygon), pageId);
    } finally {
      db.close();
    }

    // تشغيل ثانٍ مع تنظيف: إعادة الكشف ثم تنظيف بالمضلع
    inpaintCalls.length = 0;
    const job = await runtime.run(runReq(meta, chapterId, { runCleanup: true }));
    expect(job.status).toBe('completed');

    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const regions = ctx.projects.getRegions(db2, pageId!);
      // P23/PL3-119 (النصف الأول): إعادة الكشف كانت تمسح polygon إلى NULL
      for (const r of regions) {
        expect(r.polygon).not.toBeNull();
        expect(r.polygon).toEqual(seededPolygon);
      }
      // P23/PL3-119 (النصف الثاني): قناع التنظيف = المضلع لا مستطيل bbox
      expect(inpaintCalls.length).toBe(regions.length);
      for (const call of inpaintCalls) {
        expect(call.maskPolygon).toEqual(seededPolygon);
      }
    } finally {
      db2.close();
    }
  }, 60000);
});

describe('P23/PL3-085: سقف تكلفة التنظيف لكل صفحة — decideInpaint موصول', () => {
  it('18 منطقة بسقف $0.50 و$0.04/قسمة → 12 نداء فقط + حدث warn (لا تجاوز)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 10000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    let inpaintCalls = 0;
    const countingGateway = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return async (...args: any[]) => {
            if (args[0] === 'inpainting') inpaintCalls++;
            return (target as any).call(...args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AiGateway;
    const shaper = await ShapingService.create(NASKH);
    const runtime = makeRuntime(ctx, countingGateway, shaper);

    // تشغيل أول (3 مناطق موك)، ثم زرع 15 منطقة إضافية «مترجمة» → 18 عند التنظيف
    await runtime.run(runReq(meta, chapterId));
    const { db } = ctx.projects.openProject(meta.id);
    let pageId: string;
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      pageId = pages[0]!.id;
      const tx = (db as Database).transaction(() => {
        for (let i = 0; i < 15; i++) {
          db.prepare(
            `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
             VALUES (?, ?, 'dialogue', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'translated')`,
          ).run(`extra-${i}`, pageId!, JSON.stringify({ x: 10 + i * 5, y: 20, w: 40, h: 30 }));
        }
        db.prepare(`UPDATE regions SET proc_status = 'translated' WHERE page_id = ?`).run(pageId!);
      });
      tx();
    } finally {
      db.close();
    }

    inpaintCalls = 0;
    const job = await runtime.run(runReq(meta, chapterId, { runCleanup: true }));
    expect(job.status).toBe('completed');

    // 0.50 / 0.04 = 12 قسمة كحد أقصى (الثالثة عشرة تجعل الإجمالي 0.52)
    expect(inpaintCalls).toBe(12);
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const warns = (db2.prepare(`SELECT data FROM job_events WHERE kind = 'warn'`).all() as any[])
        .map((w) => String(w.data));
      expect(warns.some((w) => w.includes('inpaint-budget-capped'))).toBe(true);
    } finally {
      db2.close();
    }
  }, 60000);
});
