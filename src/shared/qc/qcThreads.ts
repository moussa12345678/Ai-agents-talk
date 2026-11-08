// ═══════════════════════════════════════════════════════════════════════════
// src/shared/qc/qcThreads.ts — P20-R3 (مجمّع خيوط QC الكاملة)
// ═══════════════════════════════════════════════════════════════════════════
// بند القبول #12 المؤجل («خيوط QC الكاملة»): تحذيرات الأنابيب التي تكتبها
// مرحلة التنضيد في قناة job_events 'warn' (runtime.ts:538-731 — مصفوفة
// invalidWarnings) كانت تُعرض سطراً سطراً في قائمة المراجعة (P19-R3) بلا تجميع
// ولا حكم. هذه الوحدة هي الطبقة النقية فوقها: تحليل السلاسل الحرفية إلى خيوط
// مصنّفة (كود مستقر + blockId + شدة) وتجميعها إلى ملخص واحد يستهلكه المحرر.
//
// مصدر الحقيقة حرفي: كل قالب هنا منقول بتّياً من runtime.ts (السطور 599-717)
// لا مخترَع — البادئات الأربع المتعاقد عليها (ADR-0015): OVERFLOW_GEO /
// OVERFLOW_INK / MINFONT_FLOOR / SHAPE_INVALID، وبقية البادئات المستقرة:
// EFFECTS_INVALID / CJK_FONT_MISSING / DIGIT_POLICY_APPLIED، والقوالب غير
// المسبوقة: عوازل الاتجاه `عوازل اتجاه غير متوازنة (<id>): …`، والتوفو
// `كتلة <id>: توفو N (U+…)`، وتحذيرات الخط `كتلة <id>: …`، والكتلة المرفوضة
// `كتلة <id>: CODE:field, …`. أسطر qc الصفحية (`صفحة N: …` — runtime.ts:748-756)
// ليست خيوط كتل فتُهمَل (null) بالتصميم — بلا بادئة كود ولا `كتلة`.
//
// النقاء عقد (نمط isolates.ts): صفر استيرادات · لا قاعدة بيانات ولا fs ولا
// DOM ولا شبكة ولا ساعة — تحليل سلاسل فقط. حتمي: نفس المدخلات ⇒ نفس الناتج
// بالبت. NaN-safe بنيوياً: لا أرقام تُحلَّل إطلاقاً — كل ما يُستخرج سلاسل،
// والمدخل غير النصي (رد IPC شاذ) يُتخطى لا يرمي.
// ═══════════════════════════════════════════════════════════════════════════

/** إصدار عقد الخيوط — يُختم في التقارير مستقبلاً (نمط insc:v1) */
export const QC_THREADS_VERSION = 'qc:v1';

/** رمز خيط QC — البادئة المستقرة أو نمط القالب غير المسبوق */
export type QcThreadCode =
  | 'OVERFLOW_GEO'        // فيض هندسي — الشريط المشتق/الافتراضي (ADR-0015)
  | 'OVERFLOW_INK'        // فيض حبري — inkBottomPx يتجاوز قاع الشريط (ADR-0015)
  | 'MINFONT_FLOOR'       // استنفاد الملاءمة عند أرضية القراءة 10px (ADR-0015)
  | 'SHAPE_INVALID'       // مضلع فقاعة فاسد ⇒ صندوق محيط بديل (ADR-0015)
  | 'EFFECTS_INVALID'     // كومة تأثيرات سقطت/حشية اصطدمت/دوران هرب (P14-CP4)
  | 'CJK_FONT_MISSING'    // محارف CJK بلا خط يغطيها (P15 C01-9)
  | 'DIGIT_POLICY_APPLIED'// سياسة أرقام مُطبَّقة بشفافية (P15 — إعداد صريح)
  | 'ISOLATE_IMBALANCE'   // عوازل اتجاه غير متوازنة (P18-R1 D5 — استشاري)
  | 'TOFU'                // غليفات مفقودة تُرسم مربعات (PHASE 10 S4-004)
  | 'FONT_WARNING'        // تحذيرات حل الخط/الضبط (S4-003 · P12-E07)
  | 'BLOCK_INVALID'       // مدخل فاسد ⇒ رفض التنضيد كلياً (NEW-03-01/03)
  | 'UNKNOWN';            // بادئة كود مستقبلية غير معروفة — تظهر لا تُخفى

/** خيط واحد — سطر تحذير مصنّف */
export interface QcThread {
  /** الرمز المستقر — مفاتيح التجميع */
  code: QcThreadCode;
  /** معرّف الكتلة من `كتلة <id>:` أو `(<id>)` للعوازل — null عند الغيام الدفاعي */
  blockId: string | null;
  /** شدة الخيط — انظر تعيين الشدات أدناه */
  severity: 'review' | 'info';
  /** السطر الخام كما دُفع — بلا أي تحويل (قابل للتثبيت عبر الآليات) */
  raw: string;
}

// ── تعيين الشدات (مستنتج من دلالات runtime.ts لكل قالب — موثق خيطاً خيطاً) ──
// 'review' (عيب مخرجات يراه القارئ / قرار بشري):
//   OVERFLOW_GEO      — النص يفيض هندسياً عن الفقاعة: عيب مرئي عند التصدير (#12).
//   OVERFLOW_INK      — الحبر يُقصّ عند التصدير: عيب مرئي صريح في القالب.
//   MINFONT_FLOOR     — أرضية القراءة استُنفدت والنص ما زال يفيض: لا حل آلي
//                        يتبقى (صغّر النص/وسّع الفقاعة/حرّر النص) — «يتطلب
//                        مراجعة بشرية» حرفياً في القالب (runtime.ts:698).
//   SHAPE_INVALID     — المضلع فاسد فالملاءمة على الصندوق المحيط تقريبية:
//                        المستخدم يملك إصلاح شكل الفقاعة.
//   EFFECTS_INVALID   — الكومة سقطت كلياً أو حشيتها اصطدمت أو الدوران أخرج
//                        الحبر: المرسوم ينحرف عن قصد المستخدم صراحة.
//   CJK_FONT_MISSING  — ستُصدَّر مربعات توفو ما لم يُضَف خط CJK: عيب مرئي
//                        محتوم مع إرشاد الإصلاح في السطر نفسه.
//   TOFU              — غليفات مفقودة تُرسم مربعات: عيب مرئي مباشر.
//   ISOLATE_IMBALANCE — المحرك يغلق العوازل ضمنياً (X9a) ويعيد ترتيب ذيل
//                        السطر: انحراف مرئي عن النص المكتوب — استشاري في
//                        المحرك لكنه مرئي فيخرج للمراجعة.
//   FONT_WARNING      — إحلال عائلة مجهولة/تحذيرات ضبط: الخط المرسوم ينحرف
//                        عن العائلة المطلوبة — مرئي.
//   BLOCK_INVALID     — التنضيد رُفض كلياً: الكتلة بلا تخطيط أصلاً (أسوأ
//                        مخرج) — إعلان NEW-03-01/03 صريح.
//   UNKNOWN           — بادئة غير مفهومة: fail-visible — تحذير لم نفهمه
//                        يُعرض للمراجعة لا يُبتلع صمتاً.
// 'info' (شفافية لا عيب):
//   DIGIT_POLICY_APPLIED — سياسة أرقام طبّقها التنضيد بإعداد صريح من
//                        المستخدم (النص المخزن لم يُمسّ — runtime.ts:662-667
//                        يقول صراحة: «إعداد صريح من المستخدم لا عيب مراجعة»).
const SEVERITY: Readonly<Record<QcThreadCode, 'review' | 'info'>> = {
  OVERFLOW_GEO: 'review',
  OVERFLOW_INK: 'review',
  MINFONT_FLOOR: 'review',
  SHAPE_INVALID: 'review',
  EFFECTS_INVALID: 'review',
  CJK_FONT_MISSING: 'review',
  DIGIT_POLICY_APPLIED: 'info',
  ISOLATE_IMBALANCE: 'review',
  TOFU: 'review',
  FONT_WARNING: 'review',
  BLOCK_INVALID: 'review',
  UNKNOWN: 'review',
};

// ── الأنماط الحرفية (من runtime.ts بتّياً) ──

/** بادئة كود مستقرة: `CODE:…` — CODE محارف إنجليزية علوية/أرقام/شرطات فقط */
const CODE_PREFIX_RE = /^([A-Z][A-Z0-9_]*):(.*)$/;

/** `كتلة <id>: ` — المعرف كسول حتى أول «نقطتين ومسافة» فلا تنكسر معرفات
 *  تحوي نقطتين (مثل tb:tr-x من مسار الترجمة — runtime.ts:525) */
const BLOCK_HEAD_RE = /^كتلة (.*?): /;

/** العوازل: `عوازل اتجاه غير متوازنة (<id>): …` (runtime.ts:599) */
const ISOLATE_RE = /^عوازل اتجاه غير متوازنة \(([^)]+)\): /;

/** التوفو: `كتلة <id>: توفو N (U+… …)` (runtime.ts:640) — العدّ رقم والنقاط U+ */
const TOFU_RE = /^كتلة (.*?): توفو \d+(?: \(|$)/;

/** الكتلة المرفوضة: `كتلة <id>: CODE:field[, CODE:field…]*` (runtime.ts:631) —
 *  code علوية شرطية وfield حقل camelCase يبدأ محرفاً صغيراً (عقد
 *  ValidationIssue — validation.ts: text/w/h/fontSize/…). تحذيرات الخط
 *  المجاورة (FONT_FAMILY_UNKNOWN:Noto Naskh Arabic (…) · KASHIDA_JUSTIFIED_LINE:2
 *  · LETTER_SPACING_ARABIC_JOINS: …) لا تطابق هذا النمط كاملاً فتسقط في
 *  FONT_WARNING — التمييز بنيوي لا بقائمة أكواد مغلقة (صمود أمام أكواد
 *  تحقق مستقبلية؛ الحالة الرمادية الوحيدة: عائلة احتياط بكلمة صغيرة واحدة
 *  بلا مسافة — نادرة وموثقة هنا). */
const BLOCK_INVALID_TAIL_RE =
  /^[A-Z][A-Z0-9_]*:[a-z][a-zA-Z0-9]*(?:, [A-Z][A-Z0-9_]*:[a-z][a-zA-Z0-9]*)*$/;

/** الرموز المسبوقة المعروفة — ما عداها من بادئات علوية ⇒ UNKNOWN (fail-visible) */
const KNOWN_CODES: ReadonlySet<string> = new Set([
  'OVERFLOW_GEO',
  'OVERFLOW_INK',
  'MINFONT_FLOOR',
  'SHAPE_INVALID',
  'EFFECTS_INVALID',
  'CJK_FONT_MISSING',
  'DIGIT_POLICY_APPLIED',
]);

/** استخراج معرّف الكتلة من ذيل سطر مسبوق — `كتلة <id>: …` أو null دفاعياً */
function blockIdOf(tail: string): string | null {
  const m = tail.match(BLOCK_HEAD_RE);
  return m?.[1] ?? null;
}

/**
 * تحليل سطر تحذير واحد إلى خيط QC — قوالب runtime.ts الحرفية فقط.
 * أولوية الفحص: البادئة العلوية ⇒ العوازل ⇒ `كتلة <id>: توفو` ⇒
 * `كتلة <id>: CODE:field` ⇒ `كتلة <id>: …` (تحذير خط بالاستبعاد — منتجو
 * `كتلة` غير المسبوقة في runtime.ts هم التوفو/المرفوض/تحذيرات الخط حصراً).
 * ما لا يطابق شيئاً (أسطر qc الصفحية `صفحة N: …`، سلاعب أجنبية، فراغ)
 * ⇒ null — لا خيط قسري أبداً.
 */
export function parseQcThread(line: string): QcThread | null {
  if (typeof line !== 'string' || line.length === 0) return null;

  // 1) بادئة كود مستقرة — الأربعة المتعاقد عليها + الثلاث المستقرة، وغير
  //    المعروف ⇒ UNKNOWN (بادئة مستقبلية تُجمَّع بلا صمت).
  const prefixed = line.match(CODE_PREFIX_RE);
  if (prefixed) {
    const code = prefixed[1]!;
    const known = KNOWN_CODES.has(code);
    return {
      code: known ? (code as QcThreadCode) : 'UNKNOWN',
      blockId: blockIdOf(prefixed[2]!),
      severity: known ? SEVERITY[code as QcThreadCode]! : SEVERITY.UNKNOWN,
      raw: line,
    };
  }

  // 2) العوازل — المعرف بين قوسين مباشرة بعد البادئة العربية الثابتة.
  const isol = line.match(ISOLATE_RE);
  if (isol) {
    return { code: 'ISOLATE_IMBALANCE', blockId: isol[1]!, severity: SEVERITY.ISOLATE_IMBALANCE, raw: line };
  }

  // 3) رأس كتلة غير مسبوق — توفو، ثم كتلة مرفوضة، ثم تحذير خط بالاستبعاد.
  const head = line.match(BLOCK_HEAD_RE);
  if (head) {
    const id = head[1]!;
    if (TOFU_RE.test(line)) {
      return { code: 'TOFU', blockId: id, severity: SEVERITY.TOFU, raw: line };
    }
    if (BLOCK_INVALID_TAIL_RE.test(line.slice(head[0]!.length))) {
      return { code: 'BLOCK_INVALID', blockId: id, severity: SEVERITY.BLOCK_INVALID, raw: line };
    }
    return { code: 'FONT_WARNING', blockId: id, severity: SEVERITY.FONT_WARNING, raw: line };
  }

  // 4) لا نمط — ليس خيطاً (أسطر صفحية/أجنبية/ضوضاء) ⇒ null.
  return null;
}

/** ملخص التجميع — عدّات وأحكام جاهزة للعرض */
export interface QcSummary {
  /** الخيوط بترتيب الإدخال — حتمي (لا فرز: نفس المدخل ⇒ نفس الترتيب) */
  threads: QcThread[];
  /** العدّ حسب الرمز — مفاتيحه رموز الخيوط الحاضرة حصراً بترتيب أول ظهور */
  counts: Record<string, number>;
  /** عدد خيوط 'review' */
  reviewCount: number;
  /** عدد خيوط 'info' */
  infoCount: number;
  /** 'review' ⇐ reviewCount > 0 (خيط مراجعة واحد يكفي) · وإلا 'clean' */
  verdict: 'clean' | 'review';
}

/**
 * تجميع أسطر التحذير إلى ملخص QC — الأسطر غير المطابقة (null) تُتخطى بصمت
 * (ضوضاء قناة الأحداث ليست خيوطاً)، والمدخل غير النصي يُتخطى دفاعياً
 * (NaN-safe: لا تحليل أرقام ولا رمي). ترتيب threads هو ترتيب الإدخال.
 */
export function aggregateQc(lines: readonly string[]): QcSummary {
  const threads: QcThread[] = [];
  const counts: Record<string, number> = {};
  let reviewCount = 0;
  let infoCount = 0;
  for (const line of lines) {
    if (typeof line !== 'string') continue; // رد IPC شاذ — تخطٍّ لا رمي
    const th = parseQcThread(line);
    if (th === null) continue; // ليس خيطاً — صفحي/أجنبي/فراغ
    threads.push(th);
    counts[th.code] = (counts[th.code] ?? 0) + 1;
    if (th.severity === 'review') reviewCount++;
    else infoCount++;
  }
  return {
    threads,
    counts,
    reviewCount,
    infoCount,
    verdict: reviewCount > 0 ? 'review' : 'clean',
  };
}
