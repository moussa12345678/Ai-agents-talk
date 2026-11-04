// بطارية تفاعل الكاشيدا مع السلسلة الاحتياطية والتوفو — PHASE 12 · P12-H04 (IMPL-4b)
// ------------------------------------------------------------------------
// عقد اللوحة H: A يُقاس بخط الـrun النهائي بعد السلسلة (C01 خطوة5ب · D06 §1/§3.1)،
// وخط بلا تطويل → gid-0 → حارس A=0 (D06 §4)، وإدراج فاشل → الحارس الجمعي
// tofuInTatweel يرتد السطر كاملاً (C01 خطوة6-3)، وغليف U+0640 فاشل = توفو عادية
// معلَنة (لا مسار خاص — «لا توفو صامتاً أبداً» layout.ts). التعديل H04-A1 منفَّذ
// في المحرك (نداء إعادة التشكيل التخطيطية بجامع undefined) — H04-ج/د تثبته:
// عدّ التوفو يطابق المخرَج البصري بالضبط.
//
// الأصل: phase12-reports/kashida-fallback-interaction.test.draft.ts (5 اختبارات —
// P12-H04 §5). التعديلات الموثّقة عند الهبوط (فرق حقيقي بين المسودة والمنفَّذ —
// كل it محفوظ عدداً وموضوعاً، والأرقام كلها أعيد قياسها على المحرك المنفَّذ
// بمسبار phase12-reports/probe-IMPL4b.ts — لا مُصلَّبة من التقارير):
//  (1) بنية الفقرات (B05-D2): نصوص المسودة «…\nكلمة» تجعل السطر الأول **خاتمة
//      فقرته** (isParaEnd يُعلَّم لكل فقرة — tryWrap وحده) فلا تشتعل بوابة justify
//      أصلاً (مقيس: width يبقى 168/122/103/199 بلا أي كاشيدا). أُعيد بناء الحالات
//      بنمط بطارية G01 (kashida-justify.test.ts): السطر المستهدف أولُ سطرَين
//      **من فقرة واحدة** تلتف بنفسها — «مرحبا Ŋ مرحبا مرحبا» @188: line0=
//      «مرحبا Ŋ مرحبا» (168) غير خاتمة · line1=«مرحبا» (65) خاتمة — فتنطلق
//      البوابة بالقيم الذهبية نفسها (gap=20 = 6 فراغات + 14 كاشيدتين + 0).
//  (2) عيب DEF-1 الموثّق (kashida-justify.test.ts هامش (2) — حالتا QIT/MIXT):
//      كلمات الـruns ذات الفراغ البادئ تسقط من أهلية الكاشيدا. في المركبة تسقط
//      «مرحبا» داخل v0 (« مرحبا») فتتكدّس الكاشيدتان في كلمة v2 وحدها عند
//      نقاطها (ب,ا) و(ح,ب) (water-filling رتبتا 1+2 → absCluster {3,2}) بدل
//      واحدة لكل كلمة ({3,11} في المسودة). الأثر الهندسي الكلي محفوظ بالمقيس:
//      17 غليفاً · width=188=ww بالبكسل الصفر · أسهم [10,10] · لا DEFICIT.
//  (3) H04-ب: codepoints المقيسة [ب ة ك ل م] (5 محارف — «ة» و«ب» سقطتا من
//      مسودةٍ ذكرت [ا ك ل م]): الحارس يسجّل كل محرف gid-0 صادقاً.
//  (4) H04-د: نقاط الكاشيدا المقيسة (س,ل) في «سلام﯃عليم» و(م,ة) في «كلمة»
//      (absCluster {0,12}) — وcount=1 يثبت H04-A1 منفَّذاً فعلاً.
//  (5) H04-ج: يُفحص أيضاً إعلان KASHIDA_JUSTIFY_DEFICIT:1 (التراجع معلَن —
//      R3/J02: لا رفض صامت غير قابل للإطلاق).
//
// المصادر: P12-H04 §1–§5 (المصفوفة والبراهين) · P12-C01 §خطوة3/5/6 · P12-D06
// §1/§4/§6 · P12-A06 §D2 · P12-A03 E6/E7 · P12-E07 D2 (رموز الإعلان) · B05-D2.
//
// القيم المرجعية كلها مقيسة بالمحرك الحقيقي @32 (probe-H04/H04b/IMPL4b):
//   A(نسخ)=7px gid107 · A(سانس)=9px gid111 · A(LIB)=0 (خام 24px كاذبة — الحارس)
//   SP(نسخ)=7px · SP(سانس)=8px · SP(LIB)=9px · Ŋ: نسخ gid-0 → سانس g1427=24px
//   W(مرحبا Ŋ مرحبا)=168 (72+24+72) · W(مرحبا)=65 · W(كلمة: نسخ 48/سانس 57)
//   W(كلمة كلمة: سانس 122/LIB 201) · W(سلام﯃عليم كلمة سانس)=199 (X=U+FBC3
//   gid-0 في الخطين معاً — probe-H04 §4)
import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { NASKH, FONTS_DIR } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');
const LIB = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'; // خط بلا U+0640 (D06 §4)
// V-WIN (إصلاح ما بعد لوحة التحقق): LIB خط نظام لينوكس — عدّادو Windows بلا
// مكافئ مضمون بلا تطويل (Arial يغطي العربية أصلاً). H04-أ/ب سيناريو D06 النادر
// (A من خط الـrun النهائي / حارس A=0) يبقى مغطى على Linux CI؛ على Windows يُتخطى
// بصراحة (it.skip مشروط) لا يفشل بمسار نظام — نفس فلسفة التخطي الموثق في MP-5b.
const LIB_OK = existsSync(LIB);
const libIt = LIB_OK ? it : it.skip;
const TAT = '\u0640'; // U+0640 — يُجمَّع صراحة (A06 §1.2)
const X = '\uFBC3'; // مفقود من نسخ وسانس معاً (probe-H04 §4) — يبقى داخل run عربية

let shaper: ShapingService;
let engine: TextLayoutEngine; // أساسي نسخ
let libEngine: TextLayoutEngine; // أساسي LIB (H04-أ/ب)
let TAT_GID_N: number; // 107
let TAT_GID_S: number; // 111
let A_NASKH: number; // 7
let A_SANS: number; // 9

beforeAll(async () => {
  shaper = await ShapingService.create(NASKH);
  engine = new TextLayoutEngine(shaper, NASKH);
  libEngine = new TextLayoutEngine(shaper, LIB);
  const measure = async (path: string) => {
    const r = await shaper.shape('ب' + TAT + 'ت', { sizePx: 32, fontPath: path, direction: 'rtl' });
    const k = r.glyphs.find((g) => g.cluster === 1)!;
    return { gid: k.gid, adv: k.xAdvance };
  };
  ({ gid: TAT_GID_N, adv: A_NASKH } = await measure(NASKH));
  ({ gid: TAT_GID_S, adv: A_SANS } = await measure(SANS));
});

type Res = ReturnType<typeof unwrapOk>;
type Line = Res['lines'][number];

/** نفس نمط lay في G01: Record يسمح بـjustify/fallbacks دون تعديل اتحاد الأنواع */
const lay = (eng: TextLayoutEngine, text: string, style: Record<string, unknown> = {}, box = { w: 200, h: 200 }) =>
  eng.layout(text, box, {
    fontSize: 32, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, ...style,
  });
const J = { align: 'justify' };

/** عدد U+0640 في نصوص segments (الكاشيدا تعيش في النسخة المشكولة فقط — G01) */
const tatOf = (l: Line) => l.segments.reduce((n, s) => n + (s.text.match(/\u0640/g)?.length ?? 0), 0);
/** عدّاد رمز الإعلان CODE:<n> (E07 D2 — startsWith + مفكك أول ':') */
const warnCount = (r: Res, code: string): number => {
  const w = (r.fontWarnings ?? []).find((s) => s.startsWith(`${code}:`));
  return w ? Number(w.split(':')[1]) : 0;
};

// ═══════════════════════════════════════════════════════════════════════════
// 1) الحالة المركبة: «مرحبا Ŋ مرحبا» — كاشيدا بالنسخ في runs العربية، Ŋ سانس صلبة
//    (P12-H04 §5 — الأرقام مقيسة بـprobe-IMPL4b على المحرك المنفَّذ)
// ═══════════════════════════════════════════════════════════════════════════
describe('كاشيدا×سلسلة احتياطية×توفو (PHASE 12 · P12-H04)', () => {
  it('H04-مركبة: «مرحبا Ŋ مرحبا» justify w=188 — 17 غليفاً، كاشيدتا نسخ (gid107/adv7)، Ŋ سانس وحده', async () => {
    // فقرة واحدة تلتف لسطرين (B05-D2 — التعديل (1) أعلاه): line0 غير خاتمة فتشتعل
    // البوابة · line1=«مرحبا» (65) خاتمة فقرة → start بلا كاشيدا.
    // الأثر: v0=« مرحبا»rtl · v1=«Ŋ»ltr · v2=«مرحبا »rtl (بصرياً L→R — probe-H04 §1)
    // lineWidth=168 (72+24+72) · gap=20 = 6(فراغان بسهم 3) + 14(كاشيدتان 7) + 0
    // DEF-1 (التعديل (2)): كلمة v0 سقطت → الكاشيدتان في كلمة v2 عند (ب,ا)+(ح,ب)
    const res = unwrapOk(await lay(engine, 'مرحبا Ŋ مرحبا مرحبا', { ...J, fallbacks: [SANS] }, { w: 188, h: 200 }));
    const l = res.lines[0]!;
    expect(res.tofu).toBeUndefined(); // Ŋ أُنقذ بالسانس — صفر gid-0 في المخرَج
    expect(l.width).toBe(188); // ww بالضبط (n=2 ≥ 1)
    expect(l.text).toBe('مرحبا Ŋ مرحبا'); // نص المصدر لا يُمسّ (W3C i18n)
    expect(l.glyphs).toHaveLength(17); // 15 طبيعياً (8+1+8 الفراغان) + كاشيدتان
    expect(tatOf(l)).toBe(2); // الكاشيدا في segments الـruns العربية فقط
    // الكاشيدتان: بخط النسخ (خط الـrun النهائي — ليس الأساسي فقط ولا السانس)
    const tat = l.glyphs.filter((g) => g.gid === TAT_GID_N && g.fontPath === NASKH);
    expect(tat).toHaveLength(2);
    expect(tat.every((g) => g.advance === A_NASKH)).toBe(true);
    // بعد إصلاح DEF-1 (wordRanges يطابق ترقيم scanKashida): كاشيدا واحدة لكل
    // كلمة (water-filling الجولة الأولى) — (ب|ا) قاعدة ب=3 و(ب|ا) قاعدة ب=11
    expect(new Set(tat.map((g) => g.absCluster))).toEqual(new Set([3, 11]));
    // absClusters الكاملة بصرية L→R: كاشيدا بين ب و ا في كلتا الكلمتين (طبقة
    // LO 2: قبل نهائية ا بعد ب وسطية) — 11 ثلاث مرات (كاشيدا+ب+نقطة ب) و3 ثلاثاً
    expect(l.glyphs.map((g) => g.absCluster)).toEqual([12, 11, 11, 11, 10, 9, 8, 7, 6, 5, 4, 3, 3, 3, 2, 1, 0]);
    // run Ŋ المستقلة (ltr): غليف سانس واحد g1427 — الصلابة كالزمر (A06-D2 + jt=U)
    const eng2 = l.glyphs.filter((g) => g.fontPath === SANS);
    expect(eng2).toHaveLength(1);
    expect(eng2[0]!.gid).not.toBe(0);
    expect(eng2[0]!.absCluster).toBe(6);
    // الفراغان (داخل runs العربية): السهم على advance غليف الفراغ (آلية lsPx)
    const sps = l.glyphs.filter((g) => l.text.charCodeAt(g.absCluster) === 0x20);
    expect(sps.map((g) => g.advance).sort()).toEqual([10, 10]); // 7 + 3
    // البنية البصرية: ثلاث segments متصلة (75 + 24 + 89 = 188) — v0 بلا كاشيدا (DEF-1)
    expect(l.segments.map((s) => s.dir)).toEqual(['rtl', 'ltr', 'rtl']);
    expect(l.segments.map((s) => s.text)).toEqual([' مرحبـا', 'Ŋ', 'مرحبـا ']);
    expect(l.segments.map((s) => s.width)).toEqual([82, 24, 82]); // كاشيدا في كل كلمة (+7 لكل)
    expect(warnCount(res, 'KASHIDA_JUSTIFIED_LINE')).toBe(1); // لا DEFICIT (rem2=0) ولا UNEXPANDABLE
    expect(warnCount(res, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(0);
    expect(warnCount(res, 'JUSTIFY_LINE_UNEXPANDABLE')).toBe(0);
    // والسطر الثاني (خاتمة الفقرة — B05/CSS §6.4): طبيعي start بلا كاشيدا
    expect(res.lines[1]!.text).toBe('مرحبا');
    expect(tatOf(res.lines[1]!)).toBe(0);
  });

  // ═══════════════════════════════════════════════════════════════════════
  // 2) H04-أ: A يُقاس بخط الـrun النهائي بعد الاحتياط (لا resolved.path)
  //    أساسي LIB (لا عربية له) + احتياط SANS → كل run عربية خطها النهائي سانس
  // ═══════════════════════════════════════════════════════════════════════
  libIt('H04-أ: run عربية خطها النهائي سانس → A=9 (gid111) — القراءة من resolved.path تُسكِت الكاشيدا', async () => {
    // فقرة واحدة تلتف (التعديل (1)): line0=«كلمة كلمة» (122 سانس) غير خاتمة ·
    // line1=«كلمة» (57) خاتمة. SP(سانس)=8 → cap=4 · gap=22=4+18(كاشيدتان 9)
    const res = unwrapOk(await lay(libEngine, 'كلمة كلمة كلمة', { ...J, fallbacks: [SANS] }, { w: 144, h: 200 }));
    const l = res.lines[0]!;
    expect(res.tofu).toBeUndefined(); // الإنقاذ نظيف
    expect(l.width).toBe(144); // ww بالضبط
    expect(tatOf(l)).toBe(2);
    const tat = l.glyphs.filter((g) => g.gid === TAT_GID_S);
    expect(tat).toHaveLength(2);
    // الحاسم: الغليفات المدرجة بخط الـrun النهائي (سانس) وتقدمها A(سانس)=9
    // — لو قرأ التنفيذ A من resolved.path (LIB) لكان A=0 → used=[] → tatOf=0 (فشل الفحص)
    expect(tat.every((g) => g.fontPath === SANS && g.advance === A_SANS)).toBe(true);
    expect(new Set(tat.map((g) => g.absCluster))).toEqual(new Set([2, 7])); // (م,ة) بكل كلمة — مقيس
    expect(l.glyphs.every((g) => g.fontPath !== LIB)).toBe(true); // لا غليف بالخط الفاقد عربيته
  });

  // ═══════════════════════════════════════════════════════════════════════
  // 3) H04-ب: الخط النهائي بلا تطويل → gid-0 → حارس A=0 → لا كاشيدا إطلاقاً
  //    أساسي LIB بلا احتياط: الـrun تبقى على LIB (أصفار معلَنة) — D06 §4
  // ═══════════════════════════════════════════════════════════════════════
  libIt('H04-ب: خط بلا U+0640 (LIB نهائياً) → A=0 → الفراغات وحدها والتوفو معلَن', async () => {
    // فقرة واحدة تلتف (التعديل (1)): line0=«كلمة كلمة» (201 بأصفار LIB الخام 24px
    // ×8) غير خاتمة · line1=«ب» خاتمة · gap=22 → الشريحة1 بلا سقف (kashidaCap=false)
    const res = unwrapOk(await lay(libEngine, 'كلمة كلمة ب', J, { w: 223, h: 200 }));
    const l = res.lines[0]!;
    expect(tatOf(l)).toBe(0); // لا U+0640 في أي segment — السعة صفر
    for (const line of res.lines) expect(tatOf(line)).toBe(0);
    expect(l.width).toBe(223); // الفراغات وحدها تمتص الفجوة (بلا سقف — مسار العجز)
    const sp = l.glyphs.find((g) => l.text.charCodeAt(g.absCluster) === 0x20)!;
    expect(sp.advance).toBe(31); // 9(SP LIB) + 22 — مقيس
    // «لا توفو صامتاً»: كل الأحرف العربية .notdef بالـLIB معلَنة (8+1: مع «ب» السطر التالي)
    expect(res.tofu).toBeDefined();
    expect(res.tofu!.count).toBe(9);
    expect([...res.tofu!.codepoints]).toEqual([0x628, 0x629, 0x643, 0x644, 0x645]); // ب ة ك ل م — مقيس (التعديل (3))
    expect(res.tofu!.fontTried).toEqual([LIB]); // بلا سلسلة → لا محاولة احتياط
    // D06 §4: القراءة الساذجة لتقدم gid-0 كانت 24px كاذبة — الحارس حوّلها A=0
  });

  // ═══════════════════════════════════════════════════════════════════════
  // 4) H04-ج: كاشيدا أُدرجت فأعطت gid-0 في موضع الإدراج → الحارس الجمعي
  //    tofuInTatweel يرتد السطر كاملاً (C01 خطوة6-3) — بشبيهة shaper
  //    (غير قابل للتفجير بخطوط حقيقية: كاشيدا Noto نظيفة في كل سياق مؤهل)
  // ═══════════════════════════════════════════════════════════════════════
  it('H04-ج: gid-0 عند موضع الإدراج → تراجع كامل بلا كاشيدا وبلا تلويث التقرير', async () => {
    // الشبيهة: تمرير كل نداء للشقيق الحقيقي — إلا نصاً يحوي U+0640 سوى مسبار «بـت»
    // (المسبار يجب أن يبقى نظيفاً وإلا A=0 ولا إدراج أصلاً) → عندها تُبدَّل غليفات
    // الكاشيدا إلى gid=0 **مع إبقاء العرض كما هو** — يعزل الحارس عن فحص العرض
    // عمداً: التراجع هنا بشرط tofuInTatweel وحده (expected2 يمر).
    // فقرة واحدة تلتف (التعديل (1)): line0=«كلمة كلمة» (103 نسخ) غير خاتمة ·
    // line1=«كلمة» (48) خاتمة · w=125 → gap=22 → خطط ثم ارتدّ → الفراغات بلا سقف
    const real = shaper;
    const fake = {
      shape: (text: string, opts: Parameters<ShapingService['shape']>[1]) =>
        real.shape(text, opts).then((run) => {
          if (!text.includes(TAT) || text === 'ب' + TAT + 'ت') return run;
          return {
            ...run,
            glyphs: run.glyphs.map((g) =>
              g.cluster >= 0 && text[g.cluster] === TAT ? { ...g, gid: 0 } : g,
            ),
          };
        }),
      fontMetrics: (p?: string) => real.fontMetrics(p),
    } as unknown as ShapingService;
    const eng = new TextLayoutEngine(fake, NASKH);
    const res = unwrapOk(await lay(eng, 'كلمة كلمة كلمة', J, { w: 125, h: 200 }));
    const l = res.lines[0]!;
    expect(tatOf(l)).toBe(0); // التراجع الكامل محاولة واحدة بلا حلقات (C01)
    expect(l.width).toBe(125); // الشريحة 1 أعيدت على gap كاملة (مسار المتصفحات)
    expect(warnCount(res, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(1); // التراجع معلَن (R3/J02 — التعديل (5))
    // H04-A1: محاولات التراجع لا تُسجَّل — التقرير نظيف (بدونه: count=2 وcodepoints يلوث بـ0x640)
    expect(res.tofu).toBeUndefined();
    // هوية الغليفات مع محاذاة start (بلا ضبط) — متعدد (gid, absCluster) نفسه تماماً
    // (بلا advance: الفراغ الممدد 7+22=29 حصيلة التراجع الصادقة — مسار المتصفحات)
    const st = unwrapOk(await lay(eng, 'كلمة كلمة كلمة', {}, { w: 125, h: 200 }));
    const key = (g: Line['glyphs'][number]) => `${g.gid}:${g.absCluster}`;
    expect(l.glyphs.map(key).sort()).toEqual(st.lines[0]!.glyphs.map(key).sort());
    const sp = l.glyphs.find((g) => l.text.charCodeAt(g.absCluster) === 0x20)!;
    expect(sp.advance).toBe(29); // 7 + 22 — الشريحة 1 أعيدت بلا سقف على gap كاملة
  });

  // ═══════════════════════════════════════════════════════════════════════
  // 5) H04-د: run استُنزفت سلسلتها (X=U+FBC3 توفو معلَن) ثم نالت كاشيدا —
  //    عدّ التوفو يبقى صادقاً (مرة واحدة) بفضل H04-A1 (بدونه: مرتان — P12-H04 §2)
  // ═══════════════════════════════════════════════════════════════════════
  it('H04-د: كاشيدا داخل run توفو → توفو X معلَن مرة واحدة بالضبط رغم إعادة التشكيل', async () => {
    // فقرة واحدة تلتف (التعديل (1)): line0=«سلام﯃عليم كلمة» (199 سانس — X=gid-0 في
    // الخطين · الخط النهائي سانس آخر محاولة) غير خاتمة · line1=«كلمة» (57) خاتمة.
    // A=9 بخط الـrun النهائي → كاشيدتان: (س,ل) في «سلام﯃عليم» و(م,ة) في «كلمة»
    // (التعديل (4) — absCluster {0,12}) → gap=22=4+18(كاشيدتان 9)
    const text = 'سلام' + X + 'عليم كلمة كلمة';
    const res = unwrapOk(await lay(engine, text, { ...J, fallbacks: [SANS] }, { w: 221, h: 200 }));
    const l = res.lines[0]!;
    expect(l.width).toBe(221); // ww بالضبط — السطر نجا (X ليس في موضع إدراج)
    expect(tatOf(l)).toBe(2); // الكاشيدا داخل الـrun نفسها التي فيها X
    const tat = l.glyphs.filter((g) => g.gid === TAT_GID_S);
    expect(tat).toHaveLength(2);
    expect(tat.every((g) => g.fontPath === SANS && g.advance === A_SANS)).toBe(true);
    expect(new Set(tat.map((g) => g.absCluster))).toEqual(new Set([0, 12])); // مقيس (التعديل (4))
    // الحاسم (H04-A1): غليف .notdef واحد بصرياً → عدّ واحد — التمريرة الطبيعية سجلت،
    // وإعادة التشكيل التخطيطية لا تعيد التسجيل (تنفيذ C01 يمرر undefined — منفَّذ)
    expect(res.tofu).toBeDefined();
    expect(res.tofu!.count).toBe(1);
    expect([...res.tofu!.codepoints]).toEqual([0xfbc3]);
    expect(res.tofu!.fontTried).toEqual([NASKH, SANS]);
    expect(res.tofu!.fellBack).toBe(false); // لا محاولة نظيفة — الاستنزاف الصادق
  });
});
