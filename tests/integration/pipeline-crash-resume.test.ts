// STAGE 06 · PHASE 03 — FR-T6-002 (الاستئناف بعد الانهيار): عملية ابنة حقيقية
// تشغّل أنبوب الترجمة (المحركات الحقيقية عبر vite-SSR — سابقة cleaning-crash-recovery
// حرفياً) ثم تُقتل SIGKILL بلا close/checkpoint وسط ترجمة الصفحة الثالثة. بعدها:
// (1) المسح الإقلاعي يعلّم المهمة running ⇒ interrupted مع حدث job-interrupted،
// (2) الاستئناف (تشغيلة جديدة على الفصل) يكمّل بصفر ازدواج — ocr/translations/
//     story_context لا تتضاعف — واكتمال التصدير، والأصول بالبايت لم تُمس.
// صفر شبكة: خناق fetch في الأم والابنة (mock فقط).
import { describe, expect, it, beforeAll, afterAll, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

const REPO_ROOT = process.cwd();

function sha256(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

// كاتب الانهيار: CJS ساذج يحمّل محرك الأنبوب TS عبر خادم vite SSR مؤقت بمرادفات
// المستودع (لا بناء ولا لمس src ولا شبكة) — مرآة CRASH_RUNNER في
// cleaning-crash-recovery.test.ts:254-327. الزناد: أول نداء ترجمة لمقاطع صفحة
// الانهيار ⇒ كتابة ملف الجاهزية ثم قتل حقيقي فوري بلا أي close.
const CRASH_RUNNER = `const path = require('node:path');
const fs = require('node:fs');
const argv = process.argv.slice(2);
const appDbFile = argv[0];
const projectsRoot = argv[1];
const projectId = argv[2];
const chapterId = argv[3];
const crashPageId = argv[4];
const readyFile = argv[5];
const repoRoot = argv[6];
globalThis.fetch = function () {
  throw new Error('ZERO-NETWORK: crash recovery never hits real network');
};
async function main() {
  const Database = require('better-sqlite3');
  const appDb = new Database(appDbFile);
  const { createServer } = require('vite');
  const server = await createServer({
    configFile: false,
    root: repoRoot,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    resolve: {
      alias: {
        '@shared': path.join(repoRoot, 'src', 'shared'),
        '@main': path.join(repoRoot, 'src', 'main'),
        '@renderer': path.join(repoRoot, 'src', 'renderer'),
      },
    },
  });
  const PS = await server.ssrLoadModule('/src/main/services/projects/projectService.ts');
  const PR = await server.ssrLoadModule('/src/main/services/ai/providerRegistry.ts');
  const SV = await server.ssrLoadModule('/src/main/services/ai/secureStore.ts');
  const GW = await server.ssrLoadModule('/src/main/services/ai/gateway.ts');
  const SH = await server.ssrLoadModule('/src/main/services/typesetting/shaping.ts');
  const RT = await server.ssrLoadModule('/src/main/services/pipeline/runtime.ts');
  const projects = new PS.ProjectService(appDb, projectsRoot);
  const registry = new PR.ProviderRegistry(appDb, new SV.MemoryVault());
  const mock = registry.list().find(function (p) { return p.id === 'mock'; });
  registry.upsert(Object.assign({}, mock, { enabled: true }));
  const base = new GW.AiGateway(registry, new GW.InMemoryUsageStore(), {
    timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
  });
  var crashGateway = new Proxy(base, {
    get: function (target, prop, receiver) {
      if (prop === 'call') {
        return async function () {
          var args = Array.prototype.slice.call(arguments);
          var capability = args[0];
          var payload = args[1] || {};
          if (capability === 'translation' && Array.isArray(payload.segments)
              && payload.segments.some(function (s) {
                return String(s.regionId).indexOf(crashPageId + ':') === 0;
              })) {
            fs.writeFileSync(readyFile, 'COMMITTED');
            process.kill(process.pid, 'SIGKILL');
          }
          return target.call.apply(target, args);
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  });
  const fontsDir = path.join(repoRoot, 'resources', 'fonts');
  const shaper = await SH.ShapingService.create(path.join(fontsDir, 'NotoNaskhArabic-VF.ttf'));
  const runtime = new RT.PipelineRuntime({
    projects: projects, gateway: crashGateway, shaper: shaper, fontsDir: fontsDir,
  });
  await runtime.run({
    projectId: projectId, chapterId: chapterId, pageIds: null,
    pipeline: 'translation',
    options: { runCleanup: false, runQc: false, exportFormat: 'png' },
  });
  fs.writeFileSync(readyFile, 'NOT_CRASHED_RUN_COMPLETED');
}
main().catch(function (e) {
  try { fs.writeFileSync(readyFile, 'ERROR:' + String((e && e.message) || e)); } catch (e2) {}
  process.exit(4);
});
`;

describe('STAGE 06 · PHASE 03 — FR-T6-002: انهيار-استئناف الأنبوب (مصفوفة القبول 7)', () => {
  let fetchCalls = 0;

  beforeAll(() => {
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: crash recovery never hits real network');
    });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('SIGKILL وسط ترجمة الصفحة 3 من 4 ⇒ مسح إقلاعي interrupted + استئناف بصفر ازدواج + اكتمال التصدير', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 4, mode: 'translation' });

    // جرد ما قبل الانهيار: الصفحات + بصمات الأصول (L2)
    let pages: { id: string; order: number; originalPath: string }[];
    {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        pages = ctx.projects.listPages(db, chapterId).map((p) => ({ id: p.id, order: p.order, originalPath: p.originalPath }));
      } finally {
        db.close();
      }
    }
    expect(pages.length).toBe(4);
    const crashPageId = pages[2]!.id; // الانهيار وسط ترجمة الصفحة الثالثة
    const hashesBefore = pages.map((p) => sha256(p.originalPath));

    const appDbFile = join(ctx.root, 'app.db');
    const projectsRoot = join(ctx.root, 'projects');
    const dbFile = join(meta.dirPath, 'zenith.db');
    const scriptFile = join(ctx.root, 'crash-pipeline-runner.cjs');
    const readyFile = join(ctx.root, 'crash-pipeline-ready.txt');
    writeFileSync(scriptFile, CRASH_RUNNER, 'utf8');

    const res = spawnSync(
      process.execPath,
      [scriptFile, appDbFile, projectsRoot, meta.id, chapterId, crashPageId, readyFile, REPO_ROOT],
      {
        env: { ...process.env, NODE_PATH: join(REPO_ROOT, 'node_modules') },
        encoding: 'utf8',
        timeout: 90000,
      },
    );

    // الانهيار حقيقي (واعٍ بالمنصة — درس NEW-22-WIN-01/ADR-0024): لو خرجت نظيفة
    // لتولى close عمل checkpoint ولصار القياس قياس close لا قياس crash-recovery
    const hardKilled =
      process.platform === 'win32'
        ? res.signal === null && res.status !== 0 && res.status !== null
        : res.signal === 'SIGKILL';
    expect(hardKilled, `crash-runner stderr: ${res.stderr} status=${res.status}`).toBe(true);
    expect(readFileSync(readyFile, 'utf8')).toBe('COMMITTED'); // بلغ نقطة الانهيار المقصودة
    expect(existsSync(`${dbFile}-wal`)).toBe(true); // التزامات الابنة تسكن WAL

    // الحالة قبل المسح: مهمة running متقادمة + عمل جزئي ملتزم على القرص
    // (الكشف/OCR لكل الصفحات + ترجمة الصفحتين الأولى والثانية + سياق لكل صفحة)
    let crashedJobId = '';
    {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        const jobs = ctx.projects.listJobs(meta.id);
        expect(jobs.length).toBe(1);
        crashedJobId = jobs[0]!.id;
        expect(jobs[0]!.status).toBe('running');
        expect(jobs[0]!.endedAt).toBeNull();
        expect((db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as { c: number }).c).toBe(12); // 3 × 4
        expect((db.prepare(`SELECT COUNT(*) c FROM translations`).get() as { c: number }).c).toBe(6); // 3 × 2
        expect((db.prepare(`SELECT COUNT(*) c FROM story_context`).get() as { c: number }).c).toBe(4);
        expect(existsSync(join(meta.dirPath, 'work', 'export', '0001.png'))).toBe(false); // export لم يبلغ بعد
      } finally {
        db.close();
      }
    }

    // (1) المسح الإقلاعي (S6-J): running ⇒ interrupted + حدث توثيق بالحالة السابقة
    const swept = ctx.projects.sweepInterruptedJobs();
    expect(swept).toBe(1);
    expect(ctx.projects.sweepInterruptedJobs()).toBe(0); // idempotent — لا أحداث مكررة
    {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        const jobs = ctx.projects.listJobs(meta.id);
        expect(jobs.find((j) => j.id === crashedJobId)!.status).toBe('interrupted');
        const ev = db.prepare(`SELECT kind, data FROM job_events WHERE kind = 'job-interrupted'`).all() as { kind: string; data: string }[];
        expect(ev.length).toBe(1);
        const d = JSON.parse(ev[0]!.data) as { reason: string; previousStatus: string };
        expect(d.reason).toBe('boot-sweep');
        expect(d.previousStatus).toBe('running');
      } finally {
        db.close();
      }
    }

    // (2) الاستئناف: تشغيلة جديدة على الفصل كله — المكتمل لا يُعاد (هنا لا مصدَّر
    // بعد: الانهيار وقع قبل export) وidempotency الخطوات يمنع ازدواج الجزئي
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!; // الابنة فعّلته في app.db
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000,
      maxAttempts: 1,
      budgetUsd: null,
      maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    const events: string[] = [];
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
      onEvent: (_job, kind) => events.push(kind),
    });

    const job = await runtime.run({
      projectId: meta.id,
      chapterId,
      pageIds: null,
      pipeline: 'translation',
      options: { runCleanup: false, runQc: false, exportFormat: 'png' },
    });

    expect(job.status).toBe('completed');
    expect(job.error).toBeNull();
    expect(events[events.length - 1]).toBe('job-completed');
    expect(events).not.toContain('page-failed');

    const { db } = ctx.projects.openProject(meta.id);
    try {
      // صفر ازدواج — الأرقام الحاسمة: 12 لا 24 للـOCR، 12 لا 18 للترجمات، 4 لا 8 للسياق
      expect((db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as { c: number }).c).toBe(12);
      expect((db.prepare(`SELECT COUNT(*) c FROM translations`).get() as { c: number }).c).toBe(12);
      expect((db.prepare(`SELECT COUNT(*) c FROM story_context`).get() as { c: number }).c).toBe(4);
      // اكتمال التصدير: الصفحات الأربع كلها
      const after = ctx.projects.listPages(db, chapterId);
      expect(after.every((p) => p.status === 'exported')).toBe(true);
      for (let i = 1; i <= 4; i++) {
        expect(existsSync(join(meta.dirPath, 'work', 'export', `${String(i).padStart(4, '0')}.png`))).toBe(true);
      }
      // التاريخ أمين: المنهارة بقيت interrupted والجديدة مكتملة (سجلّان لا طمس)
      const jobs = ctx.projects.listJobs(meta.id);
      expect(jobs.find((j) => j.id === crashedJobId)!.status).toBe('interrupted');
      expect(jobs.find((j) => j.id === job.id)!.status).toBe('completed');
    } finally {
      db.close();
    }

    // L2: الأصول بالبايت لم تُمس — قبل الانهيار وبعده وبعد الاستئناف
    pages.forEach((p, i) => expect(sha256(p.originalPath)).toBe(hashesBefore[i]));
    // صفر شبكة في الأم أيضاً (المزود وهمي — الخناق لم يُلمس)
    expect(fetchCalls).toBe(0);
  }, 120000);

  it('المسح الإقلاعي لكل الحالات الحية (paused/awaiting-user/queued — نص التجميد والتوسيع الموثق) + دبوس توصيل ipc (V03-2/م1)', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });

    // زرع أربع مهام: ثلاث حية متقادمة بحالات مختلفة + مكتملة قديمة لا تُمس
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const tx = (db as import('better-sqlite3').Database).transaction(() => {
        const now = new Date().toISOString();
        for (const [id, status] of [
          ['j_paused', 'paused'],
          ['j_await', 'awaiting-user'],
          ['j_queued', 'queued'],
          ['j_done', 'completed'],
        ] as const) {
          db.prepare(
            `INSERT INTO jobs (id, chapter_id, page_ids, pipeline, mode, status, steps, current_step, current_page_id, progress, error, started_at, ended_at)
             VALUES (?, NULL, '[]', 'translation', 'translation', ?, '[]', NULL, NULL, '{"done":0,"total":0}', NULL, ?, NULL)`,
          ).run(id, status, now);
        }
      });
      tx();
    } finally {
      db.close();
    }

    // دبوس التوصيل (V03-2/م1 — نمط presence-pin المستودع: width-at-y-engine): حذف
    // النداء من منشئ ZenithBackend يُبقي الخدمة مختبرة لكن الإقلاع أعمى — الدبوس
    // يصطاده فوراً. قراءة مصدر فقط — لا استيراد إلكترون
    const ipcSrc = readFileSync(join(REPO_ROOT, 'src', 'main', 'ipc.ts'), 'utf8');
    expect(ipcSrc).toContain('this.projects.sweepInterruptedJobs();');

    // المسح: الثلاث الحية ⇒ interrupted بحدث لكل منها يحمل حالتها السابقة
    const swept = ctx.projects.sweepInterruptedJobs();
    expect(swept).toBe(3);
    expect(ctx.projects.sweepInterruptedJobs()).toBe(0); // idempotent

    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      for (const id of ['j_paused', 'j_await', 'j_queued']) {
        const row = db2.prepare(`SELECT status AS s, ended_at AS e FROM jobs WHERE id = ?`).get(id) as { s: string; e: string };
        expect(row.s).toBe('interrupted');
        expect(row.e).toBeTruthy();
      }
      // المكتملة القديمة لم تُمس
      const done = db2.prepare(`SELECT status AS s, ended_at AS e FROM jobs WHERE id = 'j_done'`).get() as { s: string; e: string | null };
      expect(done.s).toBe('completed');
      expect(done.e).toBeNull();
      // الأحداث: ثلاثة job-interrupted بحالات سابقة صحيحة (L8) + ربط كل حدث بمهمته
      // + نص الخطأ الموثق (W4-B/مد)
      const ev = db2
        .prepare(`SELECT job_id, data FROM job_events WHERE kind = 'job-interrupted'`)
        .all() as { job_id: string; data: string }[];
      expect(ev.length).toBe(3);
      const prevs = ev
        .map((e) => (JSON.parse(e.data) as { reason: string; previousStatus: string }).previousStatus)
        .sort();
      expect(prevs).toEqual(['awaiting-user', 'paused', 'queued']);
      for (const e of ev) {
        expect(['j_paused', 'j_await', 'j_queued']).toContain(e.job_id); // لا أحداث يتيمة
      }
      const err1 = db2.prepare(`SELECT error AS er FROM jobs WHERE id = 'j_paused'`).get() as { er: string };
      expect(err1.er).toContain('INTERRUPTED');
    } finally {
      db2.close();
    }
  }, 60000);

  it('سقف listJobs-100 لا يقيّد المسح (W4-B/م2-ج): 105 صفوف حية متقادمة في مشروع واحد ⇒ كلها interrupted', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const tx = (db as import('better-sqlite3').Database).transaction(() => {
        const now = new Date().toISOString();
        const ins = db.prepare(
          `INSERT INTO jobs (id, chapter_id, page_ids, pipeline, mode, status, steps, current_step, current_page_id, progress, error, started_at, ended_at)
           VALUES (?, NULL, '[]', 'translation', 'translation', 'running', '[]', NULL, NULL, '{"done":0,"total":0}', NULL, ?, NULL)`,
        );
        for (let i = 0; i < 105; i++) ins.run(`j_bulk_${i}`, now);
      });
      tx();
    } finally {
      db.close();
    }
    const swept = ctx.projects.sweepInterruptedJobs();
    expect(swept).toBe(105); // SQL مباشر بلا سقف — لو عبر listJobs لَرأى 100 حصراً
  }, 60000);
});
