// P20-R3 — خيوط QC الكاملة (بند القبول #12 المؤجل): بطارية الوحدة النقية
// لمجمّع src/shared/qc/qcThreads.ts + دليل تكامل حيّ أن أنبوباً حقيقياً ينتج
// التحذيرات فتُجمَّع بخيوطه عبر القارئ نفسه الذي تستهلكه قناة jobs:events
// وقائمة مراجعة المحرر (ReviewListPanel).
//
// الكتلة (أ): القوالب الحرفية — كل سطر هنا منسوخ بتّياً من runtime.ts:599-717
// (المنتجات الفعلية لمصفوفة invalidWarnings) مع قيم مقيسة من تشغيلات p23/P19
// القائمة (الأرضية/الفيض) — لا سلسلة مختلقة.
// الكتلة (ب): التجميع — counts/reviewCount/infoCount/verdict/ثبات ترتيب الإدخال.
// الكتلة (ج): مرآة حاضنة job-events-reader.test.ts (P19-R4) حرفياً — مسار
// editing بصفر مزودين (لا AI إطلاقاً): بذرة أرضية تطلق خيوط الفيض الثلاثة +
// بذرة مضلع فاسد تطلق SHAPE_INVALID ⇒ الأكواد المتعاقد عليها الأربعة كاملة
// من تشغيلة واحدة حقيقية؛ وبذرة سليمة ⇒ نظيف بالكامل.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import type { Database } from 'better-sqlite3';
import type { JobEventRecord } from '@shared/contracts/ipc';
import { parseQcThread, aggregateQc, QC_THREADS_VERSION } from '@shared/qc/qcThreads';
import type { QcThread } from '@shared/qc/qcThreads';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

const FONTS = join(process.cwd(), 'resources', 'fonts');

// ─── الكتلة (أ): القوالب الحرفية من runtime.ts (بتّياً — بلا اختراع) ───

// runtime.ts:688 — قالب الفيض الهندسي (ADR-0015)؛ القيم مقيسة (p23/P19: tb-geo)
const OVERFLOW_GEO_LINE =
  'OVERFLOW_GEO:كتلة tb-x: النص يفيض هندسياً عن الفقاعة عند حجم 40px — ارتفاع النص 80px في شريط كتابي 76px';
// runtime.ts:693 — الفيض الحبري؛ 17.0px مقيسة (P19: tb-floor)
const OVERFLOW_INK_LINE =
  'OVERFLOW_INK:كتلة tb-x: حبر النص ينزل حتى 17.0px وقاع الشريط الكتابي 15px — سيُقصّ عند التصدير';
// runtime.ts:698 — استنفاد الأرضية؛ مقيس (P19: tb-floor بلا كسر طارئ)
const MINFONT_FLOOR_LINE =
  'MINFONT_FLOOR:كتلة tb-x: وصل النص إلى أرضية أصغر حجم مقروء (10px) وما زال يفيض — ارتفاع 16px في شريط 15px — يتطلب مراجعة بشرية';
// runtime.ts:603 — المضلع الفاسد؛ السبب من validatePolygon (bubbleShape.ts:95)
const SHAPE_INVALID_LINE =
  'SHAPE_INVALID:كتلة tb-x: مضلع الفقاعة غير صالح (DEGENERATE — مساحة shoelace صفرية (رؤوس على خط)) — استُخدم الصندوق المحيط بديلاً (300×76px)؛ راجع شكل الفقاعة لملاءمة أدق';
// runtime.ts:615 — الكومة الساقطة؛ السبب من validateEffectStackV2 (effectsContract.ts:35)
const EFFECTS_DROPPED_LINE =
  'EFFECTS_INVALID:كتلة tb-x: سقطت كومة التأثيرات كلياً (STACK_DROPPED — EFFECTS_FIELD_OUT_OF_RANGE:effects[0].widthPx=50) — رُسم النص بلا أي تأثير؛ راجع كومة التأثيرات في لوحة الخصائص';
// runtime.ts:708 — حشية التأثيرات اصطدمت بأرضية القراءة
const EFFECTS_PAD_LINE =
  'EFFECTS_INVALID:كتلة tb-x: حشية التأثيرات (2/4/2/4px) اصطدمت بأرضية القراءة 10px — النص عند 10px مع فيض؛ راجع سماكة التأثيرات أو حجم الفقاعة';
// runtime.ts:716 — الدوران يهرب من الفقاعة
const EFFECTS_ROT_LINE =
  'EFFECTS_INVALID:كتلة tb-x: الدوران 15° يُخرج الحبر من الفقاعة (ROT_ESCAPE — الملاءمة تمت قبل الدوران؛ قُصّ مقيس عند التصدير) — يتطلب مراجعة بشرية';
// runtime.ts:655 — بوق CJK؛ fontTried بbasename (F03-2)
const CJK_LINE =
  'CJK_FONT_MISSING:كتلة tb-x: 2 محرفاً CJK بلا خط يغطيها (جرّب: NotoNaskhArabic-VF.ttf) — ستُصدَّر 2 مربع توفو؛ أضف عائلة CJK إلى سلسلة الاحتياط أو مجلد الخطوط';
// runtime.ts:677 — شفافية سياسة الأرقام (إعداد صريح ⇒ info)
const DIGIT_LINE =
  'DIGIT_POLICY_APPLIED:كتلة tb-x: حوّل التنضيد 5 رقماً (الغربية (0-9)→الهندية (٠-٩)) وفق digitPolicy=arabic-indic — النص المخزن لم يُمسّ؛ عطّل السياسة من لوحة الخصائص لعرض الأصل';
// runtime.ts:599 — العوازل؛ المعرف بين قوسين (الرسالة من isolates.ts:77)
const ISOLATE_LINE =
  'عوازل اتجاه غير متوازنة (tb-x): عوازل مفتوحة بلا إغلاق — العمق النهائي 1: يغلقها المحرك ضمنياً عند نهاية الفقرة (X9a) ويعيد ترتيب الذيل';
// runtime.ts:640 — التوفو؛ النقاط U+ العلوية (layout.ts:1227 فرز صاعد)
const TOFU_LINE = 'كتلة tb-x: توفو 2 (U+4E00 U+3042)';
// runtime.ts:660 — تحذيرات الخط؛ منتجات layout.ts:1235-1251 (مسبوقة CODE: لا نمط CODE:field كاملاً)
const FONT_WARNING_LINE =
  'كتلة tb-x: FONT_FAMILY_UNKNOWN:Noto Gothic (المتاح: Noto Naskh Arabic)؛ LETTER_SPACING_ARABIC_JOINS: التباعد يفصل بصرياً حروفاً موصولة — التطويل (كاشيدا) هو مسار الاستطالة الطباعي';
// runtime.ts:631 — الكتلة المرفوضة؛ أزواج ValidationIssue (validation.ts:113/116)
const BLOCK_INVALID_LINE = 'كتلة tb-x: BOX_NOT_FINITE:w, BOX_NON_POSITIVE:h';
const BLOCK_INVALID_SINGLE_LINE = 'كتلة tb-x: FONT_SIZE_NON_POSITIVE:fontSize';
// runtime.ts:748/753/756 — أسطر qc الصفحية: ليست خيوط كتل (null بالتصميم)
const PAGE_LINE = 'صفحة 2: وصل النص لأصغر حجم دون ملاءمة كاملة (النص الطوي…)';
const PAGE_EMPTY_REGION_LINE = 'صفحة 2: منطقة بلا نص (r-9)';

describe('خيوط QC — تحليل القوالب الحرفية (runtime.ts)', () => {
  it('البادئات المتعاقد عليها الأربعة (ADR-0015): كود + blockId + شدة review', () => {
    const geo = parseQcThread(OVERFLOW_GEO_LINE);
    expect(geo).not.toBeNull();
    expect(geo!.code).toBe('OVERFLOW_GEO');
    expect(geo!.blockId).toBe('tb-x');
    expect(geo!.severity).toBe('review');
    expect(geo!.raw).toBe(OVERFLOW_GEO_LINE);

    const ink = parseQcThread(OVERFLOW_INK_LINE);
    expect(ink!.code).toBe('OVERFLOW_INK');
    expect(ink!.blockId).toBe('tb-x');
    expect(ink!.severity).toBe('review');

    const floor = parseQcThread(MINFONT_FLOOR_LINE);
    expect(floor!.code).toBe('MINFONT_FLOOR');
    expect(floor!.blockId).toBe('tb-x');
    expect(floor!.severity).toBe('review');

    const shape = parseQcThread(SHAPE_INVALID_LINE);
    expect(shape!.code).toBe('SHAPE_INVALID');
    expect(shape!.blockId).toBe('tb-x');
    expect(shape!.severity).toBe('review');
  });

  it('EFFECTS_INVALID بقالبيه الثلاثة (سقوط/حشية/دوران) — كود واحد review', () => {
    for (const line of [EFFECTS_DROPPED_LINE, EFFECTS_PAD_LINE, EFFECTS_ROT_LINE]) {
      const th = parseQcThread(line);
      expect(th!.code).toBe('EFFECTS_INVALID');
      expect(th!.blockId).toBe('tb-x');
      expect(th!.severity).toBe('review');
    }
  });

  it('CJK_FONT_MISSING ⇒ review · DIGIT_POLICY_APPLIED ⇒ info (إعداد صريح لا عيب)', () => {
    const cjk = parseQcThread(CJK_LINE);
    expect(cjk!.code).toBe('CJK_FONT_MISSING');
    expect(cjk!.blockId).toBe('tb-x');
    expect(cjk!.severity).toBe('review');

    const digit = parseQcThread(DIGIT_LINE);
    expect(digit!.code).toBe('DIGIT_POLICY_APPLIED');
    expect(digit!.blockId).toBe('tb-x');
    expect(digit!.severity).toBe('info'); // شفافية — runtime.ts:662 «لا عيب مراجعة»
  });

  it('ISOLATE_IMBALANCE — المعرف بين قوسين بعد البادئة العربية الثابتة', () => {
    const th = parseQcThread(ISOLATE_LINE);
    expect(th).not.toBeNull();
    expect(th!.code).toBe('ISOLATE_IMBALANCE');
    expect(th!.blockId).toBe('tb-x');
    expect(th!.severity).toBe('review');
  });

  it('TOFU/FONT_WARNING/BLOCK_INVALID — القوالب غير المسبوقة `كتلة <id>: …`', () => {
    const tofu = parseQcThread(TOFU_LINE);
    expect(tofu!.code).toBe('TOFU');
    expect(tofu!.blockId).toBe('tb-x');
    expect(tofu!.severity).toBe('review');

    const fw = parseQcThread(FONT_WARNING_LINE);
    expect(fw!.code).toBe('FONT_WARNING'); // ليس BLOCK_INVALID: لا نمط CODE:field كاملاً
    expect(fw!.blockId).toBe('tb-x');
    expect(fw!.severity).toBe('review');

    const bi = parseQcThread(BLOCK_INVALID_LINE);
    expect(bi!.code).toBe('BLOCK_INVALID');
    expect(bi!.blockId).toBe('tb-x');
    expect(bi!.severity).toBe('review');

    const single = parseQcThread(BLOCK_INVALID_SINGLE_LINE);
    expect(single!.code).toBe('BLOCK_INVALID'); // زوج واحد كافٍ
  });

  it('معرّف كتلة يحوي نقطتين (tb:tr-x من مسار الترجمة — runtime.ts:525) لا ينكسر', () => {
    const th = parseQcThread(
      'OVERFLOW_GEO:كتلة tb:tr-x: النص يفيض هندسياً عن الفقاعة عند حجم 40px — ارتفاع النص 80px في شريط كتابي 76px',
    );
    expect(th!.blockId).toBe('tb:tr-x');
  });

  it('بادئة كود غير معروفة ⇒ UNKNOWN (fail-visible) بشدة review ومعرّف مُستخرج', () => {
    const th = parseQcThread('FUTURE_CODE:كتلة tb-x: شيء لم تتعرفه هذه النسخة بعد');
    expect(th!.code).toBe('UNKNOWN');
    expect(th!.blockId).toBe('tb-x');
    expect(th!.severity).toBe('review');
    // بادئة بلا `كتلة` — blockId دفاعي null والخيط قائم
    const bare = parseQcThread('FUTURE_CODE:تحذير بلا كتلة');
    expect(bare!.code).toBe('UNKNOWN');
    expect(bare!.blockId).toBeNull();
  });

  it('ما لا يطابق قالباً ⇒ null: أسطر qc الصفحية · فراغ · سلاعب أجنبية بلا نمط', () => {
    expect(parseQcThread(PAGE_LINE)).toBeNull();
    expect(parseQcThread(PAGE_EMPTY_REGION_LINE)).toBeNull();
    expect(parseQcThread('')).toBeNull();
    expect(parseQcThread('مرحبا بلا قوالب')).toBeNull();
    expect(parseQcThread('job done')).toBeNull(); // لا بادئة علوية ولا كتلة
    expect(parseQcThread('U+4E00 نقطة كود وحدها')).toBeNull(); // U+ ليس بادئة كود
  });
});

// ─── الكتلة (ب): التجميع — عدّات وأحكام وثبات ───

describe('خيوط QC — التجميع', () => {
  it('مدخل فارغ ⇒ نظيف تماماً: لا خيوط ولا عدّات', () => {
    const qc = aggregateQc([]);
    expect(qc.threads).toEqual([]);
    expect(qc.counts).toEqual({});
    expect(qc.reviewCount).toBe(0);
    expect(qc.infoCount).toBe(0);
    expect(qc.verdict).toBe('clean');
  });

  it('counts حسب الرمز + reviewCount/infoCount + verdict=review عند خيط مراجعة واحد', () => {
    const qc = aggregateQc([
      OVERFLOW_GEO_LINE,
      PAGE_LINE, // يُتخطى — ليس خيطاً
      OVERFLOW_GEO_LINE, // تكرار ⇒ 2
      SHAPE_INVALID_LINE,
      DIGIT_LINE, // info
    ]);
    expect(qc.threads).toHaveLength(4); // الصفحي تخطّاه
    expect(qc.counts).toEqual({ OVERFLOW_GEO: 2, SHAPE_INVALID: 1, DIGIT_POLICY_APPLIED: 1 });
    expect(qc.reviewCount).toBe(3);
    expect(qc.infoCount).toBe(1);
    expect(qc.verdict).toBe('review');
  });

  it('info حصراً (DIGIT_POLICY_APPLIED) ⇒ reviewCount=0 ⇒ verdict=clean', () => {
    const qc = aggregateQc([DIGIT_LINE, DIGIT_LINE]);
    expect(qc.reviewCount).toBe(0);
    expect(qc.infoCount).toBe(2);
    expect(qc.verdict).toBe('clean'); // شفافية بلا عيوب — ليس مراجعة
    expect(qc.threads).toHaveLength(2);
  });

  it('ثبات ترتيب الإدخال: threads بترتيب الأسطر ومفاتيح counts بترتيب أول ظهور', () => {
    const lines = [SHAPE_INVALID_LINE, OVERFLOW_GEO_LINE, TOFU_LINE, OVERFLOW_GEO_LINE];
    const qc = aggregateQc(lines);
    expect(qc.threads.map((t) => t.code)).toEqual(['SHAPE_INVALID', 'OVERFLOW_GEO', 'TOFU', 'OVERFLOW_GEO']);
    expect(Object.keys(qc.counts)).toEqual(['SHAPE_INVALID', 'OVERFLOW_GEO', 'TOFU']);
    // حتمية بتّية: نفس المدخل مرتين ⇒ نفس الناتج
    expect(aggregateQc(lines)).toEqual(qc);
  });

  it('مدخل غير نصي (رد IPC شاذ) يُتخطى لا يرمي — NaN-safe بنيوياً', () => {
    const junk = [OVERFLOW_GEO_LINE, undefined, null, 42, {}] as unknown as readonly string[];
    const qc = aggregateQc(junk);
    expect(qc.threads).toHaveLength(1);
    expect(qc.threads[0]!.code).toBe('OVERFLOW_GEO');
    expect(qc.verdict).toBe('review');
  });

  it('عقد الإصدار: QC_THREADS_VERSION = qc:v1', () => {
    expect(QC_THREADS_VERSION).toBe('qc:v1');
  });
});

// ─── الكتلة (ج): دليل التكامل — أنبوب حقيقي (لا AI) ⇒ خيوط حقيقية ───
// حاضنة p23-pipeline-regressions/job-events-reader حرفياً (P19-R4: setupEditing/
// runEditingPipeline/seedOverflowCase) — مسار editing بصفر مزودين.

function seedOverflowCase(ctx: ReturnType<typeof makeContext>, db: Database, pageId: string, id: string,
  bbox: { x: number; y: number; w: number; h: number }, polygon: number[][] | null,
  text: string, style: Record<string, unknown> = {}): void {
  ctx.projects.upsertRegion(db, { id: `r-${id}`, pageId, type: 'dialogue', bbox, polygon,
    direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
    bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending' }); // (فازة 05 · تحريك أرضية موثق): كان locked:true عرضياً — فلتر AutoFit للأقفال (مصفوفة الممنوع مطلقاً) يتخطى المقفل فتخبو تحذيرات خيط الفيض هذه؛ القفل ليس موضوع هذه الاختبارات
  ctx.projects.upsertLayer(db, { id: `l-${id}`, pageId, kind: 'text', name: `طبقة ${id}`, order: 3,
    visible: true, opacity: 1, origin: 'user', bbox: null });
  ctx.projects.upsertTextBlock(db, {
    id: `tb-${id}`, layerId: `l-${id}`, regionId: `r-${id}`, text,
    style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false, align: 'center',
      color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0,
      direction: 'rtl', autofit: true, minFontSize: 10, ...style } as never,
    renderedAt: null,
  });
}

async function setupEditing() {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
  const gateway = new AiGateway(new ProviderRegistry(ctx.appDb, new MemoryVault()), new InMemoryUsageStore());
  const runtime = new PipelineRuntime({
    projects: ctx.projects, gateway, shaper: await ShapingService.create(NASKH), fontsDir: FONTS,
  });
  const { db } = ctx.projects.openProject(meta.id);
  const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
  return { ctx, meta, chapterId, pageId, runtime, db };
}

async function runEditingPipeline(runtime: PipelineRuntime, meta: { id: string }, chapterId: string) {
  const jobPromise = runtime.run({
    projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
    options: { runCleanup: false, runQc: true, exportFormat: 'png' },
  });
  jobPromise.catch(() => {}); // حراسة — منع unhandled rejection قبل الاستئناف
  await new Promise((r) => setTimeout(r, 150));
  await runtime.control(runtime.lastJobId!, 'resume');
  return jobPromise;
}

/** كل أسطر التحذير من أحداث القارئ المركزي — كما تفعل قائمة المراجعة */
function warnLinesOf(events: JobEventRecord[]): string[] {
  return events
    .filter((e) => e.kind === 'warn')
    .flatMap((e) => {
      const w = (e.data as { warnings?: unknown }).warnings;
      return Array.isArray(w) ? w.filter((x): x is string => typeof x === 'string') : [];
    });
}

describe('دليل التكامل — أنبوب حقيقي يُجمَّع بخيوطه', () => {
  it('بذرة أرضية + مضلع فاسد ⇒ الأكواد المتعاقد عليها الأربعة كاملة من تشغيلة واحدة، بblockIds صحيحة وverdict=review', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setupEditing();
    // tb-floor: البحث [10..18] يستنفد كلياً ⇒ GEO + INK + FLOOR (نمط p23:453)
    seedOverflowCase(ctx, db, pageId, 'floor', { x: 20, y: 220, w: 300, h: 15 }, null, 'سلام',
      { fontSize: 18, minFontSize: 10, lineHeight: 1.6, autofit: true });
    // tb-shape: مضلع من ثلاث رؤوس على خط ⇒ shoelace صفرية ⇒ DEGENERATE (bubbleShape.ts:95)
    // فيعلن SHAPE_INVALID قبل layout ويكمل على الصندوق المحيط (إعلان لا توقف)
    seedOverflowCase(ctx, db, pageId, 'shape', { x: 20, y: 320, w: 300, h: 76 },
      [[20, 320], [170, 320], [320, 320]], 'سلام');
    db.close();
    const job = await runEditingPipeline(runtime, meta, chapterId);
    expect(job.status).toBe('completed'); // الإعلانات تحذيرات لا فشل

    // القارئ المركزي نفسه الذي تستهلكه قناة jobs:events وقائمة المراجعة
    const events: JobEventRecord[] = ctx.projects.listJobEvents(meta.id);
    expect(events.length).toBeGreaterThan(0);

    // MEASURED (A07-2): التجميع الفعلي لأسطر التشغيلة الحقيقية
    const lines = warnLinesOf(events);
    // بروكسي qc الصفحي (الأرضية — P19) حاضر في الأسطر الخام (تشغيلة حقيقية)
    // لكنه ليس خيط كتلة فيتخطّاه المجمّع — فرقاً مقيساً لا مفترضاً
    expect(lines.some((l) => l.startsWith('صفحة 1: وصل النص لأصغر حجم دون ملاءمة كاملة'))).toBe(true);
    const qc = aggregateQc(lines);
    expect(qc.counts).toEqual({
      OVERFLOW_GEO: 1,
      OVERFLOW_INK: 1,
      MINFONT_FLOOR: 1,
      SHAPE_INVALID: 1,
    });
    expect(qc.threads).toHaveLength(4); // سطر qc الصفحي (الأرضية) ليس خيطاً
    expect(qc.reviewCount).toBe(4);
    expect(qc.infoCount).toBe(0);
    expect(qc.verdict).toBe('review');

    // blockIds صحيحة لكل خيط — من `كتلة <id>:` الحرفي في أسطر التشغيلة
    const byCode = new Map<QcThread['code'], QcThread>(qc.threads.map((t) => [t.code, t]));
    expect(byCode.get('OVERFLOW_GEO')!.blockId).toBe('tb-floor');
    expect(byCode.get('OVERFLOW_INK')!.blockId).toBe('tb-floor');
    expect(byCode.get('MINFONT_FLOOR')!.blockId).toBe('tb-floor');
    expect(byCode.get('SHAPE_INVALID')!.blockId).toBe('tb-shape');
    // الخام محفوظ بلا تحويل — قابل للتثبيت عبر الآليات
    expect(byCode.get('MINFONT_FLOOR')!.raw).toContain('MINFONT_FLOOR:كتلة tb-floor:');
    expect(byCode.get('SHAPE_INVALID')!.raw).toContain('DEGENERATE');
  }, 30000);

  it('تشغيلة نظيفة (كتلة سليمة الملاءمة) ⇒ صفر خيوط وverdict=clean', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setupEditing();
    // كتلة تلائم بلا فيض ولا توفو ولا تحذيرات خط — 18px في شريط 76px
    seedOverflowCase(ctx, db, pageId, 'fit', { x: 20, y: 20, w: 300, h: 76 }, null, 'سلام',
      { fontSize: 18, lineHeight: 1.6, autofit: true });
    db.close();
    const job = await runEditingPipeline(runtime, meta, chapterId);
    expect(job.status).toBe('completed');

    const events: JobEventRecord[] = ctx.projects.listJobEvents(meta.id);
    // التشغيلة حدثت فعلاً — أحداث دورة الحياة حاضرة
    expect(events.some((e) => e.kind === 'job-completed')).toBe(true);
    // MEASURED: لا أسطر تحذير أصلاً في التشغيلة النظيفة ⇒ تجميع فارغ نظيف
    const lines = warnLinesOf(events);
    expect(lines).toEqual([]);
    const qc = aggregateQc(lines);
    expect(qc.threads).toEqual([]);
    expect(qc.counts).toEqual({});
    expect(qc.reviewCount).toBe(0);
    expect(qc.infoCount).toBe(0);
    expect(qc.verdict).toBe('clean');
  }, 30000);
});
