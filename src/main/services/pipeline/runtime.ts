// PipelineRuntime — تنفيذ المسارين فوق Orchestrator بخطوات حقيقية (PHASE 20)
// لا يستورد electron — يُختبر مباشرة في Node، ويُستخدم من ipc.ts.
import type { Database as SqliteDB } from 'better-sqlite3';
import type { JobRecord, StepId } from '@shared/domain/types';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { PipelineRunRequest } from '@shared/contracts/ipc';
import { AiError } from '../ai/errors';
import { decideInpaint, DEFAULT_INPAINT_BUDGET } from '../ai/inpaintPolicy';
import { newId } from '../../db/database';
import type { AiGateway } from '../ai/gateway';
import type { ProjectService } from '../projects/projectService';
import type { ShapingService } from '../typesetting/shaping';
import { TextLayoutEngine } from '../typesetting/layout';
import { FontRegistry } from '../typesetting/fontRegistry';
import { ExportService } from '../export/exportService';
import { createJobRecord, Orchestrator } from './orchestrator';
import { pipelineFor } from './definitions';

export class AwaitingUserError extends Error {
  name = 'AwaitingUser';
}

export interface PipelineRuntimeDeps {
  projects: ProjectService;
  gateway: AiGateway;
  /** S4-016 (إغلاق PHASE 09): قابل للتأخير — يُحقن من ipc عبر ensureShaper
   *  قبل أي تشغيل (لم يعد null-as-any يكذب على النظام النوعي). */
  shaper: ShapingService | null;
  /** PHASE 10 (S4-003): سجل الخطوط — حل fontFamily من طرف إلى طرف */
  fontRegistry?: FontRegistry;
  fontsDir: string;
  onEvent?: (job: JobRecord, kind: string, data: Record<string, unknown>) => void;
  persistEvent?: (projectId: string, jobId: string, kind: string, data: Record<string, unknown>) => void;
}

interface RunningJob {
  orchestrator: Orchestrator;
  signal: AbortController;
  job: JobRecord;
  lastStep: StepId | null;
}

export class PipelineRuntime {
  private jobs = new Map<string, RunningJob>();
  /** آخر مهمة أُنشئت — يتيح التحكم قبل اكتمال الوعد */
  lastJobId: string | null = null;

  constructor(private deps: PipelineRuntimeDeps) {}

  /** S4-016 (إغلاق PHASE 09): حقن المشكّل المشترك — بدل كتابة deps الخاصة من ipc.
   *  PHASE 10: والتسجيل معه (حل fontFamily في خطوة التنضيد). */
  setShaper(shaper: ShapingService, fontRegistry?: FontRegistry): void {
    this.deps.shaper = shaper;
    if (fontRegistry) this.deps.fontRegistry = fontRegistry;
  }

  listJobs(projectId: string): JobRecord[] {
    return this.deps.projects.listJobs(projectId);
  }

  async run(req: PipelineRunRequest): Promise<JobRecord> {
    const { projects } = this.deps;

    // 1) فرض الوضع: مسار الترجمة ممنوع في نطاق mode=A (قاعدة §2-الترجمة غير إجبارية + §8-7)
    const meta = projects.getMeta(req.projectId);
    if (!meta) throw new AiError('AI_PROVIDER_ERROR', 'PROJECT_NOT_FOUND', false);
    const mode = meta.mode;
    if (req.pipeline === 'translation' && mode === 'editing') {
      throw new AiError('MODE_A_NO_AI', 'editing-only project cannot run translation pipeline', false);
    }

    // 2) الصفحات المستهدفة
    const { db } = projects.openProject(req.projectId);
    let pageIds: string[];
    try {
      if (req.pageIds && req.pageIds.length > 0) {
        pageIds = req.pageIds;
      } else {
        const chapterId =
          req.chapterId ?? (db.prepare(`SELECT id FROM chapters ORDER BY sort_order LIMIT 1`).get() as any)?.id;
        if (!chapterId) throw new AiError('AI_PROVIDER_ERROR', 'NO_CHAPTER', false);
        const pages = projects.listPages(db, chapterId);
        if (pages.length === 0) throw new AiError('AI_PROVIDER_ERROR', 'NO_PAGES', false);
        pageIds = pages.map((p) => p.id);
      }
    } finally {
      db.close();
    }

    // 3) بناء المهمة والمنسق
    const job = createJobRecord({
      projectId: req.projectId,
      chapterId: req.chapterId,
      pageIds,
      pipeline: req.pipeline,
      mode,
    });
    const persist = (j: JobRecord) => {
      const { db: pdb } = projects.openProject(j.projectId);
      try {
        projects.upsertJob(pdb, j);
      } finally {
        pdb.close();
      }
      this.deps.onEvent?.(j, 'progress', { ...j.progress, status: j.status, step: j.currentStep });
    };
    const onEvent = (jobId: string, kind: string, data: Record<string, unknown>) => {
      // الحدث لا يجوز أن يكسر سير المهمة أبداً (سجل أفضل جهد)
      try {
        const { db: pdb } = projects.openProject(req.projectId);
        try {
          projects.addJobEvent(pdb, jobId, kind, data);
        } finally {
          pdb.close();
        }
      } catch {
        /* حدث مفقود لا يوقف مساراً */
      }
      this.deps.persistEvent?.(req.projectId, jobId, kind, data);
      this.deps.onEvent?.(job, kind, data);
    };

    const orchestrator = new Orchestrator({
      runStep: async (ctx) => {
        await this.executeStep(ctx, req);
      },
      onEvent,
      persist,
    });

    const signal = new AbortController();
    this.jobs.set(job.id, { orchestrator, signal, job, lastStep: null });
    this.lastJobId = job.id;

    const stepDefs = pipelineFor(req.pipeline);
    const finished = await orchestrator.run(
      { job, stepDefs, pageIds, options: req.options },
      signal.signal,
    );
    if (finished.status !== 'awaiting-user') this.jobs.delete(job.id);
    return finished;
  }

  async control(jobId: string, action: 'pause' | 'resume' | 'cancel' | 'retry-step' | 'skip-step' | 're-run', stepId?: string): Promise<JobRecord> {
    const entry = this.jobs.get(jobId);
    if (!entry) {
      const rec = this.findJobRecord(jobId);
      if (!rec) throw new Error(`JOB_NOT_FOUND:${jobId}`);
      return rec;
    }
    const { orchestrator, signal } = entry;
    switch (action) {
      case 'pause':
        orchestrator.pause(jobId);
        break;
      case 'resume':
        await orchestrator.resume(jobId);
        break;
      case 'cancel':
        orchestrator.cancel(jobId);
        signal.abort();
        break;
      case 'skip-step':
        if (stepId) orchestrator.skipStep(jobId, stepId as StepId);
        break;
      case 'retry-step':
      case 're-run':
        break; // إعادة الخطوة تتم بتشغيل مهمة جديدة (JobRecord جديد يوثق المحاولة)
    }
    return entry.job;
  }

  private findJobRecord(jobId: string): JobRecord | null {
    for (const p of this.deps.projects.listProjects()) {
      const found = this.deps.projects.listJobs(p.id).find((j) => j.id === jobId);
      if (found) return found;
    }
    return null;
  }

  // ---- الخطوات الفعلية ----

  private async executeStep(
    ctx: { jobId: string; pageId: string | null; stepId: StepId; signal: import('node:events').EventEmitter | AbortSignal; setProvider: (p: string) => void },
    req: PipelineRunRequest,
  ): Promise<void> {
    const { projects, gateway, shaper, fontsDir } = this.deps;
    const projectId = req.projectId;
    const step = ctx.stepId;
    const runId = `job:${ctx.jobId}`;

    const withDb = async <T>(fn: (db: SqliteDB, pageId: string) => Promise<T> | T): Promise<T> => {
      if (!ctx.pageId) throw new Error('PAGE_REQUIRED');
      const { db } = projects.openProject(req.projectId);
      try {
        return await fn(db, ctx.pageId);
      } finally {
        db.close();
      }
    };

    switch (step) {
      case 'import': {
        // الصفحات موجودة مسبقاً (استيراد واجهة) — الخطوة تحقق وجودها فقط
        if (ctx.pageId) return; // تُنفذ لكل صفحة: لا شيء إضافي
        return;
      }
      case 'editing': {
        // P20/PL3-025 (إصلاح حرج): كانت هذه الخطوة ترمي AwaitingUserError دائماً (autonomy='manual'
        // مثبتة) فتوقف البَيبلاين للأبد في انتظار control('resume') لا تصل أبداً من الواجهة
        // (pipelineControl لا يُستدعى و jobId غير مرئي إلا بعد اكتمال run).
        // الإصلاح الجراحي: الخطوة تكتمل — المستخدم يحرر عبر المحرر ويحفظ بشكل طبيعي.
        // (بوابة المراجعة resume/stop الفعلية = تصميم الطبقة 3 عند توفر UI لها)
        return;
      }
      case 'detection': {
        await withDb(async (_db, pageId) => {
          const page = this.deps.projects.getPageById(_db, pageId);
          if (page?.mode === 'editing') return; // إيقاف ترجمة صفحة منفردة (Mode A صفحة)
          if (!page) return;
          const result = await gateway.call('detection', { image: { path: page.originalPath } }, { runId, signal: ctx.signal as AbortSignal });
          ctx.setProvider(result.providerId);
          const { db } = projects.openProject(req.projectId);
          try {
            for (const r of result.regions) {
              // P20/PL3-166: العقد = نسب مئوية 0-100 — التحويل إلى بكسل مرة واحدة هنا
              // (كان mock يرسل بكسل و openaiCompat نسباً — فساد هندسي بمزود حقيقي)
              const bbox = {
                x: Math.round((r.bbox.x / 100) * page.width),
                y: Math.round((r.bbox.y / 100) * page.height),
                w: Math.round((r.bbox.w / 100) * page.width),
                h: Math.round((r.bbox.h / 100) * page.height),
              };
              projects.upsertRegion(db, {
                id: `${pageId}:${r.id}`,
                pageId,
                type: r.type,
                bbox,
                polygon: null,
                // بيانات النص المصدر يابانية عادة — الاتجاه للسكربت الأصلي لا للترجمة
                direction: r.language === 'ar' ? 'rtl' : 'ltr',
                script: r.language === 'ar' ? 'arabic' : r.language === 'en' ? 'latin' : 'cjk',
                orientation: r.orientation,
                language: r.language,
                bubbleId: null,
                confidence: r.confidence,
                locked: false,
                editStatus: 'new',
                procStatus: 'pending',
              });
            }
          } finally {
            db.close();
          }
        });
        return;
      }
      case 'ocr': {
        await withDb(async (db, pageId) => {
          const page = projects.getPageById(db, pageId)!;
          if (page.mode === 'editing') return; // Mode A صفحة: لا OCR
          const regions = projects.getRegions(db, pageId);
          if (regions.length === 0) return;
          const result = await gateway.call(
            'ocr',
            {
              image: { path: page.originalPath },
              regions: regions.map((r) => ({ id: r.id, bbox: r.bbox, language: r.language })),
            },
            { runId, signal: ctx.signal as AbortSignal },
          );
          ctx.setProvider(result.providerId);
          for (const item of result.items) {
            db.prepare(
              `INSERT INTO ocr_results (id, region_id, source_text, language, confidence, provider_id, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
            ).run(
              // P23/PL3-120: معرفات زمنية صرفة كانت تتصادم بين الصفحات في نفس الملّي —
              // الآن newId (زمن + لاحقة عشوائية) — برهان الساعة المجمّدة P21-10
              newId('ocr'),
              item.regionId,
              item.sourceText,
              item.language,
              item.confidence,
              result.providerId,
              new Date().toISOString(),
            );
            db.prepare(`UPDATE regions SET proc_status = 'ocr' WHERE id = ?`).run(item.regionId);
          }
        });
        return;
      }
      case 'context': {
        await withDb(async (db, pageId) => {
          void pageId;
          const texts = (db.prepare(`SELECT source_text FROM ocr_results ORDER BY created_at`).all() as any[]).map((r) => r.source_text);
          if (texts.length === 0) return;
          const result = await gateway.call('context', { chapterTexts: texts.map((t, i) => ({ pageId: `p${i}`, text: t })) }, { runId, signal: ctx.signal as AbortSignal });
          ctx.setProvider(result.providerId);
          db.prepare(`INSERT INTO story_context (id, chapter_id, summary, keywords, created_at) VALUES (?, NULL, ?, ?, ?)`).run(
            // P23/PL3-120: ctx_<ms> كانت تتصادم بين صفحات الدفعة (UNIQUE crash مثبت P21)
            newId('ctx'),
            result.summary,
            JSON.stringify(result.keywords),
            new Date().toISOString(),
          );
        });
        return;
      }
      case 'translation': {
        await withDb(async (db, pageId) => {
          const pageRow = projects.getPageById(db, pageId)!;
          if (pageRow.mode === 'editing') return; // Mode A صفحة: لا ترجمة
          const regions = projects.getRegions(db, pageId).filter((r) => !r.locked);
          const items: { regionId: string; source: string }[] = [];
          for (const r of regions) {
            const ocr = db
              .prepare(`SELECT * FROM ocr_results WHERE region_id = ? ORDER BY created_at DESC LIMIT 1`)
              .get(r.id) as any;
            if (ocr) items.push({ regionId: r.id, source: ocr.source_text });
          }
          if (items.length === 0) return;
          const glossary = (db.prepare(`SELECT source, target_ar FROM glossary`).all() as any[]).map((g) => ({ source: g.source, targetAr: g.target_ar }));
          const ctxRow = db.prepare(`SELECT summary FROM story_context ORDER BY created_at DESC LIMIT 1`).get() as any;
          const result = await gateway.call(
            'translation',
            {
              segments: items.map((it, i) => ({ id: `s${i}`, text: it.source, regionId: it.regionId })),
              sourceLang: 'ja',
              targetLang: 'ar',
              glossary,
              context: ctxRow?.summary ?? undefined,
            },
            { runId, signal: ctx.signal as AbortSignal },
          );
          ctx.setProvider(result.providerId);
          // P23/PL3-118: استجابة ناقصة = فشل صريح قبل أي إدراج — لا نجاح صامت
          // ولا حالة جزئية: أي مقطع بلا ترجمة يوقف المسار قبل cleanup
          // (حماية الرسم من التدمير بلا نص بديل)
          const returnedIds = new Set(result.items.map((x: { id: string }) => x.id));
          const missingCount = items.filter((_it, i) => !returnedIds.has(`s${i}`)).length;
          if (missingCount > 0) {
            throw new AiError(
              'AI_BAD_RESPONSE',
              `PARTIAL_TRANSLATION:${items.length - missingCount}/${items.length}`,
              false,
            );
          }
          for (let i = 0; i < items.length; i++) {
            const it = items[i]!;
            const tr = result.items.find((x: { id: string }) => x.id === `s${i}`)!;
            db.prepare(
              `INSERT INTO translations (id, region_id, ocr_result_id, source_text, arabic_text, provider_id, model, status, alternatives, created_at)
               VALUES (?, ?, NULL, ?, ?, ?, ?, 'draft', ?, ?)`,
            ).run(
              // P23/PL3-120: tr_<ms>_<i> بفهرس محلي للصفحة كان يتصادم بين صفحات الدفعة
              newId('tr'),
              it.regionId,
              it.source,
              tr.text,
              result.providerId,
              result.model,
              JSON.stringify(tr.alternatives),
              new Date().toISOString(),
            );
            db.prepare(`UPDATE regions SET proc_status = 'translated' WHERE id = ?`).run(it.regionId);
          }
        });
        return;
      }
      case 'cleanup': {
        await withDb(async (db, pageId) => {
          const page = projects.getPageById(db, pageId)!;
          if (page.mode === 'editing') return; // Mode A صفحة: لا تنظيف AI
          // P20/PL3-161 (إصلاح انتهاك Mode A): فحص وضع المشروع كله لا الصفحة فقط —
          // صفحات الاستيراد mode=NULL فيمر الحارس القديم ويُرسل نداء inpainting في مشروع «تحرير فقط»
          if (projects.getMeta(req.projectId)?.mode === 'editing') return;
          const regions = projects.getRegions(db, pageId).filter((r) => !r.locked);
          // P20/PL3-118 (بوابة الأمان الحرجة): لا تنظيف قبل اكتمال ترجمة كل المناطق المفتوحة —
          // P23/PL3-118: التخطي موثّق بحدث warn لا صمت — المستخدم يرى السبب
          const untranslated = regions.filter((r) => r.procStatus !== 'translated');
          if (untranslated.length > 0) {
            const { db: pdb } = projects.openProject(req.projectId);
            try {
              projects.addJobEvent(pdb, ctx.jobId, 'warn', {
                pageId,
                reason: 'cleanup-skipped-incomplete',
                untranslated: untranslated.map((r) => r.id),
              });
            } finally {
              pdb.close();
            }
            return;
          }
          if (regions.length === 0) return;
          const { readFileSync, writeFileSync, mkdirSync } = await import('node:fs');
          const { join, dirname } = await import('node:path');
          // مراجعة R2: تسلسل النتائج — كل منطقة تُنظف على مخرجات سابقتها (لا آخر واحدة فقط)
          let cleanBuffer: Buffer | null = null;
          // P23/PL3-085: سقف تكلفة الصفحة — decideInpaint لم يعد كوداً ميتاً؛
          // كان التنظيف يتجاوز سقف الدولار للصفحة بالكامل
          let spentUsd = 0;
          for (const r of regions) {
            const maskPixels = Math.max(1, Math.round(r.bbox.w * r.bbox.h));
            const decision = decideInpaint(
              [{ box: r.bbox, maskPixels }],
              spentUsd,
              DEFAULT_INPAINT_BUDGET,
            );
            if (!decision.allowed || decision.tiles.length === 0) {
              const { db: pdb } = projects.openProject(req.projectId);
              try {
                projects.addJobEvent(pdb, ctx.jobId, 'warn', {
                  pageId,
                  reason: 'inpaint-budget-capped',
                  detail: decision.reason,
                  spentUsd: Number(spentUsd.toFixed(4)),
                });
              } finally {
                pdb.close();
              }
              break; // سقف الصفحة مستهلك — لا طلبات مدفوعة بعده
            }
            spentUsd += decision.estimatedCostUsd;
            const input: Buffer = cleanBuffer ?? readFileSync(page.originalPath);
            const result: any = await gateway.call(
              'inpainting',
              {
                image: { data: new Uint8Array(input), mimeType: 'image/png' },
                // P23/PL3-119: المضلع أصدق من الصندوق — النص خارج bbox لا يُنظف بالصندوق وحده
                maskPolygon:
                  r.polygon && r.polygon.length >= 3 ? r.polygon : bboxToPolygon(r.bbox),
              },
              { runId, signal: ctx.signal as AbortSignal },
            );
            ctx.setProvider(result.providerId);
            cleanBuffer = Buffer.from(result.image);
          }
          if (cleanBuffer) {
            const outDir = join(dirname(page.originalPath), '..', '..', 'work', 'clean');
            mkdirSync(outDir, { recursive: true });
            const out = join(outDir, `${pageId}.png`);
            writeFileSync(out, cleanBuffer);
            db.prepare(
              // P20/PL3-027: ON CONFLICT بدل OR REPLACE — لا حذف كاسكادي لكتل النص التابعة
              `INSERT INTO layers (id, page_id, kind, name, sort_order, visible, opacity, origin, bbox)
               VALUES (?, ?, 'clean', 'خلفية منظفة', 1, 1, 1, 'agent', NULL)
               ON CONFLICT(id) DO UPDATE SET visible = 1, opacity = 1`,
            ).run(`${pageId}:clean`, pageId);
          }
        });
        return;
      }
      case 'typesetting': {
        await withDb(async (db, pageId) => {
          // S4-016: رفض صريح لا TypeError غامض لو شُغّل المسار بلا مشكّل
          if (!shaper) throw new Error('pipeline typesetting: shaper not injected');
          // PHASE 10 (S4-003): التسجيل يحل fontFamily لكل كتلة داخل layout()
          const registry = this.deps.fontRegistry ?? FontRegistry.create(fontsDir);
          const engine = new TextLayoutEngine(shaper, registry.defaultFontPath(), registry);
          const page = projects.getPageById(db, pageId)!;
          const blocks = projects.getTextBlocks(db, pageId);
          // PHASE 10 (قبولية #9): ملفات الخطوط موصولة — سلسلة احتياط كل كتلة
          // من font_profiles (بمطابقة العائلة) تدخل النمط كـ fallbacks
          const fontProfiles = projects.getFontProfiles(db, projectId);
          const profileFor = (family: string) =>
            fontProfiles.find((fp) => fp.family === family) ?? null;
          // إن وُجدت ترجمات مسودة بلا TextBlock → أنشئها (ربط الترجمة بالتنضيد)
          const translations = db
            .prepare(`SELECT * FROM translations WHERE status = 'draft' ORDER BY created_at`)
            .all() as any[];
          const existingRegionIds = new Set(blocks.map((b) => b.regionId));
          for (const tr of translations) {
            if (existingRegionIds.has(tr.region_id)) continue;
            const region = projects.getRegions(db, pageId).find((r) => r.id === tr.region_id);
            if (!region) continue; // ترجمة صفحة أخرى
            const layerId = `${pageId}:txt:${tr.id}`;
            projects.upsertLayer(db, {
              id: layerId,
              pageId,
              kind: 'text',
              name: `نص: ${tr.arabic_text.slice(0, 12)}…`,
              order: 10,
              visible: true,
              opacity: 1,
              origin: 'agent',
              bbox: region.bbox,
            });
            projects.upsertTextBlock(db, {
              id: `tb:${tr.id}`,
              layerId,
              regionId: tr.region_id,
              text: tr.arabic_text,
              // STAGE 04 · PHASE 05: مصدر وحيد للنمط الافتراضي — كان حرفياً مكرراً هنا (S4-003 جزئياً)
              style: { ...DEFAULT_TEXT_STYLE },
              renderedAt: null,
            });
            db.prepare(`UPDATE translations SET status = 'approved' WHERE id = ?`).run(tr.id);
          }
          // AutoFit على كل الكتل
          const allBlocks = projects.getTextBlocks(db, pageId);
          const invalidWarnings: string[] = [];
          for (const b of allBlocks) {
            const region = b.regionId ? projects.getRegions(db, pageId).find((r) => r.id === b.regionId) : null;
            const box = region?.bbox ?? { x: 40, y: 40, w: page.width * 0.4, h: page.height * 0.2 };
            // STAGE 04 · PHASE 05: النمط الكامل يمر للنموذج الموحد (لا انتقاء حقول)،
            // والناتج LayoutOutcome مصنَّف: فارغ/غير صالح لا يعود «نجاحاً» صامتاً
            // PHASE 10: سلسلة احتياط ملف الخط (إن وُجد لعائلة الكتلة) تدخل النمط
            const fp = profileFor(b.style.fontFamily);
            const styleWithFallbacks = fp?.fallbackChain?.length
              ? { ...b.style, fallbacks: fp.fallbackChain }
              : b.style;
            const res = await engine.layout(b.text, { w: box.w, h: box.h }, styleWithFallbacks);
            // P23/PL3-077: بعد الانتظار نعيد قراءة الصف الحي وندمج ما تملكه الخطوة فقط
            // (fontSize/renderedAt) — كتابة اللاقطة الكاملة كانت تدهس نص المستخدم الذي
            // حرره أثناء انتظار التخطيط (مُثبت حياً P07-05)
            const live = projects.getTextBlocks(db, pageId).find((t) => t.id === b.id);
            if (!live) continue; // حذفها المستخدم أثناء الانتظار — لا نبعثها من جديد
            if (res.kind === 'empty') {
              // NEW-03-02 (إغلاق مبكر): فقاعة فارغة — لا تصغير autofit ولا كتابة حجم مصغّر
              continue;
            }
            if (res.kind === 'invalid') {
              // NEW-03-01/03: مدخل فاسد (هندسة NaN/قيم معدومة/محارف تحكم) — إعلان صريح
              // لا جواب صامت خاطئ؛ تقرير تحذيري حتى خيوط QC الكاملة (PHASE 12/20)
              invalidWarnings.push(
                `كتلة ${b.id}: ${res.issues.map((i) => `${i.code}:${i.field}`).join(', ')}`,
              );
              continue;
            }
            // PHASE 10 (S4-004، شرط P10-A09): لا توفو صامتاً في المسار الإنتاجي —
            // تقرير التوفو وتحذيرات الخط ترفع في قناة تحذيرات المهمة (خيوط QC
            // الكاملة تبقى للمراحل 12/20 — هذا الإعلان الأولي الموثق)
            if (res.tofu) {
              invalidWarnings.push(
                `كتلة ${b.id}: توفو ${res.tofu.count} (${res.tofu.codepoints.map((c) => 'U+' + c.toString(16).toUpperCase()).join(' ')})`,
              );
            }
            if (res.fontWarnings?.length) {
              invalidWarnings.push(`كتلة ${b.id}: ${res.fontWarnings.join('؛ ')}`);
            }
            projects.upsertTextBlock(db, {
              ...live,
              style: { ...live.style, fontSize: res.fontSize },
              renderedAt: new Date().toISOString(),
            });
          }
          if (invalidWarnings.length > 0) {
            const { db: pdb } = projects.openProject(req.projectId);
            try {
              projects.addJobEvent(pdb, ctx.jobId, 'warn', { pageId, warnings: invalidWarnings });
            } finally {
              pdb.close();
            }
          }
          db.prepare(`UPDATE pages SET status = 'typeset' WHERE id = ?`).run(pageId);
        });
        return;
      }
      case 'qc': {
        await withDb(async (db, pageId) => {
          const page = projects.getPageById(db, pageId)!;
          const blocks = projects.getTextBlocks(db, pageId);
          const regions = projects.getRegions(db, pageId);
          // فحوص هندسية دائماً (بدون AI): فيض/تداخل/نص مفقود
          const warnings: string[] = [];
          for (const b of blocks) {
            const region = b.regionId ? regions.find((r) => r.id === b.regionId) : null;
            if (!region) continue;
            if (b.style.fontSize <= b.style.minFontSize) {
              warnings.push(`صفحة ${page.order + 1}: وصل النص لأصغر حجم دون ملاءمة كاملة (${b.text.slice(0, 10)}…)`);
            }
          }
          for (const r of regions) {
            const hasText = blocks.some((b) => b.regionId === r.id && b.text.trim().length > 0);
            if (!hasText) warnings.push(`صفحة ${page.order + 1}: منطقة بلا نص (${r.id})`);
          }
          if (regions.some((r) => r.direction !== 'rtl' && r.language === 'ar')) {
            warnings.push(`صفحة ${page.order + 1}: منطقة عربية باتجاه غير RTL`);
          }
          if (warnings.length > 0) {
            const { db: pdb } = projects.openProject(req.projectId);
            try {
              projects.addJobEvent(pdb, ctx.jobId, 'warn', { pageId, warnings });
            } finally {
              pdb.close();
            }
          }
          // فحص بصري سحابي اختياري — في مسار الترجمة فقط (وضع A لا يستدعي أي AI إطلاقاً)
          void page;
          if (req.pipeline === 'translation') {
            try {
              await gateway.call(
                'vision-qc',
                {
                  image: { data: new Uint8Array(await (await import('node:fs')).promises.readFile(page.originalPath)), mimeType: 'image/png' },
                  pageId,
                  regions: regions.map((r) => ({ id: r.id, bbox: r.bbox, text: null })),
                },
                { runId, signal: ctx.signal as AbortSignal },
              );
            } catch (e) {
              if (e instanceof AiError && e.code === 'AI_CAPABILITY_MISSING') return; // اختياري بصدق
              throw e;
            }
          }
        });
        return;
      }
      case 'export': {
        if (ctx.pageId) {
          // التصدير يجري مرة واحدة بعد كل الصفحات في Orchestrator؟ ننفذه لكل صفحة (ملف لكل صفحة)
          const { db } = projects.openProject(req.projectId);
          try {
            if (!shaper) throw new Error('pipeline export: shaper not injected');
            const exportService = new ExportService(shaper, fontsDir);
            const page = projects.getPageById(db, ctx.pageId)!;
            const blocks = projects.getTextBlocks(db, ctx.pageId);
            const regions = projects.getRegions(db, ctx.pageId);
            const { readFileSync, existsSync } = await import('node:fs');
            const { join, dirname } = await import('node:path');
            const cleanPath = join(dirname(page.originalPath), '..', '..', 'work', 'clean', `${ctx.pageId}.png`);
            const spec = {
              pageId: ctx.pageId,
              order: page.order,
              originalBuffer: readFileSync(page.originalPath),
              cleanBuffer: existsSync(cleanPath) ? readFileSync(cleanPath) : null,
              repairBuffers: [],
              textLayers: blocks.map((b) => {
                const region = b.regionId ? regions.find((r) => r.id === b.regionId) : null;
                return {
                  name: b.id,
                  text: b.text,
                  box: region?.bbox ?? { x: 40, y: 40, w: page.width * 0.4, h: page.height * 0.2 },
                  style: b.style,
                };
              }),
            };
            const outDir = join(dirname(page.originalPath), '..', '..', 'work', 'export');
            await exportService.exportPages([spec], (req.options.exportFormat as 'png') ?? 'png', outDir);
            db.prepare(`UPDATE pages SET status = 'exported' WHERE id = ?`).run(ctx.pageId);
          } finally {
            db.close();
          }
        }
        return;
      }
    }
  }
}

function bboxToPolygon(b: { x: number; y: number; w: number; h: number }): number[][] {
  return [
    [b.x, b.y],
    [b.x + b.w, b.y],
    [b.x + b.w, b.y + b.h],
    [b.x, b.y + b.h],
  ];
}
