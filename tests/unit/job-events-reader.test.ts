// P19-R4 — قارئ أحداث المهام listJobEvents (projectService.ts:665): دلالات SQL
// + دليل تكامل حيّ أن أنبوباً حقيقياً ينتج تحذيرات والمحرر يقرؤها بالقارئ نفسه
// الذي تستهلكه قناة jobs:events (ipc.ts) وReviewListPanel — سدّ البند المؤجل من
// صفوف القبول #11/#12/#13 («قائمة مراجعة المحرر لها محتوى حقيقي»).
//
// الكتلة (أ): SQL semantics — DESC/limit/JOIN/اليتيم/JSON/الافتراضي 200، بإدراج
// مباشر بts صريح (addJobEvent يختم Date.now() داخلياً فلا حتمية ترتيب بلا سباق).
// الكتلة (ب): مرآة حرفية لحاضنة p23-pipeline-regressions (setupEditing/
// runEditingPipeline/seedOverflowCase) — مسار editing بصفر مزودين (لا AI إطلاقاً).
//
// A07-2 (سلاسل مقيسة): كل حرفي تحذير مقيس من تشغيلة فعلية أولى (مطابق لمقاييس
// G03 القائمة في p23 للأرضية/الفيض — نفس المحرك ونفس البذرة).
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import type { Database } from 'better-sqlite3';
import type { JobRecord } from '@shared/domain/types';
import type { JobEventRecord } from '@shared/contracts/ipc';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

const FONTS = join(process.cwd(), 'resources', 'fonts');

// ─── أدوات الكتلة (أ) ───

/** إدراج مباشر بts صريح — حتمية الترتيب بلا سباق Date.now (أعمدة schema.ts:169) */
function insertEvent(db: Database, id: string, jobId: string, ts: number, kind: string, data: string): void {
  db.prepare(`INSERT INTO job_events (id, job_id, ts, kind, data) VALUES (?, ?, ?, ?, ?)`).run(
    id, jobId, ts, kind, data,
  );
}

/** صف jobs حقيقي عبر المسار الرسمي (upsertJob — نفس ما يكتبه Orchestrator عند persist) */
function makeJob(id: string, pipeline: 'editing' | 'translation', status: JobRecord['status']): JobRecord {
  return {
    id,
    projectId: 'n/a', // عمود jobs لا يملك project_id — القاعدة للمشروع كله (نمط listJobs)
    chapterId: null,
    pageIds: [],
    pipeline,
    mode: 'editing',
    status,
    steps: [],
    currentStep: null,
    currentPageId: null,
    progress: { done: 0, total: 0 },
    error: null,
    startedAt: null,
    endedAt: null,
  };
}

describe('قارئ أحداث المهام — SQL semantics', () => {
  it('مشروع جديد فارغ ⇒ مصفوفة فارغة [] (لا null ولا undefined)', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const events = ctx.projects.listJobEvents(meta.id);
    expect(Array.isArray(events)).toBe(true);
    expect(events).toEqual([]);
  });

  it('الترتيب أحدثها أولاً (ORDER BY e.ts DESC) — ts/ids/jobs كما أُدرجت بلا التباس', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      // FK مفعّل افتراضياً (better-sqlite3) — صف الوظيفة يسبق الأحداث (نمط Orchestrator)
      ctx.projects.upsertJob(db, makeJob('job-1', 'editing', 'completed'));
      ctx.projects.upsertJob(db, makeJob('job-2', 'editing', 'failed'));
      insertEvent(db, 'ev-old', 'job-1', 1_000, 'progress', '{"done":0}');
      insertEvent(db, 'ev-mid', 'job-2', 2_000, 'warn', '{"pageId":"pg1"}');
      insertEvent(db, 'ev-new', 'job-1', 3_000, 'job-completed', '{}');
    } finally {
      db.close();
    }
    const events = ctx.projects.listJobEvents(meta.id);
    expect(events).toHaveLength(3);
    expect(events.map((e) => e.id)).toEqual(['ev-new', 'ev-mid', 'ev-old']);
    expect(events.map((e) => e.ts)).toEqual([3_000, 2_000, 1_000]);
    expect(events.map((e) => e.jobId)).toEqual(['job-1', 'job-2', 'job-1']);
    expect(events.map((e) => e.kind)).toEqual(['job-completed', 'warn', 'progress']);
  });

  it('limit محصور [1,1000]: {limit:2}⇒2 أحدث · {limit:0} و{limit:-5}⇒1 (Math.max) · {limit:999999}⇒الخمسة كلها', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      ctx.projects.upsertJob(db, makeJob('job-1', 'editing', 'completed'));
      for (let i = 1; i <= 5; i++) insertEvent(db, `ev-${i}`, 'job-1', i * 100, 'progress', '{}');
    } finally {
      db.close();
    }
    const two = ctx.projects.listJobEvents(meta.id, { limit: 2 });
    expect(two).toHaveLength(2);
    expect(two.map((e) => e.ts)).toEqual([500, 400]); // القصّ يأخذ الأحدث (DESC ثم LIMIT)
    expect(ctx.projects.listJobEvents(meta.id, { limit: 0 })).toHaveLength(1); // Math.max(1, 0)
    expect(ctx.projects.listJobEvents(meta.id, { limit: -5 })).toHaveLength(1); // الحد الأدنى كذلك
    // Math.min(opts.limit ?? 200, 1000): سقف 1000 موثق في التطبيق — لا نبني 1001 صف
    // هنا (بطء بلا دليل إضافي): عند 999999 لا يُقصّ شيء لأن الموجود 5 فقط، وهذا
    // يثبت أن الحصر لا يقصّ تحت السقف؛ القصّ عند ≥1001 مقيس بالحد نفسه (2 صفاً).
    expect(ctx.projects.listJobEvents(meta.id, { limit: 999999 })).toHaveLength(5);
  });

  it('JOIN jobs يجلب السياق: pipeline وjobStatus من صف وظيفة حقيقي (مسار upsertJob الرسمي)', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      ctx.projects.upsertJob(db, makeJob('job-live', 'translation', 'completed'));
      ctx.projects.addJobEvent(db, 'job-live', 'warn', {
        pageId: 'pg1',
        warnings: ['صفحة 1: منطقة بلا نص (r-x)'],
      });
    } finally {
      db.close();
    }
    const events = ctx.projects.listJobEvents(meta.id);
    expect(events).toHaveLength(1);
    expect(events[0]!.jobId).toBe('job-live');
    expect(events[0]!.pipeline).toBe('translation');
    expect(events[0]!.jobStatus).toBe('completed');
  });

  it('حدث يتيم (وظيفة حُذفت من اتصال بلا مفاتيح) ⇒ LEFT JOIN يبقيه: pipeline=null وjobStatus=null — لا إسقاط', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      // better-sqlite3 يفعّل foreign_keys افتراضياً (افتراض الترجمة) وON DELETE CASCADE
      // يمحو أحداث الوظيفة معها — اليتيم لا ينشأ من الحذف العادي إذن، بل من اتصال
      // بلا تفعيل المفاتيح (أو أداة خارجية) يحذف صف jobs وحده: نبنيه هنا هكذا
      // عمداً، فالقارئ ملزَم LEFT لا INNER كي لا تختفي أحداث من قائمة المحرر.
      ctx.projects.upsertJob(db, makeJob('job-ghost', 'editing', 'completed'));
      ctx.projects.addJobEvent(db, 'job-ghost', 'warn', { pageId: 'pg1', warnings: ['يتيم'] });
      db.pragma('foreign_keys = OFF'); // اتصال «مستهلك عتيق» — بلا مفاتيح
      db.prepare(`DELETE FROM jobs WHERE id = ?`).run('job-ghost');
    } finally {
      db.close();
    }
    const events = ctx.projects.listJobEvents(meta.id);
    expect(events).toHaveLength(1);
    expect(events[0]!.jobId).toBe('job-ghost');
    expect(events[0]!.pipeline).toBeNull();
    expect(events[0]!.jobStatus).toBeNull();
    expect(events[0]!.kind).toBe('warn');
  });

  it('data JSON: كائن addJobEvent يُفسَّر deep-equal · صف تالُف (not-json) ⇒ fallback {} (jsonParse)', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      ctx.projects.upsertJob(db, makeJob('job-a', 'editing', 'completed'));
      ctx.projects.addJobEvent(db, 'job-a', 'warn', {
        pageId: 'pg1',
        warnings: ['صفحة 1: تحذير عربي لقائمة المراجعة'],
      });
      // صف بيانات غير JSON إطلاقاً — jsonParse(r.data, {}) يسقط إلى الكائن الفارغ
      // (نمط listJobs نفسه): قارئ لا ينكسر على صف قديم/تالف أبداً.
      insertEvent(db, 'ev-raw', 'job-a', 2_000, 'warn', 'not-json');
    } finally {
      db.close();
    }
    const events = ctx.projects.listJobEvents(meta.id);
    expect(events).toHaveLength(2);
    const parsed = events.find((e) => (e.data as { pageId?: string }).pageId === 'pg1')!;
    expect(parsed.data).toEqual({ pageId: 'pg1', warnings: ['صفحة 1: تحذير عربي لقائمة المراجعة'] });
    const raw = events.find((e) => e.id === 'ev-raw')!;
    expect(raw.data).toEqual({}); // fallback موثق — لا استثناء ولا null
  });

  it('بلا opts ⇒ الحد الافتراضي 200 (Math.min(opts.limit ?? 200, 1000)) — 3 أحداث تعبر كلها', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      ctx.projects.upsertJob(db, makeJob('job-1', 'editing', 'completed'));
      for (let i = 1; i <= 3; i++) insertEvent(db, `ev-d${i}`, 'job-1', i * 10, 'progress', '{}');
    } finally {
      db.close();
    }
    // 3 ≪ 200 فلا قصّ — بناء 201 صف لإثبات الافتراضي بطء بلا دليل إضافي (LIMIT
    // نفسه مقيس عند 2 أعلاه)؛ الافتراضي موثق بعقد القناة (حد قراءة واحد لكل نداء).
    expect(ctx.projects.listJobEvents(meta.id)).toHaveLength(3);
  });
});

// ─── الكتلة (ب): حاضنة p23-pipeline-regressions حرفياً (editing — صفر مزودين) ───

// بذر حالة فيض: منطقة + طبقة مستخدم + كتلة (نمط p23:358-373). (فازة 05 —
// تحريك أرضية موثق في البذر أدناه): البذرة صارت مفتوحة كي لا يطفئ فلتر
// الأقفال الجديد لخطوة التنضيد خيوط الفيض هذه — القفل ليس موضوع هذا الملف.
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

// إعداد أنبوب editing-mode: مشروع editing + صفحة واحدة + بوابة عارية (صفر مزود —
// مسار editing لا يستدعي AI أصلاً) — نسخة حرفية من p23:586-596.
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

// تشغيل الأنبوب التفاعلي بالرقص القائم (p23:600-609): حراسة catch + استئناف
// بعد 150ms — يعمل سواء وقفت الخطوة التفاعلية أو أكملت (PL3-025).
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

describe('دليل التكامل — أنبوب حقيقي ينتج تحذيرات والمحرر يقرؤها', () => {
  it('تشغيلة editing حقيقية (لا AI) بمنطقة فيض هندسي ⇒ القارئ يعرض warn ببادئة OVERFLOW_GEO مع سياق الوظيفة كاملاً', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setupEditing();
    // lh=2.0 > امتداد نسخ (1.703) ⇒ heightPx=80 > 76.001 — نقي هندسياً (نمط p23:422)
    seedOverflowCase(ctx, db, pageId, 'geo', { x: 20, y: 20, w: 300, h: 76 }, null, 'سلام',
      { fontSize: 40, lineHeight: 2.0, autofit: false });
    db.close();
    const job = await runEditingPipeline(runtime, meta, chapterId);
    expect(job.status).toBe('completed'); // إعلان لا كسر — الفيض تحذير لا فشل

    // القارئ المركزي نفسه الذي تستهلكه قناة jobs:events — لا SQL يدوي هنا
    const events: JobEventRecord[] = ctx.projects.listJobEvents(meta.id);
    expect(events.length).toBeGreaterThan(0);
    // القناة كاملة لا الwarn حصرا: أحداث دورة الحياة موجودة أيضاً
    expect(events.some((e) => e.kind === 'job-started')).toBe(true);
    expect(events.some((e) => e.kind === 'job-completed')).toBe(true);
    // كل الأحداث من وظيفة التشغيلة نفسها — JOIN سياق واحد متسق
    expect(new Set(events.map((e) => e.jobId))).toEqual(new Set([job.id]));

    const warn = events.find((e) => e.kind === 'warn');
    expect(warn).toBeTruthy();
    const data = warn!.data as { pageId: string; warnings: string[] };
    expect(data.pageId).toBe(pageId);
    expect(warn!.pipeline).toBe('editing'); // JOIN يرجع نوع الأنبوب المُنتِج
    expect(warn!.jobStatus).toBe('completed'); // الحالة النهائية للوظيفة وقت القراءة
    // MEASURED (A07-2): سلسلة مقيسة من تشغيلة فعلية أولى — نفس قياس p23/G03
    expect(data.warnings).toContain(
      'OVERFLOW_GEO:كتلة tb-geo: النص يفيض هندسياً عن الفقاعة عند حجم 40px — ارتفاع النص 80px في شريط كتابي 76px',
    );
    expect(data.warnings.some((w) => w.startsWith('OVERFLOW_GEO:كتلة tb-geo:'))).toBe(true);
  }, 30000);

  it('استنفاد autofit عند الأرضية ⇒ MINFONT_FLOOR (+GEO/INK معه) وwarn ثانٍ من qc — والشكل الكامل يطابق JobEventRecord بالمفاتيح السبعة', async () => {
    const { ctx, meta, chapterId, pageId, runtime, db } = await setupEditing();
    // البحث [10..18] يستنفد كلياً ⇒ fs=10 (الحضيض) وheightPx=16 > 15.001 (نمط p23:453)
    seedOverflowCase(ctx, db, pageId, 'floor', { x: 20, y: 220, w: 300, h: 15 }, null, 'سلام',
      { fontSize: 18, minFontSize: 10, lineHeight: 1.6, autofit: true });
    db.close();
    const job = await runEditingPipeline(runtime, meta, chapterId);
    expect(job.status).toBe('completed');

    const events: JobEventRecord[] = ctx.projects.listJobEvents(meta.id);
    // ── الشكل الكامل (عقد JobEventRecord — contracts/ipc.ts:29): 7 مفاتيح بأنواعها ──
    for (const e of events) {
      expect(Object.keys(e).sort()).toEqual(['data', 'id', 'jobId', 'jobStatus', 'kind', 'pipeline', 'ts']);
      expect(typeof e.id).toBe('string');
      expect(typeof e.jobId).toBe('string');
      expect(typeof e.ts).toBe('number');
      expect(typeof e.kind).toBe('string');
      expect(e.data).toBeTypeOf('object'); // jsonParse لا يعيد null أبداً
      expect(e.data).not.toBeNull();
      // JOIN: مهما كان الصف — pipeline/jobStatus سلسلتان أو null صريح
      expect(e.pipeline === null || typeof e.pipeline === 'string').toBe(true);
      expect(e.jobStatus === null || typeof e.jobStatus === 'string').toBe(true);
      expect(e.pipeline).toBe('editing'); // وظيفة التشغيلة حاضرة — لا يتامى هنا
      expect(e.jobStatus).toBe('completed');
    }
    // الترتيب DESC على المجموع الحي أيضاً (ts غير متزايد أبداً)
    for (let i = 1; i < events.length; i++) expect(events[i]!.ts).toBeLessThanOrEqual(events[i - 1]!.ts);

    // ── خيوط الفيض الثلاثة في قائمة مراجعة المحرر — حرفية مقيسة ──
    const warns = events.filter((e) => e.kind === 'warn');
    expect(warns.length).toBeGreaterThanOrEqual(2); // typesetting + qc (بروكسي الأرضية)
    const blob = warns.flatMap((w) => (w.data as { warnings: string[] }).warnings).join('\n');
    // MEASURED (A07-2): حرفيات مقيسة من تشغيلة فعلية أولى (الشروط مستقلة بلا else):
    expect(blob).toContain(
      'MINFONT_FLOOR:كتلة tb-floor: وصل النص إلى أرضية أصغر حجم مقروء (10px) وما زال يفيض — ارتفاع 16px في شريط 15px — يتطلب مراجعة بشرية',
    );
    expect(blob).toContain(
      'OVERFLOW_GEO:كتلة tb-floor: النص يفيض هندسياً عن الفقاعة عند حجم 10px — ارتفاع النص 16px في شريط كتابي 15px',
    );
    expect(blob).toContain(
      'OVERFLOW_INK:كتلة tb-floor: حبر النص ينزل حتى 17.0px وقاع الشريط الكتابي 15px — سيُقصّ عند التصدير',
    );
    expect(blob).toContain('وصل النص لأصغر حجم دون ملاءمة كاملة'); // بروكسي qc الصفحي (C05 §4-2)
    // pageId صحيح في كل أحداث warn
    for (const w of warns) expect((w.data as { pageId: string }).pageId).toBe(pageId);
  }, 30000);
});
