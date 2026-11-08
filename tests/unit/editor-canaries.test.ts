// editor-canaries.test.ts — كناريات الانحدار الدائمة لوحدات المرحلة 16 (FR-T4-013)
// P16-G01 (لوحة G — تجسيد الاختبارات النهائية): دبابيس رقمية دائمة تحرس عقود
// الوحدات الثلاث (commandStack · selection/caretModel · hitTest) وقناة text:layout
// من الانكسار الصامت — بنمط كناريات P15 (it H03 في p23-textops وV04 في
// font-registry): كل رقم أدناه مقيس من الوحدات/المحرك الحقيقيين بمسبار القياس
// نفسه الذي ولّد هذا الملف (لا قيم مُصلَّبة من تقارير).
// نمط استدعاء المحرك حرفياً من tests/unit/cluster-map.test.ts:
//   ShapingService.create(NASKH) → new TextLayoutEngine(shaper, NASKH) → engine.layout → unwrapOk.
import { describe, expect, it, beforeAll } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';
import { CommandStack } from '@shared/editor/commandStack';
import { collapseTo, extendByNav, logicalRange, selectAll, selectionRects } from '@shared/editor/selection';
import { hitTest } from '@shared/editor/hitTest';
import { computeTextLayout } from '@main/services/typesetting/computeTextLayout';
import type { TextLayoutDeps, TextLayoutRequest } from '@main/services/typesetting/computeTextLayout';
import { ENGINE_VERSION } from '@shared/typesetting/model';
import type { TextLayoutResult } from '@shared/typesetting/model';

/** ناتج نجاح موسوم — قابل للتمرير إلى hitTest مباشرة (عقد LayoutOutcome — منهج D02/hit-test.test.ts) */
type OkLayout = { kind: 'ok' } & TextLayoutResult;
const okLayout = (r: TextLayoutResult): OkLayout => ({ ...r, kind: 'ok' });

const r2 = (n: number) => Math.round(n * 100) / 100;

let engine: TextLayoutEngine;

beforeAll(async () => {
  const shaper = await ShapingService.create(NASKH);
  engine = new TextLayoutEngine(shaper, NASKH);
});

// ══ (أ/ب) عقد الدمج — commandStack.ts (P16-C04 · B03 §5: قمة المكدس فقط · بلا زمن) ══
describe('P16-G01 كناريات — عقد الدمج في CommandStack', () => {
  it('(أ) coalesceKey بقمة المكدس: 3 أوامر بنفس المفتاح ⇒ undoStack=1 وpayload=الأحدث وinverse=الأول', () => {
    const applied: string[] = [];
    const stack = new CommandStack({
      apply: (p) => applied.push(String(p)),
      applyInverse: () => {},
    });
    stack.execute('edit', 'p1', 'i1', 'تحرير', { coalesceKey: 'tb:1:run' });
    stack.execute('edit', 'p2', 'i2', 'تحرير', { coalesceKey: 'tb:1:run' });
    const merged = stack.execute('edit', 'p3', 'i3', 'تحرير', { coalesceKey: 'tb:1:run' });
    // جلسة واحدة بثلاث عمليات — لا ثلاثة صفوف تراجع
    expect(stack.undoCount).toBe(1);
    expect(stack.commands).toHaveLength(1);
    expect(stack.canRedo).toBe(false);
    // عقد الدمج (B03 §4 «✓ سليم»): payload=الأحدث (الشاهد الأخير) وinverse=الأول (عودة إلى الأصل)
    expect(merged.payload).toBe('p3');
    expect(merged.inverse).toBe('i1');
    expect(stack.commands[0]!.payload).toBe('p3');
    expect(stack.commands[0]!.inverse).toBe('i1');
    // الدمج لا يبتلع التنفيذ: الحمولات الثلاث نُفذت فعلاً على المطبِّق
    expect(applied).toEqual(['p1', 'p2', 'p3']);
    // التسمية المقروءة تحمل عدّ الجريان (B03 §5-إصلاح 7)
    expect(merged.label).toContain('×3');
  });

  it('(أ-تكملة) أمر بلا مفتاح يختم الجريان: نفس المفتاح بعد الفاصل لا يندمج بما تحته', () => {
    const stack = new CommandStack({ apply: () => {}, applyInverse: () => {} });
    stack.execute('edit', 'a1', 'ai1', 'أ', { coalesceKey: 'k' });
    stack.execute('nav', 'n1', 'ni1', 'فاصل'); // بلا مفتاح ⇒ يختم جريان أ (closeRun)
    stack.execute('edit', 'a2', 'ai2', 'أ', { coalesceKey: 'k' }); // مفتاح الجريان القديم نفسه — لكنه لم يعد القمة
    expect(stack.undoCount).toBe(3); // لا دمج مع غير القمة أبداً
    expect(stack.commands.map((c) => c.payload)).toEqual(['a1', 'n1', 'a2']);
  });

  it('(ب) undo يُبطل runKey: الأمر الجديد بنفس المفتاح لا يندمج بما تحته', () => {
    const stack = new CommandStack({ apply: () => {}, applyInverse: () => {} });
    stack.execute('edit', 'x', 'xi', 'أساس'); // بلا مفتاح — قاعدة المكدس
    stack.execute('edit', 'a', 'ai', 'جريان', { coalesceKey: 'k' });
    stack.execute('edit', 'b', 'bi', 'جريان', { coalesceKey: 'k' }); // يندمج في أ
    expect(stack.undoCount).toBe(2);
    expect(stack.commands[1]!.payload).toBe('b');
    expect(stack.commands[1]!.inverse).toBe('ai');
    // undo يختم الجريان ويُبطل مفتاحه (runKey=null) قبل pop — عقد commandStack.ts:134
    const undone = stack.undo();
    expect(undone?.payload).toBe('b');
    expect(stack.undoCount).toBe(1); // [الأساس]
    expect(stack.redoCount).toBe(1);
    // نفس المفتاح بعد undo ⇒ أمر جديد صافٍ: لا يُلحق بالأساس تحته (غير القمة) ولا بالجريان المنقوص
    const fresh = stack.execute('edit', 'c', 'ci', 'جريان', { coalesceKey: 'k' });
    expect(stack.undoCount).toBe(2);
    expect(fresh.payload).toBe('c');
    expect(fresh.inverse).toBe('ci');
    expect(fresh.label).not.toContain('×'); // جلسة من 1 — لا عدّ دمج متسرب
    expect(stack.commands.map((c) => c.payload)).toEqual(['x', 'c']);
    // والجريان الجديد يفتح من جديد: الرابع بنفس المفتاح يندمج مع c (القمة) لا مع الأساس
    const m4 = stack.execute('edit', 'd', 'di', 'جريان', { coalesceKey: 'k' });
    expect(stack.undoCount).toBe(2);
    expect(m4.payload).toBe('d');
    expect(m4.inverse).toBe('ci'); // أول الجريان الجديد — لا ai القديم
  });
});

// ══ (ج) word-dir الموحد — selection.ts (CP1 · F01-a2) ══
describe('P16-G01 كناريات — selection: word-dir الموحد (قرار CP1)', () => {
  const TEXT = 'مرحبا بالعالم'; // 13 وحدة: «مرحبا»[0,5) · «␠»[5,6) · «بالعالم»[6,13)
  let res: TextLayoutResult;

  beforeAll(async () => {
    res = unwrapOk(await engine.layout(TEXT, { w: 600, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start', autofit: false }));
  });

  it('(ج) فقرة rtl: «right» الكلمي بصريٌّ كالحرفي — 6→5 و6→5 · والمرآة «left» 6→13/6→7 · وparagraphDir=ltr يُبطل العكس (6→13)', () => {
    expect(res.lines).toHaveLength(1); // سطر واحد بمقطع RTL واحد — عزل للدلالة الاتجاهية
    // «right» الحرفي (char): بصري يميناً = منطقياً للخلف — 6→5 (حد الفراغ)
    const byChar = extendByNav(res, collapseTo('tb:canary', 6, 'downstream'), 'right', 'char');
    expect(byChar.extent.offset).toBe(5);
    expect(byChar.extent.affinity).toBe('downstream');
    // «right» الكلمي (word): قرار CP1 (F01-a2) — كان خاماً منطقياً («right» ⇒ منطقياً
    // للأمام = بصرياً يساراً، معاكساً للحرفي بمفتاح واحد في RTL) فعُكس اتجاه الكلمة في
    // فقرات rtl (paragraphDir افتراضاً rtl) فصار بصرياً كأخويه الحرفي/السطري: 6→5
    const byWord = extendByNav(res, collapseTo('tb:canary', 6, 'downstream'), 'right', 'word', { text: TEXT });
    expect(byWord.extent.offset).toBe(5);
    expect(byWord.extent.affinity).toBe('upstream');
    // المرآة: «left» الكلمي بصري يساراً = منطقياً للأمام — يقفز إلى حد الكلمة التالي 6→13
    const wordLeft = extendByNav(res, collapseTo('tb:canary', 6, 'downstream'), 'left', 'word', { text: TEXT });
    expect(wordLeft.extent.offset).toBe(13);
    expect(wordLeft.extent.affinity).toBe('downstream');
    // والحرفي «left»: خطوة واحدة منطقياً للأمام 6→7 — نفس الجهة المنطقية للكلمي
    const charLeft = extendByNav(res, collapseTo('tb:canary', 6, 'downstream'), 'left', 'char');
    expect(charLeft.extent.offset).toBe(7);
    expect(charLeft.extent.affinity).toBe('upstream');
    // توثيق القرار (المضاد): paragraphDir=ltr صريح يُبطل العكس — الكلمي يعود منطقياً
    // خاماً («right» ⇒ منطقياً للأمام): 6→13 — فالافتراض rtl هو الذي يوحد لا العكس الأعمى
    const rawLtr = extendByNav(res, collapseTo('tb:canary', 6, 'downstream'), 'right', 'word', { text: TEXT, paragraphDir: 'ltr' });
    expect(rawLtr.extent.offset).toBe(13);
    expect(rawLtr.extent.affinity).toBe('downstream');
  });
});

// ══ (د) قصّ المدى المغطى — selection.ts selectionRects (CP1 · F01-b · NEW-16-F01-01) ══
describe('P16-G01 كناريات — selectionRects: قصّ المدى المغطى', () => {
  it('(د) «مرحبا␠␠␠»: selectAll(8) لا يرمي — مستطيل وحيد [559,600] والفجوة [5,8) غير المغطاة تُسقط', async () => {
    const text = 'مرحبا   ';
    const res = unwrapOk(await engine.layout(text, { w: 600, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start', autofit: false }));
    // المحرك القائم (layout.ts:748-749 — P11، مسجَّل ولا يُلمس) يبتلع ذيل الفراغات:
    // التغطية [0,5) < len=8 — جذر NEW-16-F01-01
    const L = res.lines[0]!;
    expect(L.logicalStart).toBe(0);
    expect(L.text).toBe('مرحبا');
    expect(L.logicalStart + L.text.length).toBe(5);
    const sel = selectAll('tb:canary', text.length); // anchor=0 · extent=8 (أقصى موضعين)
    expect(logicalRange(sel)).toEqual({ start: 0, end: 8 });
    // CP1 (F01-b · السلوك التوافقي): القصّ إلى المدى المغطى — كان selectAll ثم الرسم
    // ينهار SELECTION_OFFSET_NOT_COVERED (انهيار Ctrl+A الحقيقي الثلاثي في P16-F01)
    const rects = selectionRects(res, sel);
    expect(rects).toHaveLength(1); // حبر «مرحبا» وحده — الفجوة [5,8) سقطت لا قفزت صامتة
    expect(rects[0]!.line).toBe(0);
    expect(r2(rects[0]!.x0)).toBe(559);
    expect(r2(rects[0]!.x1)).toBe(600);
  });
});

// ══ (هـ) حارس القناة — computeTextLayout.ts (CP1 · F03-a) ══
describe('P16-G01 كناريات — قناة text:layout: حارس المدخل', () => {
  it('(هـ) computeTextLayout بطلب غير كائن ⇒ invalid مصنَّف (TEXT_NOT_STRING) — بلا لمس التبعيات ولا TypeError', async () => {
    // وكيل يرمي عند أي وصول إلى التبعيات: الحارس (computeTextLayout.ts:120) يسبق كل
    // استعمال لها — كانت «'blockId' in req» ترمي TypeError خاماً على غير الكائن (F03-a)
    const deps = new Proxy(
      {},
      {
        get() {
          throw new Error('CANARY_DEPS_TOUCHED');
        },
      },
    ) as unknown as TextLayoutDeps;
    for (const bad of [null, 42, 'طلب', []] as unknown as TextLayoutRequest[]) {
      const res = await computeTextLayout(deps, bad);
      // رد invalid مصنَّف بنمط TEXT_NOT_STRING القائم — لا Error مقذوف (NFR-T4-004)
      expect(res.layout.kind).toBe('invalid');
      if (res.layout.kind !== 'invalid') throw new Error('unreachable');
      expect(res.layout.issues[0]!.code).toBe('TEXT_NOT_STRING');
      expect(res.layout.issues[0]!.field).toBe('text');
      expect(res.source).toBeNull(); // الطلب لا يحمل نصاً أصلاً (عقد ipc.ts:180)
      expect(res.box).toEqual({ x: 0, y: 0, w: 0, h: 0 });
      expect(res.engineVersion).toBe(ENGINE_VERSION);
      expect(() => unwrapOk(res.layout)).toThrow('LAYOUT_INVALID');
    }
  });
});

// ══ (و) hitTest الفراغات المقدمة — hitTest.ts (CP1 · F01-a1 · NEW-16-F01-01) ══
describe('P16-G01 كناريات — hitTest: فراغات الصدارة المقدمة', () => {
  it('(و) «␠␠␠مقدمة»: hitTest عند y أقصى لا يرمي — تثبيت أطراف المستند 0/8 حرفياً', async () => {
    const text = '   مقدمة';
    const res = okLayout(unwrapOk(await engine.layout(text, { w: 600, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start', autofit: false })));
    // المحرك القائم (layout.ts:741-743 — P11) يقفز صدارة الفراغات: السطر يبدأ عند 3 لا 0
    const L = res.lines[0]!;
    expect(L.logicalStart).toBe(3);
    expect(L.text).toBe('مقدمة');
    // y فوق قمة الحبر المقدَّرة: قبل أول حد منطقي — offset=0 داخل الفجوة المقدمة بلا رمي
    const top = hitTest(res, 300, -9999);
    expect(top).toEqual({ offset: 0, line: 0, affinity: 'downstream', boundary: 'leading' });
    // y تحت قاع الحبر: بعد آخر حد منطقي — totalLen = 3+5 = 8 = طول النص كاملاً
    const bottom = hitTest(res, 300, 999999);
    expect(bottom).toEqual({ offset: 8, line: 0, affinity: 'upstream', boundary: 'trailing' });
    // نقرة داخل النطاق عند حافة اليسار البصرية (نهاية RTL المنطقية): 8 أيضاً — بلا TypeError
    const mid = hitTest(res, 550, L.baselineY);
    expect(mid.offset).toBe(8);
    expect(mid.affinity).toBe('upstream');
  });
});
