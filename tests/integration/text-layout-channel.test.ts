// اختبار تكاملي: قناة text:layout — P16-E03 (FR-T4-013 · S4-005 شقه الثاني)
// المعالج المستخرج computeTextLayout يُستدعى مباشرة (دالة نقية بنمط engineDispatch
// — لا ipcMain محاكى: استيراد ipc.ts يجرّ electron كأثر جانبي هش؛ C06-§6) فوق
// مشروع حقيقي مؤقت بنمط editing-only-flow.test.ts (makeContext + makeProjectWithPages).
// البراهين: عقد C06-§1.2 كاملاً بالثلاثي · الفرع الحر ≡ المحرك بالبت (D05-§2) ·
// الفشل مصنّف لا مقذوف (NFR-T4-004): فارغ ⇒ LAYOUT_EMPTY · صناديق غير موجبة ⇒ LAYOUT_INVALID.
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { computeTextLayout, type TextLayoutDeps } from '@main/services/typesetting/computeTextLayout';
import type { TextLayoutRequest } from '@main/services/typesetting/computeTextLayout';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import { DEFAULT_TYPESET_STYLE, ENGINE_VERSION, type TypesetStyle } from '@shared/typesetting/model';
import { makeContext, makeProjectWithPages, FONTS_DIR, NASKH } from '../helpers/context';

describe('text:layout — computeTextLayout (المعالج مباشرة، نمط engineDispatch)', () => {
  it('(أ) الثلاثي على كتلة حقيقية ⇒ عقد C06-§1.2 كاملاً (layout/box/padding/source/engineVersion) + صفر توفو حيث لا CJK', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const deps: TextLayoutDeps = { projects: ctx.projects, shaper, fontRegistry };

    // كتلة نصية حقيقية: layer بbbox + textBlock عربي صرف (نمط editing-only-flow:39-63)
    const { db } = ctx.projects.openProject(meta.id);
    const page1 = ctx.projects.listPages(db, chapterId)[0]!;
    const layerId = `${page1.id}:txt:e03`;
    const blockId = `tb:${layerId}`;
    const bbox = { x: 60, y: 60, w: 340, h: 140 };
    const text = 'هذه فقاعة حوار طويلة نسبياً لاختبار قناة التنضيد فوق كتلة حقيقية مخزنة في المشروع';
    try {
      ctx.projects.upsertLayer(db, {
        id: layerId,
        pageId: page1.id,
        kind: 'text',
        name: 'حوار',
        order: 10,
        visible: true,
        opacity: 1,
        origin: 'user',
        bbox,
      });
      ctx.projects.upsertTextBlock(db, {
        id: blockId,
        layerId,
        regionId: null,
        text,
        style: { ...DEFAULT_TEXT_STYLE, fontSize: 22 },
        renderedAt: null,
      });
    } finally {
      db.close();
    }

    const res = await computeTextLayout(deps, { projectId: meta.id, pageId: page1.id, blockId });

    // ── عقد C06-§1.2: المفاتيح الخمسة بالضبط ──
    expect(Object.keys(res).sort()).toEqual(['box', 'engineVersion', 'layout', 'padding', 'source']);

    // ── layout: صنف ok بهندسة كاملة ──
    expect(res.layout.kind).toBe('ok');
    if (res.layout.kind !== 'ok') throw new Error('unreachable');
    expect(res.layout.lines.length).toBeGreaterThan(0);
    // صفر توفو حيث لا CJK: نص عربي صرف بالنسخ — التقرير غائب أو عدده صفر (D05-§2)
    expect(res.layout.tofu?.count ?? 0).toBe(0);

    // ── box: صدى الحلّال الموحد — layer.bbox (بلا region) في فضاء الصفحة ──
    expect(res.box).toEqual(bbox);

    // ── padding: الأرضية عند غياب الاشتقاق (بلا region/مضلع/كومة) ──
    expect(res.padding).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });

    // ── source: الأصل محفوظ + خريطة النطاقات بنفس طول المنطقي (C06-§2) ──
    expect(res.source).not.toBeNull();
    const src = res.source!;
    expect(src.original).toBe(text);
    expect(src.form).toBe('NFC');
    expect(src.logicalToOriginal.length).toBe(src.logical.length);

    // ── الحمولة الثلاث (A04-§6-ب · اتساق الخريطة — D05-§2):
    //    كل line.text شريحة من logical عند logicalStart،
    //    وكل absCluster ∈ [logicalStart, logicalStart+len) ──
    for (const line of res.layout.lines) {
      expect(line.text).toBe(src.logical.slice(line.logicalStart, line.logicalStart + line.text.length));
      for (const g of line.glyphs) {
        expect(g.absCluster).toBeGreaterThanOrEqual(line.logicalStart);
        expect(g.absCluster).toBeLessThan(line.logicalStart + line.text.length);
      }
    }

    // ── engineVersion بالمستوى الأعلى دائمًا (يشمل empty/invalid) ──
    expect(res.engineVersion).toBe(ENGINE_VERSION);
    expect(res.engineVersion).toBe('stage4-1.6.0');
  });

  it('(ب) التنضيد الحر {text,style,box} ≡ نداء المحرك المباشر بالبت (برهان D05-§2)', async () => {
    const ctx = makeContext();
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const deps: TextLayoutDeps = { projects: ctx.projects, shaper, fontRegistry };

    const text = 'تنضيد حر مباشر مع رقم 42 ونص عربي';
    const style: Partial<TypesetStyle> = {
      fontSize: 21,
      minFontSize: 8,
      lineHeight: 1.4,
      align: 'start',
      direction: 'rtl',
      autofit: true,
    };
    const box = { w: 260, h: 90 };

    const viaChannel = await computeTextLayout(deps, { text, style, box });
    // المحرك المباشر بالبناء نفسه الذي يقيمه المعالج (runtime.ts:483)
    const direct = await new TextLayoutEngine(
      shaper,
      fontRegistry.defaultFontPath(),
      fontRegistry,
    ).layout(text, box, style);

    // القناة نداء مجرد — لا دمج خفي: نفس JSON بالبت
    expect(JSON.stringify(viaChannel.layout)).toBe(JSON.stringify(direct));

    // الفرع (ب): box أصل {0,0} وpadding = style.padding ?? الصفرية (C06-§1.2)
    expect(viaChannel.box).toEqual({ x: 0, y: 0, w: box.w, h: box.h });
    expect(viaChannel.padding).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(viaChannel.engineVersion).toBe(ENGINE_VERSION);
    expect(viaChannel.source!.original).toBe(text);

    // الحتمية: نداءان متتاليان ⇒ JSON متطابق بالبت (نمط الكوربوس d1==d2)
    const again = await computeTextLayout(deps, { text, style, box });
    expect(JSON.stringify(again)).toBe(JSON.stringify(viaChannel));
  });

  it('نص فارغ ⇒ LAYOUT_EMPTY مصنّفاً (لا خطأ مقذوفاً — NEW-03-02)', async () => {
    const ctx = makeContext();
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const deps: TextLayoutDeps = { projects: ctx.projects, shaper, fontRegistry };

    const res = await computeTextLayout(deps, { text: '', style: {}, box: { w: 100, h: 50 } });

    // ناتج معلن لا «نجاح صامت»: {kind:'empty', fontSize} كما هو (لا autofit)
    expect(res.layout.kind).toBe('empty');
    if (res.layout.kind === 'empty') {
      expect(res.layout.fontSize).toBe(DEFAULT_TYPESET_STYLE.fontSize);
    }
    // unwrapOk يرفضه بصوت LAYOUT_EMPTY — نمط المحرك حرفياً
    expect(() => unwrapOk(res.layout)).toThrow('LAYOUT_EMPTY');
    // الرد يبقى بعقد C06: المفاتيح الخمسة وengineVersion حاضران
    expect(Object.keys(res).sort()).toEqual(['box', 'engineVersion', 'layout', 'padding', 'source']);
    expect(res.engineVersion).toBe(ENGINE_VERSION);
  });

  it('صناديق غير موجبة ⇒ LAYOUT_INVALID بمشكلات BOX_NON_POSITIVE مصنّفة (NEW-03-01)', async () => {
    const ctx = makeContext();
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const deps: TextLayoutDeps = { projects: ctx.projects, shaper, fontRegistry };

    const res = await computeTextLayout(deps, { text: 'نص قصير', style: {}, box: { w: 0, h: -5 } });

    // رفض مصنّف بكود ValidationIssue لا «نجاح منحرف»
    expect(res.layout.kind).toBe('invalid');
    if (res.layout.kind !== 'invalid') throw new Error('unreachable');
    const codes = res.layout.issues.map((i) => i.code);
    expect(codes).toContain('BOX_NON_POSITIVE');
    expect(
      res.layout.issues.filter((i) => i.code === 'BOX_NON_POSITIVE').map((i) => i.field).sort(),
    ).toEqual(['h', 'w']);
    // unwrapOk يرفضه بصوت LAYOUT_INVALID — نمط المحرك حرفياً
    expect(() => unwrapOk(res.layout)).toThrow('LAYOUT_INVALID');
    expect(res.engineVersion).toBe(ENGINE_VERSION);
  });

  // ════ P16-CP1 (جولة الجراحة) — إغلاق البند الحاجز F03-a: حارس المدخل —
  // كانت ثلاث مواضع ترمي TypeError خاماً على طلبات فاسدة البنية
  // (computeTextLayout.ts:123 'in' على غير كائن · :205 صدى box بعد نجاح التصنيف ·
  // validation.ts:111 على box=null) — الآن رد invalid مصنَّف بنمط TEXT_NOT_STRING/البوابات القائمة.
  it('P16-CP1 (F03-a) — طلب غير كائني/box معدوم ⇒ invalid مصنَّف لا TypeError خام (NFR-T4-004)', async () => {
    const ctx = makeContext();
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const deps: TextLayoutDeps = { projects: ctx.projects, shaper, fontRegistry };

    // (ء) طلب غير كائني (null/سلسلة/رقم/مصفوفة) — كان 'blockId' in req يرمي خاماً:
    for (const bad of [null, 'طلب', 42, []] as unknown as TextLayoutRequest[]) {
      const res = await computeTextLayout(deps, bad);
      expect(res.layout.kind).toBe('invalid');
      if (res.layout.kind !== 'invalid') throw new Error('unreachable');
      // نمط TEXT_NOT_STRING القائم: الطلب لا يحمل نصاً أصلاً ⇒ source=null (عقد ipc.ts:180)
      expect(res.layout.issues.map((i) => i.code)).toContain('TEXT_NOT_STRING');
      expect(res.source).toBeNull();
      expect(res.engineVersion).toBe(ENGINE_VERSION);
      expect(() => unwrapOk(res.layout)).toThrow('LAYOUT_INVALID');
    }

    // (ب) req={} — كان المحرك يصنَّف TEXT_NOT_STRING ثم ينهار صدى الرد req.box.w:
    const resEmpty = await computeTextLayout(deps, {} as unknown as TextLayoutRequest);
    expect(resEmpty.layout.kind).toBe('invalid');
    const issE = resEmpty.layout.kind === 'invalid' ? resEmpty.layout.issues : [];
    expect(issE[0]!.code).toBe('BOX_NOT_FINITE'); // حماية الصدى والمحرك معاً بحارس واحد
    expect(resEmpty.source).toBeNull();

    // (ج) box=null مع نص صالح — كان validateTextBox يقرأ box[field] على null فيرمي خاماً (validation.ts:111):
    const resBox = await computeTextLayout(deps, { text: 'نص صالح', style: {}, box: null } as unknown as TextLayoutRequest);
    expect(resBox.layout.kind).toBe('invalid');
    const issB = resBox.layout.kind === 'invalid' ? resBox.layout.issues : [];
    expect(issB[0]!.code).toBe('BOX_NOT_FINITE');
    expect(issB[0]!.field).toBe('box');
    expect(resBox.source).toBeNull(); // النص صالح لكن الرفض مصنَّف — لا نجاح منحرف
    expect(resBox.engineVersion).toBe(ENGINE_VERSION);
  });

  // ════ P21 (NEW-16-F05-01 جزء 3) — كاشف الصيد: الذيل النسبي للحلّال الموحد ════
  // تجربة الصيد الحية F05 أثبتت أن طفرة الذيل النسبي {40,40,40%w,20%h}⇒{48,52,35%w,18%h}
  // تعبر البوابات 6/6 واختبار القناة 4/4 — هذا التوكيد الثلاثي الأسطر يكسرها حرفياً:
  // كتلة بلا region وبلا layer.bbox تبلغ الذيل النسبي وحده (resolveTextBox:
  // region?.bbox ?? layer?.bbox ?? {x:40,y:40,w:page.width*0.4,h:page.height*0.2}).
  it('P21 (F05-كاشف) — بلا region وبلا layer.bbox ⇒ الذيل النسبي بالبت {40,40,40%w,20%h} (صفحة 600×900 ⇒ {40,40,240,180})', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const deps: TextLayoutDeps = { projects: ctx.projects, shaper, fontRegistry };

    const { db } = ctx.projects.openProject(meta.id);
    const page1 = ctx.projects.listPages(db, chapterId)[0]!;
    expect(page1.width).toBe(600);
    expect(page1.height).toBe(900);
    const layerId = `${page1.id}:txt:f05`;
    const blockId = `tb:${layerId}`;
    try {
      ctx.projects.upsertLayer(db, {
        id: layerId,
        pageId: page1.id,
        kind: 'text',
        name: 'بلا صندوق',
        order: 10,
        visible: true,
        opacity: 1,
        origin: 'user',
        bbox: null, // لا layer.bbox — الحلّال يبلغ الذيل النسبي حصراً
      });
      ctx.projects.upsertTextBlock(db, {
        id: blockId,
        layerId,
        regionId: null, // لا region كذلك
        text: 'نص كاشف الذيل النسبي',
        style: { ...DEFAULT_TEXT_STYLE, fontSize: 22 },
        renderedAt: null,
      });
    } finally {
      db.close();
    }

    const res = await computeTextLayout(deps, { projectId: meta.id, pageId: page1.id, blockId });

    // الكاشف الحرفي: أي انزياح في ثوابت الذيل (مثل {48,52,35%w,18%h}) ينكسر هنا
    expect(res.box).toEqual({ x: 40, y: 40, w: 240, h: 180 });
    expect(res.source?.logical).toBe('نص كاشف الذيل النسبي'); // النص صالح — الحكم على box فقط
  });
});
