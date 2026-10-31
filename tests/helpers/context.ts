// أدوات اختبار مشتركة — بيئة مشروع حقيقية في tmp (PHASE 21)
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openAppDb } from '@main/db/database';
import { ProjectService } from '@main/services/projects/projectService';
import { ImportService } from '@main/services/import/importService';
import { generateSamplePage } from '@main/services/images/imageService';
import type { Database } from 'better-sqlite3';

export const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');
export const NASKH = join(FONTS_DIR, 'NotoNaskhArabic-VF.ttf');

export interface TestContext {
  root: string;
  appDb: Database;
  projects: ProjectService;
}

export function makeContext(): TestContext {
  const root = mkdtempSync(join(tmpdir(), 'zenith-test-'));
  const appDb = openAppDb(join(root, 'app.db'));
  const projects = new ProjectService(appDb, join(root, 'projects'));
  return { root, appDb, projects };
}

export async function makeProjectWithPages(
  ctx: TestContext,
  opts: { count?: number; mode?: 'editing' | 'translation'; names?: string[]; seeds?: number[] } = {},
): Promise<{ meta: ReturnType<ProjectService['createProject']>; chapterId: string; report: any }> {
  const count = opts.count ?? 3;
  const meta = ctx.projects.createProject('مشروع اختبار', opts.mode ?? 'editing');
  const chapter = ctx.projects.addChapter(meta.id, 'الفصل الأول');
  const src = join(meta.dirPath, 'work', 'src');
  mkdirSync(src, { recursive: true });
  const names = opts.names ?? Array.from({ length: count }, (_, i) => `page${i + 1}.png`);
  for (let i = 0; i < names.length; i++) {
    const seed = opts.seeds ? opts.seeds[i] ?? i + 1 : i + 1;
    writeFileSync(join(src, names[i]!), await generateSamplePage(600, 900, seed));
  }
  const { db } = ctx.projects.openProject(meta.id);
  try {
    const importer = new ImportService(meta.dirPath, db, ctx.projects.insertPage.bind(ctx.projects));
    const report = await importer.importFolder(chapter.id, src);
    return { meta, chapterId: chapter.id, report };
  } finally {
    db.close();
  }
}

export function createImporterFor(ctx: TestContext, projectId: string): { importer: ImportService; db: Database } {
  const meta = ctx.projects.getMeta(projectId)!;
  const { db } = ctx.projects.openProject(projectId);
  const importer = new ImportService(meta.dirPath, db, ctx.projects.insertPage.bind(ctx.projects));
  return { importer, db };
}
