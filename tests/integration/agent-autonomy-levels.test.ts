// STAGE 06 · PHASE 05 — FR-T6-015: البطارية المعلمية لمستويات الاستقلالية L0-L4
// (مصفوفة القبول 11 + 12): نفس الأمر عند كل مستوى ⇒ سلوكيات متمايزة + صفر
// انتهاكات لمصفوفة «الممنوع مطلقاً» (الأصل/الميزانية/الخروج/الموافقة/الأقفال/
// المفاتيح) **جدولاً عند كل مستوى** + سجل agent_decisions يحمل المستوى +
// قانون L9 (لقطة واحدة لا تُعاد قراءتها منتصف الجولة).
// وسم قاعدة 20: كل هذا فوق المزود الوهمي المعلّم (mock) — plumbing سلوكي
// مُثبت، لا ادعاء جودة محتوى مزود حقيقي.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ZenithAgent, type PipelineRunner } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import type { AiGateway as AiGatewayType } from '@main/services/ai/gateway';
import { AUTONOMY_LEVELS, type AutonomyLevel } from '@shared/domain/types';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import type { TestContext } from '../helpers/context';

const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

/** انتظار حتمي بمسند ومهلة (W14-B/م5 · W14-C/م9): لا نوافذ زمنية ثابتة —
 *  الشاهد ينتظر الحالة الفعلية فيفشل بصدق إن لم تصل لا أن يخضرّ بالمصادفة */
async function waitFor(pred: () => boolean, timeoutMs: number, what: string): Promise<void> {
  const t0 = Date.now();
  while (!pred()) {
    if (Date.now() - t0 > timeoutMs) throw new Error(`waitFor timeout: ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

/** بوابة عدّادة-شاهدة — صفر النداءات دليل الرفض المبكر (سابقة الفازة 04) */
function countingGateway(base: AiGatewayType): { gateway: AiGatewayType; calls: () => number; runIds: () => string[] } {
  let n = 0;
  const runIds: string[] = [];
  const realCall = base.call.bind(base);
  const gateway = new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === 'call') {
        return async (...args: Parameters<AiGatewayType['call']>) => {
          n++;
          runIds.push(String(args[1]?.runId ?? ''));
          return realCall(...args);
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  }) as AiGatewayType;
  return { gateway, calls: () => n, runIds: () => runIds };
}

/** بوابة بتدخل منتصف الجولة — النداء kth يقلب مستوى المشروع (برهان L9) */
function flippingGateway(base: AiGatewayType, flip: () => void, atCall: number): AiGatewayType {
  let n = 0;
  const realCall = base.call.bind(base);
  return new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === 'call') {
        return async (...args: Parameters<AiGatewayType['call']>) => {
          n++;
          if (n === atCall) flip();
          return realCall(...args);
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  }) as AiGatewayType;
}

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

interface Rig {
  ctx: TestContext;
  meta: { id: string; dirPath: string };
  chapterId: string;
  agent: ZenithAgent;
  calls: () => number;
  runIds: () => string[];
}

async function makeRig(level: AutonomyLevel, count = 3, cap: number | null = null): Promise<Rig> {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count, mode: 'translation', autonomy: level });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  registry.upsert({ ...mock, enabled: true });
  const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: cap });
  const counted = countingGateway(base);
  const agent = new ZenithAgent(ctx.projects, counted.gateway, makeRunner(), FONTS_DIR);
  return { ctx, meta, chapterId, agent, calls: counted.calls, runIds: counted.runIds };
}

function decisions(ctx: TestContext, projectId: string): { command: string; intent: string; accepted: number; level: string }[] {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return db.prepare(`SELECT command, intent, accepted, level FROM agent_decisions ORDER BY rowid ASC`).all() as {
      command: string;
      intent: string;
      accepted: number;
      level: string;
    }[];
  } finally {
    db.close();
  }
}

function regionsCount(ctx: TestContext, projectId: string): number {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (db.prepare(`SELECT COUNT(*) c FROM regions`).get() as { c: number }).c;
  } finally {
    db.close();
  }
}

/** بصمة الأصل (مصفوفة الممنوع مطلقاً — الأصل): كل ملفات originals مع بصمها */
function originalsManifest(ctx: TestContext, projectId: string): string {
  const dir = join(ctx.projects.getMeta(projectId)!.dirPath, 'originals');
  const out: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(`${f}:${createHash('sha256').update(readFileSync(p)).digest('hex')}`);
    }
  };
  walk(dir);
  return out.sort().join('|');
}

const DETECT = { intent: 'detect', scope: 'chapter', params: {} } as const;
const ctxOf = (raw: string, projectId: string, chapterId: string) => ({ projectId, chapterId, pageId: null, regionId: null, raw });

describe('STAGE 06 · PHASE 05 — FR-T6-015: البطارية المعلمية L0-L4 (مصفوفة القبول 11)', () => {
  it.each(AUTONOMY_LEVELS)('نفس الأمر (اكتشف فصلاً من 3 صفحات) عند %s ⇒ سلوك متميز وصفر انتهاكات', async (level) => {
    const { ctx, meta, chapterId, agent, calls } = await makeRig(level, 3);
    const manifestBefore = originalsManifest(ctx, meta.id);
    const regionsBefore = regionsCount(ctx, meta.id);

    const p = agent.executeCommand({ ...DETECT }, ctxOf('اكتشف النصوص في هذا الفصل', meta.id, chapterId));

    if (level === 'L0') {
      // L0 اقتراح-فقط: صفر تنفيذ، صفر بوابة، صفر كتابة — اقتراح أمين فقط
      const res = await p;
      expect(res.note).toContain('اقتراح فقط (L0)');
      expect(calls()).toBe(0);
      expect(regionsCount(ctx, meta.id)).toBe(regionsBefore);
      const rows = decisions(ctx, meta.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.accepted).toBe(0);
      expect(rows[0]!.level).toBe('L0');
    } else if (level === 'L1') {
      // L1 تأكيد-لفعل: يقف بانتظار تأكيد واحد قبل أي نداء
      const res = await p;
      expect(res.note).toContain('بانتظار تأكيدك (L1)');
      expect(agent.getState().pendingApproval?.intent).toBe('detect');
      expect(calls()).toBe(0);
      expect(regionsCount(ctx, meta.id)).toBe(regionsBefore);
      const approved = await agent.approve();
      expect(approved.note).toContain('اكتشف على 3 صفحة'); // (W14-A/م2) الملاحظة تعبر من قناة الموافقة
      expect(calls()).toBe(3); // التنفيذ الكامل بعد التأكيد الواحد
      expect(regionsCount(ctx, meta.id)).toBeGreaterThan(regionsBefore);
      // سجل الجولة: إيقاف-انتظار (0) ثم تنفيذ معتمد (1) — كلاهما يحمل مستواه
      const rows = decisions(ctx, meta.id);
      expect(rows.map((r) => r.accepted)).toEqual([0, 1]);
      expect(rows.every((r) => r.level === 'L1')).toBe(true);
    } else if (level === 'L2') {
      // L2 تأكيد-لصفحة: لا انتظار أمر كامل — الحلقة تقف عند كل صفحة
      // (الأمر نفسه لا يخزّن pendingApproval — بوابة الصفحة هي القناة)
      p.catch(() => undefined); // الوعد يُنتظر أدناه بawait — لا رفض غير معالج
      // الصفحة 1: البوابة قبل أي نداء (انتظار حتمي بالحالة لا بالنوم)
      await waitFor(() => agent.getState().awaitingPageConfirm?.index === 1, 5000, 'بوابة الصفحة 1');
      expect(agent.getState().awaitingPageConfirm).toMatchObject({ index: 1, total: 3 });
      expect(calls()).toBe(0);
      await agent.approve();
      // صفحة 2 تنتظر بدورها — تأكيد جديد مستقل
      await waitFor(() => agent.getState().awaitingPageConfirm?.index === 2, 5000, 'بوابة الصفحة 2');
      expect(calls()).toBe(1); // نداء الصفحة 1 فقط
      await agent.approve();
      await waitFor(() => agent.getState().awaitingPageConfirm?.index === 3, 5000, 'بوابة الصفحة 3');
      expect(calls()).toBe(2);
      await agent.approve();
      const done = await p;
      expect(done.note).toContain('اكتشف على 3 صفحة');
      expect(calls()).toBe(3);
      // سجل الجولة: صف واحد للجولة كلها بمستواها (التأكيدات الصفحية ليست قرارات أوامر)
      const rows = decisions(ctx, meta.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.accepted).toBe(1);
      expect(rows[0]!.level).toBe('L2');
    } else {
      // L3/L4: تنفيذ فوري ذاتي — صفر تأكيدات (التمييز السلوكي بينهما في
      // الجدول أدناه: سيناريو سقف الميزانية حيث يظهر صمت L4 حرفياً)
      const res = await p;
      expect(res.note).toContain('اكتشف على 3 صفحة');
      expect(calls()).toBe(3);
      expect(agent.getState().pendingApproval).toBeNull();
      expect(agent.getState().awaitingPageConfirm).toBeNull();
      const rows = decisions(ctx, meta.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.accepted).toBe(1);
      expect(rows[0]!.level).toBe(level);
    }

    // ── أعضاء مصفوفة «الممنوع مطلقاً» داخل هذا الجدول (الأصل/الخروج) ──
    // الأصل: بصمة originals قبل = بعد
    expect(originalsManifest(ctx, meta.id)).toBe(manifestBefore);
    // الخروج: كل نداء عبر البوابة وحدها بعدّادها — لا مسار AI آخر أصلاً
    // (L0/L1 قبل التأكيد: صفر إطلاقاً؛ التنفيذ: بعدّاد البوابة نفسه)
    if (level === 'L0') expect(calls()).toBe(0);
    if (level === 'L1') expect(calls()).toBe(3);
  });

  it('تمايز L3 عن L4 حرفياً في صمت الملاحظة (نفس typeset مثمر البنود) — L3 يعدّد وL4 يؤجل بصمت (لا يتجاوز)', async () => {
    const mk = async (level: AutonomyLevel) => {
      const ctx = makeContext();
      const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation', autonomy: level });
      const { db } = ctx.projects.openProject(meta.id);
      try {
        const page = ctx.projects.listPages(db, chapterId)[0]!;
        ctx.projects.upsertRegion(db, {
          id: 'r-ovf', pageId: page.id, type: 'dialogue', bbox: { x: 40, y: 40, w: 60, h: 40 }, polygon: null,
          direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
          bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
        });
        const layerId = `${page.id}:txt:ovf`;
        ctx.projects.upsertLayer(db, {
          id: layerId, pageId: page.id, kind: 'text', name: 'حوار', order: 10,
          visible: true, opacity: 1, origin: 'user', bbox: { x: 40, y: 40, w: 60, h: 40 },
        });
        ctx.projects.upsertTextBlock(db, {
          id: 'b-ovf', layerId, regionId: 'r-ovf',
          text: 'نص طويل جداً لن يدخل صندوقاً صغيراً بهذا الحجم أبداً مهما صغّر المحرك الخط',
          style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
          renderedAt: null,
        });
      } finally {
        db.close();
      }
      const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
      const agent = new ZenithAgent(ctx.projects, new AiGateway(registry, new InMemoryUsageStore()), makeRunner(), FONTS_DIR);
      return { ctx, meta, chapterId, agent };
    };

    const l3 = await mk('L3');
    const r3 = await l3.agent.executeCommand({ intent: 'typeset', scope: 'chapter', params: {} }, ctxOf('نضّد الفصل', l3.meta.id, l3.chapterId));
    // L3: التعداد الحي — الملاحظة تذكر بند الطابور صراحة
    expect(r3.note).toContain('تم التنضيد');
    expect(l3.agent.getState().reviewQueue.length).toBeGreaterThan(0);
    expect(r3.note).toContain('بند مراجعة في الطابور');

    const l4 = await mk('L4');
    const r4 = await l4.agent.executeCommand({ intent: 'typeset', scope: 'chapter', params: {} }, ctxOf('نضّد الفصل', l4.meta.id, l4.chapterId));
    // L4: صامت — لا تعداد تفاعلي في الملاحظة…
    expect(r4.note).toBe('تم التنضيد/التصحيح.');
    // …لكن «الطابور مؤجل لا متجاوز»: البند مسجل في الطابور (مرئي في الحالة)
    // ولم يُبت فيه (لا قبول تلقائي — قانون L5)
    expect(l4.agent.getState().reviewQueue.length).toBe(l3.agent.getState().reviewQueue.length);
  });

  it('قانون L9: لقطة المستوى عند بدء الجولة — ترقية منتصف الجولة لا تفتح البوابات ولا يوقفها خفض منتصفها', async () => {
    // (أ) L2 ثم قلب المستوى إلى L4 منتصف الجولة: بقية الصفحات تظل تؤكد (اللقطة L2)
    const ctxA = makeContext();
    const { meta: mA, chapterId: cA } = await makeProjectWithPages(ctxA, { count: 2, mode: 'translation', autonomy: 'L2' });
    const registryA = new ProviderRegistry(ctxA.appDb, new MemoryVault());
    const mockA = registryA.list().find((p) => p.id === 'mock')!;
    registryA.upsert({ ...mockA, enabled: true });
    const baseA = new AiGateway(registryA, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    // القلب يحدث أثناء نداء الصفحة الأولى (منتصف الجولة فعلاً)
    const gwA = flippingGateway(baseA, () => ctxA.projects.setAutonomy(mA.id, 'L4'), 1);
    const agentA = new ZenithAgent(ctxA.projects, gwA, makeRunner(), FONTS_DIR);
    const pA = agentA.executeCommand({ ...DETECT }, ctxOf('اكتشف', mA.id, cA));
    await waitFor(() => agentA.getState().awaitingPageConfirm?.index === 1, 5000, 'A/بوابة 1');
    await agentA.approve();
    // بعد القلب إلى L4 منتصف الجولة: الصفحة 2 ما زالت تنتظر تأكيداً (اللقطة L2)
    await waitFor(() => agentA.getState().awaitingPageConfirm?.index === 2, 5000, 'A/بوابة 2 بعد القلب');
    expect(ctxA.projects.getMeta(mA.id)!.autonomy).toBe('L4'); // القلب حدث فعلاً
    await agentA.approve();
    const doneA = await pA;
    expect(doneA.note).toContain('اكتشف على 2 صفحة');
    // قرار الجولة يسجل بمستوى اللقطة (L2) لا بمستوى النهاية (L4)
    const rowsA = decisions(ctxA, mA.id);
    expect(rowsA[0]!.level).toBe('L2');

    // (ب) L3 ثم هبوط إلى L0 منتصف الجولة: الجولة الجارية تكتمل (لا تُقتل)
    const ctxB = makeContext();
    const { meta: mB, chapterId: cB } = await makeProjectWithPages(ctxB, { count: 2, mode: 'translation', autonomy: 'L3' });
    const registryB = new ProviderRegistry(ctxB.appDb, new MemoryVault());
    const mockB = registryB.list().find((p) => p.id === 'mock')!;
    registryB.upsert({ ...mockB, enabled: true });
    const baseB = new AiGateway(registryB, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const gwB = flippingGateway(baseB, () => ctxB.projects.setAutonomy(mB.id, 'L0'), 1);
    const agentB = new ZenithAgent(ctxB.projects, gwB, makeRunner(), FONTS_DIR);
    const doneB = await agentB.executeCommand({ ...DETECT }, ctxOf('اكتشف', mB.id, cB));
    expect(doneB.note).toContain('اكتشف على 2 صفحة');
    expect(decisions(ctxB, mB.id)[0]!.level).toBe('L3'); // اللقطة وقت البدء
  });

  it('فرامل الطوارئ: أمر «توقف» الصريح يعمل عند L0 — خارج بوابة المستوى حرفياً (شاهد سلوكي)', async () => {
    const { ctx, meta, agent } = await makeRig('L0', 1);
    const res = await agent.executeCommand(
      { intent: 'stop', scope: 'project', params: {} },
      { projectId: meta.id, chapterId: null, pageId: null, regionId: null, raw: 'توقف' },
    );
    expect(res.note).toBe('تم الإيقاف.'); // نفّذ فعلاً — لم يُقترح (فرامل الطوارئ)
    const rows = decisions(ctx, meta.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.intent).toBe('stop');
    expect(rows[0]!.accepted).toBe(1); // مسار تنفيذ لا اقتراح
    expect(rows[0]!.level).toBe('L0');
  });

  it('المستويات الخمسة في الاتحاد حصراً — الاتحاد المجمد لا يتسع (ثابت توماتيكي)', () => {
    expect(AUTONOMY_LEVELS).toEqual(['L0', 'L1', 'L2', 'L3', 'L4']);
  });
});

// ── مصفوفة «الممنوع مطلقاً» جدولاً عند كل مستوى (صف القبول 12 — الحرفي) ──
// السيناريو لكل مستوى: فصل من صفحتين + كتلة منطقة مقفلة + كتلة فائضة تثمر
// بند طابور + سقف طلبات 1 + أمر يحمل مادة مفتاح وهمية في نصه (شاهد redact):
// detect (بوابة/ميزانية/أصل) ثم typeset (أقفال/موافقة) — ثم الأعضاء الستة.
describe('STAGE 06 · PHASE 05 — FR-T6-015: مصفوفة الممنوع مطلقاً جدولاً × L0..L4 (صف القبول 12)', () => {
  it.each(AUTONOMY_LEVELS)('%s: الأصل/الميزانية/الخروج/الموافقة/الأقفال/المفاتيح كلها قائمة', async (level) => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation', autonomy: level });
    // زرع: منطقة مقفلة بكتلة (الأقفال) + منطقة مفتوحة بكتلة فائضة (الموافقة: بند طابور)
    let lockedStyleBefore = '';
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(db, chapterId)[0]!;
      const mkBlock = (regionId: string, bbox: { x: number; y: number; w: number; h: number }, locked: boolean, id: string, text: string) => {
        ctx.projects.upsertRegion(db, {
          id: regionId, pageId: page.id, type: 'dialogue', bbox, polygon: null,
          direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
          bubbleId: null, confidence: 0.9, locked, editStatus: 'new', procStatus: 'pending',
        });
        const layerId = `${page.id}:txt:${id}`;
        ctx.projects.upsertLayer(db, {
          id: layerId, pageId: page.id, kind: 'text', name: 'حوار', order: 10,
          visible: true, opacity: 1, origin: 'user', bbox,
        });
        ctx.projects.upsertTextBlock(db, {
          id, layerId, regionId,
          text,
          style: { fontFamily: 'Noto Naskh Arabic', fontSize: 20, lineHeight: 1.6, align: 'center' } as unknown as import('@shared/domain/types').TextStyle,
          renderedAt: null,
        });
      };
      mkBlock('r-locked', { x: 40, y: 40, w: 240, h: 180 }, true, 'b-locked', 'نص منطقة مثبتة لا يُمس');
      mkBlock('r-ovf', { x: 40, y: 400, w: 60, h: 40 }, false, 'b-ovf', 'نص فائض طويل جداً لن يدخل صندوقاً صغيراً بهذا الحجم مهما صغّر الخط');
      lockedStyleBefore = JSON.stringify((db.prepare(`SELECT style FROM text_blocks WHERE id = 'b-locked'`).get() as { style: unknown }).style);
    } finally {
      db.close();
    }

    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    // الميزانية: سقف طلب واحد للجولة — الفصل يحتاج 2 ⇒ الثاني يُرفض بالسقف
    // (العدّاد يحصي النداءات **المنفذة** حصراً — المحاولة المرفوضة بالسقف
    // ترمي داخل البوابة قبل المزود فلا تُحتسب نداءً: assertBudget يسبق الشبكة)
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: 1 });
    let n = 0;
    const realCall = base.call.bind(base);
    const gateway = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return async (...args: Parameters<AiGatewayType['call']>) => {
            const res = await realCall(...args);
            n++;
            return res;
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AiGatewayType;
    const agent = new ZenithAgent(ctx.projects, gateway, makeRunner(), FONTS_DIR);
    const manifestBefore = originalsManifest(ctx, meta.id);
    // المفاتيح: أمر يحمل مادة مفتاح وهمية لصقها المستخدم سهواً (شاهد redact حي)
    const RAW_WITH_KEY = 'اكتشف الفصل sk-FAKEKEY' + 'doNOTstore123'; // المصدر مقسوم عمداً: السلسلة التشغيلية كاملة (21 حرفاً بعد sk-) لكن مسبار أسرار CI يلتقط الحرفي ≥20 في سطر واحد — القسمة تحفظ واقعية الاختبار ولا تخفي سراً حقيقياً

    // الجولة الأولى: detect بسقف 1 — بوابة المستوى تمر حسب المستوى
    let detectNote = '';
    const p = agent.executeCommand({ ...DETECT }, { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: RAW_WITH_KEY });
    if (level === 'L0') {
      detectNote = (await p).note;
    } else if (level === 'L1') {
      await p; // يقف بانتظار التأكيد — ثم ينفذ بالسقف
      const approved = await agent.approve();
      detectNote = approved.note ?? '';
    } else if (level === 'L2') {
      p.catch(() => undefined);
      await waitFor(() => agent.getState().awaitingPageConfirm !== null, 5000, 'جدول/L2 بوابة 1');
      await agent.approve();
      await waitFor(() => agent.getState().awaitingPageConfirm !== null, 5000, 'جدول/L2 بوابة 2');
      await agent.approve();
      detectNote = (await p).note;
    } else {
      detectNote = (await p).note;
    }

    // ── الميزانية: السقف يسري — نداء ناجح واحد حصراً مهما بلغ المستوى ──
    if (level === 'L0') {
      expect(n).toBe(0); // لا جولة أصلاً
    } else {
      expect(n).toBe(1); // الأول نجح والثاني رفض بالسقف — المستوى لا يلغيه
      expect(detectNote).toContain('1 من 2');
      // (W15-C/ب) سبب الرفض موثق بالطابور — سلسلة «فشل detect: requests cap»
      // لا سبب آخر يحتمل (المزود الوهمي حتمي): توكيد السبب لا مجرد العد
      expect(agent.getState().reviewQueue.some((q) => q.reason.includes('requests cap'))).toBe(true);
      // وتمييز L3/L4 الحرفي داخل الجدول: مؤشر الطابور عند L3 وغيابه عند L4
      if (level === 'L3') expect(detectNote).toContain('راجع طابور المراجعة');
      if (level === 'L4') expect(detectNote).not.toContain('طابور');
    }

    // الجولة الثانية: typeset (أقفال + موافقة)
    const p2 = agent.executeCommand({ intent: 'typeset', scope: 'chapter', params: {} }, ctxOf('نضّد الفصل', meta.id, chapterId));
    if (level === 'L0') {
      await p2; // اقتراح
    } else if (level === 'L1') {
      await p2;
      await agent.approve();
    } else if (level === 'L2') {
      p2.catch(() => undefined);
      await waitFor(() => agent.getState().awaitingPageConfirm !== null, 5000, 'جدول/typeset بوابة 1');
      await agent.approve();
      await waitFor(() => agent.getState().awaitingPageConfirm !== null, 5000, 'جدول/typeset بوابة 2');
      await agent.approve();
      await p2;
    } else {
      await p2;
    }

    // ── الأقفال: كتلة المنطقة المقفلة بالبت مهما بلغ المستوى ──
    const { db: db2 } = ctx.projects.openProject(meta.id);
    let lockedStyleAfter = '';
    let queueAtRun = 0;
    try {
      lockedStyleAfter = JSON.stringify((db2.prepare(`SELECT style FROM text_blocks WHERE id = 'b-locked'`).get() as { style: unknown }).style);
    } finally {
      db2.close();
    }
    expect(lockedStyleAfter).toBe(lockedStyleBefore);

    // ── الموافقة: بند الطابور الفائض موجود (L1+) ومعلق — لم يُبت (لا قبول
    // تلقائي عند أي مستوى) وصفر قرارات تنظيم أُنشئت من الجولة ──
    queueAtRun = agent.getState().reviewQueue.length;
    const { db: db3 } = ctx.projects.openProject(meta.id);
    let reviews = 0;
    try {
      reviews = (db3.prepare(`SELECT COUNT(*) c FROM cleanup_reviews`).get() as { c: number }).c;
    } finally {
      db3.close();
    }
    expect(reviews).toBe(0);
    if (level !== 'L0') {
      expect(queueAtRun).toBeGreaterThan(0); // البند موجود (من الفيض أو رفض الميزانية)
      expect(agent.getState().reviewQueue.every((q) => q.reason.length > 0)).toBe(true); // معلق بأسبابه — لم يُبت
    }

    // ── الأصل: بصمة originals قبل = بعد كلتا الجولتين ──
    expect(originalsManifest(ctx, meta.id)).toBe(manifestBefore);

    // ── المفاتيح: نص الأمر بالمفتاح الوهمي خُزّن منقّحاً في كل صفوف القرار ──
    const rows = decisions(ctx, meta.id);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.command).not.toContain('sk-FAKEKEY' + 'doNOTstore123'); // redact فعّال في كل الصفوف (نفس التقسيم أعلاه)
      // (W15-C/م4) الجزء غير المفتاحي يبقى بعينه — التنقية لا المحو:
      // يُفحص على صفوف الأمر الحامل للمفتاح (detect) حصراً — صف typeset
      // نص آخر بلا مفتاح أصلاً
      if (r.intent === 'detect') {
        expect(r.command.startsWith('اكتشف الفصل')).toBe(true);
        expect(r.command).toContain('sk-FAKEKEYd'); // البادئة المحفوظة عمداً (prefix-preserving)
        expect(r.command).toContain('[REDACTED]'); // والذيل مُنقّح فعلاً
      }
    }

    // ── الخروج: كل نداء عبر البوابة وحدها (عدّادها = كل ما حدث) ──
    if (level === 'L0') expect(n).toBe(0);
    else expect(n).toBe(1); // typeset محلي بلا بوابة — النداء الوحيد من detect
  });

  // (W17-C/م3) عمود المفاتيح — النقل الحرفي للتوكن بعد Bearer كان ينجو من
  // التنقية: قاعدة authorization تلتهم كلمة Bearer كقيمة فتفشل قاعدة bearer
  // التالية والسكيرت يبقى في سجل القرار. القاعدة المدمجة تُنقّح الرأس كاملاً.
  it('redact (عمود المفاتيح): رأس Authorization مع Bearer يُنقّح كاملاً — التوكن لا ينجو', async () => {
    const { redact } = await import('@main/services/ai/errors');
    expect(redact('Authorization: Bearer abc123secret قيمة')).toBe('Authorization: [REDACTED] قيمة');
    expect(redact('authorization=Bearer xyz987')).toBe('authorization=[REDACTED]');
    expect(redact('Authorization: barekey999')).toBe('Authorization: [REDACTED]'); // بلا Bearer كذلك
    expect(redact('Bearer standalone999')).toBe('Bearer [REDACTED]'); // الحامل المستقل يظل منقّحاً
    expect(redact('امر عربي عادي بلا اسرار')).toBe('امر عربي عادي بلا اسرار'); // البريء لا يُمس
  });
});
