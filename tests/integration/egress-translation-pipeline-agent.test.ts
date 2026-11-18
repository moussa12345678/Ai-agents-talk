// STAGE 06 · PHASE 02 · FR-T6-005 (S5-002 · D9-ب) — انحدار أمني: مسار الوكيل (agent)
// ============================================================================
// نفس مرآة egress-anchor-escape لكن الدافع ZenithAgent بنيّة detect — الموقع
// الرابع من المواقع الخمسة (zenithAgent.ts:179 القديم). ملاحظات السلوك الموثق:
// withRetry يبتلئ غير القابل لإعادة المحاولة في طابور المراجعة (لا يرفض الوعد) —
// فالشاهد الصادق: failedOps + بند reviewQueue يحمل EGRESS_CONTAINMENT + صفر شبكة.
// نزاهة المسار: runner صارم يفشل الاختبار لو لمسه الوكيل — نيّة detect لا تحتاجه.
// الضابط الإيجابي: الصفحة الصادقة تعبر القارئ المحتوى والبايتات تبلغ المزود
// الحقيقي الشكل (data URL في جسم النداء) — دليل أن الحارس لا يرفض فارغاً.
// ============================================================================
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { copyFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isAbsolute, join, relative } from 'node:path';
import { ZenithAgent, type PipelineRunner } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, type TestContext } from '../helpers/context';

/** جذور الاختبارات للتنظيف النهائي (V02-3/م5) — لا مخلفات في tmp بعد الملف */
const ROOTS: string[] = [];

function sha256File(p: string): string {
  return createHash('sha256').update(readFileSync(p)).digest('hex');
}

/** عدّاد fetch مع رد كشف سعيد (منطقة واحدة لكل نداء) */
function stubFetch(): { fn: ReturnType<typeof vi.fn> } {
  const fn = vi.fn(async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content:
                '{"regions":[{"type":"dialogue","x":8,"y":6,"w":32,"h":11,"confidence":0.9,"language":"ja","orientation":"vertical"}]}',
            },
            finish_reason: 'stop',
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  );
  vi.stubGlobal('fetch', fn);
  return { fn };
}

/** نزاهة المسار: نيّة detect لا تستعمل الـrunner — أي لمسة له = فشل صريح */
function strictRunner(): PipelineRunner {
  const boom = () => {
    throw new Error('RUNNER_MUST_NOT_BE_USED_BY_DETECT');
  };
  return { run: boom, control: boom } as unknown as PipelineRunner;
}

interface AgentRig {
  ctx: TestContext;
  meta: { id: string; dirPath: string };
  chapterId: string;
  agent: ZenithAgent;
  usage: InMemoryUsageStore;
  pages: { id: string; originalPath: string }[];
}

async function makeAgentRig(count = 1): Promise<AgentRig> {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count, mode: 'translation' });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  registry.upsert({
    id: 'egress-oa',
    label: 'خارج-الجذر (اختبار)',
    kind: 'openai-compat',
    capabilities: ['detection'],
    production: true,
    enabled: true,
    baseUrl: 'https://fake.test/v1',
    model: 'm',
  });
  await registry.setKey('egress-oa', 'sk-test-egress');
  const usage = new InMemoryUsageStore();
  const gateway = new AiGateway(registry, usage, {
    timeoutMs: 5000,
    maxAttempts: 1,
    budgetUsd: null,
    maxRequestsPerRun: null,
    // STAGE 06 · PHASE 06 (FR-T6-016 — أرضية تتحرك بقانون): مزود حقيقي الشكل
    // + نداء كشف فصلي ⇒ السقف الفصلي null يرفض احترازياً قبل الشبكة؛ سقف
    // صريح سخي هنا كي يبقى شاهد هذا الملف على ما صنعه أصلاً (احتواء egress)
    chapterBudgetUsd: 100,
  });
  const agent = new ZenithAgent(
    ctx.projects,
    gateway,
    strictRunner(),
    join(process.cwd(), 'resources', 'fonts'),
  );
  const { db } = ctx.projects.openProject(meta.id);
  let pages: { id: string; originalPath: string }[];
  try {
    pages = ctx.projects.listPages(db, chapterId) as unknown as { id: string; originalPath: string }[];
  } finally {
    db.close();
  }
  ROOTS.push(ctx.root);
  return { ctx, meta: meta as unknown as { id: string; dirPath: string }, chapterId, agent, usage, pages };
}

function poisonOriginalPath(ctx: TestContext, projectId: string, pageId: string, newPath: string): string {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const row = db.prepare(`SELECT original_path AS p FROM pages WHERE id = ?`).get(pageId) as { p: string };
    db.prepare(`UPDATE pages SET original_path = ? WHERE id = ?`).run(newPath, pageId);
    return row.p;
  } finally {
    db.close();
  }
}

function detect(rig: AgentRig): Promise<{ note: string }> {
  return rig.agent.executeCommand(
    { intent: 'detect', scope: 'chapter', params: {} },
    { projectId: rig.meta.id, chapterId: rig.chapterId, pageId: null, regionId: null, raw: 'اكتشف النصوص' },
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(() => {
  for (const r of ROOTS) rmSync(r, { recursive: true, force: true }); // (V02-3/م5)
});

describe('egress-translation-pipeline-agent — FR-T6-005 · S5-002 · D9-ب', () => {
  it(
    'agent-egress-outside-root: نسخة خارج الجذر بنفس sha256 ⇒ فشل موثق في طابور المراجعة وصفر شبكة وصفر صفوف استخدام',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeAgentRig(1);
      const page = rig.pages[0]!;
      const outside = join(rig.ctx.root, '..', `zenith-agent-egress-${process.pid}-${Date.now().toString(36)}.png`);
      copyFileSync(page.originalPath, outside);
      const outsideShaBefore = sha256File(outside);
      const honest = poisonOriginalPath(rig.ctx, rig.meta.id, page.id, outside);
      try {
        await detect(rig);
        // withRetry يبتلئ غير القابل لإعادة المحاولة — الشاهد الصادق هو الحالة والطابور
        const state = rig.agent.getState();
        expect(state.failedOps).toBe(1);
        expect(state.reviewQueue.some((q) => /EGRESS_CONTAINMENT/.test(q.reason))).toBe(true);
        expect(fn).not.toHaveBeenCalled(); // صفر شبكة
        expect(rig.usage.rows.length).toBe(0); // الرفض قبل البوابة
        expect(sha256File(outside)).toBe(outsideShaBefore); // لم يُمس
        // لا مناطق مكتشفة للصفحة المسمومة
        const { db } = rig.ctx.projects.openProject(rig.meta.id);
        try {
          expect(rig.ctx.projects.getRegions(db, page.id).length).toBe(0);
        } finally {
          db.close();
        }
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
        rmSync(outside, { force: true }); // (V02-3/م5) لا مخلفات خارج الجذر
      }
    },
    90000,
  );

  it(
    'agent-egress-symlink: رابط رمزي داخل الجذر يشير خارجه ⇒ نفس الرفض في الطابور',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeAgentRig(1);
      const page = rig.pages[0]!;
      const outside = join(rig.ctx.root, '..', `zenith-agent-link-${process.pid}-${Date.now().toString(36)}.png`);
      copyFileSync(page.originalPath, outside);
      const link = join(rig.meta.dirPath, `leak-${Date.now().toString(36)}.png`);
      symlinkSync(outside, link);
      const honest = poisonOriginalPath(rig.ctx, rig.meta.id, page.id, link);
      try {
        await detect(rig);
        const state = rig.agent.getState();
        expect(state.failedOps).toBe(1);
        expect(state.reviewQueue.some((q) => /EGRESS_CONTAINMENT/.test(q.reason))).toBe(true);
        expect(fn).not.toHaveBeenCalled();
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
        rmSync(outside, { force: true }); // (V02-3/م5) لا مخلفات خارج الجذر
        if (typeof link === 'string') rmSync(link, { force: true });
      }
    },
    90000,
  );

  it(
    'agent-egress-relative: مسار نسبي هارب ⇒ تطبيع ضد الجذر ثم الرفض (لا قراءة نسبية إلى CWD)',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeAgentRig(1);
      const page = rig.pages[0]!;
      const honest = poisonOriginalPath(
        rig.ctx,
        rig.meta.id,
        page.id,
        `../../../../zenith-agent-rel-${process.pid}-${Date.now().toString(36)}.png`,
      );
      try {
        await detect(rig);
        const state = rig.agent.getState();
        expect(state.failedOps).toBe(1);
        expect(state.reviewQueue.some((q) => /EGRESS_CONTAINMENT/.test(q.reason))).toBe(true);
        expect(fn).not.toHaveBeenCalled();
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
      }
    },
    90000,
  );

  it(
    'agent-egress-missing-file: ملف مفقود داخل الجذر ⇒ FILE_READ_FAILED في الطابور — متمايز عن الرفض الأمني',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeAgentRig(1);
      const page = rig.pages[0]!;
      const honest = poisonOriginalPath(
        rig.ctx,
        rig.meta.id,
        page.id,
        join(rig.meta.dirPath, `nope-agent-missing-${Date.now().toString(36)}.png`),
      );
      try {
        await detect(rig);
        const state = rig.agent.getState();
        expect(state.failedOps).toBe(1);
        expect(state.reviewQueue.some((q) => /FILE_READ_FAILED/.test(q.reason))).toBe(true);
        expect(state.reviewQueue.some((q) => /EGRESS_CONTAINMENT/.test(q.reason))).toBe(false);
        expect(fn).not.toHaveBeenCalled();
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
      }
    },
    90000,
  );

  it(
    'agent-egress-relative-inside-root: نسبي صادق يحل داخل الجذر ⇒ نجاح كامل — طفرات انزياح CWD تُسقط هذا المجس (V02-3/م1)',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeAgentRig(1);
      const page = rig.pages[0]!;
      // نسبي ضد الجذر إلى الملف الصادق نفسه — القارئ يطبّعه join(projectRoot, rel)؛
      // طفرة resolve(ref.path) (حل ضد CWD) تفشل هنا بـFILE_READ_FAILED فتُقبض
      const rel = relative(rig.meta.dirPath, page.originalPath);
      expect(isAbsolute(rel)).toBe(false); // فعلاً نسبي
      const honest = poisonOriginalPath(rig.ctx, rig.meta.id, page.id, rel);
      try {
        await detect(rig);
        const state = rig.agent.getState();
        expect(state.failedOps).toBe(0);
        expect(state.detectedRegions).toBe(1);
        expect(fn).toHaveBeenCalledTimes(1); // البايتات عبرت عبر التطبيع ضد الجذر
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
      }
    },
    90000,
  );

  it(
    'agent-egress-honest-path: الصفحة الصادقة تعبر القارئ المحتوى والبايتات تبلغ المزود الحقيقي الشكل (ضابط ضد الرفض الفارغ)',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeAgentRig(2);
      await detect(rig);
      // البايتات عبرت القارئ المحتوى إلى المزود الحقيقي الشكل
      expect(fn).toHaveBeenCalledTimes(2); // صفحة × 2
      const firstCall = fn.mock.calls[0] as unknown[];
      const body = JSON.parse((firstCall[1] as { body: string }).body) as {
        messages: { content: unknown }[];
      };
      const user = body.messages[1]!.content as { type: string; image_url: { url: string } }[];
      expect(user[1]!.image_url.url.startsWith('data:image/png;base64,')).toBe(true); // bytes لا مسار
      // المناطق خُزنت فعلاً (رد الكشف السعيد: منطقة واحدة لكل صفحة)
      const state = rig.agent.getState();
      expect(state.detectedRegions).toBe(2);
      expect(state.failedOps).toBe(0);
      expect(state.reviewQueue.length).toBe(0);
      const { db } = rig.ctx.projects.openProject(rig.meta.id);
      try {
        for (const p of rig.pages) {
          expect(rig.ctx.projects.getRegions(db, p.id).length).toBe(1);
        }
      } finally {
        db.close();
      }
      expect(rig.usage.rows.length).toBe(2); // الاستخدام مسجل — المسار بلغ البوابة
    },
    90000,
  );
});
