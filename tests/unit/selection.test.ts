// selection.test.ts — اختبار الوحدة النقية src/shared/editor/selection.ts (هبوط P16-D03)
// المرحلة 16 · FR-T4-013 · P16-E05. كل التوقعات أرقام حرفية من probes/P16-D03.out.txt
// (T1-21 selectionRects بالأرقام الحرفية · عبر الأسطر T1-22 · الكلمات · السحب العكسي ·
// replacementRange · الحواف العشر · الكاشيدا · الحتمية).
// نمط استدعاء المحرك حرفياً من tests/unit/cluster-map.test.ts وtypography-corpus.test.ts:561:
//   ShapingService.create(NASKH) → FontRegistry.create(FONTS_DIR)
//   → new TextLayoutEngine(shaper, NASKH, registry) → engine.layout(text, box, style) → unwrapOk.
import { describe, expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { NASKH, FONTS_DIR } from '../helpers/context';
import { deriveStops, caretAnchor, homeEnd } from '@shared/editor/caretModel';
import {
  logicalRange, isCollapsed, isBackwards, collapseTo, selectAll,
  updateFromDrag, extendTo, extendByNav, wordAt, selectionRects, replacementRange,
} from '@shared/editor/selection';
import type { TextSelection, HitResult, SelectionRect } from '@shared/editor/selection';
import type { TextLayoutResult } from '@shared/typesetting/model';

// ── الكوربوس (T1-21/22/23 كما يقرأه مسبار D03) ──
const corpus = JSON.parse(
  readFileSync(join(process.cwd(), 'tests', 'fixtures', 'typography-corpus', 'corpus.json'), 'utf8'),
) as { tier1Bidi: Array<{ id: string; text: string; base: 'rtl' | 'ltr' }> };
const T21 = corpus.tier1Bidi.find((e) => e.id === 'T1-21')!;
const T22 = corpus.tier1Bidi.find((e) => e.id === 'T1-22')!;
const T23 = corpus.tier1Bidi.find((e) => e.id === 'T1-23')!;

const ID = 'tb:e05';
const r2 = (n: number) => Math.round(n * 100) / 100;
const eq2 = (a: number, b: number) => r2(a) === r2(b);

/** قالب النمط الأساسي (تعليمة D03): fontSize=20 · minFontSize=8 · lineHeight=1.5 */
const STYLE = (direction: 'rtl' | 'ltr') => ({
  fontSize: 20, minFontSize: 8, lineHeight: 1.5 as const,
  align: 'start' as const, direction, autofit: false,
});

let engine: TextLayoutEngine;
let ascPx: number;
let descPx: number;
const RECT_OPTS = { ascPx: 21.38, descPx: 12.68 };

beforeAll(async () => {
  const shaper = await ShapingService.create(NASKH);
  const registry = FontRegistry.create(FONTS_DIR);
  engine = new TextLayoutEngine(shaper, NASKH, registry); // نمط B01/D01 (fallback SC للـCJK)
  const metrics = await shaper.fontMetrics(NASKH); // hhea للخط الأساس (C03 §3.3)
  ascPx = (metrics.ascender / metrics.upem) * 20;
  descPx = (-metrics.descender / metrics.upem) * 20;
});

const layout = async (text: string, base: 'rtl' | 'ltr', w = 600, h = 80) =>
  unwrapOk(await engine.layout(text, { w, h }, STYLE(base)));

/** صانع تحديد قياسي: anchor عند a (downstream) وextent عند b (upstream) — منهج D03 */
function mkSel(a: number, b: number, blockId = ID): TextSelection {
  return { blockId, anchor: { offset: a, affinity: 'downstream' }, extent: { offset: b, affinity: 'upstream' } };
}
/** صانع hit اصطناعي على حد جرافيم (عقد B01 §4) */
const H = (offset: number, blockId = ID): HitResult => ({ blockId, offset, affinity: 'downstream' });

/** مقارنة مستطيلات التحديد بجدول [x0,x1] حرفي (بمنزلتين) */
function expectRects(rects: SelectionRect[], expected: Array<[number, number]>): void {
  expect(rects.length).toBe(expected.length);
  for (let i = 0; i < expected.length; i++) {
    expect(eq2(rects[i]!.x0, expected[i]![0])).toBe(true);
    expect(eq2(rects[i]!.x1, expected[i]![1])).toBe(true);
  }
}

// مشيا T1-23 المقيسان (B01)
const T23_RIGHT = [23, 22, 21, 20, 19, 18, 17, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 4, 3, 2, 1, 0];
const T23_LEFT = [0, 1, 2, 3, 4, 5, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 17, 18, 19, 20, 21, 22, 23];

describe('selection — selectionRects على T1-21 «١٢٣٫٤٥␠/␠123.45» (w=600×80 · fs=20)', () => {
  let r21: TextLayoutResult;
  beforeAll(async () => {
    r21 = await layout(T21.text, T21.base);
  });

  it('الأرضية الحرفية: المقاطع الثلاثة «123.45»@478+59 · «␠/␠»@537+14 · «١٢٣٫٤٥»@551+49 · width=122 · off6[600‖551] · off9[537‖478]', () => {
    const L = r21.lines[0]!;
    expect(r21.lines.length).toBe(1);
    expect(L.segments.length).toBe(3);
    expect(eq2(L.segments[0]!.x, 478)).toBe(true);
    expect(eq2(L.segments[0]!.width, 59)).toBe(true);
    expect(eq2(L.segments[1]!.x, 537)).toBe(true);
    expect(eq2(L.segments[1]!.width, 14)).toBe(true);
    expect(eq2(L.segments[2]!.x, 551)).toBe(true);
    expect(eq2(L.segments[2]!.width, 49)).toBe(true);
    expect(eq2(L.width, 122)).toBe(true);
    const st = deriveStops(L, 0);
    expect(st.length).toBe(16);
    expect(eq2(st.find((s) => s.off === 6)!.trailX!, 600)).toBe(true);
    expect(eq2(st.find((s) => s.off === 6)!.leadX!, 551)).toBe(true);
    expect(eq2(st.find((s) => s.off === 9)!.trailX!, 537)).toBe(true);
    expect(eq2(st.find((s) => s.off === 9)!.leadX!, 478)).toBe(true);
  });

  it('نطاقات الـruns: [0,6)⇒[551,600] · [9,15)⇒[478,537] · [6,9)⇒[537,551]', () => {
    expectRects(selectionRects(r21, mkSel(0, 6), RECT_OPTS), [[551, 600]]);
    expectRects(selectionRects(r21, mkSel(9, 15), RECT_OPTS), [[478, 537]]);
    expectRects(selectionRects(r21, mkSel(6, 9), RECT_OPTS), [[537, 551]]);
  });

  it('دمج المتلامس داخل السطر: [0,9) ⇒ [537,600] (B|A عند 551) · [6,15) ⇒ [478,551] (C|B عند 537)', () => {
    expectRects(selectionRects(r21, mkSel(0, 9), RECT_OPTS), [[537, 600]]);
    expectRects(selectionRects(r21, mkSel(6, 15), RECT_OPTS), [[478, 551]]);
  });

  it('الجوهر [3,11) ⇒ ثلاثة مستطيلات {478,500}{537,551}{578,600} (ضد صندوق الإحاطة)', () => {
    const rects = selectionRects(r21, mkSel(3, 11), RECT_OPTS);
    expectRects(rects, [[478, 500], [537, 551], [578, 600]]);
    // الحبر المحدد 58px والفجوتان [500,537)+[551,578) غير محددتين 64px — المجموع 122=عرض السطر
    const ink = (500 - 478) + (551 - 537) + (600 - 578);
    const gaps = (537 - 500) + (578 - 551);
    expect(ink).toBe(58);
    expect(gaps).toBe(64);
    expect(ink + gaps).toBe(122); // الإحاطة 478–600 كانت ستطخ 64px نصاً غير محدد (FR-T4-013)
  });

  it('selectAll(15) ⇒ مستطيل واحد [478,600] بعرض المحتوى 122 · y=baseline∓hhea (0/34.06) · بلا opts الاحتياط (5.38/26.38) · المنهار ⇒ []', () => {
    const rects = selectionRects(r21, selectAll(ID, 15), RECT_OPTS);
    expectRects(rects, [[478, 600]]);
    expect(eq2(rects[0]!.x1 - rects[0]!.x0, 122)).toBe(true);
    expect(eq2(rects[0]!.y0, r21.lines[0]!.baselineY - ascPx)).toBe(true);
    expect(eq2(rects[0]!.y1, r21.lines[0]!.baselineY + descPx)).toBe(true);
    expect(eq2(rects[0]!.y0, 0)).toBe(true);
    expect(eq2(rects[0]!.y1, 34.06)).toBe(true);
    const noOpts = selectionRects(r21, selectAll(ID, 15));
    expect(eq2(noOpts[0]!.y0, r21.lines[0]!.baselineY - 16)).toBe(true);
    expect(eq2(noOpts[0]!.y1, r21.lines[0]!.baselineY + 5)).toBe(true);
    expect(selectionRects(r21, collapseTo(ID, 7))).toEqual([]);
  });

  it('T1-23 [4,12) ⇒ مستطيلان [432,514][560,564] بفجوة «.com» 46px', async () => {
    const r23 = await layout(T23.text, T23.base);
    const rects = selectionRects(r23, mkSel(4, 12), RECT_OPTS);
    expectRects(rects, [[432, 514], [560, 564]]);
    expect(eq2(rects[1]!.x0 - rects[0]!.x1, 46)).toBe(true);
  });

  it('إسقاط affinity من العرض: [0,6) و[6,9) و[3,11) بكل توليفات affinity ⇒ نفس المستطيلات', () => {
    const sA: TextSelection = { blockId: ID, anchor: { offset: 0, affinity: 'downstream' }, extent: { offset: 6, affinity: 'upstream' } };
    const sB: TextSelection = { blockId: ID, anchor: { offset: 0, affinity: 'upstream' }, extent: { offset: 6, affinity: 'downstream' } };
    expect(JSON.stringify(selectionRects(r21, sA, RECT_OPTS))).toBe(JSON.stringify(selectionRects(r21, sB, RECT_OPTS)));
    const sC: TextSelection = { blockId: ID, anchor: { offset: 6, affinity: 'upstream' }, extent: { offset: 9, affinity: 'downstream' } };
    const sD: TextSelection = { blockId: ID, anchor: { offset: 6, affinity: 'downstream' }, extent: { offset: 9, affinity: 'upstream' } };
    expect(JSON.stringify(selectionRects(r21, sC, RECT_OPTS))).toBe(JSON.stringify(selectionRects(r21, sD, RECT_OPTS)));
    expect(eq2(selectionRects(r21, sC, RECT_OPTS)[0]!.x0, 537)).toBe(true);
    const sE: TextSelection = { blockId: ID, anchor: { offset: 3, affinity: 'upstream' }, extent: { offset: 11, affinity: 'upstream' } };
    expect(JSON.stringify(selectionRects(r21, sE, RECT_OPTS))).toBe(JSON.stringify(selectionRects(r21, mkSel(3, 11), RECT_OPTS)));
  });
});

describe('selection — wordAt (dblclick): حدود UAX#29 مستقلة عن الـruns', () => {
  it('T1-21: wordAt(0/5)={0,6} · (6)={6,7} · (7)={7,8} · (8)={8,9} · (9/14/15)={9,15} · النص الفارغ {0,0}', () => {
    const t = T21.text;
    expect(wordAt(t, 0)).toEqual({ start: 0, end: 6 });
    expect(wordAt(t, 5)).toEqual({ start: 0, end: 6 });
    expect(wordAt(t, 6)).toEqual({ start: 6, end: 7 });
    expect(wordAt(t, 7)).toEqual({ start: 7, end: 8 });
    expect(wordAt(t, 8)).toEqual({ start: 8, end: 9 });
    expect(wordAt(t, 9)).toEqual({ start: 9, end: 15 });
    expect(wordAt(t, 14)).toEqual({ start: 9, end: 15 });
    expect(wordAt(t, 15)).toEqual({ start: 9, end: 15 });
    expect(wordAt('', 0)).toEqual({ start: 0, end: 0 });
  });

  it('T1-23: (0/3)={0,4} · (4)={4,5} · (7/12)={5,16} · (16)={16,17} · (18/22)={17,23}', () => {
    const t = T23.text;
    expect(wordAt(t, 0)).toEqual({ start: 0, end: 4 });
    expect(wordAt(t, 3)).toEqual({ start: 0, end: 4 });
    expect(wordAt(t, 4)).toEqual({ start: 4, end: 5 });
    expect(wordAt(t, 7)).toEqual({ start: 5, end: 16 });
    expect(wordAt(t, 12)).toEqual({ start: 5, end: 16 });
    expect(wordAt(t, 16)).toEqual({ start: 16, end: 17 });
    expect(wordAt(t, 18)).toEqual({ start: 17, end: 23 });
    expect(wordAt(t, 22)).toEqual({ start: 17, end: 23 });
  });

  it('سحب كلمي بعد dblclick: الامتداد عند نهايات الكلمات {6,7,8,9,15} (أمامي) وبداياتها {0,6,7,8,9} (عكسي) حصراً', () => {
    const t = T21.text;
    const wordEnds = new Set<number>();
    for (let o = 0; o <= 15; o++) wordEnds.add(updateFromDrag(H(0), H(o), 'word', { text: t }).extent.offset);
    expect([...wordEnds].sort((a, b) => a - b)).toEqual([6, 7, 8, 9, 15]);
    const wordStarts = new Set<number>();
    for (let o = 0; o <= 14; o++) wordStarts.add(updateFromDrag(H(15), H(o), 'word', { text: t }).extent.offset);
    expect([...wordStarts].sort((a, b) => a - b)).toEqual([0, 6, 7, 8, 9]);
  });
});

describe('selection — عبر الأسطر: T1-22 «عربي␠你好世界␠عربي» بصندوق w=120 (كسر داخل جزيرة CJK)', () => {
  let r22: TextLayoutResult;
  beforeAll(async () => {
    r22 = await layout(T22.text, T22.base, 120, 120);
  });

  it('سطران بإزاحة كسر مشتركة off=8 · off8 trail=79 (سطر0) وlead=100 (سطر1) · مرساتا off2=102 وoff12=78', () => {
    expect(r22.lines.length).toBe(2);
    expect(r22.lines[1]!.logicalStart).toBe(8);
    expect(r22.lines[0]!.text).toBe('عربي 你好世');
    expect(r22.lines[1]!.text).toBe('界 عربي');
    const st0 = deriveStops(r22.lines[0]!, 0);
    const st1 = deriveStops(r22.lines[1]!, 1);
    expect(st0[st0.length - 1]!.off).toBe(8);
    expect(eq2(st0[st0.length - 1]!.trailX!, 79)).toBe(true);
    expect(st1[0]!.off).toBe(8);
    expect(eq2(st1[0]!.leadX!, 100)).toBe(true);
    const up8 = caretAnchor(r22, 8, 'upstream');
    const dn8 = caretAnchor(r22, 8, 'downstream');
    expect(up8!.line).toBe(0);
    expect(eq2(up8!.x, 79)).toBe(true);
    expect(dn8!.line).toBe(1);
    expect(eq2(dn8!.x, 100)).toBe(true);
    expect(eq2(st0.find((s) => s.off === 2)!.leadX ?? 0, 102)).toBe(true);
    expect(eq2(st1.find((s) => s.off === 12)!.leadX ?? 0, 78)).toBe(true);
  });

  it('T1-22 [2,12) ⇒ مستطيلان [19,102][78,120] · مرساتا off8 نقطتا تلامس داخليتان · نطاقا y', () => {
    const rects = selectionRects(r22, mkSel(2, 12), RECT_OPTS);
    expectRects(rects, [[19, 102], [78, 120]]);
    expect(79 > rects[0]!.x0 && 79 < rects[0]!.x1).toBe(true);
    expect(100 > rects[1]!.x0 && 100 < rects[1]!.x1).toBe(true);
    expect(rects[0]!.line).toBe(0);
    expect(rects[1]!.line).toBe(1);
    expect(eq2(rects[0]!.y0, r22.lines[0]!.baselineY - ascPx)).toBe(true);
    expect(eq2(rects[1]!.y0, r22.lines[1]!.baselineY - ascPx)).toBe(true);
    expect(eq2(rects[1]!.y1, r22.lines[1]!.baselineY + descPx)).toBe(true);
  });

  it('الأسطر الوسيطة كاملة (w=80 → 3 أسطر): selectAll ⇒ 3 مستطيلات بعرض المحتوى [19,80][20,80][43,80] · [1,13) السطر الأوسط [20,80] كاملاً', async () => {
    let chosen: TextLayoutResult | null = null;
    let usedW = 0;
    for (const w of [110, 100, 95, 90, 85, 80, 75, 70, 65, 60]) {
      const r = await layout(T22.text, T22.base, w, 200);
      const monotone = r.lines.every((L, i) => i === 0 || L.logicalStart >= r.lines[i - 1]!.logicalStart + r.lines[i - 1]!.text.length);
      if (r.lines.length >= 3 && monotone) { chosen = r; usedW = w; break; }
    }
    expect(chosen).not.toBeNull();
    expect(usedW).toBe(80);
    expect(chosen!.lines.length).toBe(3);
    const fullOf = (i: number) => {
      const L = chosen!.lines[i]!;
      return [Math.min(...L.segments.map((s) => s.x)), Math.max(...L.segments.map((s) => s.x + s.width))] as [number, number];
    };
    const rectsAll = selectionRects(chosen!, selectAll(ID, T22.text.length), RECT_OPTS);
    expect(rectsAll.length).toBe(3);
    expectRects(rectsAll, [fullOf(0), fullOf(1), fullOf(2)]);
    expectRects(rectsAll, [[19, 80], [20, 80], [43, 80]]);
    // تحديد جزئي يعبر الأسطر: السطر الأوسط مغطى كاملاً ولا دمج عبر أسطر أبداً
    const rectsP = selectionRects(chosen!, mkSel(1, 13), RECT_OPTS);
    const midRect = rectsP.find((r) => r.line === 1);
    expect(midRect).not.toBeUndefined();
    expect(eq2(midRect!.x0, fullOf(1)[0])).toBe(true);
    expect(eq2(midRect!.x1, fullOf(1)[1])).toBe(true);
    expect(new Set(rectsP.map((r) => r.line)).size).toBe(3);
  });

  it('Shift+ArrowDown من extent=8@79 (upstream) ⇒ أقرب حد أفقي off=12@78 (Δ=1px) — إزاحة غير رتيبة جائزة', () => {
    const selV0: TextSelection = { blockId: ID, anchor: { offset: 2, affinity: 'downstream' }, extent: { offset: 8, affinity: 'upstream' } };
    const selV1 = extendByNav(r22, selV0, 'down', 'line');
    expect(selV1.extent.offset).toBe(12);
    const xV = caretAnchor(r22, 12, selV1.extent.affinity)!.x;
    expect(eq2(xV, 78)).toBe(true);
    expect(eq2(Math.abs(xV - 79), 1)).toBe(true);
    expect(selV1.anchor.offset).toBe(2);
    expect(selV1.granularity).toBe('line');
  });
});

describe('selection — extendByNav: يمشي B01 المقيسة (char/word/line) والـanchor ثابت', () => {
  let r23: TextLayoutResult;
  let r21: TextLayoutResult;
  beforeAll(async () => {
    r23 = await layout(T23.text, T23.base);
    r21 = await layout(T21.text, T21.base);
  });

  it('T1-23 Shift+ArrowRight من extent=23: 24 موقفاً بالتسلسل الحرفي وكل خطوة حركة مرئية (x يتزايد بـ>EPS)', () => {
    let sel = collapseTo(ID, 23, 'upstream');
    const seqR: number[] = [23];
    const xsR: number[] = [caretAnchor(r23, 23, 'upstream')!.x];
    for (let k = 0; k < 40 && seqR.length < T23_RIGHT.length; k++) {
      sel = extendByNav(r23, sel, 'right', 'char');
      if (sel.extent.offset === seqR[seqR.length - 1]) break;
      seqR.push(sel.extent.offset);
      xsR.push(caretAnchor(r23, sel.extent.offset, sel.extent.affinity)!.x);
    }
    expect(seqR).toEqual(T23_RIGHT);
    // كل خطوة حركة مرئية: x يتزايد بـ>EPS عبر حدود الـruns (CARET_EPS=0.02)
    expect(xsR.every((x, i) => i === 0 || x > xsR[i - 1]! + 0.02)).toBe(true);
  });

  it('T1-23 Shift+ArrowLeft من extent=0: 24 موقفاً بالتسلسل الحرفي والـanchor ثابت عند 23 (معكوس)', () => {
    let selL = collapseTo(ID, 0, 'downstream');
    const seqL: number[] = [0];
    for (let k = 0; k < 40 && seqL.length < T23_LEFT.length; k++) {
      selL = extendByNav(r23, selL, 'left', 'char');
      if (selL.extent.offset === seqL[seqL.length - 1]) break;
      seqL.push(selL.extent.offset);
    }
    expect(seqL).toEqual(T23_LEFT);
    // الـanchor ثابت والتحديد معكوس مخزّن كما هو (من مشي اليمين أعلاه — إعادة المشي نفسها)
    let sel = collapseTo(ID, 23, 'upstream');
    for (let k = 0; k < 40; k++) {
      const next = extendByNav(r23, sel, 'right', 'char');
      if (next.extent.offset === sel.extent.offset) break;
      sel = next;
    }
    expect(sel.anchor.offset).toBe(23);
    expect(isBackwards(sel)).toBe(true);
    expect(sel.granularity).toBe('char');
    expect(logicalRange(sel)).toEqual({ start: 0, end: 23 });
  });

  // [P16-CP1 · F01-a2]: التوقع القديم كان يحمل السلوك المعيب (الكلمي منطقيًً خامًً بينما char/line بصريان —
  // في RTL كان Ctrl+ArrowRight يعاكس ArrowRight). التوقع الجديد أدقَّ: الحركة الكلمية بصرية
  // تمامًً كأختيها — يميناً بصرياً = منطقياً للخلف في RTL:
  // 23→17→16→5→4→0→0 (ثبات عند الطرف البصري) · ويساراً = للأمام: 0→4→5→16→17→23→23.
  it('Ctrl+Shift+Arrows (word): بصرياً يميناً 23→17→16→5→4→0→0 ويساراً 0→4→5→16→17→23→23 (حدود UAX#29)', () => {
    const wbCases: Array<[number, 'left' | 'right', number]> = [
      [23, 'right', 17], [17, 'right', 16], [16, 'right', 5], [5, 'right', 4], [4, 'right', 0], [0, 'right', 0],
      [0, 'left', 4], [4, 'left', 5], [5, 'left', 16], [16, 'left', 17], [17, 'left', 23], [23, 'left', 23],
    ];
    for (const [o, d, want] of wbCases) {
      const s0 = collapseTo(ID, o, d === 'right' ? 'downstream' : 'upstream');
      const s1 = extendByNav(r23, s0, d, 'word', { text: T23.text });
      expect(s1.extent.offset).toBe(want);
      expect(s1.granularity).toBe('word');
    }
    // الرصانة البصرية (الدليل على أدقية التوقع الجديد): مشي الكلمة يميناً
    // يتزاكم بلا انعكاس — x يتزايد رتبيًً (نفس قانون مشي 'char' أعلاه).
    // (16 و 5 تتقاسمان مرساة الحد 560 بين الفارغة/example.com — جائز بالبنية)
    const walkR = [23, 17, 16, 5, 4, 0];
    const xs = walkR.map((o) => caretAnchor(r23, o, 'upstream')!.x);
    expect(xs).toEqual([387, 428, 560, 560, 564, 600]); // رقم المسبار الحرفي
    expect(xs.every((x, i) => i === 0 || x >= xs[i - 1]! - 0.001)).toBe(true); // رتاتة بصرية غير تنازلية
  });

  it('Shift+Home/End بصريان: T1-21 Home ⇒ extent off9@478 · End ⇒ off6@600 (والمرجعيان homeEnd)', () => {
    const sHome = extendByNav(r21, mkSel(3, 11), 'left', 'line');
    const xHome = caretAnchor(r21, sHome.extent.offset, sHome.extent.affinity);
    expect(sHome.extent.offset).toBe(9);
    expect(eq2(xHome!.x, 478)).toBe(true);
    expect(sHome.granularity).toBe('line');
    const sEnd = extendByNav(r21, mkSel(3, 11), 'right', 'line');
    const xEnd = caretAnchor(r21, sEnd.extent.offset, sEnd.extent.affinity);
    expect(sEnd.extent.offset).toBe(6);
    expect(eq2(xEnd!.x, 600)).toBe(true);
    const hRef = homeEnd(r21, 0, 'home');
    const eRef = homeEnd(r21, 0, 'end');
    expect(hRef!.offset).toBe(9);
    expect(eq2(hRef!.x, 478)).toBe(true);
    expect(eRef!.offset).toBe(6);
    expect(eq2(eRef!.x, 600)).toBe(true);
  });
});

describe('selection — anchor/extent: السحب العكسي · shift+click · dblclick الكلمي · selectAll/collapse', () => {
  it('السحب العكسي: anchor يثبت عند 10 وextent=3 مخزّناً معكوساً · logicalRange={3,10} عند التقييم فقط · العودة إلى 7', () => {
    const d1 = updateFromDrag(H(10), H(3));
    expect(d1.anchor.offset).toBe(10);
    expect(d1.extent.offset).toBe(3);
    expect(isBackwards(d1)).toBe(true);
    expect(isCollapsed(d1)).toBe(false);
    expect(logicalRange(d1)).toEqual({ start: 3, end: 10 });
    const before = JSON.stringify(d1);
    logicalRange(d1);
    isBackwards(d1);
    expect(JSON.stringify(d1)).toBe(before); // النداءات الاشتقاقية لا تحوّل الحالة
    const d2 = updateFromDrag(H(10), H(7));
    expect(d2.anchor.offset).toBe(10);
    expect(d2.extent.offset).toBe(7);
    expect(logicalRange(d2)).toEqual({ start: 7, end: 10 });
  });

  it('shift+click يمدّ من الـanchor: [3,10)+20 ⇒ [3,20) · +1 ⇒ معكوس [1,3) · +5 ⇒ أمامي [3,5) · على الـanchor ⇒ انهيار', () => {
    const base = updateFromDrag(H(3), H(10));
    const e1 = extendTo(base, H(20));
    expect(e1.anchor.offset).toBe(3);
    expect(e1.extent.offset).toBe(20);
    expect(logicalRange(e1)).toEqual({ start: 3, end: 20 });
    const e2 = extendTo(e1, H(1));
    expect(e2.anchor.offset).toBe(3);
    expect(e2.extent.offset).toBe(1);
    expect(isBackwards(e2)).toBe(true);
    expect(logicalRange(e2)).toEqual({ start: 1, end: 3 });
    const e3 = extendTo(e2, H(5));
    expect(e3.anchor.offset).toBe(3);
    expect(e3.extent.offset).toBe(5);
    expect(isBackwards(e3)).toBe(false);
    expect(logicalRange(e3)).toEqual({ start: 3, end: 5 });
    const eSelf = extendTo(base, H(3));
    expect(isCollapsed(eSelf)).toBe(true);
  });

  it('dblclick الكلمي: [5,16) بgranularity=word · سحب كلمي أمامي [5,16) · عكسي [5,23) · خام بلا granularity', () => {
    const t23 = T23.text;
    const dbl = updateFromDrag(H(7), H(7), 'word', { text: t23 });
    expect(dbl.anchor.offset).toBe(5);
    expect(dbl.extent.offset).toBe(16);
    expect(dbl.granularity).toBe('word');
    expect(logicalRange(dbl)).toEqual({ start: 5, end: 16 });
    const wFwd = updateFromDrag(H(7), H(9), 'word', { text: t23 });
    expect(wFwd.anchor.offset).toBe(5);
    expect(wFwd.extent.offset).toBe(16);
    const wBwd = updateFromDrag(H(18), H(6), 'word', { text: t23 });
    expect(wBwd.anchor.offset).toBe(23);
    expect(wBwd.extent.offset).toBe(5);
    expect(logicalRange(wBwd)).toEqual({ start: 5, end: 23 });
    const plain = updateFromDrag(H(7), H(9));
    expect(plain.granularity).toBeUndefined();
    expect(plain.anchor.offset).toBe(7);
    expect(plain.extent.offset).toBe(9);
  });

  it('selectAll(15)/collapseTo(7)/التحديد المعكوس ⇒ نفس مستطيلات [3,11) الثلاثة', async () => {
    const r21 = await layout(T21.text, T21.base);
    const sa = selectAll(ID, 15);
    expect(sa.anchor).toEqual({ offset: 0, affinity: 'downstream' });
    expect(sa.extent).toEqual({ offset: 15, affinity: 'upstream' });
    expect(isCollapsed(sa)).toBe(false);
    const co = collapseTo(ID, 7);
    expect(co.anchor.offset).toBe(7);
    expect(co.extent.offset).toBe(7);
    expect(co.granularity).toBeUndefined();
    expect(isCollapsed(co)).toBe(true);
    const inv = mkSel(11, 3);
    expect(JSON.stringify(selectionRects(r21, inv, RECT_OPTS))).toBe(JSON.stringify(selectionRects(r21, mkSel(3, 11), RECT_OPTS)));
  });
});

describe('selection — IME (replacementRange) والحواف العشر من C03-§7', () => {
  let r21: TextLayoutResult;
  beforeAll(async () => {
    r21 = await layout(T21.text, T21.base);
  });

  it('replacementRange: المنهار ⇒ null · [3,11) ⇒ {3,11} · معكوس ⇒ {3,11} · التزام تركيب len=4 ⇒ انهيار إلى 7', () => {
    expect(replacementRange(collapseTo(ID, 7))).toBeNull();
    const rr = replacementRange(mkSel(3, 11));
    expect(rr).toEqual({ start: 3, end: 11 });
    expect(replacementRange(mkSel(11, 3))).toEqual({ start: 3, end: 11 });
    const after = collapseTo(ID, rr!.start + 4, 'downstream');
    expect(isCollapsed(after)).toBe(true);
    expect(after.extent.offset).toBe(7);
    expect(after.extent.affinity).toBe('downstream');
  });

  it('الحواف 1-6: len=0 منهار و[] · empty ⇒ [] · التحديد الكامل مستطيع واحد · affinity محايدة · معكوس كما هو · انهيار بaffinity مختلفة · granularity تُمسح', () => {
    const sa0 = selectAll(ID, 0);
    expect(isCollapsed(sa0)).toBe(true);
    expect(selectionRects(r21, sa0)).toEqual([]);
    const emptyOutcome = { kind: 'empty', fontSize: 20 } as unknown as TextLayoutResult;
    expect(selectionRects(emptyOutcome, sa0)).toEqual([]);
    expect(selectionRects(r21, selectAll(ID, 15), RECT_OPTS).length).toBe(1);
    const sA: TextSelection = { blockId: ID, anchor: { offset: 0, affinity: 'downstream' }, extent: { offset: 6, affinity: 'upstream' } };
    const sB: TextSelection = { blockId: ID, anchor: { offset: 0, affinity: 'upstream' }, extent: { offset: 6, affinity: 'downstream' } };
    expect(JSON.stringify(selectionRects(r21, sA, RECT_OPTS))).toBe(JSON.stringify(selectionRects(r21, sB, RECT_OPTS)));
    const s4 = mkSel(11, 3);
    logicalRange(s4);
    isBackwards(s4);
    expect(s4.anchor.offset).toBe(11);
    expect(s4.extent.offset).toBe(3);
    const diff: TextSelection = { blockId: ID, anchor: { offset: 7, affinity: 'upstream' }, extent: { offset: 7, affinity: 'downstream' } };
    expect(isCollapsed(diff)).toBe(true);
    expect(collapseTo(ID, 5).granularity).toBeUndefined();
    expect(updateFromDrag(H(3), H(9)).granularity).toBeUndefined();
  });

  it('الحافة 7 (صندوق جديد w=700): [3,11) ⇒ ثلاثة مستطيلات مزاحة +100 {578,600}{637,651}{678,700} · selectAll ⇒ [578,700]', async () => {
    const r21b = await layout(T21.text, T21.base, 700, 80);
    expectRects(selectionRects(r21b, mkSel(3, 11), RECT_OPTS), [[578, 600], [637, 651], [678, 700]]);
    const rectsB = selectionRects(r21b, selectAll(ID, 15), RECT_OPTS);
    expectRects(rectsB, [[578, 700]]);
    expect(eq2(rectsB[0]!.x1 - rectsB[0]!.x0, 122)).toBe(true); // نفس عرض المحتوى — الإزاحات منطقية بقت
  });

  it('الحواف 8-9: انهيار إلى بداية نطاق الأمر العكسي · blockId غريب ⇒ انهيار عند hit الجديد', () => {
    const afterDel = collapseTo(ID, Math.min(3, 9), 'downstream');
    expect(isCollapsed(afterDel)).toBe(true);
    expect(afterDel.extent.offset).toBe(3);
    const x1 = updateFromDrag(H(10, 'tb:a'), H(3, 'tb:b'));
    expect(x1.blockId).toBe('tb:b');
    expect(isCollapsed(x1)).toBe(true);
    expect(x1.extent.offset).toBe(3);
    const x2 = extendTo(mkSel(3, 10, 'tb:a'), H(7, 'tb:b'));
    expect(x2.blockId).toBe('tb:b');
    expect(isCollapsed(x2)).toBe(true);
    expect(x2.extent.offset).toBe(7);
  });

  // [P16-CP1 · F01-b]: التوقع القديم للجزء الثاني ([0,9) يرمي) كان يحمل السلوك المعيب:
  // المحرك لا يغطي [الصدارة/الذيل المبتلعة] والانقطاع الصاخب كان ينهار selectAll (NEW-16-F01-01).
  // التوقع الجديد أدقَّ: المدى يُقصَّ إلى المدى المغطى بالأسطر — [0,9) على
  // «سُلِّمَ» (التغطية [0,7]) يعادل بالبت [0,7) بلا رمي.
  it('الحافة 10: [1,3) على «سُلِّمَ» ⇒ SELECTION_OFFSET_NOT_ON_GRAPHEME_BOUNDARY:1 (فشل صاخب قائم) · [0,9) يُقصَّ إلى التغطية [0,7)', async () => {
    const rSul = await engine.layout('سُلِّمَ', { w: 200, h: 80 }, STYLE('rtl')).then(unwrapOk);
    expect(() => selectionRects(rSul, mkSel(1, 3), RECT_OPTS)).toThrowError('SELECTION_OFFSET_NOT_ON_GRAPHEME_BOUNDARY:1');
    const coverEnd = rSul.lines[rSul.lines.length - 1]!.logicalStart + rSul.lines[rSul.lines.length - 1]!.text.length;
    expect(coverEnd).toBe(7);
    expect(JSON.stringify(selectionRects(rSul, mkSel(0, 9), RECT_OPTS))).toBe(JSON.stringify(selectionRects(rSul, mkSel(0, 7), RECT_OPTS)));
  });

  it('كاشيدا الضبط: selectAll ⇒ مستطيل لكل سطر بعرض محتواه [0,152.28][104.28,152.28] · جزئي [ls,ls+2) ⇒ [130.28,152.28]', async () => {
    const KTEXT = 'بسم الله الرحمن الرحيم';
    const nat = unwrapOk(await engine.layout(KTEXT, { w: 4000, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start' }));
    const Wn = nat.lines[0]!.width;
    let found: TextLayoutResult | null = null;
    let usedW = 0;
    for (const f of [0.94, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7]) {
      const w = Wn * f;
      const r = unwrapOk(await engine.layout(KTEXT, { w, h: 200 }, { fontSize: 20, direction: 'rtl', align: 'justify' }));
      if (r.fontWarnings?.some((x) => x.startsWith('KASHIDA_JUSTIFIED_LINE'))) { found = r; usedW = w; break; }
    }
    expect(found).not.toBeNull();
    expect(eq2(usedW, 152.28)).toBe(true);
    const stopsK = deriveStops(found!.lines[0]!, 0);
    expect(stopsK.length).toBe(16); // أرضية D01 تعمل هنا (لا CARET_LAYOUT_INVARIANT)
    const rectsK = selectionRects(found!, selectAll(ID, KTEXT.length), RECT_OPTS);
    const fullOf = (i: number) => {
      const L = found!.lines[i]!;
      return [Math.min(...L.segments.map((s) => s.x)), Math.max(...L.segments.map((s) => s.x + s.width))] as [number, number];
    };
    expect(rectsK.length).toBe(found!.lines.length);
    expectRects(rectsK, found!.lines.map((_, i) => fullOf(i)));
    expectRects(rectsK, [[0, 152.28], [104.28, 152.28]]);
    const Lk = found!.lines[0]!;
    const ls = Lk.logicalStart;
    const partial: TextSelection = { blockId: ID, anchor: { offset: ls, affinity: 'downstream' }, extent: { offset: ls + 2, affinity: 'upstream' } };
    const rectsP = selectionRects(found!, partial, RECT_OPTS);
    expectRects(rectsP, [[130.28, 152.28]]);
  });
});

describe('selection — الحتمية: نداءان متطابقان ⟵ JSON.stringify متساوٍ بالبت', () => {
  it('كل الدوال الأربع عشرة حتمية بالبت', async () => {
    const r21 = await layout(T21.text, T21.base);
    const r23 = await layout(T23.text, T23.base);
    const r22 = await layout(T22.text, T22.base, 120, 120);
    const pairs: Array<() => unknown> = [
      () => selectionRects(r21, mkSel(3, 11), RECT_OPTS),
      () => selectionRects(r21, selectAll(ID, 15), RECT_OPTS),
      () => selectionRects(r23, mkSel(4, 12), RECT_OPTS),
      () => selectionRects(r22, mkSel(2, 12), RECT_OPTS),
      () => wordAt(T21.text, 9),
      () => wordAt(T23.text, 16),
      () => extendByNav(r23, collapseTo(ID, 23, 'upstream'), 'right', 'char'),
      () => extendByNav(r23, collapseTo(ID, 5), 'right', 'word', { text: T23.text }),
      () => extendByNav(r21, mkSel(3, 11), 'left', 'line'),
      () => extendByNav(r22, { blockId: ID, anchor: { offset: 2, affinity: 'downstream' }, extent: { offset: 8, affinity: 'upstream' } }, 'down', 'line'),
      () => updateFromDrag(H(7), H(9), 'word', { text: T23.text }),
      () => extendTo(mkSel(3, 10), H(20)),
      () => replacementRange(mkSel(3, 11)),
      () => logicalRange(mkSel(11, 3)),
    ];
    for (const fn of pairs) {
      expect(JSON.stringify(fn())).toBe(JSON.stringify(fn()));
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// P16-CP1 (جولة الجراحة — إغلاق بنود NO-GO من لوحة الصيد F): اختبارات الإغلاق
// لبنود F01 الحاجزة بأرقام الصيادين الحرفية من P16-F01.md.
// ═══════════════════════════════════════════════════════════════════════════
describe('P16-CP1 — إغلاق بنود NO-GO لوحة F (F01)', () => {
  let r23: TextLayoutResult;
  beforeAll(async () => {
    r23 = await layout(T23.text, T23.base);
  });
  it('F01-a2 · paragraphDir=ltr يبقي الكلمي المنطقي الخام (يميناً منطقياً للأمام)', () => {
    // المراياة: العربية rtl افتراضًً — paragraphDir الصريح يبطل العكس
    const ltrCases: Array<[number, number]> = [
      [0, 4], [4, 5], [5, 16], [16, 17], [17, 23],
    ];
    for (const [o, want] of ltrCases) {
      const s1 = extendByNav(r23, collapseTo(ID, o, 'downstream'), 'right', 'word', { text: T23.text, paragraphDir: 'ltr' });
      expect(s1.extent.offset).toBe(want);
      expect(s1.extent.affinity).toBe('downstream');
    }
    // ويساراً منطقياً للخلف في LTR:
    expect(extendByNav(r23, collapseTo(ID, 23, 'upstream'), 'left', 'word', { text: T23.text, paragraphDir: 'ltr' }).extent.offset).toBe(17);
  });

  it('F01-a3 · الأسطر الفارغة داخل التحديد ⇒ مستطيل بعرض الشريط (كانت مستطيلين فقط)', async () => {
    // «ا\n\n\n\nب» بصنديق عالٖ: 5 أسطر — [ا][فارغ×3][ب] (الفاصل الأول \n مبتلع من التغطية — NEW-16-F01-01)
    const r = await layout('ا\n\n\n\nب', 'rtl', 200, 200);
    expect(r.lines.length).toBe(5);
    expect(r.lines.filter((L) => L.text.length === 0).length).toBe(3);
    const OPTS = { ...RECT_OPTS, boxOrigin: { direction: 'rtl' as const, align: 'start' as const, stripLeft: 0, stripRight: 200 } };
    const rects = selectionRects(r, selectAll(ID, 6), OPTS);
    expect(rects.length).toBe(5); // مستطيل لكل سطر — كان اثنين فقط (الفارغة تُقفز صامتةً)
    // الفارغة بعرض الشريط كاملاً وy من خط أساسها:
    for (const li of [1, 2, 3]) {
      const re = rects.find((x) => x.line === li)!;
      expect(eq2(re.x1 - re.x0, 200)).toBe(true);
      expect(eq2(re.y0, r.lines[li]!.baselineY - ascPx)).toBe(true);
      expect(eq2(re.y1, r.lines[li]!.baselineY + descPx)).toBe(true);
    }
    // تدهور موثق بلا boxOrigin: الفارغة بلا تمييز — مستطيلا المحتوى فقط
    expect(selectionRects(r, selectAll(ID, 6), RECT_OPTS).length).toBe(2);
  });

  it('F01-b · قصَّ المدى إلى التغطية: ذيل «مرحبا≴≴≴» وصدارة «≴≴≴مقدمة هنا» — selectAll لا يرمي ويعادل المقصوص', async () => {
    // (أ) الذيل: التغطية [0,5) من أصل 8 وحدات — كان selectAll(8) يرمي SELECTION_OFFSET_NOT_COVERED:8 (CRASH-REAL)
    const rTail = await layout('مرحبا   ', 'rtl', 600, 80);
    const coverEndTail = rTail.lines[rTail.lines.length - 1]!.logicalStart + rTail.lines[rTail.lines.length - 1]!.text.length;
    expect(coverEndTail).toBe(5);
    expect(JSON.stringify(selectionRects(rTail, selectAll(ID, 8), RECT_OPTS)))
      .toBe(JSON.stringify(selectionRects(rTail, mkSel(0, 5), RECT_OPTS)));
    // (ب) الصدارة: التغطية [3,12) — كان selectAll(12) يرمي على إزاحة الإرساء في الفجوة
    const rHead = await layout('   مقدمة هنا', 'rtl', 600, 80);
    expect(rHead.lines[0]!.logicalStart).toBe(3);
    expect(JSON.stringify(selectionRects(rHead, selectAll(ID, 12), RECT_OPTS)))
      .toBe(JSON.stringify(selectionRects(rHead, mkSel(3, 12), RECT_OPTS)));
  });
});
