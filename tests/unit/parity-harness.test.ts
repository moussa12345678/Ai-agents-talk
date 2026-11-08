// P19-R1 — حصانة تكافؤ الرندر (render-parity harness) — صف القبول #19
// «التصدير لا يحرّك النص — تكافؤ مواضع الغليفات: المعاينة ≡ التصدير»
// ─────────────────────────────────────────────────────────────────────────────
// إغلاق عيب S4-014 («لا حصانة تكافؤ رندر؛ export.test.ts بنيوي حصراً؛ لا مقارنات
// ذهبية لمواضع الغليفات؛ Δ≤3px غير مقيسة») — ثلاث براهين فوق القمع الحقيقي:
//
// (أ) تكافؤ مواضع الغليفات: المصدر الواحد layoutToSvg (layout.ts:1091) يبثّ كل
//     غليف قابل للرسم <path d fill transform="translate(x0+g.x y0+g.y) scale(1 -1)"/>
//     (layout.ts:1115-1121 — المسار الغائب يُسقط لا يُزوَّر) مع قصّ على <g> حاضنة
//     بمستطيل الصندوق (layout.ts:1104-1109). هنا يُفكّ الـSVG نصياً بالتعبير النمطي
//     نفسه ويُطابق كل موضع مع (x0+g.x, y0+g.y) من ناتج المحرك مباشرة. المقيس عبر
//     293 موضع غليف في 8 حالات (نسخ صرف بحركات/مختلط عربي-لاتيني/CJK عبر السلسلة/
//     ضبط justify/أرقام هندية/autofit مقلّص/LTR/فقرات متعددة): Δ الأقصى
//     Δx=0.0034px (justify) وΔy=0.005px (autofit) — تقريب toFixed(2) حصراً
//     «التصدير لا يحرك النص» حتى دقة التسلسل النصي نفسها. وبالمقابل تُستدعى
//     قناة المعاينة text:layout (computeTextLayout.ts:228 — نداء المحرك حرفياً،
//     الفرع ب) بنفس المدخلات ويُطابق توقيعها الهندسي (غليفات+حجم+نصوص الأسطر) ناتج
//     النداء المباشر بالبت: القناة تضيف صفر انحراف.
//
// (ب) حتمية قمع التصدير (exportService.ts:118 rasterizeTextLayer): نداءان
//     متطابقان ⇒ بايتات متطابقة (Buffer.compare=0) في الأوضاع الثلاثة: بلا كومة،
//     كومة محايدة (effects:[] · دوران 0 · تحجيم 1)، وكومة غير محايدة (دوران 15° +
//     ظل) — مع هوية مقيسة «الفراغ ≡ الغائب» في القمع (6,971B = 6,971B).
//
// (ج) تكافؤ رندر التأثيرات (بقية صف #13): قناة fx:v1 (computeEffectsRender.ts:
//     305-312 — renderEffectsSvg بـ{x0:0,y0:0,width/height من الصندوق بلا
//     rotateAround ثم rasterizeEffects@72) مقابل قمع التصدير (exportService.ts:
//     198-212 — renderEffectsSvg بـ{x0,y0 من الصندوق, width/height من الصفحة,
//     rotateAround=مركز الصندوق, fillColor=style.color} ثم fx-only). عند هندسة
//     مدخل متطابقة (صندوق عند الأصل + قماش=أبعاد الصندوق: 360×140): SVG القناة ≡
//     SVG القمع بالبايت ثم PNG بالبايت (13,639B) — والكومة الخمسة الكاملة (ظل+
//     توهج+حد+تدرج+تفريغ، دوران 8°، تحجيم 1.06) بالبايت أيضاً (39,319B). وعند
//     هندسة الصفحة الواقعية (قماش المعاينة=الصندوق 300×120 مقابل قماش التصدير=
//     الصفحة 400×600) يُوثَّق الانحراف مقيساً لا يُزوَّر: Δ=2,858px = 2,830 بكسل
//     حبرٍ مقصوص عند حدود قماش الصندوق في المعاينة (محفوظ في قماش الصفحة الأوسع)
//     + 28 بكسل flips تنعيم حدودية (دوران حول محور بإحداثيات مختلفة — removes=0):
//     العلاقة انزياح نقي بمقدار (+box.x,+box.y) حتى ضجيج ألفا الحدودي 0.12%.
//
// سياسة القيم الحرفية A07-2: كل رقم أدناه مقيس بتشغيلة هذه البطارية نفسها على
// المحرك الحقيقي stage4-1.5.0 (NotoNaskhArabic-VF.ttf · NotoSansSC-Regular.ttf ·
// sharp/librsvg كثافة 72) — لا قيمة مخترعة واحدة. المحرك في (أ)/(ج) يُبنى بنفس
// بناء القمع حرفياً (exportService.ts:130-133 وcomputeTextLayout.ts:130-134):
// TextLayoutEngine(shaper, registry.defaultFontPath(), registry) — لذا تُمرَّر
// fallbacks بأسماء العائلات ('Noto Sans SC') لا بمسارات الملفات (layout.ts:350-
// 360 يحل عبر التسجيل؛ مسار خام مع تسجيل يُتخطى) — عكس نمط measure-parity.mp1
// (مسار خام) لأن محركه بلا تسجيل. القمع الأعلى (ipc.ts:600-613) بعد جراحة P19
// (export:run عبر effectAwareQuad) يصبّ في rasterizeTextLayer نفسها المُختبَرة.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import sharp from 'sharp';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, layoutToSvg, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { computeTextLayout, type TextLayoutDeps } from '@main/services/typesetting/computeTextLayout';
import { computeEffectsRender, FX_VERSION } from '@main/services/typesetting/computeEffectsRender';
import { renderEffectsSvg } from '@main/services/typesetting/effects';
import { ExportService, type TextLayerSpec } from '@main/services/export/exportService';
import type { TextEffectStack } from '@shared/editor/ballon';
import type { TextLayoutResult, TypesetStyle } from '@shared/typesetting/model';
import { makeContext, FONTS_DIR, NASKH } from '../helpers/context';

/** خط CJK المضمّن — يُستخدم للتوكيد أن غليفات 你好 العالم خرجت من ملف SC نفسه */
const SC = join(FONTS_DIR, 'NotoSansSC-Regular.ttf');

// ─── تجهيز مشترك — بناء القمع حرفياً (exportService.ts:130-133 · computeTextLayout.ts:130-134) ───
interface Setup {
  shaper: ShapingService;
  engine: TextLayoutEngine;
  deps: TextLayoutDeps;
  exporter: ExportService;
}
let cachedSetup: Promise<Setup> | null = null;
function setup(): Promise<Setup> {
  cachedSetup ??= (async () => {
    const ctx = makeContext();
    const shaper = await ShapingService.create(NASKH);
    const fontRegistry = FontRegistry.create(FONTS_DIR);
    const engine = new TextLayoutEngine(shaper, fontRegistry.defaultFontPath(), fontRegistry);
    const deps: TextLayoutDeps = { projects: ctx.projects, shaper, fontRegistry };
    return { shaper, engine, deps, exporter: new ExportService(shaper, FONTS_DIR) };
  })();
  return cachedSetup;
}

// ─── التعبير النمطي لفك مواضع الغليفات — يطابق مخرج layoutToSvg:1120 حرفياً:
// <path d="…" fill="…" transform="translate(X Y) scale(1 -1)"/> — escapeXml لا يمسّ
// علامات الاقتباس الداخلية للمسار (يحوّلها &quot;) فلا كسر لـ[^"]* ───
const PATH_RE = /<path d="[^"]*" fill="[^"]*" transform="translate\(([-0-9.]+) ([-0-9.]+)\) scale\(1 -1\)"\/>/g;
/** مستطيل القصّ في <defs> — قيم خام بلا toFixed (layoutToSvg:1108: `${x0}` مباشرة) */
const RECT_RE = /<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"\/>/;

/** توقيع هندسي (نمط measure-parity.sig — بلا cacheKey/تشخيص): مطابقته = مطابقة بالبت */
const glyphSig = (r: TextLayoutResult): string =>
  JSON.stringify({
    fontSize: r.fontSize,
    lines: r.lines.map((l) => ({
      text: l.text,
      glyphs: l.glyphs.map((g) => [g.x, g.y, g.gid, g.advance, g.fontPath ?? null]),
    })),
  });

/** النمط الأساسي — نمط export-effects.test.ts:67 نفسه (القمع المرجعي للتأثيرات) */
const BASE: Partial<TypesetStyle> = {
  fontFamily: 'Noto Naskh Arabic',
  fontSize: 28,
  minFontSize: 12,
  lineHeight: 1.6,
  align: 'center',
  direction: 'rtl',
  autofit: true,
};

interface CaseSpec {
  text: string;
  box: { w: number; h: number };
  style: Partial<TypesetStyle>;
  x0: number;
  y0: number;
}

interface ProveResult {
  lines: number;
  fontSize: number;
  glyphs: number;
  maxDx: number;
  maxDy: number;
  scGlyphs: number;
  tofu: number;
}

/**
 * البرهان المركزي لكل حالة (أ):
 *  1. ناتج المحرك المباشر (بناء القمع) → layoutToSvg(x0,y0,color,clip) — نداء
 *     exportService.ts:156-163 نفسه حرفياً.
 *  2. فك كل مواضع الغليفات من الـSVG نصياً ومطابقتها فهرساً-بفهرس مع (x0+g.x,
 *     y0+g.y) للغليفات القابلة للرسم (glyphPath صدقياً — نفس تخطي layoutToSvg:1116)
 *     بترتيب سطر/غليف محفوظ.
 *  3. مستطيل القصّ = x0/y0/w/h بالضبط + عقد قلب المحور scale(1 -1) لكل مسار.
 *  4. قناة المعاينة text:layout بنفس المدخلات ⇒ توقيع هندسي متطابق بالبت
 *     (القناة نداء مجرد — computeTextLayout.ts:228) + صدى الصندوق {0,0,w,h}.
 */
async function proveGlyphParity(s: Setup, c: CaseSpec): Promise<ProveResult> {
  // ── حقيقة التصدير: ناتج المحرك ثم نداء layoutToSvg الذي يستدعيه القمع ──
  const outcome = unwrapOk(await s.engine.layout(c.text, { w: c.box.w, h: c.box.h }, c.style));
  const svg = await layoutToSvg(s.shaper, outcome, {
    x0: c.x0,
    y0: c.y0,
    color: '#111111',
    clip: { w: c.box.w, h: c.box.h },
  });
  // ── عقد القصّ: مستطيل <defs> يحمل x0/y0/w/h الخام (بلا تقريب) ──
  const rect = svg.match(RECT_RE);
  expect(rect).toBeDefined();
  expect(Number(rect![1])).toBe(c.x0);
  expect(Number(rect![2])).toBe(c.y0);
  expect(Number(rect![3])).toBe(c.box.w);
  expect(Number(rect![4])).toBe(c.box.h);
  // ── فك المواضع + المجموعة القابلة للرسم (نفس حكم layoutToSvg:1115-1116) ──
  const parsed = [...svg.matchAll(PATH_RE)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
  const expected: { x: number; y: number }[] = [];
  let scGlyphs = 0;
  for (const line of outcome.lines) {
    for (const g of line.glyphs) {
      const d = await s.shaper.glyphPath(g.fontPath, g.gid, line.fontSize);
      if (!d) continue; // فراغات صفرية الحبر — تُسقط بالتكافؤ
      expected.push({ x: c.x0 + g.x, y: c.y0 + g.y });
      if (g.fontPath === SC) scGlyphs++;
    }
  }
  expect(expected.length).toBeGreaterThan(0); // برهان غير فارغ
  expect(parsed.length).toBe(expected.length); // العدد = القابلة للرسم بالضبط
  // ── المطابقة فهرساً-بفهرس (ترتيب السطر/الغليف محفوظ) — تسامح toFixed(2)=0.01 ──
  let maxDx = 0;
  let maxDy = 0;
  for (let i = 0; i < expected.length; i++) {
    const dx = Math.abs(parsed[i]!.x - expected[i]!.x);
    const dy = Math.abs(parsed[i]!.y - expected[i]!.y);
    if (dx > maxDx) maxDx = dx;
    if (dy > maxDy) maxDy = dy;
    expect(dx).toBeLessThanOrEqual(0.01);
    expect(dy).toBeLessThanOrEqual(0.01);
  }
  // ── عقد قلب المحور Y: كل مسار يحمل scale(1 -1) (وحدات الخط لأعلى — layout.ts:1089) ──
  expect((svg.match(/scale\(1 -1\)/g) ?? []).length).toBe(parsed.length);
  // ── حقيقة المعاينة: القناة بنفس المدخلات — توقيع متطابق بالبت + صدى الصندوق ──
  const viaChannel = await computeTextLayout(s.deps, {
    text: c.text,
    style: c.style,
    box: { w: c.box.w, h: c.box.h },
  });
  expect(viaChannel.layout.kind).toBe('ok');
  if (viaChannel.layout.kind !== 'ok') throw new Error('unreachable');
  expect(glyphSig(viaChannel.layout)).toBe(glyphSig(outcome)); // صفر انحراف للقناة
  expect(viaChannel.box).toEqual({ x: 0, y: 0, w: c.box.w, h: c.box.h }); // صدى الفرع (ب)
  return {
    lines: outcome.lines.length,
    fontSize: outcome.fontSize,
    glyphs: parsed.length,
    maxDx,
    maxDy,
    scGlyphs,
    tofu: outcome.tofu?.count ?? 0,
  };
}

// ═══════════════════════════ أدوات بكسلية (نمط export-effects.alphaStats) ═══════════════════════════
async function rawRgba(png: Buffer | Uint8Array) {
  const { data, info } = await sharp(Buffer.from(png)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
function countAlpha(
  data: Buffer,
  w: number,
  h: number,
  region?: { x0: number; y0: number; x1: number; y1: number },
): number {
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (region && (x < region.x0 || x >= region.x1 || y < region.y0 || y >= region.y1)) continue;
      const i = (y * w + x) * 4;
      if (data[i + 3]! > 0) n++;
    }
  }
  return n;
}
function bboxOf(data: Buffer, w: number, h: number) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3]! > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { minX, minY, maxX, maxY };
}

// ═════════════════ (أ) تكافؤ مواضع الغليفات ═════════════════
describe('تكافؤ مواضع الغليفات — المعاينة (text:layout) ≡ التصدير (layoutToSvg)', () => {
  // نص A06/export-effects المرجعي: 60 محرفاً بحركات (69 غليفاً) — هنا 64 قابلة للرسم
  const T1 = 'قَالَ الرَّجُلُ: هَيَّا نَذْهَبْ إِلَى الْبَحْرِ الْعَظِيمِ!';

  it('PH-A1: عربي نسخ صرف بحركات (سطران) — 64 موضع غليف، translate=x0+g.x بالبت، والقناة هوية', async () => {
    const s = await setup();
    const r = await proveGlyphParity(s, {
      text: T1, box: { w: 300, h: 120 }, style: { ...BASE }, x0: 40, y0: 60,
    });
    expect(r.lines).toBe(2); // مقيس
    expect(r.fontSize).toBe(28);
    expect(r.glyphs).toBe(64); // مقيس: 69 غليفاً − 5 فراغات صفرية الحبر
    expect(r.maxDx).toBeLessThanOrEqual(0.001); // مقيس: 0 — الإزاحة الرأسية فقط تُقرَّب
    expect(r.maxDy).toBeLessThanOrEqual(0.0021); // مقيس: 0.002 عشرياً (تمثيل FP يضيف 2.4e-15) — أثر toFixed(2)
    expect(r.tofu).toBe(0);
  }, 60000);

  it('PH-A2: مختلط عربي/لاتيني — 24 موضع غليف عبر runs ثنائية الاتجاه', async () => {
    const s = await setup();
    const r = await proveGlyphParity(s, {
      text: 'Hello World مرحبا بالعالم', box: { w: 254, h: 100 },
      style: { ...BASE, align: 'start' }, x0: 10, y0: 20,
    });
    expect(r.lines).toBe(2); // مقيس — جزيرة لاتينية ثم عربية
    expect(r.glyphs).toBe(24); // مقيس
    expect(r.maxDx).toBeLessThanOrEqual(0.001); // مقيس: 0
    expect(r.maxDy).toBeLessThanOrEqual(0.0021); // مقيس: 0.002 (تمثيل FP +2.4e-15)
    expect(r.tofu).toBe(0);
  }, 60000);

  it('PH-A3: عربي+CJK عبر سلسلة SC — 10 مواضع (4 بخط SC المضمّن) وصفر توفو', async () => {
    const s = await setup();
    // fallbacks باسم العائلة (بناء القمع بتسجيل — layout.ts:350-360 يحل عبر
    // registry.resolve؛ المسار الخام يُتخطى مع تسجيل — عكس نمط measure-parity
    // المحرك-بلا-تسجيل). التوكيد: غليفات CJK خرجت من ملف SC نفسه.
    const r = await proveGlyphParity(s, {
      text: 'مرحبا 你好世界', box: { w: 500, h: 100 },
      style: { ...BASE, fallbacks: ['Noto Sans SC'] }, x0: 7.5, y0: 33.25,
    });
    expect(r.lines).toBe(1); // مقيس
    expect(r.glyphs).toBe(10); // مقيس: 6 عربية بالنسخ + 4 CJK
    expect(r.scGlyphs).toBe(4); // مقيس — 你好世界 كل محرف غليفاً واحداً بخط SC
    expect(r.tofu).toBe(0); // الإنقاذ تم — صفر gid-0
    expect(r.maxDx).toBeLessThanOrEqual(0.001); // مقيس: 0 — وx0=7.5 كسري يثبت طرح x0
    expect(r.maxDy).toBeLessThanOrEqual(0.0021); // مقيس: 0.002 (تمثيل FP +2.4e-15)
  }, 60000);

  it('PH-A4: ضبط justify — 77 موضع غليف في 4 أسطر (كاشيدا/فراغات) وΔx الأقصى 0.0034', async () => {
    const s = await setup();
    const r = await proveGlyphParity(s, {
      text: 'هيا نذهب جميعاً إلى البحر العظيم ثم نعود قبل الغروب بوقت طويل',
      box: { w: 220, h: 200 }, style: { ...BASE, align: 'justify' }, x0: 15, y0: 9,
    });
    expect(r.lines).toBe(4); // مقيس — الأسطر غير الأخيرة ممدَّدة (كاشيدا/فراغات)
    expect(r.glyphs).toBe(77); // مقيس
    expect(r.maxDx).toBeLessThanOrEqual(0.0034); // مقيس: 0.00333 — أكبر Δ في السلسطة، تقريب toFixed(2) وحده
    expect(r.maxDy).toBeLessThanOrEqual(0.0021); // مقيس: 0.002 (تمثيل FP +2.4e-15)
    expect(r.tofu).toBe(0);
  }, 60000);

  it('PH-A5: digitPolicy=arabic-indic — 32 موضع غليف بعد تحويل الأرقام الغربية هندية', async () => {
    const s = await setup();
    const r = await proveGlyphParity(s, {
      text: 'السنة 2024 والعدد 42 والعشرين 20', box: { w: 300, h: 100 },
      style: { ...BASE, digitPolicy: 'arabic-indic' }, x0: 0, y0: 0,
    });
    expect(r.lines).toBe(2); // مقيس
    expect(r.glyphs).toBe(32); // مقيس — الأرقام الثلاثة صارت ٢٠٢٤/٤٢/٢٠ (layout.ts:921-922)
    expect(r.maxDx).toBeLessThanOrEqual(0.001); // مقيس: 0
    expect(r.maxDy).toBeLessThanOrEqual(0.0021); // مقيس: 0.002 (تمثيل FP +2.4e-15)
    expect(r.tofu).toBe(0);
  }, 60000);

  it('PH-A6: autofit يقلّص 32→25 — 14 موضع غليف عند الحجم المقلّص وΔy=0.005 (حافة toFixed)', async () => {
    const s = await setup();
    const r = await proveGlyphParity(s, {
      text: 'مرحبا بالعالم', box: { w: 120, h: 44 },
      style: { ...BASE, fontSize: 32 }, x0: 3, y0: 5,
    });
    expect(r.fontSize).toBe(25); // مقيس — البحث الثنائي رفض 32 (لا يلائم 120×44)
    expect(r.fontSize).toBeLessThan(32); // التصغير حدث فعلاً
    expect(r.lines).toBe(1);
    expect(r.glyphs).toBe(14); // مقيس
    expect(r.maxDy).toBeLessThanOrEqual(0.005); // مقيس: 0.005 — الحافة النظرية لتقريب toFixed(2)
    expect(r.maxDx).toBeLessThanOrEqual(0.001); // مقيس: 0
  }, 60000);

  it('PH-A7: اتجاه LTR — 16 موضع غليف بترتيب بصري معكوس عن RTL', async () => {
    const s = await setup();
    const r = await proveGlyphParity(s, {
      text: 'Hello World مرحبا', box: { w: 254, h: 100 },
      style: { ...BASE, direction: 'ltr' }, x0: 12, y0: 8,
    });
    expect(r.lines).toBe(1); // مقيس — نفس نص A2 بأساس اتجاهي معاكس (ltr): لا كسر
    expect(r.glyphs).toBe(16); // مقيس
    expect(r.maxDx).toBeLessThanOrEqual(0.001); // مقيس: 0
    expect(r.maxDy).toBeLessThanOrEqual(0.0021); // مقيس: 0.002 (تمثيل FP +2.4e-15)
  }, 60000);

  it('PH-A8: فقرات متعددة (\\n) — 56 موضع غليف في 3 أسطر', async () => {
    const s = await setup();
    const r = await proveGlyphParity(s, {
      text: 'سطر أول قصير\nوسطر ثانٍ أطول بكثير ليلف داخل الصندوق',
      box: { w: 240, h: 160 }, style: { ...BASE }, x0: 21, y0: 44,
    });
    expect(r.lines).toBe(3); // مقيس — فقرتان والثانية تلتفّ سطرين
    expect(r.glyphs).toBe(56); // مقيس
    expect(r.maxDx).toBeLessThanOrEqual(0.001); // مقيس: 0
    expect(r.maxDy).toBeLessThanOrEqual(0.0021); // مقيس: 0.002 (تمثيل FP +2.4e-15)
  }, 60000);
});

// ═════════════════ (ب) حتمية قمع التصدير ═════════════════
describe('حتمية قمع التصدير — نداءان متطابقان ⇒ بايتات متطابقة', () => {
  const PAGE_W = 400;
  const PAGE_H = 600;
  const BOX_B = { x: 40, y: 40, w: 300, h: 120 };
  const T1 = 'قَالَ الرَّجُلُ: هَيَّا نَذْهَبْ إِلَى الْبَحْرِ الْعَظِيمِ!';
  const NEUTRAL_STACK: TextEffectStack = { effects: [], rotationDeg: 0, scale: 1 };
  const ROT_SHADOW_STACK: TextEffectStack = {
    effects: [{ kind: 'shadow', color: '#000000cc', offsetX: 4, offsetY: 8, blurPx: 26 }],
    rotationDeg: 15,
    scale: 1,
  };
  const mk = (effects?: TextEffectStack): TextLayerSpec => ({
    name: 'حوار',
    text: T1,
    box: BOX_B,
    style: effects ? { ...BASE, color: '#111111', effects } : { ...BASE, color: '#111111' },
  });

  it('PH-B1: بلا كومة — نداءان متطابقان ⇒ 6,971B متطابقة بالبايت (Buffer.compare=0)', async () => {
    const s = await setup();
    const a = await s.exporter.rasterizeTextLayer(mk(), PAGE_W, PAGE_H, 'merged', []);
    const b = await s.exporter.rasterizeTextLayer(mk(), PAGE_W, PAGE_H, 'merged', []);
    expect(a.byteLength).toBe(6971); // مقيس — قناة أساس layoutToSvg@72 على 400×600
    expect(b.byteLength).toBe(6971);
    expect(Buffer.compare(a, b)).toBe(0); // حتمية البايت — جوهر NFR-T4-001 من طرف القمع
  }, 120000);

  it('PH-B2: كومة محايدة (effects:[] · دوران 0 · تحجيم 1) — نداءان ⇒ 6,971B + هوية بالبت مع بلا-كومة', async () => {
    const s = await setup();
    const a = await s.exporter.rasterizeTextLayer(mk(NEUTRAL_STACK), PAGE_W, PAGE_H, 'merged', []);
    const b = await s.exporter.rasterizeTextLayer(mk(NEUTRAL_STACK), PAGE_W, PAGE_H, 'merged', []);
    expect(a.byteLength).toBe(6971); // مقيس — isVisuallyNeutral ⇒ baseLayer (exportService.ts:181)
    expect(Buffer.compare(a, b)).toBe(0);
    // هوية «الفراغ ≡ الغائب» من طرف القمع (دبوس إضافي على export-effects it#4):
    const noFx = await s.exporter.rasterizeTextLayer(mk(), PAGE_W, PAGE_H, 'merged', []);
    expect(Buffer.compare(a, noFx)).toBe(0); // مقيس: متطابقة بالبايت
  }, 120000);

  it('PH-B3: كومة غير محايدة (دوران 15° + ظل) — نداءان ⇒ 16,155B متطابقة و≠ الضابط بلا الكومة', async () => {
    const s = await setup();
    const a = await s.exporter.rasterizeTextLayer(mk(ROT_SHADOW_STACK), PAGE_W, PAGE_H, 'merged', []);
    const b = await s.exporter.rasterizeTextLayer(mk(ROT_SHADOW_STACK), PAGE_W, PAGE_H, 'merged', []);
    expect(a.byteLength).toBe(16155); // مقيس — !blockNeutral ⇒ fxPng وحدها (exportService.ts:245)
    expect(Buffer.compare(a, b)).toBe(0); // حتمية البايت مع التأثير الحي
    // الحتمية ليست فراغاً: الكومة غيّرت البايتات فعلاً عن الضابط (6971B أعلاه)
    const noFx = await s.exporter.rasterizeTextLayer(mk(), PAGE_W, PAGE_H, 'merged', []);
    expect(Buffer.compare(a, noFx)).not.toBe(0);
    expect(a.byteLength).not.toBe(noFx.byteLength);
  }, 120000);
});

// ═════════════════ (ج) تكافؤ رندر التأثيرات ═════════════════
describe('تكافؤ رندر التأثيرات — قناة fx:v1 (المعاينة) ≡ قمع التصدير', () => {
  const COLOR = '#01411C'; // أخضر داكن مميِّز (نمط export-effects) — يمرّ fillColor من الطرفين
  const T1 = 'قَالَ الرَّجُلُ: هَيَّا نَذْهَبْ إِلَى الْبَحْرِ الْعَظِيمِ!';
  const ROT_SHADOW_STACK: TextEffectStack = {
    effects: [{ kind: 'shadow', color: '#000000cc', offsetX: 4, offsetY: 8, blurPx: 26 }],
    rotationDeg: 15,
    scale: 1,
  };
  /** الكومة المرجعية الخمسة (نمط l2-effects-render.STACK_ALL5): ظل+توهج+حد+تدرج+تفريغ · دوران 8° · تحجيم 1.06 */
  const ALL5_STACK: TextEffectStack = {
    effects: [
      { kind: 'shadow', color: '#22222266', offsetX: 4, offsetY: 5, blurPx: 8 },
      { kind: 'glow', color: '#ffe082', blurPx: 6 },
      { kind: 'outline', color: '#ffffff', widthPx: 3 },
      { kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 },
      { kind: 'hollow', color: '#111111', widthPx: 1.5 },
    ],
    rotationDeg: 8,
    scale: 1.06,
  };

  it('PH-C1: هندسة متطابقة (صندوق عند الأصل، قماش=الصندوق) — SVG القناة ≡ SVG القمع بالبايت ثم PNG بالبايت (13,639B)', async () => {
    const s = await setup();
    // بناء هندسة المدخل المتطابقة: القناة ترسم على قماش أبعاد الصندوق ب{x0:0,y0:0}
    // ومحور افتراضي width/2,height/2 (computeEffectsRender.ts:303-311 + effects.ts:213)
    // — فنجعل الصندوق عند الأصل والصفحة بأبعاده: القمع (exportService.ts:198-210)
    // يمرر {x0:0,y0:0,width:360,height:140,rotateAround:{180,70}} — نفس القيم حرفياً.
    const w = 360;
    const h = 140;
    const style: Partial<TypesetStyle> & { color: string } = { ...BASE, color: COLOR, effects: ROT_SHADOW_STACK };
    const res = await computeEffectsRender(s.deps, {
      text: T1, style, box: { w, h }, fillColor: COLOR,
    });
    // عقد القناة: نجاح غير محايد بأبعاد الصندوق المقربة (dimsOf — computeEffectsRender.ts:140)
    expect(res.fxVersion).toBe(FX_VERSION);
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(false);
    expect(res.issues).toEqual([]);
    expect(res.width).toBe(360);
    expect(res.height).toBe(140);
    // ── مستوى SVG: قناة fx:v1 ≡ نداء renderEffectsSvg بتوقيع القمع الحرفي ──
    const outcome = unwrapOk(await s.engine.layout(T1, { w, h }, style));
    const funnelSvg = await renderEffectsSvg(
      s.shaper,
      outcome,
      ROT_SHADOW_STACK,
      { x0: 0, y0: 0, width: w, height: h, rotateAround: { x: 0 + w / 2, y: 0 + h / 2 } }, // تعبير exportService.ts:207 نفسه
      COLOR,
    );
    expect(res.svg).toBe(funnelSvg); // مقيس: متطابق بالبايت — نفس الأثر المُنقَّط من الطرفين
    // ── مستوى PNG: قمع التصدير fx-only مقابل png القناة — بالبايت ──
    const spec: TextLayerSpec = { name: 'fx', text: T1, box: { x: 0, y: 0, w, h }, style };
    const buf = await s.exporter.rasterizeTextLayer(spec, w, h, 'fx-only', []);
    expect(buf.byteLength).toBe(13639); // مقيس
    expect(Buffer.from(res.png).byteLength).toBe(13639);
    expect(Buffer.compare(Buffer.from(res.png), buf)).toBe(0); // مقيس: بالبايت — أدنى انحراف ممكن
    // توكيد بكسلي (غير فارغ): نفس عدد بكسلات الحبر (alpha>0) من الطرفين
    const pv = await rawRgba(Buffer.from(res.png));
    expect(pv.width).toBe(360);
    expect(pv.height).toBe(140);
    expect(countAlpha(pv.data, pv.width, pv.height)).toBe(23398); // مقيس
  }, 120000);

  it('PH-C2: الكومة الخمسة+تدرج بدوران 8° وتحجيم 1.06 — PNG القناة ≡ PNG القمع بالبايت (39,319B)', async () => {
    const s = await setup();
    const w = 360;
    const h = 140;
    const style: Partial<TypesetStyle> & { color: string } = { ...BASE, color: COLOR, effects: ALL5_STACK };
    const res = await computeEffectsRender(s.deps, {
      text: T1, style, box: { w, h }, fillColor: COLOR,
    });
    expect(res.ok).toBe(true);
    expect(res.neutral).toBe(false);
    const spec: TextLayerSpec = { name: 'fx', text: T1, box: { x: 0, y: 0, w, h }, style };
    const buf = await s.exporter.rasterizeTextLayer(spec, w, h, 'fx-only', []);
    expect(buf.byteLength).toBe(39319); // مقيس — كل الطبقات الخمس + الدوران/التحجيم/التدرج
    expect(Buffer.compare(Buffer.from(res.png), buf)).toBe(0); // مقيس: بالبايت
    const pv = await rawRgba(Buffer.from(res.png));
    expect(countAlpha(pv.data, pv.width, pv.height)).toBe(16169); // مقيس
  }, 120000);

  it('PH-C3: هندسة الصفحة الواقعية — انحراف موثق مقيس: Δ=2,858px (2,830 قصّ قماش الصندوق + 28 flips حدودية، removes=0)', async () => {
    const s = await setup();
    // الفارق البنيوي الموثق (لا يُزوَّر — يُقاس): المعاينة قماشها = الصندوق 300×120
    // ب{x0:0,y0:0} ومحور (150,60)؛ القمع قماشه = الصفحة 400×600 ب{x0:40,y0:40}
    // ومحور (190,100) = نفس المركز الفيزيائي منقولاً (+40,+40). العلاقة الرياضية:
    // انزياح نقي — raster القمع = raster المعاينة منقولاً (+40,+40) زائد ما قصّه
    // قماش الصندوق في المعاينة، حتى ضجيج flips تنعيم الحدود (إحداثيات محور مختلفة).
    const bw = 300;
    const bh = 120;
    const bx = 40;
    const by = 40;
    const style: Partial<TypesetStyle> & { color: string } = { ...BASE, color: COLOR, effects: ROT_SHADOW_STACK };
    const res = await computeEffectsRender(s.deps, {
      text: T1, style, box: { w: bw, h: bh }, fillColor: COLOR,
    });
    const spec: TextLayerSpec = { name: 'fx', text: T1, box: { x: bx, y: by, w: bw, h: bh }, style };
    const buf = await s.exporter.rasterizeTextLayer(spec, 400, 600, 'fx-only', []);
    // أبعاد القماشين (عقد dimsOf مقابل قماش الصفحة):
    const pv = await rawRgba(Buffer.from(res.png));
    const ex = await rawRgba(buf);
    expect([pv.width, pv.height]).toEqual([300, 120]); // مقيس — قماش الصندوق
    expect([ex.width, ex.height]).toEqual([400, 600]); // مقيس — قماش الصفحة
    // العدّ المقطوع (كلاهما alpha>0):
    const pvA = countAlpha(pv.data, pv.width, pv.height);
    const exA = countAlpha(ex.data, ex.width, ex.height);
    const exIn = countAlpha(ex.data, ex.width, ex.height, { x0: bx, y0: by, x1: bx + bw, y1: by + bh });
    expect(pvA).toBe(23449); // مقيس — حبر المعاينة داخل قماشها
    expect(exA).toBe(26307); // مقيس — حبر القمع على قماش الصفحة
    expect(exIn).toBe(23477); // مقيس — حبر القمع داخل نافذة الصندوق المنقولة
    // ── العلاقة المقيسة الموثقة (انحراف معلَن لا تزيير) ──
    // Δ الكلي = 2,858 = 2,830 (حبر خارج نافذة الصندوق: هالة الظل/الحبر المدوَّر
    // الذي قصّه قماش المعاينة عند حوافه — محفوظ في قماش الصفحة الأوسع)
    //        + 28 (flips ألفا حدودية: 23,477−23,449 — تنعيم anti-aliasing عند
    //        حواف الغليفات المدوَّرة حول محور بإحداثيات مختلفة؛ removes=0 فلا
    //        بكسل معاينة فقد نظيره في التصدير) — نسبة الضجيج 28/23,449 = 0.12%.
    expect(exA - pvA).toBe(2858);
    expect(exA - exIn).toBe(2830);
    expect(exIn - pvA).toBe(28);
    expect(exA).toBeGreaterThan(pvA); // القمع يحفظ ما قصّته المعاينة — الاتجاه الصادق
    // removes=0 مقيساً: كل بكسل معاينة له نظير حبر في التصدير داخل النافذة المنقولة
    let removes = 0;
    for (let y = by; y < by + bh; y++) {
      for (let x = bx; x < bx + bw; x++) {
        const exA4 = ex.data[(y * ex.width + x) * 4 + 3]!;
        const pvA4 = pv.data[((y - by) * pv.width + (x - bx)) * 4 + 3]!;
        if (exA4 === 0 && pvA4 > 0) removes++;
      }
    }
    expect(removes).toBe(0); // مقيس — لا فقد حبر من طرف المعاينة
    // البصمة الهندسية: حبر المعاينة يلامس أصل قماشه (0,0) — أثر القصّ؛ وقاع حبر
    // التصدير maxY=157 = 117+40 بالضبط (ترجمة نقيّة غير مقصوصة من الأسفل).
    expect(bboxOf(pv.data, pv.width, pv.height)).toEqual({ minX: 0, minY: 0, maxX: 296, maxY: 117 }); // مقيس
    expect(bboxOf(ex.data, ex.width, ex.height)).toEqual({ minX: 38, minY: 11, maxX: 339, maxY: 157 }); // مقيس
  }, 120000);
});
