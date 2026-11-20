// ZenithAgent — الوكيل المستقل: تنفيذ عبر نفس نواقل التحرير + إشراف كامل (أساس PHASE 20)
// (W17-E/م2 + W18-A/ع1 — رأس صادق بعد تدقيق الموجات الخمس): عمليات المحرّكات
// (find-replace/batch-format/mask-op/region-edit عبر engineDispatch) وbubble-fit
// المباشر تسجّل بactor='agent' بأثر تراجع **مخزَّن** (صف history بinverse) —
// لكن الرندرر لا يُطبّق أنواع agent:* بعد (applyInverse يغطي أنواع user فقط —
// فجوة موثقة بحدّها، إغلاقها الكامل بهجرة v6/FR-T6-018). apply-font يسجّل
// أثراً توثيقياً فقط (page_id=NULL وinverse='null' — خارج مكدس التراجع
// كلياً: استعادة الرندرر ترشّح بpageId الفعلي)؛ وحلقات الكشف/التنضيد
// والتثبيت/فك التثبيت تكتب مباشرة (upsertRegion/upsertTextBlock/UPDATE
// locked) **بلا صف تاريخ أصلاً** — فجوة معلنة لا مُنكرة. المناطق المثبتة
// (locked) لا تُمس في كل مسارات الوكيل: typeset/apply-font/الكشف التراكمي
// (لا دهس للمقفل القائم — W17-B/م3) تتخطاها، bubble-fit/mask-op/region-edit
// ترفضها، وfind-replace/batch-format يستثنيانها عبر معامل الاستثناء المحركي
// (excludeRegionIds — W14-C/م2)؛ والأنبوب الشقيق يطبق العقيدة نفسها في
// ترجمته وتنظيفه وتنضيده وOCR (W17-B/م2/م4).
import type {
  AgentState,
  AgentTask,
  AutonomyLevel,
  JobRecord,
  TextRegion,
  WorkMode,
} from '@shared/domain/types';
import { normalizeAutonomyLevel } from '@shared/domain/types';
import { enqueueReviewItem, agentQueueProjection } from '../queue/queueStore';
import type BetterSqlite3 from 'better-sqlite3';
import type { ParsedAgentCommand } from '@shared/contracts/ipc';
import type { AiGateway } from '../ai/gateway';
import { AiError } from '../ai/errors';
// STAGE 06 · PHASE 02 (FR-T6-005 · L14 · S5-002 · D9-ب): كل قراءة AI-bound عبر
// القارئ المحتوى الواحد — الرفض قبل البوابة (صفر شبكة/كلفة عند الهروب).
import { readImageRefContained } from '../ai/containedImage';
// STAGE 06 · PHASE 05 (W14-C/م6): تنقية نص الأمر قبل تخزينه — نفس redact
// المستخدم لسجلات البوابة (لا مادة مفاتيح في سطح مسجل دائم)
import { redact } from '../ai/errors';
import { ShapingService } from '../typesetting/shaping';
import { FontRegistry } from '../typesetting/fontRegistry';
import { TextLayoutEngine } from '../typesetting/layout';
import { classifyRegionShape, MIN_READABLE_FONT_PX } from '@shared/typesetting/bubbleShape';
// PHASE 14 (S17 · E02): إدراك الكومة في الملاءمة — بوابة العقد + effectAwareQuad.
import { effectAwareProfile, effectPadOf, mergePad } from '@shared/typesetting/effectPad';
import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';
import type { TextEffectStack } from '@shared/editor/ballon';
import type { ProjectService } from '../projects/projectService';
// STAGE 06 · PHASE 04 (FR-T6-003/004): خطافات التشغيل الحي من الأنبوب — jobId
// عند البدء + دفق أحداث المنسق للاستهلاك الوكيلي (نوع فقط — لا استيراد دوري:
// runtime لا يستورد الوكيل).
import type { PipelineRunHooks } from '../pipeline/runtime';
import * as engines from '../editor/engineDispatch';
import { deriveDetectionPolygon } from '../editor/maskOps';
// P15 (C01-11 · B07): خريطة language→script الموحدة — توحيد السطرين المتطابقين (DRY — B05-خطر-5).
import { scriptOf } from '@shared/domain/script';
// P18-R1 (wave-2 · D1/D5): الحلّال الموحد لصندوق النص (استيراد فقط — typesetting
// مجمد) + بوابة توازن العوازل الاستشارية من domain/isolates.
import { resolveTextBox } from '../typesetting/computeTextLayout';
import { isolateBalance } from '@shared/domain/isolates';
// P15 (F03-2/G04): fontTried يحمل مسارات مطلقة متغيرة بالآلة — basename للعرض.
import { basename } from 'node:path';
import { newId } from '../../db/database';

export const MAX_OP_RETRIES = 2;

// ── STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): عقد مستويات الاستقلالية ──

/** الأقصد التي ينفّذها السويتش فعلاً (كلفة/تخزين/تغيير) — هذه وحدها تخضع
 *  لبوابة المستوى. 'stop' فرامل الطوارئ البشرية: تعمل في كل المستويات بلا
 *  بوابة ولا تأكيد (مبدأ الإشراف: قدرة الإنسان على الإيقاف لا تُقيّد أبداً).
 *  الأقصد الساقطة (cleanup/review/unknown) يرفضها السويتش ذاته في كل
 *  المستويات — صفر كلفة فلا تحتاج بوابة. */
const GATED_INTENTS = new Set<string>([
  'run-pipeline',
  'detect',
  'typeset',
  'fix-formatting',
  'apply-font',
  'lock-region',
  'unlock-region',
  'retry-page',
  'set-mode-editing',
  'set-mode-translation',
  'batch-format',
  'find-replace',
  'mask-op',
  'bubble-fit',
  'region-edit',
  'proofread',
  'review-alternatives',
]);

/** الأقصد الحلقية الصفحية — عند L2 تؤكد كل صفحة داخل الحلقة (تأكيد-لصفحة)
 *  بدل تأكيد واحد للأمر؛ الأفعال غير الحلقية عند L2 تُعامل معاملة L1
 *  (تأكيد واحد قبل التنفيذ — لا صفحات تحتها). */
const PAGE_LOOP_INTENTS = new Set<string>(['detect', 'typeset', 'fix-formatting', 'run-pipeline']);

/** (W17-C + W18-C) التقاط زوج البحث/الاستبدال — النمط الوحدوي المستخدم
 *  في قصد التنفيذ **ووثيقة الموافقة** معاً (صدى الزوج في الوجهتين: المالك
 *  يرى ما سيُخزَّن حرفياً قبل الموافقة وبعدها). قواعد الصدق الثلاث:
 *  (1) «ابحث عن» ممنوعة عمداً: البحث الخالص ليس استبدالاً — كانت الروتينية
 *      تصنّفه ثم يلتقط النمط أول كلمة بـ-ية فينفّذ استبدالاً تدميرياً لم
 *      يطلبه أحد («ابحث عن كلمة بحر» ⇒ استبدل «كلمة» بـ«حر»)؛ يسقط إلى
 *      unknown الصادق.
 *  (2) (W18-C/ع1) **رفض الغموض لا تخمينه**: النمط الكسول يشق عند أول فاصل
 *      مرشح — بحث متعدد الكلمات يبدأ بكلمة بـ-ية («كلمة بحر بكلمة نحر») كان
 *      ينشق مبكراً فيبتلع جزءاً من البحث داخل البديل تدميراً. القاعدة:
 *      التنفيذ المزدوج (كسول ثم جشع) — إن اختلف الزوجان فالأمر يحتمل
 *      فاصلين ⇒ ملتبس ⇒ رفض أمين بتوجيه التنصيص؛ التنصيص («X» بـ«Y») نطاق
 *      صريح يفك أي التباس بلا تخمين.
 *  (3) (W18-C/ع2) البديل الفارغ/التطويل-فقط («استبدل X بـ» — إرسال مبكر أو
 *      قطة IME) يُرفض بصيغة الأمر لا أن يُكتب حرف تطويل في النص (التطويل
 *      U+0640 حرف تعديلي Lm يخدع \p{L} — يُستبعد قبل فحص المحتوى).
 *  التصريفات حتى 3 أحرف (استبدلوا/استبدلها…)، التطويل يُستهلك (بـ+)، «إلى»
 *  بفراغها حية، «بال» محذوفة (تلتهم «ال» التعريف)، الذيل يُقلم. */
const FIND_REPLACE_RE = /استبدل\p{L}{0,3}?\s+(.+?)\s+(?:بـ+|ب|إلى)\s*(\S.*?)(?:\s*)$/u;
const FIND_REPLACE_GREEDY = /استبدل\p{L}{0,3}?\s+(.+)\s+(?:بـ+|ب|إلى)\s*(\S.*?)(?:\s*)$/u;
const FIND_REPLACE_QUOTED = /استبدل\p{L}{0,3}?\s+[«"']([^«»"']+)[»"']\s*(?:بـ+|ب|إلى)\s*[«"']([^«»"']+)[»"'](?:\s*)$/u;

/** محتوى حقيقي = حرف/رقم بعد استبعاد التطويل (U+0640 حرف Lm خادع) */
function hasRealContent(s: string): boolean {
  return /[\p{L}\p{N}]/u.test(s.replace(/\u0640/g, ''));
}

type FindReplaceParse =
  | { kind: 'pair'; find: string; replacement: string }
  | { kind: 'ambiguous' }
  | { kind: 'bad-format' };

/** المصنِّف الوحدوي — الوثيقة والتنفيذ يستهلكانه فلا انحراف معايرة بينهما */
function parseFindReplace(raw: string): FindReplaceParse {
  const q = FIND_REPLACE_QUOTED.exec(raw);
  if (q) {
    const replacement = q[2]!.trim();
    if (!hasRealContent(replacement)) return { kind: 'bad-format' };
    return { kind: 'pair', find: q[1]!.trim(), replacement };
  }
  const m = FIND_REPLACE_RE.exec(raw);
  if (!m) return { kind: 'bad-format' };
  const replacement = m[2]!;
  if (!hasRealContent(replacement)) return { kind: 'bad-format' };
  const g = FIND_REPLACE_GREEDY.exec(raw);
  if (g && (g[1] !== m[1] || g[2] !== m[2])) return { kind: 'ambiguous' };
  return { kind: 'pair', find: m[1]!, replacement };
}

function proposalText(parsed: ParsedAgentCommand, ctx: { pageId: string | null; chapterId: string | null; regionId: string | null; raw: string }): string {
  // (W15-A/م5) صادقة **عائلياً**: النص يطابق ما يفعله القصد فعلاً بهذا
  // النطاق — لا ما يقوله النطاق وحده: الأفعال الحلقية لا تملك فرع project
  // (تنفيذها فصل الصفحة المعروضة أو رفض حرس النطاق)؛ set-mode-* بتسطيح
  // النطاق المعروف (region/الفارغ ⇒ المشروع كله)؛ والأفعال المقيدة بالصفحة
  // تعلن قيدها. الدقة هنا وثيقة موافقة الـL0: النص هو كل ما يراه المالك.
  const name = parsed.intent;
  const pg = ctx.pageId ? `الصفحة ${ctx.pageId.slice(0, 12)}` : null;
  const ch = ctx.chapterId ? `الفصل المعروض ${ctx.chapterId.slice(0, 12)}` : null;
  if (name === 'apply-font') {
    return 'كنت سأطبّق الخط على كل كتل نصوص المشروع (جميع الفصول — سلوك apply-font القائم)';
  }
  if (name === 'set-mode-editing' || name === 'set-mode-translation') {
    // التسطيح القائم: بلا صفحة/فصل صريحين يقلب المشروع كله — يُعلن كذلك
    const target = parsed.scope === 'page' && ctx.pageId ? `الصفحة ${pg!.slice(8)} (وضعها فقط)` : parsed.scope === 'chapter' && ctx.chapterId ? ch : 'المشروع بأكمله';
    return `كنت سأقلّب الوضع على ${target}`;
  }
  if (PAGE_LOOP_INTENTS.has(name)) {
    // لا فرع project في scopePages: التنفيذ فصل الصفحة المعروضة حصراً
    if (parsed.scope === 'page' && ctx.pageId) return `كنت سأنفّذ «${name}» على ${pg}`;
    if (ch) return `كنت سأنفّذ «${name}» على ${ch} (التنفيذ الحلقي يتبع الفصل المعروض — لا المشروع كله)`;
    return `كنت سأنفّذ «${name}» بلا فصل محدد — سيرفضه حرس النطاق قبل أي كلفة`;
  }
  // أفعال عائلة المناطق (lock-region/unlock-region/mask-op/bubble-fit/
  // region-edit): الهدف الفعلي هو المنطقة المحددة ctx.regionId — وبغيابها
  // **أول منطقة بالصفحة** عند كل النطاقات (السقوط ليس حكراً على scope=region:
  // (W16) التنفيذ يقرأ ctx.regionId ?? firstRegion في كل الأحوال فيجب أن
  // يُعلن في كل الأحوال — وثيقة الموافقة تصدق ما سيحدث لا ما يقوله النطاق)
  if (['lock-region', 'unlock-region', 'mask-op', 'bubble-fit', 'region-edit'].includes(name)) {
    // (W17-B/م5) bubble-fit يسقط إلى أول كتلة بالصفحة في **كلا** الفرعين —
    // منطقة محددة خالية من كتل تُنصَّت فعلاً على كتلة منطقة أخرى؛ والذيل
    // يُعلن. (حماية pg-null: العقد يسمح بمنطقة بلا صفحة مفتوحة)
    const tail = name === 'bubble-fit' ? ' (أو أول كتلة بالصفحة إن خلت المنطقة من كتلة)' : '';
    if (ctx.regionId) return `كنت سأنفّذ «${name}» على المنطقة ${ctx.regionId.slice(0, 12)}${pg ? ` في ${pg}` : ''}${tail}`;
    if (ctx.pageId) {
      return `كنت سأنفّذ «${name}» على أول منطقة في ${pg} — لا تحديد صريحاً فالأولى تُؤخذ${tail}`;
    }
    return `كنت سأنفّذ «${name}» — يتطلب صفحة مفتوحة وسيُرفض دونها`;
  }
  // أفعال مقيدة بالصفحة (find-replace/batch-format/retry-page/proofread/
  // review-alternatives)
  if (ctx.pageId) {
    // (W17-C/م2 + W18-C) صدى الزوج في وثيقة الموافقة — المالك يرى ما سيُخزَّن
    // حرفياً؛ الملتبس يُعلن التباسه في الوثيقة ذاتها بلا تنفيذ، والفارغ يُعلن
    // رفض صيغته — الوثيقة تصدق الحالة كلها
    if (name === 'find-replace') {
      const p = parseFindReplace(ctx.raw);
      if (p.kind === 'pair') return `كنت سأستبدل «${p.find}» بـ «${p.replacement}» في ${pg} حصراً (الفعل مقيد بالصفحة المفتوحة)`;
      if (p.kind === 'ambiguous') return `أمرك ملتبس (يحتمل فاصلَين — ضع البحث والبديل بين علامات تنصيص: استبدل «النص» بـ«البديل») — لن أنفّذه تخميناً في ${pg}`;
      return `صيغة الأمر غير مكتملة (بديل فارغ) في ${pg} — لن أنفّذ شيئاً`;
    }
    return `كنت سأنفّذ «${name}» على ${pg} حصراً (الفعل مقيد بالصفحة المفتوحة)`;
  }
  return `كنت سأنفّذ «${name}» — يتطلب صفحة مفتوحة وسيُرفض دونها`;
}

export interface PipelineRunner {
  run(
    req: {
      projectId: string;
      chapterId: string | null;
      pageIds: string[] | null;
      pipeline: 'editing' | 'translation';
      options: { runCleanup: boolean; runQc: boolean; exportFormat: string | null };
    },
    // STAGE 06 · PHASE 04 (FR-T6-003/004): خطافات الإشراف — اختيارية كي لا
    // تكسر كعوب الاختبارات القائمة (البنية الهيكلية تسمح بمعاملات أقل)
    hooks?: PipelineRunHooks,
  ): Promise<JobRecord>;
  control(jobId: string, action: 'pause' | 'resume' | 'cancel'): Promise<JobRecord>;
}

export class ZenithAgent {
  private state: AgentState = idleState();
  private currentJobId: string | null = null;
  private shaper: ShapingService | null = null;
  /** PHASE 10 (S4-003): سجل الخطوط — يُنشأ كسولاً مع المحرك */
  private fontRegistry: FontRegistry | null = null;
  // ── STAGE 06 · PHASE 04 (FR-T6-003 · S6-A/S6-D): التوكن الحي للأمر الجاري ──
  /** توكن إلغاء الأمر الجاري — يُنشأ مع كل أمر طويل ويُجهض من stop()؛ حلقات
   *  الوكيل تفحصه بين الصفحات وكل نداء بوابة يحمله (نفس عقد signal الأنبوب
   *  في runtime.ts — مواضع gateway.call الحاملة signal — المسار الصفحي كان
   *  يحمله والوكيل لا؛ تفتيش حي بالبحث عن "signal: ctx.signal"). */
  private runAbort: AbortController | null = null;
  /** بوابة الإيقاف المؤقت لحلقات الوكيل (مصفوفة القبول 8: stop/skip/resume):
   *  بين الصفحات تنتظر الحلقة عند هذه البوابة حتى resume()/stop() — كانت
   *  pause() ترقع الحالة فقط فتكذب على المستخدم أثناء detect/typeset. */
  private pauseGate: (() => void) | null = null;
  /** STAGE 06 · PHASE 04 (FR-T6-004 · S6-I): عدّاد الصفحات المكتملة لهذه
   *  التشغيلة — مشتق من أحداث المنسق progress@export (البوابة ترسلها لكل
   *  صفحة تنجز خطوة التصدير): مجموعة تضمن العد الفريد للصفحة الواحدة مهما
   *  تعددت خطواتها. */
  private exportedPages = new Set<string>();
  // ── STAGE 06 · PHASE 05 (FR-T6-015): حالة المستويات ──
  /** فعل موقوف بانتظار تأكيد بشري (L1 — وL2 للأفعال غير الحلقية): الأمر
   *  كاملاً هنا ولا ينفّذ إلا عبر approve() الذي يعيد إدخاله بمسار التنفيذ
   *  الواحد (viaApproval) — لا نسخ ثانٍ لمنطق السويتش. **لا يُنشأ معلق فوق
   *  أمر جارٍ** (W14-A/م1): بوابة المستوى ترفض طلبات الإيقاف الجديدة أثناء
   *  امتلاء النافذة — لا تعايش بين بوابة صفحة حية ومعلق، فلا تضيع موافقة
   *  المستخدم بين قناتين. */
  private pending: {
    parsed: ParsedAgentCommand;
    ctx: { projectId: string; chapterId: string | null; pageId: string | null; regionId: string | null; raw: string };
    level: AutonomyLevel;
  } | null = null;
  /** محل بوابة تأكيد الصفحة المعلقة (L2) — approve() يحلّها بدلالة الموافقة
   *  (true) وstop() بدلالة الإلغاء (false) — كلا الحلّين صريح الدلالة فلا
   *  يعتمد أمان الإيقاف على ترتيب الإجهاض (W14-E/م4)؛ الحلّ المتأخر على وعد
   *  مقضي لا أثر له. */
  private pageGate: { approve: () => void; abort: () => void } | null = null;

  constructor(
    private projects: ProjectService,
    private gateway: AiGateway,
    private pipelines: PipelineRunner,
    private fontsDir: string,
    private onStateChange: (s: AgentState) => void = () => {},
    /** S4-016 (إغلاق PHASE 09): مصدر المشكّل المشترك (ipc) — الغائب = إنشاء
     *  خاص (توافق رجعياً للاختبارات المباشرة). */
    private ensureShaper?: () => Promise<ShapingService>,
  ) {}

  getState(): AgentState {
    return { ...this.state };
  }

  /** S4-016: مشكّل واحد مشترك عبر الحقن إن توفر — وإلا إنشاء خاص (اختبارات).
   *  PHASE 10: إنشاء خاص يمر عبر التسجيل (المسار الافتراضي من سجله). */
  private async acquireShaper(): Promise<ShapingService> {
    return this.ensureShaper
      ? this.ensureShaper()
      : ShapingService.create((this.fontRegistry ??= FontRegistry.create(this.fontsDir)).defaultFontPath());
  }

  setAutonomy(level: AutonomyLevel): AgentState {
    // STAGE 06 · PHASE 05 (FR-T6-015 · L9): هذه مرآة عرض حصراً — لا يقرأها
    // أي مسار سلوكي (السلوك يقرأ لقطة snapshotLevel من صف المشروع مرة
    // واحدة عند بدء كل جولة). المستدعي الوحيد: طبقة IPC عند تغيير مستوى
    // المشروع كي تعكس اللوحة فوراً بلا انتظار جولة تالية.
    this.state.autonomy = normalizeAutonomyLevel(level);
    this.emit();
    return this.getState();
  }

  private emit(): void {
    // STAGE 06 · PHASE 04 (W11-A/ن1 — إصلاح حاجب): نفس عقيدة الخطافات التي
    // أسستها هذه الفازة في الأنبوب («خطاف يرمي لا يقتل المهمة أبداً») تطبق
    // هنا: onStateChange مستهلك خارجي (ipc: webContents.send على نافذة قد
    // تكون مدمّرة) — رميه كان يقتل الأمر الجاري ويعلّق running/busy للأبد
    // (wedge إشرافي دائم — عيب من فصيلة S6-A التي وُجدت الفازة لإزالتها)،
    // بل كان يمنع حتى stop() من تحرير النافذة. البث أفضل-جهد: يرمي فتُبتلع
    // والحالة المحلية تظل مصدر الحقيقة للسلوك.
    try {
      this.onStateChange(this.getState());
    } catch {
      /* خطاف حالة مكسور لا يقتل أمراً ولا يعلّق إشرافاً */
    }
  }

  private patch(p: Partial<AgentState>): void {
    this.state = { ...this.state, ...p };
    this.emit();
  }

  // ── STAGE 06 · PHASE 04 (FR-T6-003/004): أدوات الإشراف الحي ──

  /** فتح نافذة توكن لأمر جديد — **أمر واحد في كل لحظة** (ملاحظتا W9-A/م1،
   *  W9-B/م2): busy يحرس التداخل (أمر ثانٍ يُرفض أميناً لا أن يدوس حالة الأول
   *  وخلط عداداته)، وقبل التملك يُجهض توكن أي أثر متقادم وتُحل أي بوابة
   *  إيقاف معلقة (نافذة الإيقاف: لا وعد مستخدم يتدلى أبداً). */
  private busy = false;

  private beginRun(): AbortController | null {
    if (this.busy) return null; // أمر جارٍ يملك النافذة — الرفض على المستدعي
    this.busy = true;
    // تحصين النافذة اليتيمة: توكن متقادم يُجهض وبوابة معلقة تُحل قبل التملك
    this.runAbort?.abort();
    this.pauseGate?.();
    this.pauseGate = null;
    const token = new AbortController();
    this.runAbort = token;
    return token;
  }

  /** إقفال نافذة التوكن عند خروج الأمر — **واعية بالملكية** (W12-A/4أ):
   *  فقط مالك النافذة الحالي (this.runAbort === token) يفتحها — أمر قديم
   *  أُلغي بstop ثم استلم أمر جديد النافذة لا يجوز أن يدوس finally القديم
   *  عليها (فتح busy لثالث + رقع سكون فوق أمر حي = كذب إشرافي مبرهن). */
  private endRun(token: AbortController): void {
    if (this.runAbort === token) {
      this.busy = false;
      this.runAbort = null;
    }
  }

  /** بوابة الإيقاف المؤقت بين الصفحات — تعود فوراً إن لم تكن الحالة paused.
   *  resume()/stop() يحلان القفل؛ الإقفال معلق لا يستهلك وحدة معالجة. */
  private async waitIfPaused(): Promise<void> {
    if (!this.state.paused) return;
    await new Promise<void>((resolve) => {
      this.pauseGate = resolve;
    });
    this.pauseGate = null;
  }

  // ── STAGE 06 · PHASE 05 (FR-T6-015): أدوات مستويات الاستقلالية ──

  /** L9 (لقطة المستوى لكل تشغيل): المصدر الواحد هو صف المشروع — تُقرأ مرة
   *  واحدة عند مدخل executeCommand وتجسّد في متغير محلي يسري على الجولة
   *  كلها؛ **ممنوع** إعادة قراءتها صفحة-بصفحة (سباق التصعيد S6-002/D:
   * *ترقية المستوى منتصف الجولة لا تفتح بواباتها، وخفضه لا يوقف الجارية*).
   *  مرآة state.autonomy للعرض تُحدَّث من اللقطة لا تُقرأ منها أبداً. */
  private snapshotLevel(projectId: string): AutonomyLevel {
    const meta = this.projects.getMeta(projectId);
    return normalizeAutonomyLevel(meta?.autonomy);
  }

  /** بوابة تأكيد الصفحة (L2 — تأكيد-لصفحة): الحلقة تقف هنا قبل التقاط
   *  الصفحة ولا تتجاوزها إلا بapprove() (حل الوعد true)؛ الإجهاض يحسمها
   *  false فتخرج الحلقة كإلغاء صادق. حالة awaitingPageConfirm تُبث للوحة
   *  قبل الانتظار وتُصفّر بعده (خلوها عقد «لا بوابة معلقة»).
   *  (W17-F/ع2) الحالة تحمل هوية صاحب البوابة (projectId) — لا بطاقة
   *  تأكيد بلا مشروع معروف فوقها. */
  private async awaitPageApproval(projectId: string, pageId: string, index: number, total: number, signal: AbortSignal): Promise<boolean> {
    this.patch({ awaitingPageConfirm: { projectId, pageId, index, total } });
    const ok = await new Promise<boolean>((resolve) => {
      this.pageGate = { approve: () => resolve(true), abort: () => resolve(false) };
      signal.addEventListener('abort', () => resolve(false), { once: true });
    });
    this.pageGate = null;
    this.patch({ awaitingPageConfirm: null });
    return ok;
  }

  /** تأكيد بشري (L1 فعل موقوف / L2 صفحة واقفة): أولوية بوابة الصفحة —
   *  الحلقة الحية تنتظر فتح الطريق لصفحتها أولاً (المعلق إن وُجد يبقى
   *  موقوفاً ويعبر إليه رفضُ busy الصادق عند محاولة اعتماده بين البوابات —
   *  W15-A/م1: التعايش ممكن بمسار معلق-L2-غير-حلقي ثم أمر حلقي؛ الأولوية
   *  للبوابة الحية لأن تقدم الجولة بين يدي المستخدم).
   *  approve بلا شيء معلق = لا-عمل أمين (الحالة تكفي — لا وهم تنفيذ).
   *  **يعيد الملاحظة مع الحالة (W14-A/م2/م8)**: رفض حرس أو هبوط المستوى
   *  إلى L0 يعبران للوحة بدل الابتلاع الصامت — موافقة بشريّة لا تختفي.
   *  أثناء نافذة مشغولة (busy) لا يُستهلك المعلق — يبقى موقوفاً ويُقال
   *  ذلك صادقاً (W14-B/م1: الاستهلاك الصامت كان يفقد الطلب نهائياً).
   *  (W16 — تصحيح ادعاء استحالة سابق) الفرع **قابل للوصول فعلاً** — لا
   *  عبر الإنشاء فوق busy (ذلك يُرفض في بوابة المستوى) بل عبر الترتيب
   *  المعاكس: معلق قائم خُلق في سكون (فعل غير حلقي عند L2) ثم بدء أمر
   *  حلقي (L2 ينفّذ الحلقية مباشرة بلا معلق) فيتعايش المعلق مع نافذة
   *  مشغولة — نفس مسار التعايش الموثق أعلاه (W15-A/م1)؛ شاهد حي في
   *  بطارية الموافقات يمرّ بهذا الفرع حرفياً. */
  async approve(): Promise<AgentState & { note?: string }> {
    if (this.pageGate) {
      const gate = this.pageGate;
      this.pageGate = null;
      gate.approve();
      return this.getState();
    }
    const p = this.pending;
    if (!p) return this.getState();
    if (this.busy) {
      // النافذة مشغولة بأمر جارٍ — المعلق يبقى موقوفاً كما هو لا يُستهلك
      return { ...this.getState(), note: 'أمر جارٍ الآن — أعتمد طلبك الموقوف بعد اكتماله أو أوقفه أولاً.' };
    }
    this.pending = null;
    this.patch({ pendingApproval: null });
    // المجموع-الممنوع: تأكيد وصل والمستوى هبط إلى L0 (اقتراح-فقط) يُرفض —
    // لا **تبدأ** جولة تنفيذ تحت L0 بأي مسار (جولة جارية تكمل بلقطتها —
    // قانون L9)؛ القرار يُسجل مرفوضاً بالمستوى الجاري والملاحظة تعبر.
    const fresh = this.snapshotLevel(p.ctx.projectId);
    if (fresh === 'L0') {
      this.recordDecisionSafe(p.ctx.projectId, p.parsed, p.ctx, false, fresh);
      return { ...this.getState(), note: 'المستوى الآن L0 (اقتراح فقط) — رُفض التأكيد ولن أنفّذ. ارفع المستوى ثم أعد الأمر.' };
    }
    // مسار التنفيذ الواحد: إعادة إدخال كاملة عبر executeCommand بلقطة L9
    // جديدة (الجولة تبدأ الآن) — viaApproval يتخطى بوابة الانتظار لا غيرها.
    const res = await this.executeCommand(p.parsed, p.ctx, { viaApproval: true });
    return { ...this.getState(), note: res.note };
  }

  /** رفض الفعل الموقوف (L1/L2 غير حلقي) — يُسجل مرفوضاً بمستوى إيقافه.
   *  (W14-A/م9): لا يمس بوابة الصفحة الحية بأي حال — عزّها الوحيد stop
   *  الشامل (خليّة L2 في اللوحة تعرض الموافقة حصراً). */
  async discard(): Promise<AgentState & { note?: string }> {
    const p = this.pending;
    if (!p) return this.getState();
    this.pending = null;
    this.recordDecisionSafe(p.ctx.projectId, p.parsed, p.ctx, false, p.level);
    this.patch({ pendingApproval: null });
    return { ...this.getState(), note: 'أُلغي الطلب الموقوف.' };
  }

  /** فتح مشروع (IPC projectOpen): معلق مشروع آخر لا يبقى مسلحاً فوق
   *  الجلسة الجديدة (W14-A/م3) — يُسجل مرفوضاً في قاعدة صاحبه ثم يُصفّر.
   *  (W17-F/ع2) وبوابة الصفحة الحية لمشروع آخر تُحل بدلالة الإلغاء كذلك —
   *  لا موافقة تُنفّذ على مشروع غير المعروض ظناً أنها له (نفس مبدأ المعلق
   *  العابر؛ الحلقة صاحبتها تخرج كإلغاء صادق عند حدّ صفحتها) */
  onProjectOpened(projectId: string): void {
    // STAGE 06 · PHASE 08 (صيد W21-A/ث2): الهوية تُختم هنا حصراً ثم يجلب الإسقاط
    this.patch({ projectId });
    this.reloadReviewQueue(projectId);
    const p = this.pending;
    if (p && p.ctx.projectId !== projectId) {
      this.pending = null;
      this.recordDecisionSafe(p.ctx.projectId, p.parsed, p.ctx, false, p.level);
      this.patch({ pendingApproval: null });
    }
    if (this.pageGate && this.state.awaitingPageConfirm && this.state.awaitingPageConfirm.projectId !== projectId) {
      const gate = this.pageGate;
      this.pageGate = null;
      gate.abort();
    }
  }

  /** بوابة صفحة مسار الأنبوب عند L2 (run-pipeline): المنسق يستدعيها قبل كل
   *  صفحة في كل خطوة صفحية — مجموعة الإيقاف تضمن تأكيداً واحداً بالضبط لكل
   *  صفحة في الجولة (لا تأكيد لكل خطوة×صفحة)؛ الإجهاض أثناء الانتظار يعيد
   *  بلا اعتماد والمنسق يلتقط الإشارة بنفسه بعدها (فحصه بعد البوابة). */
  private async gatePipelinePage(pageId: string, signal: AbortSignal, approved: Set<string>): Promise<void> {
    if (approved.has(pageId)) return;
    const total = this.state.chapterProgress.total || approved.size + 1;
    const ok = await this.awaitPageApproval(this.state.projectId ?? '', pageId, approved.size + 1, total, signal);
    if (ok) approved.add(pageId);
  }

  /** STAGE 06 · PHASE 05 (مصفوفة «الممنوع مطلقاً» — الأقفال): معرّفات
   *  المناطق المثبتة (صفحة بعينها، أو كل القاعدة حين يغيب pageId — لأفعال
   *  تعمل فوق كتل بلا تصفية صفحية مثل apply-font) — حلقات الوكيل وأفعال
   *  المناطق ترفض/تتخطى هذه حصراً (مرآة عقيدة runtime — filter !locked فوق
   *  getRegions في خطوتي الترجمة والتنظيف، وتخطي المقفل في التنضيد والـOCR
   *  والكشف التراكمي — مراسي رمزية لا أرقام أسطر تنجرف). */
  private lockedRegionIds(db: BetterSqlite3.Database, pageId?: string): Set<string> {
    const rows =
      pageId === undefined
        ? (db.prepare(`SELECT id FROM regions WHERE locked = 1`).all() as { id: string }[])
        : (db.prepare(`SELECT id FROM regions WHERE page_id = ? AND locked = 1`).all(pageId) as { id: string }[]);
    return new Set(rows.map((r) => r.id));
  }

  /** غلاف آمن الاتصال لجلب المقفل لصفحة (W14-C/م2: الاتصال يُغلق دائماً) */
  private lockedPageRegions(projectId: string, pageId: string | null): Set<string> {
    if (!pageId) return new Set();
    const { db } = this.projects.openProject(projectId);
    try {
      return this.lockedRegionIds(db, pageId);
    } finally {
      db.close();
    }
  }

  /** استهلاك أحداث المنسق الحية (FR-T6-004): job-started يضبط المقام الفعلي
   *  (صفحات التشغيلة المستهدفة من resolve الأنبوب — مصدر الحقيقة الواحد، لا
   *  ازدواج منطق التخطي هنا) وprogress@export يزيد البسط لكل صفحة مكتملة
   *  (الصفحة الفاشلة لا تُحتسب إنجازاً — حالتها failed موثقة بحدثها الخاص).
   *  **مقام التشغيلة لا الفصل الكامل**: عند استئناف فصل مصدّر جزئياً يقفز
   *  المصدّر من النطاق (runtime resolve) فيكون المقام صفحات هذه التشغيلة
   *  حصراً — الفرق موثق بحدث resume-skipped-exported في job_events؛ وحدث
   *  job-completed بreason all-pages-already-exported مع pages:0 يعطي
   *  {0,0} أمينة (لا عمل ⇒ لا تقدم) — ليست عودة لعيب {0,0} الدائم. */
  private onJobEvent(kind: string, data: Record<string, unknown>): void {
    if (kind === 'job-started') {
      this.exportedPages.clear();
      const total = typeof data.pages === 'number' ? data.pages : 0;
      this.patch({ chapterProgress: { done: 0, total } });
      return;
    }
    if (kind === 'progress' && data.step === 'export' && typeof data.pageId === 'string') {
      this.exportedPages.add(data.pageId);
      this.patch({
        chapterProgress: { done: this.exportedPages.size, total: this.state.chapterProgress.total },
      });
    }
  }

  // ---- الإشراف ----

  async pause(): Promise<AgentState> {
    // STAGE 06 · PHASE 04 (FR-T6-003 · S6-A): currentJobId يُملأ الآن لحظة بدء
    // المهمة (hook onJobId) — فالتحكم يبلغ الأنبوب فعلاً أثناء التشغيل لا بعده.
    // (W9-A/م6): فشل control لا يرفض الإيقاف المحلي — الحلقة تتوقف عند
    // البوابة والحالة تصدق، وإلا مات الإشراف بفشل قناة عرضي
    if (this.currentJobId) {
      try {
        await this.pipelines.control(this.currentJobId, 'pause');
      } catch {
        /* الأنبوب رفض/غاب — الإيقاف المحلي يكفي */
      }
    }
    // حلقات الوكيل الذاتية (detect/typeset): الحالة المقفلة تجعل الحلقة تنتظر
    // عند waitIfPaused بين الصفحات (كانت ترقع الحالة فقط وتكمل العمل — كذب إشرافي)
    this.patch({ paused: true });
    return this.getState();
  }

  async resume(): Promise<AgentState> {
    // (W9-A/م6): نفس الحماية — حل البوابة يحدث على أي حال كي لا تتدلى حلقة
    // مقفلة بفشل control عرضي
    if (this.currentJobId) {
      try {
        await this.pipelines.control(this.currentJobId, 'resume');
      } catch {
        /* الأنبوب رفض/غاب — الاستئناف المحلي يكفي */
      }
    }
    // حل قفل بوابة الإيقاف المؤقت إن كانت معلقة (حلقة وكيل واقفة عند صفحة)
    this.pauseGate?.();
    this.pauseGate = null;
    this.patch({ paused: false });
    return this.getState();
  }

  async stop(): Promise<AgentState> {
    // STAGE 06 · PHASE 04 (FR-T6-003 · S6-D): الإيقاف الثلاثي — (1) أجهِض توكن
    // الأمر الجاري فيُلغى نداء البوابة الطائر وتتوقف حلقة الوكيل عند حدّ الصفحة
    // التالي، (2) ألغِ مهمة الأنبوب الحية إن وُجدت (cancelled عند حدّ صفحة
    // المنسق)، (3) حل قفل الإيقاف المؤقت إن كان معلقاً (إيقاف منتصف pause لا
    // يتدلى أبداً). الترتيب مقصود: التوكن أولاً كي لا تلتقط الحلقة صفحة جديدة
    // بينما تُعالَج المهمة.
    // (W11-A/ن1): التحرير التحريزي — قرار الإيقاف يجب أن يفتح النافذة دائماً
    // حتى لو كان الأمر الجاري قد مات استثناءً (busy عالقة) — stop قرار
    // إشراف لا يجوز أن يرث أي حالة فاسدة. الإجهاض أولاً ثم إسقاط المرجع
    // (الحلقة الجارية تحمل مرجع التوكن المحلي فتفهم الإلغاء)
    this.runAbort?.abort();
    this.busy = false;
    this.runAbort = null;
    const jobId = this.currentJobId;
    this.currentJobId = null;
    if (jobId) {
      try {
        await this.pipelines.control(jobId, 'cancel');
      } catch {
        /* مهمة منتهية/مجهولة — الإيقاف المحلي يكفي (سابقة control الغائب) */
      }
    }
    this.pauseGate?.();
    this.pauseGate = null;
    // STAGE 06 · PHASE 05 (FR-T6-015): فرامل الطوارئ الشاملة — بوابة تأكيد
    // صفحة معلقة تُحل بدلالة الإلغاء (abort — W14-E/م4: صريحة الدلالة لا
    // موافقة متراكبة)، والمعلق (L1) يُلغى هو أيضاً ويُسجل مرفوضاً (W14-A/م4:
    // لا يبقى فعل مسلح بعد قرار إيقاف شامل) — لا وعد مستخدم يتدلى أبداً.
    // (W17-F/ع1 كون الوقاية): عدّاد الصفحات المصدّرة يُصفّر مع الإيقاف — جولة
    // جديدة تبدأ بلا نزيف من عدادات جولة ماتت
    this.exportedPages.clear();
    this.pageGate?.abort();
    this.pageGate = null;
    if (this.pending) {
      const p = this.pending;
      this.pending = null;
      this.recordDecisionSafe(p.ctx.projectId, p.parsed, p.ctx, false, p.level);
    }
    this.patch({ running: false, paused: false, task: 'idle', phase: null, currentPageId: null, currentJobId: null, awaitingPageConfirm: null, pendingApproval: null });
    return this.getState();
  }

  // ---- تنفيذ الأوامر ----

  /** سجل قرارات الوكيل (L8): كل صف يحمل مستوى الجولة (FR-T6-015) ونص
   *  الأمر **منقّحاً** (W14-C/م6 — لا مادة مفاتيح من الأنماط المعروفة في
   *  سطح مسجل: redact نفسه المستخدم لسجلات البوابة). حدود الصدق موثقة
   *  بحدّها: مسارات بوابة المستوى الجديدة (اقتراح L0 / إيقاف انتظار L1·L2 /
   *  استبدال معلق / رفض discard / رفض تأكيد-وصل-والمستوى-L0 / إلغاء المعلق
   *  مع الإيقاف الشامل / تصفير معلق عابر المشاريع) تسجّل accepted=0 أمينة
   *  من اليوم الأول؛ مسارات الحراس الداخلية القائمة (وضع/نطاق/أمر جارٍ)
   *  تحفظ سلوكها الموثق — وكذلك جولة L2 أُلغيت عند بوابة صفحتها الأولى
   *  يبقى صفها 1 بدلالة الدخول-التنفيذية القائمة (كلها عائلة S6-F
   *  بإصلاحها الكامل الموعود بهجرة v6 / FR-T6-018) — لا يوسّع هذا البناء
   *  كذبها ولا يُدّعى إغلاقها هنا. */
  private recordDecision(
    projectId: string,
    parsed: ParsedAgentCommand,
    ctx: { raw: string },
    accepted: boolean,
    level: AutonomyLevel,
  ): void {
    const { db } = this.projects.openProject(projectId);
    try {
      db.prepare(
        `INSERT INTO agent_decisions (id, command, intent, scope, accepted, level, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(newId('dec'), redact(ctx.raw), parsed.intent, parsed.scope, accepted ? 1 : 0, level, new Date().toISOString()); // P23/V3: لا معرف زمني صرف
    } finally {
      db.close();
    }
  }

  /** (W15-A/د) تسجيل قرار **صاحب معلق** لا يقتل قناة الإشراف إن ماتت
   *  قاعدته (مشروع حُذف خارجياً من القرص): الموافقة/الرفض/الإيقاف الطارئ
   *  وفتح المشاريع يجب أن يستمروا — قرار ضائع لمشروع محذوف أهون من كسر
   *  القناة كلها. مسارات التنفيذ الرئيسية تبقى على recordDecision الصارم
   *  (مشروعها حي بالضرورة — الأمر موجّه إليه). */
  private recordDecisionSafe(
    projectId: string,
    parsed: ParsedAgentCommand,
    ctx: { raw: string },
    accepted: boolean,
    level: AutonomyLevel,
  ): void {
    try {
      this.recordDecision(projectId, parsed, ctx, accepted, level);
    } catch {
      /* قاعدة صاحب المعلق ميتة (مشروع محذوف) — القرار الضائع مقبول */
    }
  }

  async executeCommand(
    parsed: ParsedAgentCommand,
    ctx: { projectId: string; chapterId: string | null; pageId: string | null; regionId: string | null; raw: string },
    // STAGE 06 · PHASE 05 (FR-T6-015): viaApproval حصراً من approve() — إعادة
    // إدخال الفعل الموقوف بمسار التنفيذ الواحد؛ يتخطى بوابة الانتظار ولا
    // يتخطى شيئاً غيرها (لا L0 ولا بوابات صفحات L2 ولا أي حارس داخلي)
    opts?: { viaApproval?: boolean },
  ): Promise<{ jobId?: string; note: string }> {
    const { projectId } = ctx;
    // L9 (لقطة المستوى لكل تشغيل): القراءة الواحدة لصف المشروع عند مدخل
    // الجولة — المتغير المحلي يجسّدها لبقية الجولة؛ لا إعادة قراءة داخل
    // الحلقات. (W16 — تصحيح ادعاء استحالة سابق) القلب منتصف الجولة **يحدث
    // فعلاً** — شاهد L9 الحي في البطارية يقلب مستوى الصف من داخل نداء
    // البوابة أثناء الجري — لكن اللقطة تجعل الجولة الجارية محصّنة منه
    // بتصميمها: الترقية لا تفتح بواباتها والخفض لا يوقف الجارية. المرآة للعرض.
    const level = this.snapshotLevel(projectId);
    this.state.projectId = projectId;
    this.patch({ autonomy: level });

    // ── بوابة المستوى (FR-T6-015 · S6-N) ──
    // طبقة السياسة الأ الخارجية: «هل يجوز للوكيل التصرف أصلاً بهذا القدر
    // دون رضا بشري؟» قبل أي تقييم صلاحية داخلي (وضع/نطاق/أمر جارٍ — تُقيَّم
    // عند التنفيذ وترفض أمينة). 'stop' خارجها دائماً: قدرة الإنسان على
    // الإيقاف لا تُقيّد بمستوى أبداً (فرامل الطوارئ).
    if (parsed.intent !== 'stop' && GATED_INTENTS.has(parsed.intent)) {
      // L0 اقتراح-فقط: صفر تنفيذ وصفر بوابة وصفر كتابة — حتى عبر approve
      // (لا **تبدأ** جولة تنفيذ تحت L0 بأي مسار؛ جولة جارية تكمل بلقطتها
      // — قانون L9)
      if (level === 'L0') {
        this.recordDecision(projectId, parsed, ctx, false, level);
        return {
          note: `اقتراح فقط (L0): ${proposalText(parsed, ctx)} — لن أنفّذ شيئاً. ارفع المستوى أو نفّذ يدوياً.`,
        };
      }
      // L1 تأكيد-لفعل؛ L2 للأفعال غير الحلقية (الفعل الواحد بلا حلقة صفحات
      // يستحق تأكيداً واحداً — الحلقية تؤكد داخل حلقتها صفحة-بصفحة أدناه)
      if (!opts?.viaApproval && (level === 'L1' || (level === 'L2' && !PAGE_LOOP_INTENTS.has(parsed.intent)))) {
        // (W14-A/م1): لا معلق فوق أمر جارٍ — الرفض الأمين بدل تعايش
        // بوابة صفحة حية مع معلق يتنازعان قناة الموافقة الواحدة
        if (this.busy) {
          return { note: 'أمر جارٍ — أوقفه أولاً أو انتظر اكتماله، ثم أعد طلبك ليقف بانتظار تأكيدك.' };
        }
        // (W14-A/م3): معلق مشروع آخر لا يُسجَّل رفضه في قاعدة الخطأ — يُسجل
        // مرفوضاً في قاعدة صاحبه أولاً ثم يُصفّر (فتح مشروع آخر يصفّره عبر
        // onProjectOpened — هذا حزام الأوامر المباشرة)
        if (this.pending && this.pending.ctx.projectId !== projectId) {
          this.recordDecisionSafe(this.pending.ctx.projectId, this.pending.parsed, this.pending.ctx, false, this.pending.level);
          this.pending = null;
        }
        // أمر جديد يستبدل معلقاً قائماً لنفس المشروع — القديم يُسجل مرفوضاً
        // في قاعدة صاحبه (لا صمت استبدال) والجديد يصبح المعلق الواحد
        if (this.pending) {
          this.recordDecisionSafe(projectId, this.pending.parsed, this.pending.ctx, false, this.pending.level);
        }
        this.pending = { parsed, ctx, level };
        this.patch({ pendingApproval: { command: ctx.raw, intent: parsed.intent, scope: parsed.scope } });
        this.recordDecision(projectId, parsed, ctx, false, level);
        return {
          note:
            level === 'L1'
              ? `بانتظار تأكيدك (L1): «${ctx.raw}» — اضغط «نفّذ» في اللوحة للمتابعة.`
              : `بانتظار تأكيدك (L2 — فعل غير حلقي): «${ctx.raw}» — اضغط «نفّذ» في اللوحة.`,
        };
      }
    }
    this.recordDecision(projectId, parsed, ctx, true, level);

    switch (parsed.intent) {
      case 'stop':
        await this.stop();
        return { note: 'تم الإيقاف.' };

      case 'set-mode-editing': {
        // (تسمية targetLevel — لا «level»: متغير الاستقلالية L9 للجولة يحمل
        // الاسم نفسه في المدخل؛ الحجب كان يعمل لكنه كذب بصرياً على القارئ)
        const targetLevel = parsed.scope === 'page' && ctx.pageId ? 'page' : parsed.scope === 'chapter' && ctx.chapterId ? 'chapter' : 'project';
        this.projects.setMode(projectId, targetLevel, targetLevel === 'page' ? ctx.pageId : targetLevel === 'chapter' ? ctx.chapterId : null, 'editing');
        return { note: 'الوضع الآن: تحرير فقط — لن تُستدعى أي خدمة ترجمة.' };
      }
      case 'set-mode-translation': {
        const targetLevel = parsed.scope === 'page' && ctx.pageId ? 'page' : parsed.scope === 'chapter' && ctx.chapterId ? 'chapter' : 'project';
        this.projects.setMode(projectId, targetLevel, targetLevel === 'page' ? ctx.pageId : targetLevel === 'chapter' ? ctx.chapterId : null, 'translation');
        return { note: 'الوضع الآن: ترجمة + تحرير (يتطلب مزوداً مفعلاً بمفتاحك).' };
      }

      case 'lock-region': {
        // (W16) أمانة النتيجة: بلا منطقة قابلة للتثبيت لا نجاح زائف (مرآة
        // ملاحظات العائلة)؛ (W17-B/م1) والمعرف الوهمي/الأجنببي يُكشف بchanges>0
        // — UPDATE بصفر صفوف ليس تثبيتاً؛ والتحديث مرسّى بصفحة الأمر حين
        // تُعرف فلا يُقفل معرف أجنببي عن الصفحة المعروضة
        let lockNote = '';
        this.withPageDb(projectId, ctx.pageId, (db, pid) => {
          const regionId = ctx.regionId ?? this.firstRegion(db, pid);
          if (!regionId) {
            lockNote = 'لا منطقة لتثبيتها — افتح صفحة فيها مناطق أو حدّد منطقة.';
            return;
          }
          const res =
            pid !== null
              ? db.prepare(`UPDATE regions SET locked = 1 WHERE id = ? AND page_id = ?`).run(regionId, pid)
              : db.prepare(`UPDATE regions SET locked = 1 WHERE id = ?`).run(regionId);
          lockNote =
            res.changes > 0
              ? 'تم تثبيت المنطقة — الوكيل لن يعدلها.'
              : `المنطقة ${regionId.slice(0, 12)} غير موجودة${pid !== null ? ' في هذه الصفحة' : ''} — لا منطقة لتثبيتها.`;
        });
        return { note: lockNote };
      }
      case 'unlock-region': {
        // (W17-B/م1) مرآة أمانة lock-region: changes>0 تكشف الوهمي والأجنبي
        let unlockNote = '';
        this.withPageDb(projectId, ctx.pageId, (db, pid) => {
          const regionId = ctx.regionId ?? this.firstRegion(db, pid);
          if (!regionId) {
            unlockNote = 'لا منطقة لفك تثبيتها — افتح صفحة فيها مناطق أو حدّد منطقة.';
            return;
          }
          const res =
            pid !== null
              ? db.prepare(`UPDATE regions SET locked = 0 WHERE id = ? AND page_id = ?`).run(regionId, pid)
              : db.prepare(`UPDATE regions SET locked = 0 WHERE id = ?`).run(regionId);
          unlockNote =
            res.changes > 0
              ? 'تم فك التثبيت.'
              : `المنطقة ${regionId.slice(0, 12)} غير موجودة${pid !== null ? ' في هذه الصفحة' : ''} — لا منطقة لفك تثبيتها.`;
        });
        return { note: unlockNote };
      }

      case 'detect': {
        // حرس الوضع (مراجعة R2) أولاً — STAGE 06 · PHASE 04: كان يُقيّم بعد رقع
        // running:true فيعلقها للأبد على مسار الرفض (علّة إشراف عالقة من S6-A
        // تُصلح مع فازة الإشراف): الرفض الآن يسبق أي رقع حالة
        const metaDetect = this.projects.getMeta(projectId);
        if (metaDetect?.mode === 'editing') {
          return { note: 'المشروع في وضع التحرير فقط — الاكتشاف متاح عند تفعيل وضع الترجمة.' };
        }
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): لا تخمين فصل — بلا فصل صريح
        // ولا صفحة يُرفض أميناً قبل أي كلفة (سابقة رفض الوضع نفسها). نطاق صفحي
        // بلا صفحة مفتوحة لكن بفصل صريح يسقط لمعالجة الفصل (نمط الاختبارات
        // القائمة)؛ الوضع الفارغ تماماً (لا صفحة ولا فصل) تلتقطه ملاحظة النطاق
        // الفارغ أدناه — لا نجاح زائف على صفر صفحات (W9-D/م2)
        if (parsed.scope !== 'page' && !ctx.chapterId && !ctx.pageId) {
          return { note: 'حدد الفصل المستهدف (افتح صفحة منه أولاً) — لن أخمّن الفصل الأول.' };
        }
        const token = this.beginRun();
        // (W9-A/م1 · W9-B/م2): أمر واحد في كل لحظة — أمر ثانٍ أثناء الجري يُرفض
        // أميناً لا أن يختلط عدّه وحالته مع الجاري
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        this.patch({ running: true, paused: false, task: 'detecting', phase: 'EXECUTE' });
        // STAGE 06 · PHASE 06 (FR-T6-016): العدادات مرفوعة فوق try كي تحملها
        // ملاحظة رفض ميزانية الفصل الأمينة أدناه (توقف عند N من M)
        let processed = 0;
        let pagesTotal = 0;
        try {
          const pages = this.scopePages(projectId, ctx, parsed.scope);
          pagesTotal = pages.length;
          // (W9-B/م7): النطاق الفارغ يُعلن صادقاً ويصفّر التقدم — لا عرض تقدم
          // الأمر السابق كأنه تقدم هذا النطاق
          if (pages.length === 0) {
            this.patch({ chapterProgress: { done: 0, total: 0 } });
            return { note: 'لا صفحات في النطاق المستهدف.' };
          }
          // STAGE 06 · PHASE 02 (FR-T6-005 · L14): جذر المشروع للقارئ المحتوى —
          // من نفس getMeta المستدعى أعلاه لحرس الوضع (لا أسلاك جديدة).
          const projectRoot = metaDetect?.dirPath;
          // (شكل موحد مع حراس الأنبوب الثلاثة — معرف المشروع مضموم تشخيصاً: V02-6/م1)
          if (!projectRoot) throw new AiError('AI_PROVIDER_ERROR', `PROJECT_NOT_FOUND:${projectId}`, false);
          let cancelled = false;
          // STAGE 06 · PHASE 05 (FR-T6-015 · L2): مجموعة الصفحات المؤكدة هذه
          // الجولة — تأكيد واحد بالضبط لكل صفحة (لا لكل محاولة داخلية)
          const approvedPages = new Set<string>();
          // STAGE 06 · PHASE 05 (FR-T6-015 · L3/L4): فرق طابور المراجعة هذه
          // الجولة — يُعدّد في الملاحظة عند L3 (وبقية المستويات التفاعلية)
          // ويُؤجّل صامتاً عند L4 (الطابور يحمله — مؤجل لا متجاوز)
          const queueBefore = this.state.reviewQueue.length;
          // (W10-B/ن2): المقام يضبط فور البدء — لا نافذة تعرض فيها الخلية تقدم
          // التشغيلة السابقة فوق أمر حي (البسط 0 حتى إنجاز أول صفحة)
          this.patch({ chapterProgress: { done: 0, total: pages.length } });
          for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
            const pageId = pages[pageIdx]!;
            // FR-T6-003 (S6-D): فحص الإلغاء بين الصفحات + بوابة الإيقاف المؤقت —
            // التوقف بدقة صفحة: نداء البوابة الطائر يُلغى بالإشارة، ولا صفحة
            // جديدة تُلتقط بعده (ملاحظة W9-A/م3: النداء الطائر يُلغى ولا "يكمل"
            // — signal مار للبوابة حرفياً)
            await this.waitIfPaused();
            if (token.signal.aborted) {
              cancelled = true;
              break;
            }
            // FR-T6-015 (L2 — تأكيد-لصفحة): البوابة قبل التقاط الصفحة — لا
            // نداء بوابة ولا كتابة قبل رضا بشري بهذه الصفحة تحديداً
            if (level === 'L2' && !approvedPages.has(pageId)) {
              const ok = await this.awaitPageApproval(projectId, pageId, pageIdx + 1, pages.length, token.signal);
              if (!ok) {
                cancelled = true;
                break;
              }
              approvedPages.add(pageId);
            }
            const detectOk = await this.withRetry(
              'detect',
              async () => {
                const page = this.projects.getPageDb(projectId, pageId);
                if (!page || page.mode === 'editing') return; // Mode A صفحة: تخطي صامت موثق
                const result = await this.gateway.call(
                  'detection',
                  { image: await readImageRefContained(projectRoot, { path: page.originalPath }) },
                  // FR-T6-003 (S6-D): الإلغاء يبلغ البوابة نفسها (كان runId
                  // وحده — الأنبوب يمرر signal والوكيل لا)
                  // STAGE 06 · PHASE 06 (FR-T6-016 · S6-O): نطاق ميزانية الفصل —
                  // نداءات الوكيل (agent:*) ومهمات الأنبوب (job:*) على الفصل نفسه
                  // تتجمع في سقف واحد داخل البوابة؛ بلا فصل صريح يبقى النداء
                  // بسلوك runId المفرد (لا تخمين — عقيدة S6-C)
                  {
                    runId: `agent:${projectId}`,
                    signal: token.signal,
                    ...(ctx.chapterId ? { budgetScope: `chapter:${ctx.chapterId}` } : {}),
                  },
                );
                const { db } = this.projects.openProject(projectId);
                try {
                  // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال،
                  // W17-B/م3): إعادة الكشف لا تدهس منطقة مقفلة قائمة — حارس
                  // المضلع في upsertRegion يحمي polygon وحده بينما type/bbox/
                  // confidence كانت تُستبدل بمخرجات AI فوق القفل؛ الصف المقفل
                  // يُتخطى بالكامل (مرآة عقيدة الأنبوب في detection هناك)
                  const existingLocked = this.lockedRegionIds(db, pageId);
                  for (const r of result.regions) {
                    if (existingLocked.has(`${pageId}:${r.id}`)) continue;
                    // P20-R2/PL3-166 (مراجعة مستقلة): مسار الوكيل كان يخزّن النسب المئوية كبكسل!
                    // نفس تحويل runtime.detect — وحدة العقد موحّدة 0-100
                    const bbox = {
                      x: Math.round((r.bbox.x / 100) * page.width),
                      y: Math.round((r.bbox.y / 100) * page.height),
                      w: Math.round((r.bbox.w / 100) * page.width),
                      h: Math.round((r.bbox.h / 100) * page.height),
                    };
                    this.projects.upsertRegion(db, {
                      id: `${pageId}:${r.id}`,
                      pageId,
                      type: r.type,
                      bbox,
                      // PHASE 13 (D05/E04): مضلع اصطناعي 24 رأساً حول bbox — نفس
                      // عقد runtime.detect (مولد موحد في maskOps — J01).
                      polygon: deriveDetectionPolygon(bbox),
                      direction: r.language === 'ar' ? 'rtl' : 'ltr',
                      // P15 (C01-11): scriptOf النقية — نفس مصدر الحقيقة الواحد للأنبوب والوكيل.
                      script: scriptOf(r.language),
                      orientation: r.orientation,
                      language: r.language,
                      bubbleId: null,
                      confidence: r.confidence,
                      locked: false,
                      editStatus: 'new',
                      procStatus: 'pending',
                    });
                  }
                  this.patch({ detectedRegions: this.state.detectedRegions + result.regions.length, currentPageId: pageId });
                } finally {
                  db.close();
                }
              },
              token.signal,
            );
            // (W9-A/م2 · W9-B/م1/م3): العد الصادق — الصفحة المُلغاة (withRetry
            // عادت false على AI_CANCELLED) والفاشلة بعد استنفاد المحاولات لا
            // تُحسبان إنجازاً؛ الرقم في الملاحظة والتقدم يطابق ما خُزّن فعلاً
            if (token.signal.aborted) {
              cancelled = true;
              break;
            }
            if (detectOk) processed++;
            // FR-T6-004 (S6-I): تقدم حي صادق لحلقة الوكيل أيضاً — بسط يزيد لكل
            // صفحة مكتملة ومقام نطاق التشغيلة (لا {0,0} بعد اليوم)
            this.patch({ chapterProgress: { done: processed, total: pages.length } });
          }
          // (W9-B/م8 · W9-F/م11): الإلغاء ليس إنجازاً — VERIFY/completedOps
          // للخاتمة الطبيعية حصراً؛ الملغى يغادر بلا رقع إنجاز
          if (!cancelled) {
            this.patch({ phase: 'VERIFY', completedOps: this.state.completedOps + 1 });
          }
          // ملاحظة أمينة: الإلغاء والفشل الجزئي يُعلنان أعدادهما الفعلية —
          // الرقم يطابق ما خُزّن فعلاً لا ما مُرّ عليه (W9-A/م2 · W9-B/م1)
          // FR-T6-015: عند L4 الملاحظة صامتة عن الطابور (مؤجل لا متجاوز —
          // الطابور نفسه في الحالة المبثوثة يحمل البنود)؛ عند L3 وبقية
          // المستويات التفاعلية تعدد البنود المضافة هذه الجولة
          const queueAdded = this.state.reviewQueue.length - queueBefore;
          if (cancelled) {
            return { note: `أُلغي الكشف بعد ${processed} من ${pages.length} صفحة.` };
          }
          if (processed < pages.length) {
            const failed = pages.length - processed;
            return {
              note:
                level === 'L4'
                  ? `اكتشف على ${processed} من ${pages.length} صفحة (${failed} فشلت).`
                  : `اكتشف على ${processed} من ${pages.length} صفحة (${failed} فشلت — راجع طابور المراجعة).`,
            };
          }
          return {
            note:
              level !== 'L4' && queueAdded > 0
                ? `اكتشف على ${pages.length} صفحة. (${queueAdded} بند مراجعة في الطابور)`
                : `اكتشف على ${pages.length} صفحة.`,
          };
        } catch (e) {
          // STAGE 06 · PHASE 06 (FR-T6-016 · S6-O): رفض ميزانية الفصل يوقف حلقة
          // الفصل كلها بملاحظة أمينة — الصفحات الباقية لم تُحاول أصلاً (الشبكة
          // متوقفة عند الرفض) فلا تُكدَّس بنود طابور بلا كلفة جديدة (كانت كل
          // صفحة تالية تفشل بالسقف واحداً واحداً — ثقب W1-D/ن5+ن6 نفسه). البادئة
          // المصنّفة CHAPTER_BUDGET_* يصدرها حصراً رفض البوابة الفصلي
          if (
            e instanceof AiError &&
            e.code === 'AI_BUDGET_EXCEEDED' &&
            String(e.message).startsWith('CHAPTER_BUDGET_')
          ) {
            const required = String(e.message).startsWith('CHAPTER_BUDGET_REQUIRED');
            // STAGE 06 · PHASE 07 (FR-T6-010): سقف الفصل منتج طابور — بند
            // واحد مجمّد (dedup) لا تكدّس لكل صفحة (الباقية لم تُحاول أصلاً)
            this.enqueueReview(projectId, {
              family: 'chapter-budget',
              regionId: ctx.chapterId ?? '',
              reasonCode: required ? 'CHAPTER_BUDGET_REQUIRED' : 'CHAPTER_BUDGET_EXHAUSTED',
              reason: required
                ? `توقف الكشف عند رفض ميزانية الفصل (لا سقف مضبوط) عند ${processed} من ${pagesTotal} صفحة.`
                : `توقف الكشف عند استنفاد سقف ميزانية الفصل عند ${processed} من ${pagesTotal} صفحة — الشبكة متوقفة عند الرفض.`,
            });
            return {
              note: required
                ? `توقف الكشف عند ${processed} من ${pagesTotal} صفحة: لا سقف ميزانية فصل مضبوط — الرفض الاحترازي قبل الشبكة (اضبط سقف الفصل من الإعدادات أولاً).`
                : `توقف الكشف عند ${processed} من ${pagesTotal} صفحة: سقف ميزانية الفصل مستنفد — الشبكة متوقفة عند الرفض والصفحات المتبقية لم تُحاول.`,
            };
          }
          throw e;
        } finally {
          // (W12-A/4أ): رقع السكون للمالك حصراً — أمر مُلغى استلم غيرُه النافذة
          // لا يدوس running:false فوق أمر حي
          const stillOwner = this.runAbort === token;
          this.endRun(token);
          if (stillOwner) this.patch({ running: false, task: 'idle', phase: null });
        }
      }

      case 'apply-font': {
        const family = String(parsed.params.fontFamily ?? 'Noto Naskh Arabic');
        // STAGE 06 (S6-AC): كان apply-font يفرض الخط على كتل كل الفصول —
        // SELECT * FROM text_blocks بلا نطاق. الآن التطبيق محصور بفصل السياق:
        // الفصل المعروض صراحةً، وإلا فصل الصفحة المعروضة، وبلا الاثنين رفض
        // أمين — لا تخمين أول فصل (نمط S6-C).
        let scopeChapterId = ctx.chapterId;
        if (!scopeChapterId && ctx.pageId) {
          const { db } = this.projects.openProject(projectId);
          try {
            scopeChapterId = ((db.prepare(`SELECT chapter_id FROM pages WHERE id = ?`).get(ctx.pageId) as any)?.chapter_id as string | undefined) ?? null;
          } finally {
            db.close();
          }
        }
        if (!scopeChapterId) {
          return { note: 'حدد الفصل المستهدف (افتح صفحة منه أولاً) — لن أخمّن الفصل الأول.' };
        }
        this.withPageDb(projectId, ctx.pageId, (db) => {
          // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال): كتل
          // المناطق المثبتة تُستثنى — الخط لا يُفرض على ما ثبّته المالك
          const locked = this.lockedRegionIds(db);
          const blocks = (
            db
              .prepare(
                `SELECT * FROM text_blocks WHERE layer_id IN (SELECT id FROM layers WHERE page_id IN (SELECT id FROM pages WHERE chapter_id = ?))`,
              )
              .all(scopeChapterId) as any[]
          ).map((r) => ({ ...r, regionId: r.region_id, style: JSON.parse(r.style) }));
          let applied = 0;
          for (const b of blocks) {
            if (b.regionId && locked.has(b.regionId)) continue;
            b.style.fontFamily = family;
            db.prepare(`UPDATE text_blocks SET style = ? WHERE id = ?`).run(JSON.stringify(b.style), b.id);
            applied++;
          }
          db.prepare(
            `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
             VALUES (?, NULL, 'agent:apply-font', ?, ?, ?, 'agent', NULL, ?, 0)`,
          ).run(newId('h'), JSON.stringify({ family, count: applied }), 'null', `تطبيق الخط ${family}`, Date.now());
        });
        return { note: `تم تطبيق الخط ${family}.` };
      }

      case 'typeset':
      case 'fix-formatting': {
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): نفس رفض التخمين — بلا فصل
        // صريح ولا صفحة يُرفض؛ النطاق الفارغ تماماً تلتقطه ملاحظة النطاق الفارغ
        // أدناه (W9-D/م2 — لا نجاح زائف على صفر صفحات)
        if (parsed.scope !== 'page' && !ctx.chapterId && !ctx.pageId) {
          return { note: 'حدد الفصل المستهدف (افتح صفحة منه أولاً) — لن أخمّن الفصل الأول.' };
        }
        const token = this.beginRun();
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        this.patch({ running: true, paused: false, task: 'typesetting', phase: 'EXECUTE' });
        try {
          if (!this.shaper) this.shaper = await this.acquireShaper();
          // PHASE 10 (S4-003): التسجيل يحل fontFamily لكل كتلة داخل layout()
          const registry = this.fontRegistry ??= FontRegistry.create(this.fontsDir);
          const engine = new TextLayoutEngine(this.shaper, registry.defaultFontPath(), registry);
          const pages = this.scopePages(projectId, ctx, parsed.scope);
          // (W9-B/م7): النطاق الفارغ يُعلن صادقاً ويصفّر التقدم
          if (pages.length === 0) {
            this.patch({ chapterProgress: { done: 0, total: 0 } });
            return { note: 'لا صفحات في النطاق المستهدف.' };
          }
          let processed = 0;
          let cancelled = false;
          // STAGE 06 · PHASE 05 (FR-T6-015 · L2/L3/L4): مرآة الحلقة الكشفية —
          // تأكيد واحد بالضبط لكل صفحة عند L2 + فرق الطابور للجولة
          const approvedPages = new Set<string>();
          const queueBefore = this.state.reviewQueue.length;
          // (W10-B/ن2): المقام فور البدء — مرآة الحلقة الكشفية أعلاه
          this.patch({ chapterProgress: { done: 0, total: pages.length } });
          for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
            const pageId = pages[pageIdx]!;
            // FR-T6-003 (S6-D): توكن الإلغاء + بوابة الإيقاف المؤقت بين الصفحات
            await this.waitIfPaused();
            if (token.signal.aborted) {
              cancelled = true;
              break;
            }
            // FR-T6-015 (L2 — تأكيد-لصفحة): قبل التقاط الصفحة — لا تنضيد قبل
            // رضا بشري بهذه الصفحة
            if (level === 'L2' && !approvedPages.has(pageId)) {
              const ok = await this.awaitPageApproval(projectId, pageId, pageIdx + 1, pages.length, token.signal);
              if (!ok) {
                cancelled = true;
                break;
              }
              approvedPages.add(pageId);
            }
            const { db } = this.projects.openProject(projectId);
            try {
              const blocks = this.projects.getTextBlocks(db, pageId);
              const page = this.projects.getPageById(db, pageId);
              // P18-R1 (wave-2): الطبقات مرة لكل صفحة بجوار جلب blocks/page — للحلّال الموحد
              const layers = this.projects.getLayers(db, pageId);
              // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال): كتل
              // المناطق المثبتة لا تُنضّد — مرآة عقيدة runtime (filter !locked)؛
              // كان ملف الوكيل يعلنها ويخالفها (رأس كاذب صُحّح)
              const lockedRegions = this.lockedRegionIds(db, pageId);
              for (const b of blocks) {
                if (b.regionId && lockedRegions.has(b.regionId)) continue;
                const region = b.regionId ? this.getRegion(db, b.regionId) : null;
                // P18-R1 (wave-2 · ADR-0019 §5): توحيد الحلّال — كتلة بلا region لها layer.bbox
                // (إغلاق فجوة H05-M2)؛ بدائل null-page القائمة 800/1200 محفوظة بالبت
                const layer = b.layerId ? layers.find((l) => l.id === b.layerId) : undefined;
                const box = resolveTextBox(region, layer, page ?? { width: 800, height: 1200 });
                // STAGE 04 · PHASE 05: النموذج الموحد — الناتج مصنَّف (ok/empty/invalid)
                const res = await engine.layout(b.text, { w: box.w, h: box.h }, b.style);
                if (res.kind === 'empty') continue; // NEW-03-02: فقاعة فارغة — لا تصغير ولا حفظ
                if (res.kind === 'invalid') {
                  // NEW-03-01/03: مدخل فاسد — صف مراجعة صريح لا جواب صامت
                  this.enqueueReview(projectId, {
                    family: 'qc',
                    pageId,
                    reasonCode: 'BLOCK_INVALID',
                    reason: `كتلة نص بمدخلات غير صالحة (${res.issues.map((i) => i.code).join(', ')})`,
                  });
                  continue;
                }
                const style = { ...b.style, fontSize: res.fontSize };
                this.projects.upsertTextBlock(db, { ...b, style, renderedAt: new Date().toISOString() });
                if (res.overflow) {
                  this.enqueueReview(projectId, { family: 'qc', pageId, reasonCode: 'OVERFLOW_INK_MIN', reason: 'نص يفيض عن الفقاعة حتى بأصغر حجم' });
                }
                // P18-R1 (wave-2 · D5): توازن العوازل — صف مراجعة استشاري غير حاجب
                // بنمط علم الفيض القائم (X9a سلوك معرَّف لا رفض)
                const bal = isolateBalance(typeof b.text === 'string' ? b.text : '');
                if (!bal.balanced && bal.advisories) {
                  this.enqueueReview(projectId, { family: 'qc', pageId, reasonCode: 'ISOLATE_ADVISORY', reason: bal.advisories.map((a) => a.message).join('؛') });
                }
              }
              this.patch({ currentPageId: pageId, completedOps: this.state.completedOps + 1, phase: 'VERIFY' });
            } finally {
              db.close();
            }
            processed++;
            // FR-T6-004 (S6-I): التقدم الحي لحلقة التنضيد كذلك
            this.patch({ chapterProgress: { done: processed, total: pages.length } });
          }
          // ملاحظة أمينة بالإلغاء — لا ادعاء إنجاز؛ FR-T6-015: تعداد الطابور
          // عند L3 (وبقية التفاعلية) وصمت مؤجل عند L4 (الطابور يحمله)
          const queueAdded = this.state.reviewQueue.length - queueBefore;
          return {
            note: cancelled
              ? `أُلغي التنضيد بعد ${processed} من ${pages.length} صفحة.`
              : level !== 'L4' && queueAdded > 0
                ? `تم التنضيد/التصحيح. (${queueAdded} بند مراجعة في الطابور)`
                : 'تم التنضيد/التصحيح.',
          };
        } finally {
          // (W12-A/4أ): الملكية تحرس رقع السكون — مرآة الكشف أعلاه
          const stillOwner = this.runAbort === token;
          this.endRun(token);
          if (stillOwner) this.patch({ running: false, task: 'idle', phase: null });
        }
      }

      case 'retry-page': {
        const pageId = ctx.pageId;
        if (!pageId) return { note: 'حدد صفحة.' };
        // STAGE 06 · PHASE 04 (FR-T6-003): نافذة توكن للأمر — stop() يجهضها ويُلغي
        // المهمة عبر control (لا حلقة محلية هنا تفحص التوكن بين صفحات)
        const token = this.beginRun();
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        this.patch({ running: true, paused: false, task: 'exporting', phase: 'EXECUTE' });
        try {
          const job = await this.pipelines.run(
            {
              projectId,
              chapterId: ctx.chapterId,
              pageIds: [pageId],
              pipeline: 'editing',
              options: { runCleanup: false, runQc: true, exportFormat: null },
            },
            // STAGE 06 · PHASE 04 (FR-T6-003/004): نفس خطافي الإشراف — jobId
            // عند البدء وتقدم حي (total=1 للاستهداف الصفحي).
            // (W17-F/ع1) ملكية الحدث: أحداث جولة سابقة ملغاة (خطوة طويلة
            // أكملت بعد الإلغاء) لا تنزف داخل عدادات هذه الجولة — الحدث
            // يعبر حصراً إن كان صاحبه يملك النافذة الحية
            (() => {
              let myJobId: string | null = null;
              return {
                onJobId: (jobId: string) => {
                  myJobId = jobId;
                  this.currentJobId = jobId;
                  this.patch({ currentJobId: jobId });
                },
                onEvent: (kind: string, data: Record<string, unknown>) => {
                  if (myJobId === null || this.currentJobId !== myJobId) return;
                  this.onJobEvent(kind, data);
                },
              };
            })(),
          );
          return { jobId: job.id, note: `إعادة معالجة الصفحة — انتهت بحالة: ${job.status}.` };
        } finally {
          // (W12-A/4أ): الملكية تحرس رقع السكون وتحرير النافذة
          const stillOwner = this.runAbort === token;
          this.endRun(token);
          if (stillOwner) {
            this.currentJobId = null;
            // (W9-A/م5): لا تسريب task/phase — السكون يعيد الخلية كما في detect/typeset
            this.patch({ running: false, currentJobId: null, task: 'idle', phase: null });
          }
        }
      }

      case 'run-pipeline': {
        const pipeline = (parsed.params.pipeline as 'editing' | 'translation') ?? 'editing';
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): نطاق الفصل بلا فصل صريح يُرفض
        // أميناً هنا قبل بلوغ الأنبوب (CHAPTER_TARGET_REQUIRED هناك — الرفضان
        // متكاملان: الوكيل يوجه بالتوجيه والأنبوب يحرس العقد)
        if (parsed.scope !== 'page' && !ctx.chapterId) {
          return { note: 'حدد الفصل المستهدف (افتح صفحة منه أولاً) — لن أخمّن الفصل الأول.' };
        }
        const pageIds = parsed.scope === 'page' && ctx.pageId ? [ctx.pageId] : null;
        // STAGE 06 · PHASE 04 (FR-T6-003 · إصلاح W9-A/م7): نافذة التوكن هنا
        // لنداءات بوابة الوكيل المباشرة حصراً (لا شيء منها في هذا القصد) —
        // إلغاء مهمة الأنبوب نفسها يسلك مسار control('cancel') في stop() الذي
        // يجهض AbortController خاصاً بالأنبوب (runtime)؛ لا حاجة لحلقة محلية
        const token = this.beginRun();
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        // (W9-A/م10): task/phase حيّان أثناء التشغيل — «idle» كانت تكذب على اللوحة
        const task: AgentTask = pipeline === 'translation' ? 'translating' : 'typesetting';
        this.patch({ running: true, paused: false, task, phase: 'EXECUTE', currentJobId: null });
        try {
          // STAGE 06 · PHASE 05 (FR-T6-015 · L2): بوابة تأكيد الصفحة داخل مسار
          // الأنبوب — المنسق يستدعيها قبل كل صفحة في كل خطوة صفحية، ومجموعة
          // الإيقاف تضمن تأكيداً واحداً بالضبط لكل صفحة في الجولة؛ المستويات
          // الأخرى لا تمرر الخطاف أصلاً (صفر كلفة عليها)
          const approvedPages = new Set<string>();
          // (W17-F/ع1) ملكية الحدث — إغلاق لكل جولة: أحداث جولة سابقة ملغاة
          // لا تنزف داخل مقام/بسط هذه الجولة (خطوة export طويلة فوق sharp
          // تكتمل بعد الإلغاء وتبث أحداثها؛ الحدث يعبر حصراً لصاحب النافذة)
          let myJobId: string | null = null;
          const hooks: PipelineRunHooks = {
            // FR-T6-003 (S6-A): jobId مكشوف عند البدء — currentJobId يُبث حياً
            // قبل أي خطوة فتعمل stop/pause/resume طوال التشغيل
            onJobId: (jobId) => {
              myJobId = jobId;
              this.currentJobId = jobId;
              this.patch({ currentJobId: jobId });
            },
            // FR-T6-004 (S6-I): chapterProgress من أحداث المنسق نفسها —
            // job-started يضبط المقام وprogress@export يزيد البسط
            onEvent: (kind, data) => {
              if (myJobId === null || this.currentJobId !== myJobId) return;
              this.onJobEvent(kind, data);
            },
            ...(level === 'L2' ? { onPageGate: (pageId: string, signal: AbortSignal) => this.gatePipelinePage(pageId, signal, approvedPages) } : {}),
          };
          const job = await this.pipelines.run(
            {
              projectId,
              chapterId: ctx.chapterId,
              pageIds,
              pipeline,
              // STAGE 06 · PHASE 04 (FR-T6-006 · S6-E): runCleanup:false دائماً —
              // كان يُطلب لمسار editing فيدفع حتى ينكسر منتصفاً عند إطفاء
              // كتابة التنظيف (S5-005)؛ الأنبوب الآن يرفض أي طلب cleanup قبل
              // أي كلفة، والوكيل لا يطلبه أصلاً (خيار التنظيف عبر الطور 16
              // المستقبلي وقناة المراجعة الصريحة — ليس عبر الأنبوب)
              options: { runCleanup: false, runQc: true, exportFormat: null },
            },
            hooks,
          );
          // ملاحظة أمينة: run ينتظر الاكتمال — فالإعلان يذكر الحالة النهائية
          // لا «بدأ» الزائفة (الإشراف الحي كان يصل عبر الحدث لا الملاحظة).
          // FR-T6-015: مؤشر المراجعة عند النتائج المنقوصة يظهر في المستويات
          // التفاعلية ويصمت عند L4 (الطابور/الأحداث تحمل التفاصيل دائماً)
          const needsReview = job.status === 'completed-with-failures' || job.status === 'failed';
          const base = `انتهى المسار (${pipeline}) بحالة: ${job.status}.`;
          return { jobId: job.id, note: level !== 'L4' && needsReview ? `${base} راجع طابور المراجعة وسجل الأحداث.` : base };
        } finally {
          // (W12-A/4أ): الملكية تحرس رقع السكون وتحرير النافذة
          const stillOwner = this.runAbort === token;
          this.endRun(token);
          if (stillOwner) {
            this.currentJobId = null;
            // (W9-A/م5/م10): إعادة السكون كاملة — لا تسريب task/phase بعد الاكتمال
            this.patch({ running: false, currentJobId: null, task: 'idle', phase: null });
          }
        }
      }

      // ---- P23/PL3-002: قصدود التحرير المتقدم تنفّذ فعلياً (كانت تسقط إلى ملاحظة تخطيط) ----
      case 'find-replace': {
        if (!ctx.pageId) return { note: 'حدد صفحة أولاً.' };
        // (W17-C + W18-C) المصنِّف الوحدوي parseFindReplace أعلى الملف — نفس
        // المعايرة للوثيقة والتنفيذ. الملتبس يُرفض أميناً بتوجيه التنصيص (لا
        // تدمير بتخمين أول فاصل)، والبديل الفارغ/التطويل-فقط يُرفض بصيغة الأمر
        const parsedFR = parseFindReplace(ctx.raw);
        if (parsedFR.kind === 'bad-format') return { note: 'صيغة الأمر: «استبدل <النص> بـ <البديل>».' };
        if (parsedFR.kind === 'ambiguous') {
          return { note: 'الأمر ملتبس — يحتمل فاصلَين (بحث متعدد الكلمات يبدأ بكلمة مسبوقة بـ«ب»). ضع البحث والبديل بين علامات تنصيص: استبدل «النص الكامل» بـ«البديل».' };
        }
        const { find, replacement } = parsedFR;
        // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال، W14-C/م2):
        // كتل المناطق المقفلة تُستثنى عبر معامل الاستثناء المحركي
        const lockedFR = this.lockedPageRegions(projectId, ctx.pageId);
        const { applied } = engines.applyPageFindReplace(
          this.projects, projectId, ctx.pageId, find, replacement,
          { scope: 'page', regex: false, caseSensitive: true, wholeWord: false, field: 'arabic' }, 'agent',
          [...lockedFR],
        );
        // (W17-C/م2) صدى الزوج في النتيجة — المالك يرى ما خُزِّن فعلاً لا
        // عدّاً مجرداً (الشروط اللاحقة الملتقطة ضمن البديل مكشوفة له هنا)
        return {
          note:
            applied > 0
              ? `استُبدل في ${applied} كتلة («${find}» → «${replacement}»).`
              : `لا تطابقات («${find}» → «${replacement}»).`,
        };
      }
      case 'batch-format': {
        if (!ctx.pageId) return { note: 'حدد صفحة أولاً.' };
        // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال، W14-C/م2):
        // مرآة استثناء find-replace — كتل المناطق المقفلة خارج التنسيق الجماعي
        const lockedBF = this.lockedPageRegions(projectId, ctx.pageId);
        const { applied } = engines.applyPageBatchFormat(this.projects, projectId, ctx.pageId, { style: {} }, 'agent', [...lockedBF]);
        return { note: `وُحّد التنسيق على ${applied} كتلة.` };
      }
      case 'mask-op': {
        if (!ctx.pageId) return { note: 'حدد صفحة ومنطقة أولاً.' };
        const page = this.projects.getPageDb(projectId, ctx.pageId);
        const { db } = this.projects.openProject(projectId);
        let regionBbox: { x: number; y: number; w: number; h: number } | null = null;
        let regionId = ctx.regionId;
        try {
          if (!regionId) regionId = this.firstRegion(db, ctx.pageId);
          const regions = this.projects.getRegions(db, ctx.pageId);
          const target = regions.find((r) => r.id === regionId);
          // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال): قناع فوق
          // منطقة مثبتة يجهّزها للتنظيف = مسّ لما ثبّته المالك — رفض مصنّف
          if (target?.locked) {
            return { note: `المنطقة ${regionId} مثبتة (locked) — لا أطّلع قناعاً فوق مناطق مثبتة.` };
          }
          regionBbox = target?.bbox ?? null;
        } finally {
          db.close();
        }
        if (!regionBbox) return { note: 'لا منطقة للتعامل معها.' };
        const { paintedPx } = engines.applyMaskStrokes(
          this.projects, projectId, ctx.pageId,
          `${ctx.pageId}:mask:agent`, [{ tool: 'rect', points: [], radius: 0, box: regionBbox }],
          page?.width ?? 1000, page?.height ?? 1400, 'replace', 'agent',
        );
        return { note: `طلّب القناع على المنطقة (${paintedPx} بكسل) — جاهز للتنظيف السحابي.` };
      }
      case 'bubble-fit': {
        if (!ctx.pageId) return { note: 'حدد صفحة ومنطقة أولاً.' };
        if (!this.shaper) this.shaper = await this.acquireShaper();
        const { db } = this.projects.openProject(projectId);
        try {
          const blocks = this.projects.getTextBlocks(db, ctx.pageId);
          const regions = this.projects.getRegions(db, ctx.pageId);
          const regionId = ctx.regionId ?? this.firstRegion(db, ctx.pageId);
          const region = regions.find((r) => r.id === regionId);
          const block = blocks.find((b) => b.regionId === regionId) ?? blocks[0];
          if (!region || !block) return { note: 'لا نص/منطقة للملاءمة.' };
          // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال، W14-C/م1):
          // الفحص يشمل كتلة الاحتياط نفسها — السقوط إلى blocks[0] كان يمرر
          // كتلة منطقة مثبتة تحت مناطق غير مقفلة بلا كتل: الفحص على منطقة
          // الكتلة المختارة فعلاً لا على المنطقة المستهدفة وحدها
          if (region.locked) {
            return { note: `المنطقة ${regionId} مثبتة (locked) — لا أعدّل مناطق مثبتة.` };
          }
          if (block.regionId && block.regionId !== regionId) {
            const blockRegion = regions.find((r) => r.id === block.regionId);
            if (blockRegion?.locked) {
              return { note: `الكتلة الاحتياطية تابعة لمنطقة مثبتة (${block.regionId}) — لا أعدّل مناطق مثبتة.` };
            }
          }
          // PHASE 11 — تقارب مسار الوكيل على المحرك الواحد (PL3-095/P09-A09-D3):
          // كانت الملاءمة تقيس بمخزن واحد اتجاه 'rtl' صلب بلا نمط الكتلة (عائلة/
          // ميزات/محاور/سلسلة احتياط) وبـ lineHeight 1.6 صلبة وبانهيار الفقرات —
          // كل مسارات الانحراف الأربعة. الآن: engine.layout بالنمط الكامل.
          // PHASE 12 (P12-F05/B03 §4-5): إحلال margin اليدوي بpadding عبر النمط —
          // يغلق «انحراف الإحداثين» (ملاءمة على inner مقابل تصدير على bbox الكامل):
          // ww/wh من المحرك نفسه، وpadding يُثبَّت في صف الكتلة فيتطابق الحفظ/التصدير.
          const registry = this.fontRegistry ??= FontRegistry.create(this.fontsDir);
          const engine = new TextLayoutEngine(this.shaper, registry.defaultFontPath(), registry);
          // PHASE 13 (C01-1/E02): المنطقة القابلة للكتابة من هندسة inscribed —
          // المضلع (المشتق عند الكشف — D05) يُحوّل حشيةً رباعية محسوبة داخل
          // bbox فيُمرر للمحرك كpadding (صفر تعديل محرك — برهان E01 57/57).
          // بلا مضلع: هوية P12 بالبت (userPad الافتراضي كما هو — كناري الوكيل في agent.test.ts).
          // الفاسد يُعلن SHAPE_INVALID ويسقط bbox كنسياً (إعلان لا توقف — F06).
          const userPad: import('@shared/typesetting/model').Padding =
            (block.style as { padding?: import('@shared/typesetting/model').Padding }).padding ??
            { top: 4, right: 4, bottom: 4, left: 4 };
          const shape = classifyRegionShape(region);
          const badShape = region.polygon !== null && shape === null;
          // P14-CP4 (S17 · C03 §4 · E02): إدراك الكومة في اشتقاق الرباعية — بوابة
          // العقد ثم effectAwareQuad (بلا كومة ∨ محايدة ⇒ تعبير P13 حرفياً — كناري
          // كناري الوكيل لا يتحرك: نفس النداء بمفتاح الكاش نفسه)؛ الفاسدة ⇒ undefined
          // + علم EFFECTS_INVALID أدناه (رسم بلا تأثيرات — إعلان لا توقف).
          const rawStack = (block.style as { effects?: unknown }).effects;
          const stackVerdict = rawStack == null ? null : validateEffectStackV2(rawStack);
          const stack = rawStack != null && stackVerdict?.ok ? (rawStack as TextEffectStack) : undefined;
          // P20/ADR-0022 (widthAtY): الشكل بياناتً في shapeProfile نسبياً للصندوق
          // (صندوق النداء ≡ region.bbox أبعاداً وأصلاً) والحشية الخام user⊕effect
          // (mergePad: كومة صفرية ⇒ userPad بالمرجع)؛ المحرك يلف بالبانديات السطرية
          // الموسّطة ويسترد الأفق المقيس. بلا شكل: userPad بالبت (توافقية رجعية).
          const pad: import('@shared/typesetting/model').Padding =
            shape ? mergePad(userPad, effectPadOf(stack)) : userPad;
          const profile20 = shape ? effectAwareProfile(shape, region.bbox, stack) : undefined;
          // PHASE 13 (C03): أرضية القراءة 10 عالمياً — بدل 8 الصمّاء (تغلق فجوة
          // fit@8/export@10 — S4-018) مع احترام أرضية أشد من نمط الكتلة (G02 it-3).
          const floor = Math.max(block.style.minFontSize ?? 0, MIN_READABLE_FONT_PX);
          const res = await engine.layout(block.text, { w: region.bbox.w, h: region.bbox.h }, {
            ...block.style,
            padding: pad,
            shapeProfile: profile20 ?? undefined,
            minFontSize: floor,
            fontSize: block.style.fontSize,
          });
          if (res.kind === 'empty') return { note: 'فقاعة فارغة — لا ملاءمة ولا حفظ (NEW-03-02).' };
          if (res.kind === 'invalid') {
            this.enqueueReview(projectId, {
              family: 'qc',
              pageId: ctx.pageId,
              reasonCode: 'FIT_INVALID',
              reason: `ملاءمة بمدخلات غير صالحة (${res.issues.map((i) => i.code).join(', ')})`,
            });
            return { note: `ملاءمة مرفوضة: ${res.issues.map((i) => i.code).join(', ')}` };
          }
          // P12-F05: النسب على الشريط الكتابي (ww/wh — لا inner اليدوي) والحبر
          // الصادق: visualOverflow يفجّر المراجعة (القصّ غير مشروط عند bbox — B06)،
          // وrequiredScale يغطي الحبر كاملاً (inkHeight من inkBottomPx − pad.top).
          // P13: pad هنا هو الفعّال (المشتق عند الشكل) فالفيض يقاس على الشريط
          // الحقيقي للمنطقة — إغلاق هروب 115.9px خارج المنحنى (A06).
          const ww = region.bbox.w - pad.left - pad.right;
          const wh = region.bbox.h - pad.top - pad.bottom;
          const wRatio = Math.max(0, ...res.lines.map((l) => l.width)) / Math.max(1, ww);
          const hRatio = res.heightPx / Math.max(1, wh);
          const inkRatio =
            res.inkBottomPx !== undefined ? (res.inkBottomPx - pad.top) / Math.max(1, wh) : hRatio;
          const fit = {
            fontSize: res.fontSize,
            fits: !res.overflow && res.visualOverflow !== true,
            requiredScale: Math.max(1, wRatio, hRatio, inkRatio),
            emergencyBreaks: res.emergencyBreaks === true,
          };
          const beforeSize = block.style.fontSize;
          // P13-C05/E02: أعلام المراجعة الأربعة بأنواع موحدة (قوالب عربية مغلقة):
          // OVERFLOW_GEO (فيض هندسي على الشريط المشتق) · OVERFLOW_INK (حبري —
          // visualOverflow) · FLOOR_REACHED (استنفاد الملاءمة عند الأرضية) ·
          // SHAPE_INVALID (مضلع فاسد — قبل كل شيء). إعلان لا توقف في كل الأحوال.
          const flags: string[] = [];
          if (badShape) flags.push(`SHAPE_INVALID:منطقة ${regionId}: مضلع فاسد — سقطت الملاءمة إلى bbox`);
          // P14-CP4 (E02 §2-ب): العضو الخامس — كومة فاسدة سقطت كلياً (غير مشروط
          // بـ!fit.fits — بنمط SHAPE_INVALID: إعلان دائماً لا يوقف).
          if (rawStack != null && stackVerdict != null && !stackVerdict.ok) {
            flags.push(`EFFECTS_INVALID:منطقة ${regionId}: سقطت كومة التأثيرات كلياً (${stackVerdict.issues[0]?.code ?? 'EFFECTS_ELEMENT_INVALID'} — ${stackVerdict.errors[0] ?? 'كومة غير صالحة'}) — رُسم النص بلا أي تأثير`);
          }
          // P15 (C01-9 · B04-ج · F03/G04): استهلاك res.tofu في الوكيل — علم السبب
          // فوق بوق الأنبوب (يغلق فجوة التوفو الصامت في قناة الوكيل — B04-خطر-8).
          // نطاق الكشف Han+Kana حصراً (Hangul مستثنى — إنذار كاذب بعد إضافة SC)؛
          // fontTried بbasename لا المسار المطلق (F03-2)؛ tofuCount غليفات (F03-3).
          if (res.tofu) {
            const cjk = res.tofu.codepoints.filter(
              (c) => (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3040 && c <= 0x30ff),
            );
            if (cjk.length > 0) {
              flags.push(`CJK_FONT_MISSING:منطقة ${regionId}: CJK بلا خط في السلسلة (جرّب: ${res.tofu.fontTried.map((f) => basename(f)).join('، ')}) — سيرسم ${res.tofu.count} توفو؛ أضف خطاً صينياً`);
            }
          }
          if (!fit.fits) {
            if (res.overflow) flags.push(`OVERFLOW_GEO:منطقة ${regionId}: النص يجاوز الشريط الكتابي المشتق (تكبير ×${fit.requiredScale.toFixed(3)})`);
            if (res.visualOverflow === true) flags.push(`OVERFLOW_INK:منطقة ${regionId}: الحبر يجاوز الشريط (inkBottomPx=${res.inkBottomPx?.toFixed(1) ?? '؟'}px) — القصص شبكة أمان عند bbox (ADR-0014)`);
            if (fit.fontSize <= floor) flags.push(`FLOOR_REACHED:منطقة ${regionId}: وصلت أرضية القراءة (${floor}px) والنص لا يلائم — يتطلب مراجعة بشرية`);
          }
          if (flags.length > 0) {
            for (const reason of flags) {
              // الكود المصنف = بادئة العلم المستقرة بعقد (B06) — مفتاح dedup
              this.enqueueReview(projectId, {
                family: 'qc',
                pageId: ctx.pageId,
                regionId,
                reasonCode: reason.split(':')[0] || 'QC_FLAG',
                reason,
              });
            }
          }
          this.projects.upsertTextBlock(db, {
            ...block,
            // P13-E06 (خيار-2): يُحفظ userPad فقط لا الحشية المشتقة — منعاً للطيّ
            // التراكمي (ملاءمة تلو ملاءمة كانت ستقرأ quad السابق كuserPad —
            // كاشف H03/M10)؛ التصدير يشتق طازجاً من polygon نفسه (نفس القيم).
            style: { ...block.style, fontSize: fit.fontSize, padding: userPad } as typeof block.style,
          });
          // P23/V4: أثر تراجع لملاءمة الفقاعة (كان يكتب بلا سجل)
          this.projects.addHistory(db, {
            projectId, pageId: ctx.pageId,
            kind: 'agent:bubble-fit', payload: { regionId, fontSize: fit.fontSize },
            inverse: { regionId, fontSize: beforeSize },
            label: `ملاءمة فقاعة (${beforeSize}→${fit.fontSize})`, actor: 'agent', providerId: null,
            ts: Date.now(), revision: (db.prepare(`SELECT COALESCE(MAX(revision), 0) r FROM history`).get() as any).r + 1,
          });
          return {
            note: `ملاءمة الفقاعة: الحجم ${fit.fontSize} (${fit.fits ? 'يلائم' : `يحتاج تكبير ×${fit.requiredScale.toFixed(3)}`})${fit.emergencyBreaks ? ' — بكسر طارئ للكلمات الطويلة' : ''}${shape ? ' — هندسة inscribed' : ''}.${flags.length > 0 ? ` (${flags.length} تنبيه${flags.length > 1 ? 'ات' : ''} مراجعة)` : ''}`,
          };
        } finally {
          db.close();
        }
      }
      case 'region-edit': {
        if (!ctx.pageId) return { note: 'حدد صفحة ومنطقة أولاً.' };
        const { db } = this.projects.openProject(projectId);
        let regionId = ctx.regionId;
        try {
          if (!regionId) regionId = this.firstRegion(db, ctx.pageId);
        } finally {
          db.close();
        }
        if (!regionId) return { note: 'لا منطقة.' };
        // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال، W14-C/م4):
        // الربط بفقاعة كتابة على صف المنطقة — منطقة مثبتة لا تُربط ذاتياً
        {
          const { db: dbR } = this.projects.openProject(projectId);
          try {
            const target = dbR.prepare(`SELECT locked FROM regions WHERE id = ?`).get(regionId) as { locked: number } | undefined;
            if (target?.locked) {
              return { note: `المنطقة ${regionId} مثبتة (locked) — لا أعدّل مناطق مثبتة.` };
            }
          } finally {
            dbR.close();
          }
        }
        const res = engines.applyRegionEdit(
          this.projects, projectId, ctx.pageId,
          { kind: 'associate', regionId, bubbleId: (parsed.params.bubbleId as string) ?? null, previousBubbleId: null },
          'agent',
        );
        return { note: res.applied ? 'تم الربط بالفقاعة.' : `لم يُطبق: ${res.note}` };
      }
      case 'proofread':
      case 'review-alternatives': {
        // تدقيق/بدائل = نداء سحابي (قدرة context) — ممنوع في وضع التحرير فقط (قاعدة Mode A)
        const meta = this.projects.getMeta(projectId);
        if (meta?.mode === 'editing') {
          return { note: 'المشروع في وضع التحرير فقط — التدقيق السحابي متاح عند تفعيل وضع الترجمة.' };
        }
        if (!ctx.pageId) return { note: 'حدد صفحة أولاً.' };
        const pairs = engines.collectPairs(this.projects, projectId, ctx.pageId);
        if (pairs.length === 0) return { note: 'لا نصوص للتدقيق على هذه الصفحة.' };
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-D): نداء بوابة الوكيل الأخير يحمل
        // signal أيضاً — «تمرير AbortSignal لكل استدعاء بوابة» بلا استثناء
        const token = this.beginRun();
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        try {
          // STAGE 06 · PHASE 06 (FR-T6-016): نفس نطاق ميزانية الفصل يمر مع نداء
          // السياق — تجميع السقف عبر runIds الفصل كله (agent:* + job:*)
          const chapterScope = ctx.chapterId ? `chapter:${ctx.chapterId}` : undefined;
          const summary = parsed.intent === 'proofread'
            ? await engines.proofreadViaGateway(this.gateway, `agent:${projectId}`, pairs, token.signal, chapterScope)
            : await engines.alternativesViaGateway(this.gateway, `agent:${projectId}`, pairs, token.signal, chapterScope);
          return { note: summary.slice(0, 500) || 'اكتمل التدقيق.' };
        } catch (e) {
          if (e instanceof AiError && e.code === 'AI_CAPABILITY_MISSING') {
            return { note: 'لا يوجد مزود مفعّل يوفر قدرة السياق — فعّل مزوداً من الإعدادات.' };
          }
          // STAGE 06 · PHASE 06 (FR-T6-016): رفض ميزانية الفصل ملاحظة أمينة لا
          // استثناءً يتسرب خارج executeCommand (ثقب W1-D/ن5 القائم للسقف عموماً —
          // يُغلق هنا لحصر البادئة الفصلية الجديدة دون مس سلوك غيرها)
          if (
            e instanceof AiError &&
            e.code === 'AI_BUDGET_EXCEEDED' &&
            String(e.message).startsWith('CHAPTER_BUDGET_')
          ) {
            const required = String(e.message).startsWith('CHAPTER_BUDGET_REQUIRED');
            this.enqueueReview(projectId, {
              family: 'chapter-budget',
              regionId: ctx.chapterId ?? '',
              reasonCode: required ? 'CHAPTER_BUDGET_REQUIRED' : 'CHAPTER_BUDGET_EXHAUSTED',
              reason: required
                ? 'رفض ميزانية الفصل: لا سقف مضبوط — الرفض الاحترازي قبل الشبكة.'
                : 'رفض ميزانية الفصل: السقف مستنفد — الشبكة متوقفة عند الرفض.',
            });
            return {
              note: required
                ? 'رفض ميزانية الفصل: لا سقف مضبوط — الرفض الاحترازي قبل الشبكة (اضبط سقف الفصل من الإعدادات أولاً).'
                : 'رفض ميزانية الفصل: السقف مستنفد — الشبكة متوقفة عند الرفض.',
            };
          }
          throw e;
        } finally {
          this.endRun(token);
        }
      }

      case 'cleanup':
      case 'review':
      default:
        return { note: `الأمر (${parsed.intent}) يتطلب تحديد نطاق أولاً — استخدم: اكتشف/نضّد/ثبّت الخط أو حدد صفحة.` };
    }
  }

  // ---- أدوات ----

  /** STAGE 06 · PHASE 07 (FR-T6-010 · S6-M): الإدراج الموحد — كل منتجي المراجعة
   *  يمرون هنا حصراً: الجدول المثابر (هجرة v7) ثم إسقاط AgentState.reviewQueue
   *  منه (لا مصفوفة RAM بعد الآن — إعادة التشغيل لا تُفرغ الطابور). dedup
   *  بالفهرس الفريد الجزئي (family, page, region, reason_code) WHERE status='OPEN'
   *  — على الكود المصنف لا النص الحر؛ نفس العيب بعد DISMISS يفتح بنداً جديداً
   *  (لا تكتيم دائماً). الإسقاط بسقف مسمّى (البث لا يحمل الجدول كاملاً). */
  private enqueueReview(
    projectId: string,
    item: { family: 'qc' | 'cleanup' | 'needs-cloud' | 'chapter-budget' | 'translation'; pageId?: string | null; regionId?: string | null; reasonCode: string; reason: string },
  ): void {
    if (!projectId) return; // بلا مشروع معروف: لا إدراج (فشل مبكر خارج نطاق الطابور)
    const { db } = this.projects.openProject(projectId);
    let projection: { pageId: string; reason: string }[];
    try {
      enqueueReviewItem(db, item);
      projection = agentQueueProjection(db);
    } finally {
      db.close();
    }
    // STAGE 06 · PHASE 08 (صيد W21-A/ث8): لا بث إسقاط مشروع فوق حالة مشروع آخر
    if (this.state.projectId !== projectId) return;
    this.patch({ reviewQueue: projection });
  }

  /** STAGE 06 · PHASE 07+08 (FR-T6-010 · صيد W21-A/ث2): إعادة تحميل الإسقاط من
   *  الجدول عند فتح المشروع وبعد كل قرار — بلا ختم هوية: المسارات الخلفية
   *  (خطاف ميزانية الأنبوب وqueue:decide لمشروع آخر) لا تختطف مشروع الوكيل
   *  الحي؛ الهوية تُختم في onProjectOpened وحده. */
  reloadReviewQueue(projectId: string): void {
    if (!projectId) return;
    if (this.state.projectId !== projectId) return;
    const { db } = this.projects.openProject(projectId);
    let projection: { pageId: string; reason: string }[];
    try {
      projection = agentQueueProjection(db);
    } finally {
      db.close();
    }
    this.patch({ reviewQueue: projection });
  }

  private scopePages(projectId: string, ctx: { chapterId: string | null; pageId: string | null }, scope: ParsedAgentCommand['scope']): string[] {
    const { db } = this.projects.openProject(projectId);
    try {
      if (scope === 'page' && ctx.pageId) return [ctx.pageId];
      // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): احتياط تخمين أول فصل حُذف — كان
      // يخمّن أول فصل بترتيب sort_order فيعالج الفصل الخطأ في المشاريع متعددة
      // الفصول؛ الفصل الآن صريح من السياق (الفصل المعروض في اللوحة) والرفض
      // بلا تصريح يحدث في قصدود الأوامر قبل هذه الدالة
      const chapterId = ctx.chapterId;
      if (!chapterId) return ctx.pageId ? [ctx.pageId] : [];
      return this.projects.listPages(db, chapterId).map((p) => p.id);
    } finally {
      db.close();
    }
  }

  private withPageDb(projectId: string, pageId: string | null, fn: (db: BetterSqlite3.Database, pageId: string | null) => void): void {
    const { db } = this.projects.openProject(projectId);
    try {
      fn(db, pageId);
    } finally {
      db.close();
    }
  }

  private firstRegion(db: BetterSqlite3.Database, pageId: string | null): string | null {
    if (!pageId) return null;
    // STAGE 06 · PHASE 21 (S6-W إغلاق): ترتيب rowid صريح — الحتمية *عقد*لا حالية
    const r = db.prepare(`SELECT id FROM regions WHERE page_id = ? ORDER BY rowid LIMIT 1`).get(pageId) as any;
    return r?.id ?? null;
  }

  private getRegion(db: BetterSqlite3.Database, regionId: string): TextRegion | null {
    const r = db.prepare(`SELECT * FROM regions WHERE id = ?`).get(regionId) as any;
    return r ? { ...r, bbox: JSON.parse(r.bbox), locked: !!r.locked } : null;
  }

  /** حد محاولات صارم لكل عملية — لا حلقات لا نهائية (متطلب §9)
   *  STAGE 06 · PHASE 04 (FR-T6-003 · S6-D + إصلاح W9-A/م4): signal اختياري
   *  والعودة بوليانية — true: العملية أنجزت فعلاً؛ false: أُلغيت (رمي
   *  AI_CANCELLED بعد إجهاض — رحيل صامت: صفر failedOps وصفر طابور، إيقاف
   *  المستخدم قرار إشراف لا عيب) أو فشلت نهائياً (تُوثّق failedOps وطابور
   *  المراجعة كما قبل). خطأ حقيقي غير إلغائي بعد إجهاض لا يُبتلع — الفحص على
   *  كود AI_CANCELLED لا على حالة الإشارة وحدها */
  private async withRetry(op: string, fn: () => Promise<void>, signal?: AbortSignal): Promise<boolean> {
    let attempt = 0;
    while (attempt <= MAX_OP_RETRIES) {
      attempt++;
      try {
        await fn();
        return true;
      } catch (e) {
        // الإلغاء رحيل صمت — ليس فشلاً يوثّق
        if (signal?.aborted && e instanceof AiError && e.code === 'AI_CANCELLED') return false;
        // STAGE 06 · PHASE 06 (FR-T6-016 · S6-O): رفض ميزانية الفصل يُعاد رميه
        // لا يُبتلع فشل-صفحة — استنفاد/غياب سقف الفصل شرط تشغيلة يوقف حلقة
        // الفصل كلها (الشبكة متوقفة عند الرفض؛ الصفحات الباقية لم تُحاول فلا
        // تُكدّس بنود طابور بلا كلفة جديدة). حصراً للبادئة الفصلية المصنّفة —
        // رفض السقف العادي (budgetUsd/maxRequestsPerRun) يبقى فشل-صفحة كما كان
        if (
          e instanceof AiError &&
          e.code === 'AI_BUDGET_EXCEEDED' &&
          String(e.message).startsWith('CHAPTER_BUDGET_')
        ) {
          throw e;
        }
        const retryable = e instanceof AiError && e.retryable;
        if (!retryable || attempt > MAX_OP_RETRIES) {
          this.patch({ failedOps: this.state.failedOps + 1 });
          this.enqueueReview(this.state.projectId ?? '', {
            family: 'qc',
            pageId: this.state.currentPageId ?? '',
            reasonCode: 'OP_FAILED',
            reason: `فشل ${op}: ${e instanceof Error ? e.message : String(e)}`,
          });
          return false; // لا يوقف بقية الفصل — يدرج في طابور المراجعة
        }
        this.patch({ retryCount: this.state.retryCount + 1 });
      }
    }
    return false;
  }
}

function idleState(): AgentState {
  return {
    projectId: null,
    task: 'idle',
    currentPageId: null,
    phase: null,
    detectedRegions: 0,
    completedOps: 0,
    failedOps: 0,
    pendingOps: 0,
    providerId: null,
    retryCount: 0,
    confidence: null,
    chapterProgress: { done: 0, total: 0 },
    reviewQueue: [],
    running: false,
    paused: false,
    // STAGE 06 · PHASE 05 (FR-T6-015): السكون يحمل التحفظ الأشد (L0) حتى أول
    // لقطة؛ المرآة تُستبدل بلقطة المشروع عند أول أمر (patch autonomy)
    autonomy: 'L0',
    // STAGE 06 · PHASE 04 (FR-T6-003): عضو الإشراف الحي — null في السكون
    currentJobId: null,
    // STAGE 06 · PHASE 05 (FR-T6-015): لا فعل موقوف ولا بوابة صفحة في السكون
    pendingApproval: null,
    awaitingPageConfirm: null,
  };
}

export type { WorkMode };
