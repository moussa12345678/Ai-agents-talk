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
    const { deriveDetectionPolygon } = await import('@main/services/editor/maskOps');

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
      // P13-E04 (CASE-2): زرع مضلع أجنبي غير مقفل — إعادة الكشف تستحدثه
      // بمضلع مشتق (deriveDetectionPolygon حول bbox — D05) فيعلو عليه بشرعية
      // العقد الجديد (القفل وحده يحمي مضلع المستخدم — CASE-1 — G06 تغطيه).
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
      // P23/PL3-119 (النصف الأول) × P13-E04 (CASE-2): إعادة الكشف تستحدث
      // polygon بمضلع مشتق حتمي حول bbox (لا يبقى NULL أبداً بعد كشف 13)
      // — المضلع الأجنبي المزروع يُستبدل بشرعية (المشتق يعلو ما لم يُقفل).
      const expectedPolys = regions.map((r) => JSON.stringify(deriveDetectionPolygon(r.bbox)));
      for (const r of regions) {
        expect(r.polygon).not.toBeNull();
        expect(JSON.stringify(r.polygon)).toBe(JSON.stringify(deriveDetectionPolygon(r.bbox)));
      }
      // P23/PL3-119 (النصف الثاني): قناع التنظيف = المضلع (المشتق — 24 رأساً)
      // لا مستطيل bbox ذا الرؤوس الأربعة
      expect(inpaintCalls.length).toBe(regions.length);
      for (const call of inpaintCalls) {
        expect(call.maskPolygon.length).toBe(24);
        expect(expectedPolys).toContain(JSON.stringify(call.maskPolygon));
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

// ═══ P13 (FR-T4-009 #12 · S4-007): خيط الفيض — invalidWarnings تدفع أعلام المراجعة إلى addJobEvent('warn') ═══
// أحمر بالعقد حتى هبوط جراحة E03 (+43 سطراً) — كل الأرقام مقيسة بالمسبار probes/P13-G03.ts (25/25 ✓).
// سحابة A02-P1/D03-T5 — 11 رأساً بكسل صفحة مطلق؛ bbox المضلع نفسه {x:10,y:4,w:196,h:132}
const CLOUD: number[][] = [[28, 12], [92, 4], [152, 12], [196, 40], [206, 84], [188, 120],
  [140, 136], [76, 130], [24, 104], [10, 58], [34, 72]];

// بذر حالة فيض: منطقة مقفولة + طبقة مستخدم + كتلة (نمط p23-wiring:106). locked:true تخطّيها
// translation (فلتر !r.locked — runtime.ts:320) فلا كتل draft لها؛ وpolygon على INSERT جديد
// يصمد أمام إعادة الكشف (E04 §6 صف 8 — لا اصطدام معرفات mock).
function seedOverflowCase(ctx: ReturnType<typeof makeContext>, db: Database, pageId: string, id: string,
  bbox: { x: number; y: number; w: number; h: number }, polygon: number[][] | null,
  text: string, style: Record<string, unknown> = {}): void {
  ctx.projects.upsertRegion(db, { id: `r-${id}`, pageId, type: 'dialogue', bbox, polygon,
    direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
    bubbleId: null, confidence: 0.9, locked: true, editStatus: 'new', procStatus: 'pending' });
  ctx.projects.upsertLayer(db, { id: `l-${id}`, pageId, kind: 'text', name: `طبقة ${id}`, order: 3,
    visible: true, opacity: 1, origin: 'user', bbox: null });
  ctx.projects.upsertTextBlock(db, {
    id: `tb-${id}`, layerId: `l-${id}`, regionId: `r-${id}`, text,
    style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false, align: 'center',
      color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0,
      direction: 'rtl', autofit: true, minFontSize: 10, ...style } as never,
    renderedAt: null,
  });
}

// B06 §6: قراءة job_events مباشرة — warn يكتب DB خارج onEvent (الفخ الموثق B06 §3)
function warnEvents(db: Database): { pageId: string; warnings: string[] }[] {
  const rows = db.prepare(`SELECT data FROM job_events WHERE kind = 'warn'`).all() as { data: string }[];
  return rows.map((r) => JSON.parse(r.data) as { pageId: string; warnings: string[] });
}
const warnBlob = (db: Database): string => warnEvents(db).map((e) => e.warnings.join('\n')).join('\n');

describe('P13/FR-T4-009 (#12): خيط الفيض — أعلام المراجعة تدق قناة jobEvent warn', () => {
  async function setup() {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const runtime = makeRuntime(ctx, gateway, await ShapingService.create(NASKH));
    const { db } = ctx.projects.openProject(meta.id);
    const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
    return { ctx, meta, chapterId, pageId, runtime, db };
  }

  it('تشغيلة mock نقية → صفر أحداث warn إطلاقاً (لا OVERFLOW_/MINFONT_FLOOR/SHAPE_INVALID — لا ضجيج)', async () => {
    const { ctx, meta, chapterId, runtime, db } = await setup();
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const rows = db2.prepare(`SELECT COUNT(*) c FROM job_events WHERE kind = 'warn'`).get() as any;
      expect(rows.c).toBe(0); // كتل mock الثلاث تلائم (fs=18) — وqc الصفحي صامت (مسبور B2)
      expect(warnBlob(db2)).not.toMatch(/OVERFLOW_GEO:|OVERFLOW_INK:|MINFONT_FLOOR:|SHAPE_INVALID:/);
    } finally { db2.close(); }
  }, 30000);

  it('polygon=null تسقط إلى bbox → لا SHAPE_INVALID كاذباً ولا أي تحذير لكتلة تلائم (C05 حالة د)', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setup();
    seedOverflowCase(ctx, db, pageId, 'fallback', { x: 20, y: 20, w: 300, h: 90 }, null, 'سلام');
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      expect(blob).not.toContain('SHAPE_INVALID'); // الغياب حالة نظامية — لا يُشتعل أبداً
      expect(blob).not.toContain('tb-fallback');   // كتلة تلائم على bbox: صفر أعلام من أي نوع
    } finally { db2.close(); }
  }, 30000);

  it('فيض هندسي ثابت الحجم (autofit:false) → OVERFLOW_GEO:كتلة — القالب الحرفي كاملاً + pageId صحيح', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setup();
    seedOverflowCase(ctx, db, pageId, 'geo', { x: 20, y: 20, w: 300, h: 76 }, null, 'سلام',
      { fontSize: 40, lineHeight: 2.0, autofit: false });
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      // lh=2.0 > امتداد نسخ (1.703) ⇒ heightPx=80 > 76.001 والحبر داخل كتلة الأسطر: نقي هندسياً
      expect(blob).toContain('OVERFLOW_GEO:كتلة tb-geo: النص يفيض هندسياً عن الفقاعة عند حجم 40px — ارتفاع النص 80px في شريط كتابي 76px');
      expect(blob).not.toContain('OVERFLOW_INK:كتلة tb-geo');
      expect(warnEvents(db2).some((e) => e.pageId === pageId && e.warnings.some((w) => w.startsWith('OVERFLOW_GEO:كتلة tb-geo:')))).toBe(true);
    } finally { db2.close(); }
  }, 30000);

  it('فيض حبري فقط (بقعة S4-013 الحدية — line-metrics §3) → OVERFLOW_INK:كتلة وinkBottomPx في الرسالة حرفياً', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setup();
    // سنس: امتداد hhea الكبير (2.112em) يتجاوز lh=1.6 — box.h = heightPx بالحدّ (51.2)
    seedOverflowCase(ctx, db, pageId, 'ink', { x: 20, y: 120, w: 300, h: 51.2 }, null, 'سلام',
      { fontFamily: 'Noto Sans Arabic', fontSize: 32, lineHeight: 1.6, autofit: false });
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      expect(blob).toContain('OVERFLOW_INK:كتلة tb-ink: حبر النص ينزل حتى 67.6px وقاع الشريط الكتابي 51px — سيُقصّ عند التصدير');
      expect(blob).not.toContain('OVERFLOW_GEO:كتلة tb-ink'); // ملاءمة هندسية بالمساواة — الفيض حبري صرف
    } finally { db2.close(); }
  }, 30000);

  it('استنفاد autofit عند الأرضية → MINFONT_FLOOR:كتلة (+GEO/INK معها — الشروط مستقلة بلا else)', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setup();
    seedOverflowCase(ctx, db, pageId, 'floor', { x: 20, y: 220, w: 300, h: 15 }, null, 'سلام',
      { fontSize: 18, minFontSize: 10, lineHeight: 1.6, autofit: true });
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      // البحث [10..18] يستنفد كلياً ⇒ fs=10 (الحضيض) وheightPx=16 > 15.001
      expect(blob).toContain('MINFONT_FLOOR:كتلة tb-floor: وصل النص إلى أرضية أصغر حجم مقروء (10px) وما زال يفيض — ارتفاع 16px في شريط 15px — يتطلب مراجعة بشرية');
      expect(blob).toContain('OVERFLOW_GEO:كتلة tb-floor: النص يفيض هندسياً عن الفقاعة عند حجم 10px — ارتفاع النص 16px في شريط كتابي 15px');
      expect(blob).toContain('OVERFLOW_INK:كتلة tb-floor: حبر النص ينزل حتى 17.0px وقاع الشريط الكتابي 15px — سيُقصّ عند التصدير');
      expect(blob).toContain('وصل النص لأصغر حجم دون ملاءمة كاملة'); // بروكسي qc الصفحي يبقى (C05 §4-2)
    } finally { db2.close(); }
  }, 30000);

  it('مضلع فاسد (رأسان) → SHAPE_INVALID:كتلة قبل layout — القالب كاملاً، والملاءمة تكمل على bbox والمهمة completed', async () => {
    const { ctx, meta, chapterId, runtime, db, pageId } = await setup();
    seedOverflowCase(ctx, db, pageId, 'shape', { x: 20, y: 300, w: 300, h: 90 }, [[10, 10], [200, 10]], 'سلام');
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed'); // إعلان لا كسر (S4-004)
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      expect(blob).toContain('SHAPE_INVALID:كتلة tb-shape: مضلع الفقاعة غير صالح (TOO_FEW_VERTICES — 2 < 3 رؤوس مفيدة) — استُخدم الصندوق المحيط بديلاً (300×90px)؛ راجع شكل الفقاعة لملاءمة أدق');
      expect(blob).not.toContain('OVERFLOW_GEO:كتلة tb-shape'); // الهوية على bbox: كتلة تلائم فلا فيض
      expect(blob).not.toContain('OVERFLOW_INK:كتلة tb-shape');
      const block = ctx.projects.getTextBlocks(db2, pageId).find((b) => b.id === 'tb-shape')!;
      expect(block.renderedAt).not.toBeNull(); // نُضّدت فعلاً — المسار لم ينكسر
    } finally { db2.close(); }
  }, 30000);

  it('SHAPE_INVALID قبل layout عمداً (E03 §4-د): كتلة فارغة النص بمضلع فاسد تُحذَّر رغم تخطّي empty المبكر', async () => {
    const { ctx, meta, chapterId, runtime, db, pageId } = await setup();
    seedOverflowCase(ctx, db, pageId, 'shape-empty', { x: 20, y: 420, w: 300, h: 90 }, [[10, 10], [200, 10]], '');
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      expect(warnBlob(db2)).toContain('SHAPE_INVALID:كتلة tb-shape-empty:');
      // الكتلة نفسها لم تُنضّد (تخطّي empty بلا upsert): الدفع كان قبل نداء layout لا بعده
      const block = ctx.projects.getTextBlocks(db2, pageId).find((b) => b.id === 'tb-shape-empty')!;
      expect(block.renderedAt).toBeNull();
    } finally { db2.close(); }
  }, 30000);

  it('مضلع سليم يضيّق الشريط (سحابة D03) → كتلة كانت تلائم بbbox تفيض بالمضلع — والتوأم بلا مضلع صامت', async () => {
    const { ctx, meta, chapterId, runtime, db, pageId } = await setup();
    const CLOUD_BOX = { x: 10, y: 4, w: 196, h: 132 };
    const onEdge = { fontSize: 64, lineHeight: 2.0, autofit: false }; // heightPx=128 على حدّ 132
    seedOverflowCase(ctx, db, pageId, 'cloud-null', CLOUD_BOX, null, 'سلام', onEdge);
    seedOverflowCase(ctx, db, pageId, 'cloud-poly', CLOUD_BOX, CLOUD, 'سلام', onEdge);
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      // inscribed ≈ 122×84 (نسبة ≈0.63 من bbox) يقلب الملاءمة؛ الحشية شبكية (insc:v1/D07 —
      // D03 T5 @grid=4) فتُقفل البادئة+المعرّف لا القالب الكامل (wh يعتمد دقة الشبكة)
      expect(blob).toContain('OVERFLOW_GEO:كتلة tb-cloud-poly:');
      expect(blob).not.toContain('كتلة tb-cloud-null');     // التوأم بلا مضلع: هوية P12 نظيفة
      expect(blob).not.toContain('SHAPE_INVALID:كتلة tb-cloud'); // المضلع سليم — لا كذب
    } finally { db2.close(); }
  }, 30000);

  it('الاستقلالية: تحذير لكل كتلة بمعرّفها — كتلتان تفيضان بقيم مقيسة مختلفة وثالثة صامتة', async () => {
    const { ctx, meta, chapterId, runtime, db, pageId } = await setup();
    seedOverflowCase(ctx, db, pageId, 'ind-a', { x: 250, y: 460, w: 300, h: 76 }, null, 'سلام', { fontSize: 40, lineHeight: 2.0, autofit: false });
    seedOverflowCase(ctx, db, pageId, 'ind-b', { x: 250, y: 560, w: 260, h: 60 }, null, 'سلام', { fontSize: 32, lineHeight: 2.0, autofit: false });
    seedOverflowCase(ctx, db, pageId, 'ind-clean', { x: 250, y: 650, w: 300, h: 90 }, null, 'سلام');
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      expect(blob).toContain('OVERFLOW_GEO:كتلة tb-ind-a: النص يفيض هندسياً عن الفقاعة عند حجم 40px — ارتفاع النص 80px في شريط كتابي 76px');
      expect(blob).toContain('OVERFLOW_GEO:كتلة tb-ind-b: النص يفيض هندسياً عن الفقاعة عند حجم 32px — ارتفاع النص 64px في شريط كتابي 60px');
      expect(blob).not.toContain('tb-ind-clean'); // النظيفة: لا سطر واحد يحمل معرّفها
    } finally { db2.close(); }
  }, 30000);

  // P13-V07/it-ب (H03 §2 — توأم M8 الأنبوبي): detect الأنبوبي يكتب المضلع
  // الاصطناعي عند الإدراج الأول (runtime.ts:245 — polygon: deriveDetectionPolygon).
  // بطارية G03 تبذر مضلعاتها مباشرة (upsertRegion) فلا تمر بموضع الكشف، وPL3-119
  // المحدّث يقتل null-write عبر CASE-2 (إعادة الكشف) لا عبر الإدراج الأول — هنا
  // العقد مباشر: مناطق mock بعد التشغيل الأول تحمل polygon=[24 رأساً] لا null.
  it('detect الأنبوبي يكتب المضلع الاصطناعي: مناطق mock بعد التشغيل تحمل polygon=[24 رأساً] داخل bbox — لا null-write', async () => {
    const { ctx, meta, chapterId, runtime, db, pageId } = await setup();
    db.close();
    const job = await runtime.run(runReq(meta, chapterId)); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const mockRegions = ctx.projects.getRegions(db2, pageId).filter((r) => r.id.startsWith(`${pageId}:mock-`));
      expect(mockRegions.length).toBe(3); // ثلاث مناطق mock (مزود وهمي)
      for (const r of mockRegions) {
        expect(r.polygon, r.id).not.toBeNull();          // null-write القديم ⇒ أحمر هنا
        expect(Array.isArray(r.polygon), r.id).toBe(true);
        expect(r.polygon!.length, r.id).toBe(24);        // ellipse-24 (D05) — لا 3 ولا 4
        for (const v of r.polygon!) {                     // تقوية: كل رأس داخل bbox (عامل 0.98 — هامش الحبر)
          expect(v[0]).toBeGreaterThanOrEqual(r.bbox.x);
          expect(v[0]).toBeLessThanOrEqual(r.bbox.x + r.bbox.w);
          expect(v[1]).toBeGreaterThanOrEqual(r.bbox.y);
          expect(v[1]).toBeLessThanOrEqual(r.bbox.y + r.bbox.h);
        }
      }
    } finally { db2.close(); }
  }, 30000);
});
