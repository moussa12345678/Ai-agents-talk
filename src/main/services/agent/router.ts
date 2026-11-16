// CommandRouter — فهم أوامر العربية الطبيعية مع النطاقات (أساس PHASE 20 — قواعدية؛ LLM عبر البوابة في L5)
// النطاق الافتراضي الآمن: صفحة (لا يطبق تغيير على فصل كامل ما لم يذكر صراحة).
import type { ParsedAgentCommand } from '@shared/contracts/ipc';

interface Rule {
  re: RegExp;
  intent: ParsedAgentCommand['intent'];
  defaultScope: ParsedAgentCommand['scope'];
}

const RULES: Rule[] = [
  { re: /حر[ّر]?\s*(هذا\s*)?الفصل\s*بالكامل|حر[ّر]?\s*الفصل/, intent: 'run-pipeline', defaultScope: 'chapter' },
  { re: /اكتشف|حد[ّد]?\s*(جميع\s*)?(النصوص|الفقاعات)/, intent: 'detect', defaultScope: 'page' },
  { re: /أزل\s*(جميع\s*)?النصوص|نظ[ّف]?\s*(جميع\s*)?الخلفيات/, intent: 'cleanup', defaultScope: 'chapter' },
  { re: /ضع\s*(جميع\s*)?النصوص|أعد\s*تنضيد|انضد|رت[ّب]?\s*(النصوص|الحوارات)/, intent: 'typeset', defaultScope: 'chapter' },
  { re: /صحح\s*(جميع\s*)?(أخطاء\s*)?التنسيق|أصلح\s*(النصوص\s*)?الخارجة/, intent: 'fix-formatting', defaultScope: 'chapter' },
  { re: /اجعل\s*(جميع\s*)?الخطوط\s*متناسقة|طب[ّق]?\s*(هذا\s*)?الخط\s*(على\s*(الفصل|المشروع))?/, intent: 'apply-font', defaultScope: 'chapter' },
  { re: /راجع\s*(جميع\s*)?(الصفحات|الصفحات\s*التي\s*تحتوي\s*على\s*أخطاء)/, intent: 'review', defaultScope: 'chapter' },
  { re: /لا\s*تترجم|التحرير\s*فقط/, intent: 'set-mode-editing', defaultScope: 'chapter' },
  { re: /فع[ّل]?\s*الترجمة|ترجم\s*(هذا\s*)?الفصل/, intent: 'set-mode-translation', defaultScope: 'chapter' },
  { re: /احتفظ\s*بهذه\s*الفقاعة|لا\s*تعد[ّ]?ل\s*هذه\s*(المنطقة|الفقاعة)|ثب[ّ]?ت\s*(هذه\s*)?(المنطقة|الفقاعة)/, intent: 'lock-region', defaultScope: 'region' },
  { re: /ألغ[ِ]?\s*التثبيت|فك\s*تثبيت/, intent: 'unlock-region', defaultScope: 'region' },
  { re: /أعد\s*معالجة\s*(الصفحات\s*التي\s*فشل|هذه\s*الصفحة)?/, intent: 'retry-page', defaultScope: 'page' },
  { re: /^(توقف|أوقف|اقطع)$/, intent: 'stop', defaultScope: 'page' },
  // ---- LAYER 2 · PHASE 19: قواعد الوكيل الموسعة (تحرير متقدم/أقنعة/فقاعات/تدقيق) ----
  { re: /طب[ّق]?\s*(التنسيق|النمط)\s*(على\s*(الكل|الصفحة|الفصل))?|وح[ّد]?\s*التنسيق/, intent: 'batch-format', defaultScope: 'page' },
  // (W17-C/م1) «ابحث» حُذفت من التصنيف عمداً: البحث الخالص ليس استبدالاً — كانت
  // تصنّفه ثم يلتقط نمط الوكيل أول كلمة بـ-ية فينفّذ استبدالاً تدميرياً لم يُطلب
  // («ابحث عن كلمة بحر» ⇒ استبدل «كلمة» بـ«حر»). يسقط اليوم إلى unknown الصادق.
  { re: /(استبدل|استبدلي)\s*(عن)?\s*.+\s+(ب|بال|إلى)\S*|استبدل\s+الكل/, intent: 'find-replace', defaultScope: 'page' },
  { re: /(امسح|أزل|غط[ّى]?)\s+(هذه\s*)?(المنطقة|الفقاعة)\s*(بالفرشاة|بالتعبئة)?|فرشاة\s*(الإصلاح|التلبيس)/, intent: 'mask-op', defaultScope: 'region' },
  { re: /(لف[ّي]?|اجعل)\s*(النص\s*)?(يلائم|داخل)\s*(هذه\s*)?(الفقاعة|المربع)|ملاءمة\s*(النص\s*)?(للفقاعة|للمربع)/, intent: 'bubble-fit', defaultScope: 'region' },
  { re: /(اربط|أسر)\s*(هذه\s*)?(المنطقة|النص)\s*(بالفقاعة)?|اربط\s*(النص\s*)?بالفقاعة/, intent: 'region-edit', defaultScope: 'region' },
  { re: /دق[ّق]?\s*(الترجمات|الترجمة)|راجع\s*(الترجمات\s*)?لغويا/, intent: 'proofread', defaultScope: 'chapter' },
  { re: /(اقترح|أرني)\s*(بدائل|صياغات\s*بديلة)|راجع\s*البدائل/, intent: 'review-alternatives', defaultScope: 'page' },
];

export function parseAgentCommand(raw: string): ParsedAgentCommand {
  const text = raw.trim().replace(/\s+/g, ' ');
  const scope = detectScope(text);

  // "دون ترجمة / بدون ترجمة" بعد أمر تحرير → مسار تحرير فقط
  const noTranslate = /دون\s*ترجمة|بدون\s*ترجمة/.test(text);

  for (const rule of RULES) {
    if (rule.re.test(text)) {
      const finalScope: ParsedAgentCommand['scope'] = scope ?? rule.defaultScope;
      const params: Record<string, unknown> = {};
      if (rule.intent === 'run-pipeline') params.pipeline = noTranslate ? 'editing' : 'translation';
      if (rule.intent === 'detect') params.includeBubbles = /فقاعات/.test(text);
      if (rule.intent === 'apply-font') params.fontFamily = extractFont(text);
      return { intent: rule.intent, scope: finalScope, params };
    }
  }
  return { intent: 'unknown', scope: scope ?? 'page', params: {} };
}

function detectScope(text: string): ParsedAgentCommand['scope'] | null {
  if (/هذه\s*(المنطقة|الفقاعة)|المنطقة\s*المحددة/.test(text)) return 'region';
  if (/الفصل|كامل\s*الفصل/.test(text)) return 'chapter';
  if (/المشروع\s*بأكمله|الفصل\s*بالكامل|جميع\s*(الفصول|الصفحات)/.test(text)) return 'project';
  if (/هذه\s*الصفحة|الصفحة\s*الحالية/.test(text)) return 'page';
  return null;
}

function extractFont(text: string): string | null {
  const m = text.match(/خط\s+([\p{L}\p{N}\s]+?)(?:\s+على|\s*$)/u);
  return m ? m[1]!.trim() : null;
}
