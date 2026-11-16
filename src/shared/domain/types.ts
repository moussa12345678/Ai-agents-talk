// Zenith unified domain model — المصدر الوحيد للحقيقة للكيانات (PHASE 10)
// قواعد: كل كيان نصي يحمل direction/script · النص الأصلي منفصل عن المترجم · غياب الترجمة لا يبطل المشروع.

export type WorkMode = 'editing' | 'translation';
// STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): مستويات الاستقلالية السلوكية الخمسة
// المجمدة — كانت القيمة القديمة ('full-auto'|'ai-assisted'|'manual') مخزّنة في
// ثلاثة مواضع ومنفَّذة في صفر (S6-N). الاتحاد الجديد هو عقد السلوك الوحيد:
//   L0 اقتراح-فقط (صفر تنفيذ/صفر بوابة) · L1 تأكيد-لفعل · L2 تأكيد-لصفحة
//   (الحلقات الصفحية تؤكد كل صفحة؛ الأفعال غير الحلقية تؤكد مرة) ·
//   L3 فصل-ذاتي-بطابور (البنود تُعرض في الملاحظة) · L4 صامت (الطابور مؤجل
//   لا متجاوز — البنود تُسجَّل في الطابور بلا تعداد تفاعلي).
// القبول يبقى بشرياً في كل المستويات (قانون L5) — لا مستوى يرقّي ناتجاً أبداً.
export type AutonomyLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4';

/** STAGE 06 · PHASE 05 (FR-T6-015): تطبيع قيمة الاستقلالية على كل حد قراءة —
 * القيم القديمة (full-auto/ai-assisted/manual) تُخزَّن في قواعد موجودة فتُسقط
 * على أقرب مستوى مجمد (manual→L0 · ai-assisted→L1 · full-auto→L3)؛ كل قيمة
 * أخرى (بما فيها المفقودة) تسقط على L0 — الفشل إلى التحفظ لا إلى التصعيد. */
export function normalizeAutonomyLevel(v: unknown): AutonomyLevel {
  if (v === 'L0' || v === 'L1' || v === 'L2' || v === 'L3' || v === 'L4') return v;
  if (v === 'full-auto') return 'L3';
  if (v === 'ai-assisted') return 'L1';
  return 'L0'; // 'manual' وكل مجهول — الأشد تحفظاً
}

export const AUTONOMY_LEVELS: readonly AutonomyLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4'] as const;
export type Actor = 'user' | 'agent';

export type RegionType =
  | 'dialogue'
  | 'narration'
  | 'caption'
  | 'thought'
  | 'sfx'
  | 'small-text'
  | 'outside-bubble'
  | 'signature';

export type TextDirection = 'rtl' | 'ltr';
export type TextOrientation = 'horizontal' | 'vertical';
export type TextLanguage = 'ja' | 'ko' | 'zh' | 'en' | 'ar' | 'mixed' | 'unknown';

export interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ProjectMeta {
  id: string;
  name: string;
  dirPath: string;
  createdAt: string;
  updatedAt: string;
  mode: WorkMode;
  sourceLang: TextLanguage;
  targetLang: 'ar';
  autonomy: AutonomyLevel;
  revision: number;
}

export interface Chapter {
  id: string;
  title: string;
  order: number;
  mode: WorkMode | null;
}

export interface Page {
  id: string;
  chapterId: string;
  order: number;
  fileName: string;
  originalPath: string;
  width: number;
  height: number;
  hash: string;
  mode: WorkMode | null;
  // STAGE 06 · PHASE 03 (FR-T6-001): 'failed' — صفحة فشلت داخل تشغيلة (سببها في
  // job_events بحدث page-failed)؛ ليست محطة محتوى بل علامة خرج قابلة للإصلاح:
  // إعادة التشغيل تعيد معالجتها (تخطي الاستئناف يشمل 'exported' حصراً)
  status: 'imported' | 'edited' | 'typeset' | 'exported' | 'failed';
}

export interface TextRegion {
  id: string;
  pageId: string;
  type: RegionType;
  bbox: BBox;
  polygon: number[][] | null;
  direction: TextDirection;
  script: 'arabic' | 'latin' | 'cjk' | 'mixed';
  orientation: TextOrientation;
  language: TextLanguage;
  bubbleId: string | null;
  confidence: number | null;
  locked: boolean;
  editStatus: 'new' | 'edited' | 'approved';
  procStatus: 'pending' | 'ocr' | 'translated' | 'typeset' | 'failed';
}

export interface SpeechBubble {
  id: string;
  pageId: string;
  kind: 'speech' | 'thought' | 'box';
  polygon: number[][];
}

export type LayerKind = 'original' | 'clean' | 'repair' | 'text' | 'mask-overlay';

export interface Layer {
  id: string;
  pageId: string;
  kind: LayerKind;
  name: string;
  order: number;
  visible: boolean;
  opacity: number;
  origin: Actor;
  bbox: BBox | null;
}

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  align: 'start' | 'center' | 'end' | 'justify';
  color: string;
  outlineColor: string | null;
  outlineWidth: number;
  /** ارتفاع السطر (PHASE 12 — قرار P12-B02/B07): رقمي = مضاعف em كما هو |
   *  'normal' = امتداد hhea الكامل (asc + lineGap + |desc|)/upem للخط الأساسي المحلول
   *  — استهلاك lineGap الوحيد المشروع (CSS normal). يُحل مرة في layout() عبر
   *  resolveLineHeightEm قبل fits/lineH؛ البوابة الرقمية [0.5، 8] تبقى للرقمي فقط.
   *  الافتراضي يبقى 1.6 (رقم ⊂ الاتحاد — صفر انزياح للبيانات القائمة). */
  lineHeight: number | 'normal';
  /** تباعد الحروف (PHASE 11 — S4-011): كسر em من fontSize (0 = عادي، السالب تتباعد).
   *  يُستهلك عند حدود العناقيد المخطوطية فقط — الحركات لا تتباعد عن قواعدها،
   *  ولام-ألف عنقود واحد. بلا حاشية بداية/نهاية سطر (CSS Text 3 §7.2).
   *  البوابة: [LETTER_SPACING_MIN، LETTER_SPACING_MAX] = [−0.25، 4] em. */
  letterSpacing: number;
  direction: TextDirection;
  autofit: boolean;
  minFontSize: number;
}

export interface TextBlock {
  id: string;
  layerId: string;
  regionId: string | null;
  text: string;
  style: TextStyle;
  renderedAt: string | null;
}

export interface OcrResult {
  id: string;
  regionId: string;
  sourceText: string;
  language: TextLanguage;
  confidence: number;
  providerId: string;
  createdAt: string;
}

export type TranslationStatus = 'draft' | 'approved' | 'rejected';

export interface Translation {
  id: string;
  regionId: string;
  ocrResultId: string | null;
  sourceText: string;
  arabicText: string;
  providerId: string;
  model: string | null;
  status: TranslationStatus;
  alternatives: string[];
  createdAt: string;
}

export interface Character {
  id: string;
  projectId: string;
  name: string;
  names: string[];
  gender: string | null;
  relationships: { toCharacter: string; kind: string }[];
  speechStyle: string | null;
}

export interface GlossaryEntry {
  id: string;
  projectId: string;
  source: string;
  targetAr: string;
  note: string | null;
}

export interface StoryContext {
  id: string;
  projectId: string;
  chapterId: string | null;
  summary: string;
  keywords: string[];
  createdAt: string;
}

export interface Mask {
  id: string;
  pageId: string;
  layerId: string | null;
  regionId: string | null;
  kind: 'clean' | 'repair' | 'inpaint';
  polygon: number[][];
  source: 'ai' | 'manual';
}

export interface FontProfile {
  id: string;
  projectId: string | null;
  name: string;
  family: string;
  size: number;
  fallbackChain: string[];
}

export interface SerializedCommand {
  kind: string;
  payload: unknown;
  inverse: unknown;
  label: string;
  actor: Actor;
  providerId: string | null;
  ts: number;
}

export interface HistoryEntry extends SerializedCommand {
  id: string;
  projectId: string;
  pageId: string | null;
  revision: number;
}

export type JobStatus =
  | 'queued'
  | 'running'
  | 'paused'
  | 'awaiting-user'
  | 'completed'
  // STAGE 06 · PHASE 03 (FR-T6-001): الفصل انتهى مساره والصفحات السليمة أُنجزت —
  // مع صفحات فاشلة موثقة بحدث page-failed لكل منها
  | 'completed-with-failures'
  | 'failed'
  | 'cancelled'
  // STAGE 06 · PHASE 03 (FR-T6-002): مسح إقلاعي — مهمة حية متقادمة من جلسة منهارة
  // (queued/running/paused/awaiting-user) عُلّمت interrupted مع حدث job-interrupted
  | 'interrupted'
  | 'stopped';

export type PipelineKind = 'editing' | 'translation';
export type StepId =
  | 'import'
  | 'editing'
  | 'detection'
  | 'ocr'
  | 'context'
  | 'translation'
  | 'cleanup'
  | 'typesetting'
  | 'qc'
  | 'export';

export interface StepState {
  id: StepId;
  // STAGE 06 · PHASE 03 (FR-T6-001): 'done-with-failures' — الخطوة أكملت دورتها
  // مع عزل صفحات فاشلة داخلها (بقية الصفحات نجحت)؛ الصفحات الفاشلة في
  // failedPages تستبعد من الخطوات اللاحقة بالتهيئة نفسها
  status: 'pending' | 'running' | 'done' | 'done-with-failures' | 'skipped' | 'failed' | 'awaiting-user';
  retries: number;
  error: string | null;
  providerId: string | null;
}

export interface JobRecord {
  id: string;
  projectId: string;
  chapterId: string | null;
  pageIds: string[];
  pipeline: PipelineKind;
  mode: WorkMode;
  status: JobStatus;
  steps: StepState[];
  currentStep: StepId | null;
  currentPageId: string | null;
  progress: { done: number; total: number };
  error: string | null;
  startedAt: string | null;
  endedAt: string | null;
}

export interface JobEvent {
  id: string;
  jobId: string;
  ts: number;
  kind:
    | 'job-started'
    | 'step-started'
    | 'step-done'
    | 'step-skipped'
    | 'step-failed'
    | 'page-started'
    | 'page-done'
    // STAGE 06 · PHASE 03 (FR-T6-001): عزل الصفحة — سبب الفشل لكل صفحة على حدة
    | 'page-failed'
    | 'progress'
    | 'job-paused'
    | 'job-resumed'
    | 'job-cancelled'
    | 'job-failed'
    | 'job-completed'
    // STAGE 06 · PHASE 03 (FR-T6-002): المسح الإقلاعي — توثيق تعليم المتقادم
    | 'job-interrupted'
    | 'warn';
  data: Record<string, unknown>;
}

export interface ExportJob {
  id: string;
  projectId: string;
  format: 'psd' | 'png' | 'jpg' | 'pdf' | 'cbz' | 'zip';
  targetPath: string;
  pages: string[];
  status: 'pending' | 'running' | 'completed' | 'failed';
  error: string | null;
}

// ---- Agent ----

export type AgentTask =
  | 'idle'
  | 'analyzing'
  | 'detecting'
  | 'translating'
  | 'cleaning'
  | 'typesetting'
  | 'reviewing'
  | 'exporting';

export interface AgentState {
  projectId: string | null;
  task: AgentTask;
  currentPageId: string | null;
  phase: string | null;
  detectedRegions: number;
  completedOps: number;
  failedOps: number;
  pendingOps: number;
  providerId: string | null;
  retryCount: number;
  confidence: number | null;
  chapterProgress: { done: number; total: number };
  reviewQueue: { pageId: string; reason: string }[];
  running: boolean;
  paused: boolean;
  /** STAGE 06 · PHASE 05 (FR-T6-015 · L9): مرآة عرض فقط لمستوى استقلالية
   *  المشروع عند آخر لقطة — مصدر الحقيقة الوحيد project_index.autonomy
   *  (يُقرأ لقطة واحدة عند بدء كل تشغيل — ممنوع إعادة قراءته صفحة-بصفحة).
   *  لا يقرأه أي مسار سلوكي. */
  autonomy: AutonomyLevel;
  /** STAGE 06 · PHASE 04 (FR-T6-003 · S6-A): مهمة التشغيل الحية — يُبث لحظة
   *  إنشاء سجل المهمة (قبل أي خطوة) لا بعد اكتمالها؛ بوابة stop/pause/resume
   *  الفعالة أثناء التشغيل. قيمته الحية يملؤها hook onJobId (PipelineRunHooks)
   *  ويعود null عند السكون/الانتهاء/الإلغاء. */
  currentJobId: string | null;
  /** STAGE 06 · PHASE 05 (FR-T6-015 · L1): فعل موقوف بانتظار تأكيد بشري صريح
   *  — مستوى L1 (وL2 للأفعال غير الحلقية) يخزّن الأمر هنا ولا ينفّذه إلا
   *  عبر approve()؛ خلية «بانتظار تأكيدك» في اللوحة تقرأه. */
  pendingApproval: { command: string; intent: string; scope: string } | null;
  /** STAGE 06 · PHASE 05 (FR-T6-015 · L2): حلقة صفحية واقفة عند بوابة تأكيد
   *  الصفحة k من N — خلية «وافق على الصفحة» في اللوحة تقرأها؛ الحلقة لا
   *  تلتقط الصفحة إلا بعد approve() (أو تُلغى بالإجهاض). */
  // (W17-F/ع2) هوية صاحب البوابة — بطاقة التأكيد فوق مشروع معروف حصراً
  awaitingPageConfirm: { projectId: string; pageId: string; index: number; total: number } | null;
}

/** أنواع علم مراجعة الفقاعة (PHASE 13 — C05/E05): توحّد دلالة الفشل عبر
 *  قناتي الوكيل (reviewQueue التفاعلي) والأنابيب (jobEvent warn الدفعي —
 *  قارئه في 19/20). البادئات النصية OVERFLOW_GEO:/OVERFLOW_INK:/
 *  MINFONT_FLOOR:/SHAPE_INVALID: مستقرة بعقد للمرحلة 20 (B06). */
// P15 (C01-9 · B04-ج): العضو السادس — توفو CJK بلا خط يغطيه (قناة الوكيل كانت
// صامتة تماماً لres.tofu — B04: \.tofu لا يقابل zenithAgent إطلاقاً — وهي أخطر
// موضع لأن P15 نفسه يرفع احتمال CJK). الأعضاء الخمسة القائمة بلا تحريك (اختبارات
// اختبارات bubble-fit في agent.test.ts تثبت 3 منها حرفياً: FLOOR_REACHED/OVERFLOW_GEO/CJK_FONT_MISSING — وSHAPE_INVALID بعنوان اختبارها).
export type BubbleFlagCode = 'OVERFLOW_GEO' | 'OVERFLOW_INK' | 'FLOOR_REACHED' | 'SHAPE_INVALID' | 'EFFECTS_INVALID' | 'CJK_FONT_MISSING';

export interface AgentDecision {
  id: string;
  projectId: string;
  command: string;
  intent: string;
  scope: 'region' | 'page' | 'chapter' | 'project';
  accepted: boolean;
  /** STAGE 06 · PHASE 05 (FR-T6-015): مستوى الاستقلالية الذي جرى الأمر تحته
   *  (لقطة L9) — الصفوف القديمة قبل الهجرة v5 تحمل '' (لا مستوى مسجّلا —
   *  أمين للتاريخ الموجود، لا يُخترع لها مستوى بأثر رجعي). */
  level: string;
  createdAt: string;
}

/** حل الوضع: الصفحة ← الفصل ← المشروع */
export function resolveMode(page: WorkMode | null, chapter: WorkMode | null, project: WorkMode): WorkMode {
  return page ?? chapter ?? project;
}

export const DEFAULT_TEXT_STYLE: TextStyle = {
  fontFamily: 'Noto Naskh Arabic',
  fontSize: 18,
  bold: false,
  italic: false,
  align: 'center',
  color: '#111111',
  outlineColor: null,
  outlineWidth: 0,
  lineHeight: 1.6,
  letterSpacing: 0,
  direction: 'rtl',
  autofit: true,
  minFontSize: 10,
};
