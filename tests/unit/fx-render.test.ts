// fx-render — بطارية قناة fx:v1 على محرك حقيقي (P17-R1 · FR-T4-014 · قرار D3)
// ─────────────────────────────────────────────────────────────────────────────
// المعالج computeEffectsRender يُستدعى مباشرة (دالة نقية بنمط engineDispatch —
// لا ipcMain محاكى: استيراد ipc.ts يجرّ electron كأثر جانبي هش — C06-§6) فوق
// ShapingService+FontRegistry حقيقيين بنمط l2-effects-render.test.ts:73-80.
//
// الفرع (ب) وحده هنا (التنضيد الحر): projects لا يُمسّ إطلاقاً في هذا الفرع
// (الاتحاد يُحل داخل computeTextLayout بذات الفرع) فنمرر كائناً مُلبَّداً —
// حالات الفرع (أ) الحقيقية فوق قاعدة بيانات فعلية في
// tests/integration/fx-render-block.test.ts (نمط text-layout-channel.test.ts).
//
// البراهين: عقد FxRenderResponse كاملاً (fxVersion='fx:v1' · engineVersion ·
// neutral ⇔ لا كومة قابلة للرسم · png بسحر PNG · svg تشخيصي) + بوابة الكومة
// المصنّفة (EFFECTS_*) بلا رمي (NFR-T4-004) + كاش LRU (قرار D6: إصابة/سقف).
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import type { ProjectService } from '@main/services/projects/projectService';
import {
  computeEffectsRender,
  fxCacheStats,
  FX_VERSION,
  type FxRenderDeps,
} from '@main/services/typesetting/computeEffectsRender';
import type { FxRenderRequest } from '@shared/contracts/ipc';
import { ENGINE_VERSION, type TypesetStyle } from '@shared/typesetting/model';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';

// نمط l2-effects-render.test.ts:27 — الخط الحقيقي الذي تحمله اختبارات المستودع
const NASKH = join(process.cwd(), 'resources', 'fonts', 'NotoNaskhArabic-VF.ttf');
const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

/** نص A07 القانوني (24 غليفاً — 22 قابلة للرسم) */
const TEXT = 'سَلَامٌ يَا صَدِيقِي';
const STYLE: Partial<TypesetStyle> & { effects?: unknown } = {
  fontSize: 28, lineHeight: 1.6, align: 'center', direction: 'rtl',
};
const BOX = { w: 400, h: 80 };

const OUTLINE_FX: TextEffect = { kind: 'outline', color: '#ffffff', widthPx: 3 };
const SHADOW_FX: TextEffect = { kind: 'shadow', color: '#00000066', offsetX: 3, offsetY: 4, blurPx: 6 };
const GLOW_FX: TextEffect = { kind: 'glow', color: '#ffe082', blurPx: 6 };
const GRADIENT_FX: TextEffect = { kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 };
const HOLLOW_FX: TextEffect = { kind: 'hollow', color: '#111111', widthPx: 4 };
const STACK_ALL5: TextEffectStack = {
  effects: [
    { kind: 'shadow', color: '#22222266', offsetX: 4, offsetY: 5, blurPx: 8 },
    { kind: 'glow', color: '#ffe082', blurPx: 6 },
    OUTLINE_FX,
    GRADIENT_FX,
    { kind: 'hollow', color: '#111111', widthPx: 1.5 },
  ],
  rotationDeg: 8,
  scale: 1.06,
};

/** محرك واحد مشترك للبطارية (تنضيد حتمي — A07): مذكرة وعد — نداءان متزامنان
 *  لا ينشئان نسختين من الخط في WASM (نمط ipc.ts:174 P09-A09 D2). */
let cached: Promise<FxRenderDeps> | null = null;
function mk(): Promise<FxRenderDeps> {
  cached ??= (async () => {
    const shaper = await ShapingService.create(NASKH);
    return {
      shaper,
      fontRegistry: FontRegistry.create(FONTS_DIR),
      // الفرع (ب) لا يقرأ projects إطلاقاً — مُلبَّد عمداً (التعليق أعلى الملف)
      projects: {} as unknown as ProjectService,
    };
  })();
  return cached;
}

const isPng = (png: Uint8Array): boolean =>
  png.length > 0 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47;

describe('fx:v1 — computeEffectsRender (المعالج مباشرة، محرك حقيقي Naskh/HarfBuzz)', () => {
  it('الأنواع الخمسة منفردة: outline/shadow/glow/gradient/hollow — كلها ok بصفر مشكلات وسحر PNG', async () => {
    const { shaper, fontRegistry, projects } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    for (const e of [OUTLINE_FX, SHADOW_FX, GLOW_FX, GRADIENT_FX, HOLLOW_FX]) {
      const res = await computeEffectsRender(deps, {
        text: TEXT, style: { ...STYLE, effects: { effects: [e], rotationDeg: 0, scale: 1 } }, box: BOX,
      });
      expect(res.ok, e.kind).toBe(true);
      expect(res.neutral, e.kind).toBe(false);
      expect(res.issues, e.kind).toEqual([]);
      expect(isPng(res.png), e.kind).toBe(true);
      expect(res.svg.startsWith('<svg'), e.kind).toBe(true);
    }
  }, 120000);

  it('كومة تحويل-فقط (دوران+تحجيم): تعبئة احتياطية إلزامية — ok وليست محايدة (F04-ح1/G10)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT,
      style: { ...STYLE, effects: { effects: [], rotationDeg: 15, scale: 1.25 } },
      box: BOX,
    });
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(false); // الدوران وحده يرسم (لا إسقاط صامت)
    expect(isPng(res.png)).toBe(true);
    expect(res.svg).toContain('rotate(');
    expect(res.svg).toContain('scale(1.25)');
  }, 120000);

  it('كومة شفافية-فقط: opacity=0.5 تصل سمة <g> الجذري — ok وليست محايدة (S4)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT,
      style: { ...STYLE, effects: { effects: [], rotationDeg: 0, scale: 1, opacity: 0.5 } },
      box: BOX,
    });
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(false);
    expect(res.svg).toContain('<g opacity="0.5">');
    expect(isPng(res.png)).toBe(true);
  }, 120000);

  it('تدرج+تفريغ معاً: التدرج تعبئةً تحت حدّ التفريغ (S3) — ok وبنية مضاعفة', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT,
      style: { ...STYLE, effects: { effects: [GRADIENT_FX, HOLLOW_FX], rotationDeg: 0, scale: 1 } },
      box: BOX,
    });
    expect(res.ok).toBe(true);
    expect(res.svg).toContain('gradientUnits="userSpaceOnUse"');
    expect(res.svg.indexOf('fill="url(#zgrad-0)"')).toBeLessThan(res.svg.indexOf('fill="none"'));
    expect(isPng(res.png)).toBe(true);
  }, 120000);

  it('الكومة المرجعية الخمسة+تدرج (دوران 8° + تحجيم 1.06): ok وبنية الخمس طبقات', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT, style: { ...STYLE, effects: STACK_ALL5 }, box: BOX,
    });
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(false);
    expect(res.svg).toContain('filter="url(#zshadow)"');
    expect(res.svg).toContain('filter="url(#zglow)"');
    expect(res.svg).toContain('paint-order="stroke fill"');
    expect(res.svg).toContain('fill="url(#zgrad-0)"');
    expect(res.svg).toContain('fill="none"');
    expect(res.svg).not.toContain('<text'); // اتحاد التشكيل العربي بين الطبقات — بنيوياً
    expect(isPng(res.png)).toBe(true);
  }, 120000);

  it('كومة فارغة (EMPTY) ⇒ محايد: ok=true · png فارغة · svg=\'\' — الجسر يتخطى (D3)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT, style: { ...STYLE, effects: { effects: [], rotationDeg: 0, scale: 1 } }, box: BOX,
    });
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(true);
    expect(res.png.length).toBe(0);
    expect(res.svg).toBe('');
    expect(res.issues).toEqual([]);
    // width/height/box تبقى معبأة (عقد D3) — أبعاد الصندوق المحلول
    expect(res.width).toBe(BOX.w);
    expect(res.height).toBe(BOX.h);
    expect(res.box).toEqual({ x: 0, y: 0, w: BOX.w, h: BOX.h });
  }, 120000);

  it('كومة غائبة (بلا style أصلاً) ⇒ محايد — غياب الكومة ليس خطأ (قبل البوابة)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, { text: TEXT, style: undefined, box: BOX });
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(true);
    expect(res.png.length).toBe(0);
    expect(res.issues).toEqual([]);
  }, 120000);

  it('نص فارغ ⇒ محايد (kind:empty — لا غليفات فلا معنى لرسم كومة فوق فراغ)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: '', style: { ...STYLE, effects: { effects: [OUTLINE_FX], rotationDeg: 0, scale: 1 } }, box: BOX,
    });
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(true);
    expect(res.png.length).toBe(0);
    expect(res.svg).toBe('');
  }, 120000);

  it('نوع مجهول في الكومة ⇒ فشل مصنّف EFFECTS_KIND_UNKNOWN — لا رمي ولا رسم صامت', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT,
      style: { ...STYLE, effects: { effects: [{ kind: 'bogus' as never, color: '#fff' }], rotationDeg: 0, scale: 1 } },
      box: BOX,
    });
    expect(res.ok).toBe(false);
    expect(res.neutral).toBe(false);
    expect(res.issues.map((i) => i.code)).toContain('EFFECTS_KIND_UNKNOWN');
    expect(res.png.length).toBe(0);
    expect(res.svg).toBe('');
  }, 120000);

  it('حقل غير منتهٍ (blurPx=NaN) ⇒ فشل مصنّف EFFECTS_FIELD_NOT_FINITE بالحقل', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT,
      style: {
        ...STYLE,
        effects: { effects: [{ kind: 'shadow', color: '#00000099', offsetX: 3, offsetY: 4, blurPx: Number.NaN }], rotationDeg: 0, scale: 1 },
      },
      box: BOX,
    });
    expect(res.ok).toBe(false);
    const issue = res.issues.find((i) => i.code === 'EFFECTS_FIELD_NOT_FINITE')!;
    expect(issue.field).toContain('blurPx');
    expect(res.png.length).toBe(0);
  }, 120000);

  it('لون غير صالح ⇒ فشل مصنّف EFFECTS_COLOR_INVALID (hex حصراً)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT,
      style: { ...STYLE, effects: { effects: [{ kind: 'outline', color: 'red', widthPx: 3 }], rotationDeg: 0, scale: 1 } },
      box: BOX,
    });
    expect(res.ok).toBe(false);
    expect(res.issues.map((i) => i.code)).toContain('EFFECTS_COLOR_INVALID');
  }, 120000);

  it('effects ليست مصفوفة ⇒ فشل مصنّف EFFECTS_STACK_NOT_ARRAY', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT, style: { ...STYLE, effects: 'nope' }, box: BOX,
    });
    expect(res.ok).toBe(false);
    expect(res.issues.map((i) => i.code)).toContain('EFFECTS_STACK_NOT_ARRAY');
    expect(res.issues[0]!.field).toBe('effects');
  }, 120000);

  it('طلب غير كائني (null/سلسلة/رقم/مصفوفة) ⇒ فشل مصنّف FX_REQUEST_INVALID لا TypeError خام (P16-CP1 F03-a)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    for (const bad of [null, 'طلب', 42, []] as unknown as FxRenderRequest[]) {
      const res = await computeEffectsRender(deps, bad);
      expect(res.ok).toBe(false);
      expect(res.issues).toEqual([{ code: 'FX_REQUEST_INVALID', field: 'request' }]);
      expect(res.fxVersion).toBe(FX_VERSION);
      expect(res.png.length).toBe(0);
      expect(res.box).toEqual({ x: 0, y: 0, w: 0, h: 0 });
    }
  }, 120000);

  it('box معدوم ⇒ فشل مصنّف BOX_NOT_FINITE (حارس صدى الرد — حماية computeTextLayout نفسها)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT, style: { ...STYLE, effects: { effects: [OUTLINE_FX], rotationDeg: 0, scale: 1 } }, box: null,
    } as unknown as FxRenderRequest);
    expect(res.ok).toBe(false);
    expect(res.issues.map((i) => i.code)).toContain('BOX_NOT_FINITE');
    expect(res.issues[0]!.field).toBe('box');
  }, 120000);

  it('نص غير نصي (42 عبر IPC فوضوي) ⇒ فشل مصنّف TEXT_NOT_STRING من المحرك — لا TypeError خام', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: 42 as unknown as string, style: { ...STYLE, effects: { effects: [OUTLINE_FX], rotationDeg: 0, scale: 1 } }, box: BOX,
    });
    expect(res.ok).toBe(false);
    expect(res.issues.map((i) => i.code)).toContain('TEXT_NOT_STRING');
    expect(res.issues[0]!.field).toBe('text');
    expect(res.png.length).toBe(0);
    expect(res.svg).toBe('');
  }, 120000);

  it('نص مختلط عربي+CJK يرسم عبر سلسلة الاحتياط (SC) — ok وبلا توفو في الرد', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: 'مرحبا CJK 世界 123',
      style: { fontSize: 24, lineHeight: 1.5, align: 'center', direction: 'rtl', effects: { effects: [OUTLINE_FX], rotationDeg: 0, scale: 1 } },
      box: { w: 360, h: 90 },
    });
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(false);
    expect(isPng(res.png)).toBe(true);
    // غليفات حقيقية (لا توفو-فقط): مسارات في الـsvg والغليفات عبر سلسلة الاحتياط
    // (الهان/كانا سقطت على NotoSansSC — stage4-1.5.0) — الرسم فوق مساراتها.
    expect((res.svg.match(/<path\b/g) ?? []).length).toBeGreaterThan(0);
  }, 120000);

  it('عقد الرد الكامل: المفاتيح العشرة + fxVersion=\'fx:v1\' + engineVersion بالمستوى الأعلى', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT, style: { ...STYLE, effects: { effects: [OUTLINE_FX], rotationDeg: 0, scale: 1 } }, box: BOX,
    });
    expect(Object.keys(res).sort()).toEqual(
      ['box', 'engineVersion', 'fxVersion', 'height', 'issues', 'neutral', 'ok', 'png', 'svg', 'width'],
    );
    expect(res.fxVersion).toBe('fx:v1');
    expect(res.engineVersion).toBe(ENGINE_VERSION);
    expect(res.engineVersion).toBe('stage4-1.6.0');
    // الفرع (ب): box أصل {0,0} (صدى أبعاد الطلب) وأبعاد القماش == w/h
    expect(res.box).toEqual({ x: 0, y: 0, w: BOX.w, h: BOX.h });
    expect(res.width).toBe(BOX.w);
    expect(res.height).toBe(BOX.h);
  }, 120000);

  it('png حقيقية: سحر PNG (89 50 4E 47) وطول > 0 وsvg يبدأ بـ<svg — قفل الشكل الخام', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const res = await computeEffectsRender(deps, {
      text: TEXT, style: { ...STYLE, effects: { effects: [SHADOW_FX], rotationDeg: 0, scale: 1 } }, box: BOX,
    });
    expect(res.png.length).toBeGreaterThan(0);
    expect([res.png[0], res.png[1], res.png[2], res.png[3]]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(res.svg.startsWith('<svg')).toBe(true);
    // القماش 400×80: PNG خام بلا تكثيف خارجي — الحجم معقول (< 1MB هنا)
    expect(res.png.length).toBeLessThan(1_000_000);
  }, 120000);

  it('fillColor يصل التعبئة الاحتياطية (#e91e63 بدل #111111 الافتراضي — A01 §7.3)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const req = (fillColor?: string): FxRenderRequest => ({
      text: TEXT, style: { ...STYLE, effects: { effects: [SHADOW_FX], rotationDeg: 0, scale: 1 } }, box: BOX,
      ...(fillColor ? { fillColor } : {}),
    });
    const byDefault = await computeEffectsRender(deps, req());
    expect(byDefault.svg).toContain('fill="#111111"');
    const withPink = await computeEffectsRender(deps, req('#e91e63'));
    expect(withPink.svg).toContain('fill="#e91e63"');
    expect(withPink.svg).not.toContain('fill="#111111"');
  }, 120000);

  it('الكاش (قرار D6): الطلب المتطابق ثانياً ⇒ إصابة (hits تزداد) وبايتات png متطابقة', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    // نص فريد لهذا الاختبار — لا مشاركة مفتاح مع بقية البطارية
    const req: FxRenderRequest = {
      text: 'نص حصري لاختبار الكاش في قناة fx',
      style: { ...STYLE, effects: { effects: [OUTLINE_FX], rotationDeg: 0, scale: 1 } },
      box: { w: 300, h: 90 },
    };
    const before = fxCacheStats();
    const first = await computeEffectsRender(deps, req);
    expect(fxCacheStats().misses).toBe(before.misses + 1);
    const second = await computeEffectsRender(deps, req);
    expect(fxCacheStats().hits).toBe(before.hits + 1);
    // الرد المخزَّن كامل: نفس png بالبايتات ونفس svg
    expect(Buffer.from(second.png).equals(Buffer.from(first.png))).toBe(true);
    expect(second.svg).toBe(first.svg);
    expect(second.fxVersion).toBe(FX_VERSION);
  }, 120000);

  it('الكاش (قرار D6): سقف 32 — الإدخال الثالث والثلاثون يُبعد الأقدم (LRU)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const stats0 = fxCacheStats();
    expect(stats0.cap).toBe(32);
    // 40 طلباً متمايزاً (نص متمايز لكل نداء) — يتجاوز السقف قطعاً
    for (let i = 0; i < 40; i++) {
      const res = await computeEffectsRender(deps, {
        text: `طرد كاش رقم ${i}`,
        style: { ...STYLE, effects: { effects: [OUTLINE_FX], rotationDeg: 0, scale: 1 } },
        box: { w: 200, h: 60 },
      });
      expect(res.ok).toBe(true);
    }
    const after = fxCacheStats();
    expect(after.size).toBeLessThanOrEqual(32);
    expect(after.size).toBe(32);
  }, 120000);

  it('الحتمية عبر النداءين: ردّان متطابقان JSON-سكّياً عدا البايتات المشتركة (NFR-T4-001)', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const req: FxRenderRequest = {
      text: 'حتمية قناة fx عبر نداءين',
      style: { ...STYLE, effects: { effects: [SHADOW_FX, OUTLINE_FX], rotationDeg: 0, scale: 1 } },
      box: { w: 320, h: 70 },
    };
    const a = await computeEffectsRender(deps, req);
    const b = await computeEffectsRender(deps, req); // إصابة كاش — نفس الكائن حرفياً
    expect(b).toBe(a);
  }, 120000);
});
