// أرضية القراءة في autofit — بطارية PHASE 13 · P13-G02 (IMPL-13b — الهبوط)
// ------------------------------------------------------------------------
// نطاق البطارية (MIN_READABLE_FONT_PX=10 — قرار E05 §1-ج الملزِم · C03 §3-أ/§7):
//  · الأرضية محترمة عبر المحرك الحقيقي: autofit عند الفشل يقف عند الحضيض
//    بالضبط (fits=false + overflow=true — عقد التكليف) — لا نزول تحت 10 أبداً.
//  · الحفاظ على min الأصلي إن أكبر (قرار E02 §3/E05 §1-ج المسند): الحقن
//    `minFontSize: Math.max(min, MIN_READABLE_FONT_PX)` (بدل 8 الصمّاء
//    zenithAgent.ts@P12) — **منفَّذ فعلاً على القناتين**: الوكيل zenithAgent.ts:379
//    والأنابيب runtime.ts:540 (مرآتا القرار أدناه §تصنيف مسندتان بالسطر) —
//    أرضية 14 تبقى 14 (max لا MIN_ فقط).
//  · فوق الأرضية والحد الفاصل: fs>10 يستقر بلا أعلام، وfs=10 الملائم بالضبط
//    لا يُشتعل له علم.
//  · إعلان الأرضية FLOOR_REACHED (قالب C05 §5-3) على القناتين — وحدةً:
//    المساعد التصنيفي النقي لم يُستخرج باسم (E02 §4/E03 §4-ج ضمّنا المنطق في
//    موقعَي النداء — المرآتان أدناه تنقلان القرار المُنفَّذ حرفياً)، والاختبارات
//    التكاملية (reviewQueue/job_events) تبقى بطاريتا agent/p23 (C05 §7).
//  · دبوس القيمة: MIN_READABLE_FONT_PX=10 (bubbleShape.ts:44 — هبط مع S1/CP0).
//
// سياسة الأرقام (قاعدة A07-2 — مقيس لا مخترع): كل رقم مقفل أدناه من المسبار
// الحي phase13-reports/probes/P13-G02.ts على المحرك الحقيقي @39bbe6a + إعادة
// قياس IMPL-13b (probes/P13-IMPL13b-floorcheck.ts) على الشجرة الجراحية نفسها
// (WASM · Naskh · box 150×100 · pad{4,4,4,4} — نمط bubble-fit zenithAgent):
// fs=10/أسطر=15/heightPx=240/inkBottomPx=245.030 عند الفشل — والقديم P12
// (min=8) ينزل إلى 8 (أسطر=12) — والحد الأدنى الصرف 300×15: fs=10·h=16.
// نمط البطارية: padding-geometry.test.ts (بناء المحرك داخل كل it عبر mk())؛
// الدقة: toBe للحس الصحيح/البت، toBeCloseTo(…, 3) للمشطوب عائماً.
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { MIN_READABLE_FONT_PX } from '@shared/typesetting/bubbleShape';
import { NASKH } from '../helpers/context';

// ── عينات المسبار P13-G02 (حرفياً — أرقامها المقيسة تقفل أدناه) ───────────────
// TEXT100: 101 كلمة / 495 محرفاً — استحالة ملاءمة في 150×100 عند كل حجم ≥10.
const TEXT100 =
  'قال المعلم لتلميذه ذات صباح إن الطريق إلى القمة طويل وشاق لكن من صبر وواصل السير بلا توقف وصل في النهاية إلى ما كان يحلم به منذ طفولته فلا تستعجل النتائج يا بني واعلم أن العلم نور يضيء درب صاحبه ويزيل عن قلبه ظلمة الجهل فاطلب العلم من المهد إلى اللحد واجتهد في كل يوم جديد تتعلم فيه شيئا لم تكن تعرفه من قبل وشارك ما تعلمته مع من حولك لأن العلم يزيد بالعطاء ولا ينقص أبدا مهما أنفقت منه وفي نهاية المطاف ستجد أن كل لحظة صبرتها وكل كلمة قرأتها كانت حجرا في بناء شخصيتك التي ستحملها معك طوال حياتك';
// LONG: عينة autofit القياسية في المستودع (line-metrics.test.ts:49 — 13 كلمة).
const LONG = 'هذا نص عربي طويل جداً لاختبار خاصية الملاءمة التلقائية داخل فقاعة حوار صغيرة';

// نمط bubble-fit الحالي حرفياً (zenithAgent.ts:370-372): pad الافتراضي {4,4,4,4}
// والنمط الافتراضي (DEFAULT_TEXT_STYLE: fs=18 · LH=1.6 · center · rtl · autofit).
const PAD = { top: 4, right: 4, bottom: 4, left: 4 };
const BOX = { w: 150, h: 100 };
const style = (min: number, autofit = true) => ({
  fontFamily: 'Noto Naskh Arabic', fontSize: 18, lineHeight: 1.6 as const,
  align: 'center' as const, direction: 'rtl' as const, autofit, minFontSize: min, padding: PAD,
});

// ── §تصنيف — مرآتا قرار القناتين المُنفَّذ فعلاً (مسندتان بالسطر) ──────────────
type Ok = { fontSize: number; overflow: boolean; visualOverflow?: boolean; inkBottomPx?: number };
// الوكيل — مرآة zenithAgent.ts:407-424 (E02 المُنفَّذ): fits = ¬overflow ∧ visual≠true،
// وتحت !fits تُدفع الأعلام جمعياً: OVERFLOW_GEO (overflow) · OVERFLOW_INK (visual) ·
// FLOOR_REACHED (fontSize ≤ floor — الحضيض الفعّال من :379 max(min,10)).
const agentFlags = (r: Ok, floor: number): string[] => {
  const fits = !r.overflow && r.visualOverflow !== true;
  const flags: string[] = [];
  if (!fits) {
    if (r.overflow) flags.push('OVERFLOW_GEO');
    if (r.visualOverflow === true) flags.push('OVERFLOW_INK');
    if (r.fontSize <= floor) flags.push('FLOOR_REACHED');
  }
  return flags;
};
// الأنابيب — مرآة runtime.ts:593 (E03 المُنفَّذ): خيط MINFONT_FLOOR عند
// fs≤10 ∧ (overflow ∨ visual) (≡FLOOR_REACHED — جدول المرادفات E03 §4-ج).
const pipelineFloor = (r: Ok, MIN = MIN_READABLE_FONT_PX): boolean =>
  r.fontSize <= MIN && (r.overflow === true || r.visualOverflow === true);

// ── المحرك داخل كل it (نمط padding-geometry.test.ts:22-25) ───────────────────
const mk = async () => {
  const shaper = await ShapingService.create(NASKH);
  return { shaper, engine: new TextLayoutEngine(shaper, NASKH) };
};

// ── (1) الأرضية محترمة — الفشل يقف عند الحضيض بالضبط ─────────────────────────

describe('الأرضية محترمة عبر autofit — الفشل يقف عند 10 (المقيس P13-G02 §A)', () => {
  it('نص 101 كلمة في 150×100: autofit يرجع fontSize=10 بالضبط مع overflow=true — لا نزول تحت 10', async () => {
    const { engine } = await mk();
    const res = unwrapOk(await engine.layout(TEXT100, BOX, style(10)));
    // الحضيض الفعّال: max(4, min(minFontSize,fontSize))=10 (layout.ts:956) — البحث
    // الثنائي [10..18] استُنفد كاملاً (bestLines=null) ⇒ best=lo=10 بالضبط.
    expect(res.fontSize).toBe(10); // «بالضبط» — ليس 8 ولا 9: الأرضية تقفل الباب
    // عقد التكليف: fits=false + overflow — الفشل معلَن هندسياً (15×16=240 ≫ wh=92).
    expect(res.overflow).toBe(true);
    expect(res.lines.length).toBe(15); // مقياس المسبار A10
    expect(res.heightPx).toBeCloseTo(240, 3); // 15 سطراً × 10 × 1.6
    expect(res.visualOverflow).toBe(true);
    // الحبر الصادق من قمة الصندوق الكامل: pad.top(4)+inkHeight(15,10,1.6)
    // = 4 + (240+1.03) = 245.03 — مقيس المسبار (يبسط دبوس hhea: 1.703−1.6=0.103em).
    expect(res.inkBottomPx).toBeCloseTo(245.03, 3);
    // لا طوارئ: كلمات TEXT100 تسع عرض الشريط (maxW=142 ≤ ww) — الفشل ارتفاعي صرف.
    expect(res.emergencyBreaks ?? false).toBe(false);
    // الحد الأدنى الصرف (IMPL-13b — مقيس): 300×15 (wh=7) — كلمة واحدة لا تلائم
    // ارتفاعياً عند أي fs≥10 ⇒ البحث [10..18] مستنفد ⇒ fs=10 · h=16 · فيض معلَن.
    const tiny = unwrapOk(await engine.layout('سلام', { w: 300, h: 15 }, style(10)));
    expect(tiny.fontSize).toBe(10); // الحضيض نفسه — الاستنفاد لا الحجم الأصلي
    expect(tiny.lines.length).toBe(1);
    expect(tiny.heightPx).toBe(16); // 1 × 10 × 1.6 > wh=7
    expect(tiny.overflow).toBe(true);
  });

  it('سلوك P12 القديم (min=8) على المدخل نفسه: ينزل إلى 8 تحت الأرضية — الفارق الموثق (8↔10)', async () => {
    const { engine } = await mk();
    const res = unwrapOk(await engine.layout(TEXT100, BOX, style(8)));
    // المسبار A08: الرقم 8 الصمّاء (منبع P12 — zenithAgent@367 قديماً) كان يسمح
    // بالنزول تحت أرضية القراءة — سلوك ما قبل الحقن، يوثَّق لا يُطلب.
    expect(res.fontSize).toBe(8); // القديم ينزل لـ8 — مقيس (جواب سؤال التكليف)
    expect(res.overflow).toBe(true); // فيض معلَن حتى تحت الأرضية — نفس العقد
    expect(res.lines.length).toBe(12); // خط أصغر ⇒ أسطر أقل (12 < 15)
    expect(res.heightPx).toBeCloseTo(153.6, 3); // 12 × 8 × 1.6
    expect(res.inkBottomPx).toBeCloseTo(158.424, 3); // 4 + (153.6+0.824)
  });

  it('حفظ min الأصلي إن أكبر: min=14 ⇒ الأرضية الفعلية 14 (max(14,10)) — الحقن max لا MIN_ وحدها', async () => {
    const { engine } = await mk();
    const res = unwrapOk(await engine.layout(TEXT100, BOX, style(14)));
    // قرار E02 §3/E05 §1-ج المسند: Math.max(style.minFontSize ?? 0, MIN_READABLE_FONT_PX)
    // — كتابة MIN_ مجردة كانت ستخفض أرضية مستخدم أصرّ على 14 (ينقض «max»).
    expect(res.fontSize).toBe(14); // الحضيض الفعّال 14 محفوظاً
    expect(res.overflow).toBe(true);
    expect(res.lines.length).toBe(21); // مقياس المسبار A14
    expect(res.heightPx).toBeCloseTo(470.4, 3); // 21 × 14 × 1.6
    expect(res.inkBottomPx).toBeCloseTo(475.842, 3); // 4 + (470.4 + 14×0.103)
  });

  it('حتمية الأرضية: نداءان متطابقان ⇒ نفس fs/الأسطر/الحبر (NFR-T4-001 — البحث حتمي)', async () => {
    const { engine } = await mk();
    const a = unwrapOk(await engine.layout(TEXT100, BOX, style(10)));
    const b = unwrapOk(await engine.layout(TEXT100, BOX, style(10)));
    expect(b.fontSize).toBe(a.fontSize); // 10 === 10
    expect(b.lines.length).toBe(a.lines.length); // 15 === 15
    expect(b.overflow).toBe(a.overflow);
    expect(b.inkBottomPx).toBe(a.inkBottomPx); // بالبت — مقيس المسبار [D]
  });
});

// ── (2) فوق الأرضية والحد الفاصل — لا علم حيث الملاءمة ───────────────────────

describe('فوق الأرضية والحد الفاصل — fs يستقر بلا FLOOR_REACHED (المقيس §B/§C)', () => {
  it('نص قصير «سلام»: أول محاولة fs=18 يلائم — لا علم (fs>10 وoverflow=false)', async () => {
    const { engine } = await mk();
    const res = unwrapOk(await engine.layout('سلام', BOX, style(10)));
    // الملاءمة من أول محاولة (layout.ts:933) — البحث لا يُستدعى أصلاً.
    expect(res.fontSize).toBe(18); // مقياس المسبار B1 — فوق الأرضية بإجمال 8px
    expect(res.lines.length).toBe(1);
    expect(res.overflow).toBe(false);
    expect(res.visualOverflow ?? false).toBe(false);
    expect(res.inkBottomPx).toBeCloseTo(34.654, 3); // 4 + 30.654 (مقيس B1)
  });

  it('نص LONG (13 كلمة) في الصندوق نفسه: يستقر عند fs=14>10 بلا أعلام', async () => {
    const { engine } = await mk();
    const res = unwrapOk(await engine.layout(LONG, BOX, style(10)));
    expect(res.fontSize).toBe(14); // مقياس المسبار B2 — البحث نزل 18→14 ووقف
    expect(res.lines.length).toBe(4);
    expect(res.heightPx).toBeCloseTo(89.6, 3); // 4 × 14 × 1.6 ≤ wh=92
    expect(res.overflow).toBe(false);
    expect(res.visualOverflow ?? false).toBe(false);
    expect(res.inkBottomPx).toBeCloseTo(95.042, 3); // 4 + (89.6+1.442)
  });

  it('الحد الفاصل: box 150×58 ⇒ fs=10 يلائم بالضبط (heightPx=48 في شريط 50) — لا علم عند الأرضية نفسها', async () => {
    const { engine } = await mk();
    const res = unwrapOk(await engine.layout(LONG, { w: 150, h: 58 }, style(10)));
    // مقيس المسبار §C (h*=58): fs=11 لا يلائم (ink=53.93 > wh=50) وfs=10 يلائم
    // (ink=49.03 ≤ 50+0.001) — الحجم المختار هو الأرضية نفسها والملاءمة صادقة.
    expect(res.fontSize).toBe(10);
    expect(res.lines.length).toBe(3);
    expect(res.heightPx).toBeCloseTo(48, 3); // 3 × 10 × 1.6
    expect(res.overflow).toBe(false); // «يلائم بالضبط» — لا علم
    expect(res.visualOverflow ?? false).toBe(false);
    expect(res.inkBottomPx).toBeCloseTo(53.03, 3); // 4 + 49.03 ≤ pad.top+wh=54
  });

  it('حدّية الجوار: box 150×57 ⇒ fs=10 نفسه مع visualOverflow=true فقط — الحبري البحت عند الأرضية', async () => {
    const { engine } = await mk();
    const res = unwrapOk(await engine.layout(LONG, { w: 150, h: 57 }, style(10)));
    // h*−1 (مقيس §C): 49.03 > 49+0.001 — الفشل حبري فقط: fits=false دون overflow
    // هندسي (heightPx=48 ≤ wh=49) — الأرضية لم تنزل (fs=10) لكن الإعلان اختلف.
    expect(res.fontSize).toBe(10); // الأرضية ثابتة رغم تغير نوع الفشل
    expect(res.lines.length).toBe(3);
    expect(res.overflow).toBe(false); // الهندسي سليم
    expect(res.visualOverflow).toBe(true); // الحبري وحده يتجاوز (53.03 > 53+0.001)
    expect(res.inkBottomPx).toBeCloseTo(53.03, 3);
    // القناتان (القرار المُنفَّذ): الوكيل يعلن OVERFLOW_INK **و** FLOOR_REACHED
    // (fit.fontSize=10 ≤ floor=10 — zenithAgent.ts:423)؛ والأنابيب تشتعل
    // MINFONT_FLOOR (fs≤10 ∧ visual — runtime.ts:593) — جدول المرادفات يجمعهما
    // دلالياً (MINFONT_FLOOR ≡ FLOOR_REACHED).
    expect(agentFlags(res, Math.max(10, MIN_READABLE_FONT_PX))).toContain('OVERFLOW_INK');
    expect(agentFlags(res, Math.max(10, MIN_READABLE_FONT_PX))).toContain('FLOOR_REACHED');
    expect(pipelineFloor(res)).toBe(true);
  });
});

// ── (3) إعلان الأرضية — قرار القناتين وحدةً (E02 §4 / E03 §4-ج المُنفَّذان) ──

describe('إعلان الأرضية FLOOR_REACHED — قرار القناتين وحدةً على النواتج المقيسة', () => {
  it('الوكيل (E02 المُنفَّذ): overflow ⇒ OVERFLOW_GEO والوصول للحضيض ⇒ FLOOR_REACHED — عند 10 وعند الأرضية الفعلية 14', async () => {
    const { engine } = await mk();
    const at10 = unwrapOk(await engine.layout(TEXT100, BOX, style(10)));
    const at14 = unwrapOk(await engine.layout(TEXT100, BOX, style(14)));
    // zenithAgent.ts:407-424: قالب C05 §5-3 «وصل النص إلى أرضية أصغر حجم مقروء
    // (${floor}px) وما زال يفيض» — الحضيض الفعّال floor=max(min,10) من :379.
    expect(agentFlags(at10, Math.max(10, MIN_READABLE_FONT_PX))).toContain('FLOOR_REACHED'); // fs=10 — الحالة القانونية
    expect(agentFlags(at14, Math.max(14, MIN_READABLE_FONT_PX))).toContain('FLOOR_REACHED'); // fs=14 — أرضية المستخدم
    // القرار جمعي لا حصري: الفيض الهندسي والحبري معلَنان مع الأرضية (قياس A10).
    expect(agentFlags(at10, Math.max(10, MIN_READABLE_FONT_PX))).toContain('OVERFLOW_GEO');
    // النقض المزدوج: بلا فيض لا علم أصلاً (fits ⇒ صفر أعلام).
    const clean = unwrapOk(await engine.layout('سلام', BOX, style(10)));
    expect(agentFlags(clean, Math.max(10, MIN_READABLE_FONT_PX))).toEqual([]);
  });

  it('الأنابيب (E03 المُنفَّذ): fs≤10 ∧ (overflow∨visualOverflow) ⇒ MINFONT_FLOOR (≡FLOOR_REACHED) — مرادف القناتين', async () => {
    const { engine } = await mk();
    // runtime.ts:593: خيط warn «MINFONT_FLOOR:كتلة …: وصل النص إلى أرضية أصغر
    // حجم مقروء …» — الشرط ضد الثابت 10 حصراً (لا الحضيض الفعلي).
    const at10 = unwrapOk(await engine.layout(TEXT100, BOX, style(10)));
    const at08 = unwrapOk(await engine.layout(TEXT100, BOX, style(8)));
    const at14 = unwrapOk(await engine.layout(TEXT100, BOX, style(14)));
    expect(pipelineFloor(at10)).toBe(true); // fs=10 ∧ overflow=true ⇒ علم
    expect(pipelineFloor(at08)).toBe(true); // fs=8≤10 (سلوك P12 القديم) ⇒ علم كذلك
    // الانحراف الموثق بين القناتين عند الأرضية الفعلية 14: الوكيل يشتعل
    // (fs≤floor) والأنابيب لا (fs=14>10) — يُقرأ سطراً في جدول المرادفات.
    expect(pipelineFloor(at14)).toBe(false);
    const clean = unwrapOk(await engine.layout(LONG, BOX, style(10)));
    expect(pipelineFloor(clean)).toBe(false); // fs=14 نظيف — لا علم
  });

  it('التمييز: autofit=false مع فيض ⇒ OVERFLOW_GEO بلا FLOOR_REACHED (fs=18>الحضيض) — في القناتين', async () => {
    const { engine } = await mk();
    // مسار الحجم الثابت: overflow مسؤولية اختيار الحجم لا الأرضية (C05 §3.2).
    const res = unwrapOk(await engine.layout(TEXT100, BOX, style(10, false)));
    expect(res.fontSize).toBe(18); // بلا بحث — الحجم كما ورد
    expect(res.overflow).toBe(true); // 26×28.8=748.8 ≫ 92
    expect(res.lines.length).toBe(26); // مقياس المسبار F1
    expect(res.heightPx).toBeCloseTo(748.8, 3);
    expect(res.inkBottomPx).toBeCloseTo(754.654, 3); // 4 + (748.8+1.854)
    expect(res.visualOverflow).toBe(true); // مقيس F1 — الحبري كذلك
    const flags = agentFlags(res, Math.max(10, MIN_READABLE_FONT_PX));
    expect(flags).toContain('OVERFLOW_GEO'); // ¬autofit ⇒ الجيومتري معلَن
    expect(flags).not.toContain('FLOOR_REACHED'); // fs=18>10 — الأرضية لا علاقة لها
    expect(pipelineFloor(res)).toBe(false); // fs=18>10 — الأنابيب صامتة للأرضية
  });

  it('تشغيلة نظيفة ⇒ صفر أعلام في القناتين (لا ضجيج)', async () => {
    const { engine } = await mk();
    // سلام (fs=18 من أول محاولة) وLONG@150×58 (fs=10 يلائم بالضبط) — كلاهما
    // overflow=false ∧ visualOverflow=false ⇒ القناتان صامتتان.
    for (const [text, box] of [['سلام', BOX], [LONG, { w: 150, h: 58 }]] as const) {
      const res = unwrapOk(await engine.layout(text, box, style(10)));
      expect(res.overflow).toBe(false);
      expect(res.visualOverflow ?? false).toBe(false);
      expect(agentFlags(res, Math.max(10, MIN_READABLE_FONT_PX))).toEqual([]);
      expect(pipelineFloor(res)).toBe(false);
    }
  });
});

// ── (4) دبوس القيمة — هبط مع S1/CP0 (bubbleShape.ts:44) ──────────────────────

describe('دبوس القيمة — MIN_READABLE_FONT_PX (bubbleShape.ts — E05 §1-ج)', () => {
  it('MIN_READABLE_FONT_PX = 10 — أرضية القراءة (C03 §3-أ/§7) في طبقة هندسة الفقاعة (S1 هابط)', () => {
    // القيمة المعلنة في العقدين (DEFAULT_TEXT_STYLE.minFontSize — domain/types.ts
    // · intake.ts) ومصدر حقن القناتين (zenithAgent.ts:379 · runtime.ts:540).
    expect(MIN_READABLE_FONT_PX).toBe(10);
    expect(typeof MIN_READABLE_FONT_PX).toBe('number');
  });
});
