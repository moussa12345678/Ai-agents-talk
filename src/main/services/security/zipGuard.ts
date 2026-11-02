// حارس الأرشيف — قبعات «معلنة» قبل أي تخصيص ذاكرة (PL3-130)
// السبب الجذري (مُقاس في P11-04): fflate 0.8.3 يخصص new u8(originalSize)
// لكل مدخل قبل فك الضغط — فحوص الحجم بعد unzip تأتي متأخرة جداً:
// مدخل 3MB يعلن 3GB يمر «فحص» الـ100MB (subarray view) أو يقتل العملية (OOM).
// نقطة الفرصة الوحيدة: خيار filter في fflate — يُستدعى على بيانات الدليل
// المركزي قبل التخصيص (node.cjs: filter → ثم inflate) — موثق في README §«filter».
import type { UnzipFileFilter } from 'fflate';

export class ZipCapsError extends Error {
  constructor(
    public readonly reason: 'ENTRY_TOO_LARGE' | 'TOTAL_TOO_LARGE' | 'TOO_MANY_ENTRIES',
    public readonly entry: string,
    public readonly bytes: number,
  ) {
    super(`ARCHIVE_BOMB:${reason}:${entry}:${bytes}`);
    this.name = 'ZipCapsError';
  }
}

export interface ZipCaps {
  maxEntryDeclaredBytes: number;
  maxTotalDeclaredBytes: number;
  maxEntries: number;
}

/**
 * PL3-130: فلتر يرفض قبل التخصيص — يذكر المدخل المخالف بالاسم.
 * القبول هنا ليس استيراداً — فحوص الأسماء/الامتدادات تبقى في مكانها كما هي.
 */
export function makeZipFilter(caps: ZipCaps): UnzipFileFilter {
  let total = 0;
  let seen = 0;
  return (file) => {
    seen++;
    if (seen > caps.maxEntries) throw new ZipCapsError('TOO_MANY_ENTRIES', file.name, seen);
    if (file.originalSize > caps.maxEntryDeclaredBytes) {
      throw new ZipCapsError('ENTRY_TOO_LARGE', file.name, file.originalSize);
    }
    total += file.originalSize;
    if (total > caps.maxTotalDeclaredBytes) {
      throw new ZipCapsError('TOTAL_TOO_LARGE', file.name, total);
    }
    return true;
  };
}
