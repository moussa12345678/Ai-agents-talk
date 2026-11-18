// STAGE 06 · PHASE 09 — شهود الفحص المحلي الحتمي (FR-T6-007 · مصفوفة القبول صف 17)
// ─────────────────────────────────────────────────────────────────────────────
// التغطية:
//  (أ) نداء مباشر: عيوب مزروعة ⇒ ملاحظات منظمة مطابقة بالأكواد والمقاييس ·
//      حتمية بالبايت (نداءان ⇒ تقريران متطابقان) · اتحاد مغلق (كل كود داخل
//      الكتالوج المجمّد) · دريفت التركيب بمصفوفة مرآة بوابة 9 (ثبات/صندوق/
//      مضلع/قفل/اختفاء/لقطة فاسدة) · صفحة نظيفة ⇒ صفر ملاحظات.
//  (ب) تكامل أنبوب editing حقيقي: العيوب المزروعة تصل نتائج المفتش في حدث qc
//      (findings+metrics) والقوالب النصية المجمدة باقية حرفياً — وجاسوس بوابة
//      = صفر نداءات (سدّ S6-K: لا vision-qc ولا أي نداء من INSPECT).
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';
import { ShapingService } from '@main/services/typesetting/shaping';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import type { TextBlock, TextRegion } from '@shared/domain/types';
import {
  inspectPageLocally,
  LOCAL_INSPECT_CODES,
  LOCAL_INSPECT_VERSION,
  type LocalInspectInput,
} from '@main/services/pipeline/localInspect';

const FONTS = join(process.cwd(), 'resources', 'fonts');

// ═══════════ أدوات البذرة — مرآة أسلوب qc-threads.test.ts ═══════════

function regionOf(id: string, over: Partial<TextRegion> = {}): TextRegion {
  return {
    id, pageId: 'pg-x', type: 'dialogue', bbox: { x: 20, y: 20, w: 300, h: 76 },
    polygon: null, direction: 'rtl', script: 'arabic', orientation: 'horizontal',
    language: 'ar', bubbleId: null, confidence: 0.9, locked: false,
    editStatus: 'new', procStatus: 'pending', ...over,
  } as TextRegion;
}

function blockOf(id: string, regionId: string | null, text: string, over: Record<string, unknown> = {}): TextBlock {
  return {
    id, layerId: `l-${id}`, regionId, text, renderedAt: null,
    style: {
      fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false,
      align: 'center', color: '#111111', outlineColor: null, outlineWidth: 0,
      lineHeight: 1.6, letterSpacing: 0, direction: 'rtl', autofit: true,
      minFontSize: 10, ...over,
    },
  } as unknown as TextBlock;
}

/** تغطية حتمة مصطنعة للنداء المباشر: CJK وحده مفقود — كل شيء آخر مغطى */
const stubCoverage = async (text: string): Promise<{ covered: boolean; missingCodepoints: number[] }> =>
  text.includes('\u4f60')
    ? { covered: false, missingCodepoints: [0x4f60, 0x597d] }
    : { covered: true, missingCodepoints: [] };

function plantedInput(): LocalInspectInput {
  return {
    page: { id: 'pg-x', order: 0 },
    regions: [
      regionOf('r-floor'),
      regionOf('r-shape', { polygon: [[20, 320], [170, 320], [320, 320]] }), // تضمين خطي ⇒ DEGENERATE
      regionOf('r-empty'),
      regionOf('r-rtl', { direction: 'ltr' }),
      regionOf('r-iso'),
      regionOf('r-tofu'),
    ],
    blocks: [
      blockOf('tb-floor', 'r-floor', 'سلام', { fontSize: 10, minFontSize: 10 }),
      blockOf('tb-shape', 'r-shape', 'سلام'), // مضلع فاسد لكن بنص — الموضوع الشكل لا الفراغ
      blockOf('tb-iso', 'r-iso', '‏\u2066سلام'), // LRI بلا PDI ⇒ غير متوازن
      blockOf('tb-tofu', 'r-tofu', '你好'),
    ],
    compositionAccepted: [],
    resolveFontPath: () => undefined,
  };
}

// ═══════════ (أ) النداء المباشر — الحتمية والاتحاد المغلق ═══════════

describe('FR-T6-007 — المفتش المحلي الحتمي (نداء مباشر)', () => {
  it('عيوب مزروعة ⇒ ملاحظات مطابقة بالأكواد والأهداف والمقاييس', async () => {
    const report = await inspectPageLocally(plantedInput(), { coverage: stubCoverage });
    const codes = report.findings.map((f) => `${f.code}@${f.targetId}`);
    expect(codes).toContain('MINFONT_FLOOR@tb-floor');
    expect(codes).toContain('SHAPE_INVALID@r-shape');
    expect(codes).toContain('REGION_NO_TEXT@r-empty');
    expect(codes).toContain('REGION_NO_TEXT@r-rtl');
    expect(codes).toContain('RTL_MISMATCH@r-rtl');
    expect(codes).toContain('ISOLATE_IMBALANCE@tb-iso');
    expect(codes).toContain('TOFU@tb-tofu');
    // المقاييس المسجلة — أرقام منظمة لا نصوص مدفونة
    const floor = report.findings.find((f) => f.code === 'MINFONT_FLOOR')!;
    expect(floor.metrics).toEqual({ fontSize: 10, minFontSize: 10 });
    const tofu = report.findings.find((f) => f.code === 'TOFU')!;
    expect(tofu.metrics.missing).toBe(2);
    expect(tofu.metrics.first).toBe(0x4f60);
    const iso = report.findings.find((f) => f.code === 'ISOLATE_IMBALANCE')!;
    expect(iso.metrics.finalDepth).toBeGreaterThanOrEqual(1);
    // الملاحظات كلها على صفحة الفحص بشدة review
    for (const f of report.findings) {
      expect(f.pageId).toBe('pg-x');
      expect(f.severity).toBe('review');
      expect(f.message.length).toBeGreaterThan(0);
    }
    // مقاييس الصفحة صادقة
    expect(report.metrics.regions).toBe(6);
    expect(report.metrics.blocks).toBe(4);
    expect(report.metrics.regionsWithoutText).toBe(2);
    expect(report.metrics.tofuMissingCodepoints).toBe(2);
    expect(report.metrics.unbalancedBlocks).toBe(1);
    expect(report.metrics.findings).toBe(report.findings.length);
  });

  it('حتمية بالبايت: نداءان متطابقا المدخلات ⇒ تقريران متطابقان (لا ساعة ولا عشوائية)', async () => {
    const a = await inspectPageLocally(plantedInput(), { coverage: stubCoverage });
    const b = await inspectPageLocally(plantedInput(), { coverage: stubCoverage });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.version).toBe(LOCAL_INSPECT_VERSION);
  });

  it('اتحاد مغلق: كل أكواد الملاحظات داخل الكتالوج المجمّد — لا اختراع خارج الاتحاد', async () => {
    expect(LOCAL_INSPECT_CODES).toHaveLength(7);
    expect(new Set(LOCAL_INSPECT_CODES).size).toBe(7); // لا تكرار في الكتالوج
    const report = await inspectPageLocally(plantedInput(), { coverage: stubCoverage });
    expect(report.findings.length).toBeGreaterThan(0);
    for (const f of report.findings) {
      expect(LOCAL_INSPECT_CODES).toContain(f.code);
    }
  });

  it('صفحة نظيفة ⇒ صفر ملاحظات ومقاييس صادقة', async () => {
    const input: LocalInspectInput = {
      page: { id: 'pg-clean', order: 0 },
      regions: [regionOf('r-ok')],
      blocks: [blockOf('tb-ok', 'r-ok', 'سلام')],
      compositionAccepted: [],
      resolveFontPath: () => undefined,
    };
    const report = await inspectPageLocally(input, { coverage: stubCoverage });
    expect(report.findings).toEqual([]);
    expect(report.metrics).toEqual({
      regions: 1, blocks: 1, regionsWithoutText: 0,
      tofuMissingCodepoints: 0, unbalancedBlocks: 0, findings: 0,
    });
  });

  it('إعادة فحص نطاق التركيب — مرآة بوابة 9: ثبات ⇒ لا ملاحظة؛ انحراف/اختفاء/لقطة فاسدة ⇒ ملاحظة مصنفة', async () => {
    const base = (live: TextRegion, requestRaw: string, regionId = live.id): LocalInspectInput => ({
      page: { id: 'pg-comp', order: 0 },
      regions: [live],
      blocks: [blockOf('tb-comp', live.id, 'سلام')],
      compositionAccepted: [{ regionId, requestRaw }],
      resolveFontPath: () => undefined,
    });
    const cov = { coverage: async () => ({ covered: true, missingCodepoints: [] }) };

    // ثبات تام (صندوق + قفل) ⇒ لا ملاحظة
    const stable = await inspectPageLocally(
      base(regionOf('r-comp'), JSON.stringify({ bbox: { x: 20, y: 20, w: 300, h: 76 }, polygon: null, locked: false })),
      cov,
    );
    expect(stable.findings).toEqual([]);

    // صندوق تحرك (5px > تقريب Math.round) ⇒ boxDrift
    const moved = await inspectPageLocally(
      base(regionOf('r-comp', { bbox: { x: 25, y: 20, w: 300, h: 76 } }),
        JSON.stringify({ bbox: { x: 20, y: 20, w: 300, h: 76 }, polygon: null, locked: false })),
      cov,
    );
    expect(moved.findings).toHaveLength(1);
    expect(moved.findings[0]!.code).toBe('COMPOSITION_REGION_DRIFT');
    expect(moved.findings[0]!.metrics).toEqual({ boxDrift: 1, polyDrift: 0, lockDrift: 0 });

    // قلب القفل ⇒ lockDrift
    const lock = await inspectPageLocally(
      base(regionOf('r-comp', { locked: false }),
        JSON.stringify({ bbox: { x: 20, y: 20, w: 300, h: 76 }, polygon: null, locked: true })),
      cov,
    );
    expect(lock.findings[0]!.metrics).toEqual({ boxDrift: 0, polyDrift: 0, lockDrift: 1 });

    // المنطقة اختفت من الصفحة ⇒ unprovable
    const gone = await inspectPageLocally(
      base(regionOf('r-other'), JSON.stringify({ bbox: { x: 20, y: 20, w: 300, h: 76 }, polygon: null, locked: false }), 'r-comp'),
      cov,
    );
    expect(gone.findings[0]!.code).toBe('COMPOSITION_REGION_DRIFT');
    expect(gone.findings[0]!.metrics).toEqual({ unprovable: 1 });
    expect(gone.findings[0]!.message).toContain('اختفت');

    // لقطة طلب فاسدة ⇒ unprovable (لا يمكن إثبات الثبات)
    const bad = await inspectPageLocally(base(regionOf('r-comp'), 'ليس JSON'), cov);
    expect(bad.findings[0]!.code).toBe('COMPOSITION_REGION_DRIFT');
    expect(bad.findings[0]!.metrics).toEqual({ unprovable: 1 });
  });
});

// ═══════════ (ب) التكامل — أنبوب حقيقي وجاسوس بوابة = 0 ═══════════

describe('FR-T6-007 — تكامل خطوة qc (جاسوس البوابة = 0 · سد S6-K)', () => {
  it('عيوب مزروعة عبر أنبوب editing ⇒ نتائج المفتش في حدث qc + القوالب المجمدة باقية + صفر نداءات بوابة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    // جاسوس البوابة: كل نداء يُسجل — أنبوب editing بلا AI أصلاً والمفتش المحلي
    // لا يستقبل البوابة إطلاقاً؛ أي نداء هنا يعني انتكاسة (مثلاً عودة vision-qc)
    const spyCalls: string[] = [];
    const base = new AiGateway(new ProviderRegistry(ctx.appDb, new MemoryVault()), new InMemoryUsageStore());
    const spyingGateway = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return async (...args: unknown[]) => {
            spyCalls.push(String(args[0]));
            return (target as unknown as { call: (...a: unknown[]) => Promise<unknown> }).call(...args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AiGateway;
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway: spyingGateway,
      shaper: await ShapingService.create(NASKH),
      fontsDir: FONTS,
    });
    const { db } = ctx.projects.openProject(meta.id);
    const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
    // البذور — نفس أسلوب qc-threads الحي: أرضية مستنفدة + مضلع فاسد + منطقة
    // بلا نص + منطقة عربية غير RTL + عوازل غير متوازنة + كتلة CJK (توفو)
    const seed = (id: string, bbox: { x: number; y: number; w: number; h: number }, polygon: number[][] | null,
      text: string, style: Record<string, unknown> = {}, direction: 'rtl' | 'ltr' = 'rtl', withBlock = true) => {
      ctx.projects.upsertRegion(db, { id: `r-${id}`, pageId, type: 'dialogue', bbox, polygon,
        direction, script: 'arabic', orientation: 'horizontal', language: 'ar', bubbleId: null,
        confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending' } as never);
      if (!withBlock) return;
      ctx.projects.upsertLayer(db, { id: `l-${id}`, pageId, kind: 'text', name: `طبقة ${id}`, order: 3,
        visible: true, opacity: 1, origin: 'user', bbox: null } as never);
      ctx.projects.upsertTextBlock(db, {
        id: `tb-${id}`, layerId: `l-${id}`, regionId: `r-${id}`, text, renderedAt: null,
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false, align: 'center',
          color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0,
          direction: 'rtl', autofit: true, minFontSize: 10, ...style } as never,
      } as never);
    };
    seed('floor', { x: 20, y: 220, w: 300, h: 15 }, null, 'سلام', { fontSize: 18, minFontSize: 10 });
    seed('shape', { x: 20, y: 320, w: 300, h: 76 }, [[20, 320], [170, 320], [320, 320]], 'سلام');
    seed('empty', { x: 20, y: 420, w: 300, h: 76 }, null, '', {}, 'rtl', false);
    seed('rtl', { x: 20, y: 520, w: 300, h: 76 }, null, 'سلام', {}, 'ltr');
    seed('iso', { x: 20, y: 620, w: 300, h: 76 }, null, '‏\u2066سلام');
    seed('tofu', { x: 20, y: 720, w: 300, h: 76 }, null, '你好');
    db.close();

    const jobPromise = runtime.run({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    jobPromise.catch(() => {});
    await new Promise((r) => setTimeout(r, 150));
    await runtime.control(runtime.lastJobId!, 'resume');
    const job = await jobPromise;
    expect(job.status).toBe('completed'); // الإعلانات ملاحظات لا فشل

    // جاسوس البوابة: صفر — لا vision-qc ولا أي نداء من INSPECT (سد S6-K)
    expect(spyCalls).toEqual([]);

    // حدث qc يحمل نتائج المفتش المنظمة + القوالب النصية المجمدة حرفياً
    const events = ctx.projects.listJobEvents(meta.id);
    const qcEvents = events.filter((e) => e.kind === 'warn' && (e.data as { findings?: unknown }).findings !== undefined);
    expect(qcEvents).toHaveLength(1);
    const data = qcEvents[0]!.data as {
      pageId: string; warnings: string[]; findings: { code: string; targetId: string | null; metrics: Record<string, number> }[];
      metrics: Record<string, number>;
    };
    expect(data.pageId).toBe(pageId);
    const codes = data.findings.map((f) => `${f.code}@${f.targetId}`);
    expect(codes).toContain('MINFONT_FLOOR@tb-floor');
    expect(codes).toContain('SHAPE_INVALID@r-shape');
    expect(codes).toContain('REGION_NO_TEXT@r-empty');
    expect(codes).toContain('RTL_MISMATCH@r-rtl');
    expect(codes).toContain('ISOLATE_IMBALANCE@tb-iso');
    expect(codes).toContain('TOFU@tb-tofu');
    expect(typeof data.metrics.regions).toBe('number');
    expect(data.metrics.tofuMissingCodepoints).toBeGreaterThanOrEqual(2);
    // القوالب النصية المجمدة باقية حرفياً (عقود القارئ والواجهة — job-events-reader:315)
    expect(data.warnings.some((w) => w.startsWith('صفحة 1: وصل النص لأصغر حجم دون ملاءمة كاملة'))).toBe(true);
    expect(data.warnings.some((w) => w.includes('منطقة بلا نص (r-empty)'))).toBe(true);
    expect(data.warnings.some((w) => w.includes('منطقة عربية باتجاه غير RTL'))).toBe(true);
  }, 30000);
});
