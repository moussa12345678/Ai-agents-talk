// P23 — اختبارات انحدار التوصيل (PL3-002/078/003/183-M2)
// يثبت أن محركات Layer-2 الستة موصولة فعلياً عبر engineDispatch (المسار نفسه
// الذي تستدعيه قنوات IPC وقصدود الوكيل) وأن النتائج تصل قاعدة البيانات.
// PL3-183/M2: اختبار المعالج الحقيقي applyPageState (لا نسخة معاد تنفيذها).
import { describe, it, expect } from 'vitest';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createOpenRouterProvider, OPENROUTER_BASE_URL, OPENROUTER_DEFAULT_MODEL, OPENROUTER_HEADERS } from '@main/services/ai/providers/openrouter';
import * as engines from '@main/services/editor/engineDispatch';
import { makeContext, makeProjectWithPages } from '../helpers/context';

describe('P23/PL3-002: المحركات الستة موصولة — النتائج تصل قاعدة البيانات', () => {
  it('textOps: بحث/استبدال عبر engineDispatch يعدّل كتل الصفحة ويسجل أثر التراجع', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      const pageId = pages[0]!.id;
      ctx.projects.upsertLayer(db, {
        id: 'l1', pageId, kind: 'text', name: 'طبقة', order: 1, visible: true, opacity: 1, origin: 'user',
        bbox: { x: 0, y: 0, w: 100, h: 50 },
      });
      ctx.projects.upsertTextBlock(db, {
        id: 'tb1', layerId: 'l1', regionId: null, text: 'مرحبا بالعالم القديم',
        style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false, align: 'center', color: '#111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0, direction: 'rtl', autofit: true, minFontSize: 10 },
        renderedAt: null,
      });
      db.close?.();
      // التنفيذ عبر التوزيع (نفس ما تستدعيه قناة text:find-replace)
      const res = engines.applyPageFindReplace(ctx.projects, meta.id, pageId, 'القديم', 'الجديد', {
        scope: 'page', regex: false, caseSensitive: true, wholeWord: false, field: 'arabic',
      }, 'user');
      expect(res.applied).toBe(1);
      const { db: db2 } = ctx.projects.openProject(meta.id);
      try {
        const blocks = ctx.projects.getTextBlocks(db2, pageId);
        expect(blocks[0]!.text).toBe('مرحبا بالعالم الجديد'); // وصلت قاعدة البيانات فعلاً
        const hist = db2.prepare(`SELECT * FROM history WHERE kind = 'user:find-replace'`).all() as any[];
        expect(hist.length).toBe(1); // أثر تراجع مسجل
      } finally {
        db2.close();
      }
    } finally {
      try { (db as any).close?.(); } catch { /* قد تكون مغلقة */ }
    }
  });

  it('textOps: تنسيق جماعي يوحّد الأنماط عبر engineDispatch', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    const pages = ctx.projects.listPages(db, chapterId);
    const pageId = pages[0]!.id;
    ctx.projects.upsertLayer(db, {
      id: 'l1', pageId, kind: 'text', name: 'طبقة', order: 1, visible: true, opacity: 1, origin: 'user',
      bbox: { x: 0, y: 0, w: 100, h: 50 },
    });
    ctx.projects.upsertTextBlock(db, {
      id: 'tb1', layerId: 'l1', regionId: null, text: 'نص',
      style: { fontFamily: 'خط آخر', fontSize: 99, bold: true, italic: false, align: 'start', color: '#999', outlineColor: null, outlineWidth: 0, lineHeight: 2, letterSpacing: 0, direction: 'rtl', autofit: true, minFontSize: 10 },
      renderedAt: null,
    });
    db.close();
    const res = engines.applyPageBatchFormat(ctx.projects, meta.id, pageId, { style: { fontSize: 20 } }, 'agent');
    expect(res.applied).toBe(1);
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const blocks = ctx.projects.getTextBlocks(db2, pageId);
      expect(blocks[0]!.style.fontSize).toBe(20);
    } finally {
      db2.close();
    }
  });

  it('maskOps: كتابة قناع عبر engineDispatch — كان للأقنعة قراءة فقط (PL3-078)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    const pages = ctx.projects.listPages(db, chapterId);
    const pageId = pages[0]!.id;
    db.close();
    const res = engines.applyMaskStrokes(
      ctx.projects, meta.id, pageId, 'mask1',
      [{ tool: 'brush', points: [{ x: 10, y: 10 }, { x: 40, y: 10 }], radius: 5 }],
      100, 100, 'replace', 'user',
    );
    expect(res.paintedPx).toBeGreaterThan(0);
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const masks = ctx.projects.getMasks(db2, pageId);
      expect(masks.length).toBe(1); // قناع مكتوب فعلاً
      expect(masks[0]!.id).toBe('mask1');
      expect(masks[0]!.polygon.length).toBeGreaterThanOrEqual(2);
    } finally {
      db2.close();
    }
  });

  it('engineDispatch (بعد تقاعد regionOps): تحرير منطقة (move) مع أثر تراجع', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    const pages = ctx.projects.listPages(db, chapterId);
    const pageId = pages[0]!.id;
    ctx.projects.upsertRegion(db, {
      id: 'r1', pageId, type: 'dialogue', bbox: { x: 10, y: 10, w: 50, h: 30 }, polygon: null,
      direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
      bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
    });
    db.close();
    const res = engines.applyRegionEdit(ctx.projects, meta.id, pageId, { kind: 'move', regionId: 'r1', dx: 15, dy: -5 }, 'user');
    expect(res.applied).toBe(true);
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const regions = ctx.projects.getRegions(db2, pageId);
      expect(regions.find((r) => r.id === 'r1')!.bbox).toEqual({ x: 25, y: 5, w: 50, h: 30 });
    } finally {
      db2.close();
    }
  });

  it('contextEngine: تقدير التوكنات + مطالبات التدقيق + نافذة السياق عبر engineDispatch', () => {
    expect(engines.estimateContextTokens('hello')).toBeGreaterThan(0);
    const prompt = engines.proofreadPrompt([{ id: '1', source: 'こんにちは', arabic: 'مرحبا' }]);
    expect(prompt.messages.length).toBeGreaterThanOrEqual(2);
    const alt = engines.alternativesPrompt([{ id: '1', arabic: 'مرحبا', alternatives: ['أهلا'] }]);
    expect(alt.messages.length).toBeGreaterThanOrEqual(2);
    const win = engines.contextWindow(
      [{ pageId: 'p1', sourceTexts: ['نص'], summary: null, fullyTranslated: true }],
      { tokenBudget: 1000, lowWaterRatio: 0.5, rebuildIdentity: 'test-v1' },
    );
    expect(win).toBeTruthy();
  });

  it('inpaintPolicy: قرار الميزانية متاح عبر engineDispatch (لم يعد ميتاً)', () => {
    const d = engines.decideInpaintBudget([{ box: { x: 0, y: 0, w: 100, h: 100 }, maskPixels: 5000 }], 0.48);
    expect(d.allowed).toBe(false); // 0.48+0.04 > 0.50
    expect(d.reason).toContain('سقف');
  });

  it('effects: تحقق رصة التأثيرات عبر engineDispatch (فارغة سليمة، فاسدة مرفوضة)', () => {
    const ok = engines.validateEffects({ effects: [], rotationDeg: 0, scale: 1 } as never);
    expect(ok.ok).toBe(true);
    const bad = engines.validateEffects({ effects: [], rotationDeg: 0, scale: 0 } as never);
    expect(bad.ok).toBe(false); // scale غير صالح يُرفض
  });
});

describe('P23/PL3-078: واجهات الحذف تتتال صحيحاً', () => {
  it('حذف صفحة يمسح طبقاتها/مناطقها/أقنعتها، وحذف فصل يمسح صفحاته', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    const pages = ctx.projects.listPages(db, chapterId);
    const pageId = pages[0]!.id;
    ctx.projects.upsertRegion(db, {
      id: 'rdel', pageId, type: 'dialogue', bbox: { x: 0, y: 0, w: 10, h: 10 }, polygon: null,
      direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
      bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
    });
    db.close();

    ctx.projects.deletePage(meta.id, pageId);
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      expect((db2.prepare(`SELECT COUNT(*) c FROM pages WHERE id = ?`).get(pageId) as any).c).toBe(0);
      expect((db2.prepare(`SELECT COUNT(*) c FROM regions WHERE page_id = ?`).get(pageId) as any).c).toBe(0);
      expect((db2.prepare(`SELECT COUNT(*) c FROM layers WHERE page_id = ?`).get(pageId) as any).c).toBe(0);
      expect((db2.prepare(`SELECT COUNT(*) c FROM masks WHERE page_id = ?`).get(pageId) as any).c).toBe(0);
      const remaining = (db2.prepare(`SELECT COUNT(*) c FROM pages WHERE chapter_id = ?`).get(chapterId) as any).c;
      expect(remaining).toBe(1);
    } finally {
      db2.close();
    }

    ctx.projects.deleteChapter(meta.id, chapterId);
    const { db: db3 } = ctx.projects.openProject(meta.id);
    try {
      expect((db3.prepare(`SELECT COUNT(*) c FROM pages`).get() as any).c).toBe(0); // تتابع كامل
    } finally {
      db3.close();
    }
  });
});

describe('P23/PL3-003: موفر OpenRouter', () => {
  it('الافتراضيات والترويسات المخصصة — لا openai.com مكسوباً بعد الآن', () => {
    const provider = createOpenRouterProvider({ id: 'or1', baseUrl: null, model: null, apiKey: 'sk-test' }) as any;
    expect(provider.meta.kind).toBe('openrouter');
    expect(provider.meta.baseUrl).toBe(OPENROUTER_BASE_URL);
    expect(provider.meta.model).toBe(OPENROUTER_DEFAULT_MODEL);
    expect(OPENROUTER_BASE_URL).toBe('https://openrouter.ai/api/v1');
    expect(OPENROUTER_HEADERS['HTTP-Referer']).toContain('github.com');
    expect(OPENROUTER_HEADERS['X-Title']).toBe('Zenith AI Manga Studio');
  });

  it('التسجيل في KIND_FACTORIES — النوع openrouter قابل للحل من البوابة', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    registry.upsert({
      id: 'or-test', label: 'OpenRouter تجربة', kind: 'openrouter',
      capabilities: ['translation'], production: true, enabled: true,
      baseUrl: null, model: null,
    });
    const resolved = await registry.resolveForCapability('translation');
    expect(resolved?.info.id).toBe('or-test');
    expect((resolved?.provider as any).meta?.kind).toBe('openrouter');
  });
});

describe('P23/PL3-183/M2: المعالج الحقيقي applyPageState (لا نسخة معاد تنفيذها)', () => {
  it('معاملة ذرّية: upsert + delete-diff لكتل المستخدم فقط + حالة edited', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      const pageId = pages[0]!.id;
      // طبقة مستخدم + طبقة وكيل
      ctx.projects.upsertLayer(db, { id: 'ul1', pageId, kind: 'text', name: 'مستخدم', order: 1, visible: true, opacity: 1, origin: 'user', bbox: null });
      ctx.projects.upsertLayer(db, { id: 'al1', pageId, kind: 'clean', name: 'وكيل', order: 2, visible: true, opacity: 1, origin: 'agent', bbox: null });
      ctx.projects.upsertTextBlock(db, {
        id: 'utb1', layerId: 'ul1', regionId: null, text: 'قديم',
        style: { fontFamily: 'x', fontSize: 10, bold: false, italic: false, align: 'start', color: '#111', outlineColor: null, outlineWidth: 0, lineHeight: 1.5, letterSpacing: 0, direction: 'rtl', autofit: false, minFontSize: 8 } as never,
        renderedAt: null,
      });
      // الحالة الجديدة: طبقة مستخدم واحدة معدلة (utb1 ساقط من الصورة → يجب حذفه)
      ctx.projects.applyPageState(db, pageId, {
        layers: [{ id: 'ul1', pageId, kind: 'text', name: 'مستخدم محدث', order: 1, visible: true, opacity: 1, origin: 'user', bbox: null }],
        textBlocks: [],
      });
      expect((db.prepare(`SELECT COUNT(*) c FROM text_blocks WHERE layer_id = 'ul1'`).get() as any).c).toBe(0); // delete-diff عمل
      expect((db.prepare(`SELECT COUNT(*) c FROM layers WHERE page_id = ? AND origin = 'user'`).get(pageId) as any).c).toBe(1);
      expect((db.prepare(`SELECT COUNT(*) c FROM layers WHERE id = 'al1'`).get() as any).c).toBe(1); // طبقة الوكيل لم تُمس
      expect((db.prepare(`SELECT status FROM pages WHERE id = ?`).get(pageId) as any).status).toBe('edited');
    } finally {
      db.close();
    }
  });
});
