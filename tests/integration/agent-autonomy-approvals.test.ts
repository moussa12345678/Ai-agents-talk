// STAGE 06 · PHASE 05 — FR-T6-015: مسارات تأكيد L1/L2 والسباقات الحدّية
// (استبدال المعلق · الرفض · التأكيد بعد تغير المستوى · الإيقاف أثناء بوابة
// الصفحة · الأفعال غير الحلقية عند L2 · التطبيع من القيم القديمة/الفاسدة).
// وسم قاعدة 20: فوق المزود الوهمي — سلوك plumbing لا جودة محتوى.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ZenithAgent, type PipelineRunner } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import type { TestContext } from '../helpers/context';

const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

function makeRunner(): PipelineRunner {
  return {
    run: async (req) => ({
      id: `job_${Math.random().toString(36).slice(2, 8)}`, projectId: req.projectId, chapterId: req.chapterId,
      pageIds: req.pageIds ?? [], pipeline: req.pipeline, mode: 'editing', status: 'completed', steps: [],
      currentStep: null, currentPageId: null, progress: { done: 0, total: 0 }, error: null,
      startedAt: new Date().toISOString(), endedAt: new Date().toISOString(),
    }),
    control: async () => ({} as never),
  };
}

async function makeRig(level: 'L1' | 'L2', count = 1) {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count, mode: 'translation', autonomy: level });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  registry.upsert({ ...mock, enabled: true });
  const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
  const agent = new ZenithAgent(ctx.projects, gateway, makeRunner(), FONTS_DIR);
  return { ctx, meta, chapterId, agent, projects: ctx.projects };
}

function decisions(ctx: TestContext, projectId: string): { command: string; accepted: number; level: string }[] {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return db.prepare(`SELECT command, accepted, level FROM agent_decisions ORDER BY rowid ASC`).all() as { command: string; accepted: number; level: string }[];
  } finally {
    db.close();
  }
}

const CTX = (raw: string, projectId: string, chapterId: string | null) => ({ projectId, chapterId, pageId: null, regionId: null, raw });

/** جولة معلقة حتمياً: runner لا يعيد أبداً حتى الإفراج أو الإلغاء (control
 *  cancel يحلّه) — نافذة مشغولة حتمية لاختبار الرفض أثناء الجري بلا سباق
 *  مع سرعة المزود (W14-A/م1 + W14-B/م1: الشاهد الحتمي) */
async function makeHeldRig(level: 'L1' | 'L2'): Promise<{ ctx: ReturnType<typeof makeContext>; meta: { id: string }; chapterId: string; agent: ZenithAgent }> {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: level });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  let release: ((status: string) => void) | null = null;
  const heldRunner: PipelineRunner = {
    run: async (_req, hooks) => {
      // jobId يُكشف فور البدء (نمط الأنبوب الحقيقي) كي يبلغ stop() الإلغاءَ
      // عبر control('cancel') — بدونه يبقى الوعد معلقاً إلى الأبد
      hooks?.onJobId?.('job_held');
      return new Promise((resolve) => {
        release = (status: string) =>
          resolve({
            id: 'job_held', projectId: '', chapterId: null, pageIds: [], pipeline: 'editing',
            mode: 'editing', status, steps: [], currentStep: null, currentPageId: null,
            progress: { done: 0, total: 0 }, error: null, startedAt: '', endedAt: '',
          } as never);
      });
    },
    control: async (_jobId, action) => {
      if (action === 'cancel') release?.('cancelled');
      return {} as never;
    },
  };
  const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), heldRunner, FONTS_DIR);
  return { ctx, meta, chapterId, agent };
}

describe('STAGE 06 · PHASE 05 — FR-T6-015: مسارات التأكيد والسباقات (L1/L2)', () => {
  it('L1: أمر جديد يستبدل المعلق — القديم يُسجل مرفوضاً والجديد يصبح المعلق الواحد', async () => {
    const { ctx, meta, chapterId, agent } = await makeRig('L1');
    const r1 = await agent.executeCommand({ intent: 'set-mode-translation', scope: 'project', params: {} }, CTX('فعّل الترجمة', meta.id, chapterId));
    expect(r1.note).toContain('بانتظار تأكيدك');
    expect(agent.getState().pendingApproval?.intent).toBe('set-mode-translation');
    const r2 = await agent.executeCommand({ intent: 'lock-region', scope: 'region', params: {} }, CTX('ثبّت المنطقة', meta.id, chapterId));
    expect(r2.note).toContain('بانتظار تأكيدك');
    expect(agent.getState().pendingApproval?.intent).toBe('lock-region'); // الجديد يحل محل القديم
    const rows = decisions(ctx, meta.id);
    // سجل كامل لا صمت استبدال: إيقاف القديم (0) + استبداله المسجل (0) +
    // إيقاف الجديد (0) — ثلاثة صفوف صادقة للمتتالية كاملة
    expect(rows.map((r) => [r.accepted, r.command])).toEqual([
      [0, 'فعّل الترجمة'],
      [0, 'فعّل الترجمة'],
      [0, 'ثبّت المنطقة'],
    ]);
    expect(rows.every((r) => r.level === 'L1')).toBe(true);
  });

  it('L1: discard يلغي الطلب ويسجله مرفوضاً — والتأكيد بعده لا ينفذ شيئاً (لا شيء معلق)', async () => {
    const { ctx, meta, chapterId, agent } = await makeRig('L1');
    // الأمر الموقوف: تحويل الوضع إلى editing (المشروع translation الآن —
    // تنفيذه كان سيقلب الوضع؛ الرفض يتركه كما هو)
    await agent.executeCommand({ intent: 'set-mode-editing', scope: 'project', params: {} }, CTX('التحرير فقط', meta.id, chapterId));
    await agent.discard();
    expect(agent.getState().pendingApproval).toBeNull();
    const rowsAfterDiscard = decisions(ctx, meta.id);
    expect(rowsAfterDiscard).toHaveLength(2); // إيقاف (0) + رفض (0)
    expect(rowsAfterDiscard[1]!.accepted).toBe(0);
    // approve بلا معلق: لا-عمل أمين — لا صف قرار جديد ولا تنفيذ
    await agent.approve();
    expect(decisions(ctx, meta.id)).toHaveLength(2);
    // والوضع لم يتغير فعلاً (التنفيذ لم يحدث — الرفض كان حقيقياً)
    expect(ctx.projects.getMeta(meta.id)!.mode).toBe('translation');
  });

  it('L1: تأكيد وصل والمستوى هبط إلى L0 ⇒ رفض مصنّف (لا تنفيذ تحت L0 بأي مسار)', async () => {
    const { ctx, meta, chapterId, agent, projects } = await makeRig('L1');
    await agent.executeCommand({ intent: 'set-mode-editing', scope: 'project', params: {} }, CTX('التحرير فقط', meta.id, chapterId));
    expect(agent.getState().pendingApproval).toBeTruthy();
    // المالك هبط المستوى إلى L0 أثناء انتظار التأكيد
    projects.setAutonomy(meta.id, 'L0');
    await agent.approve();
    expect(agent.getState().pendingApproval).toBeNull();
    // المشروع ما زال في وضع الترجمة — الأمر لم ينفذ
    expect(projects.getMeta(meta.id)!.mode).toBe('translation');
    const rows = decisions(ctx, meta.id);
    // إيقاف L1 (0) + رفض التأكيد تحت L0 (0) — الصف الأخير يحمل L0 (المستوى الجاري)
    expect(rows).toHaveLength(2);
    expect(rows[1]!.accepted).toBe(0);
    expect(rows[1]!.level).toBe('L0');
  });

  it('L1: تأكيد والمستوى ما زال >=L1 ⇒ تنفيذ بمسار واحد وقرار معتمد', async () => {
    const { ctx, meta, chapterId, agent } = await makeRig('L1');
    await agent.executeCommand({ intent: 'set-mode-editing', scope: 'project', params: {} }, CTX('التحرير فقط', meta.id, chapterId));
    await agent.approve();
    expect(ctx.projects.getMeta(meta.id)!.mode).toBe('editing'); // نُفّذ فعلاً
    const rows = decisions(ctx, meta.id);
    expect(rows.map((r) => r.accepted)).toEqual([0, 1]);
    expect(rows.every((r) => r.level === 'L1')).toBe(true);
  });

  it('L2 للأفعال غير الحلقية: تأكيد واحد قبل التنفيذ (نفس قناة pendingApproval)', async () => {
    const { ctx, meta, chapterId, agent } = await makeRig('L2');
    const r = await agent.executeCommand({ intent: 'set-mode-editing', scope: 'project', params: {} }, CTX('التحرير فقط', meta.id, chapterId));
    expect(r.note).toContain('L2 — فعل غير حلقي');
    expect(agent.getState().pendingApproval?.intent).toBe('set-mode-editing');
    expect(ctx.projects.getMeta(meta.id)!.mode).toBe('translation'); // لم ينفذ بعد
    await agent.approve();
    expect(ctx.projects.getMeta(meta.id)!.mode).toBe('editing');
    const rows = decisions(ctx, meta.id);
    expect(rows.map((r2) => r2.accepted)).toEqual([0, 1]);
    expect(rows.every((r2) => r2.level === 'L2')).toBe(true);
  });

  it('L2: stop أثناء بوابة الصفحة ⇒ إلغاء صادق (لا تعليق أبداً) وقرار الجولة موثق', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 3, mode: 'translation', autonomy: 'L2' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const agent = new ZenithAgent(ctx.projects, gateway, makeRunner(), FONTS_DIR);
    const p = agent.executeCommand({ intent: 'detect', scope: 'chapter', params: {} }, CTX('اكتشف الفصل', meta.id, chapterId));
    await new Promise((r) => setTimeout(r, 150));
    expect(agent.getState().awaitingPageConfirm?.index).toBe(1); // واقفة عند الصفحة الأولى
    await agent.stop();
    const res = await p;
    expect(res.note).toContain('أُلغي الكشف'); // إلغاء أمين لا إنجاز
    expect(agent.getState().running).toBe(false);
    expect(agent.getState().awaitingPageConfirm).toBeNull(); // لا بوابة متدلية
    const rows = decisions(ctx, meta.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.level).toBe('L2'); // قرار الجولة باللقطة
  });

  it('قيمة فاسدة في صف المشروع (زُرعت مباشرة) ⇒ تطبيع L0: اقتراح-فقط (الفشل إلى التحفظ)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    // زرع قيمة فاسدة خارج الاتحاد مباشرة في القاعدة (تحايل على قائمة السماح)
    ctx.appDb.prepare(`UPDATE project_index SET autonomy = ? WHERE id = ?`).run('banana', meta.id);
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    const res = await agent.executeCommand({ intent: 'detect', scope: 'chapter', params: {} }, CTX('اكتشف', meta.id, chapterId));
    expect(res.note).toContain('اقتراح فقط (L0)'); // مجهول ⇒ L0
    expect(agent.getState().autonomy).toBe('L0');
  });

  it('القيم القديمة في صف المشروع: manual ⇒ L0 (اقتراح) وfull-auto ⇒ L3 (تنفيذ حر) — بلا هجرة كتابة', async () => {
    // manual ⇒ L0
    const ctxM = makeContext();
    const { meta: mM, chapterId: cM } = await makeProjectWithPages(ctxM, { count: 1, mode: 'translation', autonomy: 'L3' });
    ctxM.appDb.prepare(`UPDATE project_index SET autonomy = ? WHERE id = ?`).run('manual', mM.id);
    expect(ctxM.projects.getMeta(mM.id)!.autonomy).toBe('L0'); // تطبيع القراءة
    // full-auto ⇒ L3
    const ctxF = makeContext();
    const { meta: mF } = await makeProjectWithPages(ctxF, { count: 1, mode: 'translation', autonomy: 'L3' });
    ctxF.appDb.prepare(`UPDATE project_index SET autonomy = ? WHERE id = ?`).run('full-auto', mF.id);
    expect(ctxF.projects.getMeta(mF.id)!.autonomy).toBe('L3');
    void cM;
  });

  it('L1: أمر جديد أثناء أمر جارٍ يُرفض أميناً — لا معلق فوق نافذة مشغولة (فك اشتباك القناتين)', async () => {
    // جولة حتمية المعلقية: run-pipeline عبر runner لا يعيد حتى الإلغاء —
    // النافذة مشغولة حتماً (لا سباق مع سرعة مزود). approve **لا يُنتظر**:
    // تنفيذه المعلق هو بيت الشاهد نفسه — نتحقق من حالته أثناء تعليقه
    const { meta, chapterId, agent } = await makeHeldRig('L1');
    const pHeld = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      CTX('حرر الفصل', meta.id, chapterId),
    );
    pHeld.catch(() => undefined);
    await new Promise((r) => setTimeout(r, 30));
    expect(agent.getState().pendingApproval).toBeTruthy(); // موقوف انتظاراً للتأكيد
    const pApprove = agent.approve(); // يبدأ التنفيذ — runner معلق فيبقى busy=true
    await new Promise((r) => setTimeout(r, 30));
    expect(agent.getState().running).toBe(true);
    // أمر جديد أثناء الجري: رفض أمين — لا معلق يقف فوق النافذة المشغولة
    const rDuring = await agent.executeCommand({ intent: 'set-mode-editing', scope: 'project', params: {} }, CTX('التحرير فقط', meta.id, chapterId));
    expect(rDuring.note).toContain('أمر جارٍ');
    expect(agent.getState().pendingApproval).toBeNull();
    // وapprove أثناءها لا يستهلك شيئاً (لا معلق أصلاً) — لا-عمل أمين بلا ملاحظة
    const ap = await agent.approve();
    expect(ap.note).toBeUndefined();
    // الإفراج: stop يحل الrunner المعلق عبر control('cancel') — لا وعد متدلٍ
    await agent.stop();
    // pHeld عاد بملاحظة الإيقاف (التخزين) فوراً — نتيجة التنفيذ الفعلية في
    // pApprove (إعادة الإدخال عبر viaApproval): مهمة مُلغاة ولا وعد متدلٍ
    const approveRes = await pApprove;
    expect(approveRes.note).toContain('cancelled');
    await pHeld; // عادت بملاحظة «بانتظار تأكيدك» — لا تعليق
  });

  it('L1→L3 قبل التأكيد: الموافقة تنفذ حراً (رضا بشري أقوى من L3) — وL1→L2 لفعل حلقي يفتح بوابات الصفحات (لقطة جديدة)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation', autonomy: 'L1' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const agent = new ZenithAgent(ctx.projects, gateway, makeRunner(), FONTS_DIR);
    await agent.executeCommand({ intent: 'detect', scope: 'chapter', params: {} }, CTX('اكتشف الفصل', meta.id, chapterId));
    expect(agent.getState().pendingApproval).toBeTruthy();
    // رفع المستوى إلى L3 أثناء الانتظار
    ctx.projects.setAutonomy(meta.id, 'L3');
    const approved = await agent.approve();
    // نفّذ حراً — لا بوابات صفحية ولا معلق متبقٍ
    expect(approved.note).toContain('اكتشف على 2 صفحة');
    expect(agent.getState().awaitingPageConfirm).toBeNull();
    // قرار التنفيذ يحمل اللقطة الجديدة L3
    const rows = decisions(ctx, meta.id);
    expect(rows[rows.length - 1]!.level).toBe('L3');

    // الوجه الثاني: معلق L1 لفعل حلقي ثم رفع إلى L2 — الجولة الجديدة تبوّب
    const ctx2 = makeContext();
    const { meta: m2, chapterId: c2 } = await makeProjectWithPages(ctx2, { count: 2, mode: 'translation', autonomy: 'L1' });
    const registry2 = new ProviderRegistry(ctx2.appDb, new MemoryVault());
    const mock2 = registry2.list().find((p) => p.id === 'mock')!;
    registry2.upsert({ ...mock2, enabled: true });
    const gateway2 = new AiGateway(registry2, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const agent2 = new ZenithAgent(ctx2.projects, gateway2, makeRunner(), FONTS_DIR);
    await agent2.executeCommand({ intent: 'detect', scope: 'chapter', params: {} }, CTX('اكتشف الفصل', m2.id, c2));
    ctx2.projects.setAutonomy(m2.id, 'L2');
    const p = agent2.approve(); // يعيد الإدخال بلقطة L2 — الحلقة تبوّب
    await new Promise((r) => setTimeout(r, 100));
    expect(agent2.getState().awaitingPageConfirm?.index).toBe(1); // بوابة الصفحة الأولى قامت
    await agent2.approve();
    await new Promise((r) => setTimeout(r, 100));
    expect(agent2.getState().awaitingPageConfirm?.index).toBe(2);
    await agent2.approve();
    const res2 = await p;
    expect(res2.note).toContain('اكتشف على 2 صفحة');
  });

  it('stop الشامل يلغي المعلق أيضاً (لا فعل مسلح بعد فرملة الطوارئ) ويُسجله مرفوضاً', async () => {
    const { ctx, meta, chapterId, agent } = await makeRig('L1');
    await agent.executeCommand({ intent: 'set-mode-editing', scope: 'project', params: {} }, CTX('التحرير فقط', meta.id, chapterId));
    expect(agent.getState().pendingApproval).toBeTruthy();
    await agent.stop();
    expect(agent.getState().pendingApproval).toBeNull();
    const rows = decisions(ctx, meta.id);
    expect(rows).toHaveLength(2); // إيقاف (0) + إلغاء مع الإيقاف (0)
    expect(rows.every((r) => r.accepted === 0)).toBe(true);
    expect(ctx.projects.getMeta(meta.id)!.mode).toBe('translation'); // لم ينفذ
  });

  it('معلق عابر المشاريع: أمر لمشروع آخر يصفّر معلق الأول ويُسجل رفضه في قاعدة صاحبه (لا عبثية سجل)', async () => {
    // مشروعان في **نفس** قاعدة التطبيق (الواقع: وكيل واحد فوق فهرس مشاريع واحد)
    const ctx = makeContext();
    const { meta: mA } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L1' });
    const { meta: mB } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L1' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    // معلق على A
    await agent.executeCommand(
      { intent: 'set-mode-editing', scope: 'project', params: {} },
      { projectId: mA.id, chapterId: null, pageId: null, regionId: null, raw: 'التحرير فقط' },
    );
    expect(agent.getState().pendingApproval).toBeTruthy();
    // أمر لمشروع آخر (B) عبر نفس الوكيل — يصفّر معلق A ويسجل رفضه في قاعدة A
    await agent.executeCommand(
      { intent: 'set-mode-editing', scope: 'project', params: {} },
      { projectId: mB.id, chapterId: null, pageId: null, regionId: null, raw: 'التحرير فقط' },
    );
    expect(agent.getState().pendingApproval).toBeTruthy(); // معلق B الآن
    const rowsA = decisions(ctx, mA.id);
    expect(rowsA).toHaveLength(2); // إيقاف A (0) + إلغاء عابر المشاريع (0) — **في قاعدة A**
    expect(rowsA.every((r) => r.accepted === 0)).toBe(true);
    // onProjectOpened يصفّر أيضاً: معلق B ثم فتح A
    agent.onProjectOpened(mA.id);
    expect(agent.getState().pendingApproval).toBeNull();
    const rowsB = decisions(ctx, mB.id);
    expect(rowsB).toHaveLength(2); // إيقاف B + إلغاؤه عند الفتح — في قاعدة B
  });

  it('تحكيم 05-1: unlock-region بأمر المالك الصريح ينفذ عند L3 (تعليمات لغوية صريحة = رضا المالك) — بينما typeset الذاتي ما زال يحترم القفل', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    let lockedBefore = 0;
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      ctx.projects.upsertRegion(db, {
        id: 'r-lk', pageId: page.id, type: 'dialogue', bbox: { x: 10, y: 10, w: 100, h: 80 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: true, editStatus: 'new', procStatus: 'pending',
      });
      lockedBefore = (db.prepare(`SELECT COUNT(*) c FROM regions WHERE locked = 1`).get() as { c: number }).c;
    } finally {
      db.close();
    }
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    // أمر صريح بفك التثبيت (لغة المالك) — ينفذ عند L3: التعليمات الصريحة
    // المسمّية للفعل هي رضا المالك نفسه (مصفوفة الأقفال تحرس الأفعال الذاتية)
    const res = await agent.executeCommand(
      { intent: 'unlock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: ctx.projects.listPages(ctx.projects.openProject(meta.id).db, chapterId)[0]!.id, regionId: 'r-lk', raw: 'فك تثبيت المنطقة' },
    );
    expect(res.note).toContain('فك التثبيت');
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const lockedAfter = (db2.prepare(`SELECT COUNT(*) c FROM regions WHERE locked = 1`).get() as { c: number }).c;
      expect(lockedAfter).toBe(lockedBefore - 1); // فُك فعلاً بأمر المالك
    } finally {
      db2.close();
    }
  });

  it('كاتب المستوى: قائمة السماح بالاتحاد حصراً + رفض مجهول + مشروع غير موجود + القراءة تعيده مطبعاً', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    // قيمة قانونية تُكتب وتُقرأ
    const updated = ctx.projects.setAutonomy(meta.id, 'L2');
    expect(updated.autonomy).toBe('L2');
    expect(ctx.projects.getMeta(meta.id)!.autonomy).toBe('L2');
    // قيمة خارج الاتحاد تُرفض مصنّفة قبل أي كتابة
    expect(() => ctx.projects.setAutonomy(meta.id, 'banana' as never)).toThrow(/BAD_AUTONOMY_LEVEL/);
    expect(() => ctx.projects.setAutonomy(meta.id, '' as never)).toThrow(/BAD_AUTONOMY_LEVEL/);
    // مشروع غير موجود يُرفض مصنّفاً
    expect(() => ctx.projects.setAutonomy('proj_nonexistent', 'L1')).toThrow(/PROJECT_NOT_FOUND/);
    // والرفوضة لم تُمس القيمة المكتوبة
    expect(ctx.projects.getMeta(meta.id)!.autonomy).toBe('L2');
  });
});

// ── شواهد الأقفال السلوكية الإضافية (مصفوفة الممنوع مطلقاً — W15-C/م1/م2-د) ──
describe('STAGE 06 · PHASE 05 — شواهد الأقفال السلوكية (bubble-fit الاحتياط + محركا find-replace/batch-format)', () => {
  /** زرع صفحة بمنطقتين: هدف غير مقفلة بلا كتل + مقفلة بكتلة (احتياط blocks[0]) */
  async function seedFallbackTrap(ctx: TestContext, meta: { id: string }, chapterId: string): Promise<void> {
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      // منطقة غير مقفلة بلا كتل (الهدف بلا مطابقة) + المقفلة بكتلة أولى
      ctx.projects.upsertRegion(db, {
        id: 'r-locked', pageId: page.id, type: 'dialogue', bbox: { x: 10, y: 10, w: 200, h: 150 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: true, editStatus: 'new', procStatus: 'pending',
      });
      ctx.projects.upsertRegion(db, {
        id: 'r-open-empty', pageId: page.id, type: 'dialogue', bbox: { x: 300, y: 10, w: 200, h: 150 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
      });
      const layerLocked = `${page.id}:txt:lkd`;
      ctx.projects.upsertLayer(db, {
        id: layerLocked, pageId: page.id, kind: 'text', name: 'حوار', order: 10,
        visible: true, opacity: 1, origin: 'user', bbox: { x: 10, y: 10, w: 200, h: 150 },
      });
      ctx.projects.upsertTextBlock(db, {
        id: 'b-locked-first', layerId: layerLocked, regionId: 'r-locked',
        text: 'نص منطقة مقفلة — أول كتلة في الصفحة (فخ الاحتياط)',
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 20, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
        renderedAt: null,
      });
    } finally {
      db.close();
    }
  }

  it('bubble-fit: السقوط إلى blocks[0] التابعة لمنطقة مقفلة يُرفض — الكتلة لا تُمس (W14-C/م1 شاهد سلوكي)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    await seedFallbackTrap(ctx, meta, chapterId);
    const { db: dbBefore } = ctx.projects.openProject(meta.id);
    let styleBefore = '';
    let pageId = '';
    try {
      pageId = ctx.projects.listPages(dbBefore, chapterId)[0]!.id;
      styleBefore = JSON.stringify((dbBefore.prepare(`SELECT style FROM text_blocks WHERE id = 'b-locked-first'`).get() as { style: unknown }).style);
    } finally {
      dbBefore.close();
    }
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    // الهدف المنطقة المفتوحة الفارغة (r-open-empty) — لا كتلة لها فيسقط
    // الاحتياط إلى blocks[0] (المقفلة): الفحص الجديد يرفض مصنّفاً
    const res = await agent.executeCommand(
      { intent: 'bubble-fit', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: 'r-open-empty', raw: 'ملاءمة النص للفقاعة' },
    );
    expect(res.note).toContain('الكتلة الاحتياطية تابعة لمنطقة مثبتة');
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const styleAfter = JSON.stringify((db.prepare(`SELECT style FROM text_blocks WHERE id = 'b-locked-first'`).get() as { style: unknown }).style);
      expect(styleAfter).toBe(styleBefore); // بالبت — لم تُمس
    } finally {
      db.close();
    }
  });

  it('find-replace وبatch-format عبر الوكيل: كتلة المنطقة المقفلة مستثناة حرفياً — الحرة تتغير (W14-C/م2 شاهد سلوكي)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    let pageId = '';
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      pageId = page.id;
      ctx.projects.upsertRegion(db, {
        id: 'r-lk', pageId, type: 'dialogue', bbox: { x: 10, y: 10, w: 200, h: 150 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: true, editStatus: 'new', procStatus: 'pending',
      });
      ctx.projects.upsertRegion(db, {
        id: 'r-op', pageId, type: 'dialogue', bbox: { x: 300, y: 10, w: 200, h: 150 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
      });
      const mk = (id: string, regionId: string, text: string) => {
        const layerId = `${pageId}:txt:${id}`;
        ctx.projects.upsertLayer(db, {
          id: layerId, pageId, kind: 'text', name: 'حوار', order: 10,
          visible: true, opacity: 1, origin: 'user', bbox: { x: 10, y: 10, w: 200, h: 150 },
        });
        ctx.projects.upsertTextBlock(db, {
          id, layerId, regionId, text,
          style: { fontFamily: 'Noto Naskh Arabic', fontSize: 20, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
          renderedAt: null,
        });
      };
      mk('b-locked', 'r-lk', 'هدف الاستبدال المشترك');
      mk('b-open', 'r-op', 'هدف الاستبدال المشترك');
    } finally {
      db.close();
    }
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    // find-replace: يستبدل في الحرة حصراً
    const resFR = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'استبدل هدف الاستبدال المشترك بالنص البديل' },
    );
    expect(resFR.note).toContain('استُبدل في 1 كتلة'); // الحرة وحدها
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const lockedText = (db2.prepare(`SELECT text FROM text_blocks WHERE id = 'b-locked'`).get() as { text: string }).text;
      const openText = (db2.prepare(`SELECT text FROM text_blocks WHERE id = 'b-open'`).get() as { text: string }).text;
      expect(lockedText).toBe('هدف الاستبدال المشترك'); // لم يُستبدل — القفل
      expect(openText).toBe('النص البديل'); // الحرة استُبدلت
    } finally {
      db2.close();
    }
    // batch-format: وحّد التنسيق — نمط المقفلة لا يتغير
    const { db: db3 } = ctx.projects.openProject(meta.id);
    let lockedStyleBefore = '';
    try {
      lockedStyleBefore = JSON.stringify((db3.prepare(`SELECT style FROM text_blocks WHERE id = 'b-locked'`).get() as { style: unknown }).style);
    } finally {
      db3.close();
    }
    const resBF = await agent.executeCommand(
      { intent: 'batch-format', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'وحّد التنسيق' },
    );
    expect(resBF.note).toContain('وُحّد التنسيق على 1 كتلة'); // الحرة وحدها
    const { db: db4 } = ctx.projects.openProject(meta.id);
    try {
      const lockedStyleAfter = JSON.stringify((db4.prepare(`SELECT style FROM text_blocks WHERE id = 'b-locked'`).get() as { style: unknown }).style);
      expect(lockedStyleAfter).toBe(lockedStyleBefore); // بالبت — القفل محترم في المحركين
    } finally {
      db4.close();
    }
  });
});

// ── شواهد إغلاقات الموجة الثالثة (W16): فرع busy المتاح فعلاً + أمانة
// lock-region بلا هدف + وثيقة موافقة L0 لعائلة المناطق عند كل النطاقات +
// شهودا الـregex الحيان (التطويل المستهلَك وفرع «إلى» المُحيى) ──
describe('STAGE 06 · PHASE 05 — شواهد W16 (إغلاقات الموجة الثالثة)', () => {
  it('فرع busy في approve متاح فعلاً (لا «دفاع-في-العمق غير قابل للوصول»): معلق خُلق في سكون ثم أمر حلقي يفتح النافذة — الموافقة تصدق ولا تستهلك', async () => {
    // مسار الوصول الموثق في تعليق approve نفسه: الترتيب المعاكس للإنشاء —
    // معلق غير حلقي (L2) يُخلق في سكون، ثم أمر حلقي (L2 ينفّذه مباشرة بلا
    // معلق) يفتح النافذة فوقه فيتعايشان — approve يصل فرع busy حرفياً
    const { ctx, meta, chapterId, agent } = await makeHeldRig('L2');
    // (1) المعلق غير الحلقي يُخلق في سكون
    const rPending = await agent.executeCommand(
      { intent: 'set-mode-editing', scope: 'project', params: {} },
      CTX('التحرير فقط', meta.id, chapterId),
    );
    expect(rPending.note).toContain('L2 — فعل غير حلقي');
    expect(agent.getState().pendingApproval?.intent).toBe('set-mode-editing');
    // (2) الأمر الحلقي ينفّذ مباشرة (بوابة L2 لا تعلّق الحلقي) — النافذة
    //     تُفتح فوق المعلق القائم (مسار التعايش — W15-A/م1)
    const pHeld = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      CTX('حرر الفصل', meta.id, chapterId),
    );
    pHeld.catch(() => undefined);
    await new Promise((r) => setTimeout(r, 30));
    expect(agent.getState().running).toBe(true); // النافذة مشغولة حتماً (runner معلق)
    expect(agent.getState().pendingApproval?.intent).toBe('set-mode-editing'); // والتعايش قائم
    // (3) approve الآن يمرّ بفرع busy: يُقال صادقاً والمعلق لا يُستهلك
    const rowsBefore = decisions(ctx, meta.id);
    expect(rowsBefore).toHaveLength(2); // إيقاف المعلق (0) + دخول الجولة الحلقية (1)
    const ap = await agent.approve();
    expect(ap.note).toContain('أمر جارٍ الآن');
    expect(agent.getState().pendingApproval?.intent).toBe('set-mode-editing'); // بقي موقوفاً
    expect(decisions(ctx, meta.id)).toHaveLength(2); // الفرع يُقال فقط — لا صف قرار جديد
    // (4) الإفراج: stop الشامل ينهي الجولة ويبطل المعلق — لا وعد يتدلى
    await agent.stop();
    const res = await pHeld;
    expect(res.note).toContain('cancelled');
    expect(agent.getState().pendingApproval).toBeNull();
    const rowsAfter = decisions(ctx, meta.id);
    expect(rowsAfter).toHaveLength(3); // + إلغاء المعلق مع الإيقاف (0)
    expect(rowsAfter[2]!.accepted).toBe(0);
  });

  it('lock-region/unlock-region بلا هدف قابل: صفر مؤذن أمين — لا نجاح زائف (كان يقول «تم التثبيت» بصفر أثر)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    let pageId = '';
    const { db } = ctx.projects.openProject(meta.id);
    try {
      pageId = ctx.projects.listPages(db, chapterId)[0]!.id; // صفحة بلا مناطق
    } finally {
      db.close();
    }
    // الوجهان: بلا صفحة أصلاً، وبصفحة خالية من المناطق — كلاهما صفر مؤذن
    const rNoPage = await agent.executeCommand(
      { intent: 'lock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId: null, pageId: null, regionId: null, raw: 'ثبّت المنطقة' },
    );
    expect(rNoPage.note).toContain('لا منطقة لتثبيتها');
    const rEmptyPage = await agent.executeCommand(
      { intent: 'lock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'ثبّت المنطقة' },
    );
    expect(rEmptyPage.note).toContain('لا منطقة لتثبيتها');
    expect(rEmptyPage.note).not.toContain('تم تثبيت'); // لا نجاح زائف بعد اليوم
    const rUnlock = await agent.executeCommand(
      { intent: 'unlock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'فك التثبيت' },
    );
    expect(rUnlock.note).toContain('لا منطقة لفك تثبيتها');
    // الشاهد الموجب (لا انكسار للإصلاح): منطقة موجودة تُثبّت وتُفك فعلاً
    const { db: dbS } = ctx.projects.openProject(meta.id);
    try {
      ctx.projects.upsertRegion(dbS, {
        id: 'r-w16', pageId, type: 'dialogue', bbox: { x: 10, y: 10, w: 100, h: 80 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
      });
    } finally {
      dbS.close();
    }
    const rLockOk = await agent.executeCommand(
      { intent: 'lock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: 'r-w16', raw: 'ثبّت هذه' },
    );
    expect(rLockOk.note).toContain('تم تثبيت المنطقة');
    const rUnlockOk = await agent.executeCommand(
      { intent: 'unlock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: 'r-w16', raw: 'فك تثبيت هذه' },
    );
    expect(rUnlockOk.note).toContain('تم فك التثبيت');
    const { db: dbV } = ctx.projects.openProject(meta.id);
    try {
      const locked = (dbV.prepare(`SELECT locked FROM regions WHERE id = 'r-w16'`).get() as { locked: number }).locked;
      expect(locked).toBe(0); // ثُبّتت ثم فُكّت — الأثر الفعلي مطابق للملاحظة
    } finally {
      dbV.close();
    }
  });

  it('وثيقة موافقة L0 لعائلة المناطق: تعلن الهدف الفعلي (المنطقة المحددة أو أول منطقة) عند كل النطاقات — لا عند scope=region وحده', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L0' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    let pageId = '';
    const { db } = ctx.projects.openProject(meta.id);
    try {
      pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
    } finally {
      db.close();
    }
    const run = (intent: string, pid: string | null, regionId: string | null, scope: 'region' | 'page' = 'region', raw = 'ثبّت') =>
      agent.executeCommand({ intent, scope, params: {} } as never, { projectId: meta.id, chapterId, pageId: pid, regionId, raw });
    // بمنطقة محددة: الوثيقة تسمّي المنطقة نفسها
    const rRegion = await run('lock-region', pageId, 'r-explicit', 'region', 'ثبّت هذه');
    expect(rRegion.note).toContain('على المنطقة r-explicit');
    // بصفحة بلا تحديد — حتى عند scope=region (الفجوة الأصلية): تعلن سقوط
    // أول منطقة صراحة (التنفيذ يقرأ ctx.regionId ?? firstRegion في كل الأحوال)
    const rFirst = await run('lock-region', pageId, null, 'region', 'ثبّت');
    expect(rFirst.note).toContain('أول منطقة');
    // وعند نطاق صفحي كذلك — الإعلان عائلي لا نطاقي
    const rPageScope = await run('lock-region', pageId, null, 'page', 'ثبّت');
    expect(rPageScope.note).toContain('أول منطقة');
    // bubble-fit يعلن سقوطه الإضافي إلى أول كتلة بالصفحة (أمانة الوثيقة الكاملة)
    const rBubble = await run('bubble-fit', pageId, null, 'region', 'ملاءمة');
    expect(rBubble.note).toContain('أول منطقة');
    expect(rBubble.note).toContain('أو أول كتلة بالصفحة');
    // بلا صفحة: الرفض الأمين معلن في الوثيقة ذاتها
    const rNoPage = await run('lock-region', null, null, 'region', 'ثبّت');
    expect(rNoPage.note).toContain('يتطلب صفحة مفتوحة');
    // وفعل غير العائلة يبقى على تقييد الصفحة المفتوحة (لا انكسار)
    const rFR = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'استبدل كذا بكذا' },
    );
    expect(rFR.note).toContain('حصراً (الفعل مقيد بالصفحة المفتوحة)');
  });

  it('شاهدا الـregex الحيان: «بـ» بالتطويل لا تسرّب التطويل إلى البديل المخزّن — و«إلى» بفراغها تعمل (كانت فرعاً ميتاً)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    let pageId = '';
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      pageId = page.id;
      ctx.projects.upsertRegion(db, {
        id: 'r-open', pageId, type: 'dialogue', bbox: { x: 10, y: 10, w: 200, h: 150 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
      });
      const layerId = `${pageId}:txt:w16`;
      ctx.projects.upsertLayer(db, {
        id: layerId, pageId, kind: 'text', name: 'حوار', order: 10,
        visible: true, opacity: 1, origin: 'user', bbox: { x: 10, y: 10, w: 200, h: 150 },
      });
      ctx.projects.upsertTextBlock(db, {
        id: 'b-w16', layerId, regionId: 'r-open', text: 'القديم',
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 20, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
        renderedAt: null,
      });
    } finally {
      db.close();
    }
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    const blockText = () => {
      const { db: dbR } = ctx.projects.openProject(meta.id);
      try {
        return (dbR.prepare(`SELECT text FROM text_blocks WHERE id = 'b-w16'`).get() as { text: string }).text;
      } finally {
        dbR.close();
      }
    };
    // (1) التطويل: «استبدل القديم بـالجديد» — البديل المخزّن «الجديد» بلا تطويل
    //     (U+0640 كان يسرّب إلى أول النص فيفسده)
    const resTatweel = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'استبدل القديم بـالجديد' },
    );
    expect(resTatweel.note).toContain('استُبدل في 1 كتلة');
    expect(blockText()).toBe('الجديد'); // حرفياً — لا «ـالجديد»
    expect(blockText().startsWith('\u0640')).toBe(false); // التطويل لم يصل النص المخزّن
    // (2) «إلى» بفراغها: كانت فرعاً ميتاً ((\S.*) يمنع الفراغ بعد الجر) — أُحييت
    const resIla = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'استبدل الجديد إلى الحديث' },
    );
    expect(resIla.note).toContain('استُبدل في 1 كتلة');
    expect(blockText()).toBe('الحديث');
  });
});

// ── شواهد إغلاقات الموجة الرابعة (W17): المعرف الوهمي + «ابحث عن» غير
// التدميري + صدى الزوج + التصريفات + نزيف الأحداث + بوابة المشروع الآخر ──
describe('STAGE 06 · PHASE 05 — شواهد W17 (إغلاقات الموجة الرابعة)', () => {
  it('lock-region/unlock-region بمعرف وهمي أو أجنبي عن الصفحة: changes>0 ومرساة page_id تكشفهما — لا «تم التثبيت» فوق صفر صفوف (W17-B/م1 + W18-D/ع3)', async () => {
    const ctx = makeContext();
    // (W18-D/ع3) الأجنبي **داخل نفس المشروع**: منطقة في الصفحة 2 والأمر على
    // الصفحة 1 — هذا هو السيناريو الحقيقي الذي تحرسه مرساة page_id (الأجنبي
    // عبر مشروع آخر محمي أصلاً بعزل القواعد فلا يشهد المرساة)
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation', autonomy: 'L3' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    let page1Id = '';
    let page2Id = '';
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      page1Id = pages[0]!.id;
      page2Id = pages[1]!.id;
      ctx.projects.upsertRegion(db, {
        id: 'r-foreign', pageId: page2Id, type: 'dialogue', bbox: { x: 0, y: 0, w: 50, h: 50 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
        bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
      });
    } finally {
      db.close();
    }
    const foreignLocked = () => {
      const { db: dbR } = ctx.projects.openProject(meta.id);
      try {
        const row = dbR.prepare(`SELECT locked FROM regions WHERE id = 'r-foreign'`).get() as { locked: number } | undefined;
        return row?.locked ?? -1; // -1: الصف نفسه اختفى (أشد سوءاً)
      } finally {
        dbR.close();
      }
    };
    // (1) معرف غير موجود إطلاقاً: رفض أمين مصنّف لا نجاح زائف
    const rGhost = await agent.executeCommand(
      { intent: 'lock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page1Id, regionId: 'r-ghost', raw: 'ثبّت المنطقة' },
    );
    expect(rGhost.note).toContain('r-ghost');
    expect(rGhost.note).toContain('غير موجودة');
    expect(rGhost.note).not.toContain('تم تثبيت');
    // (2) معرف موجود لكنه من صفحة أخرى (نفس المشروع): مرساة page_id تمنعه —
    //     كانت ستثبّت منطقة الصفحة 2 والوثيقة تنسبها للصفحة المعروضة 1
    const rForeign = await agent.executeCommand(
      { intent: 'lock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page1Id, regionId: 'r-foreign', raw: 'ثبّت المنطقة' },
    );
    expect(rForeign.note).toContain('غير موجودة في هذه الصفحة');
    expect(foreignLocked()).toBe(0); // لم يُمسّ إطلاقاً — صفحة 2 ما زال مفتوحاً
    // (3) والمرآة الكاملة في فك التثبيت: الوهمي والأجنبي معاً (W18-D/ع3 —
    //     الشاهد القديم غطى الوهمي وحده)
    const rUnlockGhost = await agent.executeCommand(
      { intent: 'unlock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page1Id, regionId: 'r-ghost', raw: 'فك التثبيت' },
    );
    expect(rUnlockGhost.note).toContain('غير موجودة');
    expect(rUnlockGhost.note).not.toContain('تم فك');
    const rUnlockForeign = await agent.executeCommand(
      { intent: 'unlock-region', scope: 'region', params: {} },
      { projectId: meta.id, chapterId, pageId: page1Id, regionId: 'r-foreign', raw: 'فك التثبيت' },
    );
    expect(rUnlockForeign.note).toContain('غير موجودة في هذه الصفحة');
    expect(foreignLocked()).toBe(0); // ما زال بأمان في صفحته
  });

  it('«ابحث عن» ليس استبدالاً: الروتينية تسقطه إلى unknown والنمط يرفضه — لا تدمير («ابحث عن كلمة بحر» كانت ستستبدل «كلمة» بـ«حر») (W17-C/م1)', async () => {
    // (أ) الروتينية لم تعد تصنف أمر البحث الخالص find-replace
    const { parseAgentCommand } = await import('@main/services/agent/router');
    expect(parseAgentCommand('ابحث عن كلمة بحر').intent).not.toBe('find-replace');
    expect(parseAgentCommand('استبدل القديم بالجديد').intent).toBe('find-replace'); // الإيجابي لم ينكسر
    // (ب) وحتى لو وصله intent=find-replace ملفّقاً (سباق/تحايل): النمط لا يلتقط
    //     زوجاً من أمر بحث — رفض صيغة أمين بلا أي كتابة
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    let pageId = '';
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      pageId = page.id;
      const layerId = `${pageId}:txt:probe`;
      ctx.projects.upsertLayer(db, {
        id: layerId, pageId, kind: 'text', name: 'حوار', order: 10,
        visible: true, opacity: 1, origin: 'user', bbox: { x: 10, y: 10, w: 200, h: 150 },
      });
      ctx.projects.upsertTextBlock(db, {
        id: 'b-probe', layerId, regionId: null, text: 'كلمة بحر هنا',
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 20, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
        renderedAt: null,
      });
    } finally {
      db.close();
    }
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    const res = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'ابحث عن كلمة بحر' },
    );
    expect(res.note).toContain('صيغة الأمر'); // لم يُفسَّر استبدالاً
    const { db: dbV } = ctx.projects.openProject(meta.id);
    try {
      const text = (dbV.prepare(`SELECT text FROM text_blocks WHERE id = 'b-probe'`).get() as { text: string }).text;
      expect(text).toBe('كلمة بحر هنا'); // النص سالم بالبت — صفر تدمير
    } finally {
      dbV.close();
    }
  });

  it('صدى الزوج في النتيجة ووثيقة L0 + التصريفات الشائعة تعمل (W17-C/م2/م5)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L0' });
    // L0: وثيقة الموافقة (الملاحظة) تعرض الزوج نفسه الذي سيُخزَّن
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent0 = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    const l0 = await agent0.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId: 'pg-x', regionId: null, raw: 'استبدل القديم بـالجديد' },
    );
    expect(l0.note).toContain('«القديم»'); // الزوج مكشوف للمالك قبل أي تنفيذ
    expect(l0.note).toContain('«الجديد»');
    // L3: النتيجة تعرض ما خُزّن فعلاً — والتصريف «استبدلوا» يعمل كالأمر الأساسي
    const { meta: m3, chapterId: c3 } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    let pageId = '';
    const { db } = ctx.projects.openProject(m3.id);
    try {
      const page = ctx.projects.listPages(db, c3)[0]!;
      pageId = page.id;
      const layerId = `${pageId}:txt:w17`;
      ctx.projects.upsertLayer(db, {
        id: layerId, pageId, kind: 'text', name: 'حوار', order: 10,
        visible: true, opacity: 1, origin: 'user', bbox: { x: 10, y: 10, w: 200, h: 150 },
      });
      ctx.projects.upsertTextBlock(db, {
        id: 'b-w17', layerId, regionId: null, text: 'نص قديم هنا',
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 20, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
        renderedAt: null,
      });
    } finally {
      db.close();
    }
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    const res = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: m3.id, chapterId: c3, pageId, regionId: null, raw: 'استبدلوا قديم بجديد' },
    );
    expect(res.note).toContain('«قديم» → «جديد»'); // صدى الزوج حرفياً في النتيجة
    const { db: dbV } = ctx.projects.openProject(m3.id);
    try {
      const text = (dbV.prepare(`SELECT text FROM text_blocks WHERE id = 'b-w17'`).get() as { text: string }).text;
      expect(text).toBe('نص جديد هنا'); // التصريف التقط واستبدل فعلاً
    } finally {
      dbV.close();
    }
  });

  it('نزيف أحداث جولة ملغاة لا يلوث عدادات الجولة الجديدة (ملكية الحدث — W17-F/ع1)', async () => {
    // runner مزدوج الهوية: كل run يلتقط خطافه ويبث أحداثه عند الطلب — نحاكي
    // خطوة export طويلة (sharp) أكملت بعد الإيقاف وبدأت جولة جديدة
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const emitters: ((kind: string, data: Record<string, unknown>) => void)[] = [];
    const releases: ((status: string) => void)[] = [];
    const runner: PipelineRunner = {
      run: async (_req, hooks) => {
        hooks?.onJobId?.(`job_${emitters.length}`);
        const myEmit = (kind: string, data: Record<string, unknown>) => hooks?.onEvent?.(kind, data);
        emitters.push(myEmit);
        return new Promise((resolve) => {
          releases.push((status: string) =>
            resolve({
              id: 'job_x', projectId: '', chapterId: null, pageIds: [], pipeline: 'editing',
              mode: 'editing', status, steps: [], currentStep: null, currentPageId: null,
              progress: { done: 0, total: 0 }, error: null, startedAt: '', endedAt: '',
            } as never),
          );
        });
      },
      control: async (_jobId, action) => {
        if (action === 'cancel') releases.forEach((r) => r('cancelled'));
        return {} as never;
      },
    };
    const agent = new ZenithAgent(ctx.projects, gateway(registry), runner, FONTS_DIR);
    // الجولة A: بدأت وبثت مقامها ثم أُوقفت (حدث متأخر سيصل بعدها)
    const pA = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      CTX('حرر الفصل', meta.id, chapterId),
    );
    pA.catch(() => undefined);
    await new Promise((r) => setTimeout(r, 30));
    emitters[0]!('job-started', { pages: 3 });
    expect(agent.getState().chapterProgress).toEqual({ done: 0, total: 3 });
    await agent.stop();
    await pA;
    // الجولة B: بدأت نظيفة — مقامها 2
    const pB = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      CTX('حرر الفصل ثانية', meta.id, chapterId),
    );
    pB.catch(() => undefined);
    await new Promise((r) => setTimeout(r, 30));
    emitters[1]!('job-started', { pages: 2 });
    expect(agent.getState().chapterProgress).toEqual({ done: 0, total: 2 }); // نظيفة
    // الحدث المتأخر من الجولة الميتة A يصل الآن (خطوة export أكملت بعد الإلغاء)
    emitters[0]!('progress', { step: 'export', pageId: 'pg-late' });
    // الحارس يُسقطه: عدادات B ما زالت نظيفة — لم يعدّ إنجازاً لجولة ملغاة
    expect(agent.getState().chapterProgress).toEqual({ done: 0, total: 2 });
    await agent.stop();
    await pB;
  });

  it('ملتبس وفارغ: رفض أمين بتوجيه التنصيص — لا تدمير بتخمين أول فاصل ولا كتابة تطويل (W18-C/ع1/ع2)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L3' });
    let pageId = '';
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      pageId = page.id;
      const layerId = `${pageId}:txt:w18`;
      ctx.projects.upsertLayer(db, {
        id: layerId, pageId, kind: 'text', name: 'حوار', order: 10,
        visible: true, opacity: 1, origin: 'user', bbox: { x: 10, y: 10, w: 200, h: 150 },
      });
      ctx.projects.upsertTextBlock(db, {
        id: 'b-w18', layerId, regionId: null, text: 'كلمة بحر هنا',
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 20, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
        renderedAt: null,
      });
    } finally {
      db.close();
    }
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
    const blockText = () => {
      const { db: dbR } = ctx.projects.openProject(meta.id);
      try {
        return (dbR.prepare(`SELECT text FROM text_blocks WHERE id = 'b-w18'`).get() as { text: string }).text;
      } finally {
        dbR.close();
      }
    };
    // (1) الملتبس: بحث متعدد الكلمات يبدأ بكلمة بـ-ية — كان سينشق عند أول فاصل
    //     فيبتلع «حر بكلمة نحر» تدميراً؛ اليوم رفض أمين + توجيه التنصيص
    const rAmb = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'استبدل كلمة بحر بكلمة نحر' },
    );
    expect(rAmb.note).toContain('ملتبس');
    expect(rAmb.note).toContain('تنصيص');
    expect(blockText()).toBe('كلمة بحر هنا'); // النص سالم بالبت — صفر تدمير
    // (2) التنصيص يفك الالتباس صراحة — الزوج المقصود يُنفَّذ
    const rQuoted = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'استبدل «كلمة بحر» بـ«كلمة نحر»' },
    );
    expect(rQuoted.note).toContain('استُبدل في 1 كتلة («كلمة بحر» → «كلمة نحر»)');
    expect(blockText()).toBe('كلمة نحر هنا'); // الزوج المقصود حرفياً
    // (3) الفارغ/التطويل-فقط: رفض صيغة لا كتابة تطويل (إرسال مبكر/قطة IME)
    const rEmpty = await agent.executeCommand(
      { intent: 'find-replace', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'استبدل كلمة نحر بـ' },
    );
    expect(rEmpty.note).toContain('صيغة الأمر');
    expect(blockText()).toBe('كلمة نحر هنا'); // لم يُكتب «ـ» في النص
  });

  it('فتح مشروع آخر يحل بوابة صفحة المشروع الأول بدلالة الإلغاء — لا موافقة فوق مشروع غير معروض (W17-F/ع2)', async () => {
    // مشروعان في نفس القاعدة (وكيل واحد)؛ حلقة كشف A واقفة عند بوابة صفحتها
    const ctx = makeContext();
    const { meta: mA, chapterId: cA } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation', autonomy: 'L2' });
    const { meta: mB } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: 'L2' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null }), makeRunner(), FONTS_DIR);
    const p = agent.executeCommand({ intent: 'detect', scope: 'chapter', params: {} }, CTX('اكتشف الفصل', mA.id, cA));
    await new Promise((r) => setTimeout(r, 150));
    // البوابة قامت وحاملتها مشروع A (الهوية في الحالة)
    expect(agent.getState().awaitingPageConfirm?.projectId).toBe(mA.id);
    // فتح B: بوابة A تُحل بدلالة الإلغاء (لا تبقى مسلحة فوق جلسة B)
    agent.onProjectOpened(mB.id);
    const res = await p;
    expect(res.note).toContain('أُلغي الكشف'); // الحلقة خرجت كإلغاء صادق
    expect(agent.getState().awaitingPageConfirm).toBeNull(); // لا بوابة متدلية فوق B
  });
});

/** بوابة جاهزة بالخيارات القياسية (مشاركة بين شواهد W17) */
function gateway(registry: ProviderRegistry): AiGateway {
  return new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
}
