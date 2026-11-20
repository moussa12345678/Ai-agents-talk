// STAGE 06 (S6-Y) — الصيغ المجمعة في export الآلي: ملف الفصل يُكتب مرة واحدة ولا يُطعَن
// ============================================================================
// العيب: خطوة export تنفَّذ لكل صفحة على حدة وتستدعي exportPages([spec]) — الصيغ المجمعة
// (pdf/cbz/zip) تكتب chapter.* فتُطعن آخر صفحة كل ما سبق: chapter.pdf النهائي كان بصفحة واحدة.
// الإصلاح: تصيير كل صفحة في work/export/.staging/<chapterId>/ ثم — عند تسليم كل صفحات الفصل —
// كتابة chapter.* مرة واحدة تلقائياً (temp+rename) عبر exportChapterFromStaged الإضافية.
// الالتزام التراثي: png/jpg/psd تبقى صفحة-ملف حرفياً كما كانت، والمسار اليدوي في ipc.ts لم يُمَس.
// ============================================================================
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, rmSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createMockProvider } from '@main/services/ai/providers/mock';
import type { TranslationRequest, ProviderCallContext } from '@shared/contracts/ai';
import { makeContext, makeProjectWithPages, NASKH, type TestContext } from '../helpers/context';

interface Rig {
  ctx: TestContext;
  meta: { id: string; dirPath: string };
  chapterId: string;
  runtime: PipelineRuntime;
  pages: { id: string; originalPath: string }[];
  tamper: { once: (() => void) | null };
}

async function makeRig(count: number, poisonAtTranslate = false): Promise<Rig> {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count, mode: 'translation' });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const tamper: { once: (() => void) | null } = { once: null };
  registry.registerKind('s6y-poisoner', (cfg) => {
    const base = createMockProvider(cfg);
    let fired = false;
    return {
      ...base,
      async translate(req: TranslationRequest, callCtx: ProviderCallContext) {
        if (poisonAtTranslate && !fired) {
          fired = true;
          tamper.once?.();
          tamper.once = null;
        }
        return base.translate!(req, callCtx);
      },
    } as typeof base;
  });
  registry.upsert({
    id: 's6y-prov',
    label: 'S6-Y (اختبار)',
    kind: 's6y-poisoner',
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
  return { ctx, meta: meta as unknown as { id: string; dirPath: string }, chapterId, runtime, pages, tamper };
}

function runPipeline(rig: Rig, exportFormat: 'pdf' | 'zip' | 'png') {
  return rig.runtime.run({
    projectId: rig.meta.id,
    chapterId: rig.chapterId,
    pageIds: null,
    pipeline: 'translation',
    options: { runCleanup: false, runQc: false, exportFormat },
  });
}

function statuses(rig: Rig): Record<string, string> {
  const { db } = rig.ctx.projects.openProject(rig.meta.id);
  try {
    const rows = db.prepare(`SELECT id AS i, status AS s FROM pages`).all() as { i: string; s: string }[];
    return Object.fromEntries(rows.map((r) => [r.i, r.s]));
  } finally {
    db.close();
  }
}

describe('export chapter batching — S6-Y: ملف الفصل مرة واحدة لا آخر صفحة', () => {
  it('pdf: ثلاث صفحات ← chapter.pdf يحوي 3 صفحات (لا 1) والتدرّج مُنظّف وحالات exported', async () => {
    const rig = await makeRig(3);
    const job = await runPipeline(rig, 'pdf');
    expect(job.status).toBe('completed');
    const outDir = join(rig.meta.dirPath, 'work', 'export');
    const pdfPath = join(outDir, 'chapter.pdf');
    expect(existsSync(pdfPath)).toBe(true);
    const doc = await PDFDocument.load(readFileSync(pdfPath));
    expect(doc.getPageCount()).toBe(3); // العيب القديم: 1 (آخر صفحة فقط)
    expect(existsSync(join(outDir, '.staging'))).toBe(false); // التدرّج مُنظّف بعد الكتابة
    const st = statuses(rig);
    expect(Object.values(st).every((s) => s === 'exported')).toBe(true);
  }, 120000);

  it('zip: أرشيف chapter.zip بدخول الشكل الكامل لكل الصفحات', async () => {
    const rig = await makeRig(2);
    const job = await runPipeline(rig, 'zip');
    expect(job.status).toBe('completed');
    const zipPath = join(rig.meta.dirPath, 'work', 'export', 'chapter.zip');
    expect(existsSync(zipPath)).toBe(true);
    const entries = Object.keys(unzipSync(new Uint8Array(readFileSync(zipPath))));
    expect(entries.sort()).toEqual(['0001.png', '0002.png']);
  }, 120000);

  it('png: المسار التراثي صفحة-ملف محفوظ حرفياً — بلا chapter.* ولا .staging', async () => {
    const rig = await makeRig(2);
    const job = await runPipeline(rig, 'png');
    expect(job.status).toBe('completed');
    const outDir = join(rig.meta.dirPath, 'work', 'export');
    const pngs = readdirSync(outDir).filter((f) => f.endsWith('.png')).sort();
    expect(pngs.sort()).toEqual(['0001.png', '0002.png']);
    expect(existsSync(join(outDir, 'chapter.pdf'))).toBe(false);
    expect(existsSync(join(outDir, '.staging'))).toBe(false);
  }, 120000);

  it('pdf+فشل صفحة: الفصل يُكتب من الناجحات فقط — page failed موثق والفصل يتحمل 2 صفحات', async () => {
    const rig = await makeRig(3, true);
    const outside = join(rig.ctx.root, '..', `s6y-outside-${process.pid}.png`);
    copyFileSync(rig.pages[0]!.originalPath, outside);
    rig.tamper.once = () => {
      const { db } = rig.ctx.projects.openProject(rig.meta.id);
      try {
        db.prepare(`UPDATE pages SET original_path = ? WHERE id = ?`).run(outside, rig.pages[0]!.id);
      } finally {
        db.close();
      }
    };
    try {
      const job = await runPipeline(rig, 'pdf');
      expect(job.status).toBe('completed-with-failures');
      expect(job.error).toContain('ORIGINAL_PATH_UNSAFE');
      const st = statuses(rig);
      expect(st[rig.pages[0]!.id]).toBe('failed');
      expect(st[rig.pages[1]!.id]).toBe('exported');
      expect(st[rig.pages[2]!.id]).toBe('exported');
      const doc = await PDFDocument.load(readFileSync(join(rig.meta.dirPath, 'work', 'export', 'chapter.pdf')));
      expect(doc.getPageCount()).toBe(2);
    } finally {
      rmSync(outside, { force: true });
    }
  }, 120000);
});
