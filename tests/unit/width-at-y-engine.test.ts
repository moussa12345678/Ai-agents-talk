// تكامل محرك widthAtY — بطارية PHASE 20 · P20-R4 (ADR-0022 · عقد A06/C02)
// ------------------------------------------------------------------------
// نطاق البطارية: **خصائص المحرك** على مسار الشكل (shapeProfile) — لا حالات
// مفردة (الكوربوس v9 · T3-51..56 يقفل الحالات المفردة في typography-corpus) —
// تغطي: الهوية الرجعية للأسلاف (الغائب ≡ undefined صراحة)، توسيط كتلة الأسطر
// رأسياً، البانديات السطرية في اللف، المسح الهابط وسقف مسابره وبرهان
// first-fit بالقوة الغاشمة، صدق الانحطاط وعدم قبول المنحط أبداً، عزل
// styleHash (FR-T4-016)، دبابيس المصدر لخيط المتصلين الثلاثة (fit≡export)،
// والحتمية ×2 بمحركين طازجين.
//
// سياسة الأرقام (قاعدة A07-2 — مقيس لا مخترع): كل رقم أدناه قُيس بتشغيل مسبار
// حي فوق المحرك الجراحي نفسه (harfbuzzjs WASM · NotoNaskhArabic-VF · hhea
// asc=1069/desc=−634/upem=1000) قبل تثبيته — لا قيمة مقدَّرة بالتخمين.
// نمط الإعداد: floor-autofit.test.ts + padding-geometry.test.ts —
// ShapingService.create(NASKH) → new TextLayoutEngine(shaper, NASKH)؛
// NASKH من tests/helpers/context. دبوس المصدر بنمط schema-mirror
// (export-channel-parity.test.ts: readFileSync + تطبيع CRLF).
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import {
  DEFAULT_TYPESET_STYLE,
  ENGINE_VERSION,
  buildCacheKey,
  firstBaselineOffset,
  inkHeightOf,
  type LayoutBox,
  type TextLayoutResult,
  type TypesetStyle,
} from '@shared/typesetting/model';
import {
  AUTOFIT_MAX_PROBES,
  bandInterval,
  boundedGrid,
  widthAtY,
  type WritableShape,
} from '@shared/typesetting/bubbleShape';
import { FONTS_DIR, NASKH } from '../helpers/context';

// ── عدة القياس (حرفياً كما في المسبار — كل القيم أدناها مقيسة عليها) ──────────
const SC = join(FONTS_DIR, 'NotoSansSC-Regular.ttf'); // سلسلة احتياط CJK بمسار مباشر
/** القطع الناقص المرجعي: بطن 150px عند y=50 وأطراف صفرية عند y=0/100. */
const ELL: WritableShape = { kind: 'ellipse', a: 75, b: 50, cx: 75, cy: 50 };
const BOX: LayoutBox = { w: 150, h: 100 };
/** حشية رأسية صرفة (18/18) — تضيّق الشريط لـ64 دون لمس البانديات الأفقية. */
const PADV = { top: 18, right: 0, bottom: 18, left: 0 };
const T2 = 'سلام عليكم ورحمة الله';
const T3 = 'هذا نص عربي يلتف داخل القطع إلى ثلاثة أسطر';
/** 49 كلمة (مقيس words=49) — استحالة تتسع رأسياً في 150×100 عند كل حجم ≥10. */
const LONG33 =
  'ذهب الطفل إلى المدرسة صباحا ومعه كتابه الجديد فقال له المعلم أحسنت يا بني على الحضور المبكر ثم بدأ الدرس الأول في القراءة والكتابة وكان الطفل يسمع بعناية كبيرة ويسأل عن كل ما لا يفهمه وبعد انتهاء الدرس شكر المعلم تلاميذه وخرجوا إلى الساحة يلعبون معا في فرح وسرور';

// ── بنى الملخص — البطارية كلها تُحصد في JSON واحد قابل للمقارنة الحتمية ──────
interface LegacyCase {
  name: string;
  text: string;
  box: LayoutBox;
  style: Partial<TypesetStyle>;
}
interface LegacyOutcome {
  name: string;
  /** JSON الناتج كاملاً (cacheKey مستثنى بمحوّل) — الغائب ≡ undefined الصريح */
  identical: boolean;
  /** حتى المفتاح نفسه (textHash/fontKey/styleHash/engineVersion) لا يتحرك */
  cacheKeyIdentical: boolean;
  probesAbsent: boolean;
  probesExplicitUndef: boolean;
  styleHashIdentity: boolean;
  fs: number;
  n: number;
  overflow: boolean;
  kashidaWarnings: string[];
  ltrSegmentCount: number;
  scFallbackUsed: boolean;
  tofuCount: number;
}
interface BandRow {
  k: number;
  x0: number;
  x1: number;
  w: number;
  lineW: number;
  segX: number;
  x1MinusLineW: number;
  spanWithinBand: boolean;
  widthWithinBand: boolean;
}
interface BruteRow {
  s: number;
  fits: boolean;
  n: number;
  overflow: boolean;
  ink: number;
}
interface ScanOutcome {
  fs: number;
  n: number;
  probes: number;
  overflow: boolean;
  visualOverflow: boolean;
  blockTop: number;
  widths: number[];
  baselines: number[];
  heightPx: number;
  floor: number;
  brute: BruteRow[];
  fittingSet: number[];
  answerFits: boolean;
  noLargerFits: boolean;
}
interface BatterySummary {
  engineVersion: string;
  probesCap: number;
  metrics: { upem: number; ascender: number; descender: number; lineGap: number };
  grid: number;
  legacy: LegacyOutcome[];
  centering2: { n: number; blockTop: number; fbo: number; expectedB0: number; b0: number; b1: number; h: number; widths: number[] };
  centering3: { n: number; blockTop: number; fbo: number; expectedB0: number; baselines: number[]; h: number; widths: number[] };
  bands: BandRow[];
  scanBig: ScanOutcome;
  scanSmall: ScanOutcome;
  degradation: {
    fs: number; n: number; overflow: boolean; probes: number; widths: number[];
    maxW: number; minW: number; blockTop: number; emergencyBreaks: boolean;
    visualOverflow: boolean; heightPx: number;
  };
  neverFalseClean: Array<{ fs: number; overflow: boolean; floor: number; cleanOrFloor: boolean }>;
  styleHash: {
    no: string; yes: string; yesU: string; a60: string; reorder: string; fieldOrder: string;
    liveNo: string; liveYes: string;
    absentEqUndefined: boolean; profileIsolates: boolean; differentAIsolates: boolean;
    keyOrderSensitive: boolean; fieldOrderSensitive: boolean; liveDiffer: boolean; mirrorEqLive: boolean;
  };
  pins: {
    runtimeShapeProfile: boolean; runtimeEffectAwareProfile: number; runtimeMergePad: number;
    ipcShapeProfile: boolean; ipcEffectAwareProfile: number; ipcMergePad: number;
    agentProfile20: boolean; agentEffectAwareProfile: number; agentMergePad: number;
  };
}

// ── المحرك طازجاً لكل تشغيلة (نمط padding-geometry.test.ts:22-25) ────────────
const mk = async () => {
  const shaper = await ShapingService.create(NASKH);
  return { shaper, engine: new TextLayoutEngine(shaper, NASKH) };
};

/** JSON للناتج عدا cacheKey — محوّل يسقط الحقل (عقد المقارنة الكاملة). */
const jsonNoCacheKey = (r: TextLayoutResult): string =>
  JSON.stringify(r, (_k, v) => (_k === 'cacheKey' ? undefined : v));

// ── البطارية كاملة — تُشغَّل مرتين (الحتمية ×2) وتُحصد في ملخص واحد ──────────
async function runBattery(): Promise<BatterySummary> {
  const { shaper, engine } = await mk();
  const metrics = await shaper.fontMetrics(NASKH);
  const grid = boundedGrid(Math.min(BOX.w, BOX.h));

  // ═══ (1) كناري هوية الأسلاف: shapeProfile الغائب ≡ undefined صراحة ═══
  const legacyCases: LegacyCase[] = [
    {
      name: 'padding-quad',
      text: 'هذا نص عربي طويل جداً لاختبار خاصية الملاءمة التلقائية داخل فقاعة حوار صغيرة نسبياً.',
      box: { w: 180, h: 90 },
      style: {
        fontSize: 30, minFontSize: 10, lineHeight: 1.5, align: 'center', direction: 'rtl', autofit: true,
        padding: { top: 4, right: 6, bottom: 4, left: 10 },
      },
    },
    {
      name: 'justify-kashida',
      text: 'كلمة كلمة كلمة',
      box: { w: 120, h: 200 },
      style: { fontSize: 32, minFontSize: 10, lineHeight: 1.5, align: 'justify', direction: 'rtl', autofit: false },
    },
    {
      name: 'mixed-cjk-fallback',
      text: 'مرحبا بالعالم ثم 你好世界 مرة أخرى',
      box: { w: 160, h: 200 },
      style: { fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, fallbacks: [SC] },
    },
    {
      name: 'autofit-binary',
      text: 'هذا نص عربي طويل جداً لاختبار خاصية الملاءمة التلقائية داخل فقاعة حوار صغيرة نسبياً مقارنة بمحتوى النص الكامل.',
      box: { w: 180, h: 90 },
      style: { fontSize: 30, minFontSize: 10, lineHeight: 1.5, align: 'center', direction: 'rtl', autofit: true },
    },
    {
      name: 'paragraphs',
      text: 'سطر أول هنا\nفقرة ثانية أطول قليلاً\n\nالفقرة الأخيرة',
      box: { w: 140, h: 200 },
      style: { fontSize: 16, minFontSize: 8, lineHeight: 1.5, align: 'end', direction: 'rtl', autofit: false },
    },
  ];
  const legacy: LegacyOutcome[] = [];
  for (const c of legacyCases) {
    const a = unwrapOk(await engine.layout(c.text, c.box, c.style));
    const b = unwrapOk(await engine.layout(c.text, c.box, { ...c.style, shapeProfile: undefined }));
    const hA = buildCacheKey(c.text, NASKH, { ...DEFAULT_TYPESET_STYLE, ...c.style }).styleHash;
    const hB = buildCacheKey(c.text, NASKH, { ...DEFAULT_TYPESET_STYLE, ...c.style, shapeProfile: undefined }).styleHash;
    legacy.push({
      name: c.name,
      identical: jsonNoCacheKey(a) === jsonNoCacheKey(b),
      cacheKeyIdentical: JSON.stringify(a.cacheKey) === JSON.stringify(b.cacheKey),
      probesAbsent: a.autofitProbes === undefined,
      probesExplicitUndef: b.autofitProbes === undefined,
      styleHashIdentity: hA === hB,
      fs: a.fontSize,
      n: a.lines.length,
      overflow: a.overflow,
      kashidaWarnings: a.fontWarnings ?? [],
      ltrSegmentCount: a.lines.flatMap((l) => l.segments.filter((s) => s.dir === 'ltr')).length,
      scFallbackUsed: a.lines.some((l) => l.glyphs.some((g) => (g.fontPath ?? '').endsWith('NotoSansSC-Regular.ttf'))),
      tofuCount: a.tofu?.count ?? 0,
    });
  }

  // ═══ (2) التوسيط الرأسي — كتلتان ثابتتان في القطع نفسه ═══
  const two = unwrapOk(
    await engine.layout(T2, BOX, { fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, shapeProfile: ELL }),
  );
  const fbo2 = firstBaselineOffset(metrics, 20, 30);
  const bt2 = +(two.lines[0]!.baselineY - fbo2).toFixed(3);
  const centering2 = {
    n: two.lines.length,
    blockTop: bt2,
    fbo: +fbo2.toFixed(3),
    expectedB0: +((BOX.h - 2 * 20 * 1.5) / 2 + fbo2).toFixed(3),
    b0: +two.lines[0]!.baselineY.toFixed(2),
    b1: +two.lines[1]!.baselineY.toFixed(2),
    h: two.heightPx,
    widths: two.lines.map((l) => +l.width.toFixed(2)),
  };
  const three = unwrapOk(
    await engine.layout(T3, BOX, { fontSize: 16, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, shapeProfile: ELL }),
  );
  const fbo16 = firstBaselineOffset(metrics, 16, 24);
  const bt3 = +(three.lines[0]!.baselineY - fbo16).toFixed(3);
  const centering3 = {
    n: three.lines.length,
    blockTop: bt3,
    fbo: +fbo16.toFixed(3),
    expectedB0: +((BOX.h - 3 * 16 * 1.5) / 2 + fbo16).toFixed(3),
    baselines: three.lines.map((l) => +l.baselineY.toFixed(2)),
    h: three.heightPx,
    widths: three.lines.map((l) => +l.width.toFixed(2)),
  };

  // ═══ (3) البانديات السطرية — نفس حساب المحرك (blockTop المشتق + الدوال النقية) ═══
  const bands: BandRow[] = [];
  for (let k = 0; k < three.lines.length; k++) {
    const line = three.lines[k]!;
    const yTop = bt3 + k * 24;
    const yBottom = Math.min(yTop + 24, BOX.h);
    const iv = bandInterval(ELL, yTop, yBottom, BOX, grid);
    const bandW = iv.x1 - iv.x0;
    const segX = line.segments[0]!.x;
    bands.push({
      k,
      x0: +iv.x0.toFixed(3),
      x1: +iv.x1.toFixed(3),
      w: +bandW.toFixed(3),
      lineW: +line.width.toFixed(3),
      segX: +segX.toFixed(3),
      x1MinusLineW: +(iv.x1 - line.width).toFixed(3),
      spanWithinBand: segX >= iv.x0 - 0.001 && segX + line.width <= iv.x1 + 0.001,
      widthWithinBand: line.width <= bandW + 0.001,
    });
  }

  // ═══ (4) المسح الهابط + مرآة fits الدقيقة (القوة الغاشمة) ═══
  // مرآة fits (layout.ts:1082-1105) على ناتج التخطيط الثابت: ¬overflow ∧ أسطر>0
  // ∧ maxW>0 ∧ inkHeightOf ≤ wh+0.001 — نفس معادلة المحرك بلا إعادة بناء خاصة.
  const fitsMirror = (r: TextLayoutResult, s: number, wh: number): boolean =>
    r.overflow === false &&
    r.lines.length > 0 &&
    Math.max(...r.lines.map((l) => l.width)) > 0 &&
    inkHeightOf(r.lines.length, s, 1.5, metrics) <= wh + 0.001;
  const bruteOver = async (lo: number, hi: number, wh: number, padding?: { top: number; right: number; bottom: number; left: number }): Promise<BruteRow[]> => {
    const rows: BruteRow[] = [];
    for (let s = lo; s <= hi; s++) {
      const r = unwrapOk(
        await engine.layout(T2, BOX, {
          fontSize: s, minFontSize: lo, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
          ...(padding ? { padding } : {}), shapeProfile: ELL,
        }),
      );
      rows.push({ s, fits: fitsMirror(r, s, wh), n: r.lines.length, overflow: r.overflow, ink: +inkHeightOf(r.lines.length, s, 1.5, metrics).toFixed(3) });
    }
    return rows;
  };

  // المدى الهائل 512→10 (نافذة 503) — سقف المسابر + برهان first-fit الكامل
  const big = unwrapOk(
    await engine.layout(T2, BOX, { fontSize: 512, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: true, shapeProfile: ELL }),
  );
  const bigBrute = await bruteOver(10, 512, BOX.h);
  const bigFitting = bigBrute.filter((b) => b.fits).map((b) => b.s);
  const bigFbo = firstBaselineOffset(metrics, big.fontSize, big.fontSize * 1.5);
  const scanBig: ScanOutcome = {
    fs: big.fontSize,
    n: big.lines.length,
    probes: big.autofitProbes ?? -1,
    overflow: big.overflow,
    visualOverflow: big.visualOverflow === true,
    blockTop: +(big.lines[0]!.baselineY - bigFbo).toFixed(3),
    widths: big.lines.map((l) => +l.width.toFixed(2)),
    baselines: big.lines.map((l) => +l.baselineY.toFixed(2)),
    heightPx: big.heightPx,
    floor: Math.max(4, Math.min(10, 512)),
    brute: bigBrute,
    fittingSet: bigFitting,
    answerFits: bigFitting.includes(big.fontSize),
    noLargerFits: bigFitting.every((s) => s <= big.fontSize),
  };

  // النطاق الضيق 20→18 (step=1) — كل عدد صحيح مسباراً؛ الحشية الرأسية تجعل
  // fs=20 يفشل حبرياً (ink 64.06 > wh=64.001) بينما 19 يلائم
  const small = unwrapOk(
    await engine.layout(T2, BOX, { fontSize: 20, minFontSize: 18, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: true, padding: PADV, shapeProfile: ELL }),
  );
  const smallBrute = await bruteOver(18, 20, BOX.h - PADV.top - PADV.bottom, PADV);
  const smallFitting = smallBrute.filter((b) => b.fits).map((b) => b.s);
  const smallFbo = firstBaselineOffset(metrics, small.fontSize, small.fontSize * 1.5);
  const scanSmall: ScanOutcome = {
    fs: small.fontSize,
    n: small.lines.length,
    probes: small.autofitProbes ?? -1,
    overflow: small.overflow,
    visualOverflow: small.visualOverflow === true,
    blockTop: +(small.lines[0]!.baselineY - smallFbo).toFixed(3),
    widths: small.lines.map((l) => +l.width.toFixed(2)),
    baselines: small.lines.map((l) => +l.baselineY.toFixed(2)),
    heightPx: small.heightPx,
    floor: Math.max(4, Math.min(18, 20)),
    brute: smallBrute,
    fittingSet: smallFitting,
    answerFits: smallFitting.includes(small.fontSize),
    noLargerFits: smallFitting.every((s) => s <= small.fontSize),
  };

  // ═══ (5) صدق الانحطاط — استحالة رأسية عند كل حجم ≥10 ═══
  const deg = unwrapOk(
    await engine.layout(LONG33, BOX, { fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: true, shapeProfile: ELL }),
  );
  const degFbo = firstBaselineOffset(metrics, deg.fontSize, deg.fontSize * 1.5);
  const degradation = {
    fs: deg.fontSize,
    n: deg.lines.length,
    overflow: deg.overflow,
    probes: deg.autofitProbes ?? -1,
    widths: deg.lines.map((l) => +l.width.toFixed(2)),
    maxW: +Math.max(...deg.lines.map((l) => l.width)).toFixed(2),
    minW: +Math.min(...deg.lines.map((l) => l.width)).toFixed(2),
    blockTop: +(deg.lines[0]!.baselineY - degFbo).toFixed(3),
    emergencyBreaks: deg.emergencyBreaks === true,
    visualOverflow: deg.visualOverflow === true,
    heightPx: deg.heightPx,
  };

  // ═══ (6) المنحط لا يُقبل أبداً — كل نواتج autofit+بروفايل في البطارية ═══
  const neverFalseClean = [
    { fs: scanBig.fs, overflow: scanBig.overflow, floor: scanBig.floor },
    { fs: scanSmall.fs, overflow: scanSmall.overflow, floor: scanSmall.floor },
    { fs: deg.fontSize, overflow: deg.overflow, floor: Math.max(4, Math.min(10, 20)) },
  ].map((r) => ({ ...r, cleanOrFloor: r.overflow === false || r.fs === r.floor }));

  // ═══ (7) عزل styleHash — بنمط buildCacheKey المباشر + المرآة الحية ═══
  const hashBase: TypesetStyle = {
    ...DEFAULT_TYPESET_STYLE,
    fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
  };
  const hNo = buildCacheKey('سلام', NASKH, hashBase).styleHash;
  const hYes = buildCacheKey('سلام', NASKH, { ...hashBase, shapeProfile: ELL }).styleHash;
  const hYesU = buildCacheKey('سلام', NASKH, { ...hashBase, shapeProfile: undefined }).styleHash;
  const hA60 = buildCacheKey('سلام', NASKH, { ...hashBase, shapeProfile: { kind: 'ellipse', a: 60, b: 50, cx: 75, cy: 50 } }).styleHash;
  // نفس القيم بترتيب مفاتيح مختلف داخل الشكل — سلوك JSON.stringify المقيس
  const ELL_REORDER: WritableShape = { a: 75, b: 50, cx: 75, cy: 50, kind: 'ellipse' };
  const hReorder = buildCacheKey('سلام', NASKH, { ...hashBase, shapeProfile: ELL_REORDER }).styleHash;
  // الحقل في أول النمط بدل آخره — موضع الإدراج داخل النمط نفسه
  const hFieldOrder = buildCacheKey('سلام', NASKH, {
    shapeProfile: ELL, ...DEFAULT_TYPESET_STYLE,
    fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
  }).styleHash;
  const liveNo = unwrapOk(
    await engine.layout('سلام', BOX, { fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false }),
  );
  const liveYes = unwrapOk(
    await engine.layout('سلام', BOX, { fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, shapeProfile: ELL }),
  );
  const styleHash = {
    no: hNo,
    yes: hYes,
    yesU: hYesU,
    a60: hA60,
    reorder: hReorder,
    fieldOrder: hFieldOrder,
    liveNo: liveNo.cacheKey!.styleHash,
    liveYes: liveYes.cacheKey!.styleHash,
    absentEqUndefined: hNo === hYesU,
    profileIsolates: hNo !== hYes,
    differentAIsolates: hYes !== hA60,
    keyOrderSensitive: hYes !== hReorder,
    fieldOrderSensitive: hYes !== hFieldOrder,
    liveDiffer: liveNo.cacheKey!.styleHash !== liveYes.cacheKey!.styleHash,
    mirrorEqLive: hNo === liveNo.cacheKey!.styleHash && hYes === liveYes.cacheKey!.styleHash,
  };

  // ═══ (8) دبابيس المصدر — الخيط الثلاثي (نمط schema-mirror) ═══
  const read = (...p: string[]): string =>
    readFileSync(join(process.cwd(), ...p), 'utf8').replace(/\r\n/g, '\n');
  const runtimeSrc = read('src', 'main', 'services', 'pipeline', 'runtime.ts');
  const ipcSrc = read('src', 'main', 'ipc.ts');
  const agentSrc = read('src', 'main', 'services', 'agent', 'zenithAgent.ts');
  const count = (src: string, re: RegExp): number => (src.match(re) ?? []).length;
  const pins = {
    runtimeShapeProfile: /shapeProfile:\s*effectAwareProfile\(/.test(runtimeSrc),
    runtimeEffectAwareProfile: count(runtimeSrc, /effectAwareProfile\(/g),
    runtimeMergePad: count(runtimeSrc, /mergePad\(/g),
    ipcShapeProfile: /shapeProfile:\s*effectAwareProfile\(/.test(ipcSrc),
    ipcEffectAwareProfile: count(ipcSrc, /effectAwareProfile\(/g),
    ipcMergePad: count(ipcSrc, /mergePad\(/g),
    agentProfile20: /shapeProfile:\s*profile20/.test(agentSrc),
    agentEffectAwareProfile: count(agentSrc, /effectAwareProfile\(/g),
    agentMergePad: count(agentSrc, /mergePad\(/g),
  };

  return {
    engineVersion: ENGINE_VERSION,
    probesCap: AUTOFIT_MAX_PROBES,
    metrics: { upem: metrics.upem, ascender: metrics.ascender, descender: metrics.descender, lineGap: metrics.lineGap },
    grid,
    legacy,
    centering2,
    centering3,
    bands,
    scanBig,
    scanSmall,
    degradation,
    neverFalseClean,
    styleHash,
    pins,
  };
}

// ── التشغيلتان — محركان طازجان (ShapingService جديدة لكلٍّ) قبل كل الاختبارات ──
const runs: BatterySummary[] = [];
beforeAll(async () => {
  runs.push(await runBattery()); // التشغيلة الأولى — كل الدبابيس أدناها منها
  runs.push(await runBattery()); // التشغيلة الثانية — الحتمية ×2
}, 90_000);

describe('P20/ADR-0022 — تكامل محرك widthAtY (خصائص المحرك لا الحالات المفردة)', () => {
  // ══ (0) دبابيس الثوابت المقيسة ══

  it('دبابيس الإصدار والسقف — ENGINE_VERSION=stage4-1.6.0 · AUTOFIT_MAX_PROBES=64 · مقاييس hhea للنسخ', () => {
    expect(ENGINE_VERSION).toBe('stage4-1.6.0'); // model.ts:42 — ترقية مسار widthAtY
    expect(AUTOFIT_MAX_PROBES).toBe(64); // bubbleShape.ts:347 — عقد C02 §2 (التجميد:137)
    const s = runs[0]!;
    expect(s.engineVersion).toBe('stage4-1.6.0');
    expect(s.probesCap).toBe(64);
    // كناري الخط (font-metrics): asc=1069 · desc=−634 · upem=1000 · lineGap=0
    expect(s.metrics).toEqual({ upem: 1000, ascender: 1069, descender: -634, lineGap: 0 });
    // خطوة الشبكة المقيسة: boundedGrid(min(150,100)) = clamp(100/64,1,4) = 1.5625
    expect(s.grid).toBe(1.5625);
  });

  // ══ (1) كناري هوية الأسلاف — عقد التوافقية الرجعية ══

  it('الغائب ≡ undefined صراحة: الناتج الكامل (JSON عدا cacheKey) متطابق عبر 5 قنوات legacy — حشية رباعية · ضبط بكاشيدا · مختلط CJK بسلسلة احتياط · بحث autofit ثنائي · فقرات', () => {
    const rows = runs[0]!.legacy;
    expect(rows.map((r) => r.name)).toEqual(['padding-quad', 'justify-kashida', 'mixed-cjk-fallback', 'autofit-binary', 'paragraphs']);
    for (const r of rows) {
      // العقد: الحقل الغائب ≡ الحقل الحاضر بقيمة undefined — بالبت لا تقريباً
      expect(r.identical, r.name).toBe(true);
      expect(r.cacheKeyIdentical, r.name).toBe(true); // حتى المفتاح نفسه لا يتحرك
      expect(r.styleHashIdentity, r.name).toBe(true); // buildCacheKey: الغائب ≡ undefined
    }
    // القنوات متنوعة فعلاً لا شكلية (كل مسار داخلي مُمارَس ومقيس):
    const j = rows.find((r) => r.name === 'justify-kashida')!;
    expect(j.kashidaWarnings).toEqual(['KASHIDA_JUSTIFIED_LINE:1']); // الكاشيدا دخلت الضبط فعلاً — مقيس
    expect(j.fs).toBe(32);
    expect(j.n).toBe(2);
    const c = rows.find((r) => r.name === 'mixed-cjk-fallback')!;
    expect(c.ltrSegmentCount).toBe(2); // «你好» و«世界» — runs LTR حقيقية داخل RTL
    expect(c.scFallbackUsed).toBe(true); // خط SC شكّل الـCJK عبر السلسلة (مسار مباشر بلا تسجيل)
    expect(c.tofuCount).toBe(0); // لا توفو — الاحتياط نجح
    expect(c.n).toBe(2);
    const p = rows.find((r) => r.name === 'padding-quad')!;
    expect(p.fs).toBe(14); // البحث رأى الشريط الضيق بالحشية — مقيس
    expect(p.n).toBe(3);
    const a = rows.find((r) => r.name === 'autofit-binary')!;
    expect(a.fs).toBe(14); // البحث الثنائي استُدعي (30 فشلت) واستقر على 14 — مقيس
    expect(a.n).toBe(4);
    const g = rows.find((r) => r.name === 'paragraphs')!;
    expect(g.n).toBe(4); // الفواصل الإلزامية + الفقرة الفارغة المحفوظة
  });

  it('autofitProbes غائب على المسار القديم حتى والبحث قد جرى فعلاً — البصمة القديمة بالبت (autofitProbes حقل مسار الشكل حصراً)', () => {
    const a = runs[0]!.legacy.find((r) => r.name === 'autofit-binary')!;
    expect(a.fs).toBe(14); // ≠ 30 ⇒ المحاولة الأولى @30 فشلت والبحث استُدعي فعلاً
    expect(a.fs).not.toBe(30);
    expect(a.probesAbsent).toBe(true); // ناتج نداء الغائب — لا autofitProbes
    expect(a.probesExplicitUndef).toBe(true); // ونداء undefined الصريح كذلك
    for (const r of runs[0]!.legacy) {
      expect(r.probesAbsent, r.name).toBe(true);
      expect(r.probesExplicitUndef, r.name).toBe(true);
    }
  });

  // ══ (2) التوسيط الرأسي — عقد KŌMA/Koharu ══

  it('كتلة السطرين (60px) في بطن القطع — blockTop=(100−60)/2=20 وخط الأساس الأول = blockTop + صعود الخط = 41.38 (مقيس من المقاييس)', () => {
    const c = runs[0]!.centering2;
    expect(c.n).toBe(2);
    expect(c.widths).toEqual([81, 74]); // مقيس @fs20 — «سلام عليكم» ثم «ورحمة الله»
    // fbo = صعود كامل (نصف الفائض سالب ⇒ الصعود يطغى): 1069/1000×20 = 21.38
    expect(c.fbo).toBeCloseTo(21.38, 2);
    // التوسيط: (100 − 2×20×1.5)/2 = 20 — مشتق خط الأساس الأول يطابقه
    expect(c.blockTop).toBeCloseTo(20, 2);
    // التوقع من المقاييس (لا رقم سحري): blockTop + firstBaselineOffset
    expect(c.expectedB0).toBeCloseTo(41.38, 2);
    expect(c.b0).toBeCloseTo(41.38, 2); // مقيس 41.38
    expect(c.b1).toBeCloseTo(71.38, 2); // + lineH=30 — مقيس
    expect(c.b0.toFixed(2)).toBe('41.38'); // الدبوس الحرفي المقيس
    expect(c.h).toBe(60); // heightPx يبقى n×lineH بلا حشية
  });

  it('كتلة الثلاثة أسطر (72px) — blockTop=(100−72)/2=14 وخط الأساس الأول = 14 + 17.104 = 31.10 (مقيس من المقاييس)', () => {
    const c = runs[0]!.centering3;
    expect(c.n).toBe(3);
    expect(c.widths).toEqual([79, 119, 62]); // مقيس @fs16
    expect(c.fbo).toBeCloseTo(17.104, 2); // 1069/1000×16
    expect(c.blockTop).toBeCloseTo(14, 2); // (100 − 3×16×1.5)/2 — مقيس
    expect(c.expectedB0).toBeCloseTo(31.104, 2);
    expect(c.baselines).toEqual([31.1, 55.1, 79.1]); // مقيس — ترقّم lineH=24
    expect(c.h).toBe(72);
    // بلا مسار الشكل لنفس المدخل لكان pad.top=0 — التوسيط ملك المسار الجديد وحده
    expect(c.baselines[0]!).toBeGreaterThan(17.2); // 31.1 > fbo وحده ⇒ الإزاحة توسيط لا حشية
  });

  // ══ (3) البانديات السطرية في اللف ══

  it('اللف بالبانديات — عرض كل سطر ≤ بانده عند موضع الكتلة والمقطع الأول عند band.x1 − عرض السطر (start RTL) والامتداد داخل الباند', () => {
    const s = runs[0]!;
    expect(s.centering3.n).toBe(3); // نفس حالة التوسيط الثلاثية — بلا انحطاط
    // توثيق دلالي مقيس: فاصل القطع الناقص عند y (min-ink): البطن 150 · الطرف نقطي
    expect(+widthAtY(ELL, 50, BOX).x0.toFixed(3)).toBe(0);
    expect(+widthAtY(ELL, 50, BOX).x1.toFixed(3)).toBe(150);
    expect(+widthAtY(ELL, 0, BOX).x0.toFixed(3)).toBe(75); // الطرف — وتر صفري عند cx
    expect(+widthAtY(ELL, 0, BOX).x1.toFixed(3)).toBe(75);
    const rows = s.bands;
    expect(rows.map((r) => r.k)).toEqual([0, 1, 2]);
    // البانديات المقيسة (grid=1.5625 · الطرفان مشمولان): البطن أعرض من الحافتين
    expect(rows.map((r) => r.x0)).toEqual([22.952, 2.192, 22.952]); // مقيس
    expect(rows.map((r) => r.x1)).toEqual([127.048, 147.808, 127.048]); // مقيس
    expect(rows.map((r) => r.w)).toEqual([104.096, 145.616, 104.096]); // مقيس
    expect(rows[1]!.w).toBeGreaterThan(rows[0]!.w);
    expect(rows[1]!.w).toBeGreaterThan(rows[2]!.w);
    // كل سطر ضد بانده (ε المحرك 0.001) — fits السطري يرى ما يرسمه التخطيط
    for (const r of rows) {
      expect(r.widthWithinBand, `k=${r.k}`).toBe(true);
      expect(r.spanWithinBand, `k=${r.k}`).toBe(true);
      // start RTL: x = stripX0 + (bandW − w) = band.x1 − w — مقيس بالبت
      expect(r.segX, `k=${r.k}`).toBeCloseTo(r.x1MinusLineW, 2);
    }
    expect(rows.map((r) => r.lineW)).toEqual([79, 119, 62]); // مقيس
    expect(rows.map((r) => r.segX)).toEqual([48.048, 28.808, 65.048]); // مقيس = x1 − lineW
  });

  // ══ (4) المسح الهابط + سقف المسابر + برهان first-fit ══

  it('المدى الهائل 512→10 (نافذة 503): المسح الهابط بخطوة موسّعة — probes=62 المقيس ≤ AUTOFIT_MAX_PROBES=64', () => {
    const b = runs[0]!.scanBig;
    // صيغة الخطوة (layout.ts:1116): ceil(503/64)=8 — تفوّت دقة معلَن عند المدى الهائل
    expect(Math.ceil((512 - 10 + 1) / AUTOFIT_MAX_PROBES)).toBe(8);
    expect(b.probes).toBe(62); // مقيس: المحاولة الأولى @512 + 61 مسباراً حتى 24 (خطوة 8)
    expect(b.probes).toBeLessThanOrEqual(AUTOFIT_MAX_PROBES); // السقف قابل للتحقيق لا للمجاز
    expect(b.fs).toBe(24); // مقيس — أول ملائم من الأعلى بين مضاعفات الخطوة
    expect(b.n).toBe(2);
    expect(b.overflow).toBe(false);
    expect(b.widths).toEqual([98, 89]); // مقيس @fs24
    expect(b.blockTop).toBeCloseTo(14, 2); // (100 − 2×24×1.5)/2 — توسيط الكتلة الفائزة
    expect(b.heightPx).toBe(72); // 2 × 24 × 1.5
    expect(b.floor).toBe(10);
  });

  it('برهان first-fit من الأعلى بالقوة الغاشمة — جواب 24 يلائم ولا يلائم أي حجم صحيح أكبر في 10..512 (503 تخطيطاً ثابتاً)', () => {
    const b = runs[0]!.scanBig;
    expect(b.answerFits).toBe(true); // 24 ∈ مجموعة الملائمين المقيسة بالمرآة الدقيقة
    expect(b.noLargerFits).toBe(true); // لا ملائم > 24 في النافذة كلها
    expect(b.fittingSet.length).toBe(15); // مقيس: [10..24] متصلة
    expect(Math.min(...b.fittingSet)).toBe(10);
    expect(Math.max(...b.fittingSet)).toBe(24);
    expect(Math.max(...b.fittingSet)).toBe(b.fs); // الجواب = أكبر ملائم فعلاً
    // الاتصال المحلي المقيس: كل حجم بين 10 و24 ملائم (رتابة محلية في هذا المدخل)
    expect(b.fittingSet.every((s, i) => i === 0 || s === b.fittingSet[i - 1]! + 1)).toBe(true);
  });

  it('النطاق الضيق 20→18 (step=1): probes=2 ≤ 3 والجواب 19 = أكبر ملائم (قوة غاشمة على 18..20 — فشل fs=20 حبري مقيس)', () => {
    const s = runs[0]!.scanSmall;
    expect(Math.ceil((20 - 18 + 1) / AUTOFIT_MAX_PROBES)).toBe(1); // step=1 — كل الأعداد الصحيحة مسبارات
    expect(s.probes).toBe(2); // مقيس: @20 (فشل) ثم @19 (ملائم) — بلا مسبار الحضيض
    expect(s.probes).toBeLessThanOrEqual(3);
    expect(s.fs).toBe(19);
    expect(s.n).toBe(2);
    expect(s.overflow).toBe(false);
    expect(s.widths).toEqual([79, 72]); // مقيس @fs19
    expect(s.floor).toBe(18);
    expect(s.answerFits).toBe(true);
    expect(s.noLargerFits).toBe(true); // 20 ∉ الملائمين
    expect(s.fittingSet).toEqual([18, 19]); // مقيس — 18 يلائم كسطر واحد في أوسع وتر (141 ≤ 144.4)
    const b18 = s.brute.find((r) => r.s === 18)!;
    expect(b18.n).toBe(1); // مقيس — سطر واحد 141px: التوسيط يضعه في بطن القطع
    const b20 = s.brute.find((r) => r.s === 20)!;
    expect(b20.fits).toBe(false); // الفشل الحبري الصرف: inkHeightOf(2,20)=64.06 > wh=64.001
    expect(b20.overflow).toBe(false); // الهندسي سليم — الفشل حبري فقط (المرآة الدقيقة تلتقطه)
    expect(b20.ink).toBeCloseTo(64.06, 2); // مقيس
    // ملاحظة مقيسة (إعلان صادق لا قبول كاذب): fits بدلالة inkHeightOf الشريطية
    // (60.857 ≤ 64) بينما visualOverflow بدلالة inkBottomPx الصندوقية — التوسيط
    // (blockTop=21.5 > pad.top=18) يجعل الأخيرة أشد فيشتعل وحده — layout.ts:1102 مقابل :1220
    expect(s.visualOverflow).toBe(true);
  });

  // ══ (5) صدق الانحطاط ══

  it('الانحطاط الصادق — 49 كلمة لا تتسع رأسياً أبداً: الحضيض 10 مع overflow=true والأسطر كتلة موحدة سليمة لا شظايا عنقودية', () => {
    const d = runs[0]!.degradation;
    expect(d.fs).toBe(10); // الحضيض الفعّال — مقيس
    expect(d.overflow).toBe(true); // degraded ⇒ honest — المنحط يُعلي الفيض دائماً
    expect(d.n).toBe(7); // مقيس — لف موحّد بأوسع وتر (150px) لا بانديات منهارة
    expect(d.probes).toBe(11); // مقيس: @20 + 9 نزولاً (19..11) + مسبار الحضيض lo=10
    expect(d.widths).toEqual([129, 145, 146, 139, 128, 143, 133]); // مقيس — أسطر شبه كاملة العرض
    // خاصية منع التدهور (anti-degeneration): لا شظايا غليفية — أضيق سطر أعرض من 30px بفارق 4×
    expect(Math.min(...d.widths)).toBeGreaterThan(30);
    expect(d.maxW).toBeCloseTo(146, 1); // مقيس
    expect(d.minW).toBeCloseTo(128, 1); // مقيس
    expect(d.emergencyBreaks).toBe(false); // لا كلمة ضُحّيت — الفشل رأسي صرف
    expect(d.blockTop).toBeCloseTo(0, 2); // محاذاة أعلى: الكتلة (105) أطول من الشريط (100)
    expect(d.heightPx).toBeCloseTo(105, 1); // 7 × 10 × 1.5
    expect(d.visualOverflow).toBe(true); // الحبري معلَن كذلك — لا بتر صامت
  });

  // ══ (6) المنحط لا يُقبل أبداً ══

  it('uniformDegraded لا يُقبل في fits أبداً — كل ناتج autofit+بروفايل إما overflow=false أو الحضيض بفيض معلَن (لا نتيجة كاذبة النظافة)', () => {
    const rows = runs[0]!.neverFalseClean;
    expect(rows.length).toBeGreaterThanOrEqual(3);
    for (const r of rows) {
      // ¬overflow ∨ fs===floor — المشتق مطابق للحقل المحسوب (سلامة الحصاد)
      expect(r.cleanOrFloor, `fs=${r.fs}`).toBe(true);
      expect(r.cleanOrFloor).toBe(r.overflow === false || r.fs === r.floor);
    }
    // الحالات الثلاث المقيسة: نظيف عند 24 · نظيف عند 19 · حضيض صادق عند 10
    expect(rows.map((r) => r.fs)).toEqual([24, 19, 10]);
    expect(rows[0]!.overflow).toBe(false);
    expect(rows[1]!.overflow).toBe(false);
    expect(rows[2]!.overflow).toBe(true); // الحضيض يفيض — المحاولات المنحطة قُفزت أثناء المسح
    expect(rows[2]!.fs).toBe(rows[2]!.floor); // ولم تُقبل نتيجة منحطة «نظيفة» أبداً
  });

  // ══ (7) عزل styleHash (FR-T4-016) ══

  it('عزل styleHash — البروفايل يدخل البصمة (...core): الغائب ≡ undefined، وشكل مختلف ⇒ بصمة مختلفة، وترتيب المفاتيح حسّاس (سلوك مقيس موثَّق)', () => {
    const h = runs[0]!.styleHash;
    expect(h.no).toBe('ab07a28f'); // مقيس — نمط بلا بروفايل (دمج DEFAULT_TYPESET_STYLE)
    expect(h.yes).toBe('e73c6715'); // مقيس — نفس النمط + ELL
    expect(h.yesU).toBe('ab07a28f'); // الغائب ≡ undefined — نفس البصمة بالبت
    expect(h.absentEqUndefined).toBe(true);
    expect(h.profileIsolates).toBe(true); // ab07a28f ≠ e73c6715 — عزل ذاكرات إعادة البناء (FR-T4-016)
    expect(h.a60).toBe('491e5ea7'); // مقيس — a=60 بدل 75 ⇒ بصمة مختلفة
    expect(h.differentAIsolates).toBe(true);
    // السلوك المقيس الموثَّق: JSON.stringify حسّاس لترتيب الإدراج — بصمة الشكل تتبع
    // ترتيب حقوله ({kind,a,b,cx,cy} ≠ {a,b,cx,cy,kind}) وموضع الحقل داخل النمط
    // (أولاً vs أخيراً) — تكثيرُ كاشٍ مشروط بالترتيب (لا خطأ صحة): المتصلون
    // الثلاثة يبنون البروفايل بـ effectAwareProfile (ترتيب ثابت) فلا يُلمس عملياً
    expect(h.reorder).toBe('76842165'); // مقيس — ترتيب مفاتيح الشكل مختلف ⇒ بصمة مختلفة
    expect(h.keyOrderSensitive).toBe(true);
    expect(h.fieldOrder).toBe('22fb4281'); // مقيس — موضع shapeProfile داخل النمط مختلف
    expect(h.fieldOrderSensitive).toBe(true);
    // عبر المحرك الحي: نفس العلاقات + مرآة buildCacheKey ≡ مسار المحرك بالبت
    expect(h.liveNo).toBe(h.no);
    expect(h.liveYes).toBe(h.yes);
    expect(h.liveDiffer).toBe(true);
    expect(h.mirrorEqLive).toBe(true);
  });

  // ══ (8) دبابيس المصدر — الخيط الثلاثي (fit≡export) ══

  it('دبوس المصدر runtime.ts — shapeProfile: effectAwareProfile( في مقطعي الملاءمة والتصدير مع mergePad( (مرتين: fit≡export)', () => {
    const p = runs[0]!.pins;
    expect(p.runtimeShapeProfile).toBe(true); // التعبير حرفياً في المصدر
    expect(p.runtimeEffectAwareProfile).toBe(2); // مقيس: مقطع الملاءمة + مقطع export — قناة واحدة تكسر فيكسر المرآة
    expect(p.runtimeMergePad).toBe(2); // الحشية الخام user⊕effect في المقطعين
  });

  it('دبوس المصدر ipc.ts — shapeProfile: effectAwareProfile( + mergePad( (قناة export:run اليدوية — مرآة الأنبوب)', () => {
    const p = runs[0]!.pins;
    expect(p.ipcShapeProfile).toBe(true);
    expect(p.ipcEffectAwareProfile).toBe(1); // مقيس
    expect(p.ipcMergePad).toBe(1); // مقيس
  });

  it('دبوس المصدر zenithAgent.ts — shapeProfile: profile20 (effectAwareProfile + mergePad — قناة الوكيل)', () => {
    const p = runs[0]!.pins;
    expect(p.agentProfile20).toBe(true); // الوكيل يبني البروفايل في متغير profile20 ثم يمرره
    expect(p.agentEffectAwareProfile).toBe(1); // مقيس
    expect(p.agentMergePad).toBe(1); // مقيس
  });

  // ══ (9) الحتمية ×2 ══

  it('الحتمية ×2 — ملخص البطارية كاملاً (كل القياسات أعلاه) متطابق JSON عبر تشغيلتين بمحركين طازجين', () => {
    expect(runs.length).toBe(2);
    expect(JSON.stringify(runs[1])).toBe(JSON.stringify(runs[0])); // NFR-T4-001 — بالبت
  });
});
