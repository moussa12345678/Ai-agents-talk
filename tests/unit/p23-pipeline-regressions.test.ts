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
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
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

function runReq(
  meta: { id: string },
  chapterId: string,
  opts: { runCleanup?: boolean; runQc?: boolean; pageIds?: string[] | null } = {},
) {
  return {
    projectId: meta.id,
    chapterId,
    // STAGE 06 · PHASE 03 (FR-T6-002): نطاق الفصل يتخطى المكتمل (exported) —
    // سيناريوهات «إعادة المعالجة» هنا تستهدف الصفحة صراحة بpageIds.
    // (إصلاح موجة التدقيق 1 · V03-6/م2): runQc صار يعمل فعلاً (كان خياراً ميتاً
    // — تعريف qc بلا optional:true يجعل التخطي مستحيلاً)؛ أي اختبار يفحص
    // مسار qc الصفحي يجب أن يفعّله صراحة الآن
    pageIds: (opts.pageIds ?? null) as string[] | null,
    pipeline: 'translation' as const,
    options: { runCleanup: opts.runCleanup ?? false, runQc: opts.runQc ?? false, exportFormat: null },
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
  }, 90000);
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

    const job = await runtime.run(runReq(meta, chapterId, { runCleanup: false }));
    expect(job.status).toBe('failed');
    expect(String(job.error)).toContain('PARTIAL_TRANSLATION');
    // لا ملف تنظيف — الرسم الأصلي لم يُمس
    // (STAGE 06 · PHASE 04 — تحديث أرضية بقانون FR-T6-006: كان runCleanup:true
    // يصل الخطوة فتتخطاها موثقة — الآن طلب cleanup يُرفض كله عند مدخل run قبل
    // أي كلفة؛ هذا الاختبار يعزف على false حصراً لأن موضوعه حارس الترجمة الناقصة)
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(existsSync(join(meta.dirPath, 'work', 'clean', `${pages[0]!.id}.png`))).toBe(false);
    } finally {
      db.close();
    }
  }, 90000);

  // (وسم قاعدة 20: فوق مزود mock «قادر» اصطناعياً — الرفض المبكر يسبق لمسه أصلاً)
  it('FR-T6-006 (تحديث أرضية بقانون الفازة 04): طلب cleanup يُرفض مصنَّفاً قبل أي كلفة — حتى مع مزود قادر', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    // مزود يعيد OCR لمنطقتين فقط من 3 → الثالثة تبقى pending — تحت القانون القديم
    // كان تنظيفها يتخطى موثقاً بحدث warn؛ تحت قانون FR-T6-006 الطلب كله يُرفض
    // عند المدخل قبل لمس المزود أصلاً (الرفض أسبق من أي فرق بين المزودات)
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

    await expect(runtime.run(runReq(meta, chapterId, { runCleanup: true })))
      .rejects.toThrow(/CLEANUP_WRITE_EXTINGUISHED/);
    const { db } = ctx.projects.openProject(meta.id);
    try {
      // لا مهمة ولا أحداث ولا كتابة — الرفض سبق كل شيء
      expect(ctx.projects.listJobs(meta.id).length).toBe(0);
      const events = db.prepare(`SELECT kind FROM job_events`).all() as { kind: string }[];
      expect(events.length).toBe(0);
      const pages = ctx.projects.listPages(db, chapterId);
      expect(existsSync(join(meta.dirPath, 'work', 'clean', `${pages[0]!.id}.png`))).toBe(false);
    } finally {
      db.close();
    }
  }, 90000);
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
  }, 90000);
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

    // تشغيل ثانٍ بإعادة معالجة صريحة للصفحة (FR-T6-002: نطاق الفصل كله يتخطى
    // المكتمل — إعادة الكشف هنا قرار معالجة لا استئناف). STAGE 06 · PHASE 04
    // (تحديث أرضية بقانون FR-T6-006): كان runCleanup:true يوصل التشغيلة حتى
    // خطوة التنظيف فترمي منتصفاً (failed/CLEANUP_WRITE_EXTINGUISHED) — الآن
    // طلب cleanup يُرفض عند مدخل run قبل أي كلفة، وهذا الاختبار يعزف على
    // false لأن موضوعه الحقيقي حفظ المضلع عبر إعادة الكشف (النصف الأول من
    // PL3-119)؛ نصف «قناع النداء» انتقل مع النداء إلى الطور 16 كما هو موثق
    inpaintCalls.length = 0;
    const job = await runtime.run(runReq(meta, chapterId, { runCleanup: false, pageIds: [pageId!] }));
    expect(job.status).toBe('completed');
    expect(job.error).toBeNull();
    expect(inpaintCalls.length).toBe(0); // لا نداءات ترميم — الكتابة مطفأة (S5-005)

    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const regions = ctx.projects.getRegions(db2, pageId!);
      // P23/PL3-119 (النصف الأول) × P13-E04 (CASE-2): إعادة الكشف تستحدث
      // polygon بمضلع مشتق حتمي حول bbox (لا يبقى NULL أبداً بعد كشف 13)
      // — المضلع الأجنبي المزروع يُستبدل بشرعية (المشتق يعلو ما لم يُقفل).
      for (const r of regions) {
        expect(r.polygon).not.toBeNull();
        expect(JSON.stringify(r.polygon)).toBe(JSON.stringify(deriveDetectionPolygon(r.bbox)));
      }
      // (تحديث أرضية الفازة 04): حادث إطفاء التنظيف القديم (warn + رمي منتصفاً)
      // حلّ محله الرفض المباشر عند مدخل run — يشهد له اختبار FR-T6-006 في هذا
      // الملف وpipeline-mode-b-cleanup؛ هنا لا warn إطلاقاً لأن الخطوة متخطاة
      const events = db2.prepare(`SELECT kind, data FROM job_events WHERE kind = 'warn'`).all() as any[];
      expect(events.some((e) => String(e.data).includes('cleanup-disabled-working-image-phase14'))).toBe(false);
      // لا ملف work/clean — الكتابة القديمة ممنوعة (S5-005)
      expect(existsSync(join(meta.dirPath, 'work', 'clean', `${pageId}.png`))).toBe(false);
    } finally {
      db2.close();
    }
  }, 90000);
});

describe('P23/PL3-085: سقف تكلفة التنظيف لكل صفحة — decideInpaint موصول', () => {
  it('FR-T6-006 (تحديث أرضية بقانون الفازة 04): إطفاء كتابة التنظيف صار رفضاً مصنَّفاً عند مدخل run — صفر نداءات سحابية وصفر مهام وصفر أحداث', async () => {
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
    // استهداف صريح للصفحة (FR-T6-002): نطاق الفصل كله كان سيتخطى الصفحة
    // المصدّرة من التشغيلة الأولى. STAGE 06 · PHASE 04 (تحديث أرضية بقانون
    // FR-T6-006): إطفاء كتابة التنظيف صار رفضاً مصنَّفاً عند مدخل run — قبل
    // أي خطوة ونداء وحدث — بدل الرمي منتصفاً بعد الدفع؛ حارس السقف decideInpaint
    // نفسه لم يُقتل: واجهته الحية الآن engineDispatch.ts خارج الأنبوب، ومسار
    // الأنبوب الجديد يُبنى في الطور 16 فوق المراجعة الصريحة (مقبولات → صورة عمل).
    await expect(runtime.run(runReq(meta, chapterId, { runCleanup: true, pageIds: [pageId!] })))
      .rejects.toThrow(/CLEANUP_WRITE_EXTINGUISHED/);
    expect(inpaintCalls).toBe(0); // صفر كلفة سحاب — الرفض قبل الحلقة كلها
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      // لا مهمة ولا أحداث — الرفض سبق إنشاء السجل نفسه
      expect(ctx.projects.listJobs(meta.id).filter((j) => j.pipeline === 'translation').length).toBe(1); // التشغيلة الأولى وحدها
      const warns = (db2.prepare(`SELECT data FROM job_events WHERE kind = 'warn'`).all() as { data: string }[])
        .map((w) => String(w.data));
      expect(warns.some((w) => w.includes('cleanup-disabled-working-image-phase14'))).toBe(false); // الخطوة لم تُبلغ أصلاً
      const pages = ctx.projects.listPages(db2, chapterId);
      expect(existsSync(join(meta.dirPath, 'work', 'clean', `${pages[0]!.id}.png`))).toBe(false);
    } finally {
      db2.close();
    }
  }, 90000);
});

// ═══ P13 (FR-T4-009 #12 · S4-007): خيط الفيض — invalidWarnings تدفع أعلام المراجعة إلى addJobEvent('warn') ═══
// أحمر بالعقد حتى هبوط جراحة E03 (+43 سطراً) — كل الأرقام مقيسة بالمسبار probes/P13-G03.ts (25/25 ✓).
// سحابة A02-P1/D03-T5 — 11 رأساً بكسل صفحة مطلق؛ bbox المضلع نفسه {x:10,y:4,w:196,h:132}
const CLOUD: number[][] = [[28, 12], [92, 4], [152, 12], [196, 40], [206, 84], [188, 120],
  [140, 136], [76, 130], [24, 104], [10, 58], [34, 72]];

// بذر حالة فيض: منطقة + طبقة مستخدم + كتلة (نمط p23-wiring:106). (فازة 05 —
// تحريك أرضية موثق في البذر أدناه): البذرة صارت مفتوحة كي لا يطفئ فلتر
// الأقفال الجديد لخطوة التنضيد خيوط الفيض؛ وpolygon على INSERT جديد
// يصمد أمام إعادة الكشف (E04 §6 صف 8 — لا اصطدام معرفات mock).
function seedOverflowCase(ctx: ReturnType<typeof makeContext>, db: Database, pageId: string, id: string,
  bbox: { x: number; y: number; w: number; h: number }, polygon: number[][] | null,
  text: string, style: Record<string, unknown> = {}): void {
  ctx.projects.upsertRegion(db, { id: `r-${id}`, pageId, type: 'dialogue', bbox, polygon,
    direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
    bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending' }); // (فازة 05 · تحريك أرضية موثق): كان locked:true عرضياً — فلتر AutoFit للأقفال (مصفوفة الممنوع مطلقاً) يتخطى المقفل فتخبو تحذيرات خيط الفيض هذه؛ القفل ليس موضوع هذه الاختبارات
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
    // (W4-E/N1): تفعيل qc صريح — بعد إحياء الخيار، runQc:false صار يتخطى qc فعلاً،
    // فاختبار «صمت qc على الصفحات السليمة» كان سيصبح فارغاً (صمت بالتخطي لا بالسلامة)
    const job = await runtime.run(runReq(meta, chapterId, { runQc: true })); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const rows = db2.prepare(`SELECT COUNT(*) c FROM job_events WHERE kind = 'warn'`).get() as any;
      expect(rows.c).toBe(0); // كتل mock الثلاث تلائم (fs=18) — وqc الصفحي صامت (مسبور B2)
      expect(warnBlob(db2)).not.toMatch(/OVERFLOW_GEO:|OVERFLOW_INK:|MINFONT_FLOOR:|SHAPE_INVALID:/);
    } finally { db2.close(); }
  }, 90000);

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
  }, 90000);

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
  }, 90000);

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
  }, 90000);

  it('استنفاد autofit عند الأرضية → MINFONT_FLOOR:كتلة (+GEO/INK معها — الشروط مستقلة بلا else)', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setup();
    seedOverflowCase(ctx, db, pageId, 'floor', { x: 20, y: 220, w: 300, h: 15 }, null, 'سلام',
      { fontSize: 18, minFontSize: 10, lineHeight: 1.6, autofit: true });
    db.close();
    // (إصلاح موجة التدقيق 1): تفعيل qc صريح — التأكيد الرابع أدناه (بروكسي qc
    // الصفحي C05 §4-2) كان يمر اعتماداً على الخيار الميت قبل إصلاحه
    const job = await runtime.run(runReq(meta, chapterId, { runQc: true })); expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      // البحث [10..18] يستنفد كلياً ⇒ fs=10 (الحضيض) وheightPx=16 > 15.001
      expect(blob).toContain('MINFONT_FLOOR:كتلة tb-floor: وصل النص إلى أرضية أصغر حجم مقروء (10px) وما زال يفيض — ارتفاع 16px في شريط 15px — يتطلب مراجعة بشرية');
      expect(blob).toContain('OVERFLOW_GEO:كتلة tb-floor: النص يفيض هندسياً عن الفقاعة عند حجم 10px — ارتفاع النص 16px في شريط كتابي 15px');
      expect(blob).toContain('OVERFLOW_INK:كتلة tb-floor: حبر النص ينزل حتى 17.0px وقاع الشريط الكتابي 15px — سيُقصّ عند التصدير');
      // بروكسي qc الصفحي يبقى (C05 §4-2) — (إصلاح موجة التدقيق 1: تفعيل صريح —
      // كان الاختبار يعتمد على الخيار الميت runQc:false-لكن-qc-تعمل دائماً)
      expect(blob).toContain('وصل النص لأصغر حجم دون ملاءمة كاملة');
    } finally { db2.close(); }
  }, 90000);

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
  }, 90000);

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
  }, 90000);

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
  }, 90000);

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
  }, 90000);

  // P13-V07/it-ب (H03 §2 — توأم M8 الأنبوبي): detect الأنبوبي يكتب المضلع
  // الاصطناعي عند الإدراج الأول (خطوة detection في runtime.ts — polygon: deriveDetectionPolygon).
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
  }, 90000);
});

// ═══ P15-G04 (S16 · CP4 · FR-T4-011): خيوط QC للنص المختلط — إلحاق السقالة والdescribe ═══
// ═══ السقالة الجديدة (تُنقل مع الdescribe عند الهبوط — لا نظير لها في الملف) ═══

// بذر كتلة مستخدم في مسار editing: طبقة + كتلة بلا منطقة (الصندوق الافتراضي
// 240×180 = page.width*0.4 × page.height*0.2 — resolveTextBox في computeTextLayout.ts) — نمط seedOverflowCase
// (دالة البذر بلا منطقة مقفولة، وطبقة/كتلة بنمط editing-only-flow).
// الستامب (digitPolicy/fallbacks) يدخل style بنمط `as never` نفسه (:369) —
// TextBlock.style يحمل superset وقت التشغيل (قراءة S16 الموضعية (خطوة typesetting في runtime.ts)).
function seedEditingBlock(
  ctx: ReturnType<typeof makeContext>, db: Database, pageId: string, id: string,
  text: string, style: Record<string, unknown> = {},
): void {
  ctx.projects.upsertLayer(db, { id: `l-${id}`, pageId, kind: 'text', name: `طبقة ${id}`, order: 3,
    visible: true, opacity: 1, origin: 'user', bbox: null });
  ctx.projects.upsertTextBlock(db, {
    id: `tb-${id}`, layerId: `l-${id}`, regionId: null, text,
    style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false, align: 'center',
      color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0,
      direction: 'rtl', autofit: true, minFontSize: 10, ...style } as never,
    renderedAt: null,
  });
}

// إعداد أنبوب editing-mode: مشروع editing + صفحة واحدة + بوابة عارية (صفر مزود —
// مسار editing لا يستدعي AI أصلاً — editing-only-flow:23-37) + runtime بنمط :25-32.
async function setupEditing() {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
  const gateway = new AiGateway(new ProviderRegistry(ctx.appDb, new MemoryVault()), new InMemoryUsageStore());
  const runtime = new PipelineRuntime({
    projects: ctx.projects, gateway, shaper: await ShapingService.create(NASKH), fontsDir: FONTS,
  });
  const { db } = ctx.projects.openProject(meta.id);
  const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
  return { ctx, meta, chapterId, pageId, runtime, db };
}

// تشغيل الأنبوب التفاعلي بالرقص القائم (editing-only-flow:129-141): الخطوة
// التفاعلية تتوقف بانتظار المستخدم فتُستأنف بعد لحظة (تُتخطى آلياً — PL3-025).
async function runEditingPipeline(runtime: PipelineRuntime, meta: { id: string }, chapterId: string) {
  const jobPromise = runtime.run({
    projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
    options: { runCleanup: false, runQc: true, exportFormat: 'png' },
  });
  jobPromise.catch(() => {}); // حراسة :136 — منع unhandled rejection قبل الاستئناف
  await new Promise((r) => setTimeout(r, 150));
  await runtime.control(runtime.lastJobId!, 'resume');
  return jobPromise;
}

// ═══════════════════════════════════════════════════════════════════════════════

describe('P15/FR-T4-011 (S16 · CP4): خيوط QC للنص المختلط — DIGIT_POLICY_APPLIED وCJK_FONT_MISSING في قناة jobEvent warn', () => {
  // نصا القياس (F03 §1/§3 مقيسة): ARTHUR — western=5 (2,0,2,4,3) ⇒ n=5 ·
  // MIXED — توفو 2 (U+4F60 U+597D — قياس A02 نفسه المستنسخ بالبت)
  const ARTHUR = 'أسطورة الملك آرثر 2024 — الفصل 3';
  const MIXED = 'عربي 123 你好 نص';

  it('سياسة arabic-indic مختومة يدوياً على كتلة بأرقام غربية → DIGIT_POLICY_APPLIED:كتلة tb-digit-1 — القالب الحرفي كاملاً (n=5=|Δwestern| — تصحيح F03) والنص المخزن لم يُمسّ', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setupEditing();
    // أقصر طريق للستامب (فجوة F03-5: mock لا يعيد أرقاماً هندية — الخيط غير قابل
    // للاستثارة عبر مسار الترجمة): ختم digitPolicy على نمط الكتلة قبل التشغيل —
    // S16 يقرأه من حقل الكتلة `(b.style as { digitPolicy?… })` (عقد الأسبقية B01).
    seedEditingBlock(ctx, db, pageId, 'digit-1', ARTHUR, { digitPolicy: 'arabic-indic' });
    db.close();
    const job = await runEditingPipeline(runtime, meta, chapterId);
    expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      // digitSystemCounts(ARTHUR) = {western:5} → بعد arabic-indic {western:0} ⇒
      // n=|Δwestern|=5. صيغة C05 الحرفية (جمع الحوضين) تعطي 10 = ضعف المحوَّل —
      // ممنوعة: هذا التثبيت هو ما يقنّن التصحيح (F03-تنبيه 1).
      expect(blob).toContain('DIGIT_POLICY_APPLIED:كتلة tb-digit-1: حوّل التنضيد 5 رقماً (الغربية (0-9)→الهندية (٠-٩)) وفق digitPolicy=arabic-indic — النص المخزن لم يُمسّ؛ عطّل السياسة من لوحة الخصائص لعرض الأصل');
      // سطر واحد لكل كتلة (لا تكرار داخل القائمة — B04-خطر-4)
      expect(warnEvents(db2).flatMap((e) => e.warnings)
        .filter((w) => w.startsWith('DIGIT_POLICY_APPLIED:كتلة tb-digit-1:'))).toHaveLength(1);
      // النص عربي+أرقام بلا CJK ⇒ لا توفو ⇒ لا خيط سبب (تعايش الأعلام ليس تراكماً أعمى)
      expect(blob).not.toContain('CJK_FONT_MISSING');
      // «النص المخزن لم يُمسّ» — عقد القالب نفسه: roundtrip بالبت (F03 §1)
      const block = ctx.projects.getTextBlocks(db2, pageId).find((b) => b.id === 'tb-digit-1')!;
      expect(block.text).toBe(ARTHUR);
      expect(block.renderedAt).not.toBeNull(); // نُضّدت فعلاً — الخيط رافق رنّاً حقيقياً
    } finally { db2.close(); }
  }, 90000);

  it('كتلة CJK بسلسلة صريحة فارغة (fallbacks:[]) → سطرا توفو+CJK_FONT_MISSING متعايشان (عرض/سبب — منوال GEO/INK) — الخيط يظل مشتعلاً حتى بعد CP3: المصفوفة الفارغة حاضنة فتُبطل السلسلة الافتراضية (عقد S13)', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setupEditing();
    // fallbacks:[] صريحة — بعد CP3 (S13) الغائب يأخذ سلسلة SC الافتراضية فتنقذ
    // CJK وينطفئ الخيط؛ المصفوفة الفارغة (الـ?? يتخطى undefined/null فقط — []
    // حاضنة) = «قرار صريح بلا سلسلة» (نص S13) ⇒ توفو ⇒ الخيط. لا font_profiles
    // في مشروع الاختبار فلا تُزاح السلسلة الصريحة (خطوة typesetting في runtime.ts).
    seedEditingBlock(ctx, db, pageId, 'cjk-1', MIXED, { fallbacks: [] });
    db.close();
    const job = await runEditingPipeline(runtime, meta, chapterId);
    expect(job.status).toBe('completed'); // إعلان لا توقف (S4-004) — والتصدير يكمل رغم التوفو
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      // بوق العرض القائم (بلا إعادة كتابته — B04 §التكامل): 你=U+4F60 好=U+597D
      expect(blob).toContain('كتلة tb-cjk-1: توفو 2 (U+4F60 U+597D)');
      // بوق السبب الجديد بجواره — بقيم F03 المصححة: basename لا المسار المطلق
      // (fontTried يحمل مساراً آلياً متغيراً بالآلة — F03-تنبيه 2)
      expect(blob).toContain('CJK_FONT_MISSING:كتلة tb-cjk-1: 2 محرفاً CJK بلا خط يغطيها (جرّب: NotoNaskhArabic-VF.ttf) — ستُصدَّر 2 مربع توفو؛ أضف عائلة CJK إلى سلسلة الاحتياط أو مجلد الخطوط');
      // كل سطر مرة واحدة لكل كتلة (لا ازدواج — B04-خطر-4)
      expect(warnEvents(db2).flatMap((e) => e.warnings)
        .filter((w) => w.startsWith('CJK_FONT_MISSING:كتلة tb-cjk-1:'))).toHaveLength(1);
      // الكتلة بلا digitPolicy ⇒ preserve ⇒ صمت الخيط الرقمي (سلبية داخلية)
      expect(blob).not.toContain('DIGIT_POLICY_APPLIED:كتلة tb-cjk-1');
      // التصدير أنتج الملف رغم التوفو (F03 §1: «التصدير لا يفشل على توفو أبداً»)
      expect(existsSync(join(meta.dirPath, 'work', 'export', '0001.png'))).toBe(true);
    } finally { db2.close(); }
  }, 90000);

  it('سلبية (E03 2-د ②): عربية خالصة بسياسة ≠preserve وبلا أرقام → n=0 ⇒ صمت تام — صفر خيوط digit/CJK', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setupEditing();
    seedEditingBlock(ctx, db, pageId, 'quiet-1', 'نص عربي خالص بلا أرقام إطلاقاً', { digitPolicy: 'arabic-indic' });
    db.close();
    const job = await runEditingPipeline(runtime, meta, chapterId);
    expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      expect(blob).not.toContain('DIGIT_POLICY_APPLIED'); // n=0 ⇒ الشرط الثاني لا يتحقق — «كتلة بلا أرقام محوّلة = صمت»
      expect(blob).not.toContain('CJK_FONT_MISSING');     // لا CJK ⇒ لا توفو ⇒ لا خيط سبب
      expect(blob).not.toContain('tb-quiet-1');           // بلا أي سطر يحمل معرّفها — نمط it الاستقلالية
    } finally { db2.close(); }
  }, 90000);

  it('سلبية الهانغول (B04-خطر-3 · E03 2-د ④): توفو 3 معلَن من بوق العرض لكن cjkCount=0 ⇒ CJK_FONT_MISSING لا يُطلق (إنذار «أضف خط CJK» كاذب ممنوع)', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setupEditing();
    // هانغول خارج نطاقي كشف S16 (Han U+4E00-9FFF + Kana U+3040-30FF حصراً):
    // 국=U+AD6D · 어=U+C5B4 · 한=U+D55C (تصاعدياً — codepoints تُفرز رقمياً :1024).
    seedEditingBlock(ctx, db, pageId, 'hangul-1', 'عربي 한국어 عربي', { fallbacks: [] });
    db.close();
    const job = await runEditingPipeline(runtime, meta, chapterId);
    expect(job.status).toBe('completed');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blob = warnBlob(db2);
      // بوق العرض يعلن (S4-004 لا استثناء للهانغول) — بقيمة مقيسة F03 §2
      expect(blob).toContain('كتلة tb-hangul-1: توفو 3 (U+AD6D U+C5B4 U+D55C)');
      // بوق السبب صامت: codepoints∩(Han+Kana) = ∅ — النطاق مقصود ضيّقاً (قرار B04)
      expect(blob).not.toContain('CJK_FONT_MISSING');
    } finally { db2.close(); }
  }, 90000);
});

// ═══ P15-H03 (سد فجوة القتل): الأنبوب يختم شرطياً — توكيد مستقل عن settings-service ⑥ ═══
// الطفرة المكتسبة (H03): الختم غير الشرطي digitPolicy دائماً ⇒ تجسيد preserve ⇒
// بصمة كل كتلة جديدة تنزاح 52cfbe4c ≠ c79bc61b بلا رسم مختلف (فخ B03 §2/C02 §12).
// الحارس الوحيد اليوم settings-service ⑥-أ (فرع settings المحقون) — هذا التوكيد
// يغطي الفرع المكمل: بلا settings محقونة أصلاً (الفرع الاحتياطي ?? 'preserve').
// ═══════════════════════════════════════════════════════════════════════════════
describe('P15/FR-T4-011 (H03 · سد فجوة القتل): الختم الشرطي لأنبوب الترجمة — نمط الكتلة المولدة من pipelineRun', () => {
  it('بلا settings محقونة (الفرع الاحتياطي preserve): style العمود ≡ JSON.stringify(DEFAULT_TEXT_STYLE) بالبت — صفر مفتاح digitPolicy (52cfbe4c الفخ محظور)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    // بلا settings في deps ⇒ خطوة typesetting في runtime.ts (`?.get() ?? 'preserve'`) ⇒ الفرع الاحتياطي
    const runtime = makeRuntime(ctx, gateway, await ShapingService.create(NASKH));
    const job = await runtime.run(runReq(meta, chapterId));
    expect(job.status).toBe('completed');
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const rows = db.prepare(`SELECT style FROM text_blocks`).all() as { style: string }[];
      expect(rows.length).toBeGreaterThan(0); // mock أنشأ مسودات ⇐ الأنبوب أنشأ كتلاً منها
      for (const r of rows) {
        expect(r.style).toBe(JSON.stringify(DEFAULT_TEXT_STYLE)); // الختم الشرطي لا يجسّد preserve
        expect(r.style).not.toContain('digitPolicy'); // الفخ محظور — بصمة الكتل القائمة c79bc61b
      }
    } finally { db.close(); }
  }, 90000);
});
