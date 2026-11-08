// التحكم بميزات OpenType — STAGE 04 · PHASE 09 (FR-T4-005 · معيار القبول #7 · ADR-0011)
//
// الاستعلام (fontFeatures) والتطبيق (features عبر shape→hb.Feature[]) مع إثبات
// أن كل تبديل يُحدث أثراً حقيقياً مُسبَراً — لا «يعمل» ادعاءً. السياسة (P08-A07):
// توكيدات علائقية صرف؛ الحقيقة لكل خط تُسجَّل بأمانة (kern عربي موجود في Sans
// وصفر في Naskh — كلاهما يُثبَّت). حارس عدم الانحدار: المسار الافتراضي (بلا
// features) يطابق سلوك ما قبل المرحلة بالبايت.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import type { ShapedRun } from '@shared/typesetting/model';
import { FONTS_DIR, NASKH } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');

describe('OpenType feature control (FR-T4-005) — query + apply', () => {
  it('الاستعلام: كلا الخطين يعلن rlig/ccmp/fina/medi/init في GSUB وkern/mark/mkmk في GPOS', async () => {
    const shaper = await ShapingService.create(NASKH);
    for (const path of [NASKH, SANS]) {
      const f = await shaper.fontFeatures(path);
      for (const tag of ['rlig', 'ccmp', 'fina', 'medi', 'init']) {
        expect(f.gsub, `${path} GSUB ${tag}`).toContain(tag);
      }
      for (const tag of ['kern', 'mark', 'mkmk']) {
        expect(f.gpos, `${path} GPOS ${tag}`).toContain(tag);
      }
      // كل وسم OpenType سليم الشكل (4 محارف من [a-z0-9])
      for (const tag of [...f.gsub, ...f.gpos]) {
        expect(tag).toMatch(/^[a-z0-9]{4}$/);
      }
    }
    // hasFeature: البحث الموجه بالجدول
    expect(await shaper.hasFeature('kern', 'GPOS', NASKH)).toBe(true);
    expect(await shaper.hasFeature('kern', 'GSUB', NASKH)).toBe(false);
    expect(await shaper.hasFeature('ss01')).toBe(false); // غير موجودة في كلا الجدولين
  });

  it('الاستعلام له أنياباً: قوائم حقيقية غنية لاإزالة تكرار سليمة (لا كعب ثابت)', async () => {
    const shaper = await ShapingService.create(NASKH);
    for (const path of [NASKH, SANS]) {
      const f = await shaper.fontFeatures(path);
      // لا تكرار في المخرَج (getTableFeatureTags يعيد الوسوم مكررة بمقدار سجلات
      // script/language — إزالتنا تعمل فعلاً)
      expect(new Set(f.gsub).size, path).toBe(f.gsub.length);
      expect(new Set(f.gpos).size, path).toBe(f.gpos.length);
      // ثراء حقيقي: 13+ وسم GSUB في كليهما — كعب [kern,mark,mkmk] ثابت يفشل هنا
      expect(f.gsub.length, path).toBeGreaterThanOrEqual(10);
    }
    // الثلاثي GPOS في كلا الخطين (حقيقة كليهما — لا فرق أطقم بينهما بعد التكرار)
    const naskh = await shaper.fontFeatures(NASKH);
    const sans = await shaper.fontFeatures(SANS);
    expect([...naskh.gpos].sort()).toEqual([...sans.gpos].sort());
  });

  it('mark=0: إزاحات GPOS للعلامة تُصفَّر — الهوية والتقدم والعرض محفوظة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const on = await shaper.shape('مُ', { sizePx: 100 });
    const off = await shaper.shape('مُ', { sizePx: 100, features: { mark: 0 } });
    const mOn = on.glyphs.find((g) => g.xAdvance === 0)!;
    const mOff = off.glyphs.find((g) => g.xAdvance === 0)!;
    // تحقق مسبق مضاد للفراغ: افتراضياً GPOS فعّال (إزاحة غير صفرية)
    expect(mOn.xOffset).not.toBe(0);
    expect(mOn.yOffset).not.toBe(0);
    // الإيقاف يُصفّر الإزاحتين تماماً
    expect(mOff.gid).toBe(mOn.gid);
    expect(mOff.xAdvance).toBe(0);
    expect(mOff.xOffset).toBe(0);
    expect(mOff.yOffset).toBe(0);
    // والعرض لا يتأثر (العلامة صفرية التقدم أصلاً)
    expect(off.width).toBe(on.width);
    // قاعدة ثانية (كسرتان تحت السين) — نفس السلوك
    const on2 = await shaper.shape('سٍ', { sizePx: 100 });
    const off2 = await shaper.shape('سٍ', { sizePx: 100, features: { mark: 0 } });
    const mOn2 = on2.glyphs.find((g) => g.xAdvance === 0)!;
    const mOff2 = off2.glyphs.find((g) => g.xAdvance === 0)!;
    expect(mOn2.xOffset).not.toBe(0); // GPOS فعّال افتراضياً (تحقق مسبق)
    expect(mOff2.xOffset).toBe(0);
    expect(mOff2.yOffset).toBe(0);
    expect(off2.width).toBe(on2.width);
  });

  it('mkmk=0: التراكب ينهار — الضمة تعود إلى موضعها كعلامة مفردة حرفياً', async () => {
    const shaper = await ShapingService.create(NASKH);
    // الهوية بالتشكيل المنفرد (موثوقة — لا تخمين بمقارنة الإزاحات: الشدة أبعد
    // من الضمة أصلاً فتلتقطها مقارنة |yOffset| خطأً — تحقق عملي)
    const dammaGid = (await shaper.shape('\u064F', { sizePx: 100 })).glyphs[0]!.gid;
    const shaddaGid = (await shaper.shape('\u0651', { sizePx: 100 })).glyphs[0]!.gid;
    const byGid = (r: ShapedRun, gid: number) => r.glyphs.find((g) => g.gid === gid)!;
    const stacked = await shaper.shape('م\u0651\u064F', { sizePx: 100 }); // مِّ (شدة ثم ضمة)
    const collapsed = await shaper.shape('م\u0651\u064F', { sizePx: 100, features: { mkmk: 0 } });
    const single = await shaper.shape('م\u064F', { sizePx: 100 }); // مُ
    const dStack = byGid(stacked, dammaGid);
    const dCollapse = byGid(collapsed, dammaGid);
    const dSingle = byGid(single, dammaGid);
    // بعد إيقاف mkmk تعود الضمة المكدّسة إلى موضع الضمة المفردة بالضبط
    expect(dCollapse.xOffset).toBe(dSingle.xOffset);
    expect(dCollapse.yOffset).toBe(dSingle.yOffset);
    // والتراكب افتراضياً يزيحها عن ذلك الموضع
    expect(dStack.yOffset).not.toBe(dSingle.yOffset);
    // والشدة (علامة الطبقة الأولى) لا تتأثر بإيقاف mkmk
    const shStack = byGid(stacked, shaddaGid);
    const shCollapse = byGid(collapsed, shaddaGid);
    expect(shCollapse.gid).toBe(shStack.gid);
    expect(shCollapse.xOffset).toBe(shStack.xOffset);
    expect(shCollapse.yOffset).toBe(shStack.yOffset);
    expect(stacked.width).toBe(collapsed.width);
  });

  it('rlig=0: زوج لام-ألف يتفكك — الوصل (init/fina) يبقى، وتكافؤ FEFB ينكسر', async () => {
    const shaper = await ShapingService.create(NASKH);
    const on = await shaper.shape('لا', { sizePx: 100 });
    const off = await shaper.shape('لا', { sizePx: 100, features: { rlig: 0 } });
    const pres = await shaper.shape('\uFEFB', { sizePx: 100 });
    const lamAlone = await shaper.shape('ل', { sizePx: 100 });
    const alefAlone = await shaper.shape('ا', { sizePx: 100 });
    // غليفان في الحالتين (زوج سياقي لا غليف واحد — حقيقة النسخ الموثقة P08)
    expect(off.glyphs.length).toBe(on.glyphs.length);
    expect(off.glyphs.every((g) => g.gid > 0)).toBe(true);
    // الهويات تغيّرت
    expect(off.glyphs.map((g) => g.gid).join(',')).not.toBe(on.glyphs.map((g) => g.gid).join(','));
    // لكن الوصل نفسه باقٍ: الأشكال ليست المعزولة
    const offLam = off.glyphs.find((g) => g.cluster === 0 && g.xAdvance > 0) ?? off.glyphs.find((g) => g.cluster === 0)!;
    const offAlef = off.glyphs.filter((g) => g.cluster === 1)[0]!;
    expect(offLam.gid).not.toBe(lamAlone.glyphs[0]!.gid);
    expect(offAlef.gid).not.toBe(alefAlone.glyphs[0]!.gid);
    // تكافؤ العرض مع شكل العرض الجاهز: قائم افتراضياً، منكسر بعد الإيقاف
    expect(on.width).toBe(pres.width);
    expect(off.width).not.toBe(pres.width);
    expect(off.width).not.toBe(on.width);
  });

  it('rlig=0 داخل كلمة: جيران الزوج لا يتأثرون (سلام)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const on = await shaper.shape('سلام', { sizePx: 100 });
    const off = await shaper.shape('سلام', { sizePx: 100, features: { rlig: 0 } });
    // السين (عنقود 0) والميم (عنقود 3) بلا تغيير
    const baseAt = (r: typeof on, cl: number) => r.glyphs.find((g) => g.cluster === cl && g.xAdvance > 0)!;
    expect(baseAt(off, 0)!.gid).toBe(baseAt(on, 0)!.gid);
    expect(baseAt(off, 3)!.gid).toBe(baseAt(on, 3)!.gid);
    // اللام (1) والألف (2) تغيّرا
    expect(baseAt(off, 1)!.gid).not.toBe(baseAt(on, 1)!.gid);
    expect(baseAt(off, 2)!.gid).not.toBe(baseAt(on, 2)!.gid);
    expect(off.width).not.toBe(on.width);
  });

  it('kern=0 (لاتيني): العرض يتسع في كلا الخطين — والأثر خطي مع الحجم', async () => {
    for (const path of [NASKH, SANS]) {
      const shaper = await ShapingService.create(path);
      const on = await shaper.shape('AVATAR', { sizePx: 100, direction: 'ltr' });
      const off = await shaper.shape('AVATAR', { sizePx: 100, direction: 'ltr', features: { kern: 0 } });
      // إيقاف الـkern يوسّع السطر (أزواج لاتينية موجودة في كلا الخطين — تحقق P09-A04)
      expect(off.width, path).toBeGreaterThan(on.width);
      expect(off.width - on.width).toBeGreaterThanOrEqual(100 * 0.05); // هامش 5×+
      // الهويات لا تتغير — الأثر في التقدمات فقط
      expect(off.glyphs.map((g) => g.gid)).toEqual(on.glyphs.map((g) => g.gid));
      // خطية التحجيم: الفارق @200 ≈ 2× الفارق @100
      const on200 = await shaper.shape('AVATAR', { sizePx: 200, direction: 'ltr' });
      const off200 = await shaper.shape('AVATAR', { sizePx: 200, direction: 'ltr', features: { kern: 0 } });
      const d100 = off.width - on.width;
      const d200 = off200.width - on200.width;
      expect(Math.abs(d200 - 2 * d100)).toBeLessThanOrEqual(2);
    }
  });

  it('kern=0 (عربي): حقيقة كل خط تُثبَّت بأمانة — Sans يتسع، Naskh لا أزواج له', async () => {
    // Sans: أزواج عربية حقيقية (ر/ز مع اللاحقات — تحقق P09-A04: رمضان +40، زهرة +80)
    const sansShaper = await ShapingService.create(SANS);
    const onS = await sansShaper.shape('رمضان', { sizePx: 100 });
    const offS = await sansShaper.shape('رمضان', { sizePx: 100, features: { kern: 0 } });
    expect(offS.width).toBeGreaterThan(onS.width);
    // Naskh: صفر أزواج عربية موثق (1936 زوجاً مُسبَراً = 0 فرق) — توثيق لا ادعاء
    const naskhShaper = await ShapingService.create(NASKH);
    const onN = await naskhShaper.shape('رمضان', { sizePx: 100 });
    const offN = await naskhShaper.shape('رمضان', { sizePx: 100, features: { kern: 0 } });
    expect(offN.width).toBe(onN.width);
    expect(JSON.stringify(offN.glyphs)).toBe(JSON.stringify(onN.glyphs));
  });

  it('حارس عدم الانحدار: بلا features ≡ قائمة فارغة ≡ تفعيل صريح — تطابق بالبايت', async () => {
    const shaper = await ShapingService.create(NASKH);
    for (const text of ['سلام', 'مُحَمَّد', 'لا', 'مُّ', 'AVATAR', '٣٤']) {
      const plain = await shaper.shape(text, { sizePx: 100 });
      const empty = await shaper.shape(text, { sizePx: 100, features: {} });
      const explicitOn = await shaper.shape(text, {
        sizePx: 100,
        features: { kern: 1, mark: 1, mkmk: 1, rlig: 1, ccmp: 1 },
      });
      const j0 = JSON.stringify(plain);
      expect(JSON.stringify(empty), `empty ${text}`).toBe(j0);
      expect(JSON.stringify(explicitOn), `explicitOn ${text}`).toBe(j0);
    }
  });

  it('حارس التلوث (A-B-A′): نداء بميزات معطَّلة لا يلوث النداءات اللاحقة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const a1 = await shaper.shape('مُحَمَّد', { sizePx: 100 });
    await shaper.shape('مُ', { sizePx: 100, features: { mark: 0 } });
    await shaper.shape('لا', { sizePx: 100, features: { rlig: 0 } });
    const a2 = await shaper.shape('مُحَمَّد', { sizePx: 100 });
    expect(JSON.stringify(a2)).toBe(JSON.stringify(a1));
  });

  it('المخزن المعاد استخدامه سليم مع الميزات (PL3-176)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const allocsBefore = shaper.bufferStats.allocations;
    await shaper.shape('سلام', { sizePx: 100, features: { kern: 0 } });
    await shaper.shape('سلام', { sizePx: 100, features: { mark: 0 } });
    await shaper.shape('سلام', { sizePx: 100 });
    expect(shaper.bufferStats.allocations - allocsBefore).toBe(1); // مخزن واحد لا ثلاثة
    expect(shaper.bufferStats.reuses).toBeGreaterThanOrEqual(2);
  });

  it('وسم فاسد يُرمى بصوت عالٍ — لا no-op صامت (إصلاح P09-A09 D4)', async () => {
    const shaper = await ShapingService.create(NASKH);
    // harfbuzzjs يقتطع >4 محارف ويقنّع غير ASCII صامتاً (hb_tag) — نحن نرمي قبل الوصول
    await expect(shaper.shape('سلام', { sizePx: 100, features: { toolong: 0 } })).rejects.toThrow(
      /وسم ميزة OpenType غير صالح/,
    );
    await expect(shaper.shape('سلام', { sizePx: 100, features: { '': 0 } })).rejects.toThrow();
    await expect(shaper.shape('سلام', { sizePx: 100, features: { 'كيرن': 0 } as Record<string, number> })).rejects.toThrow();
    // Array form كذلك
    await expect(
      shaper.shape('سلام', { sizePx: 100, features: [{ tag: 'toolong', value: 0 }] }),
    ).rejects.toThrow();
    // والوسم المشروع ذو المسافة الختامية يعمل (OpenType-سليم — تحقق P09-A09: فعّال)
    const ok = await shaper.shape('AVATAR', { sizePx: 100, direction: 'ltr', features: { 'kern': 0 } });
    expect(ok.width).toBeGreaterThan((await shaper.shape('AVATAR', { sizePx: 100, direction: 'ltr' })).width);
  });

  it('فحص ذاتي بالطفرة: الشبكة تميّز المخرَج المتحكم به من الافتراضي (أنياب مثبتة)', async () => {
    // «الطفرة»: ناتج بلا features (ما كان سيعيده تنفيذ يتجاهل الميزات صامتاً).
    // لو كانت توكيدات البطارية عديمة الأنياب لما أمكن تمييزه — هنا نثبت العكس:
    // كل مسار تبديل يخالف المسار الافتراضي في الخاصية التي يدّعي البطارية رصدها.
    const shaper = await ShapingService.create(NASKH);
    const defaultMark = (await shaper.shape('مُ', { sizePx: 100 })).glyphs.find((g) => g.xAdvance === 0)!;
    expect(defaultMark.xOffset !== 0 || defaultMark.yOffset !== 0).toBe(true); // mark-toggle قابلة للرصد
    const defaultRlig = await shaper.shape('لا', { sizePx: 100 });
    const kernOff = await shaper.shape('AVATAR', { sizePx: 100, direction: 'ltr', features: { kern: 0 } });
    const kernOn = await shaper.shape('AVATAR', { sizePx: 100, direction: 'ltr' });
    expect(kernOff.width).toBeGreaterThan(kernOn.width); // kern-toggle قابلة للرصد
    // وrlig: الواصل يختلف عن المفصول
    const rligOff = await shaper.shape('لا', { sizePx: 100, features: { rlig: 0 } });
    expect(rligOff.width).not.toBe(defaultRlig.width);
  });
});
