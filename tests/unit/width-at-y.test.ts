// اختبارات وحدة widthAtY/bandInterval/effectAwareProfile — PHASE 20 · R1
// (tests/unit/width-at-y.test.ts)
// ------------------------------------------------------------------------
// عقد A06/C02 (ADR-0015 §الخاتمة · ADR-0015-bubble-fit-inscribed.md:316) +
// ADR-0022: منبع العرض الكتابي عند خط السطر هو **هندسة الشكل عند y** (min-ink)
// لا حشية رباعية موحّدة — المحرك يطبّق الحشيات على الفاصل بعديّاً. تقفل هذه
// البطارية:
//   · widthAtY: ellipse (الوتر المغلق 2a·√(1−((y−cy)/b)²)) · rect (موسّط
//     ضمنياً في الصندوق) · polygon (scanline even-odd ⇒ **أوسع جولة متصلة**
//     — المقعّر يُلف داخل أعرض جولة لا الاتحاد — قرار موثق بالمصدر).
//   · bandInterval: الفاصل الحاكم = تقاطع العينات [max(x0), min(x1)] مع
//     **شمول الطرفين حصراً** + كناري رتابة + فرع الانهيار (انعكاس الفاصل).
//   · AUTOFIT_MAX_PROBES=64 حرفياً (عقد C02 §2 المسجَّل requirements-freeze.md:137).
//   · effectAwareProfile: إزاحة −bbox.x/−bbox.y للكومة المحايدة + التناظر
//     المضاد T⁻¹ (c + R(+θ)·(p−c)/s حول مركز bbox ثم −bbox — نفس معادلة
//     effectAwareQuad حرفياً) لغير المحايدة.
//   · سقوف أداء مقيسة مطبوعة (512-gon <2ms/نداء · ellipse O(1) <0.01ms) +
//     حتمية ×2 بالبت (JSON.stringify للبطارية الدلالية كاملة).
// الوحدة نقية 100% (Math فقط — نمط bubbleShape.test.ts) فلا ShapingService
// ولا خطوط ولا WASM — بيئة node خالصة.
//
// سياسة الأرقام (لا قيمة مقدَّرة بالتخمين): كل حرفي إما **مقيس بالتشغيل**
// (المطبوعات [P20-R1·قياس] أدناه من الجولة الحية) أو **صيغة مغلقة معكوسة
// بنفس ترتيب عمليات المصدر** (chordHalf/invManual — تطابق بتّي ≤1e-12).
// أبرز المقيسات الحية: ±b/2 ⇒ {26.794919243112275, 373.2050807568877} · داخل
// الحد بـ0.001 ⇒ width=1.632989759787904 · 512-gon@150 ⇒ {80,320} بالبت ·
// رتابة s→width: 130→0 · 120→0 · 110→159.86105077709067 · 90→264.57513110645914
// · 60→346.4101615137754 · 30→387.2983346207417 · 10→398.60869143671334 ·
// 3→399.8749804626441 · 1→399.9861108699762 · أداء: 512-gon 0.033ms/نداء
// (السقف 2ms) · ellipse 0.000117ms · rect 0.000092ms (السقف 0.01ms).
//
// سلوكيات مقيسة موثقة (دلالة even-odd/fin المقفولة — ليست انحرافات عقد):
//   · المسح نصف مفتوح رأسياً ((yi>y)!==(yj>y)): الحد الأدنى يُحتسب والحد
//     الأعلى يُسقط ⇒ مستطيل-كمضلع عند قاعه ⇒ صفري عند منتصف bbox (ج-١/ج-٤)
//     وعند قمة المعيّن تقاطعان متطابقان ⇒ صفري عند القمة (ج-٢).
//
// انحرافان عن عبارات التكليف — السلوك المقيس مقفول هنا بتصريح (الأطراف
// منتهية دائماً — عقد «لا نشر NaN» محفوظ):
//   (1) ellipse cx/cy غير منتهيين: fin() يُصفّرهما فيعود الوتر حول 0 — لا
//       «فاصل صفري عند bw/2»؛ الحراسة الفعلية على a/b فقط (bubbleShape.ts:374-375).
//   (2) إحداثية مضلع NaN/∞: تُصلح إلى 0 ويستمر المسح — لا فاصل صفري
//       (bubbleShape.ts:389-390) — عبارة «polygon NaN ⇒ zero» بالتكليف لا تتحقق.
//   (3) ملاحظة تعليق لا سلوك: فرع انهيار bandInterval يعيد الصفري عند x0
//       الحاكم لا «منتصف الفترة» كما يقول تعليق المصدر (bubbleShape.ts:435-436) — هـ-٦.
import { describe, expect, it } from 'vitest';
import {
  AUTOFIT_MAX_PROBES,
  bandInterval,
  widthAtY,
} from '@shared/typesetting/bubbleShape';
import { effectAwareProfile } from '@shared/typesetting/effectPad';
import { EMPTY_EFFECT_STACK } from '@shared/editor/ballon';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';
import type { BBox } from '@shared/domain/types';
import type { WritableInterval, WritableShape } from '@shared/typesetting/bubbleShape';

// ── أدوات مشتركة ─────────────────────────────────────────────────────────────
const toPts = (pts: number[][]): ReadonlyArray<readonly [number, number]> =>
  pts.map(([x, y]) => [x, y] as readonly [number, number]);
const poly = (pts: number[][]): WritableShape => ({ kind: 'polygon', pts: toPts(pts) });
const width = (iv: WritableInterval): number => iv.x1 - iv.x0;
const mkStack = (rotationDeg: number, scale: number): TextEffectStack =>
  ({ effects: [], rotationDeg, scale });
const oFx = (): TextEffect => ({ kind: 'outline', color: '#000000', widthPx: 8 });

/** مرآة الصيغة المغلقة للوتر — نفس ترتيب عمليات المصدر (تطابق بتّي). */
const chordHalf = (y: number): number => {
  const dy = y - 120;                 // ELL.cy
  const r = Math.abs(dy) / 120;       // ELL.b
  return 200 * Math.sqrt(1 - r * r);  // ELL.a · √(1−r²)
};

/** مرآة التناظر المضاد T⁻¹ — نفس معادلة effectAwareProfile/effectAwareQuad
 *  حرفياً: T⁻¹(p) = c + R(+θ)·(p−c)/s حول مركز bbox. */
const invManual = (bbox: BBox, deg: number, s: number): ((x: number, y: number) => readonly [number, number]) => {
  const cx = bbox.x + bbox.w / 2, cy = bbox.y + bbox.h / 2;
  const rad = (deg * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
  return (x, y): readonly [number, number] => {
    const dx = x - cx, dy = y - cy;
    return [cx + (cos * dx - sin * dy) / s, cy + (sin * dx + cos * dy) / s];
  };
};

// ── الأشكال المرجعية ─────────────────────────────────────────────────────────
/** صندوق العرض (نسبي — بلا مطلق): نفس أبعاد كناري D02 §3 (400×240). */
const BOX = { w: 400, h: 240 };
/** bbox الصفحة المطلق لeffectAwareProfile — نفس EB في bubbleShape.test.ts. */
const EB: BBox = { x: 100, y: 60, w: 400, h: 240 };
/** قطع 200×120 متمركز في الصندوق (cx=200, cy=120) — كناري widthAtY. */
const ELL: WritableShape = { kind: 'ellipse', a: 200, b: 120, cx: 200, cy: 120 };
/** مستطيل 240×160 موسّط: x0=(400−240)/2=80 · المدى الرأسي [40,200]. */
const REC: WritableShape = { kind: 'rect', w: 240, h: 160 };
/** U مقعّرة بذراعين مختلفين (يسرى 40 · يمنى 20) وثقبة حتى y=70 — مضلع ج-٣. */
const U_PTS: Array<[number, number]> = [
  [0, 0], [40, 0], [40, 70], [80, 70], [80, 0], [100, 0], [100, 100], [0, 100],
];
const U: WritableShape = poly(U_PTS);
/** شريط مائل: إزاحة أفقية 100 عبر ارتفاع 100 وعرض 30 — نطاقه معكوس (هـ-٦). */
const SLANT: WritableShape = poly([[0, 0], [30, 0], [130, 100], [100, 100]]);
/** مستطيل-كمضلع [10,20]–[410,260] (نفس رؤوس أ-١ المرجعية). */
const RECTP: WritableShape = poly([[10, 20], [410, 20], [410, 260], [10, 260]]);
/** معيّن 45° قطره 220 (حرفياً DIAMOND من bubbleShape.test.ts). */
const DIAMOND: Array<[number, number]> = [[110, 0], [220, 110], [110, 220], [0, 110]];
/** 512-gon: تقريب دائرة r=120 حول (200,150) — كناري الأداء والقيمة (ج-٥/ط-١). */
const POLY512: WritableShape = {
  kind: 'polygon',
  pts: Array.from({ length: 512 }, (_, k): readonly [number, number] => {
    const t = (k * 2 * Math.PI) / 512;
    return [200 + 120 * Math.cos(t), 150 + 120 * Math.sin(t)];
  }),
};
/** نظائر صفحة-مطلقة داخل EB لeffectAwareProfile (تُزاح إلى نظائرها النسبية). */
const ELL_PAGE: Extract<WritableShape, { kind: 'ellipse' }> = { kind: 'ellipse', a: 200, b: 120, cx: 300, cy: 180 };
const RECT_PAGE: Extract<WritableShape, { kind: 'rect' }> = { kind: 'rect', w: 240, h: 160 };
const U_PAGE: WritableShape = poly(U_PTS.map(([x, y]) => [x + 100, y + 60]));

// ══ البطارية ══════════════════════════════════════════════════════════════════
describe('widthAtY — الشريط القابل للكتابة عند y · PHASE 20 (A06/C02 · ADR-0022)', () => {
  // ══ (أ) ellipse — وتر min-ink بالصيغة المغلقة ═══════════════════════════════
  describe('(أ) ellipse — وتر الدائرة/القطع بالمغلق', () => {
    it('أ-١: y=cy ⇒ الوتر الكامل 2a بالبت — القطع ⇒ {0,400} والدائرة ⇒ {0,200}', () => {
      const iv = widthAtY(ELL, 120, BOX);
      expect(iv.x0).toBe(0);
      expect(iv.x1).toBe(400);
      expect(width(iv)).toBe(400); // 2a بالضبط (dy=0 ⇒ r=0 ⇒ half=a)
      const circle = widthAtY({ kind: 'ellipse', a: 100, b: 100, cx: 100, cy: 100 }, 100, { w: 200, h: 200 });
      expect(circle.x0).toBe(0);
      expect(circle.x1).toBe(200);
      expect(width(circle)).toBe(200); // قطر الدائرة كاملاً
    });

    it('أ-٢: y=cy±b/2 ⇒ وتر a·√3 — {26.794919243112275, 373.2050807568877} (مطابق الصيغة ≤1e-12)', () => {
      const up = widthAtY(ELL, 180, BOX);   // cy + b/2
      const down = widthAtY(ELL, 60, BOX);  // cy − b/2
      const half = chordHalf(180);          // 200·√(1−(60/120)²) = 173.20508075688772
      expect(up.x0).toBeCloseTo(200 - half, 12);
      expect(up.x1).toBeCloseTo(200 + half, 12);
      expect(down.x0).toBeCloseTo(200 - half, 12);
      expect(down.x1).toBeCloseTo(200 + half, 12);
      expect(up.x0).toBeCloseTo(26.794919243112275, 9); // المقيس الحي
      expect(up.x1).toBeCloseTo(373.2050807568877, 9);
      expect(width(up)).toBeCloseTo(200 * Math.sqrt(3), 9); // 2a·√3/2 = a√3 = 346.41016151377544
      console.log('[P20-R1·قياس] ±b/2:', JSON.stringify(up), JSON.stringify(down));
    });

    it('أ-٣: الحدود الدقيقة |dy|=b ⇒ فاصل صفري عند cx {200,200} — وخارجها كذلك (r≥1)', () => {
      for (const y of [0, 240, -0.001, 240.001, 1e9, -1e9]) {
        const iv = widthAtY(ELL, y, BOX);
        expect(iv.x0).toBe(200);
        expect(iv.x1).toBe(200);
        expect(width(iv)).toBe(0);
      }
    });

    it('أ-٤: داخل الحد بـε — وتر موجب صغير يطابق المغلق (استمرارية لا قفزة عند الحد)', () => {
      const y = 239.999; // cy + b − 0.001
      const iv = widthAtY(ELL, y, BOX);
      const half = chordHalf(y);
      expect(iv.x0).toBeCloseTo(200 - half, 12);
      expect(iv.x1).toBeCloseTo(200 + half, 12);
      const w = width(iv);
      expect(w).toBeGreaterThan(0); // الحد فاصل حاد: داخل ⇒ موجب دوماً
      expect(w).toBeLessThan(2);    // يذوب باستمرار عند الحد
      expect(w).toBeCloseTo(1.632989759787904, 9); // المقيس الحي
      console.log('[P20-R1·قياس] داخل الحد بـ0.001:', JSON.stringify(iv), 'width=', w);
    });

    it('أ-٥: التناظر — ±dy ⇒ نفس العرض بالبت والانعكاس حول cx (x0(+) + x1(−) = 2cx)', () => {
      for (const d of [30, 60, 100, 119]) {
        const up = widthAtY(ELL, 120 + d, BOX);
        const down = widthAtY(ELL, 120 - d, BOX);
        expect(width(up)).toBe(width(down));      // |dy| واحدة ⇒ half واحدة بالبت
        expect(up.x0 + down.x1).toBeCloseTo(400, 12); // 2cx
        expect(up.x1 + down.x0).toBeCloseTo(400, 12);
      }
    });
  });

  // ══ (ب) rect — التوسيط الضمني في الصندوق ═══════════════════════════════════
  describe('(ب) rect — موسّط في الصندوق (إحداثيات ضمنية)', () => {
    it('ب-١: داخل المدى الرأسي (بما فيه الطرفان بالضبط) ⇒ {80,320} بالبت — x0=(bw−w)/2', () => {
      for (const y of [40, 120, 200]) { // top=(240−160)/2=40 · bottom=top+h=200
        const iv = widthAtY(REC, y, BOX);
        expect(iv.x0).toBe(80);
        expect(iv.x1).toBe(320);
        expect(width(iv)).toBe(240); // w كاملة عند الطرفين أيضاً (لا نصف مفتوح هنا)
      }
    });

    it('ب-٢: خارج المدى الرأسي ⇒ فاصل صفري عند مركز الصندوق {200,200}', () => {
      for (const y of [39.999, 200.001, 0, 240, 1e9]) {
        const iv = widthAtY(REC, y, BOX);
        expect(iv.x0).toBe(200);
        expect(iv.x1).toBe(200);
        expect(width(iv)).toBe(0);
      }
    });

    it('ب-٣: rect أعرض من الصندوق (500×160) ⇒ فاصل بلا قصّ {−50,450} — الفيض يُعلن صادقاً', () => {
      // min-ink: widthAtY هندسة صافية عند الخط — القصّ مسار المتصل (exportService)
      const iv = widthAtY({ kind: 'rect', w: 500, h: 160 }, 120, BOX);
      expect(iv.x0).toBe(-50); // (400−500)/2
      expect(iv.x1).toBe(450);
      expect(width(iv)).toBe(500);
    });
  });

  // ══ (ج) polygon — scanline even-odd ⇒ أوسع جولة متصلة ══════════════════════
  describe('(ج) polygon — المسح even-odd وأوسع جولة متصلة', () => {
    it('ج-١: مستطيل-كمضلع [10,20]–[410,260] ⇒ {10,410} بالبت — والقاع نصف مفتوح ⇒ صفري عند 210', () => {
      expect(widthAtY(RECTP, 140, BOX)).toEqual({ x0: 10, x1: 410 });
      expect(widthAtY(RECTP, 20, BOX)).toEqual({ x0: 10, x1: 410 });  // الحد الأدنى مشمول
      expect(widthAtY(RECTP, 260, BOX)).toEqual({ x0: 210, x1: 210 }); // الحد الأعلى مسقَط ⇒ <2 تقاطع ⇒ منتصف bbox
    });

    it('ج-٢: المعيّن 45° — y=55 ⇒ {55,165} · مستوى الرؤوس y=110 ⇒ {0,220} · القمة y=0 ⇒ {110,110} صفري', () => {
      const D = poly(DIAMOND);
      expect(widthAtY(D, 55, BOX)).toEqual({ x0: 55, x1: 165 });  // وتر خطي 220−2·55
      expect(widthAtY(D, 110, BOX)).toEqual({ x0: 0, x1: 220 });  // رأسان على الخط ⇒ تقاطع واحد لكل زوج
      const apex = widthAtY(D, 0, BOX);
      expect(apex.x0).toBe(110); // القمة: تقاطعان متطابقان ⇒ صفري عند القمة نفسها
      expect(apex.x1).toBe(110);
    });

    it('ج-٣: U مقعّرة (ذراعان 40/20) — أوسع جولة لا الاتحاد: y=30 ⇒ {0,40} لا {0,100}', () => {
      expect(widthAtY(U, 30, BOX)).toEqual({ x0: 0, x1: 40 });   // الجولتان [0,40]/[80,100] ⇒ الأعرض
      expect(widthAtY(U, 85, BOX)).toEqual({ x0: 0, x1: 100 });  // القاعدة صلبة
      expect(widthAtY(U, 70, BOX)).toEqual({ x0: 0, x1: 100 });  // قاع الثقبة: نصف مفتوح
      expect(widthAtY(U, 0, BOX)).toEqual({ x0: 0, x1: 40 });    // سقف الذراعين
    });

    it('ج-٤: أقل من تقاطعين ⇒ صفري عند منتصف bbox المضلع — فوق/تحت/الحد الأعلى', () => {
      expect(widthAtY(U, 150, BOX)).toEqual({ x0: 50, x1: 50 }); // فوق كلياً — (0+100)/2
      expect(widthAtY(U, -10, BOX)).toEqual({ x0: 50, x1: 50 }); // تحت كلياً
      expect(widthAtY(U, 100, BOX)).toEqual({ x0: 50, x1: 50 }); // قاع U — مسقَط
      expect(widthAtY(poly([[5, 0], [10, 0], [8, 8]]), -5, BOX)).toEqual({ x0: 7.5, x1: 7.5 }); // مثلث فوق خطه
    });

    it('ج-٥: 512-gon (دائرة r=120) ⇒ وتر المركز 240 (تقريب الدائرة حتى دقة float)', () => {
      const iv = widthAtY(POLY512, 150, BOX);
      expect(iv.x0).toBeCloseTo(80, 9);
      expect(iv.x1).toBeCloseTo(320, 9);
      expect(width(iv)).toBeCloseTo(240, 9); // 2r بالضبط عند خط المركز
      console.log('[P20-R1·قياس] 512-gon@150:', JSON.stringify(iv));
    });
  });

  // ══ (د) بوابات اللا-انتهاء — نمط fin() (لا نشر NaN إطلاقاً) ════════════════
  describe('(د) بوابات اللا-انتهاء — fin() بلا نشر NaN', () => {
    it('د-١: y=NaN/±∞ ⇒ فاصل صفري عند bw/2 للأنواع الثلاثة {200,200}', () => {
      for (const y of [NaN, Infinity, -Infinity]) {
        for (const shape of [ELL, REC, U]) {
          const iv = widthAtY(shape, y, BOX);
          expect(iv.x0).toBe(200);
          expect(iv.x1).toBe(200);
          expect(Number.isFinite(iv.x0)).toBe(true);
          expect(Number.isFinite(iv.x1)).toBe(true);
        }
      }
    });

    it('د-٢: ellipse a/b غير منتهٍ أو ≤0 ⇒ صفري عند bw/2 — a∈{NaN,0,−5,∞} وبالمثل b', () => {
      for (const a of [NaN, 0, -5, Infinity]) {
        const iv = widthAtY({ kind: 'ellipse', a, b: 120, cx: 200, cy: 120 }, 120, BOX);
        expect(iv.x0).toBe(200);
        expect(iv.x1).toBe(200);
      }
      for (const b of [NaN, 0, -5, Infinity]) {
        const iv = widthAtY({ kind: 'ellipse', a: 200, b, cx: 200, cy: 120 }, 120, BOX);
        expect(iv.x0).toBe(200);
        expect(iv.x1).toBe(200);
      }
    });

    it('د-٣: ellipse cx/cy غير منتهيين ⇒ fin⇒0 — انحراف مقيس موثق: وتر حول 0 لا «صفري عند bw/2»', () => {
      // bubbleShape.ts:374: fin(cx)=0 — الحراسة على a/b فقط؛ الأطراف منتهية (لا نشر NaN)
      const cxNaN = widthAtY({ kind: 'ellipse', a: 200, b: 120, cx: NaN, cy: 120 }, 120, BOX);
      expect(Number.isFinite(cxNaN.x0) && Number.isFinite(cxNaN.x1)).toBe(true);
      console.log('[P20-R1·قياس] cx=NaN:', JSON.stringify(cxNaN));
      expect(cxNaN.x0).toBe(-200); // المركز المُصفَّر 0 ⇒ وتر كامل حول الأصل
      expect(cxNaN.x1).toBe(200);
      const cyNaNIn = widthAtY({ kind: 'ellipse', a: 200, b: 120, cx: 200, cy: NaN }, 60, BOX);
      expect(Number.isFinite(cyNaNIn.x0) && Number.isFinite(cyNaNIn.x1)).toBe(true);
      expect(cyNaNIn.x0).toBeCloseTo(200 - 173.20508075688772, 9); // fin(cy)=0 ⇒ dy=60 ⇒ وتر a√3 حول cx
      expect(cyNaNIn.x1).toBeCloseTo(200 + 173.20508075688772, 9);
      const cyNaNOut = widthAtY({ kind: 'ellipse', a: 200, b: 120, cx: 200, cy: NaN }, 180, BOX);
      expect(cyNaNOut.x0).toBe(200); // |dy|=180 ≥ b ⇒ صفري عند cx السليم
      expect(cyNaNOut.x1).toBe(200);
    });

    it('د-٤: rect w/h غير منتهٍ أو ≤0 ⇒ صفري عند bw/2', () => {
      for (const w of [NaN, 0, -5, Infinity]) {
        const iv = widthAtY({ kind: 'rect', w, h: 160 }, 120, BOX);
        expect(iv.x0).toBe(200);
        expect(iv.x1).toBe(200);
      }
      for (const h of [NaN, 0, -5, Infinity]) {
        const iv = widthAtY({ kind: 'rect', w: 240, h }, 120, BOX);
        expect(iv.x0).toBe(200);
        expect(iv.x1).toBe(200);
      }
    });

    it('د-٥: إحداثية مضلع NaN/∞ ⇒ تُصلح fin⇒0 ويستمر المسح — انحراف مقيس موثق (أطراف منتهية)', () => {
      // bubbleShape.ts:389-390: fin للرؤوس — لا فاصل صفري؛ عبارة التكليف «polygon NaN ⇒ zero» لا تتحقق
      const bad = poly([[NaN, 20], [410, 20], [410, 260], [10, 260]]);
      const iv = widthAtY(bad, 140, BOX);
      expect(Number.isFinite(iv.x0) && Number.isFinite(iv.x1)).toBe(true);
      console.log('[P20-R1·قياس] polygon NaN coord:', JSON.stringify(iv));
      expect(iv.x0).toBe(5);  // الرأس (0,20) ⇒ الحافة اليسراء (10,260)→(0,20) مائلة ⇒ x=5 عند y=140
      expect(iv.x1).toBe(410);
      const badInf = poly([[Infinity, 20], [410, 20], [410, 260], [10, 260]]);
      expect(widthAtY(badInf, 140, BOX)).toEqual(iv); // ∞ كذلك fin⇒0 — نفس المسار بالبت
      const allNaN = widthAtY(poly([[NaN, NaN], [NaN, NaN], [NaN, NaN]]), 100, BOX);
      expect(allNaN.x0).toBe(0); // كل الرؤوس (0,0) ⇒ بلا تقاطعات ⇒ منتصف bbox=0
      expect(allNaN.x1).toBe(0);
      expect(Number.isFinite(allNaN.x0) && Number.isFinite(allNaN.x1)).toBe(true);
    });

    it('د-٦: صندوق غير منتهٍ ⇒ fin⇒0 — rect خارج المدى ⇒ {0,0}؛ ووتر ellipse لا يقرأ الصندوق', () => {
      const iv = widthAtY(REC, 300, { w: NaN, h: 240 }); // bw=0 ⇒ الصفري عند 0
      expect(iv.x0).toBe(0);
      expect(iv.x1).toBe(0);
      const chord = widthAtY(ELL, 120, { w: NaN, h: 240 }); // مسار الوتر مستقل عن الصندوق
      expect(chord.x0).toBe(0);
      expect(chord.x1).toBe(400);
    });
  });

  // ══ (هـ) bandInterval — تقاطع عينات النطاق بطرفيه ══════════════════════════
  describe('(هـ) bandInterval — الفاصل الحاكم = [max(x0), min(x1)] بطرفي النطاق', () => {
    it('هـ-١: نطاق متماثل [cy−30, cy+30] ⇒ الطرفان يحكمان — cx∓200·√(1−(30/120)²)', () => {
      const band = bandInterval(ELL, 90, 150, BOX, 1);
      const half = chordHalf(150); // = chordHalf(90): 193.64916731037086
      expect(band.x0).toBeCloseTo(200 - half, 12);
      expect(band.x1).toBeCloseTo(200 + half, 12);
      expect(width(band)).toBeCloseTo(387.2983346207417, 9); // 2·193.64916731037086 المقيس
      console.log('[P20-R1·قياس] band [90,150]:', JSON.stringify(band));
    });

    it('هـ-٢: نطاق يعبر حافة القطع ⇒ انهيار صفري عند cx — وكذلك الخارج كلياً وrect الجزئي عند مركز الصندوق', () => {
      expect(bandInterval(ELL, 0, 40, BOX, 1)).toEqual({ x0: 200, x1: 200 });    // من الحافة العليا إلى الداخل
      expect(bandInterval(ELL, 250, 270, BOX, 4)).toEqual({ x0: 200, x1: 200 }); // خارج كلياً (فوق الحافة السفلى)
      expect(bandInterval(REC, 35, 205, BOX, 1)).toEqual({ x0: 200, x1: 200 });   // عينات خارج المدى ⇒ الصفري يحكم
    });

    it('هـ-٣: كناري الرتابة — عرض [cy−s, cy+s] لا ينقص مع انكماش s (9 قيم مقيسة مطبوعة)', () => {
      const ss = [130, 120, 110, 90, 60, 30, 10, 3, 1];
      const widths = ss.map((s) => width(bandInterval(ELL, 120 - s, 120 + s, BOX, 1)));
      for (let i = 1; i < widths.length; i++) {
        expect(widths[i]!).toBeGreaterThanOrEqual(widths[i - 1]!); // الرتابة: s أصغر ⇒ عرض أكبر أو مساوٍ
      }
      for (let k = 0; k < ss.length; k++) {
        const s = ss[k]!;
        if (s < 120) expect(widths[k]!).toBeCloseTo(2 * chordHalf(120 + s), 9); // الصيغة المغلقة
        else expect(widths[k]!).toBe(0); // الطرفان على/خارج الحد ⇒ الصفري عند cx
      }
      console.log('[P20-R1·قياس] رتابة s→width:', JSON.stringify(ss.map((s, k) => [s, widths[k]])));
    });

    it('هـ-٤: الطرفان مشمولان حصراً — نطاق أحادي [cy, cy+d] ≡ مسح الطرف البعيد؛ span=0 ≡ مسح واحد', () => {
      const band = bandInterval(ELL, 120, 150, BOX, 1);
      expect(band).toEqual(widthAtY(ELL, 150, BOX)); // |dy| الأكبر (الطرف البعيد) يحكم بالبت
      expect(band.x0).toBeGreaterThan(widthAtY(ELL, 120, BOX).x0); // محافظ داخل السطر: أضيق من مركزه
      const degenerate = bandInterval(ELL, 150, 150, BOX, 1);
      expect(degenerate).toEqual(widthAtY(ELL, 150, BOX)); // span=0 ⇒ مسح واحد عند yTop
    });

    it('هـ-٥: الشبكة — الخشنة (n=2: الطرفان فقط) ≡ مسح الطرف؛ والمنحلة (0/−5/NaN/∞) ≡ grid=1 بالبت', () => {
      expect(bandInterval(ELL, 150, 210, BOX, 30)).toEqual(widthAtY(ELL, 210, BOX)); // ceil(60/30)=2
      expect(bandInterval(ELL, 150, 210, BOX, 100)).toEqual(widthAtY(ELL, 210, BOX)); // max(2, 1)=2
      const g1 = bandInterval(ELL, 150, 210, BOX, 1);
      for (const g of [0, -5, NaN, Infinity]) {
        expect(JSON.stringify(bandInterval(ELL, 150, 210, BOX, g))).toBe(JSON.stringify(g1)); // step=max(1,fin(g))=1
      }
    });

    it('هـ-٦: انعكاس الفاصل — شريط مائل (إزاحة 100 > عرض 30) ⇒ فرع الانهيار: صفري عند x0 الحاكم {90,90}', () => {
      // توثيق: تعليق المصدر يقول «صفري عند منتصف الفترة» والسلوك المقيس عند x0
      // (bubbleShape.ts:435-436) — انحراف تعليق لا عقد؛ القيمة مقيسة ومقفولة.
      const band = bandInterval(SLANT, 10, 90, BOX, 1);
      console.log('[P20-R1·قياس] band الشريط المائل [10,90]:', JSON.stringify(band));
      expect(band.x0).toBe(90); // max(x0)=x0(90)=90 (العينة السفلى الأبعد يميناً)
      expect(band.x1).toBe(90); // min(x1)=x1(10)=40 < 90 ⇒ انهيار ⇒ الصفري عند x0
    });

    it('هـ-٧: الحتمية — نداءان متطابقان ⇒ JSON بالبت (نطاقات الأنواع الثلاثة)', () => {
      const run = (): string => JSON.stringify([
        bandInterval(ELL, 90, 150, BOX, 1),
        bandInterval(ELL, 0, 40, BOX, 1),
        bandInterval(REC, 35, 205, BOX, 1),
        bandInterval(U, 0, 100, BOX, 2),
        bandInterval(SLANT, 10, 90, BOX, 1),
        bandInterval(POLY512, 100, 200, BOX, 4),
      ]);
      expect(run()).toBe(run());
    });
  });

  // ══ (و) AUTOFIT_MAX_PROBES — تثبيت حرفي (عقد C02 §2) ═══════════════════════
  describe('(و) AUTOFIT_MAX_PROBES — تثبيت حرفي', () => {
    it('و-١: AUTOFIT_MAX_PROBES = 64 حرفياً — العقد المسجَّل requirements-freeze.md:137 (مسح −1px هابط)', () => {
      expect(AUTOFIT_MAX_PROBES).toBe(64);
      expect(Number.isInteger(AUTOFIT_MAX_PROBES)).toBe(true);
    });
  });

  // ══ (ز) effectAwareProfile — الكومة المحايدة: إزاحة −bbox فقط ═══════════════
  describe('(ز) effectAwareProfile — الكومة المحايدة ⇒ إزاحة −bbox.x/−bbox.y فقط', () => {
    it('ز-١: شكل null ⇒ null — بلا سقوط (مسار الحشية الرباعية القائم بالبت)', () => {
      expect(effectAwareProfile(null, EB, null)).toBeNull();
      expect(effectAwareProfile(null, EB, undefined)).toBeNull();
      expect(effectAwareProfile(null, EB, mkStack(90, 2))).toBeNull();
    });

    it('ز-٢: ellipse ⇒ مركزه يُزاح −bbox وa/b كما هما — والملف ≡ كناري widthAtY (تقابل القمع)', () => {
      const out = effectAwareProfile(ELL_PAGE, EB, null);
      expect(out?.kind).toBe('ellipse');
      if (out?.kind === 'ellipse') {
        expect(out.a).toBe(200);
        expect(out.b).toBe(120);
        expect(out.cx).toBe(200); // 300 − 100
        expect(out.cy).toBe(120); // 180 − 60
      }
      expect(out).toEqual(ELL); // ELL_PAGE@(300,180) داخل EB ⇒ ELL@(200,120) بالقيم
    });

    it('ز-٣: polygon ⇒ قممه تُزاح −bbox — U_PAGE ⇒ U بالقيم (رأساً برأس)', () => {
      const out = effectAwareProfile(U_PAGE, EB, null);
      expect(out?.kind).toBe('polygon');
      if (out?.kind === 'polygon') {
        expect(out.pts).toHaveLength(8);
        out.pts.forEach((p, i) => {
          expect(p[0]).toBe(U_PTS[i]![0]);
          expect(p[1]).toBe(U_PTS[i]![1]);
        });
      }
      expect(out).toEqual(U);
    });

    it('ز-٤: rect ⇒ الكائن نفسه بالمرجع (toBe — إحداثيات ضمنية لا تُزاح) وقيمه كما هي', () => {
      const out = effectAwareProfile(RECT_PAGE, EB, null);
      expect(out).toBe(RECT_PAGE); // مرجع الشكل الخام نفسه — دلالة المصدر «: shape»
      expect(out).toEqual({ kind: 'rect', w: 240, h: 160 });
      expect(effectAwareProfile(RECT_PAGE, EB, mkStack(0, 1))).toBe(RECT_PAGE);
    });

    it('ز-٥: تنويعات الحياد كلها ≡ بلا كومة بالبت — 360°/−720° · scale 0/−2/NaN/∞ · deg NaN/∞ · تأثيرات فعلية', () => {
      const neutral = JSON.stringify(effectAwareProfile(ELL_PAGE, EB, null));
      const stacks: TextEffectStack[] = [
        mkStack(0, 1),
        mkStack(360, 1),   // 360%360=0 ⇒ محايد
        mkStack(-720, 1),  // −720%360=−0 ⇒ محايد
        mkStack(0, 0),     // scale غائب الفعالية ⇒ 1
        mkStack(0, -2),
        mkStack(0, NaN),
        mkStack(0, Infinity),
        mkStack(NaN, 1),   // deg غير منتهٍ ⇒ 0
        mkStack(Infinity, 1),
        mkStack(NaN, NaN),
        { effects: [oFx()], rotationDeg: 0, scale: 1 }, // تأثير فعلي — الملف لا يقرأ الحبر
        EMPTY_EFFECT_STACK,
      ];
      for (const st of stacks) {
        expect(JSON.stringify(effectAwareProfile(ELL_PAGE, EB, st))).toBe(neutral);
      }
    });
  });

  // ══ (ح) effectAwareProfile — التناظر المضاد T⁻¹ عند غير المحايد ═════════════
  describe('(ح) effectAwareProfile — التناظر المضاد T⁻¹ = c + R(+θ)·(p−c)/s ثم −bbox', () => {
    it('ح-١: rect@90°/s=2 ⇒ مضلع 4 رؤوس ≡ الرياضة اليدوية (نفس الصيغة رأساً برأس)', () => {
      const out = effectAwareProfile(RECT_PAGE, EB, mkStack(90, 2));
      expect(out?.kind).toBe('polygon');
      if (out?.kind === 'polygon') {
        expect(out.pts).toHaveLength(4);
        const inv = invManual(EB, 90, 2);
        const rx = EB.x + (EB.w - RECT_PAGE.w) / 2, ry = EB.y + (EB.h - RECT_PAGE.h) / 2;
        const corners: Array<readonly [number, number]> = [
          [rx, ry], [rx + RECT_PAGE.w, ry], [rx + RECT_PAGE.w, ry + RECT_PAGE.h], [rx, ry + RECT_PAGE.h],
        ];
        corners.forEach(([x, y], i) => {
          const p = inv(x, y);
          expect(out.pts[i]![0]).toBeCloseTo(p[0] - EB.x, 12);
          expect(out.pts[i]![1]).toBeCloseTo(p[1] - EB.y, 12);
        });
      }
    });

    it('ح-٢: ellipse@90°/s=2 ⇒ مضلع 24 رأساً ≡ الرياضة اليدوية (نفس t=k·2π/24)', () => {
      const out = effectAwareProfile(ELL_PAGE, EB, mkStack(90, 2));
      expect(out?.kind).toBe('polygon');
      if (out?.kind === 'polygon') {
        expect(out.pts).toHaveLength(24);
        const inv = invManual(EB, 90, 2);
        for (let k = 0; k < 24; k++) {
          const t = (k * 2 * Math.PI) / 24;
          const p = inv(ELL_PAGE.cx + ELL_PAGE.a * Math.cos(t), ELL_PAGE.cy + ELL_PAGE.b * Math.sin(t));
          expect(out.pts[k]![0]).toBeCloseTo(p[0] - EB.x, 12);
          expect(out.pts[k]![1]).toBeCloseTo(p[1] - EB.y, 12);
        }
      }
    });

    it('ح-٣: polygon@37°/s=1.5 ⇒ قممه ≡ الرياضة اليدوية (زاوية غير محورية)', () => {
      const out = effectAwareProfile(U_PAGE, EB, mkStack(37, 1.5));
      expect(out?.kind).toBe('polygon');
      if (out?.kind === 'polygon') {
        const inv = invManual(EB, 37, 1.5);
        U_PTS.forEach(([x, y], i) => {
          const p = inv(x + EB.x, y + EB.y); // U_PAGE = U_PTS ⊕ (100,60)
          expect(out.pts[i]![0]).toBeCloseTo(p[0] - EB.x, 12);
          expect(out.pts[i]![1]).toBeCloseTo(p[1] - EB.y, 12);
        });
      }
    });

    it('ح-٤: قياس صرف (0°, s=2) ودوران صرف (90°, s=1) ⇒ نفس الرياضة اليدوية', () => {
      const pureScale = effectAwareProfile(U_PAGE, EB, mkStack(0, 2));
      const rotOnly = effectAwareProfile(U_PAGE, EB, mkStack(90, 1));
      expect(pureScale?.kind).toBe('polygon');
      expect(rotOnly?.kind).toBe('polygon');
      if (pureScale?.kind === 'polygon' && rotOnly?.kind === 'polygon') {
        const invS = invManual(EB, 0, 2);
        const invR = invManual(EB, 90, 1);
        U_PTS.forEach(([x, y], i) => {
          const a = invS(x + EB.x, y + EB.y);
          const b = invR(x + EB.x, y + EB.y);
          expect(pureScale.pts[i]![0]).toBeCloseTo(a[0] - EB.x, 12);
          expect(pureScale.pts[i]![1]).toBeCloseTo(a[1] - EB.y, 12);
          expect(rotOnly.pts[i]![0]).toBeCloseTo(b[0] - EB.x, 12);
          expect(rotOnly.pts[i]![1]).toBeCloseTo(b[1] - EB.y, 12);
        });
      }
    });

    it('ح-٥: القيم غير المنتهية — deg NaN/∞ ⇒ 0 (محايد عند s=1) · scale NaN/0/−2/∞ ⇒ 1 · deg NaN مع s=2 ⇒ قياس صرف', () => {
      const neutral = JSON.stringify(effectAwareProfile(ELL_PAGE, EB, null));
      expect(JSON.stringify(effectAwareProfile(ELL_PAGE, EB, mkStack(NaN, 1)))).toBe(neutral);
      expect(JSON.stringify(effectAwareProfile(ELL_PAGE, EB, mkStack(Infinity, 1)))).toBe(neutral);
      const rot90 = JSON.stringify(effectAwareProfile(U_PAGE, EB, mkStack(90, 1)));
      for (const s of [NaN, 0, -2, Infinity]) {
        expect(JSON.stringify(effectAwareProfile(U_PAGE, EB, mkStack(90, s)))).toBe(rot90); // s المنقّاة ⇒ 1
      }
      // deg=NaN ⇒ 0: مع s=2 يبقى التحويل قياساً صرفاً حول المركز (θ=0)
      const nanDeg = effectAwareProfile(U_PAGE, EB, mkStack(NaN, 2));
      const scale2 = effectAwareProfile(U_PAGE, EB, mkStack(0, 2));
      expect(JSON.stringify(nanDeg)).toBe(JSON.stringify(scale2));
    });
  });

  // ══ (ط) سقف الأداء — مقيس ومطبوع (حدود كريمة) ══════════════════════════════
  describe('(ط) سقف الأداء — مقيس ومطبوع', () => {
    it('ط-١: 512-gon ⇒ أقل من 2ms/نداء (أفضل 3 جولات ×100 نداء — تقريب دائرة 512 رأساً)', () => {
      const ys = [150, 100, 200, 90, 210];
      for (let i = 0; i < 10; i++) widthAtY(POLY512, ys[i % ys.length]!, BOX); // إحماء JIT
      const avgs: number[] = [];
      for (let r = 0; r < 3; r++) {
        const t0 = performance.now();
        for (let i = 0; i < 100; i++) widthAtY(POLY512, ys[i % ys.length]!, BOX);
        avgs.push((performance.now() - t0) / 100);
      }
      const best = Math.min(...avgs); // أفضل الجولات — الضجيج لا يزيد السرعة قط
      console.log(`[P20-R1·أداء] 512-gon ×100 ×3: avg=[${avgs.map((a) => a.toFixed(4)).join(', ')}]ms · best=${best.toFixed(4)}ms/نداء (السقف 2ms)`);
      expect(best).toBeLessThan(2);
    });

    it('ط-٢: ellipse/rect O(1) ⇒ أقل من 0.01ms/نداء (أفضل 3 جولات ×10000 نداء لكلٍّ منهما)', () => {
      for (let i = 0; i < 200; i++) { widthAtY(ELL, 120 + (i % 240), BOX); widthAtY(REC, 40 + (i % 160), BOX); } // إحماء
      const bestOf = (shape: WritableShape, base: number, span: number): number => {
        const avgs: number[] = [];
        for (let r = 0; r < 3; r++) {
          const t0 = performance.now();
          for (let i = 0; i < 10000; i++) widthAtY(shape, base + (i % span), BOX);
          avgs.push((performance.now() - t0) / 10000);
        }
        return Math.min(...avgs);
      };
      const bestE = bestOf(ELL, 120, 240);
      const bestR = bestOf(REC, 40, 160);
      console.log(`[P20-R1·أداء] ellipse ×10000: best=${bestE.toFixed(6)}ms · rect ×10000: best=${bestR.toFixed(6)}ms (السقف 0.01ms)`);
      expect(bestE).toBeLessThan(0.01);
      expect(bestR).toBeLessThan(0.01);
    });
  });

  // ══ (ي) الحتمية ×2 — البطارية الدلالية كاملة JSON بالبت ════════════════════
  describe('(ي) الحتمية ×2 — البطارية كاملة', () => {
    it('ي-١: جولتان كاملتان (widthAtY + bandInterval + effectAwareProfile) ⇒ ملخص JSON متطابق بالبت', () => {
      const battery = (): string => {
        const rows: unknown[] = [];
        const ys = [NaN, -Infinity, Infinity, -10, 0, 60, 119.999, 120, 150, 180, 210, 239.999, 240, 300, 1e9];
        for (const y of ys) {
          rows.push(
            widthAtY(ELL, y, BOX),
            widthAtY(REC, y, BOX),
            widthAtY(U, y, BOX),
            widthAtY(SLANT, y, BOX),
          );
        }
        rows.push(widthAtY(POLY512, 150, BOX), widthAtY(POLY512, 100, BOX));
        const bands: Array<[number, number, number]> = [
          [90, 150, 1], [150, 210, 1], [0, 40, 1], [250, 270, 4], [150, 210, 30], [150, 210, 100],
          [35, 205, 1], [10, 90, 1], [0, 100, 2],
        ];
        for (const [a, b, g] of bands) {
          rows.push(
            bandInterval(ELL, a, b, BOX, g),
            bandInterval(REC, a, b, BOX, g),
            bandInterval(U, a, b, BOX, g),
            bandInterval(SLANT, a, b, BOX, g),
          );
        }
        rows.push(
          effectAwareProfile(null, EB, null),
          effectAwareProfile(ELL_PAGE, EB, null),
          effectAwareProfile(RECT_PAGE, EB, mkStack(0, 1)),
          effectAwareProfile(U_PAGE, EB, EMPTY_EFFECT_STACK),
          effectAwareProfile(ELL_PAGE, EB, mkStack(90, 2)),
          effectAwareProfile(RECT_PAGE, EB, mkStack(90, 2)),
          effectAwareProfile(U_PAGE, EB, mkStack(37, 1.5)),
          effectAwareProfile(U_PAGE, EB, mkStack(0, 2)),
          effectAwareProfile(ELL_PAGE, EB, mkStack(NaN, 1)),
          effectAwareProfile(RECT_PAGE, EB, mkStack(360, 2)), // deg%360=0 مع s≠1 ⇒ تحويل كامل
        );
        return JSON.stringify(rows);
      };
      const first = battery();
      const second = battery();
      expect(second).toBe(first); // بت-مطابقة (نمط ح-١/ب-٣ في bubbleShape.test.ts)
      expect(first.length).toBeGreaterThan(1000); // بطارية غير تافهة (~112 صفّاً)
    });
  });
});

// ── القفل ─────────────────────────────────────────────────────────────────────
// العدد المقفل النهائي: 40 it — أ(5) · ب(3) · ج(5) · د(6) · هـ(7) · و(1) · ز(5)
// · ح(5) · ط(2) · ي(1). أي إضافة/حذف بعده قرار مرقّم في تقرير الهبوط.
