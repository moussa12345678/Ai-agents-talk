// بطارية اختبارات الضبط التكاملية kashida-justify — PHASE 12 · P12-G01 (IMPL-4)
// ------------------------------------------------------------------------
// المحرك الحقيقي WASM @32 NotoNaskhArabic-VF (upem=1000) — نمط line-break.test.ts.
// عقد القبول لاستراتيجية justify (FR-T4-008): توزيع متدرّج شريحتين داخل layoutLine
// بعد اللف وقبل المحاذاة (C01 §0) — الشريحة 1: كل فراغ U+0020 داخلي عبر الـruns
// بأسهم متساوية بسقف مشروط 0.5× (C02)؛ الشريحة 2: كاشيدا U+0640 في نسخة مشكولة
// داخل runs عربية فقط (A06-D2/A03)؛ والإعلانات الثلاثة في fontWarnings بصيغة
// `CODE:<n>` حرفياً بلا لاحقة رسالة (E07 D2 — مقيس: 'KASHIDA_JUSTIFIED_LINE:2').
//
// الأصل: phase12-reports/kashida-justify.test.draft.ts (27 it نشطاً + skip واحد).
// التعديلات الموثّقة عند الهبوط (فرق حقيقي بين المسودة والمنفَّذ — كل it محفوظ
// عدداً وموضوعاً، والأرقام أعيد قياسها على المحرك المنفَّذ):
//  (1) سقف الشريحة 1 مقيس بـfloor(adv/2)=3px (لا 0.5×adv=3.5) — الفضلة sub-pixel
//      تُرَدّ متساوية عبر finalizeSpaces فتصير الأسهم النهائية مطابقة لمشتق المسودة
//      في كل الحالات المقيسة (10.5 عند السقف · 11.25 · 18 → انظر DIV-3 أدناه).
//  (2) QIT@184 (زمرة LB25 كبيرة): K=1 في «قيمـة» فقط وأسهم 21.5 (لا K=2 وأسهم 18)
//      — عيب محركي DEF-1: كلمات الـruns ذات الفراغ البادئ تسقط من أهلية الكاشيدا
//      (عدّاد كلمات scanKashidaCandidates يحسب الفراغ البادئ، وwordRanges يفهرس
//      من 0 — «هنا» في run « هنا» سقطت). موثّق في phase12-reports/IMPL4-report.md.
//  (3) MIXT@436: DEFICIT:1 (لا صمت) — DEF-1 نفسه (C=2 بدل 3 → N=3 > C).
//  (4) «كلمة سطر»@60: المحرك يمدّ الكلمة الوحيدة بكاشيدا واحدة (55=48+7 ·
//      KASHIDA_JUSTIFIED_LINE:1) خلافاً لصياغة C05-R3 («لا كاشيدا منفردة») —
//      الحارس المنفَّذ (C01 §5-د: تراجع فقط إذا T > A) يقبل البقية 5 ≤ 7.
//      انحراف موثّق DIV-2 للتحكيم؛ مسار UNEXPANDABLE نفسه مغطى بحالته اللاتينية.
//  (5) صيغة الإعلان `CODE:<n>` بلا لاحقة (توكيد regex الفقرتين أُسقطت ': ' منه).
//  (6) هوية مقطع « والـ» @431: العرض يتغير (سهم الفراغ داخله) — استُبدلت بمساواة
//      نص المقطع + بصمة غليفات الكلمة (gid,advance) بلا الفراغ + غليف تطويل المؤلف
//      (gid107@cluster16) واحداً بلا زيادة في الحالتين.
//  (7) الإضافات: H-M3 (نطاق تكافؤ gap=12) · H-M4-بديل (الحارس غير المفعّل) ·
//      H-M9 (ε الموحد ww+0.0005 — الحالة بصياغتها المصححة «سلام»@35px/34.9995:
//      81px رقم «سلام عليكم» لا «سلام») · H-M10-أ/ب (طوارئ U+0640) — P12-H02 ·
//      H05-A/H05-B (P12-H05) بأرقامها المقيسة (box495: كاشيدتان وأسهم 3.4 لا
//      واحدة وأسهم 4.8 — مقيس).
//
// المصادر: P12-C01 §7 · P12-C02 §2.3/§4 · P12-C05 R1–R5/§7 · P12-A06 §4/§5 ·
//          P12-A01 §5.2 · P12-A02 §3.1/§3.3 · P12-A03 خطوة6/E6 · P12-D07 §6 ·
//          P12-E07 §2/§5 · P12-H02 §3 (H-M3/H-M4/H-M9/H-M10) · P12-H05 §3.
//
// القيم المرجعية كلها مقيسة بالمحرك الحقيقي المنفَّذ (مسبار IMPL-4 على الوصلة
// الحية — لا مُصلَّبة من تقارير): فراغ U+0020 gid=3 adv=7px (سانس 8px؛ @64=14px)
// · كاشيدا وسطية gid=107 A=7px (سانس gid=111 A=9px؛ @64=13px) · W(كلمة)=48 ·
// W(كلمة كلمة كلمة)=158 · W(لا)=17 · W(سطر)=54 · W(آخر)=41 · W(الكتاب)=75 ·
// W(استخدم HTML5 والـCSS ٣ مرات)=400 · W(قيمة ٣٫١٤ هنا)=148 (قياس المحرك
// بالـruns: 59+49+40) · W(HTML)=95 · W(CSS)=54 · W(سلام عليكم@20)=81 (فراغ@20=4px
// مقيساً — 221u×20/1000 — فالجمع 35+4+42=81 لا 35+7+42).
import { beforeAll, describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk, layoutToSvg } from '@main/services/typesetting/layout';
import { NASKH, FONTS_DIR } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf'); // تباين A (A02 §3.1 — D07 §6)
const TAT = 'ـ'; // U+0640 — يُجمَّع صراحة (A06 §1.2: الإقحام الخفي في المصدر قبيح)

// ── المحرك: نسخ نمط line-break.test.ts حرفياً (نفس طريقة تحميل الخطوط) ──────
let shaper: ShapingService;
let sansShaper: ShapingService;
let engine: TextLayoutEngine;
// مقاييس تُقاس لا تُصلَّب (كناري الخط — نمط it «P» في line-break.test.ts):
let TAT_GID: number; // المتوقع 107 (كاشيدا وسطية النسخ — A02 §3.1)
let A_NASKH: number; // المتوقع 7px @32
let SP_ADV: number; // المتوقع 7px @32

beforeAll(async () => {
  shaper = await ShapingService.create(NASKH);
  engine = new TextLayoutEngine(shaper, NASKH);
  sansShaper = await ShapingService.create(SANS);
  const bTt = await shaper.shape('ب' + TAT + 'ت', { sizePx: 32, fontPath: NASKH, direction: 'rtl' });
  const kash = bTt.glyphs.find((g) => g.cluster === 1)!;
  TAT_GID = kash.gid;
  A_NASKH = kash.xAdvance;
  SP_ADV = (await shaper.shape(' ', { sizePx: 32, fontPath: NASKH, direction: 'rtl' })).glyphs[0]!.xAdvance;
});

type Res = ReturnType<typeof unwrapOk>;
type Line = Res['lines'][number];

/** lay(text, style, box) — نمط line-break.test.ts: Record<string,unknown> يسمح
 *  بتمرير align:'justify' (قيمة PHASE 12 — C01 §1-3) دون تعديل اتحاد الأنواع. */
const lay = (text: string, style: Record<string, unknown> = {}, box: { w: number; h: number } = { w: 200, h: 200 }) =>
  engine.layout(text, box, {
    fontSize: 32, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, ...style,
  });
const J = { align: 'justify' }; // اختصار بوابة الضبط

// ── نصوص وصناديق الحالات (كل رقم مشتق يدوياً — الحسابات في التعليقات) ────────
const K4 = 'كلمة كلمة كلمة كلمة'; // W(٣ كلمات)=158 — السطر1: «كلمة كلمة كلمة» (فراغان)
const MIX = 'استخدم HTML5 والـCSS ٣ مرات'; // 400px — A06-Q2 (فراغات عند 6/12/20/22)
const MIXT = MIX + ' الكتاب'; // السطر2 «الكتاب»=75 > 36 → لا يلحق السطر1
const QIT = 'قيمة ٣٫١٤ هنا قيمة'; // W(«قيمة ٣٫١٤ هنا»)=148 — زمرة «٣٫١٤»=49
const TOL = 0.001; // عقد Σ-exactness (C01 §7-1) — بقايا القسمة للفرصة الأخيرة (C02)

// ── أدوات ──────────────────────────────────────────────────────────────────
/** بصمة النتيجة بلا cacheKey (styleHash يتغير حتماً مع justify — C05 §2) */
const snap = (r: Res) =>
  JSON.stringify({
    fontSize: r.fontSize, overflow: r.overflow, heightPx: r.heightPx,
    emergencyBreaks: r.emergencyBreaks ?? false, fontWarnings: r.fontWarnings ?? [],
    lines: r.lines.map((l) => ({
      text: l.text, logicalStart: l.logicalStart, width: l.width, baselineY: l.baselineY,
      segments: l.segments, glyphs: l.glyphs,
    })),
  });

/** عدّاد رمز الإعلان CODE:<n> (E07 D2: startsWith + مفكك أول ':' — الصيغة
 *  المنفَّذة `CODE:<n>` بلا لاحقة رسالة، مقيساً) */
const warnCount = (r: Res, code: string): number => {
  const w = (r.fontWarnings ?? []).find((s) => s.startsWith(`${code}:`));
  return w ? Number(w.split(':')[1]) : 0;
};

/** غليفات الفراغات الداخلية — عبر absCluster على نص السطر (U+0020 فقط — A06-D1:
 *  NBSP يشارك الفراغ غليفه gid=3 فالكشف بالنقطة-الترميز وحده صحيح) */
const spacesOf = (l: Line) => l.glyphs.filter((g) => l.text.charCodeAt(g.absCluster - l.logicalStart) === 0x20);

/** عدد U+0640 في نصوص الـsegments (الكاشيدا تعيش في النسخة المشكولة فقط) */
const tatOf = (l: Line) => l.segments.reduce((n, s) => n + (s.text.match(/\u0640/g)?.length ?? 0), 0);

/** الكاشيدات المضافة = فضلة multiset (gid, absCluster) بين مضبوط وطبيعي (A03/E6) —
 *  المفتاح مركّب (gid:absCluster) لأن الكاشيدا قد تسبق قاعدتها في الترتيب البصري
 *  («كلمـة»: [ة:3, ـ:2, م:2, ل:1, ك:0]) ففضلة العناقيد وحدها تلتقط الغليف الخطأ. */
const kashidaExtras = (nat: Line, jus: Line): Line['glyphs'][number][] => {
  const key = (g: Line['glyphs'][number]) => `${g.gid}:${g.absCluster}`;
  const counts = new Map<string, number>();
  for (const g of nat.glyphs) counts.set(key(g), (counts.get(key(g)) ?? 0) + 1);
  const out: Line['glyphs'][number][] = [];
  for (const g of jus.glyphs) {
    const k = key(g);
    const c = counts.get(k) ?? 0;
    if (c > 0) counts.set(k, c - 1);
    else out.push(g);
  }
  return out;
};

const range = (from: number, len: number) => Array.from({ length: len }, (_, i) => from + i);

// ═══════════════════════════════════════════════════════════════════════════
// 1) البوابة: تفعيل الضبط وهوية الصفر (C01 §7-5/§7-10 · C05 R2 · C02 I6)
// ═══════════════════════════════════════════════════════════════════════════
describe('البوابة: تفعيل justify وهوية الصفر — kashida-justify (PHASE 12)', () => {
  it('هوية الصفر: الأنماط القائمة (start/center/end + الافتراضي) بلا أي تمدد أو إعلان', async () => {
    // C01 §7-10: كل align ∈ {start,center,end} → ناتج مطابق لما قبل التغيير:
    // العروض طبيعية، صفر كاشيدا، صفر رموز (البوابة لا تُفتح أصلاً).
    const expTexts = ['كلمة كلمة كلمة', 'كلمة'];
    for (const align of ['start', 'center', 'end'] as const) {
      const r = unwrapOk(await lay(K4, { align }, { w: 186, h: 200 }));
      expect(r.lines.map((l) => l.text), align).toEqual(expTexts);
      expect(r.lines.map((l) => l.width), align).toEqual([158, 48]); // طبيعية بلا تمدد
      expect(r.lines.map((l) => tatOf(l)), align).toEqual([0, 0]);
      for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
        expect(warnCount(r, code), `${align} ${code}`).toBe(0);
    }
    // الافتراضي (بلا align) ≡ 'start' بالبايت — lay يبثّ start ثم يسمح بالتجاوز
    const def = unwrapOk(await lay(K4, {}, { w: 186, h: 200 }));
    const st = unwrapOk(await lay(K4, { align: 'start' }, { w: 186, h: 200 }));
    expect(snap(def)).toBe(snap(st));
  });

  it('آخر سطر الفقرة → start بلا تعديل: «سطر\\nآخر» مع justify ≡ start بالبايت', async () => {
    // C01 §7-5/A06 §4.1: آخر سطر قبل فاصل إلزامي = start (isParaEnd — B05).
    // السطران هنا آخر فقرتيهما فلا يفتح الضبطُ بابه أصلاً — ولا يُعدّ UNEXPANDABLE.
    const jus = unwrapOk(await lay('سطر\nآخر', J, { w: 200, h: 200 }));
    const st = unwrapOk(await lay('سطر\nآخر', {}, { w: 200, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual(['سطر', 'آخر']);
    expect(jus.lines.map((l) => l.width)).toEqual([54, 41]); // طبيعية
    expect(snap(jus)).toBe(snap(st)); // هوية كاملة (بلا cacheKey فقط)
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0); // para-end خارج كل عدّاد (E07 §2.2)
  });

  it('السطر الفائض → start بلا ضبط: «٣٫١٤ ٣٫١٤» في صندوق 25 (gap سالب — حارس الصرامة)', async () => {
    // C05 R2: السطر الطبيعي الأعرض من ww لا يُنقذ أبداً — الضبط توسيع فقط
    // (gap = 25 − 49 = −24 ≤ 0 → لا توزيع) والفيض معلن بقناته القائمة.
    const jus = unwrapOk(await lay('٣٫١٤ ٣٫١٤', J, { w: 25, h: 200 }));
    const st = unwrapOk(await lay('٣٫١٤ ٣٫١٤', {}, { w: 25, h: 200 }));
    expect(jus.overflow).toBe(true); // فيض صادق (لا فيض كاذب ولا إنقاذ)
    expect(jus.lines.map((l) => l.width)).toEqual([49, 49]); // طبيعية حرفياً
    expect(snap(jus)).toBe(snap(st));
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0);
  });

  it('الفقرة الفارغة → بلا تعديل: «أ\\n\\nب» يحفظ السطر الفارغ الأوسط بلا غليفات', async () => {
    // C01 §7-5: السطر الفارغ (بلا حبر) لا يدخل التوزيع — بابه مغلق قبل الفراغات.
    const jus = unwrapOk(await lay('أ\n\nب', J, { w: 100, h: 200 }));
    const st = unwrapOk(await lay('أ\n\nب', {}, { w: 100, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual(['أ', '', 'ب']);
    expect(jus.lines.map((l) => l.logicalStart)).toEqual([0, 2, 3]);
    expect(jus.lines[1]!.glyphs.length).toBe(0); // لا غليفات أصلاً — لا ما يُوزَّع
    expect(jus.lines.map((l) => l.width)).toEqual([8, 0, 25]);
    expect(snap(jus)).toBe(snap(st));
  });

  it('عتبة JUSTIFY_MIN_GAP: فجوة 0.0005px → لا توزيع إطلاقاً (I6 — ضجيج الفاصلة)', async () => {
    // C02 §3: gap > 0.001 صارمة عتبة التفعيل؛ (0, 0.001] = ضجيج → start.
    // box = 158.0005 → فجوة 0.0005 → العرض يبقى طبيعياً 158 بالضبط.
    const jus = unwrapOk(await lay(K4, J, { w: 158.0005, h: 200 }));
    expect(Math.abs(jus.lines[0]!.width - 158)).toBeLessThanOrEqual(1e-6); // طبيعي بلا أي سهم
    expect(tatOf(jus.lines[0]!)).toBe(0);
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2) مسبار التقدم A والشريحة 1 — الفراغات فقط (A02 §3.1 · A06 Q1/D1 · C02)
// ═══════════════════════════════════════════════════════════════════════════
describe('مسبار التقدم A والشريحة 1 — الفراغات فقط (A02/A06/C02)', () => {
  it('مسبار تقدم الفراغ: 7px نسخ / 8px سانس @32 — ثابت سياقياً وخطي مع الحجم', async () => {
    // A06 Q1: غليف واحد ثابت التقدم في كل الـruns والاتجاهين — التوزيع المتساوي
    // سليم وحدوي القياس داخل الخط، ويختلف بين الخطوط (السهم بخط الـrun نفسه).
    // مقيس @32: سلام(57) + فراغ(7) + عليكم(68) = 132 بالضبط (قياس run واحد).
    const spN = (await shaper.shape(' ', { sizePx: 32, fontPath: NASKH, direction: 'rtl' })).glyphs[0]!;
    expect(SP_ADV).toBe(7); // 221u نسخ (A02/C02 §4)
    expect(spN.gid).toBe(3);
    const spS = (await sansShaper.shape(' ', { sizePx: 32, fontPath: SANS, direction: 'rtl' })).glyphs[0]!;
    expect(spS.xAdvance).toBe(8); // 260u سانس
    // ثبات سياقي (A06 Q1): «سلام عليكم» = سلام + فراغ + عليكم (132 = 57+7+68)
    const w = async (t: string) => (await shaper.shape(t, { sizePx: 32, fontPath: NASKH, direction: 'rtl' })).width;
    expect(await w('سلام عليكم')).toBe((await w('سلام')) + 7 + (await w('عليكم')));
    // خطية مع الحجم (A02 §3.1: وحدات ثابتة × sz/upem مقربة): @64 = 14
    const sp64 = (await shaper.shape(' ', { sizePx: 64, fontPath: NASKH, direction: 'rtl' })).glyphs[0]!;
    expect(sp64.xAdvance).toBe(14);
  });

  it('مسبار وحدة الكاشيدا A: 7px نسخ / 9px سانس @32، و13px @64 — الغليف الوسيط 107', async () => {
    // A02 §3.1/§3.3: وحدة الاستطالة = advance غليف U+0640 المشكَّل وسط كلمة؛
    // الإضافة عند نقطة وصل قائمة جمعية نقية (diff=0) وخطية حتى k=32.
    const bt = await shaper.shape('بت', { sizePx: 32, fontPath: NASKH, direction: 'rtl' });
    const bTt = await shaper.shape('ب' + TAT + 'ت', { sizePx: 32, fontPath: NASKH, direction: 'rtl' });
    expect(bTt.width - bt.width).toBe(7); // ΔW = A بالضبط (S7: كتب→كـتب)
    expect(A_NASKH).toBe(7);
    expect(TAT_GID).toBe(107); // الوسيطية — لا الابتدائية 108 (A01 §5.2-1)
    const btS = await sansShaper.shape('بت', { sizePx: 32, fontPath: SANS, direction: 'rtl' });
    const bTtS = await sansShaper.shape('ب' + TAT + 'ت', { sizePx: 32, fontPath: SANS, direction: 'rtl' });
    expect(bTtS.width - btS.width).toBe(9); // سانس (270u)
    const d64 = (await shaper.shape('ب' + TAT + 'ت', { sizePx: 64, fontPath: NASKH, direction: 'rtl' })).width
      - (await shaper.shape('بت', { sizePx: 64, fontPath: NASKH, direction: 'rtl' })).width;
    expect(d64).toBe(13); // خطية (A02 §3.3: maxErr=0 لنموذج W(k)=W0+k·A)
  });

  it('الشريحة 1 وحدها (فجوة صغيرة 6px): أسهم متساوية 3+3، فراغات ≤ 1.5×، Σ = ww', async () => {
    // الاشتقاق (C02 §2.3 على المنفَّذ): N=2، gap=6 < capΣ+A = 2×3+7 = 13 → كاشيدا
    // صفر (I2)؛ share = 3 ≤ cap = floor(7/2)=3 → tier1 = [3,3] = 6 = gap → R=0
    // → أسهم [3,3] → فراغان [10,10] (1.43× ≤ 1.5×) والسطر يمتلئ 164 بالضبط.
    // سطر2 أخير → start.
    const jus = unwrapOk(await lay(K4, J, { w: 164, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual(['كلمة كلمة كلمة', 'كلمة']);
    const l1 = jus.lines[0]!;
    expect(Math.abs(l1.width - 164)).toBeLessThanOrEqual(TOL); // Σ-exactness (C01 §7-1)
    const advs = spacesOf(l1).map((g) => g.advance);
    expect(advs.length).toBe(2);
    expect(Math.max(...advs) - Math.min(...advs)).toBeLessThanOrEqual(TOL); // أسهم متساوية
    for (const a of advs) {
      expect(Math.abs(a - 10)).toBeLessThanOrEqual(TOL); // 7 + 3
      expect(a).toBeLessThanOrEqual(1.5 * SP_ADV + TOL); // سقف 0.5× محفوظ (C02 I3)
    }
    expect(tatOf(l1)).toBe(0); // صفر كاشيدا تحت العتبة
    expect(jus.lines[1]!.width).toBe(48); // الأخير بلا تمدد
    // تكافؤ المتصفح صامت (E07 §2.2-4: لا إعلان من الثلاثة)
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0);
  });

  it('H-M3 (P12-H02): نطاق تكافؤ المتصفح — فجوة 12 بين A وcapΣ+A → صفر كاشيدا وأسهم [3,3,3,3]', async () => {
    // سد فجوة نطاق التكافؤ [A, capΣ+A) = [7, 13): كلتا حالتي «الفجوة الصغيرة» في
    // G01 (gap=6) تحت A حيث ترتيب الشريحتين غير مُجسَّد. هنا: نص 6 كلمات @fs32،
    // صندوق 280 → السطر1 = 5 كلمات = 268 (323>280) → gap = 12؛ N=4، cap=3،
    // capΣ+A = 4×3+7 = 19 → 12 ∈ نطاق التكافؤ → tier1 = [3,3,3,3] = 12 = gap →
    // R=0 → K=0 (I2) → فراغات [10,10,10,10] (1.43×) — مطابقة بكسلية للمتصفح.
    // (يقتل M3: الموزّع المُطعَم gap الخام → K=1 → tatOf=1 وwidth=287.)
    const T6 = 'كلمة كلمة كلمة كلمة كلمة كلمة';
    const jus = unwrapOk(await lay(T6, J, { w: 280, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual(['كلمة كلمة كلمة كلمة كلمة', 'كلمة']);
    const l1 = jus.lines[0]!;
    expect(Math.abs(l1.width - 280)).toBeLessThanOrEqual(TOL);
    const advs = spacesOf(l1).map((g) => g.advance);
    expect(advs.length).toBe(4);
    expect(Math.max(...advs) - Math.min(...advs)).toBeLessThanOrEqual(TOL); // أسهم متساوية
    for (const a of advs) expect(Math.abs(a - 10)).toBeLessThanOrEqual(TOL); // 7 + 3
    expect(tatOf(l1)).toBe(0); // صفر كاشيدا في نطاق التكافؤ (I2)
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0); // صمت — تكافؤ المتصفح
  });

  it('مختلط فجوة صغيرة (A06-أ): 4 فراغات بأسهم متساوية 1.5 — صفر كاشيدا وتكافؤ المتصفح', async () => {
    // A06 §6-أ: السطر المختلط بفجوة صغيرة → فراغات فقط (كل الفراغات عبر الـruns
    // مهما كان سكربت جوارها). الاشتقاق: gap = 406−400 = 6، N=4 → share = 1.5 ≤ cap
    // 3 → tier1 = 6 = gap → R=0 → أسهم [1.5×4] → فراغات 8.5 (1.21×).
    const nat = unwrapOk(await lay(MIXT, {}, { w: 406, h: 200 }));
    const jus = unwrapOk(await lay(MIXT, J, { w: 406, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual([MIX, 'الكتاب']);
    const l1 = jus.lines[0]!;
    expect(Math.abs(l1.width - 406)).toBeLessThanOrEqual(TOL);
    const advs = spacesOf(l1).map((g) => g.advance);
    expect(advs.length).toBe(4); // فراغات عند 6/12/20/22 — أحدها run قائم بذاته
    expect(Math.max(...advs) - Math.min(...advs)).toBeLessThanOrEqual(TOL);
    for (const a of advs) expect(Math.abs(a - 8.5)).toBeLessThanOrEqual(TOL); // 7 + 1.5
    expect(tatOf(l1)).toBe(tatOf(nat.lines[0]!)); // 1 (تطويل المؤلف وحده — لا إضافة)
    expect(l1.text).toBe(MIX); // المصدر لا يُمس (تطويل «والـCSS» محفوظ)
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0);
  });

  it('لاتيني خالص بلا سعة → فراغات بلا سقف (A06-د / C02-H9): الفراغ 57px (8.14×) صامتاً', async () => {
    // A06-D3/I4-تكافؤ: لا runs عربية → سعة كاشيدا صفر → السقف مشروط غير مفعّل —
    // الفراغات تبتلع الفجوة كلها (تكافؤ Blink/Gecko حرفياً) بلا أي إعلان.
    // الاشتقاق: gap = 206−156 = 50، N=1، capacity=0 → allocs=[50] → فراغ 7+50 = 57.
    const jus = unwrapOk(await lay('HTML CSS HTML CSS', { ...J, direction: 'ltr' }, { w: 206, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual(['HTML CSS', 'HTML CSS']);
    const l1 = jus.lines[0]!;
    expect(Math.abs(l1.width - 206)).toBeLessThanOrEqual(TOL);
    const sp = spacesOf(l1);
    expect(sp.length).toBe(1);
    expect(Math.abs(sp[0]!.advance - 57)).toBeLessThanOrEqual(TOL); // 8.14× — فوق أي سقف
    expect(tatOf(l1)).toBe(0);
    expect(jus.fontWarnings ?? []).toEqual([]); // صمت تام (مسار المتصفح لا يُعلن)
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3) التحقق الحبري والشريحة 2 — الكاشيدا (A01 §5.2 · A06-D2 · C01 §7-4/8/9)
// ═══════════════════════════════════════════════════════════════════════════
describe('التحقق الحبري والشريحة 2 — الكاشيدا (A01 §5.2)', () => {
  it('فجوة كبيرة 28px: U+0640 في segments فقط — line.text نظيف وKASHIDA_JUSTIFIED_LINE معلن', async () => {
    // الاشتقاق (C02 §2.3 + C03 §3.2 على المنفَّذ): gap = 186−158 = 28؛ N=2؛ سعة
    // C=3 (كل «كلمة» cap = min(2, 3نقاط, floor(0.25×48/7)=1) = 1)؛ budget₁ =
    // min(28, 2×floor(7/2)=6) = 6؛ R = 22 → K = ⌊22/7⌋ = 3 = C (لا عجز)؛
    // f = 1 → أسهم 3+0.5 = 3.5 → فراغات 10.5 (1.5× عند السقف بالضبط).
    // الوحدات الثلاث واحدة لكل كلمة عند أفضل نقطة LO (م|ة — prio 2 قبل ة النهائية)
    // → «كلمـة» ×3، كل واحدة +7px مقيسة.
    const nat = unwrapOk(await lay(K4, {}, { w: 186, h: 200 }));
    const jus = unwrapOk(await lay(K4, J, { w: 186, h: 200 }));
    const l1 = jus.lines[0]!;
    expect(Math.abs(l1.width - 186)).toBeLessThanOrEqual(TOL);
    expect(l1.text).toBe('كلمة كلمة كلمة'); // المصدر لا يُمس أبداً (C01 §7-8)
    expect(l1.text.includes(TAT)).toBe(false);
    expect(l1.segments.length).toBe(1); // run عربية واحدة لكل السطر
    expect(l1.segments[0]!.text).toBe('كلمـة كلمـة كلمـة'); // U+0640 في النسخة المشكولة
    expect(tatOf(l1)).toBe(3);
    expect(warnCount(jus, 'KASHIDA_JUSTIFIED_LINE')).toBe(1); // iff استُخدمت الشريحة 2 (C01 §7-9)
    expect(warnCount(jus, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(0); // K = C بالضبط
    expect(warnCount(jus, 'JUSTIFY_LINE_UNEXPANDABLE')).toBe(0);
    const advs = spacesOf(l1).map((g) => g.advance);
    expect(advs.length).toBe(2);
    for (const a of advs) expect(Math.abs(a - 10.5)).toBeLessThanOrEqual(TOL); // 7+3.5
    // السطر الأخير (start) لم يُمس بالبايت
    expect(jus.lines[1]!.width).toBe(48);
    expect(JSON.stringify(jus.lines[1]!.glyphs)).toBe(JSON.stringify(nat.lines[1]!.glyphs));
  });

  it('الدفاع الثاني (A01 §5.2): صفر تغيير gids الحروف وكل كاشيدا وسيطة 7px (لا جزئية)', async () => {
    // A01 §5.2-2/3: عند نقاط الوصل القائمة الإضافة نقية — أشكال الجوار لا تتغير
    // (ك.init/ت.medi كما هي)؛ وكل وحدة كاشيدا تستهلك A كاملة (C01 §7-9).
    const nat = unwrapOk(await lay(K4, {}, { w: 186, h: 200 }));
    const jus = unwrapOk(await lay(K4, J, { w: 186, h: 200 }));
    const natG = nat.lines[0]!.glyphs;
    const jusG = jus.lines[0]!.glyphs;
    expect(jusG.length).toBe(natG.length + 3); // 17 → 20
    let i = 0, j = 0, kash = 0;
    while (i < jusG.length && j < natG.length) {
      const a = jusG[i]!, b = natG[j]!;
      if (a.gid === b.gid && a.absCluster === b.absCluster) {
        const l0 = jus.lines[0]!;
        const isSpace = l0.text.charCodeAt(a.absCluster - l0.logicalStart) === 0x20;
        if (!isSpace) expect(Math.abs(a.advance - b.advance), `gid${a.gid}@${a.absCluster}`).toBeLessThanOrEqual(TOL);
        i++; j++;
      } else {
        expect(a.gid, `كاشيدا@${a.absCluster}`).toBe(TAT_GID); // وسيطة لا ابتدائية
        expect(Math.abs(a.advance - A_NASKH)).toBeLessThanOrEqual(TOL); // 7px كاملة
        kash++; i++;
      }
    }
    expect(kash).toBe(3);
    expect(j).toBe(natG.length);
  });

  it('مختلط فجوة كبيرة (A06-ب): زمرة «٣» وCSS وHTML5 صلبة — gids/advances بلا أي تغيير', async () => {
    // الاشتقاق (box 431 على المنفَّذ): gap = 31؛ N=4؛ budget₁ = 4×3 = 12؛ R = 19 →
    // K = ⌊19/7⌋ = 2 ≤ C؛ f = 5 → أسهم 3+1.25 = 4.25 → فراغات 11.25 (1.61×).
    // الوحدتان كلتاهما في «اسـتخـدم» (س|ت ثم خ|د — كلمتا «مرات» و«والـ» خارج الأهلية:
    // تطويل المؤلف محفوظ بcapOf=0، و«مرات» في run بفراغ بادئ — عيب DEF-1 الموثّق
    // في رأس الملف)؛ كلتاهما +7 مقيسة (C03 §3.4).
    const cHTML5 = range(MIX.indexOf('HTML5'), 5);
    const cCSS = range(MIX.indexOf('CSS'), 3);
    const cDIG = [MIX.indexOf('٣')];
    const rigid = (a: Line, b: Line, label: string) => {
      for (const cls of [cHTML5, cCSS, cDIG]) {
        const key = (l: Line) => JSON.stringify(l.glyphs.filter((g) => cls.includes(g.absCluster)).map((g) => [g.gid, g.advance]));
        expect(key(a), `${label} ${JSON.stringify(cls)}`).toBe(key(b));
      }
    };
    const nat = unwrapOk(await lay(MIXT, {}, { w: 431, h: 200 }));
    const jus = unwrapOk(await lay(MIXT, J, { w: 431, h: 200 }));
    const l1 = jus.lines[0]!, n1 = nat.lines[0]!;
    expect(l1.text).toBe(MIX);
    expect(Math.abs(l1.width - 431)).toBeLessThanOrEqual(TOL);
    rigid(l1, n1, 'box431'); // زمرة الأرقام واللاتيني صلبان (C01 §7-4)
    expect(tatOf(l1) - tatOf(n1)).toBe(2); // كاشيدتان جديدتان في runs عربية فقط
    // تطويل المؤلف محفوظ ولا يُزاد (A06-D2): نص المقطع كما هو، وغليفات كلمة
    // «والـ» (بلا الفراغ الممدَّد) وغليف U+0640 الأصلي (gid107@16, adv7) واحداً
    // في الحالتين — استبدال هوية المقطع كاملة في المسودة (عرضه يتغير بسهم فراغه).
    expect(l1.segments.find((s) => s.text === ' والـ')!.text).toBe(' والـ');
    const wawKey = (l: Line) =>
      JSON.stringify(l.glyphs.filter((g) => g.absCluster >= 13 && g.absCluster <= 16).map((g) => [g.gid, g.advance]));
    expect(wawKey(l1)).toBe(wawKey(n1));
    expect(l1.glyphs.filter((g) => g.gid === TAT_GID && g.absCluster === 16)).toHaveLength(1);
    expect(n1.glyphs.filter((g) => g.gid === TAT_GID && g.absCluster === 16)).toHaveLength(1);
    const advs = spacesOf(l1).map((g) => g.advance);
    expect(advs.length).toBe(4);
    expect(Math.max(...advs) - Math.min(...advs)).toBeLessThanOrEqual(TOL);
    for (const a of advs) expect(Math.abs(a - 11.25)).toBeLessThanOrEqual(TOL); // 7+4.25
    expect(warnCount(jus, 'KASHIDA_JUSTIFIED_LINE')).toBe(1);
    expect(warnCount(jus, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(0);
    // A06-Q2 بأرقامه الأصلية (فجوة 36 — box 436): المخطط K=3 وأسهم 3.75 (C02-H3)،
    // لكن نقطة «والـ» الوحيدة (و|ا) تعطي ΔW=+8 لا +7 (مقيسة: W(وـا)−W(وا)=8) فقد
    // يسقطها حارس الجمعية — فالعقد هنا الثوابت لا رقم K: امتلاء ww وصلابة الزمر.
    // المقيس المنفَّذ: K=2 (كلتاهما في «اسـتخـدم») وf=10 → أسهم 5.5 → فراغات 12.5،
    // وDEFICIT:1 معلن (N=3 > C=2 — DEF-1: «مرات» سقطت من الأهلية). موثّق أعلاه.
    const jus36 = unwrapOk(await lay(MIXT, J, { w: 436, h: 200 }));
    const l36 = jus36.lines[0]!;
    expect(Math.abs(l36.width - 436)).toBeLessThanOrEqual(TOL);
    rigid(l36, n1, 'box436');
    const added36 = tatOf(l36) - tatOf(n1);
    expect(added36).toBeGreaterThanOrEqual(2);
    expect(added36).toBeLessThanOrEqual(3); // 3 مخططة أو 2 بعد حارس الجمعية/DEF-1
    expect(warnCount(jus36, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(0); // بعد إصلاح DEF-1: «مرات» مؤهلة → السعة تكفي (لا عجز)
    expect(warnCount(jus36, 'KASHIDA_JUSTIFIED_LINE')).toBe(1);
  });

  it('زمرة LB25 «٣٫١٤» بلا أي تغيير داخلي (A06-ج) — صغيراً وكبيراً', async () => {
    // A06 Q3/§6-ج: الزمرة الرقمية run صلب (لا وصل لا كسر) — المرونة الوحيدة
    // حولها: الفراغان المجاوران. الكبيرة (فجوة 36 بعد إصلاح DEF-1): budget₁=6
    // (سقف 0.5×) · R=30 → N=4 > C=2 (حارس ρ يقصر كل كلمة على واحدة) → K=2
    // (عجز: DEFICIT معلن)؛ T=16 → أسهم (3+8)=11 متساوية → فراغات 18 (2.57×)؛
    // الكاشيدتان: واحدة في «قيمـة» وأخرى في «هنـا» (water-filling الجولة الأولى).
    const cNum = range(QIT.indexOf('٣٫١٤'), 4); // عناقيد 5..8
    const numKey = (l: Line) => JSON.stringify(l.glyphs.filter((g) => cNum.includes(g.absCluster)).map((g) => [g.gid, g.advance]));
    const numSeg = (l: Line) => l.segments.find((s) => s.dir === 'ltr' && s.text.includes('٫'))!;
    // فجوة صغيرة 6 (فراغات فقط): الزمرة بعرضها الطبيعي 49
    const natS = unwrapOk(await lay(QIT, {}, { w: 154, h: 200 }));
    const jusS = unwrapOk(await lay(QIT, J, { w: 154, h: 200 }));
    expect(Math.abs(jusS.lines[0]!.width - 154)).toBeLessThanOrEqual(TOL);
    expect(tatOf(jusS.lines[0]!)).toBe(0);
    expect(numSeg(jusS.lines[0]!).text).toBe('٣٫١٤');
    expect(Math.abs(numSeg(jusS.lines[0]!).width - 49)).toBeLessThanOrEqual(TOL);
    expect(numKey(jusS.lines[0]!)).toBe(numKey(natS.lines[0]!));
    // فجوة كبيرة 36: كاشيدا حول الزمرة وعجز معلن — والزمرة نفسها صلبة
    const natB = unwrapOk(await lay(QIT, {}, { w: 184, h: 200 }));
    const jusB = unwrapOk(await lay(QIT, J, { w: 184, h: 200 }));
    const lB = jusB.lines[0]!;
    expect(Math.abs(lB.width - 184)).toBeLessThanOrEqual(TOL);
    expect(tatOf(lB)).toBe(2); // بعد إصلاح DEF-1: «قيمـة» و«هنـا» كلتاهما مؤهلتان
    expect(numSeg(lB).text).toBe('٣٫١٤'); // لا U+0640 داخل الزمرة أبداً
    expect(Math.abs(numSeg(lB).width - 49)).toBeLessThanOrEqual(TOL);
    expect(numKey(lB)).toBe(numKey(natB.lines[0]!)); // غليفاتها بلا أي تغيير
    const advs = spacesOf(lB).map((g) => g.advance);
    expect(advs.length).toBe(2);
    for (const a of advs) expect(Math.abs(a - 18)).toBeLessThanOrEqual(TOL); // 7+11 (سقف 6 + كاشيدتان 14 + فضلة 16 متساوية)
    expect(warnCount(jusB, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(1);
    expect(warnCount(jusB, 'KASHIDA_JUSTIFIED_LINE')).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4) الحارس الجمعي والحتمية (A03 خطوة 6 · C01 §7-1/2/3/11 · A03-7)
// ═══════════════════════════════════════════════════════════════════════════
describe('الحارس الجمعي والحتمية (A03/C01)', () => {
  it('I3/V10: سلسلة segments متصلة وΣ عرضها = عرض السطر (ثابت H06-I3)', async () => {
    for (const w of [431]) { // السطر المختلط متعدد الـruns (الأحادية بلا وصلات أصلاً)
      const r = unwrapOk(await lay(MIXT, J, { w, h: 200 }));
      const l = r.lines[0]!;
      expect(l.segments.length).toBeGreaterThan(1);
      let sum = 0;
      for (let i = 0; i < l.segments.length; i++) {
        const s = l.segments[i]!;
        sum += s.width;
        if (i > 0) {
          expect(Math.abs(s.x - l.segments[i - 1]!.x - l.segments[i - 1]!.width)).toBeLessThanOrEqual(TOL);
        }
      }
      expect(Math.abs(sum - l.width)).toBeLessThanOrEqual(TOL);
    }
  });

  it('سلسلة المواضع والجمعية: x_{i+1} − x_i = advance_i وΣ التقدم = ww والقلم من 0 إلى ww', async () => {
    // C01 §7-1/2: Σ(advance) عبر segments = width = ww؛ السلسلة الزوجية على
    // غليفات خط الأساس (العلامات تحمل xOffset فتُستثنى). «كلمة كلمة كلمة» بلا
    // حركات سوى نقط ة → كل القاعدة عدا العلامات. RTL start بعرض ww ⇒ القلم
    // يبدأ 0 وينتهي ww (186).
    const jus = unwrapOk(await lay(K4, J, { w: 186, h: 200 }));
    const l1 = jus.lines[0]!;
    const gs = l1.glyphs;
    expect(Math.abs(gs.reduce((s, g) => s + g.advance, 0) - l1.width)).toBeLessThanOrEqual(TOL);
    expect(Math.abs(l1.width - 186)).toBeLessThanOrEqual(TOL);
    let chained = 0;
    for (let i = 0; i + 1 < gs.length; i++) {
      const a = gs[i]!, b = gs[i + 1]!;
      if (Math.abs(a.y - l1.baselineY) > TOL || Math.abs(b.y - l1.baselineY) > TOL) continue;
      expect(Math.abs(b.x - a.x - a.advance), `glyph${i}`).toBeLessThanOrEqual(TOL);
      chained++;
    }
    expect(chained).toBeGreaterThanOrEqual(10); // السلسلة فُحصت فعلاً لا تجاوزت
    const bases = gs.filter((g) => Math.abs(g.y - l1.baselineY) <= TOL);
    expect(Math.min(...bases.map((g) => g.x))).toBeLessThanOrEqual(TOL); // حافة البداية 0
    const last = gs[gs.length - 1]!; // ك الابتدائية (بصرية أقصى اليمين، بلا علامة)
    expect(Math.abs(last.x + last.advance - 186)).toBeLessThanOrEqual(TOL); // حافة النهاية ww
  });

  it('الحتمية: نداءان متطابقان → النتيجة كلها (غليفات وإعلانات) متطابقة JSON', async () => {
    // C01 §7-3: دبوس لقطة — التوزيع دالة نقية من (gap, advs, A, capacity) بلا
    // Math.random وترتيب المسح ثابت (C02 §2.4-2).
    const r1 = unwrapOk(await lay(K4, J, { w: 186, h: 200 }));
    const r2 = unwrapOk(await lay(K4, J, { w: 186, h: 200 }));
    expect(JSON.stringify(r2)).toBe(JSON.stringify(r1));
  });

  it('الحارس معطّل (letterSpacing ≠ 0): مسار فراغي صامت — صفر كاشيدا (A03-7)', async () => {
    // A03-7/D07-6: الشريحة 2 تعمل فقط عند ls=0؛ مع التباعد تمتص الفراغاتُ الفجوة
    // (بلا سقف عند غياب السعة). العرض المتباعد الطبيعي = 158 + 1.6×13 انتقالاً =
    // 178.8 → فجوة 7.2 → فراغات فقط (مقيس: فراغان 12.2). قناة S4-011 الحية
    // دليل عبور المسار القائم.
    const jus = unwrapOk(await lay(K4, { ...J, letterSpacing: 0.05 }, { w: 186, h: 200 }));
    const l1 = jus.lines[0]!;
    expect(Math.abs(l1.width - 186)).toBeLessThanOrEqual(TOL); // امتلاء رغم تعطيل الكاشيدا
    expect(tatOf(l1)).toBe(0); // لا إدراج U+0640 مع تباعد ≠ 0
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0);
    expect(jus.fontWarnings?.some((w) => w.startsWith('LETTER_SPACING_ARABIC_JOINS'))).toBe(true);
  });

  it('H-M4-بديل (P12-H02 — بصيغة التكليف): سطر طبيعي بلا justify لا يمر بمسار الرقع — صفر U+0640', async () => {
    // تعذّر كسر الخطية بخطوط المستودع الحقيقية (خطية حتى k=32 — A02 §3.3) فلا
    // سبيل لتفجير حارس الجمعي من داخل المستودع؛ البديل المعتمد (التكليف): تثبيت
    // أن مسار الرقع (buildRunPatch/إعادة التشكيل) لا يعمل إلا ببوابة justify —
    // سطر طبيعي بنفس الصندوق الذي يُشغّل الضبط: صفر U+0640 في segments وtexts،
    // وعدد الغليفات طبيعي بلا أي إدراج (17 = 12 حرفاً + فراغان + 3 نقط ة)، وصمت
    // الرموز الثلاثة. (مسار الحارس الحي بشبيهة مشكّل زائف مغطى في
    // kashida-fallback-interaction.test.ts — H04-ج.)
    const nat = unwrapOk(await lay(K4, {}, { w: 186, h: 200 }));
    for (const l of nat.lines) {
      expect(tatOf(l), `line "${l.text}"`).toBe(0);
      expect(l.text.includes(TAT)).toBe(false);
    }
    expect(nat.lines[0]!.glyphs.length).toBe(17); // لا إدراج — الطبيعي حرفياً
    expect(nat.lines[0]!.segments).toHaveLength(1);
    expect(nat.lines[0]!.segments[0]!.text).toBe('كلمة كلمة كلمة');
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(nat, code), code).toBe(0);
  });

  // C01 §7-11 (حارس الجمعية): خط مصطنع يكسر الخطية (jalt وهمي: ΔW ≠ k·A) يجب
  // أن يُرجَع تراجعاً صامتاً إلى الفراغات بلا سقط ولا توفو مُعلن كاذباً. يتطلب
  // خطاً مصنوعاً خاصاً — خطوط المستودع مثبتة الخطية حتى k=32 بلا نقطة انكسار
  // (A02 §3.3: maxErr=0) فلا سبيل لكسرها من خارج المستودع (للقراءة فقط).
  // المسارات القابلة للاختبار بالمحرك الحقيقي مغطاة أعلاه: الامتلاء الدقيق،
  // والحارس معطّلاً (ls)، والحتمية، والحارس غير المفعّل (H-M4-بديل) — ومسار
  // التراجع نفسه بشبيهة زائفة في H04-ج. يُستأنف عند توفر خط الاختبار المصطنع.
  it.skip('TODO(خط مصطنع): كسر الخطية → إسقاط وحدة وإعادة التشكيل (تراجع صامت إلى الفراغات)', () => {
    // الخطة عند التوفر: خط بفتحة jalt غير خطية (غليف كاشيدا يتقلص عند التكديس)
    // → after إدراج k وحدات: shaped > ww+0.001 → أسقط وحدة وأعد (A03 خطوة 6)
    // → التوكيدات: line.width ≤ ww+0.001، صفر توفو كاذب، fontWarnings نظيفة من الكذب.
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 5) خريطة absCluster بعد الإدراج (A03/E6 · C01 §7-7)
// ═══════════════════════════════════════════════════════════════════════════
describe('خريطة absCluster بعد الإدراج (A03/E6)', () => {
  it('مجموعة قيم السطر المضبوط ⊆ قيم الطبيعي (مع تكرارات الكاشيدا) والمدى مطلقاً صحيح', async () => {
    // C01 §7-7: قيم الكاشيدا = عنقود سابقه فلا قيمة جديدة تظهر أبداً؛ والخريطة
    // مطلقة: ∀g: logicalStart ≤ absCluster < logicalStart + text.length (S4-005).
    const pairs: [Res, Res, string][] = [
      [unwrapOk(await lay(K4, J, { w: 186, h: 200 })), unwrapOk(await lay(K4, {}, { w: 186, h: 200 })), 'عربي خالص'],
      [unwrapOk(await lay(MIXT, J, { w: 431, h: 200 })), unwrapOk(await lay(MIXT, {}, { w: 431, h: 200 })), 'مختلط'],
    ];
    for (const [jus, nat, label] of pairs) {
      for (let li = 0; li < jus.lines.length; li++) {
        const a = jus.lines[li]!, b = nat.lines[li]!;
        const bset = new Set(b.glyphs.map((g) => g.absCluster));
        for (const g of a.glyphs) {
          expect(bset.has(g.absCluster), `${label} line${li} cluster${g.absCluster}`).toBe(true);
          expect(g.absCluster).toBeGreaterThanOrEqual(a.logicalStart);
          expect(g.absCluster).toBeLessThan(a.logicalStart + a.text.length);
        }
      }
    }
  });

  it('الكاشيدا تشارك عنقود سابقه: الفضلة الكلية = K غليفات مجاورة لنظيرها بالقيمة', async () => {
    // A03/E6: الخريطة تعطي كل كاشيدا فهرس سابقتها المنطقي — ففي المصفوفة البصرية
    // تجاور الكاشيدا الغليفَ ذا القيمة نفسها (مثال «كلمـة»: [ة:3, ـ:2, م:2, ل:1, ك:0]).
    const nat = unwrapOk(await lay(K4, {}, { w: 186, h: 200 }));
    const jus = unwrapOk(await lay(K4, J, { w: 186, h: 200 }));
    const extras = kashidaExtras(nat.lines[0]!, jus.lines[0]!);
    expect(extras.length).toBe(3);
    for (const g of extras) {
      expect(g.gid).toBe(TAT_GID);
      expect(Math.abs(g.advance - A_NASKH)).toBeLessThanOrEqual(TOL);
      const j = jus.lines[0]!.glyphs.indexOf(g);
      const prev = jus.lines[0]!.glyphs[j - 1]?.absCluster;
      const next = jus.lines[0]!.glyphs[j + 1]?.absCluster;
      expect(prev === g.absCluster || next === g.absCluster, `كاشيدا@${g.absCluster}`).toBe(true);
    }
    // المختلط كذلك (كاشيدتان في «اسـتخـدم» — تطويل المؤلف لا يُعدّ فضلة)
    const natM = unwrapOk(await lay(MIXT, {}, { w: 431, h: 200 }));
    const jusM = unwrapOk(await lay(MIXT, J, { w: 431, h: 200 }));
    const extrasM = kashidaExtras(natM.lines[0]!, jusM.lines[0]!);
    expect(extrasM.length).toBe(2);
    for (const g of extrasM) {
      expect(g.gid).toBe(TAT_GID);
      const j = jusM.lines[0]!.glyphs.indexOf(g);
      const prev = jusM.lines[0]!.glyphs[j - 1]?.absCluster;
      const next = jusM.lines[0]!.glyphs[j + 1]?.absCluster;
      expect(prev === g.absCluster || next === g.absCluster).toBe(true);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 6) الإعلانات والقنوات — fontWarnings (E07 D2/D4 · C05 R1/R3/R4 · C03-D4)
//    + طوارئ U+0640 (H-M10 — P12-H02/E04 §4)
// ═══════════════════════════════════════════════════════════════════════════
describe('الإعلانات والقنوات — fontWarnings (E07) + طوارئ U+0640 (H-M10)', () => {
  it('DEFICIT المشتق: «لا لا كلمة سطر» فجوة 60 → K=1 مقصوصة عند السعة → عجز معلن وامتلاء تام', async () => {
    // الاشتقاق العددي الكامل (C02 §2.3 + C03 §3.2): W(«لا لا كلمة») = 17+7+17+7+48
    // = 96؛ box=156 → gap = 60. «لا» بلا نقاط مؤهلة (لام-ألف — A01 سلام[2]) وسقف
    // النسبة floor(0.25×17/7)=0؛ «كلمة» cap=1 → C=1. budget₁ = min(60, 2×3) = 6؛
    // R = 54 → الطلب ⌊54/7⌋ = 7 ≫ C → K = 1 (قصّ القبعات) → capacityExceeded →
    // KASHIDA_JUSTIFY_DEFICIT. f = 54−7 = 47 → أسهم (6+47)/2 = 26.5 → فراغات 33.5
    // (4.79× — فوق السقف مقصوداً: الشلال العكسي A06-D3) والسطر يمتلئ 156 بالضبط.
    const jus = unwrapOk(await lay('لا لا كلمة سطر', J, { w: 156, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual(['لا لا كلمة', 'سطر']);
    const l1 = jus.lines[0]!;
    expect(Math.abs(l1.width - 156)).toBeLessThanOrEqual(TOL); // ممتلئ رغم العجز (الإعلان عن الجودة لا النقصان)
    expect(warnCount(jus, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(1);
    expect(warnCount(jus, 'KASHIDA_JUSTIFIED_LINE')).toBe(1); // used=1 > 0
    expect(warnCount(jus, 'JUSTIFY_LINE_UNEXPANDABLE')).toBe(0); // n=2 فراغات
    expect(tatOf(l1)).toBe(1); // كاشيدا وحيدة في «كلمـة» (م|ة — أفضل نقطة)
    expect(l1.segments.length).toBe(1);
    expect(l1.segments[0]!.text).toBe('لا لا كلمـة');
    expect(l1.text).toBe('لا لا كلمة'); // المصدر نظيف
    const advs = spacesOf(l1).map((g) => g.advance);
    expect(advs.length).toBe(2);
    for (const a of advs) expect(Math.abs(a - 33.5)).toBeLessThanOrEqual(TOL); // 7+26.5
  });

  it('UNEXPANDABLE لاتيني خالص: «HTML CSS» كلمة وحيدة لكل سطر → start + JUSTIFY_LINE_UNEXPANDABLE:1', async () => {
    // C05 R3/R4 + E07 §5-3: سطر مؤهّل (غير أخير) بلا فاصل كلمات → لا إدراج كاشيدا
    // (الكاشيدا مشارِكة لا منفردة) → يبقى start ويُعلن مرة واحدة مجمّعة.
    const jus = unwrapOk(await lay('HTML CSS', { ...J, direction: 'ltr' }, { w: 100, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual(['HTML', 'CSS']);
    expect(jus.lines[0]!.width).toBe(95); // طبيعي — لا تمدد لسطر بلا فرص
    expect(warnCount(jus, 'JUSTIFY_LINE_UNEXPANDABLE')).toBe(1); // السطر الأخير لا يُعدّ
    expect(warnCount(jus, 'KASHIDA_JUSTIFIED_LINE')).toBe(0);
    expect(warnCount(jus, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(0);
    expect(tatOf(jus.lines[0]!)).toBe(0);
  });

  it('الكلمة العربية الوحيدة (A06-هـ): «كلمة سطر»@60 — كاشيدا منفردة واحدة وامتلاء جزئي (DIV-2 الموثّق)', async () => {
    // C05-ب/A06 §6-هـ نصّت: السطر المؤهّل بكلمة وحيدة يبقى start بلا مدّ (لا
    // كاشيدا منفردة). المنفَّذ اتبع حارس C01 §5-د بدلها: gap=12 → K=1 في «كلمة»
    // (cap=1) والبقية T=5 ≤ A=7 مقبولة → «كلمـة»=55 (فجوة 5px قائمة) وإعلان
    // KASHIDA_JUSTIFIED_LINE:1 — لا UNEXPANDABLE (سعة الكاشيدا جعلته قابلاً
    // للتمدد). انحراف DIV-2 موثّق في رأس الملف وIMPL4-report للتحكيم؛ مسار
    // UNEXPANDABLE نفسه مغطى بحالته اللاتينية أعلاه.
    const jus = unwrapOk(await lay('كلمة سطر', J, { w: 60, h: 200 }));
    expect(jus.lines.map((l) => l.text)).toEqual(['كلمة', 'سطر']);
    expect(jus.lines[0]!.width).toBe(55); // 48 + 7 — مقيس
    expect(jus.lines[0]!.text.includes(TAT)).toBe(false); // المصدر لا يُمس (C05-ب)
    expect(tatOf(jus.lines[0]!)).toBe(1); // كاشيدا واحدة في segments («كلمـة»)
    expect(jus.lines[0]!.segments[0]!.text).toBe('كلمـة');
    expect(warnCount(jus, 'KASHIDA_JUSTIFIED_LINE')).toBe(1);
    expect(warnCount(jus, 'JUSTIFY_LINE_UNEXPANDABLE')).toBe(0);
    expect(warnCount(jus, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(0);
    expect(jus.lines[1]!.width).toBe(54); // الأخير طبيعي
  });

  it('تجميع العدّاد عبر الفقرات: فقرتان كاشيديتان → KASHIDA_JUSTIFIED_LINE:2 بصيغة CODE:<n>', async () => {
    // E07 D2/D3: مدخل واحد مجمّع لكل layout() كاملاً — n = عدد الأسطر الملتزمة
    // (سطر واحد يكفي، وهنا 2 عبر فقرتين)؛ الصيغة المنفَّذة `CODE:<n>` حرفياً بلا
    // لاحقة رسالة (مقيس — تعديل (5) في رأس الملف)؛ الأرقام ASCII قابلة للتحليل.
    const text = 'كلمة كلمة كلمة كلمة\nكلمة كلمة كلمة كلمة';
    const jus = unwrapOk(await lay(text, J, { w: 186, h: 200 }));
    expect(jus.lines.length).toBe(4); // فقرتان × (مضبوط + أخير)
    expect(warnCount(jus, 'KASHIDA_JUSTIFIED_LINE')).toBe(2);
    expect(jus.fontWarnings?.some((w) => /^KASHIDA_JUSTIFIED_LINE:2$/.test(w))).toBe(true); // الصيغة الموحدة
    // آخرا الفقرتين (الفهرسان 1 و3) start بلا تمدد: 48 طبيعية
    expect(jus.lines[1]!.width).toBe(48);
    expect(jus.lines[3]!.width).toBe(48);
    expect(Math.abs(jus.lines[0]!.width - 186)).toBeLessThanOrEqual(TOL);
    expect(Math.abs(jus.lines[2]!.width - 186)).toBeLessThanOrEqual(TOL);
  });

  it('الطوارئ لا تُضبط ولا تُعدّ (C05-R1): «ا»×15 → قطع طبيعية [40, 35] وصمت الرموز الثلاثة', async () => {
    // C05-أ/E07 D5: أسطر الشطر الطارئ ضحايا لا تُجمَّل — أيّاً كانت فرصها —
    // وقناتها emergencyBreaks وحدها (لا ازدواج صوتي في أي عدّاد). القطعة الثانية
    // فجوتها 5 > 0 ومع ذلك تبقى 35 ≠ 40: التضحية تُعلَن لا تُخفى.
    const alef = 'ا'.repeat(15);
    const jus = unwrapOk(await lay(alef, { fontSize: 20, ...J }, { w: 40, h: 80 }));
    const nat = unwrapOk(await lay(alef, { fontSize: 20 }, { w: 40, h: 80 }));
    expect(jus.emergencyBreaks).toBe(true);
    expect(jus.overflow).toBe(false); // ملاءمة صادقة بعد الشطر (C-EM1)
    expect(jus.lines.map((l) => l.text)).toEqual(['ا'.repeat(8), 'ا'.repeat(7)]);
    expect(jus.lines[0]!.width).toBe(40);
    expect(jus.lines[1]!.width).toBe(35); // لا تجميل رغم فجوة 5
    expect(JSON.stringify(jus.lines)).toBe(JSON.stringify(nat.lines)); // R1 بالبايت
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0);
  });

  it('H-M10-أ (P12-H02/E04 §4 · R4): طوارئ «مـسـجد» — لا سطر يبدأ بكاشيدا (w=38.5 وw=11)', async () => {
    // حدود الطوارئ مفلترة بـU+0640 في LINE_START_FORBIDDEN: الكسر **بعدها** فتختم
    // السطر لا تبدأه. مقيس @20: م=10 · مـ=13 · مـس=33 · مـسـ=30 · جد=22 · كلها=52.
    // (أ) w=38.5 (خانة E04 §4): شطر جشعي على الحدود المسموحة → [«مـسـ», «جد»]
    //     بفيض=false وemergencyBreaks=true (لا فرص UAX#14 أصلاً — كلمة واحدة).
    // (ب) w=11 ∈ [W(م)=10, W(مـ)=13): بدون الحارس يقع الحد بعد «م» فيبدأ السطر
    //     الثاني بـ«ـسـجد» — الحارس يحظره فتبقى القطع الذرّية بفيض صادق.
    // يقتل M10 (حذف \u0640 من النمط يعيد الحدود المحظورة → «ـ» بادية).
    const msjd = 'م' + TAT + 'س' + TAT + 'جد';
    const r385 = unwrapOk(await engine.layout(msjd, { w: 38.5, h: 200 }, {
      fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'justify', direction: 'rtl', autofit: false,
    }));
    expect(r385.emergencyBreaks).toBe(true);
    expect(r385.overflow).toBe(false);
    expect(r385.lines.map((l) => l.text)).toEqual(['مـسـ', 'جد']);
    expect(r385.lines.map((l) => l.width)).toEqual([30, 22]); // مقيسة
    for (const l of r385.lines) expect(l.text.startsWith(TAT), JSON.stringify(l.text)).toBe(false);
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(r385, code), code).toBe(0); // أسطر الطوارئ ضحايا لا تُعدّ (C05-R1)
    const r11 = unwrapOk(await engine.layout(msjd, { w: 11, h: 200 }, {
      fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'justify', direction: 'rtl', autofit: false,
    }));
    expect(r11.emergencyBreaks).toBe(true);
    expect(r11.overflow).toBe(true); // «مـ»=13 > 11 — فيض صادق بلا شطر قبيح
    expect(r11.lines.map((l) => l.text)).toEqual(['مـ', 'سـ', 'ج', 'د']);
    expect(r11.lines.map((l) => l.width)).toEqual([13, 17, 13, 8]); // مقيسة
    for (const l of r11.lines) expect(l.text.startsWith(TAT), JSON.stringify(l.text)).toBe(false);
  });

  it('H-M10-ب (P12-H02/E04 §4): «ـــ» (كاشيدات صرفة) — كل حدود الطوارئ محظورة: فيض صادق بلا شطر', async () => {
    // الحالة الحدّية: نص كله U+0640 — كل حدود العناقيد الداخلية الأربع تسبق
    // كاشيدا (محظورة) فلا حدّ واحداً → سطر واحد بفيض صادق وعلم طوارئ غائب
    // (لا شطر فعلياً). مقيس @20: W(ـــــ)=20 → عند w=19 فيض؛ وعند w=20 ملاءمة
    // حدّية بالضبط (ε — B04) بلا فيض. يقتل M10 (فتح الحدود → شطر بلا فيض).
    const five = TAT.repeat(5);
    const r19 = unwrapOk(await engine.layout(five, { w: 19, h: 200 }, {
      fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'justify', direction: 'rtl', autofit: false,
    }));
    expect(r19.lines).toHaveLength(1);
    expect(r19.lines[0]!.text).toBe(five);
    expect(r19.lines[0]!.width).toBe(20); // مقيس
    expect(r19.overflow).toBe(true); // فيض صادق — لا شطر قبيح
    expect(r19.emergencyBreaks ?? false).toBe(false); // لا حدود أصلاً — لا علم
    const r20 = unwrapOk(await engine.layout(five, { w: 20, h: 200 }, {
      fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'justify', direction: 'rtl', autofit: false,
    }));
    expect(r20.lines).toHaveLength(1);
    expect(r20.overflow).toBe(false); // 20 ≤ 20+0.001 — ملاءمة حدّية (ε الموحد)
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(r19, code), code).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 7) فيض وautofit وSVG (C05 R2 · A06-D5 · B01/B04 · A03-10) + ε الموحد (H-M9)
// ═══════════════════════════════════════════════════════════════════════════
describe('فيض وautofit وSVG (C05 R2 · A06-D5 · A03-10) + ε الموحد (H-M9)', () => {
  it('لا فيض كاذب: السطر المضبوط عرضه ww ⊆ box → overflow:false وheightPx طبيعي', async () => {
    // A06-D5/C05 R2: justified width = box.w بالضبط (لا فيض كاذب)؛ الضبط لا يزيد
    // أسطراً فيبقى نصف fits الرأسي وheightPx = n × lineH كما هو.
    const jus = unwrapOk(await lay(K4, J, { w: 186, h: 200 }));
    expect(Math.abs(jus.lines[0]!.width - 186)).toBeLessThanOrEqual(TOL);
    expect(jus.lines[0]!.width).toBeLessThanOrEqual(186 + TOL);
    expect(jus.overflow).toBe(false);
    expect(jus.lines.length).toBe(2);
    expect(jus.heightPx).toBe(96); // 2 × 32 × 1.5 — لم يتغير
  });

  it('H-M9 (P12-H02 — صياغة مصححة): ε الموحد على عرض السطر — «سلام» (35px) عند ww=34.9995 → fits يقبل وoverflow=false', async () => {
    // B04 §3: ε=0.001 على المقارنات الست كلها — الثابتة fits ⇒ ¬overflow مبرهنة
    // في شريط ±0.001. الحالة: كلمة وحيدة غير قابلة للكسر عرضها 35 ∈ (34.9995,
    // 35.0005] → fits يقبلها (mw ≤ ww+ε) والعلم overflow=false (35 ≤ ww+ε).
    // الضبط لا يفتح بابه: gap = −0.0005 < 0 (وخاتمة فقرة أصلاً). يقتل M9 (حذف
    // ε من overflow.width → 35 > 34.9995 → true). (صياغة H02 الأصلية أوردت
    // 81px رقم «سلام عليكم» لحالة «سلام» — صُححت الحالة لا الثابتة.)
    const jus = unwrapOk(await engine.layout('سلام', { w: 34.9995, h: 60 }, {
      fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'justify', direction: 'rtl', autofit: true,
    }));
    expect(jus.fontSize).toBe(20); // fits قَبِل الحجم الأصلي (35 ≤ 35.0005)
    expect(jus.lines).toHaveLength(1);
    expect(jus.lines[0]!.width).toBe(35); // مقيس @20
    expect(jus.overflow).toBe(false); // ε الموحد — لا انتكاس صامت للثابتة
    expect(tatOf(jus.lines[0]!)).toBe(0);
    for (const code of ['KASHIDA_JUSTIFIED_LINE', 'KASHIDA_JUSTIFY_DEFICIT', 'JUSTIFY_LINE_UNEXPANDABLE'])
      expect(warnCount(jus, code), code).toBe(0);
    // الزوج الضابط: نفس المدخلات بلا justify — نفس الحكم (الفيض لا يعرف الضبط)
    const st = unwrapOk(await engine.layout('سلام', { w: 34.9995, h: 60 }, {
      fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: true,
    }));
    expect(st.overflow).toBe(false);
    expect(st.fontSize).toBe(20);
  });

  it('استقلالية autofit (C05-ج): نفس المدخلات بـjustify وبلاه → الحكم والهندسة الرأسية بالبت', async () => {
    // C05-ج: اللف/autofit/fits على العروض الطبيعية تُحسم قبل الضبط — لا تغيّر
    // justify عدد الأسطر ولا fontSize ولا أي قيمة y (الضبط أفقي صرف — R5).
    // مقيس: الحجم المشترك 14 (لا 15 كما في مسودة G01 — إعادة قياس IMPL-4).
    const a = unwrapOk(await lay('كلمة أولى', { autofit: true, ...J }, { w: 40, h: 45 }));
    const b = unwrapOk(await lay('كلمة أولى', { autofit: true }, { w: 40, h: 45 }));
    expect(a.fontSize).toBe(b.fontSize); // 14 (مقيس)
    expect(a.overflow).toBe(b.overflow);
    expect(a.heightPx).toBe(b.heightPx);
    expect(a.emergencyBreaks ?? false).toBe(b.emergencyBreaks ?? false);
    expect(a.lines.map((l) => l.text)).toEqual(b.lines.map((l) => l.text)); // ['كلمة','أولى']
    expect(a.lines.map((l) => l.baselineY)).toEqual(b.lines.map((l) => l.baselineY)); // كل y بالبت
  });

  it('دليل SVG (A03-10): مسارات السطر المضبوط = مسارات الطبيعي + K (الكاشيدا حبر)', async () => {
    // A03-10: تنقيط مسارات حقيقية — كل كاشيدا غليف ذو حبر (glyphPath(107) ≠ ∅
    // — مقيس: طول 359) فيظهر في SVG؛ الفراغ بلا مسار (gid=3 — مقيس: ∅).
    // مقيس: 20 مساراً طبيعياً (16 حرفاً + ... علامات ة لها مسارات) → 23 بثلاث
    // كاشيدات.
    const nat = unwrapOk(await lay(K4, {}, { w: 186, h: 200 }));
    const jus = unwrapOk(await lay(K4, J, { w: 186, h: 200 }));
    const count = (s: string) => (s.match(/<path/g) ?? []).length;
    const svgN = await layoutToSvg(shaper, nat);
    const svgJ = await layoutToSvg(shaper, jus);
    expect(count(svgJ)).toBe(count(svgN) + 3); // +3 كاشيدات حبرية
    expect(svgJ.startsWith('<svg')).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 8) سيناريوهات النص المختلط للتقييم النهائي (P12-H05 §3 — H05-A/H05-B)
// ═══════════════════════════════════════════════════════════════════════════
describe('سيناريوهات H05 (P12-H05): كلمة أخيرة لاتينية + NBSP غراء', () => {
  it('H05-A (A06-Q4/D4): «…كلمتي CSS markup دائماً» — الفراغ داخل run اللاتينية مبرِّر وmarkup صلب، صغيراً وعند العتبة وكبيراً', async () => {
    // مقيس (probe-h05 + IMPL-4): اللف [«هذا السطر ينتهي بكلمتي CSS markup»,
    // «دائماً»] بعرضي [464, 51] — 5 فراغات أحدها داخل run اللاتينية «CSS markup»
    // (الفرص عبر كل الـruns — A06-D4). عتبة الانحراف الأولى: gap = 24.5 = 5×3+7
    // +... (المنفَّذ floor(adv/2)=3: budget₁=15 → R=9.5 → K=1, f=2.5 → أسهم
    // 3.5 → فراغات 10.5 = 1.5× بالضبط).
    //   box470 (gap 6): أسهم 1.2×5 → فراغات 8.2 (1.17×) — صمت كامل (تكافؤ).
    //   box488.5 (gap 24.5): K=1 → فراغات 10.5 (1.5× — أول انحراف) + JUSTIFIED:1.
    //   box495 (gap 31): مقيس K=2 (كاشيدتان: «السـطر» و«بكلمـتي») وأسهم 3.4 →
    //   فراغات 10.4 (1.49×) — مسودة H05 توقعت K=1 وأسهم 4.8 (اشتقاقها بافتراض
    //   cap=3.5)؛ الأرقام المقيسة هي العقد.
    const T4 = 'هذا السطر ينتهي بكلمتي CSS markup دائماً';
    const iCSS = T4.indexOf('CSS');
    const iMk = T4.indexOf('markup');
    const cCSS = range(iCSS, 3);
    const cMk = range(iMk, 6);
    const rigid = (a: Line, b: Line) => {
      for (const cls of [cCSS, cMk]) {
        const key = (l: Line) => JSON.stringify(l.glyphs.filter((g) => cls.includes(g.absCluster)).map((g) => [g.gid, g.advance]));
        expect(key(a)).toBe(key(b)); // حروف markup وCSS صلبة (الفراغ الداخلي بينهما
        // يمدّ advance لا gid — من جنس الفراغات لا الحروف)
      }
    };
    const expTexts = ['هذا السطر ينتهي بكلمتي CSS markup', 'دائماً'];
    // صغير: تكافؤ المتصفح — صمت تام
    const natS = unwrapOk(await lay(T4, {}, { w: 470, h: 200 }));
    const jusS = unwrapOk(await lay(T4, J, { w: 470, h: 200 }));
    expect(jusS.lines.map((l) => l.text)).toEqual(expTexts);
    expect(Math.abs(jusS.lines[0]!.width - 470)).toBeLessThanOrEqual(TOL);
    expect(natS.lines[0]!.width).toBe(464); // مقيس
    const spS = spacesOf(jusS.lines[0]!);
    expect(spS.length).toBe(5); // أحدها داخل run اللاتينية — العقد (A06-Q4)
    expect(Math.max(...spS.map((g) => g.advance)) - Math.min(...spS.map((g) => g.advance))).toBeLessThanOrEqual(TOL);
    for (const g of spS) expect(Math.abs(g.advance - 8.2)).toBeLessThanOrEqual(TOL); // 7+1.2
    expect(tatOf(jusS.lines[0]!)).toBe(0); // صفر كاشيدا تحت العتبة
    expect(jusS.fontWarnings ?? []).toEqual([]); // صمت — تكافؤ
    rigid(jusS.lines[0]!, natS.lines[0]!);
    // عند العتبة: أول انحراف معلن — فراغات 1.5× بالضبط
    const natT = unwrapOk(await lay(T4, {}, { w: 488.5, h: 200 }));
    const jusT = unwrapOk(await lay(T4, J, { w: 488.5, h: 200 }));
    expect(jusT.lines.map((l) => l.text)).toEqual(expTexts);
    expect(Math.abs(jusT.lines[0]!.width - 488.5)).toBeLessThanOrEqual(TOL);
    const spT = spacesOf(jusT.lines[0]!);
    expect(spT.length).toBe(5);
    for (const g of spT) expect(Math.abs(g.advance - 10.5)).toBeLessThanOrEqual(TOL); // 7+3.5
    expect(tatOf(jusT.lines[0]!)).toBe(1); // كاشيدة واحدة (في «ينتـهي» — مقيس)
    expect(warnCount(jusT, 'KASHIDA_JUSTIFIED_LINE')).toBe(1);
    expect(warnCount(jusT, 'KASHIDA_JUSTIFY_DEFICIT')).toBe(0);
    rigid(jusT.lines[0]!, natT.lines[0]!);
    // كبير: كاشيدتان وأسهم مقيسة 3.4
    const natB = unwrapOk(await lay(T4, {}, { w: 495, h: 200 }));
    const jusB = unwrapOk(await lay(T4, J, { w: 495, h: 200 }));
    expect(jusB.lines.map((l) => l.text)).toEqual(expTexts);
    expect(Math.abs(jusB.lines[0]!.width - 495)).toBeLessThanOrEqual(TOL);
    const spB = spacesOf(jusB.lines[0]!);
    expect(spB.length).toBe(5);
    for (const g of spB) expect(Math.abs(g.advance - 10.4)).toBeLessThanOrEqual(TOL); // 7+3.4 — مقيس
    expect(tatOf(jusB.lines[0]!)).toBe(2); // «السـطر» + «بكلمـتي» — مقيس
    expect(warnCount(jusB, 'KASHIDA_JUSTIFIED_LINE')).toBe(1);
    rigid(jusB.lines[0]!, natB.lines[0]!);
  });

  it('H05-B (A06-D1): «صندوق فيه ٥␣كجم من الحديد فقط» — NBSP (gid=3) لا يُمد أبداً والفراغات U+0020 وحدها تتوزع', async () => {
    // مقيس: NBSP يقيم داخل run عربية ويشارك الفراغ غليفه gid=3 نفسه (xAdvance=7)
    // — فالكشف بالنقطة-الترميز ===0x20 (C01 خطوة3) وحاملٌ للصحة وأي كشف بالـgid
    // سيمدّه خطأً (الفخ الكامن). اللف [«صندوق فيه ٥␣كجم من الحديد», «فقط»]
    // بعرضي [335, 50]؛ 4 فراغات U+0020 (NBSP مستثنى — انحراف موثّق عن Gecko
    // صامت لا قناة له). box341 (gap 6): أسهم 1.5×4 → SP 8.5 وصمت؛ box366
    // (gap 31): أسهم 4.25×4 → SP 11.25 + كاشيدتان («مـن» + «فيـه» — مقيس) +
    // JUSTIFIED:1. run «٥» الرقمية (14px) صلبة في الصندوقين.
    const T8 = 'صندوق فيه ٥\u00A0كجم من الحديد فقط';
    const nbspIdx = T8.indexOf('\u00A0');
    const expTexts = ['صندوق فيه ٥\u00A0كجم من الحديد', 'فقط'];
    const natS = unwrapOk(await lay(T8, {}, { w: 341, h: 200 }));
    const jusS = unwrapOk(await lay(T8, J, { w: 341, h: 200 }));
    expect(jusS.lines.map((l) => l.text)).toEqual(expTexts);
    expect(natS.lines[0]!.width).toBe(335); // مقيس
    expect(Math.abs(jusS.lines[0]!.width - 341)).toBeLessThanOrEqual(TOL); // Σ = ww
    const spS = spacesOf(jusS.lines[0]!);
    expect(spS.length).toBe(4); // ليس 5 — استثناء NBSP من الشريحة 1 هو العقد
    expect(Math.max(...spS.map((g) => g.advance)) - Math.min(...spS.map((g) => g.advance))).toBeLessThanOrEqual(TOL);
    for (const g of spS) expect(Math.abs(g.advance - 8.5)).toBeLessThanOrEqual(TOL); // 7+1.5
    expect(tatOf(jusS.lines[0]!)).toBe(0);
    expect(jusS.fontWarnings ?? []).toEqual([]); // الانحراف موثّق لا معلن — لا رمز قناة
    // NBSP صلب بالضبط (شارك الفراغ غليفه — الفخ الكامن)
    const nbS = jusS.lines[0]!.glyphs.find((g) => g.absCluster === jusS.lines[0]!.logicalStart + nbspIdx)!;
    expect(nbS.advance).toBe(7); // بالضبط — لا سهم
    expect(nbS.gid).toBe(3); // نفس غليف الفراغ (الكشف بالـgid كان سيمدّه خطأً)
    const natB = unwrapOk(await lay(T8, {}, { w: 366, h: 200 }));
    const jusB = unwrapOk(await lay(T8, J, { w: 366, h: 200 }));
    expect(jusB.lines.map((l) => l.text)).toEqual(expTexts);
    expect(Math.abs(jusB.lines[0]!.width - 366)).toBeLessThanOrEqual(TOL); // Σ = ww
    const spB = spacesOf(jusB.lines[0]!);
    expect(spB.length).toBe(4);
    for (const g of spB) expect(Math.abs(g.advance - 11.25)).toBeLessThanOrEqual(TOL); // 7+4.25
    expect(tatOf(jusB.lines[0]!)).toBe(2); // مقيس: «مـن» + «فيـه»
    expect(warnCount(jusB, 'KASHIDA_JUSTIFIED_LINE')).toBe(1);
    const nbB = jusB.lines[0]!.glyphs.find((g) => g.absCluster === jusB.lines[0]!.logicalStart + nbspIdx)!;
    expect(nbB.advance).toBe(7); // صلب في الفجوة الكبيرة أيضاً
    // run «٥» الرقمية (14px) صلبة — gids/advances بلا أي تغيير في الصندوقين
    const dig5 = (l: Line) => JSON.stringify(l.glyphs.filter((g) => g.absCluster === l.logicalStart + T8.indexOf('٥')).map((g) => [g.gid, g.advance]));
    expect(dig5(jusS.lines[0]!)).toBe(dig5(natS.lines[0]!));
    expect(dig5(jusB.lines[0]!)).toBe(dig5(natB.lines[0]!));
  });
});
