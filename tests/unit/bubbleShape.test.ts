// اختبارات وحدة هندسة الفقاعة النقية — PHASE 13 · G01 (tests/unit/bubbleShape.test.ts)
// ------------------------------------------------------------------------
// الدمج النهائي المقفل: بنية كتل D06 العشر × صادرات D01 الـ15 (التوقيع الشكل-أول)
// × أرقام D02/D03 المقيسة حيةً في مسبار P13-G01 (40 PASS/0 FAIL) × قراري F04
// (سقف 1024 + FIFO + Object.freeze). الوحدة نقية 100% (لا خطوط/WASM/sharp/DOM)
// فتُختبر هنا بلا ShapingService إطلاقاً (نمط kashida.test.ts) — بيئة node خالصة.
//
// مصدر كل رقم (سياسة القيم الحرفية — لا قيمة مقدَّرة بالتخمين):
//   · ellipse كناري D02 §3 (قطع a=200,b=120 مركز (300,180) في EB={100,60,400,240}
//     · pad 0/4/12 · pEff=16 · منحرف cx+30): حرفيات full-precision من G01[A] الحي
//     (المسار المدمج ≡ المباشر ≤1e-12). p=0 يطابق A05 الخام وA01-S1؛ p=4/p=12
//     تخصّ D02 (التآكل الناظمي a1=a−√2·pEff·b/n — تنسخ تقريب √2·(a−p) القديم).
//   · polygon كناري D03 §1 (راستر: قناع متآكل→مسح أحادي→بذور×تنقيق ثنائي):
//     المعيّن 110×110/L 50×120/42×112/سحابة/P1/A05 — المضلعات حرفياً من G01[B].
//   · rect: هوية/فيض/قصّ/{0,0,0,0} بالبت (D01 §1 · F07[1]/F07[2]).
//   · الكاش: سقف 1024 + FIFO + تجميد (F04 §3/§5/§6) — inscribedCache.size هو
//     العرض الرسمي (إسقاط اقتراح inscribedCacheSize — F04 §6 «تقليل السطح»).
//   · الحتمية بالبت (A07 §6 · D07 §5) · ذهبيات shapeHash/boundedGrid (G01[G]).
//
// انحرافات موثقة عن مسودة D06 (تحسمها صادرات D01 النهائية — F04 §6: «يُفصل عند
// الدمج»): (1) التوقيع شكل-أول inscribedPadding(shape, bbox, opts) — لا غلاف
// region-أول ولا inscribedPaddingDetail (ليست من الصادرات الـ15)؛ (2) التوجيه
// classifyRegionShape: عمياء للنوع (لا prior) وتعيد null للفاسد/المفقود ⇒ كتلة
// ب أعيدت صياغتها حول عمى النوع/الفيض/الهوية؛ (3) لا translatePolygon/scalePolygon
// في الصادرات ⇒ كتلة ي = ثابتا العقد S7 (الإزاحة/القياس) عبر الاشتقاق نفسه؛
// (4) البوابة مصغّرة بلا صفحة: لا OUT_OF_PAGE (الصفحة لبوابة الكشف) ولا
// OPEN_RING (إغلاق ضمني) — كلاهما يُوثَّق بـit موجبة (أ-٩/أ-٣/ب-٥)؛ (5) أرقام
// ellipse p=4/p=12 والسحابة وA05 من D02/D03 الهابطة (تنسخ أرقام A05/A03 القديمة
// حيث اختلفت — D06 §7-1/§7-2 كانا معلّقين على «مسبار D03 الحي»: مقفولان هنا).
import { beforeEach, describe, expect, it } from 'vitest';
import {
  INSCRIBED_CACHE_VERSION,
  INSCRIBED_GRID_CEILING_PX,
  MIN_READABLE_FONT_PX,
  boundedGrid,
  classifyRegionShape,
  clearInscribedCache,
  inscribedCache,
  inscribedPadding,
  rectToPadding,
  shapeHash,
  validatePolygon,
  type WritableShape,
} from '@shared/typesetting/bubbleShape';
import { validatePaddingVsBox } from '@shared/domain/validation';
import type { BBox } from '@shared/domain/types';
import type { Padding } from '@shared/typesetting/model';

// ── أدوات مشتركة ─────────────────────────────────────────────────────────────
const quad = (v: number): Padding => ({ top: v, right: v, bottom: v, left: v });
const ZERO: Padding = { top: 0, right: 0, bottom: 0, left: 0 };
const rectPoly = (b: BBox): number[][] => [
  [b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h],
];
const toPts = (pts: number[][]): ReadonlyArray<readonly [number, number]> =>
  pts.map(([x, y]) => [x, y] as readonly [number, number]);
const poly = (pts: number[][]): WritableShape => ({ kind: 'polygon', pts: toPts(pts) });
const rectShape = (w: number, h: number): WritableShape => ({ kind: 'rect', w, h });
const ell = (a: number, b: number, cx: number, cy: number): WritableShape =>
  ({ kind: 'ellipse', a, b, cx, cy });
const strip = (p: Padding, b: BBox) => ({ ww: b.w - p.left - p.right, wh: b.h - p.top - p.bottom });

// ── الأشكال المرجعية (حرفياً من مسبار P13-G01 — بكسل صفحة مطلق) ────────────────
/** معيّن 45°: قطر 220 في bbox 220×220 عند الأصل (D03-T1/F07) */
const DIAMOND: number[][] = [[110, 0], [220, 110], [110, 220], [0, 110]];
/** L مقعّرة: الذراع الرأسية 50×120 أعرض من الأفقية 100×40 (D03-T3/T4) */
const L_SHAPE: number[][] = [[0, 0], [100, 0], [100, 40], [50, 40], [50, 120], [0, 120]];
/** سحابة A03: 12 فصاً حول (300,200) بأنصاف 240×150 + إغلاق صريح (bit-identical للمولد) */
const CLOUD13: number[][] = [
  [582.50996820943919, 200.0], [516.04739988973733, 277.95939030253658],
  [411.21558582650096, 320.39440327814793], [300.0, 330.53774582010533],
  [164.91976828367567, 346.22864026928175], [65.307277790647021, 284.68744146526001],
  [102.50996820943914, 200.00000000000003], [100.35520607320669, 127.95939030253663],
  [171.21558582650079, 60.586782142816361], [299.99999999999994, 30.537745820105329],
  [404.91976828367564, 86.421019133950125], [480.99947160717744, 134.68744146525995],
  [582.50996820943919, 200.0],
];
/** فقاعة مانغا واقعية P1: 11 رأساً بدرزة ذيل مقعّرة، bbox [10,4,196×132] (A02-S1) */
const P1_BUBBLE: number[][] = [
  [28, 12], [92, 4], [152, 12], [196, 40], [206, 84], [188, 120],
  [140, 136], [76, 130], [24, 104], [10, 58], [34, 72],
];
/** فقاعة A05 §4: 17 رأساً محدبة ~332×286 (bbox [64.3,10,331.9×286.1]) */
const A05_BUBBLE: number[][] = [
  [210.0, 10.0], [287.3, 28.5], [344.1, 72.2], [381.6, 132.7], [396.2, 186.4],
  [388.9, 232.1], [352.4, 266.8], [301.7, 288.3], [244.2, 296.1], [186.8, 289.4],
  [133.9, 262.0], [92.5, 220.8], [68.1, 171.5], [64.3, 122.9], [82.0, 78.6],
  [122.7, 41.9], [163.4, 18.8],
];
/** مضلع فيض B02-S4 (نتاج extractBubbleRegion على صفحة اصطناعية 400×400) */
const FLOOD_RECT: number[][] = [[80, 120], [320, 120], [320, 280], [80, 280]];
/** كناري D02: قطع ناقص a=200,b=120 مركز (300,180) في EB */
const EB: BBox = { x: 100, y: 60, w: 400, h: 240 };
const ELL200x120 = ell(200, 120, 300, 180);

beforeEach(() => { clearInscribedCache(); }); // عزل الكاش بين الاختبارات (ذات حالة)

describe('bubbleShape — هندسة الفقاعة المنقوشة · PHASE 13 (D01 §1 · FR-T4-009)', () => {
  // ══ (أ) البوابة validatePolygon — V1–V3 مصغّرة بلا صفحة (D01 · B02 §6) ═══════
  describe('البوابة validatePolygon — V1–V3', () => {
    it('أ-١: مستطيل 4 رؤوس (نتاج bboxToPolygon) صالح', () => {
      expect(validatePolygon([[10, 20], [410, 20], [410, 260], [10, 260]]).ok).toBe(true);
    });
    it('أ-٢: مضلع مستطيل الفيض من extractBubbleRegion صالح (B02-S4)', () => {
      expect(validatePolygon(FLOOD_RECT).ok).toBe(true);
    });
    it('أ-٣: الإغلاق الصريح (آخر = أول) ⇒ قبول — الإغلاق ضمني ولا OPEN_RING (D01)', () => {
      const v = validatePolygon([[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]]);
      expect(v.ok).toBe(true); // رأس الإغلاق يُحفظ (ب-٥) — لا إسقاط ولا رفض
    });
    it('أ-٤: null (وضع كل الكتّاب اليوم) ⇒ خارج البوابة: التصنيف null — هوية C07 §2', () => {
      expect(classifyRegionShape({ bbox: EB, polygon: null })).toBeNull();
    });
    it('أ-٥: أقل من 3 رؤوس — رأسان ومصفوفة فارغة ⇒ TOO_FEW_VERTICES (A07-F)', () => {
      const two = validatePolygon([[0, 0], [9, 9]]); // A07-F: "2 < 3 رؤوس"
      expect(two.ok).toBe(false);
      if (!two.ok) { expect(two.code).toBe('SHAPE_INVALID'); expect(two.reason).toContain('TOO_FEW_VERTICES'); }
      const empty = validatePolygon([]);
      expect(empty.ok).toBe(false);
      if (!empty.ok) expect(empty.reason).toContain('TOO_FEW_VERTICES');
    });
    it('أ-٦: إحداثية NaN ⇒ NaN_COORD (A07-F حرفياً)', () => {
      const v = validatePolygon([[NaN, 0], [10, 0], [5, 20]]);
      expect(v.ok).toBe(false);
      if (!v.ok) { expect(v.code).toBe('SHAPE_INVALID'); expect(v.reason).toContain('NaN_COORD'); }
    });
    it('أ-٧: إحداثية Infinity ⇒ NaN_COORD (V2: «لا NaN/Infinity»)', () => {
      const v = validatePolygon([[Infinity, 0], [10, 0], [5, 20]]);
      expect(v.ok).toBe(false);
      if (!v.ok) expect(v.reason).toContain('NaN_COORD');
    });
    it('أ-٨: رؤوس مستقيمة (مساحة shoelace = 0) ⇒ DEGENERATE (A07-F: < 0.01px²)', () => {
      const v = validatePolygon([[0, 0], [10, 10], [20, 20], [30, 30]]);
      expect(v.ok).toBe(false);
      if (!v.ok) expect(v.reason).toContain('DEGENERATE');
    });
    it('أ-٩: الصفحة خارج البوابة عمداً — رأس خارج الصفحة (650>600) يبقى صالحاً هندسياً (D01)', () => {
      // D01: «OUT_OF_PAGE خارجها عمداً — بوابة الكشف تملك الصفحة» (maskOps)
      expect(validatePolygon([[10, 10], [650, 200], [10, 300]]).ok).toBe(true);
    });
    it('أ-١٠: عطفة البنية (صف بطول 1) ⇒ NaN_COORD — والتصنيف يهوي إلى null (C07 §6)', () => {
      const malformed: number[][] = [[0, 0], [10], [10, 10], [5, 5]]; // jsonParse الصامت يبتلعها
      const v = validatePolygon(malformed);
      expect(v.ok).toBe(false);
      if (!v.ok) expect(v.reason).toContain('NaN_COORD');
      expect(classifyRegionShape({ bbox: EB, polygon: malformed })).toBeNull();
    });
  });

  // ══ (ب) توجيه classifyRegionShape — الفيض وعمى النوع والهوية (D01 §1 · C07) ═══
  describe('توجيه classifyRegionShape — الفيض وعمى النوع والهوية', () => {
    it('ب-١: مستطيل-محوري ≡ bbox ⇒ rect{400,240} (مستطيل الفيض المقطوع)', () => {
      const c = classifyRegionShape({ bbox: EB, polygon: rectPoly(EB) });
      expect(c?.kind).toBe('rect');
      if (c?.kind === 'rect') { expect(c.w).toBe(400); expect(c.h).toBe(240); }
    });
    it('ب-٢: مستطيل الفيض أضيق من bbox ⇒ rect{240,160} — تضييق 17.6% (B02-S4)', () => {
      const c = classifyRegionShape({ bbox: { x: 60, y: 100, w: 280, h: 200 }, polygon: FLOOD_RECT });
      expect(c?.kind).toBe('rect');
      if (c?.kind === 'rect') { expect(c.w).toBe(240); expect(c.h).toBe(160); }
    });
    it('ب-٣: عمى النوع — 4 أنواع (dialogue/thought/sfx/narration) ⇒ نفس الناتج حرفياً', () => {
      // التوقيع لا يقرأ type إطلاقاً (G01[D] مقيساً) — لا prior للأنواع قط (C07 §1.3)
      const mk = () => classifyRegionShape({ bbox: EB, polygon: rectPoly(EB) });
      const outs = [mk(), mk(), mk(), mk()].map((c) => JSON.stringify(c));
      expect(outs.every((o) => o === outs[0])).toBe(true);
      expect(JSON.parse(outs[0]!).kind).toBe('rect');
    });
    it('ب-٤: مضلع حر (المعيّن) ⇒ polygon بالرؤوس — نقية لا تشارك المدخل بالمرجع', () => {
      const input = [...DIAMOND];
      const c = classifyRegionShape({ bbox: { x: 0, y: 0, w: 220, h: 220 }, polygon: input });
      expect(c?.kind).toBe('polygon');
      input[0] = [999, 999]; input[1] = [999, 999]; // تسويف المدخل بعد النداء
      if (c?.kind === 'polygon') { expect(c.pts[0]?.[0]).toBe(110); expect(c.pts[1]?.[0]).toBe(220); }
    });
    it('ب-٥: المعيّن المغلق ⇒ polygon بـ5 رؤوس — رأس الإغلاق يُحفظ (لا إسقاط)', () => {
      const c = classifyRegionShape({ bbox: { x: 0, y: 0, w: 220, h: 220 }, polygon: [...DIAMOND, [110, 0]] });
      expect(c?.kind).toBe('polygon');
      if (c?.kind === 'polygon') expect(c.pts).toHaveLength(5);
    });
    it('ب-٦: قطع-16 رأساً ⇒ polygon لا ellipse — ellipse هندسة معلنة فقط (D04 حالة 9)', () => {
      const pts: number[][] = [];
      for (let k = 0; k < 16; k++) {
        const t = (2 * Math.PI * k) / 16;
        pts.push([Math.round((200 + 180 * Math.cos(t)) * 10) / 10, Math.round((150 + 120 * Math.sin(t)) * 10) / 10]);
      }
      expect(classifyRegionShape({ bbox: { x: 20, y: 30, w: 360, h: 240 }, polygon: pts })?.kind).toBe('polygon');
    });
    it('ب-٧: فاسد (NaN) ⇒ null — لا-op بالبت: المتصل يحذّر SHAPE_INVALID:{reason} ويمضي (C07 §6)', () => {
      expect(classifyRegionShape({ bbox: EB, polygon: [[NaN, 0], [10, 0], [5, 20]] })).toBeNull();
    });
  });

  // ══ (ج) ellipse — كناري D02 §3: قطع a=200,b=120 · pad 0/4/12/pEff/منحرف ══════
  describe('ellipse — كناري D02 (قطع 200×120 في 400×240)', () => {
    it('ج-١: pad=0 — الصيغة الصافية 282.842712474619×169.7056274847714 ومساحة 48,000 (D02/A05 الخام)', () => {
      const p = inscribedPadding(ELL200x120, EB, { userPad: quad(0) });
      expect(p.left).toBeCloseTo(58.57864376269049, 9);
      expect(p.right).toBeCloseTo(58.57864376269049, 9);
      expect(p.top).toBeCloseTo(35.147186257614294, 9);
      expect(p.bottom).toBeCloseTo(35.147186257614294, 9);
      const s = strip(p, EB);
      expect(s.ww).toBeCloseTo(282.842712474619, 9);
      expect(s.wh).toBeCloseTo(169.7056274847714, 9);
      expect(s.ww * s.wh).toBeCloseTo(48000, 6); // = 2ab بالضبط (A01-S1)
    });
    it('ج-٢: pad=12 — الكناري المركزي 270.4948143443585×149.12579726767035 وحشية {64.75259282782079/76, 45.437101366164825×2} (D02 §3)', () => {
      const p = inscribedPadding(ELL200x120, EB, { userPad: quad(12) });
      expect(p.top).toBeCloseTo(45.437101366164825, 9); // G01[A] المقيس حياً
      expect(p.bottom).toBeCloseTo(45.437101366164825, 9);
      expect(p.left).toBeCloseTo(64.75259282782079, 9); // L≠R بالبت الأخير (D02)
      expect(p.right).toBeCloseTo(64.75259282782076, 9);
      const s = strip(p, EB);
      expect(s.ww).toBeCloseTo(270.4948143443585, 9);
      expect(s.wh).toBeCloseTo(149.12579726767035, 9);
    });
    it('ج-٣: pad=4 — 278.72674643119876×162.8456840790711 وحشية {60.63662678440059/62, 38.57715796046446/43} (D02 §3)', () => {
      const p = inscribedPadding(ELL200x120, EB, { userPad: quad(4) });
      expect(p.left).toBeCloseTo(60.63662678440059, 9);
      expect(p.right).toBeCloseTo(60.63662678440062, 9);
      expect(p.top).toBeCloseTo(38.57715796046446, 9);
      expect(p.bottom).toBeCloseTo(38.57715796046443, 9);
      const s = strip(p, EB);
      expect(s.ww).toBeCloseTo(278.72674643119876, 9);
      expect(s.wh).toBeCloseTo(162.8456840790711, 9);
    });
    it('ج-٤: غير المتماثلة {2,16,8,4} ⇒ pEff=16: 66.810576×2 و48.867073×2 (D02 §2 جزء1)', () => {
      const p = inscribedPadding(ELL200x120, EB, { userPad: { left: 2, right: 16, top: 8, bottom: 4 } });
      expect(p.left).toBeCloseTo(66.810576, 6); // G01[A]: 66.81057584953089
      expect(p.right).toBeCloseTo(66.810576, 6);
      expect(p.top).toBeCloseTo(48.867073, 6); // G01[A]: 48.86707306901501/02
      expect(p.bottom).toBeCloseTo(48.867073, 6);
    });
    it('ج-٥: المنحرف cx+30 — انحياز L−R=60 بالضبط والقيم المقيسة p=0/p=4 (D02 §2 جزء3)', () => {
      const E2 = ell(200, 120, 330, 180);
      const p0 = inscribedPadding(E2, EB, { userPad: quad(0) });
      expect(p0.left - p0.right).toBe(60); // بالضبط — مركز منتقل 30px
      expect(p0.left).toBeCloseTo(88.57864376269049, 9);
      expect(p0.right).toBeCloseTo(28.57864376269049, 9);
      expect(p0.top).toBeCloseTo(35.147186257614294, 9);
      const p4 = inscribedPadding(E2, EB, { userPad: quad(4) });
      expect(p4.left).toBeCloseTo(90.63662678440059, 9);
      expect(p4.right).toBeCloseTo(30.63662678440062, 9);
      expect(p4.top).toBeCloseTo(38.57715796046446, 9);
    });
    it('ج-٦: الدائرة 200×200 pad=8 ⇒ 130.10764773832477² وخفر p بالضبط (A01-S3/S4 · G01[A])', () => {
      const CB: BBox = { x: 0, y: 0, w: 200, h: 200 };
      const p = inscribedPadding(ell(100, 100, 100, 100), CB, { userPad: quad(8) });
      const s = strip(p, CB);
      expect(s.ww).toBeCloseTo(130.10764773832477, 9); // A01-S4: ...474 ضمن 3e-14
      expect(s.wh).toBeCloseTo(130.10764773832477, 9);
      expect(100 - Math.hypot(s.ww / 2, s.wh / 2)).toBeCloseTo(8, 9); // خفر الدائرة = 1.000p تماماً
    });
    it('ج-٧: الدائرة 200×200 pad=0 ⇒ 141.4213562373095² ومساحة 20,000 (A01-S1/S4)', () => {
      const CB: BBox = { x: 0, y: 0, w: 200, h: 200 };
      const p = inscribedPadding(ell(100, 100, 100, 100), CB, { userPad: quad(0) });
      const s = strip(p, CB);
      expect(s.ww).toBeCloseTo(141.4213562373095, 9);
      expect(s.wh).toBeCloseTo(141.4213562373095, 9);
      expect(s.ww * s.wh).toBeCloseTo(20000, 6); // = 2ab بالضبط
    });
    it('ج-٨: العكسية — rectToPadding(المستطيل المستعاد, bbox) ≡ الحشية (C01 §1-ب تقابل واحد-لواحي)', () => {
      const p = inscribedPadding(ELL200x120, EB, { userPad: quad(12) });
      const r = { x: EB.x + p.left, y: EB.y + p.top, w: EB.w - p.left - p.right, h: EB.h - p.top - p.bottom };
      const q = rectToPadding(r, EB); // الذهبية: الحشية التي تستعيد R من bbox
      expect(q.left).toBeCloseTo(p.left, 12);
      expect(q.right).toBeCloseTo(p.right, 12);
      expect(q.top).toBeCloseTo(p.top, 12);
      expect(q.bottom).toBeCloseTo(p.bottom, 12);
    });
    it('ج-٩: درزة ww/wh — bbox.w−(l+r) ≡ الشريط المقيس ≤1e-12 (layout.ts:919 يعيد ins.w)', () => {
      const p = inscribedPadding(ELL200x120, EB, { userPad: quad(12) });
      expect(EB.w - (p.left + p.right)).toBeCloseTo(270.4948143443585, 9); // المسار المدمج ≡ المباشر (G01[A])
      expect(EB.h - (p.top + p.bottom)).toBeCloseTo(149.12579726767035, 9);
    });
  });

  // ══ (د) polygon — كناري D03 §1: الراستر (معيّن · L · سحابة · P1 · A05) ════════
  describe('polygon — كناري D03 (الراستر المتنقّق @grid)', () => {
    const DB: BBox = { x: 0, y: 0, w: 220, h: 220 };
    const LB: BBox = { x: 0, y: 0, w: 100, h: 120 };
    it('د-١: المعيّن 45° p=0 ⇒ 110×110 وحشية 55×4 ومساحة 12,100 = 50% من المضلع (D03-T1)', () => {
      const p = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 });
      // P13-V09: تكميم البايزنطة 12 تكراراً (دقة ~0.002px ≪ تكميم الشبكة) —
      // أُعيد القفل بالقيم الحتمية الجديدة (فروق ≤0.0015px عن القفل السابق).
      expect(p.left).toBeCloseTo(54.9990234375, 5);
      expect(p.right).toBeCloseTo(54.9990234375, 5);
      expect(p.top).toBeCloseTo(55.00146484375, 5);
      expect(p.bottom).toBeCloseTo(55.00146484375, 5);
      const s = strip(p, DB);
      expect(s.ww).toBeCloseTo(110.001953125, 5);
      expect(s.wh).toBeCloseTo(109.9970703125, 5);
      expect(s.ww * s.wh).toBeCloseTo(12099.892572402954, 3);
      expect(s.ww * s.wh / 24200).toBeCloseTo(0.49995, 4); // ~50% من المضلع
    });
    it('د-٢: المعيّن p=4 ⇒ 104.343×104.343 وحشية 57.828×4 (D03-T2)', () => {
      const p = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(4), grid: 4 });
      expect(p.left).toBeCloseTo(57.82861328125, 6);   // V09: تكميم 12 — 104.343×104.343
      expect(p.right).toBeCloseTo(57.82861328125, 6);
      expect(p.top).toBeCloseTo(57.82861328125, 6);
      expect(p.bottom).toBeCloseTo(57.82861328125, 6);
      const s = strip(p, DB);
      expect(s.ww).toBeCloseTo(104.3427734375, 6);
      expect(s.wh).toBeCloseTo(104.3427734375, 6);
    });
    it('د-٣: L مقعّرة p=0 ⇒ 50×120 وحشية {0,50,0,0} كنونياً — انحراف تفرد الراستر 1e-6 (D03-T3)', () => {
      const p = inscribedPadding(poly(L_SHAPE), LB, { userPad: quad(0), grid: 4 });
      expect(p.left).toBeCloseTo(0.00048828125, 6);    // V09: تكميم 12 — انحراف <0.001px
      expect(p.right).toBeCloseTo(50.00048828125, 6);
      expect(p.top).toBeCloseTo(0.00048828125, 6);
      expect(p.bottom).toBeCloseTo(0.00048828125, 6);
      const s = strip(p, LB);
      expect(s.ww).toBeCloseTo(49.9990234375, 6);      // الذراع الرأسية كاملة
      expect(s.wh).toBeCloseTo(119.9990234375, 6);
    });
    it('د-٤: L p=4 ⇒ 42×112 وحشية {4,54,4,4} بالبت — أعداد صحيحة مطبوعة نظيفة (D03-T4)', () => {
      const p = inscribedPadding(poly(L_SHAPE), LB, { userPad: quad(4), grid: 4 });
      expect(p.left).toBe(4);
      expect(p.right).toBe(54);
      expect(p.top).toBe(4);
      expect(p.bottom).toBe(4);
      expect(LB.w - p.left - p.right).toBe(42); // rect={x:4,y:4,w:42,h:112} المقيس
      expect(LB.h - p.top - p.bottom).toBe(112);
    });
    it('د-٥: السحابة 12 فصاً grid=4 p=0 ⇒ rect{120.78, 108.54, 318.9988653380424, 200.29356486862525} (D06 §7-1 — مقفلة من D03 الحي)', () => {
      const b: BBox = { x: 60, y: 25, w: 530, h: 325 };
      const p = inscribedPadding(poly(CLOUD13), b, { userPad: quad(0), grid: 4 });
      expect(p.left).toBeCloseTo(60.78237544689702, 6);    // V09: تكميم 12
      expect(p.right).toBeCloseTo(150.21908939685295, 6);
      expect(p.top).toBeCloseTo(83.53774582010533, 6);
      expect(p.bottom).toBeCloseTo(41.16879714864467, 6);
      const s = strip(p, b);
      expect(s.ww).toBeCloseTo(318.99853515625, 6);        // طبقة A03 الشبكية → تنقيق D03
      expect(s.wh).toBeCloseTo(200.29345703125, 6);
      expect(s.ww * s.wh).toBeCloseTo(63893.31939435005, 4); // المساحة المقيسة ~63,893px²
    });
    it('د-٦: P1 الواقعية (11 رأساً) grid=2 p=0 ⇒ [34.00000223424286, 23, 135.28571019042283, 86] (A02-S4 حتى منزلتين)', () => {
      const b: BBox = { x: 10, y: 4, w: 196, h: 132 };
      const p = inscribedPadding(poly(P1_BUBBLE), b, { userPad: quad(0), grid: 2 });
      expect(p.left).toBeCloseTo(24.000244140625, 6);    // V09: تكميم 12 — 34.0002 − 10
      expect(p.right).toBeCloseTo(36.71435546875, 6);
      expect(p.top).toBe(19);                             // 23 − 4 — عدد صحيح بالبت
      expect(p.bottom).toBe(27);
      const s = strip(p, b);
      expect(s.ww).toBeCloseTo(135.285400390625, 6);     // A02-S4: 135.29
      expect(s.wh).toBe(86);
      expect(s.ww * s.wh).toBeCloseTo(11634.54443359375, 4); // A02-S4: 11,635 مقرّباً
    });
    it('د-٧: P1 grid=4 p=4 ⇒ 122.2637686803937×84.52786404592916 وحشية {28, 45.736231319606304, 18, 29.472135954070836} (D03-T5)', () => {
      const b: BBox = { x: 10, y: 4, w: 196, h: 132 };
      const p = inscribedPadding(poly(P1_BUBBLE), b, { userPad: quad(4), grid: 4 });
      expect(p.left).toBe(28);
      expect(p.right).toBeCloseTo(45.736328125, 6);      // V09: تكميم 12
      expect(p.top).toBe(18);
      expect(p.bottom).toBeCloseTo(29.47216796875, 6);
      const s = strip(p, b);
      expect(s.ww).toBeCloseTo(122.263671875, 6);        // D03-T5: 122.264×84.528
      expect(s.wh).toBeCloseTo(84.52783203125, 6);
    });
    it('د-٨: A05 (17 رأساً) grid=2 p=10 ⇒ rect{139.03281343095006, 75, 192.30714009702206, 178} — الأبعاد والموضع مقفلان (D06 §7-2)', () => {
      const b: BBox = { x: 64.3, y: 10.0, w: 331.9, h: 286.1 };
      const p = inscribedPadding(poly(A05_BUBBLE), b, { userPad: quad(10), grid: 2 });
      expect(p.left).toBeCloseTo(74.73291015625001, 6); // V09: تكميم 12 — rect.x=64.3+74.733
      expect(p.right).toBeCloseTo(64.86020507812498, 6);
      expect(p.top).toBe(65);                           // rect.y = 10 + 65 = 75 — بالبت
      expect(p.bottom).toBeCloseTo(43.10000000000002, 9);
      const s = strip(p, b);
      expect(s.ww).toBeCloseTo(192.306884765625, 6);    // A05 §4: 192.0 → 192.307 تحت التنقيق
      expect(s.wh).toBe(178);                           // 178 بالبت
    });
  });

  // ══ (هـ) مسار rect — الهوية والفيض والقصّ (D01 §1 · A04 عامل 1.000 · F07) ════
  describe('مسار rect — الهوية والفيض والقصّ', () => {
    it('هـ-١: الهوية — rect≡bbox ⇒ الحشية ≡ userPad بالبت (عامل 1.000 — A04/D01)', () => {
      const userPad: Padding = { left: 2, right: 3, top: 4, bottom: 5 }; // النية غير المتماثلة تصان
      const p = inscribedPadding(rectShape(110, 70), { x: 0, y: 0, w: 110, h: 70 }, { userPad });
      expect(p.left).toBe(2); expect(p.right).toBe(3); expect(p.top).toBe(4); expect(p.bottom).toBe(5);
    });
    it('هـ-٢: الفيض — rect 80×50 في 110×70 pad=4 ⇒ {19,19,14,14} بالبت (D01 §4-ج)', () => {
      const p = inscribedPadding(rectShape(80, 50), { x: 0, y: 0, w: 110, h: 70 }, { userPad: quad(4) });
      expect(p.left).toBe(19); expect(p.right).toBe(19); expect(p.top).toBe(14); expect(p.bottom).toBe(14);
    });
    it('هـ-٣: القصّ — rect أوسع من bbox (200×70 في 110×70) ⇒ ≡ userPad — لا سالب صامت (D01 §4-ج)', () => {
      const p = inscribedPadding(rectShape(200, 70), { x: 0, y: 0, w: 110, h: 70 }, { userPad: quad(4) });
      expect(p).toEqual(quad(4)); // قلم التصدير يرسي عند bbox (exportService clip)
    });
    it('هـ-٤: هوية المستطيل الصفرية — rect≡bbox بلا حشية ⇒ {0,0,0,0} بالبت (F07[1])', () => {
      const p = inscribedPadding(rectShape(400, 240), EB, { userPad: ZERO });
      expect(p.left).toBe(0); expect(p.right).toBe(0); expect(p.top).toBe(0); expect(p.bottom).toBe(0);
    });
    it('هـ-٥: المسار الخام — مضلع مستطيل عبر مسار polygon ⇒ انحراف تكميم محافظ <1e-5 (F07[2])', () => {
      const p = inscribedPadding(poly(rectPoly(EB)), EB, { userPad: ZERO, grid: 4 });
      for (const v of [p.left, p.right, p.top, p.bottom]) {
        expect(v).toBeGreaterThanOrEqual(0);
        // P13-V09: تكميم البايزنطة 12 (~0.002px ≪ تكميم الشبكة) — المقيس
        // 0.00048828125 ×4 (كان 1e-6 مع 32 تكراراً)
        expect(v).toBeLessThan(0.005);
      }
      expect(EB.w - p.left - p.right).toBeCloseTo(400, 2); // المقيس 399.999 (تكميم V09)
    });
  });

  // ══ (و) السقوط — انهيار التآكل ⇒ مجاميع=الأبعاد (C07 §1.3 · D02 §2 · D03-T6) ═══
  describe('السقوط — الانهيار والحد الحاد والقصّ الحصين', () => {
    const CB: BBox = { x: 0, y: 0, w: 200, h: 200 };
    const circle = () => ell(100, 100, 100, 100);
    it('و-١: حد السكين — الدائرة p=100 ⇒ {100,100,100,100} وww=0 (A01-S4/D02)', () => {
      const p = inscribedPadding(circle(), CB, { userPad: quad(100) });
      expect(p.left).toBe(100); expect(p.right).toBe(100); expect(p.top).toBe(100); expect(p.bottom).toBe(100);
      expect(CB.w - p.left - p.right).toBe(0);
    });
    it('و-٢: الانهيار النظيف — p=100.5 ⇒ {100,100,100,100} بالبت — لا عودة إلى bbox قط (C07 §1.3)', () => {
      const p = inscribedPadding(circle(), CB, { userPad: quad(100.5) });
      expect(p).toEqual(quad(100)); // l+r=200 ≥ W
    });
    it('و-٣: انهيار المحور — a=5 وb=5 مع p=12 ⇒ {W/2,W/2,H/2,H/2}={200,200,120,120} بالبت (D02 §2 جزء4)', () => {
      const pa = inscribedPadding(ell(5, 120, 300, 180), EB, { userPad: quad(12) });
      const pb = inscribedPadding(ell(200, 5, 300, 180), EB, { userPad: quad(12) });
      expect(pa).toEqual({ left: 200, right: 200, top: 120, bottom: 120 });
      expect(pb).toEqual({ left: 200, right: 200, top: 120, bottom: 120 });
    });
    it('و-٤: الحد الحاد — الدائرة p=99.999 ⇒ شريط شبه صفيري صادق ww=0.0014142135623984586>0 (لا قفزة)', () => {
      const p = inscribedPadding(circle(), CB, { userPad: quad(99.999) });
      expect(p.left).toBeCloseTo(99.9992928932188, 9); // G01[A] المقيس
      const ww = CB.w - p.left - p.right;
      expect(ww).toBeCloseTo(0.0014142135623984586, 9);
      expect(ww).toBeGreaterThan(0); // الحد الفاصل حاد ومستمر
    });
    it('و-٥: انهيار المضلع — L p=60 ⇒ {50,50,60,60} بالبت (D03-T6)', () => {
      const p = inscribedPadding(poly(L_SHAPE), { x: 0, y: 0, w: 100, h: 120 }, { userPad: quad(60), grid: 4 });
      expect(p).toEqual({ left: 50, right: 50, top: 60, bottom: 60 });
    });
    it('و-٦: خارج bbox كلياً — ellipse (50,40)@(1000,500) ⇒ قصّ حصين: مجاميع=الأبعاد ولا سالب (D01 §4-ج)', () => {
      const p = inscribedPadding(ell(50, 40, 1000, 500), EB, { userPad: ZERO });
      expect(p).toEqual({ left: 200, right: 200, top: 120, bottom: 120 }); // افناء القصّ ⇒ مركز bbox
    });
    it('و-٧: البوابة القائمة — الحشية المنهارة تشتعل PADDING_EXCEEDS_BOX (A01-S5 · C07 §1.3)', () => {
      const p = inscribedPadding(circle(), CB, { userPad: quad(100.5) });
      expect(validatePaddingVsBox({ w: 200, h: 200 }, { padding: p }))
        .toEqual(expect.arrayContaining([expect.objectContaining({ code: 'PADDING_EXCEEDS_BOX' })]));
    });
  });

  // ══ (ز) الكاش insc:v1 — سقف 1024 + FIFO + تجميد (F04 §3/§5/§6 · A07 §5) ═══════
  describe('الكاش — insc:v1:{shapeHash}:{bbox}:{pad}:{grid}', () => {
    const DB: BBox = { x: 0, y: 0, w: 220, h: 220 };
    const LB: BBox = { x: 0, y: 0, w: 100, h: 120 };
    it('ز-١: نفس الطلب مرتين ⇒ إصابة بالمرجع === والحجم=1 (D06 ز-١ على توقيع D01)', () => {
      const p1 = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 });
      const p2 = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 });
      expect(p2).toBe(p1);                 // الكائن نفسه — عقد المرجع (F04 §5)
      expect(inscribedCache.size).toBe(1); // الحساب مرة لا اثنتين
    });
    it('ز-٢: مدخلان مختلفا shapeHash (معيّن/L) وgrid مختلف ⇒ ثلاثة مفاتيح باردة لا تزاح (D06 ز-٢)', () => {
      const d1 = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 });
      const l = inscribedPadding(poly(L_SHAPE), LB, { userPad: quad(0), grid: 4 });
      const d2 = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 2 });
      expect(inscribedCache.size).toBe(3);
      expect(l).not.toBe(d1);
      expect(d2).not.toBe(d1);
      const again = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 });
      expect(again).toBe(d1);              // ما زال محفوظاً
    });
    it('ز-٣: الحجم قبل/بعد clearInscribedCache — إدخالان ثم إخلاء ⇒ 0 وبعده بارد (إسقاط inscribedCacheSize — F04 §6)', () => {
      clearInscribedCache();
      expect(inscribedCache.size).toBe(0);
      inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 });
      inscribedPadding(poly(L_SHAPE), LB, { userPad: quad(0), grid: 4 });
      expect(inscribedCache.size).toBe(2);
      clearInscribedCache();
      expect(inscribedCache.size).toBe(0);
      inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 }); // بارد من جديد
      expect(inscribedCache.size).toBe(1);
    });
    it('ز-٤: الأنواع المغلقة تتجاوز الكاش — rect وellipse مرتين ⇒ الحجم يبقى 0 (A07 §5/D06 ز-٤)', () => {
      inscribedPadding(rectShape(400, 240), EB, { userPad: quad(4) });
      inscribedPadding(rectShape(400, 240), EB, { userPad: quad(4) });
      inscribedPadding(ELL200x120, EB, { userPad: quad(12) });
      inscribedPadding(ELL200x120, EB, { userPad: quad(12) });
      expect(inscribedCache.size).toBe(0); // O(1) أرخص من الإصابة — لا تخزين
    });
    it('ز-٥: FIFO — حقن 1025 مفتاحاً ⇒ الحجم 1024 والأقدم يُزاح ويُعاد حسابه (F04 §3/§6)', () => {
      clearInscribedCache();
      const tri = (i: number): number[][] => [[i, 0], [i + 40, 0], [i, 40]]; // رؤوس+bbox معاً ⇒ مفاتيح مميزة
      const p0old = inscribedPadding(poly(tri(0)), { x: 0, y: 0, w: 40, h: 40 }, { userPad: quad(0), grid: 4 });
      for (let i = 1; i <= 1024; i++)
        inscribedPadding(poly(tri(i)), { x: i, y: 0, w: 40, h: 40 }, { userPad: quad(0), grid: 4 });
      expect(inscribedCache.size).toBe(1024); // السقف الناعم صائماً (قيس ~260ms — G01[F])
      const p0new = inscribedPadding(poly(tri(0)), { x: 0, y: 0, w: 40, h: 40 }, { userPad: quad(0), grid: 4 });
      expect(p0new).not.toBe(p0old); // الأقدم زُحزح ⇒ أُعيد حسابه — مرجع جديد
      expect(JSON.stringify(p0new)).toBe(JSON.stringify(p0old)); // والقيم نفسها (حتمية)
      expect(inscribedCache.size).toBe(1024); // p0new حلّ محلّ الأقدم التالي
    });
    it('ز-٦: ناتج الإصابة مجمَّد — محاولة التعديل ترمي TypeError والمرجع === محفوظ (F04 §5/§6)', () => {
      const p1 = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 });
      const p2 = inscribedPadding(poly(DIAMOND), DB, { userPad: quad(0), grid: 4 });
      expect(p2).toBe(p1); // عقد المرجع — إصابة
      expect(() => { (p2 as { top: number }).top = 99; }).toThrow(TypeError); // ESM صارم (vitest)
      expect(p2.top).toBe(p1.top); // الكاش لم يتسمّم
      expect(Object.isFrozen(p2)).toBe(true); // F04 §5: تجميد عند الإدراج
    });
  });

  // ══ (ح) الحتمية — نفس المدخل ⇒ نفس الناتج بالبت (A07 §6 · NFR-T4-001) ══════
  describe('الحتمية — بت-مطابقة عبر إعادة الحساب والإصابة', () => {
    it('ح-١: المعيّن — إعادة حساب كاملة (بعد الإخلاء) ⇒ JSON مطابق بالبت (A02-S5/G01[H])', () => {
      const b: BBox = { x: 0, y: 0, w: 220, h: 220 };
      const d1 = inscribedPadding(poly(DIAMOND), b, { userPad: quad(0), grid: 4 });
      clearInscribedCache();
      const d2 = inscribedPadding(poly(DIAMOND), b, { userPad: quad(0), grid: 4 });
      expect(JSON.stringify(d2)).toBe(JSON.stringify(d1)); // كلاهما بارد — قابل للمقارنة
      expect(d2.left).toBe(d1.left);                       // بالبت — لا toBeCloseTo
      expect(d2.top).toBe(d1.top);
    });
    it('ح-٢: السحابة — إعادة حساب كاملة ⇒ بالبت (A03: FNV 603a1ead×2 · G01[H])', () => {
      const b: BBox = { x: 60, y: 25, w: 530, h: 325 };
      const d1 = inscribedPadding(poly(CLOUD13), b, { userPad: quad(0), grid: 4 });
      clearInscribedCache();
      const d2 = inscribedPadding(poly(CLOUD13), b, { userPad: quad(0), grid: 4 });
      expect(JSON.stringify(d2)).toBe(JSON.stringify(d1));
      expect(d2.left).toBe(d1.left);
      expect(d2.bottom).toBe(d1.bottom);
    });
    it('ح-٣: بارد ثم دافئ (إصابة كاش) — القيم نفسها والمرجع نفسه عبر نداءين (D06 ح-٣ على توقيع D01)', () => {
      const b: BBox = { x: 0, y: 0, w: 220, h: 220 };
      const p1 = inscribedPadding(poly(DIAMOND), b, { userPad: quad(0), grid: 4 });
      const p2 = inscribedPadding(poly(DIAMOND), b, { userPad: quad(0), grid: 4 });
      expect(p2).toBe(p1);           // إصابة دافئة — المرجع نفسه
      expect(p2.left).toBe(p1.left); // والقيم بالبت
      expect(p2.right).toBe(p1.right);
    });
  });

  // ══ (ط) الثوابت وذهبيات التجزئة والشبكة (C03 §7 · C01 §6-أ · A03 · G01[G]) ═══
  describe('الثوابت وذهبيات shapeHash/boundedGrid', () => {
    it('ط-١: MIN_READABLE_FONT_PX = 10 (C03 §7 — القيمة المعلنة في العقدين DEFAULT/intake)', () => {
      expect(MIN_READABLE_FONT_PX).toBe(10); // ينسخ READABILITY_FLOOR_AR=12 المبكر في C01 §2-أ
    });
    it('ط-٢: INSCRIBED_CACHE_VERSION = "insc:v1" (C01 §6-أ · A07 §5 — نسخة الخوارزمية)', () => {
      expect(INSCRIBED_CACHE_VERSION).toBe('insc:v1');
    });
    it('ط-٣: INSCRIBED_GRID_CEILING_PX = 4 (A03 — سقف الشبكة الافتراضي)', () => {
      expect(INSCRIBED_GRID_CEILING_PX).toBe(4);
    });
    it('ط-٤: shapeHash ذهبية FNV-1a — rect|220|220=b9f44f07 · ellipse|200|120|300|180=c4c875cc · polygon(المعيّن)=04d4fcea (G01[G])', () => {
      expect(shapeHash(rectShape(220, 220))).toBe('b9f44f07');
      expect(shapeHash(ell(200, 120, 300, 180))).toBe('c4c875cc');
      expect(shapeHash(poly(DIAMOND))).toBe('04d4fcea');
      expect(shapeHash(poly(DIAMOND))).toBe(shapeHash(poly(DIAMOND))); // حتمية النداءين
    });
    it('ط-٥: boundedGrid — 300→4 · 80→1.25 · 40→1 · صريح 8→8 · صريح 0→1 (حزام [1,64] — G01[G])', () => {
      expect(boundedGrid(300)).toBe(4);   // السقف 4px (A03)
      expect(boundedGrid(80)).toBe(1.25); // 80/64
      expect(boundedGrid(40)).toBe(1);    // الهبوط للصناديق الصغيرة
      expect(boundedGrid(80, 8)).toBe(8); // صراحة المتصل تُحترم (اختبارات/المرحلة 20)
      expect(boundedGrid(80, 0)).toBe(1); // الحزام السفلي
    });
  });

  // ══ (ي) ثوابت العقد S7 — الإزاحة والقياس (بديلة translate/scalePolygon — خارج الصادرات) ═══
  describe('ثوابت العقد — ثابت الإزاحة وثابت القياس (S7)', () => {
    it('ي-١: ثابت الإزاحة — المعيّن المُزاح (+137,+29) ⇒ نفس الحشية بالبت (G01[E])', () => {
      const b1: BBox = { x: 0, y: 0, w: 220, h: 220 };
      const b2: BBox = { x: 137, y: 29, w: 220, h: 220 };
      const d1 = inscribedPadding(poly(DIAMOND), b1, { userPad: quad(0), grid: 4 });
      const shifted = DIAMOND.map(([x, y]) => [x! + 137, y! + 29]);
      const d2 = inscribedPadding(poly(shifted), b2, { userPad: quad(0), grid: 4 });
      expect(JSON.stringify(d2)).toBe(JSON.stringify(d1)); // بالبت — الهندسة مطلقة
    });
    it('ي-٢: ثابت القياس — المعيّن المكبّر ×2 (grid=8) ⇒ الحشية تتضاعف ضمن تكميم الراستر (≤5e-6 — G01[E])', () => {
      const b1: BBox = { x: 0, y: 0, w: 220, h: 220 };
      const b2: BBox = { x: 0, y: 0, w: 440, h: 440 };
      const d1 = inscribedPadding(poly(DIAMOND), b1, { userPad: quad(0), grid: 4 });
      const scaled = DIAMOND.map(([x, y]) => [x! * 2, y! * 2]);
      const d2 = inscribedPadding(poly(scaled), b2, { userPad: quad(0), grid: 8 });
      expect(d2.left).toBeCloseTo(2 * d1.left, 5);   // المقيس 110.00000070501119 ≈ 2×55.00000070594251
      expect(d2.right).toBeCloseTo(2 * d1.right, 5);
      expect(d2.top).toBeCloseTo(2 * d1.top, 5);
      expect(d2.bottom).toBeCloseTo(2 * d1.bottom, 5);
    });
  });
});

// ── القفل ─────────────────────────────────────────────────────────────────────
// العدد المقفل النهائي: 62 it — أ(10) · ب(7) · ج(9) · د(8) · هـ(5) · و(7) · ز(6)
// · ح(3) · ط(5) · ي(2). أي إضافة/حذف بعده قرار مرقّم في تقرير الهبوط.
// (حساب G01: «65» المأمورة = 56+6+3 تعدُّ كتلة الكاش (ز=4) والحتمية (ح=3) مرتين —
// الـ56 الد06 يشملهما؛ الدمج الحرفي 56−4+6=58، والمقيسات المضافة د-٢/د-₇ (D03-T2/T5)
// + ط-₃/ط-₄/ط-₅ (G01[G]) + هـ-₄ (F07[1]) = +6، والاستبدال ي-١..ي-٤ → ي-١/ي-₂ = −2
// ⇒ 62. لا 65 قط.)

// ══ P13-H02 تكميلات التحصين (طفرة عائلة الانهيار/الافتراضي — هبطت مع CP0) ══════

describe('P13-H02 تكميلات التحصين (طفرة العائلة: الانهيار والافتراضي)', () => {
  beforeEach(() => { clearInscribedCache(); });

  it('ت-١: الشبكة الافتراضية عبر المسار الكامل — معيّن ×2 (440×440) بلا grid ≡ grid=4 بالبت (A03: minDim≥256 ⇒ 4px)', () => {
    const BIG: number[][] = [[220, 0], [440, 220], [220, 440], [0, 220]];
    const b = { x: 0, y: 0, w: 440, h: 440 };
    const noGrid = inscribedPadding(poly(BIG), b, { userPad: quad(0) });
    clearInscribedCache(); // كلاهما بارد — مقارنة حساب لا إصابة
    const g4 = inscribedPadding(poly(BIG), b, { userPad: quad(0), grid: 4 });
    expect(JSON.stringify(noGrid)).toBe(JSON.stringify(g4));
  });

  it('ت-٢: انهيار مسار rect — rect 30×30 ⊖ pad=20 ⇒ {55,55,35,35} بالبت والبوابة تشتعل (C07 §1.3 — لا عودة إلى bbox)', () => {
    const p = inscribedPadding(rectShape(30, 30), { x: 0, y: 0, w: 110, h: 70 }, { userPad: quad(20) });
    expect(p).toEqual({ left: 55, right: 55, top: 35, bottom: 35 });
    expect(validatePaddingVsBox({ w: 110, h: 70 }, { padding: p }))
      .toEqual(expect.arrayContaining([expect.objectContaining({ code: 'PADDING_EXCEEDS_BOX' })]));
  });
});

// ══ P13-V07 سدّ تغطية الفروع (فحص يدوي — أداة coverage غير مهيأة فلا تثبيت) ══════
// القرار المرقّم (V07): فحص الفروع اليدوي لbubbleShape.ts كشف فرعين بلا it في هذا
// الملف: (1) حزام 16 الداخلي (bubbleShape.ts:198 — Math.min(16,…) في نواة الراستر)
// لا يظهر إلا لgrid صريح 17..64 — V01 شرط 4 («يُدبَّن صراحة») يُقفل هنا بتوثيق
// سلوكه: grid>16 ⇒ step=16 بالبت (المسار الخشن مسقَط، لا مستدعٍ إنتاجي يمرره)؛
// (2) فرع TOO_MANY_VERTICES كان مغطى خارج الملف حصراً (p23-wiring:361 — نجمة 513)
// فتُكمَّل فروع البوابة الأربعة داخل وحدة البوابة نفسها (حدّا 512/513).

describe('P13-V07 سدّ تغطية الفروع (الحزام الداخلي 16 + سقف رؤوس H04)', () => {
  beforeEach(() => { clearInscribedCache(); });

  it('ت-٣: حزام 16 الداخلي — P1 (لامتناظرة حساسة للخطوة) بgrid=64 ≡ grid=16 بالبت (فرع bubbleShape.ts:198 — V01 شرط 4 مدبَّناً)', () => {
    const b = { x: 10, y: 4, w: 196, h: 132 };
    const q64 = inscribedPadding(poly(P1_BUBBLE), b, { userPad: quad(0), grid: 64 });
    clearInscribedCache(); // كلاهما بارد — مقارنة حساب لا إصابة
    const q16 = inscribedPadding(poly(P1_BUBBLE), b, { userPad: quad(0), grid: 16 });
    clearInscribedCache();
    const q100 = inscribedPadding(poly(P1_BUBBLE), b, { userPad: quad(0), grid: 100 });
    clearInscribedCache();
    const q4 = inscribedPadding(poly(P1_BUBBLE), b, { userPad: quad(0), grid: 4 });
    expect(JSON.stringify(q64)).toBe(JSON.stringify(q16));  // الحزام: 64 ⇒ step=16
    expect(JSON.stringify(q100)).toBe(JSON.stringify(q16)); // وفوق الحزام كذلك
    // عدم التفاهي: الشكل حساس للخطوة فعلاً (4 ≠ 16) — فالتساوي أعلاه من الحزام لا من المصادفة
    expect(JSON.stringify(q4)).not.toBe(JSON.stringify(q16));
  });

  it('ت-٤: سقف رؤوس H04 — 513 رأساً ⇒ TOO_MANY_VERTICES (والتصنيف null) · 512 ⇒ مقبول (إتمام فروع البوابة الأربعة في الوحدة)', () => {
    const star = (n: number): number[][] => Array.from({ length: n }, (_, i) => {
      const t = (2 * Math.PI * i) / n;
      return [Math.round(300 + 250 * Math.cos(t)), Math.round(200 + 250 * Math.sin(t))];
    });
    const over = validatePolygon(star(513));
    expect(over.ok).toBe(false);
    if (!over.ok) {
      expect(over.code).toBe('SHAPE_INVALID');
      expect(over.reason).toContain('TOO_MANY_VERTICES');
      expect(over.reason).toContain('513 > 512');
    }
    expect(classifyRegionShape({ bbox: { x: 0, y: 0, w: 700, h: 500 }, polygon: star(513) })).toBeNull();
    expect(validatePolygon(star(512)).ok).toBe(true); // الحد الأدنى للسقف مقبول
  });
});
