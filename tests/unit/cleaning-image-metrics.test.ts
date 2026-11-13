// ═══════════════════════════════════════════════════════════════════════════
// وحدة المقاييس المساعدة النقية — STAGE 05 · PHASE 20 (NFR-T5-007 · تحكيم 20-5)
// ============================================================================
// اختبار src/shared/cleaning/imageMetrics.ts: psnrLumaDb (إضاءة BT.601 —
// Infinity حرفياً عند التطابق اللومي)، ssimGray (نوافذ 8×8 غاوسية sigma=1.5
// بانزلاق stride=4 — القيم المجمدة)، pixelDiffStats (فرق واعٍ بالقناع، ألفا
// محذوف حصراً). كل قيمة متوقعة مكتوبة يدوياً كصيغة مغلقة مع اشتقاقها في
// تعليق — لا اختبار تنفيذ-بنفسه الدائري أبداً؛ الأرقام العشرية الطويلة في
// التعليقات تقويمٌ بصري والمصدر هو الصيغة المغلقة نفسها. القيم اليدوية
// تستعمل ثابتَي Wang C1=(0.01·255)²=6.5025 وC2=(0.03·255)²=58.5225.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import { pixelDiffStats, psnrLumaDb, ssimGray } from '@shared/cleaning/imageMetrics';
import type { MaskLike } from '@shared/cleaning/imageMetrics';

// ── بانٍ محلي حتمي (لا RNG ولا ساعة — مرآة نمط العائلة) ──

/** لوحة رمادية مصمتة: كل بكسل (v,v,v,alpha) — الإضاءة ≈ v (أوزان BT.601 مجموعها 1). */
function graySolid(w: number, h: number, v: number, alpha = 255): Uint8Array<ArrayBuffer> {
  const d = new Uint8Array(new ArrayBuffer(w * h * 4));
  for (let p = 0; p < w * h; p++) {
    d[p * 4] = v;
    d[p * 4 + 1] = v;
    d[p * 4 + 2] = v;
    d[p * 4 + 3] = alpha;
  }
  return d;
}

/** تدرّج قطري حتمي (محتوى غير مصمت يمرّر أوزان النافذة الغاوسية فعلياً). */
function gradient(w: number, h: number): Uint8Array<ArrayBuffer> {
  const d = new Uint8Array(new ArrayBuffer(w * h * 4));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = (x * 31 + y * 17) % 256;
      const o = (y * w + x) * 4;
      d[o] = v;
      d[o + 1] = v;
      d[o + 2] = v;
      d[o + 3] = 255;
    }
  }
  return d;
}

/** وضع بكسل RGBA عند (x,y) في بافر بعرض w. */
function setPx(
  d: Uint8Array,
  w: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): void {
  const o = (y * w + x) * 4;
  d[o] = r;
  d[o + 1] = g;
  d[o + 2] = b;
  d[o + 3] = a;
}

/** نسخة بافر مع إزاحة +k على قنوات RGB حصراً (ألفا يبقى). */
function shiftRgb(src: Uint8Array, k: number): Uint8Array<ArrayBuffer> {
  const d = new Uint8Array(src);
  for (let o = 0; o < d.length; o += 4) {
    d[o] = src[o]! + k;
    d[o + 1] = src[o + 1]! + k;
    d[o + 2] = src[o + 2]! + k;
  }
  return d;
}

/** قناع من فهارس بكسلات «الداخل» (255) والباقي 0. */
function maskFromPx(w: number, h: number, insidePx: number[]): MaskLike {
  const data = new Uint8Array(w * h);
  for (const p of insidePx) data[p] = 255;
  return { width: w, height: h, data };
}

/** g(t) = SSIM نافذةٍ μa=t وμb=t+10 وσab=σa²=σb² (إزاحة لومية ثابتة تُسقط حدي σ). */
const gShift10 = (t: number) => (2 * t * (t + 10) + 6.5025) / (t * t + (t + 10) * (t + 10) + 6.5025);

// ── 1) PSNR على إضاءة BT.601 ──

describe('psnrLumaDb — PSNR لومي BT.601 (تحكيم 20-5)', () => {
  it('صورتان متطابقتان ⇒ Number.POSITIVE_INFINITY حرفياً (لا قطع كاذب)', () => {
    const a = graySolid(4, 4, 100);
    const b = graySolid(4, 4, 100); // بناء ثانٍ مستقل — نفس البايتات
    expect(psnrLumaDb(a, b, 4, 4)).toBe(Number.POSITIVE_INFINITY);
  });

  it('إزاحة +5 على كل قنوات RGB (4×4) ⇒ MSE=25 ⇒ PSNR=10·log10(2601)', () => {
    // الاشتقاق: luma601(5,5,5) = 5·(0.299+0.587+0.114) = 5 لكل بكسل
    // ⇒ MSE = 5² = 25 ⇒ PSNR = 10·log10(255²/25) = 10·log10(65025/25)
    //          = 10·log10(2601) = 34.151403521958727
    const a = graySolid(4, 4, 100);
    const b = graySolid(4, 4, 105);
    expect(psnrLumaDb(a, b, 4, 4)).toBeCloseTo(10 * Math.log10(65025 / 25), 10);
  });

  it('إزاحة حمراء وحدها +10 ⇒ فرق لومي 0.299·10=2.99 (لا متوسط RGB) ⇒ PSNR=10·log10(65025/8.9401)', () => {
    // الاشتقاق: a=(100,100,100)، b=(110,100,100) لكل البكسلات:
    // فرق الإضاءة = 0.299·(110−100) = 2.99 حصراً — إثبات أن الحساب لومي
    // BT.601 لا متوسط RGB (متوسط RGB كان سيقول 10/3) ⇒ MSE = 2.99² = 8.9401
    // ⇒ PSNR = 10·log10(65025/8.9401) = 38.617379842190509
    const a = graySolid(4, 4, 100);
    const b = graySolid(4, 4, 100);
    for (let p = 0; p < 16; p++) b[p * 4] = 110;
    expect(psnrLumaDb(a, b, 4, 4)).toBeCloseTo(10 * Math.log10(65025 / 8.9401), 10);
  });

  it('اختلاف ألفا وحده ⇒ تطابق لومي ⇒ Infinity (ألفا خارج القياس حصراً)', () => {
    const a = graySolid(4, 4, 100, 255);
    const b = graySolid(4, 4, 100, 0);
    expect(psnrLumaDb(a, b, 4, 4)).toBe(Number.POSITIVE_INFINITY);
  });

  it('عدم تطابق الأطوال/الأبعاد ⇒ فشل صوت عالٍ باسم الدالة', () => {
    const a = graySolid(4, 4, 100);
    const b = graySolid(4, 4, 100);
    expect(() => psnrLumaDb(a, new Uint8Array(60), 4, 4)).toThrowError(/imageMetrics\.psnrLumaDb/);
    expect(() => psnrLumaDb(new Uint8Array(68), b, 4, 4)).toThrowError(/imageMetrics\.psnrLumaDb/);
    expect(() => psnrLumaDb(a, b, 0, 4)).toThrowError(/imageMetrics\.psnrLumaDb/);
    expect(() => psnrLumaDb(a, b, 4, 4.5)).toThrowError(/imageMetrics\.psnrLumaDb/);
  });
});

// ── 2) SSIM الرمادي — نوافذ 8×8 غاوسية (sigma=1.5, stride=4) ──

describe('ssimGray — متوسط SSIM على نوافذ 8×8 غاوسية (sigma=1.5, stride=4)', () => {
  it('صورتان متطابقتان غير مصمتتين ⇒ 1 (ضمن 1e-9)', () => {
    // تدرّج قطري: μa=μb وda=db بتّياً في كل نافذة ⇒ σab=σa²=σb² ⇒ الناتج 1
    // حتى عند σ=0 — ثابتا C1/C2 يحفظان الاستقرار (نص التحكيم).
    const a = gradient(16, 16);
    const b = gradient(16, 16); // بناء ثانٍ مستقل — نفس البايتات
    expect(ssimGray(a, b, 16, 16)).toBeCloseTo(1, 9);
    expect(ssimGray(gradient(8, 8), gradient(8, 8), 8, 8)).toBeCloseTo(1, 9);
  });

  it('ثابتتان 100 مقابل 160 (16×16 ⇒ 9 نوافذ كلها نفس القيمة) ⇒ صيغة σ=0 المغلقة', () => {
    // الاشتقاق: صورتان مصمتتان ⇒ σa=σb=σab=0 في كل نافذة ⇒ حدا C2 يتلاشيان
    // (المقام والبسط يحملان (0+C2) معاً):
    //   SSIM = (2μaμb+C1)/(μa²+μb²+C1) = (2·100·160+6.5025)/(100²+160²+6.5025)
    //        = 32006.5025/35606.5025 = 0.89889487180045269
    // مواضع النوافذ التسع: x0,y0 ∈ {0,4,8} — كلها نفس القيمة ⇒ المتوسط نفسه.
    const a = graySolid(16, 16, 100);
    const b = graySolid(16, 16, 160);
    expect(ssimGray(a, b, 16, 16)).toBeCloseTo(32006.5025 / 35606.5025, 10);
  });

  it('صورة 8×8 بالضبط ⇒ نافذة واحدة (x0=y0=0 حصراً — لا موضع ثانٍ للانزلاق)', () => {
    // نفس الصيغة المغلقة أعلاه: (16−8)/4+1 = 3 مواضع لا توجد هنا — البعد 8
    // يستوعب نافذة واحدة بالضبط (x0=0؛ الانزلاق التالي 4+8=12 > 8 مقصوص).
    const a = graySolid(8, 8, 100);
    const b = graySolid(8, 8, 160);
    expect(ssimGray(a, b, 8, 8)).toBeCloseTo(32006.5025 / 35606.5025, 10);
  });

  it('opts مخصص (window=4, stride=4) على 8×8 ⇒ 4 نوافذ غير متراكبة بأربع قيم مغلقة', () => {
    // البناء: a مصمتة 100؛ b أرباع مصمتة TL=100/TR=160/BL=120/BR=80 — كل
    // نافذة 4×4 تسقط بالضبط على ربع واحد ⇒ σa=σb=σab=0 فيها كلها:
    //   TL: b=100 ⇒ تطابق تام ⇒ 1
    //   TR: (2·100·160+6.5025)/(100²+160²+6.5025) = 32006.5025/35606.5025
    //   BL: (2·100·120+6.5025)/(100²+120²+6.5025) = 24006.5025/24406.5025
    //   BR: (2·100·80+6.5025)/(100²+80²+6.5025)   = 16006.5025/16406.5025
    // المتوسط = (1 + 32006.5025/35606.5025 + 24006.5025/24406.5025
    //            + 16006.5025/16406.5025)/4 = 0.96453130491164030
    // القيم الأربع مختلفة ⇒ القيمة المتوقعة تشفّر العد 4 حرفياً (لو انهار
    // العد إلى نافذة TL وحدها لكان الناتج 1).
    const a = graySolid(8, 8, 100);
    const b = graySolid(8, 8, 100);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const v = y < 4 ? (x < 4 ? 100 : 160) : (x < 4 ? 120 : 80);
        setPx(b, 8, x, y, v, v, v);
      }
    }
    const expected =
      (1 + 32006.5025 / 35606.5025 + 24006.5025 / 24406.5025 + 16006.5025 / 16406.5025) / 4;
    expect(ssimGray(a, b, 8, 8, { window: 4, stride: 4 })).toBeCloseTo(expected, 10);
  });

  it('شبكة النوافذ الافتراضية 3×3 على 16×16 (أرباع + إزاحة ثابتة +10) ⇒ متوسط مُشتق يدوياً', () => {
    // البناء: a أرباع (TL=BR=160، TR=BL=100)؛ b = a+10 على RGB. لأن الإزاحة
    // لومية ثابتة: σab=σa²=σb² في كل نافذة ⇒ حدا σ يتلاشيان وتبقى
    //   SSIM_نافذة = (2μaμb+C1)/(μa²+μb²+C1) = g(μa)
    // والمتوسطان المرجّحان بالغاوس يُحسبان يدوياً بتناظر النافذة (انعكاس
    // المحور يوازن الأوزان: نصفان متساويان):
    //   الزوايا (0,0)/(8,8): داخل ربع 160 مصمت ⇒ μa=160 ⇒ g(160)
    //   الزوايا (0,8)/(8,0): داخل ربع 100 مصمت ⇒ μa=100 ⇒ g(100)
    //   الحافّات الأربع (0,4)/(4,0)/(4,8)/(8,4): نصفان بالمرآة ⇒ μa=(100+160)/2=130
    //   المركز (4,4): نمط الأرباع جداءُ إشارتين (±1) وΣ الأوزان على كل إشارة
    //   = 0 بالتناظر ⇒ μa=130، و(μa−L)²=30² ثابتة
    // g(160) = (2·160·170+6.5025)/(160²+170²+6.5025) = 54406.5025/54506.5025
    // g(100) = (2·100·110+6.5025)/(100²+110²+6.5025) = 22006.5025/22106.5025
    // g(130) = (2·130·140+6.5025)/(130²+140²+6.5025) = 36406.5025/36506.5025
    // المتوسط = (2·g(160)+2·g(100)+5·g(130))/9 = 0.99706526789452665
    // التوزيع 2/2/5 يشفّر الشبكة 3×3 حرفياً — انزياح عدد المواضع يكسر القيمة.
    const a = graySolid(16, 16, 100);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = (x < 8) === (y < 8) ? 160 : 100; // TL=BR=160، TR=BL=100
        setPx(a, 16, x, y, v, v, v);
      }
    }
    const b = shiftRgb(a, 10);
    const expected = (2 * gShift10(160) + 2 * gShift10(100) + 5 * gShift10(130)) / 9;
    expect(ssimGray(a, b, 16, 16)).toBeCloseTo(expected, 10);
  });

  it('قصّ النوافذ العابرة للحدود: 8×12 ⇒ موضعا y0∈{0,4} حصراً (لا y0=8)', () => {
    // البناء: a صفوف 0-7 = 100 وصفوف 8-11 = 160؛ b = a+10. الأبعاد 8×12:
    // x0=0 وحيد (8−8=0)؛ y0 ∈ {0,4} — الموضع y0=8 يحتاج صفوف 8-15 وهي خارج
    // الصورة ⇒ مقصوص. نافذة (0,0): مصمتة 100 ⇒ g(100)؛ نافذة (0,4): نصفان
    // بالمرآة (صفوف 4-7=100، صفوف 8-11=160) ⇒ μa=130 وσa²=30²=900 وσab=σa²
    // (إزاحة ثابتة) ⇒ g(130). المتوسط = (g(100)+g(130))/2 = 0.99636860303062025
    // — قيمتان مختلفتان ⇒ القيمة تشفّر العد 2 حرفياً.
    const a = graySolid(8, 12, 100);
    for (let y = 8; y < 12; y++) {
      for (let x = 0; x < 8; x++) setPx(a, 8, x, y, 160, 160, 160);
    }
    const b = shiftRgb(a, 10);
    expect(ssimGray(a, b, 8, 12)).toBeCloseTo((gShift10(100) + gShift10(130)) / 2, 10);
  });

  it('رصف شطرنجي معكوس ⇒ σab=-5625 بالضبط ⇒ SSIM سالب (النطاق النظري [-1,1])', () => {
    // البناء: a رصف شطرنجي (50 إذا x+y زوجي، 200 خلافاً)؛ b الرصف المعكوس.
    // بالتناظر: انعكاس المحور i→7−i يقلب زوجية i+j ويحفظ الوزن الغاوسي ⇒
    // Σ الأوزان على الزوجية = Σها على الفردية = 1/2 ⇒ μa=μb=125 تماماً ⇒
    // 2μaμb = μa²+μb² = 31250 فيتلاشى حدا μ. ولكل بكسل:
    //   (La−μa)² = 75² = 5625 ⇒ σa²=σb²=5625؛
    //   (La−μa)(Lb−μb) = (±75)(∓75) = −5625 ⇒ σab=−5625 (جداء ثابت!)
    // ⇒ SSIM = (2σab+C2)/(σa²+σb²+C2) = (58.5225−11250)/(58.5225+11250)
    //         = −11191.4775/11308.5225 = −0.98964984152439028
    const a = graySolid(16, 16, 50);
    const b = graySolid(16, 16, 50);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const even = (x + y) % 2 === 0;
        setPx(a, 16, x, y, even ? 50 : 200, even ? 50 : 200, even ? 50 : 200);
        setPx(b, 16, x, y, even ? 200 : 50, even ? 200 : 50, even ? 200 : 50);
      }
    }
    expect(ssimGray(a, b, 16, 16)).toBeCloseTo(-11191.4775 / 11308.5225, 10);
  });

  it('مدخلات فاسدة ⇒ فشل صوت عالٍ (أطوال/أبعاد/opts)', () => {
    const a = graySolid(8, 8, 100);
    const b = graySolid(8, 8, 100);
    expect(() => ssimGray(new Uint8Array(60), b, 8, 8)).toThrowError(/imageMetrics\.ssimGray/);
    expect(() => ssimGray(a, b, 0, 8)).toThrowError(/imageMetrics\.ssimGray/);
    expect(() => ssimGray(a, b, 8, 8, { stride: 0 })).toThrowError(/imageMetrics\.ssimGray/);
    expect(() => ssimGray(a, b, 8, 8, { stride: 1.5 })).toThrowError(/imageMetrics\.ssimGray/);
    expect(() => ssimGray(a, b, 8, 8, { window: 1 })).toThrowError(/imageMetrics\.ssimGray/);
    expect(() => ssimGray(a, b, 8, 8, { window: 4.5 })).toThrowError(/imageMetrics\.ssimGray/);
    expect(() => ssimGray(a, b, 8, 8, { sigma: 0 })).toThrowError(/imageMetrics\.ssimGray/);
    expect(() => ssimGray(a, b, 8, 8, { sigma: Number.NaN })).toThrowError(/imageMetrics\.ssimGray/);
    // window=9 > 8×8: لا نافذة كاملة ⇒ صرخة لا NaN صامت
    expect(() => ssimGray(a, b, 8, 8, { window: 9 })).toThrowError(/imageMetrics\.ssimGray/);
  });
});

// ── 3) الفرق الواعي بالقناع ──

describe('pixelDiffStats — فرق واعٍ بالقناع (RGB حصراً، ألفا محذوف)', () => {
  it('قناع يدوي 4×4: خمسة داخل، فرقان غير صفريين ⇒ {2, 0.4, 30}', () => {
    // الداخل: p ∈ {0, 5, 7, 10, 12} (خمسة بكسلات). الفروق:
    //   p=5  (x=1,y=1): (130,100,100) مقابل (100,100,100) ⇒ دلتا 30 (قناة R)
    //   p=10 (x=2,y=2): (100,103,95) مقابل (100,100,100) ⇒ دلتا 5 (أقصى القنوات)
    //   p=0 وp=7: متطابقان ⇒ دلتا 0
    //   p=12 (x=0,y=3): ألفا فقط (128 مقابل 255) ⇒ دلتا 0 — ألفا محذوف حصراً
    // خارج القناع: p=1 (x=1,y=0) فرق 100 في R — لا يدخل الحساب إطلاقاً.
    // ⇒ diffCountInside=2، diffRatioInside=2/5=0.4، maxAbsDeltaInside=30
    const a = graySolid(4, 4, 100);
    const b = graySolid(4, 4, 100);
    setPx(b, 4, 1, 0, 200, 100, 100); // p=1 خارج القناع — دلتا 100 متجاهلة
    setPx(b, 4, 1, 1, 130, 100, 100); // p=5 داخل — دلتا 30
    setPx(b, 4, 2, 2, 100, 103, 95); // p=10 داخل — دلتا 5
    setPx(b, 4, 0, 3, 100, 100, 100, 128); // p=12 داخل — ألفا فقط ⇒ 0
    const s = pixelDiffStats(a, b, maskFromPx(4, 4, [0, 5, 7, 10, 12]));
    expect(s.diffCountInside).toBe(2);
    expect(s.diffRatioInside).toBe(0.4);
    expect(s.maxAbsDeltaInside).toBe(30);
  });

  it('قناع فارغ (كله 0) ⇒ {0, 0, 0} بلا NaN (البسط 0 والمقام 0 ⇒ الكسر 0)', () => {
    const a = graySolid(4, 4, 100);
    const b = graySolid(4, 4, 200); // فرق ضخم لكن لا «داخل» أصلاً
    const s = pixelDiffStats(a, b, maskFromPx(4, 4, []));
    expect(s.diffCountInside).toBe(0);
    expect(s.diffRatioInside).toBe(0);
    expect(Number.isFinite(s.diffRatioInside)).toBe(true);
    expect(s.maxAbsDeltaInside).toBe(0);
  });

  it('ألفا مختلف وحده داخل قناع كامل ⇒ كله أصفار (RGB حصراً)', () => {
    const a = graySolid(4, 4, 100, 255);
    const b = graySolid(4, 4, 100, 0);
    const full = Array.from({ length: 16 }, (_, i) => i);
    expect(pixelDiffStats(a, b, maskFromPx(4, 4, full))).toEqual({
      diffCountInside: 0,
      diffRatioInside: 0,
      maxAbsDeltaInside: 0,
    });
  });

  it('أطوال/أبعاد فاسدة ⇒ فشل صوت عالٍ', () => {
    const a = graySolid(4, 4, 100);
    const b = graySolid(4, 4, 100);
    const mask = maskFromPx(4, 4, [0]);
    expect(() => pixelDiffStats(new Uint8Array(60), b, mask)).toThrowError(/imageMetrics\.pixelDiffStats/);
    // قناع 4×5 ضد صورة 4×4 (طول 64): 4·5·4=80 ≠ 64 ⇒ أبعاد القناع لا تطابق
    const badDims: MaskLike = { width: 4, height: 5, data: new Uint8Array(20) };
    expect(() => pixelDiffStats(a, b, badDims)).toThrowError(/imageMetrics\.pixelDiffStats/);
    // بيانات قناع بطول خاطئ ضد أبعادها المعلنة
    const badLen: MaskLike = { width: 4, height: 4, data: new Uint8Array(15) };
    expect(() => pixelDiffStats(a, b, badLen)).toThrowError(/imageMetrics\.pixelDiffStats/);
  });
});

// ── 4) تعاون الدوال الثلاث — العقد الثلاثي ──

describe('تعاون الدوال الثلاث — العقد الثلاثي على التطابق التام', () => {
  it('صورتان متطابقتان غير مصمتتين ⇒ Infinity و1 وأصفار', () => {
    // تدرّج حتمي 8×8 + قناع غير فارغ (قطري): الثلاثة يشهدون التطابق كلٌّ بلغته
    // — PSNR لومي، وSSIM نافذي، وفرق خام واعٍ بالقناع.
    const a = gradient(8, 8);
    const b = gradient(8, 8); // بناء ثانٍ مستقل — نفس البايتات
    const diagonal = [0, 9, 18, 27, 36, 45, 54, 63];
    expect(psnrLumaDb(a, b, 8, 8)).toBe(Number.POSITIVE_INFINITY);
    expect(ssimGray(a, b, 8, 8)).toBeCloseTo(1, 9);
    expect(pixelDiffStats(a, b, maskFromPx(8, 8, diagonal))).toEqual({
      diffCountInside: 0,
      diffRatioInside: 0,
      maxAbsDeltaInside: 0,
    });
  });
});
