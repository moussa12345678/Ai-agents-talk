// STAGE 06 · PHASE 12-13 — اختبارات القبول 3-8 (صف المصفوفة 22 · FR-T6-025)
// ─────────────────────────────────────────────────────────────────────────────
// سيناريوهات إشراف حية **فوق الكرسي** (كرسي Mode B للترجمة + كرسي الفصل
// التحريري). المزوّد وهمي موسوم عبر ProviderRegistry فقط (القاعدتان 20/33) —
// لا vimock ولا استبدال محرّكات: جاسوس Proxy يعدّ/يؤخّر ويحفظ instanceof
// (FR-T6-022 روحاً — سابقة agent-chapter-bench.test.ts:45).
//  T3) الإيقاف منتصف التشغيل: jobId حي قبل الاكتمال → cancelled بدقة صفحة +
//      الحالة تعود idle + المشروع الآخر لا يُمس (استهداف — S6-C).
//  T4) إعادة المعالجة التحريرية على كرسي الفصل: تشغيلان كاملان completed
//      بصفر تكلفة AI — التخطي محصور بمسار الترجمة بحكم التصميم (شهادة سلبية).
//  T5) حصانة القفل فوق كرسي Mode B: منطقة مثبّتة على صفحة استُؤنفت بعد تعثّر
//      (P03) → locked=1 باقٍ + محتوى المنطقة كما هو + مزوّد حارس موسوم يُفشل
//      أي نداء يجرؤ على لمس المنطقة المثبّتة (لا يمكن صمته المرور دون كسر).
//  T6) الإيقاف المؤقت في منتصف التشغيل: بسط مُجمَّد بين لقطتين ثم resume → 12/12.
//  T7) الحالة الحية: دفق states ببسط رتيب غير تنازلي + currentJobId حي في قلب
//      التشغيل (لا {0,0} زائفة — S6-I).
//  T8) لوحة الوكيل بعد الاكتمال: chapterProgress {12,12} + failedOps/pendingOps
//      = صفر + طابور مراجعة فارغ + running=false + قرارات الوكيل مسجَّلة.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { createMockProvider } from '@main/services/ai/providers/mock';
import { AiError } from '@main/services/ai/errors';
import type { ProviderCallContext, TranslationRequest, TranslationResponse } from '@shared/contracts/ai';
import type { AiGateway as AiGatewayType } from '@main/services/ai/gateway';
import type { AgentState } from '@shared/domain/types';
import { makeContext, makeProjectWithPages, NASKH, type TestContext } from '../helpers/context';
import { makeModeBChapterBench, makeChapterBench, type ModeBChapterBench } from '../helpers/chapter-bench';

const FONTS = join(process.cwd(), 'resources', 'fonts');

interface ModeBStack {
  registry: ProviderRegistry;
  agent: ZenithAgent;
  spy: { start(): void; since(): number };
}

/** كومة الوكيل الحقيقي فوق بوابية حقيقية واحدة — جاسوس Proxy: عدّ + تأخير فقط */
async function makeModeBStack(
  ctx: TestContext,
  slowMs: number,
  onStateChange?: (s: AgentState) => void,
): Promise<ModeBStack> {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  await registry.upsert({ ...mock, enabled: true });
  const base = new AiGateway(registry, new InMemoryUsageStore(), {
    timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
  });
  let calls = 0;
  const rawCall = base.call.bind(base) as unknown as (...a: unknown[]) => Promise<unknown>;
  const gateway = new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === 'call') {
        return async (...args: unknown[]) => {
          calls++;
          if (slowMs > 0) await new Promise((r) => setTimeout(r, slowMs));
          return rawCall(...args);
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  }) as AiGatewayType;
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });
  const agent = new ZenithAgent(ctx.projects, gateway, runtime, FONTS, onStateChange ?? (() => {}), async () => shaper);
  return { registry, agent, spy: { start: () => { calls = 0; }, since: () => calls } };
}

async function waitFor(pred: () => boolean, timeoutMs: number, what: string): Promise<void> {
  const t0 = Date.now();
  while (!pred()) {
    if (Date.now() - t0 > timeoutMs) throw new Error(`waitFor timeout: ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

function sqlOne<T>(ctx: TestContext, projectId: string, q: string, ...params: unknown[]): T {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (params.length ? db.prepare(q).get(...(params as never[])) : db.prepare(q).get()) as T;
  } finally {
    db.close();
  }
}

function jobStatus(ctx: TestContext, projectId: string, jobId: string): string {
  return (sqlOne<{ status?: string }>(ctx, projectId, 'SELECT status FROM jobs WHERE id = ?', jobId).status ?? '');
}

function exportedPages(ctx: TestContext, projectId: string, chapterId: string): number {
  return sqlOne<{ c: number }>(ctx, projectId,
    `SELECT COUNT(*) AS c FROM pages WHERE chapter_id = ? AND status = 'exported'`, chapterId).c;
}

function warnEvent(ctx: TestContext, projectId: string, jobId: string): { reason: string; skipped: number } | null {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const rows = db
      .prepare(`SELECT data FROM job_events WHERE job_id = ? AND kind = 'warn' AND data LIKE '%resume-skipped-exported%'`)
      .all(jobId) as { data: string }[];
    if (rows.length === 0) return null;
    return JSON.parse(rows[rows.length - 1]!.data) as { reason: string; skipped: number };
  } finally {
    db.close();
  }
}

function openQueueCount(ctx: TestContext, projectId: string): number {
  return sqlOne<{ c: number }>(ctx, projectId, `SELECT COUNT(*) AS c FROM review_queue WHERE status = 'OPEN'`).c;
}

describe('STAGE 06 · PHASE 12-13 — اختبارات القبول 3-8: سيناريوهات إشراف حية (صف المصفوفة 22)', () => {
  it('T3 — إيقاف منتصف تشغيل Mode B البطيء: jobId حي + cancelled بدقة صفحة + idle + المشروع الآخر لا يُمس', async () => {
    const ctx = makeContext();
    const bench: ModeBChapterBench = await makeModeBChapterBench(ctx);
    const other = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const { agent } = await makeModeBStack(ctx, 40);

    const p = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    await waitFor(() => agent.getState().currentJobId !== null && agent.getState().chapterProgress.done >= 1, 90000, 'currentJobId + أول صفحة');
    const live = agent.getState();
    expect(live.running).toBe(true);
    expect(live.chapterProgress.total).toBe(12);

    await agent.stop();
    const res = await p;
    expect(res.note).toContain('cancelled');
    const after = agent.getState();
    expect(after.running).toBe(false);
    expect(after.currentJobId).toBeNull();
    expect(after.task).toBe('idle');

    expect(jobStatus(ctx, bench.projectId, live.currentJobId!)).toBe('cancelled');
    const exported = exportedPages(ctx, bench.projectId, bench.chapterId);
    expect(exported).toBeGreaterThanOrEqual(1);
    expect(exported).toBeLessThan(12);

    // استهداف شاهد الاكتمال (S6-C): المشروع الآخر لم يُمس إطلاقاً:
    {
      const { db } = ctx.projects.openProject(other.meta.id);
      try {
        for (const pg of ctx.projects.listPages(db, other.chapterId)) {
          expect(ctx.projects.getRegions(db, pg.id).length).toBe(0);
        }
        expect((db.prepare('SELECT COUNT(*) AS c FROM translations').get() as { c: number }).c).toBe(0);
      } finally {
        db.close();
      }
    }
  }, 180000);

  it('T4 — إعادة المعالجة التحريرية على كرسي الفصل: تشغيلان متتاليان completed بصفر تكلفة AI', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { agent, spy } = await makeModeBStack(ctx, 0);

    // مسار editing إعادة-معالجة بطبيعته (FR-T6-002: حصر التخطي بمسار translation
    // — خطواته محلية صرفة فلا تُخشى كلفة مكرّرة) — فإعادة التشغيل الكاملة
    // فإعادة التشغيل الكاملة تعيد معالجة الـ 12/12 بلا تخطٍّ ولا تكلفة AI ولا
    // تخريب أصل — والسلوك مُوثَّق لا مُرضَى:
    spy.start();
    const first = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'حرر هذا الفصل' },
    );
    expect(jobStatus(ctx, bench.projectId, first.jobId!)).toBe('completed');
    expect(exportedPages(ctx, bench.projectId, bench.chapterId)).toBe(12);
    expect(spy.since()).toBe(0);

    const second = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'أعد تحرير الفصل' },
    );
    expect(jobStatus(ctx, bench.projectId, second.jobId!)).toBe('completed');
    expect(exportedPages(ctx, bench.projectId, bench.chapterId)).toBe(12);
    expect(spy.since()).toBe(0);
    // ولأن التخطي محصور بمسار الترجمة بحكم التصميم (runtime.ts:211-214) فلا حدث
    // warn تخطٍّ في مسار التحرير إطلاقاً — شهادة سلبية موثقة:
    expect(warnEvent(ctx, bench.projectId, second.jobId!)).toBeNull();
  }, 180000);

  it('T5 — حصانة القفل فوق كرسي Mode B: منطقة مثبّتة على صفحة استُؤنفت — locked=1 باقٍ ومحتواها كما هو وحارس المزوّد لم يُستفز', async () => {
    const ctx = makeContext();
    const bench = await makeModeBChapterBench(ctx);
    const { registry, agent } = await makeModeBStack(ctx, 0);

    const first = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(jobStatus(ctx, bench.projectId, first.jobId!)).toBe('completed');

    // محاكاة تعثّر P03 الموثقة: صفحة واحدة لم تكتمل قبل الأصل (لم تُصدَّر) —
    // نُعيد حالتها pending لتُعالَج في تشغيل الاستئناف. لا أصل حي يُدمر.
    const target = bench.pages[2]!;
    {
      const { db } = ctx.projects.openProject(bench.projectId);
      try {
        db.prepare(`UPDATE pages SET status = 'pending' WHERE id = ?`).run(target.pageId);
      } finally {
        db.close();
      }
    }
    const region = sqlOne<{ id: string; locked: number }>(ctx, bench.projectId,
      'SELECT id, locked FROM regions WHERE page_id = ? ORDER BY rowid LIMIT 1', target.pageId)!;
    expect(region.locked).toBe(0);

    const trBefore = sqlOne<{ text: string }>(ctx, bench.projectId,
      'SELECT arabic_text AS text FROM translations WHERE region_id = ?', region.id);
    const ocrBefore = sqlOne<{ c: number }>(ctx, bench.projectId,
      'SELECT COUNT(*) AS c FROM ocr_results WHERE region_id = ?', region.id).c;

    const lockRes = await agent.executeCommand(
      { intent: 'lock-region', scope: 'page', params: {} },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: target.pageId, regionId: region.id, raw: 'ثبّت هذه المنطقة' },
    );
    expect(lockRes.note).toContain('تم تثبيت المنطقة');
    expect(sqlOne<{ locked: number }>(ctx, bench.projectId, 'SELECT locked FROM regions WHERE id = ?', region.id).locked).toBe(1);

    // مزوّد حارس موسوم (نمط W9-B): أي ترجمة تجرؤ على لمس المنطقة المثبّتة
    // ترمي AI_PROVIDER_ERROR — فإذا مَسَّها الأنبوب انهار المسار فشلاً ظاهراً:
    registry.registerKind('lock-trip', (cfg) => {
      const mock = createMockProvider(cfg);
      return {
        ...mock,
        async translate(req: TranslationRequest, ctx2: ProviderCallContext): Promise<TranslationResponse> {
          const segs = req.segments ?? [];
          if (segs.some((s) => String(s.regionId).endsWith(region.id) || String(s.regionId) === region.id)) {
            throw new AiError('AI_PROVIDER_ERROR', 'LOCKED_REGION_TOUCHED', false);
          }
          return mock.translate!(req, ctx2);
        },
      };
    });
    await registry.upsert({
      id: 'lock-trip', label: 'حارس منطقة مثبّتة (اختبار موسوم)', kind: 'lock-trip',
      capabilities: ['detection', 'ocr', 'translation', 'context'], production: false,
      enabled: true, baseUrl: null, model: null,
    });
    await registry.upsert({ ...registry.list().find((p) => p.id === 'mock')!, enabled: false });

    const second = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'أعد ترجمة الفصل بعد التعثّر' },
    );
    expect(jobStatus(ctx, bench.projectId, second.jobId!)).toBe('completed');
    expect(warnEvent(ctx, bench.projectId, second.jobId!)).toMatchObject({ reason: 'resume-skipped-exported', skipped: 11 });

    // المنطقة المثبّتة: القفل باقٍ + النص والـ OCR rows بايت-ببايت كما كانا:
    expect(sqlOne<{ locked: number }>(ctx, bench.projectId, 'SELECT locked FROM regions WHERE id = ?', region.id).locked).toBe(1);
    const trAfter = sqlOne<{ text: string }>(ctx, bench.projectId,
      'SELECT arabic_text AS text FROM translations WHERE region_id = ?', region.id);
    expect(trAfter.text).toBe(trBefore.text);
    const ocrAfter = sqlOne<{ c: number }>(ctx, bench.projectId,
      'SELECT COUNT(*) AS c FROM ocr_results WHERE region_id = ?', region.id).c;
    expect(ocrAfter).toBe(ocrBefore);
  }, 180000);

  it('T6 — الإيقاف المؤقت في منتصف تشغيل Mode B: بسط مُجمَّد بين لقطتين ثم resume → 12/12', async () => {
    const ctx = makeContext();
    const bench = await makeModeBChapterBench(ctx);
    const { agent } = await makeModeBStack(ctx, 40);

    const p = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    await waitFor(() => agent.getState().chapterProgress.done >= 3, 90000, '3 صفحات');
    await agent.pause();
    await new Promise((r) => setTimeout(r, 200));
    const s1 = agent.getState();
    await new Promise((r) => setTimeout(r, 250));
    const s2 = agent.getState();
    expect(s2.paused).toBe(true);
    expect(s2.chapterProgress.done).toBe(s1.chapterProgress.done);
    expect(s2.chapterProgress.done).toBeLessThan(12);

    await agent.resume();
    const res = await p;
    expect(res.note).toContain('completed');
    expect(agent.getState().chapterProgress).toEqual({ done: 12, total: 12 });
    expect(agent.getState().paused).toBe(false);
  }, 180000);

  it('T7 — الحالة الحية: دفق states ببسط رتيب غير تنازلي + currentJobId حي في قلب التشغيل', async () => {
    const ctx = makeContext();
    const bench = await makeModeBChapterBench(ctx);
    const states: AgentState[] = [];
    const { agent } = await makeModeBStack(ctx, 25, (s) => states.push({ ...s }));

    const p = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    await waitFor(() => agent.getState().chapterProgress.done >= 6, 90000, '6 صفحات (قلب التشغيل)');
    const mid = agent.getState();
    expect(mid.currentJobId).toBeTruthy();
    expect(mid.running).toBe(true);
    expect(mid.chapterProgress.done).toBeGreaterThanOrEqual(1);
    expect(mid.chapterProgress.done).toBeLessThanOrEqual(11);
    const res = await p;
    expect(res.note).toContain('completed');

    // S6-I: دفق البسط رتيب غير تنازلي ولا يتجاوز المقام أبداً، مع لقطة {0,12}
    // من البداية ولقطة قلب-تشغيل حية، وخاتمة {12,12}:
    const dones = states.map((s) => s.chapterProgress.done);
    expect(states.every((s) => s.chapterProgress.done <= s.chapterProgress.total)).toBe(true);
    for (let i = 1; i < dones.length; i++) expect(dones[i]!).toBeGreaterThanOrEqual(dones[i - 1]!);
    expect(states.some((s) => s.chapterProgress.done === 0 && s.chapterProgress.total === 12)).toBe(true);
    expect(states.some((s) => s.currentJobId !== null && s.chapterProgress.done >= 1 && s.chapterProgress.done < 12)).toBe(true);
    expect(agent.getState().chapterProgress).toEqual({ done: 12, total: 12 });
    expect(agent.getState().running).toBe(false);
  }, 180000);

  it('T8 — لوحة الوكيل بعد اكتمال Mode B: 12/12 + أصفار أعطال + طابور فارغ + سكون + قرارات مسجَّلة', async () => {
    const ctx = makeContext();
    const bench = await makeModeBChapterBench(ctx);
    const { agent, spy, registry } = await makeModeBStack(ctx, 0);

    spy.start();
    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(res.jobId).toBeTruthy();

    const st = agent.getState();
    expect(st.chapterProgress).toEqual({ done: 12, total: 12 });
    expect(st.running).toBe(false);
    expect(st.paused).toBe(false);
    expect(st.task).toBe('idle');
    expect(st.currentJobId).toBeNull();
    expect(st.failedOps).toBe(0);
    expect(st.pendingOps).toBe(0);
    expect(st.reviewQueue).toEqual([]);

    // المزوّد المسي إليه فعلاً هو الموسوم الوحيد المفعّل (القاعدة 20):
    expect(registry.list().filter((p) => p.enabled).map((p) => p.id)).toEqual(['mock']);
    expect(spy.since()).toBeGreaterThan(0);

    // قرارات الوكيل مسجَّلة في قاعدة المشروع (L8):
    const decide = sqlOne<{ c: number }>(ctx, bench.projectId,
      `SELECT COUNT(*) AS c FROM agent_decisions WHERE intent = 'run-pipeline' AND accepted = 1`).c;
    expect(decide).toBeGreaterThanOrEqual(1);

    // لا بنود طابور على كرسي نظيف:
    expect(openQueueCount(ctx, bench.projectId)).toBe(0);
  }, 180000);
});
