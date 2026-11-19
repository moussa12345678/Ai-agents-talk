// ImportService — استيراد آمن: مجلدات + ZIP/CBZ + تحقق + ترتيب طبيعي + تكرار/فقدان (PHASE 15)
// قاعدة: لا صيغة تُعلن مدعومة إلا بعد اختبار فعلي — المدعوم هنا مُختبَر: PNG/JPG/JPEG/WEBP + ZIP/CBZ.
import { mkdirSync, copyFileSync, statSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { extname, join, basename } from 'node:path';
import { unzipSync } from 'fflate';
import { makeZipFilter, ZipCapsError } from '../security/zipGuard';
import sharp from 'sharp';
import type { Page } from '@shared/domain/types';
import type BetterSqlite3 from 'better-sqlite3';
import type { ImportReport } from '@shared/contracts/ipc';
import { hashFile } from '../projects/projectService';

export const SUPPORTED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const;
export const SUPPORTED_ARCHIVE_EXTENSIONS = ['.zip', '.cbz'] as const;

export const LIMITS = {
  maxImageBytes: 100 * 1024 * 1024, // 100MB لكل صورة
  maxImageSidePx: 12000,
  maxArchiveBytes: 400 * 1024 * 1024, // 400MB لكل أرشيف
  maxArchiveEntries: 2000,
  maxEntryNameLength: 400,
  // P23/PL3-130: سقف تراكمي «معلن» — يُفحص في فلتر fflate قبل أي تخصيص
  maxTotalUncompressedBytes: 2 * 1024 * 1024 * 1024, // 2GB إجمالي معلن
};

const JUNK_PATTERNS = [/^__MACOSX\//, /(^|\/)\.DS_Store$/, /(^|\/)Thumbs\.db$/, /(^|\/)desktop\.ini$/, /(^|\/)\._/];
const WINDOWS_RESERVED = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.|$)/i;

/** ترتيب طبيعي: page2 < page10 (نمط اختبارات koharu import/zip.rs) */
export function naturalCompare(a: string, b: string): number {
  const re = /(\d+)|(\D+)/g;
  const ax = a.match(re) ?? [];
  const bx = b.match(re) ?? [];
  for (let i = 0; i < Math.min(ax.length, bx.length); i++) {
    const an = /^\d/.test(ax[i]!);
    const bn = /^\d/.test(bx[i]!);
    if (an && bn) {
      const d = parseInt(ax[i]!, 10) - parseInt(bx[i]!, 10);
      if (d !== 0) return d;
    } else if (ax[i] !== bx[i]) {
      return ax[i]! < bx[i]! ? -1 : 1;
    }
  }
  return ax.length - bx.length;
}

/** مواصفة أمان أسماء مدخلات الأرشيف (نمط KŌMA resolveSafeZipEntryTarget) */
export function safeEntryName(name: string): { ok: true; normalized: string } | { ok: false; reason: string } {
  if (!name || name.length === 0) return { ok: false, reason: 'EMPTY' };
  if (name.length > LIMITS.maxEntryNameLength) return { ok: false, reason: 'TOO_LONG' };
  if (name.includes('\0')) return { ok: false, reason: 'NUL_BYTE' };
  if (name.includes('\\')) return { ok: false, reason: 'BACKSLASH' };
  if (name.startsWith('/')) return { ok: false, reason: 'ABSOLUTE' };
  if (/^[A-Za-z]:/.test(name)) return { ok: false, reason: 'ABSOLUTE_DRIVE' };
  // P18-A2: ':' مرفوض بأي موضع - فاصل ADS على NTFS (وحدة سياسة restore)
  if (name.includes(':')) return { ok: false, reason: 'NTFS_COLON' };
  const parts = name.split('/');
  for (const p of parts) {
    if (p === '' || p === '.' || p === '..') return { ok: false, reason: 'DOT_SEGMENT' };
    if (p.startsWith('.')) return { ok: false, reason: 'HIDDEN_FILE' }; // ملفات مخفية — أرشيفات نظيفة فقط
    if (WINDOWS_RESERVED.test(p)) return { ok: false, reason: 'WINDOWS_RESERVED' };
  }
  return { ok: true, normalized: name };
}

export function isJunkPath(name: string): boolean {
  return JUNK_PATTERNS.some((re) => re.test(name));
}

export interface ImportCandidate {
  fileName: string;
  sourcePath: string; // ملف مؤقت أو مصدر حقيقي
  tempFile?: boolean;
}

export interface ImportOptions {
  /** كشف الصفحات المفقودة من أسماء مرقمة (001, 002, …) */
  detectMissing?: boolean;
}

export class ImportService {
  constructor(
    private projectDir: string,
    private db: BetterSqlite3.Database,
    private insertPage: (
      db: BetterSqlite3.Database,
      p: {
        chapterId: string;
        order: number;
        fileName: string;
        originalPath: string;
        width: number;
        height: number;
        hash: string;
      },
    ) => Page,
  ) {}

  /** الصيغ المعلنة للواجهة — بصدق: ما اختبرناه فقط */
  static supportedFormats(): { images: string[]; archives: string[]; underStudy: string[] } {
    return {
      images: [...SUPPORTED_IMAGE_EXTENSIONS],
      archives: [...SUPPORTED_ARCHIVE_EXTENSIONS],
      underStudy: ['.pdf', '.psd', '.7z'], // موثقة في FEATURE_ROADMAP — لا تُعلن مدعومة الآن
    };
  }

  /** استيراد مجلد صور */
  async importFolder(chapterId: string, folder: string, opts: ImportOptions = {}): Promise<ImportReport> {
    const { readdirSync } = await import('node:fs');
    const all = readdirSync(folder);
    const candidates = all
      .filter((f) => SUPPORTED_IMAGE_EXTENSIONS.includes(extname(f).toLowerCase() as any))
      .sort(naturalCompare)
      .map((f) => ({ fileName: f, sourcePath: join(folder, f) }));
    return this.ingest(chapterId, candidates, opts);
  }

  /** استيراد أرشيف ZIP/CBZ — استخراج في الذاكرة (نمط Koharu: لا سطح traversal أصلاً) */
  async importArchive(chapterId: string, archivePath: string, opts: ImportOptions = {}): Promise<ImportReport> {
    const st = statSync(archivePath);
    if (st.size > LIMITS.maxArchiveBytes) {
      return emptyReport(chapterId, `ARCHIVE_TOO_LARGE:${st.size}`);
    }
    // P23/PL3-130: فحص القبعات قبل التخصيص — fflate يخصص new u8(originalSize)
    // قبل فك الضغط؛ الفلتر يُستدعى قبل ذلك فيرفض القنبلة قبل أن تولد. (P11-04)
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(new Uint8Array(readFileSync(archivePath)), {
        filter: makeZipFilter({
          maxEntryDeclaredBytes: LIMITS.maxImageBytes,
          maxTotalDeclaredBytes: LIMITS.maxTotalUncompressedBytes,
          maxEntries: LIMITS.maxArchiveEntries,
        }),
      });
    } catch (err) {
      if (err instanceof ZipCapsError) return emptyReport(chapterId, err.message);
      throw err;
    }
    const names = Object.keys(entries);
    const tmpDir = join(this.projectDir, 'work', 'import-tmp');
    mkdirSync(tmpDir, { recursive: true });
    const candidates: ImportCandidate[] = [];
    const rejected: { file: string; reason: string }[] = [];
    for (const name of names) {
      if (name.endsWith('/')) continue; // مدخل مجلد — يتخطى بصمت
      const check = safeEntryName(name);
      if (!check.ok) {
        rejected.push({ file: name, reason: `UNSAFE_ENTRY:${check.reason}` });
        continue;
      }
      if (isJunkPath(name)) continue; // تجاهل صامت — أرشيفات نظيفة
      const ext = extname(name).toLowerCase();
      if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext as any)) continue;
      const data = entries[name]!;
      if (data.length > LIMITS.maxImageBytes) {
        rejected.push({ file: name, reason: 'FILE_TOO_LARGE' });
        continue;
      }
      const tmp = join(tmpDir, `${candidates.length}-${basename(name)}`);
      writeFileSync(tmp, data);
      candidates.push({ fileName: basename(name), sourcePath: tmp, tempFile: true });
    }
    candidates.sort((a, b) => naturalCompare(a.fileName, b.fileName));
    try {
      const report = await this.ingest(chapterId, candidates, opts);
      report.rejected.push(...rejected);
      return report;
    } finally {
      // مراجعة R2: تنظيف الملفات المؤقتة دائماً (نجاحاً أو فشلاً)
      try {
        rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        /* أفضل جهد */
      }
    }
  }

  /** الالتقاط المشترك: تحقق sharp → نسخ إلى originals/ (للقراءة فقط) → صف DB */
  private async ingest(chapterId: string, candidates: ImportCandidate[], opts: ImportOptions): Promise<ImportReport> {
    const report: ImportReport = { chapterId, imported: [], duplicates: [], missing: [], rejected: [] };
    const seenHashes = new Set<string>();
    // كل التجزئات الموجودة سابقاً في المشروع تُحسب مكررات
    const existing = this.db.prepare(`SELECT hash FROM pages`).all() as { hash: string }[];
    for (const r of existing) seenHashes.add(r.hash);

    const destDir = join(this.projectDir, 'originals', chapterId);
    mkdirSync(destDir, { recursive: true });

    let order = ((this.db.prepare(`SELECT MAX(sort_order) m FROM pages WHERE chapter_id = ?`).get(chapterId) as any)?.m ?? -1) + 1;
    const numbersSeen: number[] = [];

    for (const c of candidates) {
      try {
        if (statSync(c.sourcePath).size > LIMITS.maxImageBytes) {
          report.rejected.push({ file: c.fileName, reason: 'FILE_TOO_LARGE' });
          continue;
        }
        const meta = await sharp(c.sourcePath).metadata();
        if (!meta.width || !meta.height) throw new Error('INVALID_IMAGE');
        if (meta.width > LIMITS.maxImageSidePx || meta.height > LIMITS.maxImageSidePx) {
          report.rejected.push({ file: c.fileName, reason: 'DIMENSIONS_TOO_LARGE' });
          continue;
        }
        const hash = hashFile(c.sourcePath);
        if (seenHashes.has(hash)) {
          report.duplicates.push(c.fileName);
          continue;
        }
        seenHashes.add(hash);
        const dest = join(destDir, `${String(order + 1).padStart(4, '0')}-${c.fileName}`);
        copyFileSync(c.sourcePath, dest);
        this.insertPage(this.db, {
          chapterId,
          order,
          fileName: c.fileName,
          originalPath: dest,
          width: meta.width,
          height: meta.height,
          hash,
        });
        report.imported.push(c.fileName);
        const m = c.fileName.match(/(\d{1,4})(?=\D*$|\.)/);
        if (m) numbersSeen.push(parseInt(m[1]!, 10));
        order++;
      } catch (err: any) {
        report.rejected.push({ file: c.fileName, reason: `CORRUPT:${err?.message ?? 'unknown'}` });
      }
    }

    if (opts.detectMissing !== false && numbersSeen.length >= 3) {
      const sorted = [...numbersSeen].sort((a, b) => a - b);
      const min = sorted[0]!;
      const max = sorted[sorted.length - 1]!;
      const set = new Set(sorted);
      for (let n = min; n <= max; n++) if (!set.has(n)) report.missing.push(String(n));
    }
    return report;
  }
}

function emptyReport(chapterId: string, reason: string): ImportReport {
  return { chapterId, imported: [], duplicates: [], missing: [], rejected: [{ file: '*', reason }] };
}
