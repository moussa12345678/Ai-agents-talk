// اختبارات الاستيراد الآمن — ترتيب/تكرار/فقدان/traversal/تلف/حدود (PHASE 15/21)
import { describe, expect, it } from 'vitest';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { naturalCompare, safeEntryName, isJunkPath, ImportService, LIMITS } from '@main/services/import/importService';
import { generateSamplePage } from '@main/services/images/imageService';
import { makeContext, makeProjectWithPages } from '../helpers/context';

describe('natural ordering', () => {
  it('page2 قبل page10 (ترتيب طبيعي لا معجمي)', () => {
    const files = ['page10.png', 'page2.png', 'page1.png'];
    expect([...files].sort(naturalCompare)).toEqual(['page1.png', 'page2.png', 'page10.png']);
  });
  it('Case-insensitive fold', () => {
    expect(naturalCompare('Page3.png', 'page4.png')).toBeLessThan(0);
  });
});

describe('safeEntryName (مواصفة KŌMA)', () => {
  it('يرفض كل مسارات الهروب', () => {
    expect(safeEntryName('../evil.png').ok).toBe(false);
    expect(safeEntryName('a/../../evil.png').ok).toBe(false);
    expect(safeEntryName('/abs.png').ok).toBe(false);
    expect(safeEntryName('C:\\evil.png').ok).toBe(false);
    expect(safeEntryName('a\\b.png').ok).toBe(false);
    expect(safeEntryName('CON.png').ok).toBe(false);
    expect(safeEntryName(`bad${'x'.repeat(500)}.png`).ok).toBe(false);
    expect(safeEntryName('a/.hidden/x.png').ok).toBe(false);
  });
  it('يقبل الأسماء الآمنة والعربية', () => {
    expect(safeEntryName('مجلد/صفحة.png').ok).toBe(true);
    expect(safeEntryName('ch001/0001.png').ok).toBe(true);
  });
  it('كشف الملفات العشوائية', () => {
    expect(isJunkPath('__MACOSX/._x.png')).toBe(true);
    expect(isJunkPath('Thumbs.db')).toBe(true);
    expect(isJunkPath('a/.DS_Store')).toBe(true);
    expect(isJunkPath('a/page1.png')).toBe(false);
  });
});

describe('ImportService', () => {
  it('import-folder: استيراد + ترتيب طبيعي + كشف المفقود', async () => {
    const ctx = makeContext();
    const { meta, chapterId, report } = await makeProjectWithPages(ctx, {
      names: ['page1.png', 'page2.png', 'page4.png'],
    });
    expect(report.imported.length).toBe(3);
    expect(report.missing).toEqual(['3']); // gap detection
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(pages.map((p) => p.fileName)).toEqual(['page1.png', 'page2.png', 'page4.png']);
      expect(pages.every((p) => p.width === 600 && p.height === 900)).toBe(true);
    } finally {
      db.close();
    }
  });

  it('import-detects-duplicates-by-hash', async () => {
    const ctx = makeContext();
    const { meta, chapterId, report } = await makeProjectWithPages(ctx, {
      names: ['page1.png', 'page1-copy.png', 'page2.png'],
      seeds: [1, 1, 2], // نفس المحتوى فعلياً للأولين
    });
    expect(report.imported.length).toBe(2);
    expect(report.duplicates.length).toBe(1);
    const { db } = ctx.projects.openProject(meta.id);
    try {
      expect(ctx.projects.listPages(db, chapterId).length).toBe(2);
    } finally {
      db.close();
    }
  });

  it('zip-rejects-path-traversal: مدخلات خبيثة ترفض ولا يُكتب شيء خارج المشروع', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 0, names: [] });
    const evilBytes = await generateSamplePage(50, 80, 9);
    const archive = zipSync({
      '../evil.png': new Uint8Array(evilBytes),
      '/absolute.png': new Uint8Array(evilBytes),
      'normal/page1.png': new Uint8Array(evilBytes),
      '__MACOSX/._junk.png': new Uint8Array(evilBytes),
      'Thumbs.db': new Uint8Array([1, 2, 3]),
    });
    const zipPath = join(meta.dirPath, 'work', 'evil.zip');
    writeFileSync(zipPath, archive);
    const { importer, db } = (() => {
      const m = ctx.projects.getMeta(meta.id)!;
      const opened = ctx.projects.openProject(meta.id);
      return {
        importer: new ImportService(m.dirPath, opened.db, ctx.projects.insertPage.bind(ctx.projects)),
        db: opened.db,
      };
    })();
    try {
      const report = await importer.importArchive(chapterId, zipPath);
      expect(report.imported).toEqual(['page1.png']); // السليم فقط
      expect(report.rejected.some((r) => r.reason.startsWith('UNSAFE_ENTRY'))).toBe(true);
      expect(existsSync(join(meta.dirPath, '..', 'evil.png'))).toBe(false); // لا هروب
      expect(existsSync('/absolute.png')).toBe(false);
    } finally {
      db.close();
    }
  });

  it('unicode names محفوظة (مجلد/صفحة.png)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 0, names: [] });
    const png = await generateSamplePage(100, 150, 3);
    const archive = zipSync({ 'مجلد/صفحة.png': new Uint8Array(png) });
    const zipPath = join(meta.dirPath, 'work', 'arabic.zip');
    writeFileSync(zipPath, archive);
    const opened = ctx.projects.openProject(meta.id);
    const importer = new ImportService(meta.dirPath, opened.db, ctx.projects.insertPage.bind(ctx.projects));
    try {
      const report = await importer.importArchive(chapterId, zipPath);
      expect(report.imported).toEqual(['صفحة.png']);
    } finally {
      opened.db.close();
    }
  });

  it('import-rejects-corrupt: PNG مقطوع يرفض دون إيقاف البقية', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 0, names: [] });
    const good = await generateSamplePage(80, 120, 5);
    const src = join(meta.dirPath, 'work', 'src-corrupt');
    mkdirSync(src, { recursive: true });
    writeFileSync(join(src, 'good.png'), good);
    const pngHeader = good.subarray(0, 30); // مقطوع
    writeFileSync(join(src, 'broken.png'), pngHeader);
    const opened = ctx.projects.openProject(meta.id);
    const importer = new ImportService(meta.dirPath, opened.db, ctx.projects.insertPage.bind(ctx.projects));
    try {
      const report = await importer.importFolder(chapterId, src);
      expect(report.imported).toEqual(['good.png']);
      expect(report.rejected.some((r) => r.reason.startsWith('CORRUPT'))).toBe(true);
    } finally {
      opened.db.close();
    }
  });

  it('import-rejects-oversize: ملف يتجاوز حد الحجم يرفض (بلا قراءة)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 0, names: [] });
    const src = join(meta.dirPath, 'work', 'src-big');
    mkdirSync(src, { recursive: true });
    // ملف أكبر من الحد (100MB) — كتابة سريعة بمحتوى متكرر (بدون ضغط واقعي)
    const big = Buffer.alloc(LIMITS.maxImageBytes + 1024, 7);
    writeFileSync(join(src, 'huge.png'), big);
    const good = await generateSamplePage(60, 90, 3);
    writeFileSync(join(src, 'ok.png'), good);
    const opened = ctx.projects.openProject(meta.id);
    const importer = new ImportService(meta.dirPath, opened.db, ctx.projects.insertPage.bind(ctx.projects));
    try {
      const report = await importer.importFolder(chapterId, src);
      expect(report.imported).toEqual(['ok.png']);
      expect(report.rejected.some((r) => r.reason === 'FILE_TOO_LARGE')).toBe(true);
    } finally {
      opened.db.close();
    }
  });

  it('الأصل يبقى للقراءة فقط: النسخ داخل originals ولا تعديل عليه', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, names: ['page1.png'] });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const page = (db.prepare(`SELECT * FROM pages LIMIT 1`).get() as any);
      expect(page.original_path).toContain('originals');
      // الأصل موجود وقابل للقراءة (غير معدل)
      expect(() => readFileSync(page.original_path)).not.toThrow();
    } finally {
      db.close();
    }
  });

  it('supportedFormats تعلن بصدق ما هو مختبر فقط', () => {
    const f = ImportService.supportedFormats();
    expect(f.images).toEqual(['.png', '.jpg', '.jpeg', '.webp']);
    expect(f.archives).toEqual(['.zip', '.cbz']);
    expect(f.underStudy).toContain('.pdf');
  });
});
