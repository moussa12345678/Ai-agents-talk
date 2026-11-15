// سباق المهمتين المتزامنتين + حفظ دلالة المرفوض — STAGE 06 · PHASE 03 تحصين (S6-AA)
// ============================================================================
// (1) شاهد سدّ السباق التزامني: فحص idempotency في الخطوتين (ocr/ترجمة) يسبق
//     نداء البوابة بزمن شبكة كامل — مهمتان حيتان على نفس الفصل تجتازان الفحص
//     معاً ثم تلتزمان معاً فيضاعفان الصفوف (ازدواج كتل نص مرسومة مرتين عند
//     التصدير + فاتورة مضاعفة بمزود حقيقي). الإدراج المشروط الذرّي
//     (INSERT…SELECT…WHERE NOT EXISTS) يجعل السباق تخطياً لا ازدواجاً.
//     الصيد الأصلي: مدقق V03-2/م1 للخط الموازي (الموجة 1) — النقل فوق الرأس
//     الهابط a81aaff مع مطابقة دلالة الفلتر حرفياً.
// (2) حفظ دلالة تحكيم الفازة: «المرفوضة تُعاد ترجمتها بقرار مراجعة صريح» —
//     الشرط المنقول يحجب draft/approved حصراً، فصف rejected لا يمنع إعادة
//     الترجمة أبداً (لو نُقل الشرط بوجود الصف المطلق لكسر التحكيم).
// ============================================================================
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

function makeGateway(ctx: ReturnType<typeof makeContext>): AiGateway {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  registry.upsert({ ...mock, enabled: true });
  return new AiGateway(registry, new InMemoryUsageStore(), {
    timeoutMs: 5000,
    maxAttempts: 1,
    budgetUsd: null,
    maxRequestsPerRun: null,
  });
}

describe('S6-AA — سباق المهمتين المتزامنتين وحفظ دلالة المرفوض (تحصين الفازة 03)', () => {
  it('concurrent-jobs-zero-duplication: مهمتان حيتان متداخلتان على نفس الفصل ⇒ صفر ازدواج صفوف وكتل والتصدير مكتمل', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    // بوابة بأثر لكل نداء يضمن التداخل الفعلي: المهمة الثانية تبلغ فحصها قبل
    // التزام الأولى (كل ما قبل أول await تزامني — same thread) فتجتاز الفحص
    // «لا صفوف» معها ثم تتنافسان على الإدراج — هذه نافذة السباق بعينها.
    const base = makeGateway(ctx);
    const slowGateway = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return async (...args: unknown[]) => {
            await new Promise((r) => setTimeout(r, 25));
            return (target as AiGateway).call(...(args as Parameters<AiGateway['call']>));
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AiGateway;
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway: slowGateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });

    const opts = { runCleanup: false, runQc: false, exportFormat: 'png' as const };
    const [jobA, jobB] = await Promise.all([
      runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: opts }),
      runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: opts }),
    ]);
    expect(jobA.id).not.toBe(jobB.id);
    // إحكام W7-C/م1: كلا المهمتين تكملان — توكيد الحالة الصريح يمنع مرور
    // أخضر زوراً لو فشلت إحداهما بعزل صفحات وأكملت الأخرى العمل وحدها.
    expect(jobA.status).toBe('completed');
    expect(jobB.status).toBe('completed');

    // ── جوهر الشاهد: صفر ازدواج إقليمي في الخطوتين + لا تراكم مناطق/كتل ──
    const { db } = ctx.projects.openProject(meta.id);
    try {
      expect((db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as { c: number }).c).toBe(6);
      expect((db.prepare(`SELECT COUNT(*) c FROM translations`).get() as { c: number }).c).toBe(6);
      expect(
        (db.prepare(`SELECT COUNT(*) c FROM (SELECT region_id FROM ocr_results GROUP BY region_id HAVING COUNT(*) > 1)`).get() as { c: number }).c,
      ).toBe(0);
      expect(
        (db.prepare(`SELECT COUNT(*) c FROM (SELECT region_id FROM translations GROUP BY region_id HAVING COUNT(*) > 1)`).get() as { c: number }).c,
      ).toBe(0);
      // الكشف upsert حتمي المعرفات لم يراكم عبر المهمتين (6 مناطق لا 12)
      expect((db.prepare(`SELECT COUNT(*) c FROM regions`).get() as { c: number }).c).toBe(6);
      // كتل النص: 3 لكل صفحة — حارس existingRegionIds + ترجمات فريدة
      expect((db.prepare(`SELECT COUNT(*) c FROM text_blocks`).get() as { c: number }).c).toBe(6);
      // تحكيم 03-4 (حراسة changes>0 — دفاع-في-العمق): التحديث مع المُدرِج الفعلي
      // حصراً فلا يُدار proc_status رجوعاً عند الكبت. توكيد الحالة النهائية
      // (كل المناطق translated) يوثق الاتساق؛ حدّ الشاهد الموثق في صف S6-AA:
      // زمنيات هذا الاختبار المتماثلة لا تفتح نافذة التراجع العابر للخطوات
      // فإزالة الحراسة وحدها لا تكسر هذا التوكيد (قياس W8-A) — الحراسة مثبتة
      // ببنائها وعقد changes لا بهذا الشاهد.
      const statuses = db.prepare(`SELECT proc_status FROM regions`).all() as Array<{ proc_status: string }>;
      expect(statuses.every((r) => r.proc_status === 'translated')).toBe(true);
      // كل الصفحات مصدَّرة (الكتابة فوق ملف حتمي الاسم idempotent)
      const pages = db.prepare(`SELECT status FROM pages`).all() as Array<{ status: string }>;
      expect(pages.every((p) => p.status === 'exported')).toBe(true);
    } finally {
      db.close();
    }
    expect(existsSync(join(meta.dirPath, 'work', 'export', '0002.png'))).toBe(true);
  }, 45000);

  it('rejected-retranslation-preserved: صف rejected لا يحجب إعادة الترجمة — دلالة تحكيم الفازة محفوظة بالبايت', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const gateway = makeGateway(ctx);
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });
    const opts = { runCleanup: false, runQc: false, exportFormat: null };

    // تشغيل أول: 3 مناطق × ترجمة واحدة لكل منطقة (تصبح approved بعد التنضيد)
    const first = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: opts });
    expect(first.status).toBe('completed');

    const { db } = ctx.projects.openProject(meta.id);
    let regionId: string;
    let pageId: string;
    try {
      pageId = (db.prepare(`SELECT id FROM pages ORDER BY sort_order LIMIT 1`).get() as { id: string }).id;
      regionId = (db.prepare(`SELECT id FROM regions ORDER BY id LIMIT 1`).get() as { id: string }).id;
      // قرار مراجعة صريح: ترجمة المنطقة الأولى مرفوضة (يحاكي قرار المستخدم)
      db.prepare(`UPDATE translations SET status = 'rejected' WHERE region_id = ?`).run(regionId);
    } finally {
      db.close();
    }

    // إعادة التشغيل بالاستهداف الصريح للصفحة — مسار إعادة العمل الوحيد فوق
    // دلالة الفازة («نطاق الفصل يتخطى المصدّر — no-op موثق؛ الاستهداف الصريح
    // يعالج دائماً»): الصفحة تُعالج كاملة والترجمة المرفوضة تُعاد.
    const second = await runtime.run({ projectId: meta.id, chapterId, pageIds: [pageId], pipeline: 'translation', options: opts });
    expect(second.status).toBe('completed');

    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      // المنطقة المرفوضة: صفّان (rejected الأصلي + المحاولة الجديدة) — إعادة
      // الترجمة لم تُحجب؛ ولو حجبها الشرط المنقول لَبقيت وحدها rejected
      const rows = db2
        .prepare(`SELECT status FROM translations WHERE region_id = ? ORDER BY created_at`)
        .all(regionId) as Array<{ status: string }>;
      // رسالة فشل غنية بالسياق (W7-B/م5): الصفوف الفعلية تظهر في الفشل
      expect(rows, `rows=${JSON.stringify(rows)}`).toHaveLength(2);
      expect(rows[0]!.status).toBe('rejected'); // التاريخ محفوظ
      expect(['draft', 'approved']).toContain(rows[1]!.status); // المحاولة الجديدة
      // بقية المناطق: صف واحد لكل منها (idempotent كما كان)
      const others = db2
        .prepare(`SELECT region_id, COUNT(*) c FROM translations WHERE region_id != ? GROUP BY region_id`)
        .all(regionId) as Array<{ c: number }>;
      expect(others).toHaveLength(2);
      expect(others.every((r) => r.c === 1)).toBe(true);
      // والمهمتان لا تنجحان مطلقاً بازدواج draft/approved لمنطقة واحدة
      expect(
        (db2.prepare(`SELECT COUNT(*) c FROM (SELECT region_id FROM translations WHERE status IN ('draft','approved') GROUP BY region_id HAVING COUNT(*) > 1)`).get() as { c: number }).c,
      ).toBe(0);
    } finally {
      db2.close();
    }
  }, 45000);
});
