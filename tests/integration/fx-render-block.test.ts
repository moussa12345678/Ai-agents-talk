// اختبار تكاملي: الفرع (أ) من قناة fx:v1 — كتلة مخزنة حقيقية (P17-R1 · قرار D3)
// ─────────────────────────────────────────────────────────────────────────────
// المعالج computeEffectsRender يُستدعى مباشرة (نمط text-layout-channel.test.ts —
// لا ipcMain محاكى) فوق مشروع حقيقي مؤقت (makeContext + makeProjectWithPages):
// (1) كتلة نصية بكومة تأثيرات في style ⇒ رندر ok بصندوق الحلّال الموحد.
// (2) كتلة معدومة ⇒ فشل مصنّف BLOCK_NOT_FOUND (لا Error مقذوف — NFR-T4-004).
// ملاحظة: الكومة في style الكتلة تُقرأ من قاعدة البيانات (لا تعبر IPC) —
// snapshot المعالج الذاتي (computeEffectsRender.readBlockSnapshot).
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import {
  computeEffectsRender,
  FX_VERSION,
  type FxRenderDeps,
} from '@main/services/typesetting/computeEffectsRender';
import type { FxRenderResponse } from '@shared/contracts/ipc';
import { DEFAULT_TEXT_STYLE, type TextStyle } from '@shared/domain/types';
import type { TextEffectStack } from '@shared/editor/ballon';
import { makeContext, makeProjectWithPages, FONTS_DIR, NASKH } from '../helpers/context';

const STACK: TextEffectStack = {
  effects: [
    { kind: 'outline', color: '#ffffff', widthPx: 3 },
    { kind: 'shadow', color: '#00000066', offsetX: 3, offsetY: 4, blurPx: 6 },
  ],
  rotationDeg: 0,
  scale: 1,
};

describe('fx:v1 الفرع (أ) — كتلة مخزنة حقيقية (المعالج مباشرة، مشروع مؤقت)', () => {
  it('(أ) كتلة بكومة تأثيرات في style ⇒ ok: png بسحر PNG وصندوق layer.bbox في فضاء الصفحة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const deps: FxRenderDeps = { projects: ctx.projects, shaper, fontRegistry };

    const { db } = ctx.projects.openProject(meta.id);
    const page1 = ctx.projects.listPages(db, chapterId)[0]!;
    const layerId = `${page1.id}:txt:p17r1`;
    const blockId = `tb:${layerId}`;
    const bbox = { x: 60, y: 60, w: 340, h: 140 };
    const text = 'فقاعة حوار عربية لكومة تأثيرات حقيقية مرسومة من كتلة مخزنة';
    try {
      ctx.projects.upsertLayer(db, {
        id: layerId, pageId: page1.id, kind: 'text', name: 'حوار', order: 10,
        visible: true, opacity: 1, origin: 'user', bbox,
      });
      ctx.projects.upsertTextBlock(db, {
        id: blockId, layerId, regionId: null, text,
        // الكومة داخل style الكتلة — كما تخزنها الأنابيب/لوحة الخصائص؛ الحقل
        // TypesetStyle لا TextStyle (امتداد المراحل اللاحقة — model.ts:53)،
        // والتخزين JSON في قاعدة البيانات فالإرسال يمر كما هو.
        style: { ...DEFAULT_TEXT_STYLE, fontSize: 22, effects: STACK } as TextStyle,
        renderedAt: null,
      });
    } finally {
      db.close();
    }

    const res = await computeEffectsRender(deps, { projectId: meta.id, pageId: page1.id, blockId });

    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(false);
    expect(res.fxVersion).toBe(FX_VERSION);
    expect(res.issues).toEqual([]);
    // الفرع (أ): الصندوق من الحلّال الموحد — layer.bbox (بلا region) بفضاء الصفحة
    expect(res.box).toEqual(bbox);
    expect(res.width).toBe(bbox.w);
    expect(res.height).toBe(bbox.h);
    // رندر حقيقي: سحر PNG + بنية الكومة [outline,shadow] في الـsvg التشخيصي
    expect(res.png.length).toBeGreaterThan(0);
    expect([res.png[0], res.png[1], res.png[2], res.png[3]]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(res.svg).toContain('paint-order="stroke fill"');
    expect(res.svg).toContain('filter="url(#zshadow)"');
  }, 120000);

  it('(أ) كتلة معدومة ⇒ فشل مصنّف BLOCK_NOT_FOUND — لا Error مقذوف (NFR-T4-004)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const deps: FxRenderDeps = { projects: ctx.projects, shaper, fontRegistry };

    const { db } = ctx.projects.openProject(meta.id);
    const page1 = ctx.projects.listPages(db, chapterId)[0]!;
    db.close();

    const res: FxRenderResponse = await computeEffectsRender(deps, {
      projectId: meta.id, pageId: page1.id, blockId: 'tb:غير-موجود',
    });
    expect(res.ok).toBe(false);
    expect(res.neutral).toBe(false);
    expect(res.issues).toEqual([{ code: 'BLOCK_NOT_FOUND', field: 'blockId' }]);
    expect(res.png.length).toBe(0);
    expect(res.svg).toBe('');
    expect(res.fxVersion).toBe(FX_VERSION);
  }, 120000);
});
