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
    // P20/PL3-109d (ReDoS): حدّ طول النمط والنص — (a+)+b على 26 حرفاً كانت تجمد العملية 5.9 ثانية
    if (find.length > 1000) return null;
    let src = opts.regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (opts.wholeWord) src = `(?<![\\p{L}\\p{N}])${src}(?![\\p{L}\\p{N}])`;
    // مراجعة R3: حدود الأطوال لا تكفي — نمط بطول 6 محارف يعلّق 50k نص!
    // نرفض الأنماط الكارثية في وضع regex فقط: مجموعة مُكمَّمة تحتوي كمّياً داخلياً
    // أو مجموعة مُكمَّمة بتناوب داخلي ((a+)+b و (a|a)*b و (\w+)+b …)
    if (opts.regex && isCatastrophic(src)) return null;
    const flags = opts.caseSensitive ? 'gu' : 'giu';
    return new RegExp(src, flags);
  } catch {
    return null;
  }
}

/** أقصى عمق مجموعات معقول — أعمق من ذلك نمط مشبوه ارفضه (P23/PL3-175) */
const MAX_GROUP_DEPTH = 5;

/**
 * P23/PL3-175: فاحص بنيوي بمكدّس صريح (لا regex-on-regex) لبصمة التراجع الكارثي:
 * أي مجموعة يتبعها كمّ غير محدود (* أو + أو {n,}) وتحوي — بأي عمق — تناوباً
 * أو كمّاً داخلياً آخر = ازدواج تفسيري ينفجر أسياخ backtracking.
 * التبليغ للأب يضمن القباط عند أي عمق تداخل
 * (العيب الجذري: [^()]* لا يعبر حدود المجموعات — ((a|a)b*)*c كانت تمر وتجمد >10ث).
 * مطابقة JS متزامنة: لا مهلة ممكنة — الرفض البنيوي هو الحل الوحيد.
 */
function isCatastrophic(src: string): boolean {
  interface Frame {
    alt: boolean;
    quant: boolean;
  }
  const stack: Frame[] = [];
  let inClass = false; // داخل [...] كل المحارف حرفية
  const unboundedAt = (j: number): boolean => {
    const c = src[j] ?? '';
    if (c === '*' || c === '+') return true;
    if (c === '{') {
      const m = /^\{(\d*)(,)(\d*)\}/.exec(src.slice(j));
      return !!m && m[3] === ''; // {n,} بلا حد أعلى
    }
    return false;
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (inClass) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === ']') inClass = false;
      continue;
    }
    if (c === '\\') {
      i++;
      continue;
    }
    if (c === '[') {
      inClass = true;
      continue;
    }
    if (c === '(') {
      if (stack.length >= MAX_GROUP_DEPTH) return true;
      stack.push({ alt: false, quant: false });
      continue;
    }
    if (c === '|') {
      if (stack.length) stack[stack.length - 1]!.alt = true;
      continue;
    }
    if (c === ')') {
      const f = stack.pop();
      if (!f) continue;
      if (unboundedAt(i + 1) && (f.alt || f.quant)) return true; // بصمة كارثية
      if (stack.length) {
        // تبليغ للأب — أي عمق تداخل يُلتقط
        const p = stack[stack.length - 1]!;
        if (f.alt) p.alt = true;
        if (unboundedAt(i + 1) || f.quant) p.quant = true;
      }
      continue;
    }
    if (stack.length && (c === '*' || c === '+' || (c === '{' && unboundedAt(i)))) {
      stack[stack.length - 1]!.quant = true;
    }
  }
  return false;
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
    // P20/PL3-109d: حدّ طول النص المفحوص (ReDoS على النصوص الضخمة)
    const replaceSafe = opts.regex ? replace : replace.replace(/\$/g, '$$$$');
    for (const field of targets) {
      const value = field === 'arabic' ? b.arabic : b.source;
      if (!value || value.length > 50_000) continue;
      if (!re.test(value)) {
        re.lastIndex = 0;
        continue;
      }
      re.lastIndex = 0;
      // P20/PL3-109a: في الوضع الحرفي كان $& يتسرب للنص ("قطار"→"قطارقطار") — نهرّب $ إلى $$
      const after = value.replace(re, replaceSafe);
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
  targets: { blockId: string; before: TextStyle; after: TextStyle }[];
  /** النمط الموحّد لكل كتلة بعد التطبيق — المنصوص في الرقعة فقط يستبدل، غير المنصوص
   *  (وأي حقول زائدة كـeffects من PHASE 14) يبقى من نمط الكتلة القائم.
   *  [P0 إصلاح B03-B06]: القديم كان after = {...baseStyle, ...patch.style} جملة
   *  واحدة لكل الكتل — فكان أمر الوكيل {style:{}} يمحو الكومة (مقيس: 14→13
   *  مفتاحاً — «حذف صامت» ينقض «style persist» من FR-T4-016). */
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
  // P14-CP2 (إصلاح [P0] محو الكومة — B03/B06/E07): after لكل كتلة من نمطها
  // القائم — {...baseStyle, ...b.style, ...patch.style}: القاعدة تملأ غائبات
  // الحقول الأساسية، ونمط الكتلة يواصل حقه، والرقعة تستبدل ما سمّته فقط عمداً
  // (عقد Partial<TextStyle> التصريحي :177). «توحيد كامل» متاح بتمرير TextStyle
  // كاملاً في patch.style. مقيس A/B حياً (B06 §3): كتلة {Amiri, 24, effects}
  // + رقعة {color} ⇒ القديم: افتراضيات+محو (14→13) · الجديد: 24/Amiri/effects
  // بالبت/color ✓ — وكومة {style:{}} الوكيل ⇒ effects باقية (14→14).
  const targets = blocks.map((b) => ({
    blockId: b.id,
    before: { ...b.style },
    after: { ...baseStyle, ...b.style, ...patch.style } as TextStyle,
  }));
  return { targets, after: targets[0]?.after ?? { ...baseStyle }, inverse: targets.map((t) => ({ blockId: t.blockId, before: { ...t.before } })) };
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
  const lines: string[] = ['# ZENITH text export v2', ''];
  for (const e of entries) {
    lines.push(`@@page ${e.pageId} @@region ${e.regionId ?? '-'}`);
    // P23/PL3-109c: \u0647روب متماثل — الشرطة المائلة نفسها تُهرّب: «\n» حرفياً في نص المستخدم
    // (مثل C:\new) كان يُصدّر بلا هروب ثم يُفك عند الاستيراد إلى سطر جديد فعلي: تلف صامت
    lines.push(`SRC: ${escapeTxt(e.sourceText)}`);
    lines.push(`AR : ${escapeTxt(e.arabicText)}`);
    lines.push('');
  }
  return lines.join('\n');
}

/** P23/PL3-109c: الهروب يجب أن يكون تقابلاً — الشرطة المائلة نفسها تُهرّب أولاً (مرور واحد — منع إعادة هروب المُهرّب) */
function escapeTxt(s: string): string {
  return s.replace(/\\|\n/g, (c) => (c === '\n' ? '\\n' : '\\\\'));
}

/** هروب مجهول يُترك حرفياً — التوافق مع ملفات v1 القديمة */
function unescapeTxt(s: string): string {
  return s.replace(/\\(.)/g, (_m, c: string) => (c === 'n' ? '\n' : c));
}

export function importTextsTxt(content: string): TextExportEntry[] {
  const entries: TextExportEntry[] = [];
  // P23/PL3-109c: التقسيم عند بداية السطر فقط (^) — «@@page» داخل نص المستخدم كان يقطع السجل
  const blocks = content.split(/(?=^@@page )/m).filter((b) => b.startsWith('@@page '));
  for (const b of blocks) {
    const head = b.match(/^@@page (\S+) @@region (\S+|-)/);
    if (!head) continue;
    const src = b.match(/^SRC: (.*)$/m);
    const ar = b.match(/^AR : (.*)$/m);
    entries.push({
      pageId: head[1]!,
      regionId: head[2] === '-' ? null : head[2]!,
      sourceText: src ? unescapeTxt(src[1]!) : '',
      arabicText: ar ? unescapeTxt(ar[1]!) : '',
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
  // P20/PL3-109b: كانت تُلحق ألفاً بكل كلمة ("مرحبا"→"امرحبا") — إفساد نص موثّق.
  // العربية لا تملك حالة أحرف: capitalize = لا تغيير للكلمات العربية، واللاتينية تُكبّر أول حرف فقط.
  return text.replace(/\p{L}+/gu, (w) => (/\p{Script=Arabic}/u.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()));
}
