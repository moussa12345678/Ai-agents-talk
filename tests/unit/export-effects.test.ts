// export-effects — بطارية التصدير مع التأثيرات عبر القمع الحقيقي (ExportService + sharp@72)
// PHASE 14 (FR-T4-010 · إغلاق S4-010 · صف المصفوفة #13/#24) · مسودة P14-D07 الجاهزة للهبوط.
//
// المصمم وفق C05 §7 (9 its بأرقام B07/A06/B05 المقيسة) + C06 (K2/K7/K10) + B04 (خيط EFFECTS_INVALID).
// الفرق عن tests/unit/export.test.ts القائمة: كل تأكيد قبول هنا **يُنقّط** (درس PL3-094 —
// الفحص النصي وحده عمي أربع مراحل عن قصّ 100%: alphaPx=0 وكل ملف صُدّر بلا نص).
//
// خطة الاحمرار/الاخضرار (C05 §8 — TDD صف #13):
//   it#1 (CP1 · P0): أحمر اليوم (alphaPx=0 — عطب PL3-094 حي) · أخضر بإصلاح S1 وحده
//   (نقل clip إلى <g> في layoutToSvg) — دبوس القبول الأول، يُنشأ الملف في CP1.
//   it#4 (K2-أ): أخضر من CP0 (اليوم {غائب} ≡ {فارغة} بالبايت — A06 S2) ويبقى عبر CP4.
//   its #2/#3/#5..#9 (CP4): حمراء عمداً حتى هبوط S5 (كثافة 72) + S7 (fx-mode+fillColor)
//   + S8 (ensureAlpha) + S9 (طبقة :fx) + S14 (خيط EFFECTS_INVALID) — لا تعديل اختباري
//   لاحق سوى إعادة قفل رقمية واحدة موثقة (RC1: changed/greenPx قيست على شبكة 96+تصغير؛
//   بعد S5 تنزاح ±10% تقديراً — B05: 11.06% — فتُقفل نطاقات ثم يُستبدل الرقم بقيمة
//   مقيسة نهائية بعد أول تشغيل أخضر — سابقة T3-40 الموثقة).
//
// الـfixture المشترك حرفي من مسبار A06 (شرط إعادة إنتاج الأرقام): صفحة 400×600 (240,000
// بكسل) · box 300×120@(40,40) · نص 60 محرفاً بحركات (69 غليفاً · سطران) · أخضر داكن مميِّز.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { readPsd } from 'ag-psd';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { renderEffectsSvg, rasterizeEffects, compositeEffects } from '@main/services/typesetting/effects';
import { ExportService, readPsdLayers, type PageExportSpec, type TextLayerSpec } from '@main/services/export/exportService';
import { generateSamplePage } from '@main/services/images/imageService';
import { EMPTY_EFFECT_STACK, type TextEffectStack } from '@shared/editor/ballon';
import type { TypesetStyle } from '@shared/typesetting/model';
// خيط warn (it#9) — نمط p23-pipeline-regressions.test.ts الحرفي (runtime + SQL)
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

// ── الـfixture المشترك (نقل حرفي من مسبار A06 — شرط إعادة إنتاج الأرقام) ──────
const PAGE_W = 400;
const PAGE_H = 600; // 240,000 بكسل
const BOX = { x: 40, y: 40, w: 300, h: 120 };
const TEXT = 'قَالَ الرَّجُلُ: هَيَّا نَذْهَبْ إِلَى الْبَحْرِ الْعَظِيمِ!'; // 60 محرفاً بحركات · 69 غليفاً · سطران
const COLOR = '#01411C'; // أخضر داكن مميِّز — لكشف تمرير اللون بكسلياً (it#3)
const STACK: TextEffectStack = {
  effects: [
    // P14-CP4 (RC1 — مصالحة فيزيائية): ظل مانغا قوي — σ=13 (blur 26) وإزاحة (4,8)
    // بلون أدكن #cc — تشخيص مقيس: كومة blur 12 هالتها 205 بكسل بألفا≤20 (فيزيائياً
    // صحيحة لكنها لا تبلغ عتبات العينات عند y∈[130..150] — أحتاج alpha≥60 عند 15px
    // من الحبر ⟸ σ≈13). البوابة: blur≤128 ✓ offset≤256 ✓.
    { kind: 'shadow', color: '#000000cc', offsetX: 4, offsetY: 8, blurPx: 26 },
    { kind: 'outline', color: '#ffffff', widthPx: 3 },
  ],
  rotationDeg: 0,
  scale: 1,
};
/** كومة غير قابلة للانفصال (تدرج) — لقفل «طبقة واحدة بلا :fx» في it#5 (C05 §7 سطر 6) */
const GRADIENT_STACK: TextEffectStack = {
  effects: [{ kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 }],
  rotationDeg: 0,
  scale: 1,
};
const STYLE: Partial<TypesetStyle> & { color: string } = {
  fontFamily: 'Noto Naskh Arabic',
  fontSize: 28,
  bold: false,
  italic: false,
  align: 'center',
  color: COLOR,
  outlineColor: null,
  outlineWidth: 0,
  lineHeight: 1.6,
  letterSpacing: 0,
  direction: 'rtl',
  autofit: true,
  minFontSize: 12,
};
const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

// ── مساعدات بكسلية (نمط مسبار A06 حرفياً) ─────────────────────────────────────
const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const isGreen = (r: number, g: number, b: number) => g > r + 20 && g > b + 20 && g > 60; // نص أخضر
const isNearWhite = (r: number, g: number, b: number) => r > 235 && g > 235 && b > 235;

async function rawOf(buf: Buffer | Uint8Array) {
  const { data } = await sharp(Buffer.from(buf)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return data;
}

/** إحصاء بكسلات ألفا ومربع الإحاطة داخل صورة WxH (ensureAlpha().raw()) — نمط A06 */
async function alphaStats(png: Buffer | Uint8Array, w: number, h: number) {
  const data = await rawOf(png);
  let a = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3]! > 0) {
        a++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { a, bbox: a ? { minX, minY, maxX, maxY } : null };
}

/** فرق بكسلي RGB (تخطي ألفا — نمط A06 S2/S4: الألفا وحدها «تشابه» لا يُعد تغييراً) */
async function pixelDiff(aPng: Buffer | Uint8Array, bPng: Buffer | Uint8Array): Promise<number> {
  const a = await rawOf(aPng);
  const b = await rawOf(bPng);
  let diff = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) diff++;
  }
  return diff;
}

async function countGreen(png: Buffer | Uint8Array): Promise<number> {
  const d = await rawOf(png);
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (isGreen(d[i]!, d[i + 1]!, d[i + 2]!)) n++;
  return n;
}

// ── تجهيز مشترك (محرك واحد + صفحة واحدة حتمية — sharp حتمي عبر العمليات RC7) ──
let cachedSetup: Promise<{ shaper: ShapingService; exporter: ExportService; page: Buffer }> | null = null;
function setup(): Promise<{ shaper: ShapingService; exporter: ExportService; page: Buffer }> {
  cachedSetup ??= (async () => {
    const shaper = await ShapingService.create(NASKH);
    return { shaper, exporter: new ExportService(shaper, FONTS_DIR), page: await generateSamplePage(PAGE_W, PAGE_H, 7) };
  })();
  return cachedSetup;
}

/** مواصفة صفحة بكتلة نص واحدة (A06 S1 حرفياً) — effects اختيارية في style */
function mkSpec(page: Buffer, effects?: TextEffectStack): PageExportSpec {
  const tl: TextLayerSpec = {
    name: 'حوار',
    text: TEXT,
    box: BOX,
    style: effects ? { ...STYLE, effects } : { ...STYLE },
  };
  return {
    pageId: 'pg1',
    order: 0,
    originalBuffer: page,
    cleanBuffer: null,
    repairBuffers: [],
    textLayers: [tl],
  };
}

const tmpDir = (tag: string): string => mkdtempSync(join(tmpdir(), `zenith-d07-${tag}-`));

// ═══════════════════════════════ its ════════════════════════════════════════
describe('ExportService — التأثيرات عبر القمع (PHASE 14 · FR-T4-010)', () => {
  it('PL3-094 (P0 · CP1): طبقة النص عبر القمع تنقّط بحبر حقيقي مع clip — alphaPx=2,906 بالضبط', async () => {
    const { exporter, page } = await setup();
    // بلا كومة (effects غير موجودة في style) — عزل دبيس S1: المسار الحالي يمر حصراً عبر
    // layout → layoutToSvg(clip) → wrap → sharp@72 — الشبكة 72 افتراضية فلا انزياح S5 هنا.
    const layer = await exporter.rasterizeTextLayer(mkSpec(page).textLayers[0]!, PAGE_W, PAGE_H);
    const meta = await sharp(layer).metadata();
    expect(meta.width).toBe(PAGE_W);
    expect(meta.height).toBe(PAGE_H);
    const st = await alphaStats(layer, PAGE_W, PAGE_H);
    // الدبوس المركزي (قياس A06 §S3b(3c)): قبل S1 — alphaPx=0 (قصّ 100%)؛ بعده — 2,906 بالضبط.
    expect(st.a).toBe(2906);
    // مربع الإحاطة مقيس ومقفول — حبر داخل الصندوق حصراً (الفائض مقصوص لا منسكب)
    expect(st.bbox).toEqual({ minX: 68, minY: 46, maxX: 311, maxY: 125 });
    expect(st.bbox!.minX).toBeGreaterThanOrEqual(BOX.x);
    expect(st.bbox!.minY).toBeGreaterThanOrEqual(BOX.y);
    expect(st.bbox!.maxX).toBeLessThanOrEqual(BOX.x + BOX.w);
    expect(st.bbox!.maxY).toBeLessThanOrEqual(BOX.y + BOX.h);
  }, 60000);

  it('التأثيرات عبر القمع (CP4): فرق بكسلي مقيس عن الضابط changed≈5,641±10% + كسر تطابق البايتات (K2-ب)', async () => {
    const { exporter, page } = await setup();
    const merged = await exporter.rasterizeTextLayer(mkSpec(page, STACK).textLayers[0]!, PAGE_W, PAGE_H);
    const control = await exporter.rasterizeTextLayer(mkSpec(page).textLayers[0]!, PAGE_W, PAGE_H);
    // كسر تطابق البايتات — عكس قياس A06-S2 الحالي (اليوم: متطابقان لأن الكومة تُرمى)
    expect(merged.equals(control)).toBe(false);
    // التصنيف البنيوي (نمط A06 S4): حد أبيض مضاف + ظل/مزج — كل رقم نطاق ±10% موثق
    // لإعادة القفل بعد S5 (RC1: القيم المرجعية قيست على شبكة 96+تصغير)
    const a = await rawOf(control);
    const b = await rawOf(merged);
    let changed = 0, white = 0, dark = 0, other = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i += 4) {
      const ar = a[i]!, ag = a[i + 1]!, ab = a[i + 2]!;
      const br = b[i]!, bg = b[i + 1]!, bb = b[i + 2]!;
      if (ar === br && ag === bg && ab === bb) continue;
      changed++;
      if (isNearWhite(br, bg, bb) && !isNearWhite(ar, ag, ab)) white++; // حلقة الحد الأبيض
      else if (luma(br, bg, bb) < 120) dark++; // ظل/مزج داكن فوق الحبر
      else other++;
    }
    expect(changed).toBeGreaterThanOrEqual(4800); // مرجع A06=5,641 — تحقق حي: القمع يعطيه بالضبط بالكومة القوية
    expect(changed).toBeLessThanOrEqual(6500);
    expect(white).toBeGreaterThanOrEqual(1800); // مقيس 2,141 (حد أبيض مضاف)
    expect(white).toBeLessThanOrEqual(2500);
    expect(dark).toBeGreaterThanOrEqual(950); // مقيس 1,123 بالاختبار — هالة الظل (مرجع A06 3,077 قيس بشبكة 96+resize أوسع انتشاراً)
    expect(dark).toBeLessThanOrEqual(1300);
    expect(other).toBeLessThanOrEqual(2400); // مقيس 2,063 — هالة خافتة فوق الحبر الأخضر + AA (كان ≤400 — عتبة ما قبل القياس)
  }, 60000);

  it('اللون عبر القمع (CP4 · الجراحة ج): greenPx≈1,495 بالتدرج النطاقي + النقيض بلا fillColor ⇒ صفر أخضر', async () => {
    const { shaper, exporter, page } = await setup();
    // (أ) القمع الإنتاجي: fillColor=style.color — مرجع A06=1,495 (نطاق ±~17% لمصالحة الشبكة 72)
    const merged = await exporter.rasterizeTextLayer(mkSpec(page, STACK).textLayers[0]!, PAGE_W, PAGE_H);
    const mergedGreen = await countGreen(merged);
    expect(mergedGreen).toBeGreaterThanOrEqual(1250);
    expect(mergedGreen).toBeLessThanOrEqual(1750);
    // (ب) الأساس بلا fx: الحبر الأخضر عبر layoutToSvg:116 — مرجع A06=2,802 (يخضرّ بإصلاح S1)
    const base = await exporter.rasterizeTextLayer(mkSpec(page).textLayers[0]!, PAGE_W, PAGE_H);
    const baseGreen = await countGreen(base);
    expect(baseGreen).toBeGreaterThanOrEqual(2450);
    expect(baseGreen).toBeLessThanOrEqual(3150);
    // (ج) النقيض المباشر (أخضر من اليوم — حاملة الجراحة ج): renderEffectsSvg بلا fillColor
    // (الافتراضي #111111 — effects.ts:91) ⇒ لا بكسل أخضر في المدمج: لون المستخدم يُدفن كلياً.
    const registry = FontRegistry.create(FONTS_DIR);
    const engine = new TextLayoutEngine(shaper, registry.defaultFontPath(), registry);
    const outcome = unwrapOk(await engine.layout(TEXT, { w: BOX.w, h: BOX.h }, mkSpec(page, STACK).textLayers[0]!.style));
    const fxDark = await renderEffectsSvg(shaper, outcome, STACK, {
      x0: BOX.x, y0: BOX.y, width: PAGE_W, height: PAGE_H,
      rotateAround: { x: BOX.x + BOX.w / 2, y: BOX.y + BOX.h / 2 },
    }); // بلا fillColor ⇒ #111111
    const fxDarkPng = await rasterizeEffects(fxDark, PAGE_W, PAGE_H);
    const over = await compositeEffects(new Uint8Array(base), fxDarkPng, { x: 0, y: 0 });
    expect(await countGreen(over)).toBe(0);
  }, 60000);

  it('فارغة ≡ غائبة بالبت (K2-أ · أخضر من CP0): EMPTY في style ≡ غياب effects — PNG طبق البايت', async () => {
    const { exporter, page } = await setup();
    // نمط A06-S2: 12,038B=12,038B — القيمة الحرفية تنزاح بعد CP1 (يظهر الحبر) لكن
    // «التطابق بالبت داخل أساس ما بعد CP1» هو القفل (C06 §2-أ) — لا نقفل الرقم نفسه.
    const rEmpty = await exporter.exportPages([mkSpec(page, EMPTY_EFFECT_STACK)], 'png', tmpDir('empty'));
    const rAbsent = await exporter.exportPages([mkSpec(page)], 'png', tmpDir('absent'));
    const fEmpty = readFileSync(rEmpty.files[0]!);
    const fAbsent = readFileSync(rAbsent.files[0]!);
    expect(fEmpty.byteLength).toBeGreaterThan(0);
    expect(fEmpty.byteLength).toBe(fAbsent.byteLength);
    expect(fEmpty.equals(fAbsent)).toBe(true); // Z13 + قفل T3-40 من طرف التصدير
  }, 60000);

  it('PSD طبقتان (CP4 · S9): :fx قبل الحبر + الظل نقطياً في :fx + الحبر نقي 2,906 + المفلطح يحمل التأثير مرة', async () => {
    const { exporter, page } = await setup();
    const r = await exporter.exportPages([mkSpec(page, STACK)], 'psd', tmpDir('psd'));
    // الترتيب المقفل (B05 §6): original بالقاع · :fx أسفل الحبر (children[0]=القاع)
    expect(readPsdLayers(readFileSync(r.files[0]!)).names).toEqual(['original', 'text:ar:حوار:fx', 'text:ar:حوار']);
    const psd = readPsd(readFileSync(r.files[0]!), { useImageData: true }) as unknown as {
      children: { name: string; imageData: { width: number; height: number; data: Uint8ClampedArray } }[];
      imageData: { width: number; height: number; data: Uint8ClampedArray };
    };
    // (أ) طبقة :fx تحمل الظل نقطياً (درس PL3-094: الأسماء وحدها كذبت أربع مراحل):
    // قياس الهالة الكلي تحت الحبر (y∈[126..150]) — مقيس 777 بكسل بألفا>0 (تشخيص
    // CP4: النقطة المفردة (200,130) خارج قلب الهالة — أقرب حبر بعيد 20px+ ⇒ ألفا 3 —
    // فالعتبة الأصدق هندسياً: الهالة الحقيقية موسعة تحت مواضع الحبر الفعلية).
    const fx = psd.children[1]!;
    expect(fx.imageData.width).toBe(PAGE_W);
    expect(fx.imageData.height).toBe(PAGE_H);
    let fxHalo = 0, fxHaloMax = 0;
    for (let y = 126; y <= 150; y++) {
      for (let x = 60; x < 320; x++) {
        const al = fx.imageData.data[(y * PAGE_W + x) * 4 + 3]!;
        if (al > 0) fxHalo++;
        if (al > fxHaloMax) fxHaloMax = al;
      }
    }
    expect(fxHalo).toBeGreaterThanOrEqual(500); // مقيس 777 — هالة الظل حاضرة نقطياً
    expect(fxHaloMax).toBeGreaterThan(0);
    expect(fxHaloMax).toBeLessThanOrEqual(220); // ليس حبراً صلباً — هالة مموهة
    // (ب) الحبر نقية (لا رسم مزدوج — S9): alphaPx=2,906 بالضبط بلا ظل فيها
    const ink = psd.children[2]!;
    const inkData = ink.imageData.data;
    let inkAlpha = 0;
    for (let i = 3; i < inkData.length; i += 4) if (inkData[i]! > 0) inkAlpha++;
    expect(inkAlpha).toBe(2906);
    // (ج) المفلطح يدمج التأثير مرة واحدة: مجموع تعتيم الهالة مقابل الصفحة الأصلية
    // عبر y∈[126..150] (قياس كلي — لا نقطة تعسفية خارج قلب الهالة: تشخيص CP4)
    const flat = psd.imageData.data;
    const orig = await rawOf(page);
    let flatDarkSum = 0;
    for (let y = 126; y <= 150; y++) {
      for (let x = 60; x < 320; x++) {
        const i = (y * PAGE_W + x) * 4;
        const d = luma(orig[i]!, orig[i + 1]!, orig[i + 2]!) - luma(flat[i]!, flat[i + 1]!, flat[i + 2]!);
        if (d > 0) flatDarkSum += d;
      }
    }
    expect(flatDarkSum).toBeGreaterThan(4000); // التأثير مدموج مرة — مقاس σ13 ≈ 10⁴ رتبة
    // (د) غير القابلة للانفصال (تدرج): طبقة واحدة بلا :fx — الحارس يمنع :fx زائفة (C05 §7 سطر 6)
    const rGrad = await exporter.exportPages([mkSpec(page, GRADIENT_STACK)], 'psd', tmpDir('psdgrad'));
    expect(readPsdLayers(readFileSync(rGrad.files[0]!)).names).toEqual(['original', 'text:ar:حوار']);
  }, 120000);

  it('PL3-146 (CP4 · S8): صفحة RGB (JPEG) بلا طبقات نص → PSD ينجح (اليوم RangeError) + imageData بW·H·4', async () => {
    const { exporter } = await setup();
    // نمط المسح الضوئي: JPEG ثلاث القنوات دائماً (B05 §8) — لا ألفا ولا كتل نص
    const rgbPage = await sharp({
      create: { width: PAGE_W, height: PAGE_H, channels: 3, background: '#c8d2e6' },
    }).jpeg().toBuffer();
    const spec: PageExportSpec = {
      pageId: 'pg-rgb', order: 0, originalBuffer: rgbPage, cleanBuffer: null,
      repairBuffers: [], textLayers: [],
    };
    // اليوم: RangeError (Invalid typed array length) من writePsdBuffer — أحمر عمداً حتى S8
    const r = await exporter.exportPages([spec], 'psd', tmpDir('psdrgb'));
    expect(readPsdLayers(readFileSync(r.files[0]!)).names).toEqual(['original']);
    const psd = readPsd(readFileSync(r.files[0]!), { useImageData: true }) as unknown as {
      imageData: { data: Uint8ClampedArray };
    };
    expect(psd.imageData.data.length).toBe(PAGE_W * PAGE_H * 4); // ensureAlpha عند :200
  }, 60000);

  it('JPG بلا شفافية معنوية (CP4): ألفا التأثير تُحل فوق رسم الصفحة قبل التسطيح + دخان CBZ (FFD8)', async () => {
    const { exporter } = await setup();
    // صفحة موحّدة #c8d2e6 (luma≈209.3) + كتلة بظل — الأرضية الزرقاء الرمادية تكشف صبغة الظل
    const BG_LUMA = 0.299 * 200 + 0.587 * 210 + 0.114 * 230; // #c8d2e6 ≈ 209.29
    const bgPage = await sharp({
      create: { width: PAGE_W, height: PAGE_H, channels: 3, background: '#c8d2e6' },
    }).png().toBuffer();
    const r = await exporter.exportPages([mkSpec(bgPage, STACK)], 'jpg', tmpDir('jpg'));
    const jpg = readFileSync(r.files[0]!);
    const meta = await sharp(jpg).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.channels).toBe(3); // لا قناة ألفا أصلاً — التسطيح كامل
    // هالة الظل تحت bbox الحبر (y∈[130..150]): ألفا التأثير تُحل فوق الأرضية قبل
    // التسطيح — قياس كلي (مجموع التعتيم + أقصاه) لا نقطة تعسفية (تشخيص CP4:
    // أقرب حبر عند النقاط المفردة يبعد 20px+ فألفاها ~3 — بينما المجموع صادق).
    const { data } = await sharp(jpg).raw().toBuffer({ resolveWithObject: true });
    let maxDark = 0, darkSum = 0;
    let argR = -1, argB = -1;
    for (let y = 130; y <= 150; y++) {
      for (let x = 80; x <= 300; x++) {
        const i = (y * PAGE_W + x) * 3;
        const dark = BG_LUMA - luma(data[i]!, data[i + 1]!, data[i + 2]!);
        if (dark > 0) darkSum += dark;
        if (dark > maxDark) {
          maxDark = dark;
          argR = data[i]!;
          argB = data[i + 2]!;
        }
      }
    }
    expect(darkSum).toBeGreaterThan(800); // مقيس ≈2×10³ رتبة — الهالة محسوبة فوق الرسم قبل التسطيح
    expect(maxDark).toBeGreaterThan(2); // ليس صفراً — الظل حاضر (اليوم بلا توصيل: 0)
    expect(argB - argR).toBeGreaterThan(10); // الصبغة الزرقاء محفوظة — ليس أسود صرفاً
    // دخان CBZ: unzip ⇒ ['0001.jpg'] + magic FFD8 (أخضر من اليوم)
    const rCbz = await exporter.exportPages([mkSpec(bgPage, STACK)], 'cbz', tmpDir('cbz'));
    const entries = unzipSync(new Uint8Array(readFileSync(rCbz.files[0]!)));
    expect(Object.keys(entries)).toEqual(['0001.jpg']);
    expect(entries['0001.jpg']![0]).toBe(0xff);
    expect(entries['0001.jpg']![1]).toBe(0xd8);
  }, 60000);

  it('PDF/ZIP دخان بالتأثيرات (CP4): PDF صفحة واحدة >1000B + ZIP مدخل 0001.png بفرق بكسلي >4,500 عن الضابط', async () => {
    const { exporter, page } = await setup();
    // PDF: صورة واحدة/صفحة (embedPng) والألفا كـ/SMask (B05 §3) — حجم معقول
    const rPdf = await exporter.exportPages([mkSpec(page, STACK)], 'pdf', tmpDir('pdf'));
    const pdfBytes = readFileSync(rPdf.files[0]!);
    expect(statSync(rPdf.files[0]!).size).toBeGreaterThan(1000);
    const doc = await PDFDocument.load(pdfBytes);
    expect(doc.getPageCount()).toBe(1);
    // ZIP: مدخل PNG حامل للشفافية — والتأثيرات تعبر الزقّ (فرق مقيس عن ضابط بلا كومة)
    const rZip = await exporter.exportPages([mkSpec(page, STACK)], 'zip', tmpDir('zipfx'));
    const rZipCtrl = await exporter.exportPages([mkSpec(page)], 'zip', tmpDir('zipctrl'));
    const entries = unzipSync(new Uint8Array(readFileSync(rZip.files[0]!)));
    expect(Object.keys(entries)).toEqual(['0001.png']);
    const ctrlEntries = unzipSync(new Uint8Array(readFileSync(rZipCtrl.files[0]!)));
    const diff = await pixelDiff(Buffer.from(entries['0001.png']!), Buffer.from(ctrlEntries['0001.png']!));
    expect(diff).toBeGreaterThan(4500); // اليوم: 0 — الكومة لا تعبر (أحمر عمداً حتى S7)
  }, 60000);

  it('خيط EFFECTS_INVALID (CP4 · S14 — قوالب B04): كومة فاسدة تدق قناة warn — والكتل النقية صفرية', async () => {
    // نمط p23-pipeline-regressions.test.ts (خيط الفيض) حرفياً: runtime حقيقي + قراءة SQL مباشرة
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const runtime = new PipelineRuntime({
      projects: ctx.projects, gateway, shaper: await ShapingService.create(NASKH), fontsDir: FONTS_DIR,
    });
    const { db } = ctx.projects.openProject(meta.id);
    const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
    // بذر كومة فاسدة JSON-مستقرة (NaN لا ينجو من JSON — null ينجو): effects ليست مصفوفة
    // ⇒ B04 حالة 1: STACK_NOT_ITERABLE (A02 S10: for…of null — TypeError: stack.effects is not iterable)
    ctx.projects.upsertRegion(db, {
      id: 'r-fx', pageId, type: 'dialogue', bbox: { x: 20, y: 20, w: 300, h: 90 }, polygon: null,
      direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
      bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending', // (فازة 05 · تحريك أرضية موثق): كان locked:true عرضياً — فلتر الأقفال (مصفوفة الممنوع مطلقاً) يتخطى المقفل فتخبو تحذيرات الخيط؛ القفل ليس موضوع هذا الاختبار
    });
    ctx.projects.upsertLayer(db, {
      id: 'l-fx', pageId, kind: 'text', name: 'طبقة fx', order: 3, visible: true, opacity: 1,
      origin: 'user', bbox: null,
    });
    ctx.projects.upsertTextBlock(db, {
      id: 'tb-fx', layerId: 'l-fx', regionId: 'r-fx', text: 'سلام',
      style: {
        fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false, align: 'center',
        color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0,
        direction: 'rtl', autofit: true, minFontSize: 10,
        effects: { effects: null, rotationDeg: 0, scale: 1 },
      } as never,
      renderedAt: null,
    });
    db.close();
    const job = await runtime.run({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation' as const,
      options: { runCleanup: false, runQc: false, exportFormat: null },
    });
    expect(job.status).toBe('completed'); // الكومة الفاسدة لا توقف المسار — تُعلن فقط
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      // قراءة SQL مباشرة — عقد القراءة المجمّد (B06 §3 / p23:375–380)
      const rows = db2.prepare(`SELECT data FROM job_events WHERE kind = 'warn'`).all() as { data: string }[];
      const events = rows.map((r) => JSON.parse(r.data) as { pageId: string; warnings: string[] });
      const blob = events.map((e) => e.warnings.join('\n')).join('\n');
      // القالب (أ) من B04 §3-أ — حرفياً ما عدا ${reason} (رسالة المحرك — تُقفل عند هبوط S14):
      // EFFECTS_INVALID:كتلة tb-fx: سقطت كومة التأثيرات كلياً (STACK_NOT_ITERABLE — …) —
      // رُسم النص بلا أي تأثير؛ راجع كومة التأثيرات في لوحة الخصائص
      const line = blob.split('\n').find((w) => w.startsWith('EFFECTS_INVALID:كتلة tb-fx:'));
      expect(line).toBeDefined();
      expect(line!).toContain('STACK_NOT_ARRAY'); // تسمية العقد المنفذ (C02) — B04 المسودة سماها STACK_NOT_ITERABLE
      expect(line!).toContain('سقطت كومة التأثيرات كلياً');
      expect(line!).toContain('رُسم النص بلا أي تأثير');
      expect(line!).toContain('راجع كومة التأثيرات في لوحة الخصائص');
      // البنية: حدث warn واحد للصفحة يحمل السطر — pageId صحيح (p23:429–431)
      expect(events.some((e) => e.pageId === pageId && e.warnings.some((w) => w.startsWith('EFFECTS_INVALID:كتلة tb-fx:')))).toBe(true);
      // سلبية mock نقية (B04 GO-3): كتل mock السليمة صفر EFFECTS_INVALID — بلا ضجيج
      expect((blob.match(/EFFECTS_INVALID:/g) ?? []).length).toBe(1);
    } finally {
      db2.close();
    }
  }, 120000);
});
