// P20-R2 — هارنس الانحدار البصري للكوربوس المختلط (golden-render battery)
// «تحقّق مرئي لا نصيّ حصراً» — FR-T4-017 · بقية صف القبول #3 · النصف البصري من S4-014
// ─────────────────────────────────────────────────────────────────────────────
// البطارية: 16 حالة من corpus v9 تُرندر عبر المحرك الحقيقي (ShapingService.create
// (NASKH) → new TextLayoutEngine(shaper, NASKH) — بناء حاضنة الكوربوس نفسها
// typography-corpus.test.ts:596: محرك بلا تسجيل؛ fallbacks تُمرَّر كما يقول style
// المدخل حرفياً) ثم layoutToSvg(shaper, result, { x0: 0, y0: 0 }) — بلا clip
// عمداً: عدّاد layoutToSvgClipCounter عالمي متحوّل، وأي clip يزيح معرّف zc<N> بين
// التشغيلات فيكسر الحتمية؛ البصمة هنا على البثّ الخام القابل للتنقيط مباشرة.
//
// الحالات المغطاة (انتقاء P20-R2 — مرآة scripts/gen-visual-golden.mjs بالبت):
//   · T3-43 (لف مختلط مع CJK عبر fallbacks صريحة) · T3-49 (الجامع للمكوّنات
//     الستة AR/EN/أرقام غربية/هندية/رموز/CJK) · T3-50 (العوازل عبر اللف).
//   · T3-51..56 (مسار widthAtY — corpus v9/ADR-0022: زوج الاسترداد · الحضيض
//     الصادق · المضلع غير المنتظم · الفقاعة الضيقة · كاناري الهوية · سقف المسابر)
//     — shapeProfile من style المدخل كما هو.
//   · T1-19..25@layout: نصوص المستوى الأول (تلاصق AN↔EN ومرآته · تعاقب الأرقام
//     · جزيرة CJK · عوازل مضمنة · نطاق لاتيني · كنشوك «»؛؟) عبر المحرك بنمط
//     ثابت: fontSize 20 · lineHeight 1.5 · align start · direction حسب base ·
//     صندوق 200×120 · autofit false — بمفاتيح @layout كي لا تتصادم مع مفاتيح
//     هضم tier1Bidi النصي في البطاريات الأخرى.
//
// البصمات (كلها حتمية — golden.json مولّد بـscripts/gen-visual-golden.mjs):
//   svgBytes (Buffer.byteLength) · svgSha256 (sha256 لسلسلة SVG) · glyphCount
//   (مجموع غليفات lines) · firstGlyph ([x, y] لأول غليف بدقتين عشريتين) —
//   ولخمس حالات تمثيلية (T3-49 الرائد · T3-51 استرداد widthAtY · T3-53 المضلع
//   غير المنتظم · T3-43 · T1-21@layout تعاقب AN+EN): rasterSha256/rasterBytes
//   عبر sharp(Buffer.from(svg)).png() (كثافة 72 الضمنية — شبكة rasterizeEffects
//   نفسها effects.ts:250). أي انزياح بصري مستقبلي (موضع غليف 0.01px، شكل مسار،
//   غليف زائد/ناقص، بكسل تنقيط واحد) يكسر البطارية — هذا هو المطلوب.
//
// ترتيب البرهان: (1) الحتمية ×2 أولاً — تمريرتان بمحرك جديد لكل تمريرة فوق
// مشكّل واحد (نمط captureV8DigestPair/v8-digest-core.ts:690) ⇒ بصمات متطابقة
// بالبت، والتنقيط ×3 (تكرار + تمريرة ثانية) — (2) ثم المقارنة بالذهبي بالبت.
// الطبقة البنيوية البصرية (ليست نصية): كل غليف منتهٍ رياضياً وداخل الامتداد
// الفعّال (الصندوق أو ملف الشكل أيهما أوسع) + 1px — لا غليف يحلّق خارج الفقاعة؛
// الحالات الثلاث ذات الفائض الموثَّق (T3-43/T3-52/T3-54 — علم overflow صادق من
// المحرك نفسه) يُمدَّد حدّها الرأسي إلى الكتلة المقيسة + نصف em لعلامات ما دون
// خط الأساس. التوفو: صفر/غائب لكل حالة خالية من CJK (المقيس)، والبقايا المقيسة
// للثلاث CJK (سلسلة 'Noto Sans SC' عائلة بلا تسجيل تُتخطى — توثيق الكوربوس
// $comment/D06: 1/cps=20320) مثبَّتة هنا بالعدّ والمحارف.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, layoutToSvg, unwrapOk } from '@main/services/typesetting/layout';
import { ENGINE_VERSION } from '@shared/typesetting/model';
import type { LayoutBox, TextLayoutResult, TypesetStyle } from '@shared/typesetting/model';
import type { WritableShape } from '@shared/typesetting/bubbleShape';
import { NASKH } from '../helpers/context';

const CORPUS_PATH = join(process.cwd(), 'tests', 'fixtures', 'typography-corpus', 'corpus.json');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'visual-regression', 'golden.json');

/** طابع ثابت بلا ساعة حية — يجب أن يطابق سلسلة المولّد scripts/gen-visual-golden.mjs */
const GENERATED_AT = 'P20-R2 fixed-stamp: deterministic regeneration (no live clock)';

interface CorpusT1Entry {
  id: string;
  text: string;
  base: 'rtl' | 'ltr';
}
interface CorpusT3Entry {
  id: string;
  text: string;
  box: LayoutBox;
  style: Partial<TypesetStyle>;
}
const corpus = JSON.parse(readFileSync(CORPUS_PATH, 'utf8')) as {
  version: number;
  tier1Bidi: CorpusT1Entry[];
  tier3Layout: CorpusT3Entry[];
};

// ─── انتقاء الحالات — مرآة المولّد بالبت (أي انحراف يُلتقط بمطابقة المفاتيح) ───
const T3_RE = /^T3-(43|49|50|5[1-6])$/;
const T1_RE = /^T1-(19|2[0-5])$/;
const T1_BOX: LayoutBox = { w: 200, h: 120 };
const t1LayoutStyle = (base: 'rtl' | 'ltr'): Partial<TypesetStyle> => ({
  fontSize: 20,
  lineHeight: 1.5,
  align: 'start',
  direction: base,
  autofit: false,
});

interface CaseSpec {
  key: string;
  text: string;
  box: LayoutBox;
  style: Partial<TypesetStyle>;
}
const caseSpecs: CaseSpec[] = [
  ...corpus.tier3Layout
    .filter((e) => T3_RE.test(e.id))
    .map((e) => ({
      key: e.id,
      text: e.text,
      box: e.box,
      style: e.style,
    })),
  ...corpus.tier1Bidi
    .filter((e) => T1_RE.test(e.id))
    .map((e) => ({
      key: `${e.id}@layout`,
      text: e.text,
      box: T1_BOX,
      style: t1LayoutStyle(e.base),
    })),
];

/** الحالات الخمس المنقَّطة (التمثيل الكافي — التنقيط الأبطأ) */
const RASTER_KEYS = ['T3-49', 'T3-51', 'T3-53', 'T3-43', 'T1-21@layout'] as const;

// ─── أنواع البصمات — مطابقة لبنية golden.json ───
interface Fingerprints {
  svgBytes: number;
  svgSha256: string;
  glyphCount: number;
  firstGlyph: [number, number];
  rasterSha256?: string;
  rasterBytes?: number;
}
const golden = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as {
  version: number;
  generatedAt: string;
  cases: Record<string, Fingerprints>;
};

const sha256 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');

// ─── الامتداد الفعّال القابل للكتابة: الصندوق أو ملف الشكل (أيهما أوسع) ───
// مسار widthAtY يلفّ ضد فاصل الشكل لا ضد ww الموحّد (layout.ts:1189-1216) —
// وT3-56 عمداً بروفايل أعرض من الصندوق (قطع a=75/cx=75 على صندوق 120) فحدّ
// الاحتواء الأفقي مشتق من البروفايل المصرَّح لا من الصندوق وحده.
function profileExtent(
  style: Partial<TypesetStyle>,
  box: LayoutBox,
): { x0: number; x1: number; y0: number; y1: number } {
  const p: WritableShape | undefined = style.shapeProfile;
  if (!p) return { x0: 0, x1: 0, y0: 0, y1: 0 };
  switch (p.kind) {
    case 'rect':
      return {
        x0: (box.w - p.w) / 2,
        x1: (box.w + p.w) / 2,
        y0: (box.h - p.h) / 2,
        y1: (box.h + p.h) / 2,
      };
    case 'ellipse':
      return { x0: p.cx - p.a, x1: p.cx + p.a, y0: p.cy - p.b, y1: p.cy + p.b };
    case 'polygon': {
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const [px, py] of p.pts) {
        x0 = Math.min(x0, px);
        x1 = Math.max(x1, px);
        y0 = Math.min(y0, py);
        y1 = Math.max(y1, py);
      }
      return { x0, x1, y0, y1 };
    }
  }
}

// ─── الطبقة البنيوية البصرية: مسح كل غليف وجمع الخروق (لا توكيد نصي) ───
interface Structural {
  glyphs: number;
  pathCount: number;
  violations: string[];
  tofuCount: number;
  tofuCodepoints: number[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
function scanStructure(spec: CaseSpec, r: TextLayoutResult, svg: string): Structural {
  const ext = profileExtent(spec.style, spec.box);
  const xLo = Math.min(0, ext.x0) - 1;
  const xHi = Math.max(spec.box.w, ext.x1) + 1;
  const yLo = Math.min(0, ext.y0) - 1;
  const lastBaseline = r.lines[r.lines.length - 1]?.baselineY ?? 0;
  // الفائض الموثَّق: الكتلة الممدَّدة + نصف em لعلامات ما دون خط الأساس (كسرة
  // النسخ تقيس ~0.45em تحت الأساس — T3-51: 81.47 = 75.47 + 6px عند fs14).
  const yHi =
    (r.overflow
      ? Math.max(spec.box.h, ext.y1, lastBaseline + r.fontSize * 0.5)
      : Math.max(spec.box.h, ext.y1)) + 1;
  const violations: string[] = [];
  let glyphs = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [li, line] of r.lines.entries()) {
    for (const [gi, g] of line.glyphs.entries()) {
      glyphs++;
      if (!Number.isFinite(g.x) || !Number.isFinite(g.y)) {
        violations.push(`${spec.key} L${li}G${gi}: non-finite (${g.x}, ${g.y})`);
        continue;
      }
      if (g.x < xLo || g.x > xHi) {
        violations.push(`${spec.key} L${li}G${gi}: x=${g.x} outside [${xLo}, ${xHi}]`);
      }
      if (g.y < yLo || g.y > yHi) {
        violations.push(`${spec.key} L${li}G${gi}: y=${g.y} outside [${yLo}, ${yHi}]`);
      }
      minX = Math.min(minX, g.x);
      maxX = Math.max(maxX, g.x);
      minY = Math.min(minY, g.y);
      maxY = Math.max(maxY, g.y);
    }
  }
  return {
    glyphs,
    pathCount: (svg.match(/<path /g) ?? []).length,
    violations,
    tofuCount: r.tofu?.count ?? 0,
    tofuCodepoints: r.tofu?.codepoints ?? [],
    minX,
    maxX,
    minY,
    maxY,
  };
}

// ─── البطارية: مشكّل واحد + تمريرتان (محرك جديد لكل تمريرة — نمط runTiers) ───
interface CaseRecord {
  spec: CaseSpec;
  fp1: Fingerprints;
  fp2: Fingerprints;
  svg1: string;
  svg2: string;
  pngA?: Buffer;
  pngA2?: Buffer;
  pngB?: Buffer;
  structural: Structural;
}
interface Battery {
  records: CaseRecord[];
  totalGlyphs: number;
}
let cachedBattery: Promise<Battery> | null = null;
function battery(): Promise<Battery> {
  cachedBattery ??= (async () => {
    const shaper = await ShapingService.create(NASKH);
    const renderPass = async (): Promise<{
      fps: Fingerprints[];
      svgs: string[];
      results: TextLayoutResult[];
    }> => {
      const engine = new TextLayoutEngine(shaper, NASKH);
      const fps: Fingerprints[] = [];
      const svgs: string[] = [];
      const results: TextLayoutResult[] = [];
      for (const c of caseSpecs) {
        const r = unwrapOk(await engine.layout(c.text, c.box, c.style));
        const svg = await layoutToSvg(shaper, r, { x0: 0, y0: 0 });
        let glyphCount = 0;
        let firstGlyph: [number, number] | null = null;
        for (const line of r.lines) {
          for (const g of line.glyphs) {
            if (firstGlyph === null) firstGlyph = [+g.x.toFixed(2), +g.y.toFixed(2)];
            glyphCount++;
          }
        }
        results.push(r);
        svgs.push(svg);
        fps.push({
          svgBytes: Buffer.byteLength(svg, 'utf8'),
          svgSha256: sha256(svg),
          glyphCount,
          firstGlyph: firstGlyph ?? [0, 0],
        });
      }
      return { fps, svgs, results };
    };
    const pass1 = await renderPass();
    const pass2 = await renderPass();
    const records: CaseRecord[] = caseSpecs.map((spec, i) => ({
      spec,
      fp1: pass1.fps[i]!,
      fp2: pass2.fps[i]!,
      svg1: pass1.svgs[i]!,
      svg2: pass2.svgs[i]!,
      structural: scanStructure(spec, pass1.results[i]!, pass1.svgs[i]!),
    }));
    // التنقيط ×3 للخمس المنقطة: تكرار العملية (A≡A2) + تمريرة ثانية (A≡B)
    for (const key of RASTER_KEYS) {
      const rec = records.find((r) => r.spec.key === key)!;
      const pngA = await sharp(Buffer.from(rec.svg1)).png().toBuffer();
      const pngA2 = await sharp(Buffer.from(rec.svg1)).png().toBuffer();
      const pngB = await sharp(Buffer.from(rec.svg2)).png().toBuffer();
      const rasterSha = (buf: Buffer): string => createHash('sha256').update(buf).digest('hex');
      rec.pngA = pngA;
      rec.pngA2 = pngA2;
      rec.pngB = pngB;
      rec.fp1.rasterSha256 = rasterSha(pngA);
      rec.fp1.rasterBytes = pngA.byteLength;
      rec.fp2.rasterSha256 = rasterSha(pngB);
      rec.fp2.rasterBytes = pngB.byteLength;
    }
    const totalGlyphs = records.reduce((s, r) => s + r.fp1.glyphCount, 0);
    return { records, totalGlyphs };
  })();
  return cachedBattery;
}

// ═══════════════════ (1) التغطية والقفل البنيوي للعطلة ═══════════════════
describe('P20-R2: الانحدار البصري للكوربوس المختلط — golden-render battery (16 حالة)', () => {
  it('التغطية: 9 حالات T3 مختلطة/widthAtY + 7 حالات T1@layout — ومفاتيح golden ≡ المشتقة حرفياً (ترتيباً)', async () => {
    expect(corpus.tier3Layout.filter((e) => T3_RE.test(e.id)).length).toBe(9);
    expect(corpus.tier1Bidi.filter((e) => T1_RE.test(e.id)).length).toBe(7);
    expect(caseSpecs.length).toBe(16);
    // العطلة مقيدة بإصدار الكوربوس وإصدار المحرك — الترقية الشرعية توجب إعادة التوليد
    expect(corpus.version).toBe(9);
    expect(ENGINE_VERSION).toBe('stage4-1.6.0');
    expect(golden.version).toBe(1);
    expect(golden.generatedAt).toBe(GENERATED_AT);
    expect(Object.keys(golden.cases).length).toBe(16);
    expect(JSON.stringify(Object.keys(golden.cases))).toBe(
      JSON.stringify(caseSpecs.map((c) => c.key)),
    );
  }, 120000);

  // ═══════════════════ (2) الحتمية ×2 — قبل أي مقارنة بالذهبي ═══════════════════
  it('الحتمية ×2: تمريرتان (محرك جديد لكل تمريرة) ⇒ بصمات متطابقة بالبت — والتنقيط ×3 متطابق بالبايت', async () => {
    const b = await battery();
    for (const rec of b.records) {
      expect(JSON.stringify(rec.fp2)).toBe(JSON.stringify(rec.fp1)); // SVG + raster معاً
    }
    for (const key of RASTER_KEYS) {
      const rec = b.records.find((r) => r.spec.key === key)!;
      expect(rec.svg2).toBe(rec.svg1); // سلسلة التمريرة الثانية بالبت
      expect(Buffer.compare(rec.pngA!, rec.pngA2!)).toBe(0); // تكرار التنقيط بالبايت
      expect(Buffer.compare(rec.pngA!, rec.pngB!)).toBe(0); // عبر التمريرات بالبايت
    }
    expect(b.totalGlyphs).toBe(793); // المقيس: مجموع غليفات الحالات الـ16
  }, 120000);

  // ═══════════════════ (3) العطلة الذهبية — SVG بالبايت/الهاش ═══════════════════
  it('الذهبي: كل حالة ≡ golden.json (svgSha256 · svgBytes · glyphCount · firstGlyph) — أي انزياح بصري يكسرها', async () => {
    const b = await battery();
    for (const rec of b.records) {
      const g = golden.cases[rec.spec.key];
      expect(g).toBeDefined();
      expect(rec.fp1.svgSha256).toBe(g!.svgSha256); // الشكل والمواضع بالبت
      expect(rec.fp1.svgBytes).toBe(g!.svgBytes); // الحجم بالبايت
      expect(rec.fp1.glyphCount).toBe(g!.glyphCount); // لا غليف زائد/ناقص
      expect(rec.fp1.firstGlyph).toEqual(g!.firstGlyph); // موضع أول غليف بدقتين
    }
  }, 120000);

  // ═══════════════════ (4) العطلة الذهبية — التنقيط البكسلي ═══════════════════
  it('الذهبي البكسلي: 5 حالات تمثيلية — rasterSha256/rasterBytes بالبايت عبر sharp، وبُعد الحبر مثبَّت', async () => {
    const b = await battery();
    const rasterSet = new Set<string>(RASTER_KEYS);
    /** أبعاد حبر PNG المقيسة (librsvg يحجم الـSVG عاري الأبعاد على امتداد الحبر) */
    const RASTER_DIMS: Record<string, [number, number]> = {
      'T3-43': [115, 203],
      'T3-49': [142, 76],
      'T3-51': [137, 57],
      'T3-53': [169, 80],
      'T1-21@layout': [119, 20],
    };
    for (const rec of b.records) {
      const g = golden.cases[rec.spec.key]!;
      if (rasterSet.has(rec.spec.key)) {
        expect(rec.fp1.rasterSha256).toBe(g.rasterSha256); // البكسل بالبت
        expect(rec.fp1.rasterBytes).toBe(g.rasterBytes);
        const meta = await sharp(rec.pngA!).metadata();
        const dims = RASTER_DIMS[rec.spec.key]!;
        expect(meta.width).toBe(dims[0]); // امتداد الحبر الأفقي — حسّاس لأي انزياح
        expect(meta.height).toBe(dims[1]); // امتداد الحبر الرأسي
      } else {
        expect(g.rasterSha256).toBeUndefined(); // التنقيط حصراً للخمس المعلنة
        expect(g.rasterBytes).toBeUndefined();
      }
    }
  }, 120000);

  // ═══════════════════ (5) السلامة البصرية البنيوية (لا توكيدات نصية) ═══════════════════
  it('السلامة البصرية: كل غليف منتهٍ وداخل الامتداد الفعّال +1px (الصندوق أو ملف الشكل) — لا غليف يحلّق، والرندر غير فارغ', async () => {
    const b = await battery();
    for (const rec of b.records) {
      // مسح كل غليف (793 عبر البطارية) — الخروق تُعرض كاملة لا أولها
      expect(rec.structural.violations).toEqual([]);
      // رندر غير فارغ بصرياً: غليفات ومسارات قابلة للرسم
      expect(rec.structural.glyphs).toBeGreaterThan(0);
      expect(rec.structural.pathCount).toBeGreaterThan(0);
    }
    // صدق الفائض البصري المقيس: T3-43 (overflow/visualOverflow بالكوربوس) حبره
    // ينسكب فعلاً تحت الصندوق (maxY=205.66 > h=140) — العلم المرئي ليس كاذباً.
    const t343 = b.records.find((r) => r.spec.key === 'T3-43')!;
    expect(t343.structural.maxY).toBeGreaterThan(t343.spec.box.h);
  }, 120000);

  // ═══════════════════ (6) التوفو — المرآة البصرية لغطاء السكربتات ═══════════════════
  it('التوفو: صفر/غائب لكل حالة بلا CJK — والبقايا المقيسة الموثَّقة للثلاث CJK (سلسلة بلا تسجيل — نمط الحاضنة)', async () => {
    const b = await battery();
    /** البقايا المقيسة: CJK عبر fallbacks عائلاتية بمحرك بلا تسجيل (تُتخطى —
     *  layout.ts:358-366) — نفس توثيق الكوربوس $comment/D06 لحاضنته. أي تغيّر
     *  في هذه الأعداد انحدار بصري (توفو أقل = إنقاذ فُعِّل؛ أكثر = غطاء انكسر). */
    const PINNED_TOFU: Record<string, { count: number; codepoints: number[] }> = {
      'T3-43': { count: 1, codepoints: [20320] }, // 你
      'T3-49': { count: 2, codepoints: [20320, 22909] }, // 你好
      'T1-22@layout': { count: 4, codepoints: [19990, 20320, 22909, 30028] }, // 你好世界
    };
    for (const rec of b.records) {
      const pinned = PINNED_TOFU[rec.spec.key];
      if (pinned) {
        expect(rec.structural.tofuCount).toBe(pinned.count);
        expect(rec.structural.tofuCodepoints).toEqual(pinned.codepoints);
      } else {
        expect(rec.structural.tofuCount).toBe(0); // تقرير غائب أو count=0
      }
    }
  }, 120000);
});
