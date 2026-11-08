// بطارية كاش مسارات الغليفات glyph-cache:v1 — P21 (ADR-0023 · ADR-0016 §21)
//
// العقد المختبر حرفياً من ADR-0016 §21: «كاش glyphPath بعقد glyph-cache:v1
// (FIFO 4096 · نمط insc:v1)». الشفافية عقد لا خيار: نفس المفتاح ⇒ نفس المخرج
// بالبت (قفل K6 · SHA-1 6e791344 — l2-effects-render). غياب sizePx يتخطى الكاش
// إجمالاً: المسار القديم بالبايت يتبع المقياس المتبقي لكائن الخط. القيمة ''
// (غليف بلا مسار) قيمة مشروعة تُذكَّر — «نفس المفتاح ⇒ نفس المخرج» (NFR-T4-001).
//
// سياسة القيم (P08-A07): الغليفات أدناه مقيسة مسبقاً في الخطوط الفعلية وموثقة
// عند الثوابت — لا أرقام سحرية بلا مصدر. عزل المفاتيح يُثبت بالأنياب: كل تغيير
// بُعد (خط / gid / حجم) يفصل المفتاح والقيمة معاً، لا المفتاح وحده.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import {
  GLYPH_CACHE_MAX_ENTRIES,
  GLYPH_CACHE_VERSION,
  ShapingService,
} from '@main/services/typesetting/shaping';
import { TextLayoutEngine, layoutToSvg, unwrapOk } from '@main/services/typesetting/layout';
import { FONTS_DIR, NASKH } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');
const SC = join(FONTS_DIR, 'NotoSansSC-Regular.ttf');

// غليفات مقيسة مسبقاً (تحقق عملي قبل كتابة البطارية — سياسة القيم):
//  · Naskh: 100/200 مخططان غنيان · 0 (.notdef) مربع حقيقي · 1 غليف قائم بلا مخطط ('')
//  · 99999 غير موجود ⇒ glyphToPath يعيد '' (لا رمي) · -1 كذلك (المحرك يتسامح)
const GID = 100;
const GID2 = 200;
const GID_NOTDEF = 0;
const GID_EMPTY = 1;
const GID_MISSING = 99999;

/** مفتاح مركّب يدوياً من النمط الحرفي — مستقل عن قيمة التصدير (لا فحص توازٍ مبتذل) */
const key = (fontPath: string, gid: number, sizePx: number): string =>
  `glyph-cache:v1:${fontPath}:${gid}:${sizePx}`;

describe('glyph-cache:v1 — الهوية الأساسية: نفس المفتاح ⇒ نفس المخرج', () => {
  it('مثيل بارد: العرض فارغ والعدادات الثلاثة صفر — نقطة انطلاق معلنة', async () => {
    const svc = await ShapingService.create(NASKH);
    expect(svc.glyphCache.size).toBe(0);
    expect([...svc.glyphCache.keys()]).toEqual([]);
    expect({ ...svc.glyphCacheStats }).toEqual({ hits: 0, misses: 0, evictions: 0 });
  });

  it('نداءان متتاليان بنفس (fontPath, gid, sizePx) ⇒ السلسلة نفسها بالبت + hits=1/misses=1 + size=1', async () => {
    const svc = await ShapingService.create(NASKH);
    const first = await svc.glyphPath(NASKH, GID, 22);
    const second = await svc.glyphPath(NASKH, GID, 22);
    expect(second).toBe(first); // بالبت — عقد الشفافية
    expect(svc.glyphCacheStats.misses).toBe(1);
    expect(svc.glyphCacheStats.hits).toBe(1);
    expect(svc.glyphCache.size).toBe(1);
  });

  it('المفتاح في العرض يطابق النمط المركّب يدوياً حرفياً: glyph-cache:v1:{path}:{gid}:{sizePx}', async () => {
    const svc = await ShapingService.create(NASKH);
    await svc.glyphPath(NASKH, GID, 22);
    // تركيب يدوي كامل بلا الاستعانة بمساعد أو تصدير — أقوى صورة للفحص
    const expected = `glyph-cache:v1:${NASKH}:${GID}:22`;
    expect([...svc.glyphCache.keys()]).toEqual([expected]);
  });

  it('القيمة المخزنة في العرض هي نفس السلسلة المعادة بالبت (العرض مرآة حية لا لقطة)', async () => {
    const svc = await ShapingService.create(NASKH);
    const out = await svc.glyphPath(NASKH, GID2, 22);
    expect(svc.glyphCache.get(key(NASKH, GID2, 22))).toBe(out);
    expect(svc.glyphCache.has(key(NASKH, GID2, 22))).toBe(true);
  });

  it('نداء ثالث ⇒ hits=2/misses=1 — العدادات تراكمية والعرض لم يتضخم', async () => {
    const svc = await ShapingService.create(NASKH);
    await svc.glyphPath(NASKH, GID, 22);
    await svc.glyphPath(NASKH, GID, 22);
    await svc.glyphPath(NASKH, GID, 22);
    expect(svc.glyphCacheStats.hits).toBe(2);
    expect(svc.glyphCacheStats.misses).toBe(1);
    expect(svc.glyphCache.size).toBe(1); // لا تكرار للمفتاح نفسه
  });

  it('fontPath=undefined ⇒ مفتاح المسار الاحتياطي NASKH — ونداء صريح بNASKH بعده إصابة على المفتاح نفسه', async () => {
    const svc = await ShapingService.create(NASKH); // الاحتياطي = NASKH
    const p1 = await svc.glyphPath(undefined, GID, 22);
    expect(svc.glyphCache.size).toBe(1);
    expect([...svc.glyphCache.keys()]).toEqual([key(NASKH, GID, 22)]); // المفتاح يحمل الاحتياطي
    const p2 = await svc.glyphPath(NASKH, GID, 22); // نفس المفتاح ⇒ إصابة
    expect(p2).toBe(p1);
    expect(svc.glyphCacheStats.hits).toBe(1);
    expect(svc.glyphCacheStats.misses).toBe(1);
  });

  it('أنياب: القيمة المخزنة مسار SVG حقيقي (يبدأ بـM وطوله > 100) — لا كعب صفري', async () => {
    const svc = await ShapingService.create(NASKH);
    const p = await svc.glyphPath(NASKH, GID, 22);
    expect(p).toMatch(/^M-?\d/); // أمر حركة أول بأرقام فعلية
    expect(p).toContain('L'); // أوامر خطوط — مخطط غني لا نقطة واحدة
    expect(p.length).toBeGreaterThan(100);
  });
});

describe('عزل المفتاح: كل بُعد من الأبعاد الثلاثة يفصل', () => {
  it('gid مختلف ⇒ إدخال ثانٍ — والقيمتان مختلفتان فعلاً (لا انصهار)', async () => {
    const svc = await ShapingService.create(NASKH);
    const a = await svc.glyphPath(NASKH, GID, 22);
    const b = await svc.glyphPath(NASKH, GID2, 22);
    expect(b).not.toBe(a); // المخططان مختلفان مقيساً
    expect(svc.glyphCache.size).toBe(2);
    expect(svc.glyphCacheStats.misses).toBe(2);
    expect(svc.glyphCacheStats.hits).toBe(0);
  });

  it('sizePx مختلف (22 مقابل 28) ⇒ إدخال ثانٍ — والقيمتان مختلفتان فعلاً', async () => {
    const svc = await ShapingService.create(NASKH);
    const s22 = await svc.glyphPath(NASKH, GID, 22);
    const s28 = await svc.glyphPath(NASKH, GID, 28);
    expect(s28).not.toBe(s22); // الإحداثيات تتبع المقياس
    expect(svc.glyphCache.size).toBe(2);
    expect(svc.glyphCacheStats.misses).toBe(2);
  });

  it('fontPath مختلف (NASKH مقابل SANS) ⇒ إدخال ثانٍ — والقيمتان مختلفتان فعلاً', async () => {
    const svc = await ShapingService.create(NASKH);
    const n = await svc.glyphPath(NASKH, GID, 22);
    const s = await svc.glyphPath(SANS, GID, 22);
    expect(s).not.toBe(n); // الخطان مختلفان مقيساً
    expect(svc.glyphCache.size).toBe(2);
    expect(svc.glyphCacheStats.misses).toBe(2);
  });

  it('مصفوفة 3 خطوط × 2 gid × 2 حجم ⇒ 12 مفتاحاً فريداً و12 قيمة متميزة (كل تركيبة مستقلة)', async () => {
    const svc = await ShapingService.create(NASKH);
    const inserted: string[] = [];
    for (const fontPath of [NASKH, SANS, SC]) {
      for (const gid of [GID, GID2]) {
        for (const sizePx of [22, 28]) {
          await svc.glyphPath(fontPath, gid, sizePx);
          inserted.push(key(fontPath, gid, sizePx));
        }
      }
    }
    expect(svc.glyphCache.size).toBe(12); // 3×2×2 — كل بُعد يفصل
    expect([...svc.glyphCache.keys()]).toEqual(inserted); // بترتيب الإدراج
    expect(new Set([...svc.glyphCache.values()]).size).toBe(12); // القيم متميزة فعلاً
    expect(svc.glyphCacheStats.misses).toBe(12);
    expect(svc.glyphCacheStats.evictions).toBe(0);
  });
});

describe("القيمة '' المشروعة: غليف بلا مسار يُذكَّر لا يُستخرج كل مرة", () => {
  it("gid غير موجود (99999) ⇒ '' — والنداء الثاني إصابة (hits يرتفع وليس misses)", async () => {
    const svc = await ShapingService.create(NASKH);
    const first = await svc.glyphPath(NASKH, GID_MISSING, 22);
    expect(first).toBe(''); // glyphToPath يعيد '' للغليف غير الموجود (مقيس — لا رمي)
    const second = await svc.glyphPath(NASKH, GID_MISSING, 22);
    expect(second).toBe('');
    expect(svc.glyphCacheStats.misses).toBe(1); // خطأ واحد فقط
    expect(svc.glyphCacheStats.hits).toBe(1); // الثاني إصابة — الذاكرة تعمل مع '' أيضاً
    expect(svc.glyphCache.size).toBe(1);
  });

  it("المخزن '' فعلًا في العرض — تمييز «مذكّر بلا مسار» عن «غير موجود»", async () => {
    const svc = await ShapingService.create(NASKH);
    await svc.glyphPath(NASKH, GID_MISSING, 22);
    const stored = svc.glyphCache.get(key(NASKH, GID_MISSING, 22));
    expect(stored).toBe(''); // القيمة المخزنة '' فعلًا…
    expect(stored).not.toBeUndefined(); // …وليست undefined (فرق get الدلالي)
    expect(svc.glyphCache.has(key(NASKH, GID_MISSING, 22))).toBe(true);
    // ومفتاح آخر غير مذكّر: get ⇒ undefined وhas ⇒ false (التمييز قائم)
    expect(svc.glyphCache.get(key(NASKH, GID_MISSING, 28))).toBeUndefined();
    expect(svc.glyphCache.has(key(NASKH, GID_MISSING, 28))).toBe(false);
  });

  it('gid سالب (-1) ⇒ كذلك قيمة مشروعة تُذكَّر — والمفتاح يحمل -1 حرفياً', async () => {
    const svc = await ShapingService.create(NASKH);
    const p1 = await svc.glyphPath(NASKH, -1, 22);
    expect(p1).toBe(''); // المحرك يتسامح مع gid السالب (مقيس — لا رمي)
    expect([...svc.glyphCache.keys()]).toEqual([key(NASKH, -1, 22)]); // -1 في المفتاح حرفياً
    const p2 = await svc.glyphPath(NASKH, -1, 22);
    expect(p2).toBe(p1);
    expect(svc.glyphCacheStats.hits).toBe(1);
    expect(svc.glyphCacheStats.misses).toBe(1);
  });

  it("غليف قائم بلا مخطط (gid=1 في Naskh) ⇒ '' — وحجم آخر لنفس الغليف إدخال مستقل", async () => {
    const svc = await ShapingService.create(NASKH);
    const p22 = await svc.glyphPath(NASKH, GID_EMPTY, 22);
    expect(p22).toBe(''); // غليف حقيقي في الخط لكن بلا مخطط خارجي (مقيس)
    await svc.glyphPath(NASKH, GID_EMPTY, 28);
    expect(svc.glyphCache.size).toBe(2); // لا انصهار القيم الفارغة عبر المفاتيح
    expect(svc.glyphCache.get(key(NASKH, GID_EMPTY, 22))).toBe('');
    expect(svc.glyphCache.get(key(NASKH, GID_EMPTY, 28))).toBe('');
  });
});

describe('غياب sizePx يتخطى الكاش إجمالاً (المسار القديم بالبايت)', () => {
  it('نداءان بلا sizePx ⇒ صفر إدخالات وصفر عدادات — والنتيجتان متطابقتان', async () => {
    const svc = await ShapingService.create(NASKH);
    const a = await svc.glyphPath(NASKH, GID); // بلا حجم — المقياس المتبقي (upem عند الإنشاء)
    const b = await svc.glyphPath(NASKH, GID);
    expect(b).toBe(a); // المسار القديم حتمي أيضاً
    expect(svc.glyphCache.size).toBe(0); // لا تخزين إطلاقاً
    expect({ ...svc.glyphCacheStats }).toEqual({ hits: 0, misses: 0, evictions: 0 });
  });

  it('خلط بلا/مع sizePx ⇒ إدخال ذي الحجم وحده — والمساران مختلفان فعلاً (لا تخزين خفي)', async () => {
    const svc = await ShapingService.create(NASKH);
    const legacy = await svc.glyphPath(NASKH, GID); // upem (المقياس الافتراضي عند الإنشاء)
    const sized = await svc.glyphPath(NASKH, GID, 22);
    expect(legacy).not.toBe(sized); // مقيساً: مسار upem أقصر (إحداثيات صحيحة) من مسار 22
    expect(svc.glyphCache.size).toBe(1); // الإدخال ذو الحجم وحده
    expect(svc.glyphCacheStats.misses).toBe(1);
    // والعكس: نداء بلا حجم بعد ذي الحجم لا يضيف ولا يقرأ (المقياس المتبقي الآن 22)
    const legacyAfter = await svc.glyphPath(NASKH, GID);
    expect(legacyAfter).toBe(sized); // المقياس المتبقي 22 — تفصيله في مجموعة الشفافية
    expect(svc.glyphCache.size).toBe(1);
    expect(svc.glyphCacheStats.misses).toBe(1);
    expect(svc.glyphCacheStats.hits).toBe(0);
  });

  it("sizePx=0 قيمة صريحة لا «غائبة»: تُذكَّر بمفتاح ':0' — ومسار منهار كلّي الإحداثيات (سلوك مقيس)", async () => {
    const svc = await ShapingService.create(NASKH);
    const zero = await svc.glyphPath(NASKH, GID, 0); // 0 != null ⇒ مسار الكاش
    // اكتشاف حدّي مقيس: المقياس الصفري لا يعيد '' بل مساراً منهاراً كل إحداثياته 0
    // (بنية الأوامر باقية: M/Q/L/Z بأصفار) — قيمة حتمية تُذكَّر كأي قيمة أخرى
    expect(zero).toMatch(/^M0,0/);
    expect(zero).not.toMatch(/[1-9]/); // لا إحداثية غير صفرية في المسار كله
    const zero2 = await svc.glyphPath(NASKH, GID, 0);
    expect(zero2).toBe(zero);
    // المفتاح يحمل :0 حرفياً — لا التصاق بالحجم الغائب ولا تصادم معه
    expect([...svc.glyphCache.keys()]).toEqual([`glyph-cache:v1:${NASKH}:${GID}:0`]);
    expect(svc.glyphCacheStats.misses).toBe(1);
    expect(svc.glyphCacheStats.hits).toBe(1);
    // ونداء بلا sizePx بعده لا يمس الكاش — المقياس المتبقي الآن 0 فيعيد المسار المنهار نفسه
    const legacyAfter = await svc.glyphPath(NASKH, GID);
    expect(legacyAfter).toBe(zero); // شفافية المقياس المتبقي قائمة حتى عند الصفر
    expect(svc.glyphCache.size).toBe(1);
  });
});

describe('الشفافية القاطعة: الكاش لا يزيح مخرجاً واحداً', () => {
  it('كاش بارد (أول نداء) ≡ كاش دافئ (ثاني نداء) بالبت — toBe', async () => {
    const svc = await ShapingService.create(NASKH);
    const cold = await svc.glyphPath(NASKH, GID, 22);
    const warm = await svc.glyphPath(NASKH, GID, 22);
    expect(warm).toBe(cold);
  });

  it('مثيلان منفصلان A وB على نفس (fontPath, gid, sizePx) ⇒ سلسلتان متطابقتان (عزل المثيلات)', async () => {
    const a = await ShapingService.create(NASKH);
    const b = await ShapingService.create(NASKH);
    const pa = await a.glyphPath(NASKH, GID, 22);
    const pb = await b.glyphPath(NASKH, GID, 22);
    expect(pb).toBe(pa); // الكاش داخلي لا يعبر مثيلاً — لكن المخرج حتمي عبر المثيلات
    expect(a.glyphCache.size).toBe(1); // كل مثيل خزّن إدخاله الخاص
    expect(b.glyphCache.size).toBe(1);
    expect([...b.glyphCache.keys()]).toEqual([...a.glyphCache.keys()]);
  });

  it('المسار غير المخبأ ≡ المخبأ عند تطابق المقياس المتبقي (shape ذو حجم ثم نداء بلا حجم)', async () => {
    const svc = await ShapingService.create(NASKH);
    const cached = await svc.glyphPath(NASKH, GID, 22); // miss ⇒ setScale(22) ثم تخزين
    const legacy = await svc.glyphPath(NASKH, GID); // بلا حجم ⇒ المقياس المتبقي 22
    expect(legacy).toBe(cached); // نفس المخرج بالبت — العقد: المقياس يُضبط قبل كل استخراج
    expect(svc.glyphCache.size).toBe(1); // نداء legacy لم يضف ولم يقرأ
    expect(svc.glyphCacheStats.misses).toBe(1);
    expect(svc.glyphCacheStats.hits).toBe(0);
  });

  it('حشو الكاش بمدخلات أخرى لا يزيح مخرجاً قائماً (كاش فارغ ≡ كاش محشو)', async () => {
    const bare = await ShapingService.create(NASKH);
    const stuffed = await ShapingService.create(NASKH);
    // حشو مسبق بثلاثة إدخالات على أبعاد أخرى (gid آخر · خط آخر · حجم آخر)
    await stuffed.glyphPath(NASKH, GID2, 22);
    await stuffed.glyphPath(SANS, GID, 28);
    await stuffed.glyphPath(NASKH, GID_MISSING, 22);
    expect(stuffed.glyphCache.size).toBe(3);
    const fromStuffed = await stuffed.glyphPath(NASKH, GID, 22);
    const fromBare = await bare.glyphPath(NASKH, GID, 22);
    expect(fromStuffed).toBe(fromBare); // الإدخالات الأخرى لا تغير المخرج
  });
});

describe('FIFO والسقف — عقد ADR-0016 §21 حرفياً', () => {
  it("GLYPH_CACHE_VERSION === 'glyph-cache:v1' — دبسان حرفي (bump يُبدّد المفاتيح)", () => {
    expect(GLYPH_CACHE_VERSION).toBe('glyph-cache:v1');
    expect(typeof GLYPH_CACHE_VERSION).toBe('string');
  });

  it('GLYPH_CACHE_MAX_ENTRIES === 4096 — دبسان حرفي (FIFO 4096)', () => {
    expect(GLYPH_CACHE_MAX_ENTRIES).toBe(4096);
    expect(Number.isInteger(GLYPH_CACHE_MAX_ENTRIES)).toBe(true);
  });

  it('ملء 51 إدخالاً (أحجام 1..51 على gid ثابت) تحت السقف: size=51 · evictions=0 · ترتيب المفاتيح = الإدراج بالبت', async () => {
    const svc = await ShapingService.create(NASKH);
    for (let sizePx = 1; sizePx <= 50; sizePx++) await svc.glyphPath(NASKH, GID, sizePx);
    await svc.glyphPath(NASKH, GID, 51); // الإدخال 51 — ما زلنا ≪ 4096
    expect(svc.glyphCache.size).toBe(51);
    expect(svc.glyphCacheStats.misses).toBe(51);
    expect(svc.glyphCacheStats.hits).toBe(0);
    expect(svc.glyphCacheStats.evictions).toBe(0); // تحت السقف — لا إخلاء إطلاقاً
    const expected = Array.from({ length: 51 }, (_, i) => key(NASKH, GID, i + 1));
    expect([...svc.glyphCache.keys()]).toEqual(expected); // بالبت — ترتيب الإدراج
  });

  it('FIFO بالإدراج لا بالاستخدام: إصابات i1 المتكررة لا تعيد الترتيب — [i1, i2, i3] (خلافاً لLRU)', async () => {
    const svc = await ShapingService.create(NASKH);
    const i1 = key(NASKH, GID, 22);
    const i2 = key(NASKH, GID2, 22);
    const i3 = key(NASKH, GID, 28);
    await svc.glyphPath(NASKH, GID, 22); // إدراج i1
    await svc.glyphPath(NASKH, GID2, 22); // إدراج i2
    await svc.glyphPath(NASKH, GID, 22); // إصابة i1
    await svc.glyphPath(NASKH, GID, 22); // إصابة i1 مجدداً — لو كان LLRU لقفز للنهاية
    await svc.glyphPath(NASKH, GID, 28); // إدراج i3
    expect([...svc.glyphCache.keys()]).toEqual([i1, i2, i3]); // ترتيب الإدراج صامد
    expect(svc.glyphCacheStats.hits).toBe(2);
    expect(svc.glyphCacheStats.misses).toBe(3);
  });

  it('قيم الملء الـ51 كلها مسارات فعلية متميزة — الكاش لا يطيح القيم ولا يسطّحها', async () => {
    const svc = await ShapingService.create(NASKH);
    for (let sizePx = 1; sizePx <= 51; sizePx++) await svc.glyphPath(NASKH, GID, sizePx);
    const values = [...svc.glyphCache.values()];
    expect(values.every((v) => v.startsWith('M'))).toBe(true); // مسارات SVG فعلية لا فراغ
    expect(new Set(values).size).toBe(51); // الأحجام المتدرجة ⇒ إحداثيات متدرجة (مقيس)
  });
});

describe('الحتمية الداخلية عبر المثيلات', () => {
  it('مسار كامل مخلوط (8 نداءات بخلط أحجام وخطوط وغياب) مرتين على مثيلين ⇒ متطابق بالبت في كل موضع', async () => {
    const run = async (svc: ShapingService): Promise<string[]> => [
      await svc.glyphPath(NASKH, GID, 22), // miss
      await svc.glyphPath(NASKH, GID, 22), // hit
      await svc.glyphPath(NASKH, GID, 28), // miss
      await svc.glyphPath(SANS, GID, 22), // miss — بُعد الخط
      await svc.glyphPath(NASKH, GID_MISSING, 22), // miss — ''
      await svc.glyphPath(NASKH, GID_MISSING, 22), // hit — ''
      await svc.glyphPath(NASKH, GID2, 22), // miss
      await svc.glyphPath(NASKH, GID, 22), // hit
    ];
    const a = await run(await ShapingService.create(NASKH));
    const b = await run(await ShapingService.create(NASKH));
    expect(b.length).toBe(a.length);
    for (let i = 0; i < a.length; i++) expect(b[i]).toBe(a[i]); // بالبت في كل موضع
  });

  it('خليط أوسع يشمل المسار غير المخبأ و.notdef ⇒ متطابق بالبت في كل موضع (8 مواضع)', async () => {
    const run = async (svc: ShapingService): Promise<string[]> => [
      await svc.glyphPath(NASKH, GID, 22), // 0: miss — المقياس يصير 22
      await svc.glyphPath(NASKH, GID), // 1: غير مخبأ بالمقياس المتبقي 22
      await svc.glyphPath(NASKH, GID_MISSING, 22), // 2: miss — ''
      await svc.glyphPath(NASKH, GID, 28), // 3: miss — المقياس يصير 28
      await svc.glyphPath(NASKH, GID), // 4: غير مخبأ بالمقياس المتبقي 28
      await svc.glyphPath(NASKH, GID, 22), // 5: hit
      await svc.glyphPath(NASKH, GID_NOTDEF, 22), // 6: miss — .notdef مربع حقيقي
      await svc.glyphPath(NASKH, GID_NOTDEF, 22), // 7: hit
    ];
    const a = await run(await ShapingService.create(NASKH));
    const b = await run(await ShapingService.create(NASKH));
    for (let i = 0; i < a.length; i++) expect(b[i]).toBe(a[i]);
    // ومواضع الشفافية الداخلية للخليط نفسه:
    expect(a[1]).toBe(a[0]); // غير المخبأ ≡ المخبأ عند مقياس متبقٍ مطابق (22)
    expect(a[4]).toBe(a[3]); // …وعند 28
    expect(a[2]).toBe(''); // القيمة الفارغة في موضعها
    expect(a[6]).toMatch(/^M/); // .notdef مسار حقيقي
  });
});

describe('clearGlyphCache — مسح الذاكرة لا التاريخ', () => {
  it('المسح يفرّغ العرض (size=0) — لكن hits/misses تبقى تراكمية لا تُصفَّر', async () => {
    const svc = await ShapingService.create(NASKH);
    await svc.glyphPath(NASKH, GID, 22); // miss
    await svc.glyphPath(NASKH, GID, 22); // hit
    await svc.glyphPath(NASKH, GID2, 22); // miss
    expect(svc.glyphCache.size).toBe(2);
    svc.clearGlyphCache();
    expect(svc.glyphCache.size).toBe(0);
    expect([...svc.glyphCache.keys()]).toEqual([]);
    // السلوك الموثق: العدادات تراكمية — المسح يعيد الذاكرة لا التاريخ
    expect(svc.glyphCacheStats.hits).toBe(1);
    expect(svc.glyphCacheStats.misses).toBe(2);
    expect(svc.glyphCacheStats.evictions).toBe(0);
  });

  it('بعد المسح: نداء نفس المفتاح ⇒ miss جديد (misses يرتفع) والقيمة نفسها تعود بالبت', async () => {
    const svc = await ShapingService.create(NASKH);
    const p1 = await svc.glyphPath(NASKH, GID, 22);
    await svc.glyphPath(NASKH, GID, 22); // hit
    svc.clearGlyphCache();
    const p2 = await svc.glyphPath(NASKH, GID, 22); // miss جديد
    expect(p2).toBe(p1); // إعادة الحساب حتمية — نفس القيمة بالبت
    expect(svc.glyphCacheStats.misses).toBe(2); // ارتفع
    expect(svc.glyphCacheStats.hits).toBe(1); // لم يُعد ضرباً للمفتاح المسحوب
    expect(svc.glyphCache.size).toBe(1); // وأعيد تخزينه
  });

  it('إعادة الملء بعد المسح: الترتيب يبدأ نظيفاً بترتيب الإدراج الجديد (التاريخ القديم محي)', async () => {
    const svc = await ShapingService.create(NASKH);
    const kA = key(NASKH, GID, 22);
    const kB = key(NASKH, GID, 28);
    const kC = key(NASKH, GID2, 22);
    await svc.glyphPath(NASKH, GID, 22);
    await svc.glyphPath(NASKH, GID, 28);
    expect([...svc.glyphCache.keys()]).toEqual([kA, kB]);
    svc.clearGlyphCache();
    await svc.glyphPath(NASKH, GID2, 22); // هذه المرة C أولاً
    await svc.glyphPath(NASKH, GID, 28);
    expect([...svc.glyphCache.keys()]).toEqual([kC, kB]); // ترتيب الإدراج الجديد
    expect(svc.glyphCache.size).toBe(2);
  });

  it('مسح مكرر وعلى مثيل بارد: no-op سليم — والتاريخ محفوظ', async () => {
    const cold = await ShapingService.create(NASKH);
    cold.clearGlyphCache(); // على بارد
    cold.clearGlyphCache(); // مكرر
    expect(cold.glyphCache.size).toBe(0);
    expect({ ...cold.glyphCacheStats }).toEqual({ hits: 0, misses: 0, evictions: 0 });
    const svc = await ShapingService.create(NASKH);
    await svc.glyphPath(NASKH, GID, 22);
    svc.clearGlyphCache();
    svc.clearGlyphCache(); // مكرر بعد استخدام
    expect(svc.glyphCache.size).toBe(0);
    expect(svc.glyphCacheStats.misses).toBe(1); // التاريخ محفوظ رغم التكرار
  });
});

describe('تكامل حقيقي خفيف — TextLayoutEngine وlayoutToSvg', () => {
  it('layout مرتين ⇒ العدادات لم تتغير بالبت (layout لا يستدعي glyphPath قط — عقد الشفافية)', async () => {
    const svc = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(svc, NASKH);
    const before = { ...svc.glyphCacheStats };
    const r1 = unwrapOk(
      await engine.layout('سلام', { w: 300, h: 120 }, { fontSize: 22, direction: 'rtl' }),
    );
    const r2 = unwrapOk(
      await engine.layout('سلام', { w: 300, h: 120 }, { fontSize: 22, direction: 'rtl' }),
    );
    expect({ ...svc.glyphCacheStats }).toEqual(before); // {0,0,0} — لم يُلمس
    expect(svc.glyphCache.size).toBe(0);
    expect(JSON.stringify(r2)).toBe(JSON.stringify(r1)); // bonus: حتمية التخطيط نفسها
    expect(r1.fontSize).toBe(22); // لا autofit — الحجم كما طُلب (مفتاح الكاش لاحقاً)
  });

  it('gid حقيقي من ناتج layout: glyphPath(fontPath الفعلي, gid, 22) مرتين ⇒ إصابة واحدة', async () => {
    const svc = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(svc, NASKH);
    const result = unwrapOk(
      await engine.layout('سلام', { w: 300, h: 120 }, { fontSize: 22, direction: 'rtl' }),
    );
    const g = result.lines[0]!.glyphs[0]!;
    const usedPath = g.fontPath ?? NASKH; // كما يفعل layoutToSvg حرفياً (غائب ⇒ احتياطي الخدمة)
    expect(usedPath).toBe(NASKH); // لا سلسلة احتياطية في «سلام» — الخط الأساسي
    expect(g.gid).toBeGreaterThan(0); // غليف حقيقي لا notdef
    const p1 = await svc.glyphPath(usedPath, g.gid, 22);
    expect(p1).toMatch(/^M/); // مسار حقيقي لغليف حقيقي خرج من التخطيط
    expect(p1.length).toBeGreaterThan(100);
    const p2 = await svc.glyphPath(usedPath, g.gid, 22);
    expect(p2).toBe(p1);
    expect(svc.glyphCacheStats.misses).toBe(1);
    expect(svc.glyphCacheStats.hits).toBe(1);
    expect(svc.glyphCache.size).toBe(1);
    expect(svc.glyphCache.get(key(NASKH, g.gid, 22))).toBe(p1); // المفتاح المركّب يدوياً يصادف
  });

  it('layoutToSvg (المستهلك الرسمي P21): التشغيل الأول يملأ والثاني كله إصابات — والـSVG بالبت', async () => {
    const svc = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(svc, NASKH);
    const result = unwrapOk(
      await engine.layout('سلام', { w: 300, h: 120 }, { fontSize: 22, direction: 'rtl' }),
    );
    expect(svc.glyphCache.size).toBe(0); // layout وحده لا يملأ — layoutToSvg هو المستهلك
    const svg1 = await layoutToSvg(svc, result, { x0: 4, y0: 6, color: '#111111' });
    const glyphCalls = result.lines.reduce((sum, l) => sum + l.glyphs.length, 0);
    expect(glyphCalls).toBe(4); // سلام = 4 غليفات (gids مميزة — كل واحد مفتاحه)
    expect(svc.glyphCacheStats.misses).toBe(glyphCalls); // أول تشغيل: كله أخطاء
    expect(svc.glyphCacheStats.hits).toBe(0);
    expect(svc.glyphCache.size).toBe(glyphCalls);
    const svg2 = await layoutToSvg(svc, result, { x0: 4, y0: 6, color: '#111111' });
    expect(svg2).toBe(svg1); // الشفافية عند المستهلك الرسمي — بالبت
    expect(svc.glyphCacheStats.misses).toBe(glyphCalls); // لم يخطئ بعد الآن
    expect(svc.glyphCacheStats.hits).toBe(glyphCalls); // كله إصابات
    expect(svc.glyphCache.size).toBe(glyphCalls); // لم يتضخم
    expect(svg1).toContain('<path d="M'); // مسارات غليفات فعلية داخل الـSVG
  });
});

describe('interleaving بالأحجام — التبديل لا يفسد المذكرة', () => {
  it('(22, 28, 22, 28, 22) على gid ثابت ⇒ misses=2 فقط وhits=3 — والنتائج بالبت متطابقة عبر المواضع', async () => {
    const svc = await ShapingService.create(NASKH);
    const s22a = await svc.glyphPath(NASKH, GID, 22); // miss
    const s28a = await svc.glyphPath(NASKH, GID, 28); // miss
    const s22b = await svc.glyphPath(NASKH, GID, 22); // hit
    const s28b = await svc.glyphPath(NASKH, GID, 28); // hit
    const s22c = await svc.glyphPath(NASKH, GID, 22); // hit
    expect(s22b).toBe(s22a); // بالبت عبر المواضع
    expect(s22c).toBe(s22a);
    expect(s28b).toBe(s28a);
    expect(s22a).not.toBe(s28a); // والحجمان مساران مختلفان فعلاً (أنياب)
    expect(svc.glyphCacheStats.misses).toBe(2); // أول ظهور لكل حجم فقط
    expect(svc.glyphCacheStats.hits).toBe(3);
    expect(svc.glyphCache.size).toBe(2);
  });

  it('ثلاثة أحجام × ثلاث دورات (22, 28, 36) ⇒ misses=3 فقط وhits=6', async () => {
    const svc = await ShapingService.create(NASKH);
    const out = new Map<number, string>();
    for (const sizePx of [22, 28, 36, 22, 28, 36, 22, 28, 36]) {
      const p = await svc.glyphPath(NASKH, GID, sizePx);
      const first = out.get(sizePx);
      if (first === undefined) out.set(sizePx, p);
      else expect(p).toBe(first); // كل دورة تُعيد قيمة دورتها الأولى بالبت
    }
    expect(new Set(out.values()).size).toBe(3); // الأحجام الثلاثة قيم متميزة
    expect(svc.glyphCacheStats.misses).toBe(3);
    expect(svc.glyphCacheStats.hits).toBe(6);
    expect(svc.glyphCache.size).toBe(3);
  });

  it('interleaving بعد clear: المذكرة تُعاد بنفس الدقة — القيم بالبت والعدادات تراكمية', async () => {
    const svc = await ShapingService.create(NASKH);
    const first22 = await svc.glyphPath(NASKH, GID, 22);
    await svc.glyphPath(NASKH, GID, 28);
    expect(svc.glyphCacheStats.misses).toBe(2);
    svc.clearGlyphCache();
    const again22 = await svc.glyphPath(NASKH, GID, 22); // miss جديد بعد المسح
    expect(again22).toBe(first22); // القيمة نفسها بالبت
    await svc.glyphPath(NASKH, GID, 28);
    await svc.glyphPath(NASKH, GID, 22); // hit
    expect(svc.glyphCacheStats.misses).toBe(4); // 2 قبل المسح + 2 بعده (تراكمي)
    expect(svc.glyphCacheStats.hits).toBe(1);
    expect(svc.glyphCache.size).toBe(2);
  });
});
