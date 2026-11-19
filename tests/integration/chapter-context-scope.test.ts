// STAGE 06 · PHASE 21 (S6-G إغلاق): سياق الفصل محصور — خطوة context في runtime
// كانت تقرأ كل ocr_results عبر كل الفصول (INSERT بـ chapter_id NULL والترجمة
// تلتقط أحدث created_at عابراً للفصول) ⇒ تلوث سياقي حقيقي مماس. الإصلاح:
// JOIN regions→pages محصور بفصل الصفحة الجارية + chapter_id صريح + تفضيل
// صف السياق الخاص بالصفحة في translation. هذا الاختبار يُثبت خصائص الإغلاق
// حياً فوق الأنبوب الحقيقي: مشروع بفصلين، وسم النصوص في recognize عبر
// بادئة الصفحة في معرّف المنطقة (لا vi.mock إطلاقاً — قانون FR-T6-022)،
// وموفّر اعتراض حي مسجّل بـ registerKind (سابقة p23-pipeline-regressions).
import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createMockProvider } from '@main/services/ai/providers/mock';
import { generateSamplePage } from '@main/services/images/imageService';
import type { ContextRequest, ContextResponse, OcrRequest, OcrResponse, ProviderCallContext, TranslationRequest, TranslationResponse } from '@shared/contracts/ai';
import { makeContext, makeProjectWithPages, NASKH, createImporterFor } from '../helpers/context';

interface ContextCall {
  texts: string[];
}
interface TranslateCall {
  pageId: string;
  context: string | null;
}

describe('STAGE 06 · PHASE 21 — S6-G: سياق الفصل محصور (لا تسريب عبر الفصول)', () => {
  it('خطوة context لكل فصل ترى نصوص فصله حصراً — الوسم حيّ عبر بادئة الصفحة في معرّف المنطقة', async () => {
    const ctx = makeContext();
    const { meta, chapterId: chA } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });

    const pageTag = new Map<string, string>();
    {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        for (const p of ctx.projects.listPages(db, chA)) pageTag.set(p.id, 'CHA');
      } finally {
        db.close();
      }
    }

    // الفصل الثاني: فصل حقيقي في نفس المشروع — صفحات مختلفة بنفس شبكة الوهمي
    const chB = ctx.projects.addChapter(meta.id, 'الفصل الثاني');
    const srcB = join(meta.dirPath, 'work', 'src-b');
    mkdirSync(srcB, { recursive: true });
    for (let i = 1; i <= 2; i++) {
      writeFileSync(join(srcB, `bpage${i}.png`), await generateSamplePage(600, 900, 40 + i));
    }
    {
      const { importer, db } = createImporterFor(ctx, meta.id);
      try {
        const report = await importer.importFolder(chB.id, srcB);
        expect(report.imported.length).toBe(2);
      } finally {
        db.close();
      }
      const { db: dbTag } = ctx.projects.openProject(meta.id);
      try {
        for (const p of ctx.projects.listPages(dbTag, chB.id)) pageTag.set(p.id, 'CHB');
      } finally {
        dbTag.close();
      }
    }

    // موفّر اعتراض حي: recognize يوسم النص بالفصل عبر بادئة الصفحة في معرّف المنطقة،
    // analyze يسجّل النصوص الواردة، translate يسجّل سياق الصفحة المستخدم.
    const contextCalls: ContextCall[] = [];
    const translateCalls: TranslateCall[] = [];
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    registry.registerKind('context-scope-probe', (cfg) => {
      const base = createMockProvider(cfg);
      return {
        ...base,
        async recognize(req: OcrRequest, pctx: ProviderCallContext): Promise<OcrResponse> {
          const res = await base.recognize!(req, pctx);
          return {
            ...res,
            items: res.items.map((it) => {
              const pageId = String(it.regionId).slice(0, String(it.regionId).indexOf(':'));
              const tag = pageTag.get(pageId) ?? 'UNKNOWN';
              return { ...it, sourceText: `${tag}:${it.sourceText}` };
            }),
          };
        },
        async analyze(req: ContextRequest, pctx: ProviderCallContext): Promise<ContextResponse> {
          contextCalls.push({ texts: req.chapterTexts.map((t) => t.text) });
          return base.analyze!(req, pctx);
        },
        async translate(req: TranslationRequest, pctx: ProviderCallContext): Promise<TranslationResponse> {
          const first = String(req.segments[0]?.regionId ?? '');
          const pageId = first.slice(0, first.indexOf(':'));
          translateCalls.push({ pageId, context: req.context ?? null });
          return base.translate!(req, pctx);
        },
      };
    });
    registry.upsert({
      id: 'context-scope-probe',
      label: 'مِسبار نطاق السياق (S6-G)',
      kind: 'context-scope-probe',
      capabilities: ['detection', 'ocr', 'translation', 'context'],
      production: false,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    registry.upsert({ ...registry.list().find((p) => p.id === 'mock')!, enabled: false });

    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000,
      maxAttempts: 1,
      budgetUsd: null,
      maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
      onEvent: () => undefined,
    });

    // تشغيل الفصل A كاملاً ثم الفصل B كاملاً — نبض الأنبوب الحقيقي نفسه
    const runOpts = { runCleanup: false, runQc: false, exportFormat: 'png' } as const;
    const jobA = await runtime.run({ projectId: meta.id, chapterId: chA, pageIds: null, pipeline: 'translation', options: runOpts });
    expect(jobA.status).toBe('completed');
    const jobB = await runtime.run({ projectId: meta.id, chapterId: chB.id, pageIds: null, pipeline: 'translation', options: runOpts });
    expect(jobB.status).toBe('completed');

    // (1) نداء context صفاً لكل صفحة — صفحتان × تشغيلان = 4 نداءات بدقة
    expect(contextCalls.length).toBe(4);

    // (2) سبر التسريب الفصلي حرفياً: كل نداء context يرى 6 نصوص من فصله حصراً.
    // قبل الإصلاح كان يُقرأ كل ocr_results: 12 نصاً في كل نداء (A+B معاً).
    const bCalls = contextCalls.slice(2);
    const aCalls = contextCalls.slice(0, 2);
    expect(bCalls.length).toBe(2);
    for (const call of bCalls) {
      expect(call.texts.length).toBe(6); // 2 صفحة × 3 مناطق — الفصل B حصراً
      expect(call.texts.every((t) => t.startsWith('CHB:'))).toBe(true);
      expect(call.texts.some((t) => t.includes('CHA:'))).toBe(false);
    }
    for (const call of aCalls) {
      expect(call.texts.length).toBe(6);
      expect(call.texts.every((t) => t.startsWith('CHA:'))).toBe(true);
      expect(call.texts.some((t) => t.includes('CHB:'))).toBe(false);
    }

    // (3) chapter_id صريح في story_context — لا صفوف NULL عابرة للفصول بعد الآن
    // (4) تدقيق الترجمات: سياق كل صفحة = ملخّص صفحتها الخاص وليس أحدث صف عام
    const { db: db3 } = ctx.projects.openProject(meta.id);
    try {
      const rows = db3.prepare(`SELECT id, chapter_id FROM story_context`).all() as { id: string; chapter_id: string }[];
      expect(rows.length).toBe(4);
      for (const row of rows) {
        expect(row.chapter_id, `ctx row ${row.id} chapter_id must be explicit`).not.toBeNull();
        const expected = pageTag.get(row.id.slice(4));
        expect(['CHA', 'CHB']).toContain(expected);
      }
      const chACount = rows.filter((r) => pageTag.get(r.id.slice(4)) === 'CHA').length;
      const chBCount = rows.filter((r) => pageTag.get(r.id.slice(4)) === 'CHB').length;
      expect(chACount).toBe(2);
      expect(chBCount).toBe(2);
    } finally {
      db3.close();
    }

    // ترجمات الفصل B حصلت على سياق صفحة الفصل B نفسها (الملخّص محسوب من 6 نصوص CHB)
    expect(translateCalls.length).toBe(4); // نداء ترجمة واحد لكل صفحة — 2 صفحة × فصلان
    const ctxRows = (() => {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        return db.prepare(`SELECT id, summary FROM story_context`).all() as { id: string; summary: string }[];
      } finally {
        db.close();
      }
    })();
    for (const tc of translateCalls) {
      const own = ctxRows.find((r) => r.id === `ctx:${tc.pageId}`);
      expect(own).toBeTruthy();
      expect(tc.context).toBe(own!.summary);
    }
    // وسياق الصفحة لا يحتوي أبداً نصوص الفصل الآخر (درع التسريب في القراءة أيضاً)
    for (const tc of translateCalls.filter((t) => pageTag.get(t.pageId) === 'CHB')) {
      expect(tc.context).not.toBeNull();
      expect(ctxRows.find((r) => r.id === `ctx:${tc.pageId}`)!.summary).not.toContain('12');
    }
  });
});
