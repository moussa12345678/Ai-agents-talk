// كسر الأسطر UAX#14 — STAGE 04 · PHASE 11 (معيار القبول #10 · S4-011)
// ---------------------------------------------------------------------
// المرجع: @cto.af/linebreak 5.0.0 المثبَّت بالضبط (Unicode 18، يمرّ كل 19,346
// متجه LineBreakTest) + تعويض عيب ZWJ المنبعي (قاعدة LB09-prefixed — ADR-0013).
// فلسفة البطارية «أنياب»: كل حالة تسمّي التطبيق الخاطئ الذي تلتقطه — محرك
// /\S+/ القديم (يكسر على NBSP ويتجاهل ZWSP والشرطة والكنشوك)، أو كاسر ساذج
// بعد أي علامة (يبدء السطر بـ ،/؟/»). كل ثوابت الصناديق مقيسة على
// NotoNaskhArabic-VF.ttf المودَع (مثبَّت sha256 في font-metrics.test.ts).
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { breakOpportunities, requiredBreaks } from '@main/services/typesetting/linebreak';
import { ENGINE_VERSION, normalizeTextSource } from '@shared/typesetting/model';
import { segmentGraphemes, graphemeBoundaries } from '@shared/domain/unicode';
import { NASKH } from '../helpers/context';

const mk = async () => {
  const shaper = await ShapingService.create(NASKH);
  return { shaper, engine: new TextLayoutEngine(shaper, NASKH) };
};
const texts = (r: ReturnType<typeof unwrapOk>) => r.lines.map((l) => l.text);
const starts = (r: ReturnType<typeof unwrapOk>) => r.lines.map((l) => l.logicalStart);
const logicalOf = (t: string) => normalizeTextSource(t).logical;
const lay = (e: TextLayoutEngine, text: string, w: number, h: number, style: Record<string, unknown> = {}) =>
  e.layout(text, { w, h }, {
    fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, ...style,
  });
const KINSOKU_START = /^[،؛؟!»)\u064F-\u0652]/;
// الشرطة مسموحة في نهاية السطر عمداً (كسر UAX#14 بعدها — حالة H)؛ المحظور فتح الأقواس/التنصيص
const KINSOKU_END = /[«(\[{]$/;

describe('كسر الأسطر UAX#14 — PHASE 11 (معيار القبول #10)', () => {
  it('P: قياسات مسبَرة حية (كناري الخط — تفشل بصوت عالٍ لو تغيّر الملف)', async () => {
    const { shaper } = await mk();
    const w = async (t: string) => (await shaper.shape(t, { sizePx: 20, fontPath: NASKH, direction: 'rtl' })).width;
    expect(await w('سلام')).toBeCloseTo(35, 1);
    expect(await w('سلام\u200Bعليكم')).toBeCloseTo(74, 1); // ZWSP شفافة للوصل
    expect(await w('سلامعليكم')).toBeCloseTo(74, 1);
    expect(await w('سلام عليكم')).toBeCloseTo(81, 1);
    expect(await w('٥\u00A0كجم')).toBeCloseTo(45, 1); // NBSP حبر (غراء)
    expect(await w('٥ كجم')).toBeCloseTo(45, 1);
    expect(await w('ا'.repeat(8))).toBeCloseTo(40, 1);
    // مضادّ الخواء: م الختامية المستقلة ≠ م داخل الوصل — وإلا فحالة Z1 بلا أنياب
    // (الغليفات بصرية L→R: م منطقياً أخيرة = أول المصفوفة)
    const gidMeem = async (t: string) => (await shaper.shape(t, { sizePx: 20, fontPath: NASKH, direction: 'rtl' })).glyphs;
    const alone = await gidMeem('سلام');
    const joined = await gidMeem('سلام\u200Bعليكم');
    expect(alone[0]!.gid).not.toBe(joined.find((g) => g.cluster === 3)!.gid);
  });

  it('V1: استعلامات linebreak الصرفة — الفرص والفواصل الإلزامية (اصطلاح فهرس بدء السطر)', () => {
    const soft: [string, number[]][] = [
      ['سلام عليكم', [5]],
      ['سلام\u200Bعليكم', [5]],
      ['ن\u200Dم', []],
      ['ن\u200Dم ن\u200Dم', [4]],
      ['👨‍👩‍👦', []],
      ['نص 👨‍👩‍👦', [3]],
      ['٥\u00A0كجم', []],
      ['٥ كجم', [2]],
      ['٣٫١٤', []],
      ['3.14', []],
      ['١٬٢٣٤', []],
      ['٥٠٪', []],
      ['٣٫١٤ يساوي 3.14', [5, 11]],
      ['مصر-السودان', [4]],
      ['قال، ثم', [5]],
      ['قال «الحق» ثم', [4, 11]],
      ['كيف حالك؟ قال', [4, 10]],
      ['تعجب! انصت', [6]],
      ['سُلِّمَ', []],
      ['مُطَمْئِنِّينَ', []],
      ['«اقتباس»', []],
    ];
    for (const [t, exp] of soft) expect(breakOpportunities(t), JSON.stringify(t)).toEqual(exp);
    const req: [string, number[]][] = [
      ['أ\nب', [2]],
      ['أ\u2028ب', [2]],
      ['أ\u2029ب', [2]],
      ['أ\n\nب', [2, 3]],
    ];
    for (const [t, exp] of req) expect(requiredBreaks(t), JSON.stringify(t)).toEqual(exp);
  });

  it('V2: مثبت تعويض عيب ZWJ المنبعي (LB8a) — لا حذفه أبداً', () => {
    // المكتبة 5.0.0 تمتص ZWJ في قاعدته قبل LB8a فيكسر داخل السلاسل — قاعدة
    // linebreak.ts المعوِّضة تردّها. هذه هي دبابيس انحدار العيب:
    expect(breakOpportunities('ن\u200Dم')).toEqual([]);
    expect(breakOpportunities('👨‍👩‍👦')).toEqual([]);
    expect(breakOpportunities('👨‍👩‍👧‍👦')).toEqual([]);
    expect(breakOpportunities('👨\u200D👩')).toEqual([]);
    expect(segmentGraphemes('👨‍👩‍👦').length).toBe(1);
  });

  it('K: الكنشوك — ،؛؟!» لا تبدأ سطراً و«( لا تختمه (6 حالات جدولية)', async () => {
    const { engine } = await mk();
    const cases: [string, number, number, string[]][] = [
      ['مرحبا يا صديقي، كيف حالك', 116, 100, ['مرحبا يا', 'صديقي، كيف', 'حالك']],
      ['كيف حالك؟ قال', 76, 70, ['كيف', 'حالك؟ قال']],
      ['قال «الحق» ثم', 76, 70, ['قال', '«الحق» ثم']],
      ['مرحبا يا صديقي؛ ثم', 116, 70, ['مرحبا يا', 'صديقي؛ ثم']],
      ['نص مهم! جداً', 60, 100, ['نص', 'مهم!', 'جداً']],
      ['قال (ok) ثم', 66, 100, ['قال', '(ok) ثم']],
    ];
    for (const [t, w, h, exp] of cases) {
      const r = unwrapOk(await lay(engine, t, w, h));
      expect(texts(r), JSON.stringify(t)).toEqual(exp);
      for (const line of texts(r)) {
        expect(line, JSON.stringify(t)).not.toMatch(KINSOKU_START);
        expect(line, JSON.stringify(t)).not.toMatch(KINSOKU_END);
      }
    }
    // الأنياب: محرك /\S+/ القديم كان يعطي «، كيف حالك» سطراً ثانياً (K1)،
    // و«؟ قال» (K2)، و«» ثم» (K3) — كلها ملتقطة الآن
  });

  it('C-EM1: الطوارئ — كلمة طويلة تُكسر عند حدود العناقيد بعلم صادق', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'ا'.repeat(15), 40, 80));
    expect(texts(r)).toEqual(['ا'.repeat(8), 'ا'.repeat(7)]);
    expect(r.emergencyBreaks).toBe(true);
    expect(r.overflow).toBe(false); // 40/35 ≤ 40 وارتفاع 60 ≤ 80
    for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(40.001);
    // السلوك القديم: سطر واحد 75 > 40 مع overflow — الآن علم + ملاءمة
  });

  it('C-EM1w: نفس الكلمة في صندوق واسع — لا كسر إطلاقاً', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'ا'.repeat(15), 80, 40));
    expect(r.lines.length).toBe(1);
    expect(r.lines[0]!.text).toBe('ا'.repeat(15));
    expect(r.emergencyBreaks).toBeFalsy();
    expect(r.overflow).toBe(false);
  });

  it('C-EM2: كلمة SFX عربية + سلامة العناقيد في الطوارئ', async () => {
    const { engine } = await mk();
    const word = 'أ' + 'ا'.repeat(14) + 'ه';
    const narrow = unwrapOk(await lay(engine, word, 40, 160));
    expect(narrow.lines.length).toBeGreaterThanOrEqual(2);
    expect(narrow.lines.map((l) => l.text).join('')).toBe(word);
    const bounds = new Set(graphemeBoundaries(word));
    for (const l of narrow.lines) expect(bounds.has(l.logicalStart)).toBe(true);
    expect(narrow.emergencyBreaks).toBe(true);
    for (const l of narrow.lines) expect(l.width).toBeLessThanOrEqual(40.001);
    const wide = unwrapOk(await lay(engine, word, 100, 60));
    expect(wide.lines.length).toBe(1);
    expect(wide.lines[0]!.text).toBe(word);
    expect(wide.emergencyBreaks).toBeFalsy();
  });

  it('C-EM3: الحركات لا تنفصل عن قواعدها حتى في الطوارئ', async () => {
    const { engine } = await mk();
    const text = 'سُ'.repeat(8);
    const r = unwrapOk(await lay(engine, text, 40, 160));
    expect(r.lines.map((l) => l.text).join('')).toBe(text);
    for (const l of r.lines) {
      expect(l.logicalStart % 2).toBe(0); // العنقود «سُ» = وحدتان
      expect(l.text).not.toMatch(/^[\u064B-\u0652]/);
    }
    expect(r.emergencyBreaks).toBe(true);
  });

  it('C-EM4: عنقود واحد أعرض من الصندوق — صدق الفيض بلا شطر (ولا علم طوارئ)', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, '👨‍👩‍👦', 20, 60));
    expect(r.lines.length).toBe(1);
    expect(r.lines[0]!.text).toBe('👨‍👩‍👦');
    expect(r.overflow).toBe(true); // توفو معلَن (النسخ بلا إيموجي — موثق)
    expect(r.tofu?.count).toBe(3);
    expect(r.emergencyBreaks).toBeFalsy(); // لم يُشطر شيء — لا كذب على العلم
  });

  it('Z1: ZWSP كسر مُكرَّم ومستهلك — الحرف الختامي يستعيد شكله غير الموصول', async () => {
    const { shaper, engine } = await mk();
    const r = unwrapOk(await lay(engine, 'سلام\u200Bعليكم', 45, 70));
    expect(texts(r)).toEqual(['سلام', 'عليكم']);
    expect(starts(r)).toEqual([0, 5]);
    expect(r.lines[0]!.width).toBeCloseTo(35, 1);
    // ZWSP شفافة للوصل في HarfBuzz: لولا استهلاكها لبقيت م الختامية موصولة
    // (الغليفات بصرية L→R: م الختامية = أول غليف في سطر RTL)
    const g = async (t: string) =>
      (await shaper.shape(t, { sizePx: 20, fontPath: NASKH, direction: 'rtl' })).glyphs;
    const line1 = await g('سلام');
    const joined = await g('سلام\u200Bعليكم');
    const laidMeem = r.lines[0]!.glyphs[0]!;
    expect(laidMeem.gid).toBe(line1[0]!.gid); // شكل مستقل
    expect(laidMeem.gid).not.toBe(joined.find((x) => x.cluster === 3)!.gid); // لا شكل موصول
  });

  it('Z2: ZWSP داخلي محفوظ — الوصل مستمر (شفافية الانضمام)', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'سلام\u200Bعليكم', 80, 40));
    expect(r.lines.length).toBe(1);
    expect(r.lines[0]!.text).toContain('\u200B');
    expect(r.lines[0]!.width).toBeCloseTo(74, 1);
  });

  it('N: NBSP = غراء — لا كسر عنده أبداً (تغيير سلوك مقصود عن /\\S+/) + استهلاك الذيول', async () => {
    const { engine } = await mk();
    // الصندوق 40: الفراغ يكسر عنده — والغراء لا يُكسر عنده حتى طارئاً؛ الكسر
    // يدفع ثمنه الكلمة نفسها عند حدود عناقيدها، لا حدود NBSP (1 و 2 محرّمة دائماً)
    const control = unwrapOk(await lay(engine, '٥ كجم', 40, 70));
    expect(texts(control)).toEqual(['٥', 'كجم']);
    expect(control.overflow).toBe(false);
    const glued = unwrapOk(await lay(engine, '٥\u00A0كجم', 40, 70));
    expect(glued.lines.map((l) => l.text).join('')).toBe('٥\u00A0كجم');
    for (const s of starts(glued)) expect([1, 2]).not.toContain(s);
    expect(glued.emergencyBreaks).toBe(true); // الكلمة دفعت الثمن — معلَن
    expect(glued.overflow).toBe(false); // بعد الشطر تلتئم (honest fit)
    // غراء بلا أي حدود بديلة (٥ + NBSP فقط): فيض صادق بلا شطر ولا علم
    const bare = unwrapOk(await lay(engine, '٥\u00A0', 10, 40));
    expect(bare.lines.length).toBe(1);
    expect(bare.overflow).toBe(true);
    expect(bare.emergencyBreaks).toBeFalsy();
    // فراغات الذيول مستهلكة؛ الفراغ المزدوج لا يدخل نص السطر
    const trail = unwrapOk(await lay(engine, 'مرحبا بالعالم   ', 90, 40));
    expect(trail.lines.length).toBe(1);
    expect(trail.lines[0]!.text).toBe('مرحبا بالعالم');
    const dbl = unwrapOk(await lay(engine, 'كلمة  أخرى', 45, 40));
    expect(texts(dbl)).toEqual(['كلمة', 'أخرى']);
    expect(dbl.lines.map((l) => l.text).join('')).toBe('كلمةأخرى');
  });

  it('M1: الفقرات عبر \\n — إعادة تثبيت (S4-011) تحت محرك UAX#14', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'سطر أول\nسطر ثانٍ', 80, 70));
    expect(texts(r)).toEqual(['سطر أول', 'سطر ثانٍ']);
    expect(starts(r)).toEqual([0, 8]);
    for (const l of texts(r)) expect(l).not.toContain('\n');
  });

  it('M2: الفواصل الإلزامية U+2028/U+2029 + تطبيع CRLF/CR', async () => {
    const { engine } = await mk();
    for (const t of ['سطر أول\u2028سطر ثانٍ', 'سطر أول\u2029سطر ثانٍ', 'سطر أول\r\nسطر ثانٍ', 'سطر أول\rسطر ثانٍ']) {
      const logical = logicalOf(t);
      const r = unwrapOk(await lay(engine, t, 80, 70));
      expect(texts(r), JSON.stringify(t)).toEqual(['سطر أول', 'سطر ثانٍ']);
      expect(starts(r), JSON.stringify(t)).toEqual([0, 8]);
      for (const l of r.lines) {
        expect(logical.substring(l.logicalStart, l.logicalStart + l.text.length)).toBe(l.text);
      }
    }
  });

  it('M2b: الفاصل الختامي — فقرة فارغة ختامية بلا توفو (شرط P11-A09/F1)', async () => {
    const { engine } = await mk();
    for (const t of ['سلام\n', 'سلام\u2028', 'سلام\u2029']) {
      const r = unwrapOk(await lay(engine, t, 90, 70));
      expect(texts(r), JSON.stringify(t)).toEqual(['سلام', '']);
      expect(starts(r), JSON.stringify(t)).toEqual([0, 5]);
      expect(r.tofu, JSON.stringify(t)).toBeUndefined(); // \n داخل السطر كان gid-0
    }
  });

  it('M3: الفقرة الفارغة محفوظة والنص الفارغ معلَن', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'أ\n\nب', 100, 120));
    expect(texts(r)).toEqual(['أ', '', 'ب']);
    expect(starts(r)).toEqual([0, 2, 3]);
    const empty = await engine.layout('', { w: 100, h: 100 });
    expect(empty.kind).toBe('empty'); // NEW-03-02
  });

  it('G1: الحركات مع قواعدها في الكسر العادي (شدة+فتحة مركّبة)', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'مُحَمَّدٌ كَتَبَ', 42, 70));
    expect(texts(r)).toEqual(['مُحَمَّدٌ', 'كَتَبَ']);
    expect(graphemeBoundaries('مُحَمَّدٌ كَتَبَ')).toContain(r.lines[1]!.logicalStart);
  });

  it('G2: ZWJ — العربية والإيموجي لا ينفصلان في التخطيط', async () => {
    const { engine } = await mk();
    const a = unwrapOk(await lay(engine, 'ن\u200Dم ن\u200Dم', 20, 70));
    expect(texts(a)).toEqual(['ن\u200Dم', 'ن\u200Dم']);
    expect(starts(a)).toEqual([0, 4]);
    for (const l of a.lines) expect(l.text).toContain('\u200D');
    const b = unwrapOk(await lay(engine, 'سلام 👨‍👩‍👦 سلام', 60, 100));
    expect(texts(b)).toEqual(['سلام', '👨‍👩‍👦', 'سلام']);
    expect(b.lines[1]!.text.length).toBe(8);
    expect(b.tofu?.count).toBe(3);
  });

  it('H: الشرطة — كسر بعدها لا قبلها (سلوك جديد عن /\\S+/)', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'مصر-السودان ثم', 90, 70));
    expect(texts(r)).toEqual(['مصر-', 'السودان ثم']);
    expect(r.lines[1]!.text.startsWith('ا')).toBe(true);
    expect(r.lines[0]!.text.endsWith('-')).toBe(true);
  });

  it('X1: المختلط — الكسر عند الفراغ فقط، لا على حدود الكتابات', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'عربي latin عربي', 80, 100));
    expect(texts(r)).toEqual(['عربي', 'latin', 'عربي']);
    // كلمة واحدة عبر الكتابتين: لا كسر خاص عند حد الكتابة — الطوارئ (إن لزم) عند
    // حدود العناقيد فقط، والنص لا يُبنى من جديد
    const sfx = unwrapOk(await lay(engine, 'عربيabc', 40, 40));
    expect(sfx.lines.map((l) => l.text).join('')).toBe('عربيabc');
    expect(sfx.overflow).toBe(true); // ارتفاع ٢×٣٠ > ٤٠
    const bounds = new Set(graphemeBoundaries('عربيabc'));
    for (const l of sfx.lines) expect(bounds.has(l.logicalStart)).toBe(true);
  });

  it('X2: الأرقام — زمر LB25 غير قابلة للكسر (حتى طارئاً)', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, '٣٫١٤ يساوي 3.14', 100, 70));
    expect(texts(r)).toEqual(['٣٫١٤ يساوي', '3.14']);
    const num = unwrapOk(await lay(engine, '٣٫١٤', 30, 40));
    expect(num.lines.length).toBe(1);
    expect(num.lines[0]!.text).toBe('٣٫١٤');
    expect(num.overflow).toBe(true);
    expect(num.emergencyBreaks).toBeFalsy(); // غراء رقمي حتى في الطوارئ
    const pct = unwrapOk(await lay(engine, '٥٠٪', 20, 40));
    expect(pct.lines.length).toBe(1);
    expect(pct.overflow).toBe(true);
    expect(pct.emergencyBreaks).toBeFalsy();
  });

  it('AF-1: autofit يقلّص بدل الكسر الطارئ متى أمكن', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'كلمة أولى', 40, 45, { autofit: true }));
    expect(r.fontSize).toBeLessThan(20);
    expect(r.fontSize).toBeGreaterThanOrEqual(8);
    expect(texts(r)).toEqual(['كلمة', 'أولى']);
    expect(r.emergencyBreaks).toBeFalsy();
    expect(r.overflow).toBe(false);
    for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(40.001);
  });

  it('AF-2: حين لا ينفع التصغير — كسر عند الحد الأدنى (shrink-first)', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'ا'.repeat(25), 40, 200, { minFontSize: 16, autofit: true }));
    expect(r.fontSize).toBe(16); // الحضيض — لا 20 (التصغير قبل الكسر)
    expect(r.emergencyBreaks).toBe(true);
    expect(texts(r)).toEqual(['ا'.repeat(10), 'ا'.repeat(10), 'ا'.repeat(5)]);
    expect(r.overflow).toBe(false);
    for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(40.001);
  });

  it('AF-3: لا تسريب حالة — الفرص تُحسب مرة والتخطيط حتمي (A-B-A′)', async () => {
    const { engine } = await mk();
    const snap = (r: ReturnType<typeof unwrapOk>) =>
      JSON.stringify({ fontSize: r.fontSize, overflow: r.overflow, emergencyBreaks: r.emergencyBreaks ?? false, lines: r.lines.map((l) => [l.text, l.logicalStart, +l.width.toFixed(3)]) });
    const a1 = snap(unwrapOk(await lay(engine, 'كلمة أولى', 40, 45, { autofit: true })));
    unwrapOk(await lay(engine, 'مصر-السودان ثم', 90, 70));
    const a2 = snap(unwrapOk(await lay(engine, 'كلمة أولى', 40, 45, { autofit: true })));
    expect(a2).toBe(a1);
  });

  it('SUB: المقتطفات الأصلية عبر كل أنماط الكسر (خريطة المحرر)', async () => {
    const { engine } = await mk();
    for (const [t, w, h] of [
      ['سلام\u200Bعليكم', 45, 70],
      ['سطر أول\u2028سطر ثانٍ', 80, 70],
      ['أ' + 'ا'.repeat(14) + 'ه', 40, 160],
      ['مرحبا يا صديقي، كيف حالك', 116, 100],
    ] as const) {
      const logical = logicalOf(t);
      const r = unwrapOk(await lay(engine, t, w, h));
      for (const l of r.lines) {
        expect(logical.substring(l.logicalStart, l.logicalStart + l.text.length)).toBe(l.text);
        for (const g of l.glyphs) {
          expect(g.absCluster).toBeGreaterThanOrEqual(l.logicalStart);
          expect(g.absCluster).toBeLessThan(l.logicalStart + l.text.length);
        }
      }
    }
  });

  it('RG: حارس عدم الانحدار — العربية بفراغات عادية = سلوك ما قبل UAX#14 بالضبط', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'كلمة أولى كلمة ثانية كلمة رابعة', 140, 300, { fontSize: 16 }));
    expect(texts(r)).toEqual(['كلمة أولى كلمة ثانية', 'كلمة رابعة']);
  });

  it('VER: ENGINE_VERSION = stage4-1.6.0 والمفتاح يحمله', async () => {
    const { engine } = await mk();
    expect(ENGINE_VERSION).toBe('stage4-1.6.0');
    const r = unwrapOk(await lay(engine, 'سلام', 100, 60));
    expect(r.cacheKey?.engineVersion).toBe(ENGINE_VERSION);
  });

  it('INV: مسح الثوابت الكلي — لا سطر يبدأ/ينتهي بمحظور ولا فراغ هامشي', async () => {
    const { engine } = await mk();
    const inputs = [
      'قال، ثم', '«اقتباس»', '٣،٥', 'نص 1 و 2 و 3', 'سعر: $5 فقط',
      'مرحبا يا صديقي، كيف حالك', 'كيف حالك؟ قال', 'قال «الحق» ثم', 'نص مهم! جداً',
      'مصر-السودان ثم', '٥ كجم و ٥٠٪', 'تعجب! انصت', 'قال (ok) ثم',
    ];
    for (const t of inputs) {
      for (const w of [30, 60, 120]) {
        const r = unwrapOk(await lay(engine, t, w, 200));
        for (const line of texts(r)) {
          expect(line, `${JSON.stringify(t)} @${w}`).not.toMatch(KINSOKU_START);
          expect(line, `${JSON.stringify(t)} @${w}`).not.toMatch(KINSOKU_END);
          expect(line, `${JSON.stringify(t)} @${w}`).not.toMatch(/^[\u200B\u00A0 ]/);
          expect(line, `${JSON.stringify(t)} @${w}`).not.toMatch(/[\u200B ]$/);
        }
      }
    }
  });
});
