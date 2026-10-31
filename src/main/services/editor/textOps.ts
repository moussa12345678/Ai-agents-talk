// TextOpsEngine — LAYER 2 · PHASE 15
// تحرير نصوص متقدم: بحث واستبدال متعدد النطاقات (قابل للتراجع)، تنسيق جماعي بأمر واحد،
// استيراد/تصدير نصوص (txt/json/md). مواصفات سلوكية مستقلة (BT_EDITOR_RE.md §5-12) — Clean-room.
import type { TextBlock, TextStyle } from '@shared/domain/types';

export type FindReplaceScope = 'page' | 'chapter' | 'project';

export interface FindReplaceOptions {
  scope: FindReplaceScope;
  regex: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
  /** نطاق البحث داخل الكتلة */
  field: 'arabic' | 'source' | 'both';
}

export interface TextMatch {
  blockId: string;
  regionId: string | null;
  /** سلسلة قبل الاستبدال */
  before: string;
  after: string;
}

export interface FindReplacePlan {
  matches: TextMatch[];
  /** عمليات عكسية جاهزة (قبل ← بعد) للتراجع الدقيق كتلة-بكتلة */
  inverse: TextMatch[];
  errors: string[];
}

interface BlockRef {
  id: string;
  regionId: string | null;
  arabic: string;
  source: string;
}

function buildPattern(find: string, opts: FindReplaceOptions): RegExp | null {
  try {
    let src = opts.regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (opts.wholeWord) src = `(?<![\\p{L}\\p{N}])${src}(?![\\p{L}\\p{N}])`;
    const flags = opts.caseSensitive ? 'gu' : 'giu';
    return new RegExp(src, flags);
  } catch {
    return null;
  }
}

/**
 * يخطط بحث/استبدال عبر مجموعة كتل (المجال يحدد الكتل حسب النطاق — page/chapter/project).
 * لا يعدل الكتل: يعيد الخطة + العكس — المنفذ يدفعها عبر CommandStack (عملية واحدة قابلة للتراجع).
 */
export function planFindReplace(
  blocks: BlockRef[],
  find: string,
  replace: string,
  opts: FindReplaceOptions,
): FindReplacePlan {
  const errors: string[] = [];
  const matches: TextMatch[] = [];
  const inverse: TextMatch[] = [];
  if (!find) {
    errors.push('نص بحث فارغ');
    return { matches, inverse, errors };
  }
  const re = buildPattern(find, opts);
  if (!re) {
    errors.push('نمط regex غير صالح');
    return { matches, inverse, errors };
  }
  for (const b of blocks) {
    const targets: ('arabic' | 'source')[] =
      opts.field === 'both' ? ['arabic', 'source'] : [opts.field];
    for (const field of targets) {
      const value = field === 'arabic' ? b.arabic : b.source;
      if (!value) continue;
      if (!re.test(value)) {
        re.lastIndex = 0;
        continue;
      }
      re.lastIndex = 0;
      const after = value.replace(re, replace);
      if (after === value) continue;
      matches.push({ blockId: b.id, regionId: b.regionId, before: value, after });
      inverse.push({ blockId: b.id, regionId: b.regionId, before: after, after: value });
    }
  }
  return { matches, inverse, errors };
}

// ---------- التنسيق الجماعي ----------

export interface BatchFormatPatch {
  style: Partial<TextStyle>;
  fontProfileId?: string;
}

export interface BatchFormatPlan {
  targets: { blockId: string; before: TextStyle }[];
  /** النمط بعد التطبيق (موحد لكل المحدد) */
  after: TextStyle;
  inverse: { blockId: string; before: TextStyle }[];
}

/**
 * مواصفة سلوكية (BT apply_fontformat): تحديد متعدد → أمر واحد قابل للتراجع.
 * يعيد قبل/بعد لكل كتلة — المنفذ يدفعها كأمر واحد في CommandStack.
 */
export function planBatchFormat(
  blocks: (Pick<TextBlock, 'id'> & { style: TextStyle })[],
  patch: BatchFormatPatch,
  baseStyle: TextStyle,
): BatchFormatPlan {
  const after: TextStyle = { ...baseStyle, ...patch.style };
  const targets = blocks.map((b) => ({ blockId: b.id, before: { ...b.style } }));
  return { targets, after, inverse: targets.map((t) => ({ blockId: t.blockId, before: { ...t.before } })) };
}

// ---------- استيراد/تصدير النصوص ----------

export interface TextExportEntry {
  pageId: string;
  regionId: string | null;
  sourceText: string;
  arabicText: string;
}

/** تصدير txt قابل لإعادة الاستيراد حرفياً: علامات بنية مستقرة + أساس بالمعرّفات */
export function exportTextsTxt(entries: TextExportEntry[]): string {
  const lines: string[] = ['# ZENITH text export v1', ''];
  for (const e of entries) {
    lines.push(`@@page ${e.pageId} @@region ${e.regionId ?? '-'}`);
    lines.push(`SRC: ${e.sourceText.replace(/\n/g, '\\n')}`);
    lines.push(`AR : ${e.arabicText.replace(/\n/g, '\\n')}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function importTextsTxt(content: string): TextExportEntry[] {
  const entries: TextExportEntry[] = [];
  const blocks = content.split(/(?=@@page )/).filter((b) => b.startsWith('@@page '));
  for (const b of blocks) {
    const head = b.match(/^@@page (\S+) @@region (\S+|-)/);
    if (!head) continue;
    const src = b.match(/^SRC: (.*)$/m);
    const ar = b.match(/^AR : (.*)$/m);
    entries.push({
      pageId: head[1]!,
      regionId: head[2] === '-' ? null : head[2]!,
      sourceText: src ? src[1]!.replace(/\\n/g, '\n') : '',
      arabicText: ar ? ar[1]!.replace(/\\n/g, '\n') : '',
    });
  }
  return entries;
}

/** تصدير JSON منظم (بديل lossless) */
export function exportTextsJson(entries: TextExportEntry[]): string {
  return JSON.stringify({ format: 'zenith-text-export', version: 1, entries }, null, 2);
}

export function importTextsJson(content: string): TextExportEntry[] {
  const parsed = JSON.parse(content) as { format?: string; entries?: TextExportEntry[] };
  if (parsed.format !== 'zenith-text-export' || !Array.isArray(parsed.entries)) {
    throw new Error('صيغة غير معروفة — المتوقع zenith-text-export');
  }
  return parsed.entries;
}

/** تحويل عربي حسب حالة الأحرف (تدعيم capitalize/upper/lower — مواصفة Ctrl+Q السلوكية) */
export function transformCase(text: string, mode: 'upper' | 'lower' | 'capitalize'): string {
  if (mode === 'upper') return text.toUpperCase();
  if (mode === 'lower') return text.toLowerCase();
  // العربية: capitalize معناها إظهار الألف (همزة/تطويل) في أول الكلمة — نستخدم التحويل المنطقي
  return text.replace(/\p{L}+/gu, (w) => (w.startsWith('ا') || w.startsWith('أ') || w.startsWith('إ') ? w : 'ا' + w));
}
