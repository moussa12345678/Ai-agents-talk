// STAGE 06 (S6-X) — احتواء originalPath في خطوة export الآلية (الطرف الثاني لسلسلة التسريب PL3-067)
// ============================================================================
// المسار اليدوي محروس في ipc.ts:906 عبر isPathInside، لكن خطوة export داخل PipelineRuntime
// كانت تقرأ page.originalPath كما هو من قاعدة البيانات وقت التنفيذ. أسلمة قاعدة البيانات
// (استعادة/T0CTOU بين خطوة detection التي تتحقق أصلاً عبر readImageRefContained وخطوة export
// التي تقرأ مجدداً) تعني قراءة أي ملف خارج المشروع وتجميعه في PNG المصدَّر.
// الإصلاح: نفس الرمي بالضبط الذي يرميه المسار اليدوي: ORIGINAL_PATH_UNSAFE:<pageId>.
// منهجية الاختبار: سموم قاعدة البيانات تُطبَّق وقت translate (بعد أن قرأت detection المسار
// الصادق) — أي أن فشل export يُثبت أن الحارس الجديد هو من رفض، لا الأحتوان الأقدم.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createMockProvider } from '@main/services/ai/providers/mock';
import type { TranslationRequest, ProviderCallContext } from '@shared/contracts/ai';
import { makeContext, makeProjectWithPages, NASKH, type TestContext } from '../helpers/context';

function sha256File(p: string): string {
  return createHash('sha256').update(readFileSync(p)).digest('hex');
}

interface Rig {
  ctx: TestContext;
  meta: { id: string; dirPath: string };
  chapterId: string;
  runtime: PipelineRuntime;
  pages: { id: string; originalPath: string }[];
  /** يُنفَّذ مرة واحدة عند أول نداء translate — يحاكي تسميماً لقاعدة البيانات بين detection وexport */
  tamper: { once: (() => void) | null };
}

async function makeTamperRig(count: number): Promise<Rig> {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count, mode: 'translation' });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const tamper: { once: (() => void) | null } = { once: null };
  registry.registerKind('s6x-poisoner', (cfg) => {
    const base = createMockProvider(cfg);
    let fired = false;
    return {
      ...base,
      async translate(req: TranslationRequest, callCtx: ProviderCallContext) {
        if (!fired) {
          fired = true;
          tamper.once?.();
          tamper.once = null;
        }
        return base.translate!(req, callCtx);
      },
    } as typeof base;
  });
  registry.upsert({
    id: 's6x-poison',
    label: 'سموم-وقت-التنفيذ (اختبار)',
    kind: 's6x-poisoner',
    capabilities: ['detection', 'ocr', 'context', 'translation'],
    production: false,
    enabled: true,
    baseUrl: 'x',
    model: 'm',
  });
  const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
    timeoutMs: 5000,
    maxAttempts: 1,
    budgetUsd: null,
    maxRequestsPerRun: null,
  });
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({
    projects: ctx.projects,
    gateway,
    shaper,
    fontsDir: join(process.cwd(), 'resources', 'fonts'),
  });
  let pages: { id: string; originalPath: string }[];
  {
    const { db } = ctx.projects.openProject(meta.id);
    try {
      pages = ctx.projects.listPages(db, chapterId) as unknown as { id: string; originalPath: string }[];
    } finally {
      db.close();
    }
  }
  // تعريض الكائن عبر الإغلاق: الدوال المجهولة أعلاه تلتقطه (تعريف متأخر بعمد — لا TDZ لأن الالتقاط وقت النداء)
  const rig: Rig = { ctx, meta: meta as unknown as { id: string; dirPath: string }, chapterId, runtime, pages, tamper };
  return rig;
}

function setOriginalPath(ctx: TestContext, projectId: string, pageId: string, newPath: string): void {
  const { db } = ctx.projects.openProject(projectId);
  try {
    db.prepare(`UPDATE pages SET original_path = ? WHERE id = ?`).run(newPath, pageId);
  } finally {
    db.close();
  }
}

function runPipeline(rig: Rig) {
  return rig.runtime.run({
    projectId: rig.meta.id,
    chapterId: rig.chapterId,
    pageIds: null,
    pipeline: 'translation',
    options: { runCleanup: false, runQc: false, exportFormat: 'png' },
  });
}

function exportDirOf(rig: Rig): string {
  return join(rig.meta.dirPath, 'work', 'export');
}

describe('export containment في خطوة export الآلية — S6-X (PL3-067)', () => {
  it('outside-root: تسميم DB وقت translate (بعد detection الصادقة) ← فشل export بـORIGINAL_PATH_UNSAFE حصراً', async () => {
    const rig = await makeTamperRig(1);
    const outside = join(rig.ctx.root, '..', `s6x-outside-${process.pid}-${Date.now().toString(36)}.png`);
    copyFileSync(rig.pages[0]!.originalPath, outside);
    const outsideShaBefore = sha256File(outside);
    // T0CTOU: أول نداء translate يسمّم original_path — بعد أن نجحت detection على المسار الصادق
    rig.tamper.once = () => {
      setOriginalPath(rig.ctx, rig.meta.id, rig.pages[0]!.id, outside);
    };
    try {
      const job = await runPipeline(rig);
      expect(job.status).toBe('failed');
      expect(job.error).toContain('ORIGINAL_PATH_UNSAFE');
      const det = job.steps.find((s) => s.id === 'detection')!;
      expect(det.status).not.toBe('failed'); // detection قرأت المسار الصادق ونجحت — الحارس الجديد هو من رفض
      const exp = job.steps.find((s) => s.id === 'export')!;
      expect(exp.status).toBe('failed');
      // لا مخرجات إطلاقاً: الملف الخارجي لم يُقرأ إلى داخل المشروع ولم يُمَس
      expect(existsSync(exportDirOf(rig))).toBe(false);
      expect(sha256File(outside)).toBe(outsideShaBefore);
    } finally {
      rmSync(outside, { force: true });
    }
  }, 90000);

  it('outside-root-isolated: رفض أمني معزول بين صفحة مسمومة وأخرى سليمة — السليمة exported والمسمومة فاشلة موثقة', async () => {
    const rig = await makeTamperRig(2);
    const outside = join(rig.ctx.root, '..', `s6x-outside-iso-${process.pid}-${Date.now().toString(36)}.png`);
    copyFileSync(rig.pages[0]!.originalPath, outside);
    // T0CTOU: الصفحة الأولى فقط تُسمَّم وقت translate — الثانية تعبر كاملة (عزل الفشل)
    rig.tamper.once = () => {
      setOriginalPath(rig.ctx, rig.meta.id, rig.pages[0]!.id, outside);
    };
    try {
      const job = await runPipeline(rig);
      expect(job.status).toBe('completed-with-failures');
      expect(job.error).toContain('ORIGINAL_PATH_UNSAFE');
      const exp = job.steps.find((s) => s.id === 'export')!;
      expect(exp.status).toBe('done-with-failures');
      // السليمة: exported بالكامل مع ملف مخرج بأسماء الترتيب الموروثة — والمسمومة بلا مخرج
      {
        const { db } = rig.ctx.projects.openProject(rig.meta.id);
        try {
          const row = db.prepare(`SELECT status AS s FROM pages WHERE id = ?`).get(rig.pages[1]!.id) as { s: string };
          expect(row.s).toBe('exported');
        } finally {
          db.close();
        }
      }
      const exported = readdirSync(exportDirOf(rig)).filter((f) => f.endsWith('.png'));
      expect(exported.sort()).toEqual(['0002.png']);
    } finally {
      rmSync(outside, { force: true });
    }
  }, 90000);

  it('symlink: رابط رمزي داخل الجذر يشير خارجه ← نفس الرفض (realpath يكشف في أي عمق)', async () => {
    const rig = await makeTamperRig(1);
    const outside = join(rig.ctx.root, '..', `s6x-outside-symlink-${process.pid}-${Date.now().toString(36)}.png`);
    const linkInside = join(rig.meta.dirPath, `s6x-evil-link-${process.pid}.png`);
    rig.tamper.once = () => {
      copyFileSync(rig.pages[0]!.originalPath, outside);
      symlinkSync(outside, linkInside);
      setOriginalPath(rig.ctx, rig.meta.id, rig.pages[0]!.id, linkInside);
    };
    try {
      const job = await runPipeline(rig);
      expect(job.status).toBe('failed');
      expect(job.error).toContain('ORIGINAL_PATH_UNSAFE');
      expect(existsSync(exportDirOf(rig))).toBe(false); // لا أثر قراءة عبر الرمز
    } finally {
      rmSync(linkInside, { force: true });
      rmSync(outside, { force: true });
    }
  }, 90000);

  it('positive-control: صفحة صادقة داخل الجذر بدون تسميم ← export كامل كما كان (السلوك التراثي محفوظ حرفياً)', async () => {
    const rig = await makeTamperRig(1);
    rig.tamper.once = null; // لا تسميم — مسار صادق خالص
    const job = await runPipeline(rig);
    expect(job.status).toBe('completed');
    const { db } = rig.ctx.projects.openProject(rig.meta.id);
    try {
      const row = db.prepare(`SELECT status AS s FROM pages WHERE id = ?`).get(rig.pages[0]!.id) as { s: string };
      expect(row.s).toBe('exported');
    } finally {
      db.close();
    }
    const exported = readdirSync(exportDirOf(rig)).filter((f) => f.endsWith('.png'));
    expect(exported.sort()).toEqual(['0001.png']);
  }, 90000);
});
