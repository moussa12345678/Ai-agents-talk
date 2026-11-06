// caret-model.test.ts — اختبار الوحدة النقية src/shared/editor/caretModel.ts (هبوط P16-D01)
// المرحلة 16 · FR-T4-013 · P16-E05. كل التوقعات أرقام حرفية من probes/P16-D01.out.txt
// (جداول B01 الحرفية T1-19..23 · حواف C01-§6 الـ13 · T3-49 الذهبية · شجرة الوقف 8 أنواع).
// نمط استدعاء المحرك حرفياً من tests/unit/cluster-map.test.ts وtypography-corpus.test.ts:561:
//   ShapingService.create(NASKH) → FontRegistry.create(FONTS_DIR)
//   → new TextLayoutEngine(shaper, NASKH[, registry]) → engine.layout(text, box, style) → unwrapOk.
import { describe, expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { visualRuns } from '@main/services/typesetting/bidi';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { NASKH, FONTS_DIR } from '../helpers/context';
import {
  deriveStops, visualAnchorGroups, caretAnchor, moveVisual, moveVertical, homeEnd, wordBoundary,
  CARET_EPS,
} from '@shared/editor/caretModel';
import type { CaretStop, CaretAnchor } from '@shared/editor/caretModel';
import type { TextLayoutResult, LineLayout, LayoutOutcome } from '@shared/typesetting/model';

// ── الكوربوس (كما يقرأه typography-corpus.test.ts — الإدخالات الحية) ──
const corpus = JSON.parse(
  readFileSync(join(process.cwd(), 'tests', 'fixtures', 'typography-corpus', 'corpus.json'), 'utf8'),
) as {
  tier1Bidi: { id: string; text: string; base: 'rtl' | 'ltr' }[];
  tier3Layout: Array<{ id: string; text: string; box: { w: number; h: number }; style: Record<string, unknown>; expect: { lines: string[] } }>;
};
const T1 = (id: string) => corpus.tier1Bidi.find((e) => e.id === id)!;
const T49 = corpus.tier3Layout.find((e) => e.id === 'T3-49')!;

// ── أدوات القياس نفسها (تقريب منزلتين — عرف المسابر B01/D01) ──
const r2 = (n: number) => Math.round(n * 100) / 100;
const eq2 = (a: number, b: number) => r2(a) === r2(b);

let shaper: Awaited<ReturnType<typeof ShapingService.create>>;
let engineReg: TextLayoutEngine; // محرك مسجَّل (fallback SC — نمط B01/D01)
let engine: TextLayoutEngine; // محرك الكوربوس بلا registry (نمط B06)

beforeAll(async () => {
  shaper = await ShapingService.create(NASKH);
  const registry = FontRegistry.create(FONTS_DIR);
  engineReg = new TextLayoutEngine(shaper, NASKH, registry);
  engine = new TextLayoutEngine(shaper, NASKH);
});

const layoutReg = async (text: string, base: 'rtl' | 'ltr', w = 600, h = 80) =>
  unwrapOk(await engineReg.layout(text, { w, h }, { fontSize: 20, direction: base, align: 'start', autofit: false }));
const layoutPlain = async (text: string, box: { w: number; h: number }, style: Record<string, unknown>) =>
  unwrapOk(await engine.layout(text, box, style));

/** مشي الأسهم عبر moveVisual من home/end حتى التثبيت — التسلسل يشمل نقطة البداية (منهج D01) */
function walk(layout: TextLayoutResult, dir: 'left' | 'right'): CaretAnchor[] {
  const seq: CaretAnchor[] = [];
  let cur = homeEnd(layout, 0, dir === 'right' ? 'home' : 'end');
  if (cur === null) return seq;
  seq.push(cur);
  let guard = 500;
  while (guard-- > 0) {
    const next = moveVisual(layout, cur.offset, dir, cur.affinity);
    if (next === null) break;
    if (next.offset === cur.offset && next.affinity === cur.affinity && next.line === cur.line && eq2(next.x, cur.x)) break;
    seq.push(next);
    cur = next;
  }
  return seq;
}

// ── الجداول الحرفية من probes/P16-D01.out.txt ( EXP في مسبار D01 — جداول B01) ──
interface ExpEntry {
  runs: number; stops: number; dual: number; coll: number; glyphs: number; clusters: number; gEdges: number;
  anchors: (number | [number, number])[];
  right: number[]; left: number[];
}
const EXP: Record<string, ExpEntry> = {
  'T1-19': {
    runs: 1, stops: 7, dual: 0, coll: 0, glyphs: 6, clusters: 6, gEdges: 7,
    anchors: [540, 549, 558, 567, 578, 589, 600],
    right: [0, 1, 2, 3, 4, 5, 6], left: [6, 5, 4, 3, 2, 1, 0],
  },
  'T1-20': {
    runs: 1, stops: 7, dual: 0, coll: 0, glyphs: 6, clusters: 6, gEdges: 7,
    anchors: [540, 551, 562, 573, 582, 591, 600],
    right: [0, 1, 2, 3, 4, 5, 6], left: [6, 5, 4, 3, 2, 1, 0],
  },
  'T1-21': {
    runs: 3, stops: 16, dual: 2, coll: 2, glyphs: 15, clusters: 15, gEdges: 16,
    anchors: [551, 560, 569, 578, 582, 591, [600, 551], 547, 541, [537, 478], 489, 500, 511, 515, 526, 537],
    right: [9, 10, 11, 12, 13, 14, 15, 8, 7, 6, 1, 2, 3, 4, 5, 6],
    left: [6, 5, 4, 3, 2, 1, 0, 7, 8, 9, 14, 13, 12, 11, 10, 9],
  },
  'T1-22': {
    runs: 3, stops: 15, dual: 2, coll: 2, glyphs: 18, clusters: 14, gEdges: 19,
    anchors: [600, 590, 582, 577, 563, [559, 479], 499, 519, 539, [559, 479], 475, 465, 457, 452, 438],
    right: [14, 13, 12, 11, 10, 9, 6, 7, 8, 9, 4, 3, 2, 1, 0],
    left: [0, 1, 2, 3, 4, 5, 8, 7, 6, 5, 10, 11, 12, 13, 14],
  },
  'T1-23': {
    runs: 3, stops: 24, dual: 2, coll: 2, glyphs: 26, clusters: 23, gEdges: 27,
    anchors: [600, 592, 587, 574, 564, [560, 432], 443, 455, 466, 485, 497, 503, 514, 519, 529, 541, [560, 432], 428, 424, 419, 411, 403, 396, 387],
    right: [23, 22, 21, 20, 19, 18, 17, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 4, 3, 2, 1, 0],
    left: [0, 1, 2, 3, 4, 5, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 17, 18, 19, 20, 21, 22, 23],
  },
};

/** مطابقة جدول الحواف الهندسية (trail/lead لكل off) — عرف anchorsMatch في D01 */
function anchorsMatch(stops: CaretStop[], exp: (number | [number, number])[]): boolean {
  if (stops.length !== exp.length) return false;
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i]!;
    const e = exp[i]!;
    const [et, el] = Array.isArray(e) ? [e[0], e[1]] : [e, e];
    const st = s.trailX === null ? null : r2(s.trailX);
    const sl = s.leadX === null ? null : r2(s.leadX);
    const wantT = i === 0 ? null : et; // off=start: خلفي غائب
    const wantL = i === exp.length - 1 ? null : el; // off=end: أمامي غائب
    if (st !== wantT || sl !== wantL) return false;
  }
  return true;
}

function lineDigest(L: LineLayout) {
  const glyphEdges = new Set<number>();
  for (const g of L.glyphs) {
    glyphEdges.add(Math.round(g.x * 100));
    glyphEdges.add(Math.round((g.x + g.advance) * 100));
  }
  const clusters = new Set(L.glyphs.map((g) => g.absCluster));
  return { glyphEdges: glyphEdges.size, clusters: clusters.size, glyphs: L.glyphs.length };
}

describe('caretModel — جداول B01 الحرفية (T1-19..23 · محرك مسجَّل · w=600)', () => {
  for (const id of ['T1-19', 'T1-20', 'T1-21', 'T1-22', 'T1-23']) {
    const exp = EXP[id]!;
    // eslint-disable-next-line no-loop-func
    describe(`${id}`, () => {
      let res: TextLayoutResult;
      // eslint-disable-next-line no-loop-func
      beforeAll(async () => {
        res = await layoutReg(T1(id).text, T1(id).base);
      });

      it(`جدول trail/lead مطابق لـB01 حرفياً (${exp.stops} وقفة) + runs=${exp.runs} + ازدواج=${exp.dual} + تصادم=${exp.coll}`, () => {
        expect(res.lines.length).toBe(1);
        const L = res.lines[0]!;
        const stops = deriveStops(L, 0);
        const groups = visualAnchorGroups(L);
        const dig = lineDigest(L);
        expect(anchorsMatch(stops, exp.anchors)).toBe(true);
        expect(stops.length).toBe(exp.stops);
        expect(L.segments.length).toBe(exp.runs);
        expect(stops.filter((s) => s.dual).length).toBe(exp.dual);
        const collisions = groups.filter((g) => new Set(g.members.map((m) => m.off)).size > 1);
        expect(collisions.length).toBe(exp.coll);
        expect(dig.glyphs).toBe(exp.glyphs);
        expect(dig.clusters).toBe(exp.clusters);
        expect(dig.glyphEdges).toBe(exp.gEdges);
      });

      it(`رتابة داخل كل run وانعكاس البدايات وتفرّد ${exp.stops - exp.coll}/${exp.stops}`, () => {
        const L = res.lines[0]!;
        const stops = deriveStops(L, 0);
        const vRuns = visualRuns(L.text, (T1(id) as { base: 'rtl' | 'ltr' }).base, L.logicalStart);
        for (const r of vRuns) {
          const inner = stops.filter((s) => s.off > r.start && s.off < r.start + r.text.length);
          let prevX: number | null = null;
          for (const s of inner) {
            if (prevX !== null) {
              const step = s.x - prevX;
              if (r.dir === 'ltr') expect(step).toBeGreaterThan(0);
              else expect(step).toBeLessThan(0);
            }
            prevX = s.x;
          }
        }
        const vStarts = vRuns.map((r) => r.start);
        expect(vStarts.every((s, i) => i === 0 || s < vStarts[i - 1]!)).toBe(true); // انعكاس L→R
        const groups = visualAnchorGroups(L);
        const uniq = groups.length - groups.filter((g) => new Set(g.members.map((m) => m.off)).size > 1).length;
        expect(uniq).toBe(exp.stops - exp.coll);
      });

      it(`مشي ArrowRight/ArrowLeft بالتسلسلين المقيسين (${exp.right.length}+${exp.left.length} خطوة) والاتحاد يغطي ${exp.stops}/${exp.stops}`, () => {
        const right = walk(res, 'right');
        const left = walk(res, 'left');
        expect(right.map((a) => a.offset)).toEqual(exp.right);
        expect(left.map((a) => a.offset)).toEqual(exp.left);
        const rVis = right.every((a, i) => i === 0 || a.x > right[i - 1]!.x + CARET_EPS);
        const lVis = left.every((a, i) => i === 0 || a.x < left[i - 1]!.x - CARET_EPS);
        expect(rVis && lVis).toBe(true); // كل خطوة حركة مرئية
        const union = new Set([...right.map((a) => a.offset), ...left.map((a) => a.offset)]);
        expect(union.size).toBe(exp.stops);
      });
    });
  }
});

describe('caretModel — حواف C01-§6/§4 الـ13', () => {
  it('الحافة 1+10 · «أب⏎⏎ج»: 3 أسطر 25.66/61.66/97.66 والسطر الفارغ وقفة وحيدة kind=empty-line', async () => {
    const res = await layoutPlain('أب\n\nج', { w: 200, h: 200 }, { fontSize: 24, lineHeight: 1.5, direction: 'rtl', align: 'start' });
    expect(res.lines.length).toBe(3);
    expect(res.lines[1]!.logicalStart).toBe(3);
    expect(res.lines[1]!.text.length).toBe(0);
    expect(res.lines[2]!.logicalStart).toBe(4);
    expect(eq2(res.lines[0]!.baselineY, 25.66)).toBe(true);
    expect(eq2(res.lines[1]!.baselineY, 61.66)).toBe(true);
    expect(eq2(res.lines[2]!.baselineY, 97.66)).toBe(true);
    const stopsEmpty = deriveStops(res.lines[1]!, 1);
    expect(stopsEmpty.length).toBe(1);
    expect(stopsEmpty[0]!.off).toBe(3);
    expect(stopsEmpty[0]!.kind).toBe('empty-line');
    expect(Number.isNaN(stopsEmpty[0]!.x)).toBe(true); // بلا stripOrigin
  });

  it('الحافة 1+10 · مراسي الفاصل المستهلَك: off=2 ⟵ upstream {x=175,line=0} · off=4 ⟵ downstream {x=200,line=2}', async () => {
    const res = await layoutPlain('أب\n\nج', { w: 200, h: 200 }, { fontSize: 24, lineHeight: 1.5, direction: 'rtl', align: 'start' });
    const ORIGIN = { stripOrigin: { writingEdgeX: 200 } };
    expect(caretAnchor(res, 3)).toBeNull(); // بلا أصل
    const a3 = caretAnchor(res, 3, undefined, ORIGIN);
    expect(a3).not.toBeNull();
    expect(eq2(a3!.x, 200)).toBe(true);
    expect(a3!.line).toBe(1);
    expect(eq2(a3!.baselineY, 61.66)).toBe(true);
    expect(a3!.affinity).toBe('downstream');
    expect(a3!.boundary).toBe('leading');
    const a2 = caretAnchor(res, 2);
    expect(a2!.affinity).toBe('upstream');
    expect(a2!.line).toBe(0);
    expect(eq2(a2!.x, 175)).toBe(true);
    const a4 = caretAnchor(res, 4);
    expect(a4!.affinity).toBe('downstream');
    expect(a4!.line).toBe(2);
    expect(eq2(a4!.x, 200)).toBe(true);
  });

  it('الحافة 1 · سطر فارغ: home=end=أصل الشريط {off=3,x=200} · بلا أصل ⟵ null · مجموعة واحدة بأصل وصفر بلا أصل', async () => {
    const res = await layoutPlain('أب\n\nج', { w: 200, h: 200 }, { fontSize: 24, lineHeight: 1.5, direction: 'rtl', align: 'start' });
    const ORIGIN = { stripOrigin: { writingEdgeX: 200 } };
    const h = homeEnd(res, 1, 'home', ORIGIN);
    const e = homeEnd(res, 1, 'end', ORIGIN);
    expect(h!.offset).toBe(3);
    expect(e!.offset).toBe(3);
    expect(eq2(h!.x, 200)).toBe(true);
    expect(eq2(e!.x, 200)).toBe(true);
    expect(homeEnd(res, 1, 'home')).toBeNull();
    expect(homeEnd(res, 1, 'end')).toBeNull();
    const gEmpty = visualAnchorGroups(res.lines[1]!, ORIGIN);
    expect(gEmpty.length).toBe(1);
    expect(gEmpty[0]!.members.length).toBe(1);
    expect(gEmpty[0]!.members[0]!.off).toBe(3);
    expect(visualAnchorGroups(res.lines[1]!).length).toBe(0);
  });

  it('الحافة 2 · نص فارغ: kind=empty · caretAnchor(0) بلا أصل null · بأصل {off=0,line=0,x=200,baselineY=NaN} · moveVisual تثبيت', async () => {
    const outcome: LayoutOutcome = await engine.layout('', { w: 200, h: 60 }, { fontSize: 20, direction: 'rtl' });
    expect(outcome.kind).toBe('empty');
    expect(caretAnchor(outcome, 0)).toBeNull();
    const a0 = caretAnchor(outcome, 0, undefined, { stripOrigin: { writingEdgeX: 200 } });
    expect(a0!.offset).toBe(0);
    expect(a0!.line).toBe(0);
    expect(eq2(a0!.x, 200)).toBe(true);
    expect(Number.isNaN(a0!.baselineY)).toBe(true);
    const mv = moveVisual(outcome, 0, 'right', undefined, { stripOrigin: { writingEdgeX: 200 } });
    expect(mv!.offset).toBe(0);
    expect(eq2(mv!.x, 200)).toBe(true); // idempotent
  });

  it('الحافة 3+11 · «لا»: 3 وقفات [0,1,2] · الحد الداخلي off=1 عند 95.00 · مشي 2→1→0 و0→1→2', async () => {
    const res = await layoutPlain('لا', { w: 100, h: 60 }, { fontSize: 24, direction: 'rtl', align: 'start' });
    const stops = deriveStops(res.lines[0]!, 0);
    expect(stops.map((s) => s.off)).toEqual([0, 1, 2]);
    expect(stops[1]!.kind).toBe('intra-run');
    expect(eq2(stops[1]!.x, 95)).toBe(true);
    expect(eq2(stops[0]!.x, 100)).toBe(true);
    expect(eq2(stops[2]!.x, 88)).toBe(true);
    expect(stops[0]!.kind).toBe('line-start');
    expect(stops[2]!.kind).toBe('line-end');
    expect(walk(res, 'right').map((a) => a.offset)).toEqual([2, 1, 0]);
    expect(walk(res, 'left').map((a) => a.offset)).toEqual([0, 1, 2]);
  });

  it('الحافة 4 · العوازل T2-31 «مرحبا⁦»: الوقفات [0..6] · وقفتا العازل متطابقتان عند 559.00 · off=6 line-end', async () => {
    const res = await layoutReg('مرحبا\u2066', 'rtl');
    const stops = deriveStops(res.lines[0]!, 0);
    expect(stops.map((s) => s.off)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    const s5 = stops.find((s) => s.off === 5)!;
    const s6 = stops.find((s) => s.off === 6)!;
    expect(eq2(s5.trailX!, s5.leadX!)).toBe(true);
    expect(eq2(s5.x, 559)).toBe(true);
    expect(eq2(s6.x, 559)).toBe(true);
    expect(s6.kind).toBe('line-end');
  });

  it('الحافة 5 · كاشيدا الضبط: تفعّلت عند box=152.28 · 16 وقفة/15 عنقوداً/21 غليفاً · خريطة الوقفات الحرفية', async () => {
    const KTEXT = 'بسم الله الرحمن الرحيم';
    const nat = await layoutPlain(KTEXT, { w: 4000, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start' });
    const Wn = nat.lines[0]!.width;
    let found: TextLayoutResult | null = null;
    let usedW = 0;
    for (const f of [0.94, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7]) {
      const w = Wn * f;
      const r = await layoutPlain(KTEXT, { w, h: 120 }, { fontSize: 20, direction: 'rtl', align: 'justify' });
      if (r.fontWarnings?.some((x) => x.startsWith('KASHIDA_JUSTIFIED_LINE'))) { found = r; usedW = w; break; }
    }
    expect(found).not.toBeNull();
    expect(eq2(usedW, 152.28)).toBe(true);
    const L = found!.lines[0]!;
    const stops = deriveStops(L, 0);
    const dig = lineDigest(L);
    expect(stops.length).toBe(16);
    expect(dig.clusters).toBe(15);
    expect(dig.glyphs).toBe(21);
    // خلية c14=[0,12] وc0=[147.28,152.28]
    expect(eq2(stops[15]!.x, 0)).toBe(true);
    expect(eq2(stops[14]!.x, 12)).toBe(true);
    expect(eq2(stops[1]!.x, 147.28)).toBe(true);
    expect(eq2(stops[0]!.x, 152.28)).toBe(true);
    // العناقيد الفريدة قبل الضبط = بعده (الكاشيدا تشارك absCluster سابِقها)
    const natSame = await layoutPlain(KTEXT, { w: usedW, h: 120 }, { fontSize: 20, direction: 'rtl', align: 'start' });
    expect(lineDigest(natSame.lines[0]!).clusters).toBe(15);
    // الخريطة الكاملة (منطقي↦x)
    const wantMap = [152.28, 147.28, 130.28, 119.28, 102.14, 97.14, 93.14, 84.14, 75.14, 58.00, 53.00, 49.00, 41.00, 24.00, 12.00, 0.00];
    expect(stops.map((s) => r2(s.x))).toEqual(wantMap);
  });

  it('الحافة 6 · الحركات «سُلِّمَ»: 4 وقفات [0,2,5,7] عند [200,184,178,165] · 6 غليفات', async () => {
    const res = await layoutPlain('سُلِّمَ', { w: 200, h: 80 }, { fontSize: 24, direction: 'rtl', align: 'start' });
    const stops = deriveStops(res.lines[0]!, 0);
    expect(stops.map((s) => s.off)).toEqual([0, 2, 5, 7]);
    expect(stops.map((s) => r2(s.x))).toEqual([200, 184, 178, 165]);
    expect(res.lines[0]!.glyphs.length).toBe(6);
  });

  it('الحافة 7 · RTL spill «١٢٣٤٥٦٧٨٩٠١٢» w=60: النطاق [−48,60] · home ⟵ off0@−48 · end ⟵ off12@60', async () => {
    const res = await layoutPlain('١٢٣٤٥٦٧٨٩٠١٢', { w: 60, h: 120 }, { fontSize: 20, direction: 'rtl', align: 'start', autofit: false, minFontSize: 20 });
    const stops = deriveStops(res.lines[0]!, 0);
    const minX = Math.min(...stops.map((s) => s.x));
    const maxX = Math.max(...stops.map((s) => s.x));
    expect(eq2(minX, -48)).toBe(true);
    expect(eq2(maxX, 60)).toBe(true);
    expect(eq2(res.lines[0]!.width, 108)).toBe(true);
    expect(res.overflow).toBe(true);
    const h = homeEnd(res, 0, 'home');
    const e = homeEnd(res, 0, 'end');
    expect(h!.offset).toBe(0);
    expect(eq2(h!.x, -48)).toBe(true);
    expect(e!.offset).toBe(12);
    expect(eq2(e!.x, 60)).toBe(true);
  });

  it('الحافة 8 · ZWSP ذيلية T2-27 «سلام\\u200B»: 5 وقفات [0..4] (اللفّ استهلكها) · off=4 line-end @565', async () => {
    const res = await layoutReg('سلام\u200B', 'rtl');
    const stops = deriveStops(res.lines[0]!, 0);
    expect(stops.map((s) => s.off)).toEqual([0, 1, 2, 3, 4]);
    expect(res.lines[0]!.text).toBe('سلام');
    expect(res.lines[0]!.text.length).toBe(4);
    const s4 = stops.find((s) => s.off === 4)!;
    expect(s4.kind).toBe('line-end');
    expect(eq2(s4.x, 565)).toBe(true);
  });

  it('الحافة 9 · ZWNJ «ا\\u200Cب»: الوقفات [0,2,3] · caretAnchor(1) ⟵ null', async () => {
    const res = await layoutReg('ا\u200Cب', 'rtl');
    const stops = deriveStops(res.lines[0]!, 0);
    expect(stops.map((s) => s.off)).toEqual([0, 2, 3]);
    expect(caretAnchor(res, 1)).toBeNull();
  });

  it('الحافة 13 · المرآة LTR «hello␠مرحبا␠world»: 18 حداً · junctions {6,11}=[52‖93] · تصادمان · home/end 0@0·17@153', async () => {
    const res = await layoutPlain('hello مرحبا world', { w: 400, h: 60 }, { fontSize: 20, direction: 'ltr', align: 'start' });
    const stops = deriveStops(res.lines[0]!, 0);
    const groups = visualAnchorGroups(res.lines[0]!);
    expect(stops.length).toBe(18);
    const duals = stops.filter((s) => s.dual);
    expect(duals.length).toBe(2);
    for (const d of duals) {
      expect([6, 11]).toContain(d.off);
      expect(eq2(d.trailX!, 52)).toBe(true);
      expect(eq2(d.leadX!, 93)).toBe(true);
    }
    const collisions = groups.filter((g) => new Set(g.members.map((m) => m.off)).size > 1);
    expect(collisions.length).toBe(2);
    expect(collisions.every((c) => eq2(c.x, 52) || eq2(c.x, 93))).toBe(true);
    expect(walk(res, 'right').map((a) => a.offset)).toEqual([0, 1, 2, 3, 4, 5, 6, 10, 9, 8, 7, 6, 12, 13, 14, 15, 16, 17]);
    expect(walk(res, 'left').map((a) => a.offset)).toEqual([17, 16, 15, 14, 13, 12, 11, 7, 8, 9, 10, 11, 5, 4, 3, 2, 1, 0]);
    const h = homeEnd(res, 0, 'home');
    const e = homeEnd(res, 0, 'end');
    expect(h!.offset).toBe(0);
    expect(eq2(h!.x, 0)).toBe(true);
    expect(e!.offset).toBe(17);
    expect(eq2(e!.x, 153)).toBe(true);
  });
});

describe('caretModel — T3-49 الذهبية (صندوق 150×160): 39 وقفة بالطريقتين والنسختين', () => {
  const runGolden = async (eng: TextLayoutEngine) => {
    const res = unwrapOk(await eng.layout(T49.text, { w: T49.box.w, h: T49.box.h }, { ...T49.style }));
    return res;
  };

  it('نسخة corpus (بلا registry — CJK توفو): 3 أسطر للكوربوس · stops(UAX#29)=[0..38] · HB∪حواف ≡ UAX#29', async () => {
    const res = await runGolden(engine);
    expect(res.lines.map((l) => l.text)).toEqual(T49.expect.lines);
    expect(res.lines.map((l) => `${l.logicalStart}/${l.text.length}`).join()).toBe('0/19,20/11,32/6');
    const stopsUax = new Set<number>();
    for (const [li, L] of res.lines.entries()) {
      for (const s of deriveStops(L, li)) stopsUax.add(s.off);
    }
    const su = [...stopsUax].sort((a, b) => a - b);
    expect(su.length).toBe(39);
    expect(su[0]).toBe(0);
    expect(su[38]).toBe(38);
    expect(su.every((v, i) => v === i)).toBe(true);
    const stopsHb = new Set<number>();
    for (const L of res.lines) {
      for (const g of L.glyphs) stopsHb.add(g.absCluster);
      stopsHb.add(L.logicalStart);
      stopsHb.add(L.logicalStart + L.text.length);
    }
    expect([...stopsHb].sort((a, b) => a - b)).toEqual(su);
    // وقفات كل سطر: 20/12/7
    expect(deriveStops(res.lines[0]!, 0).length).toBe(20);
    expect(deriveStops(res.lines[1]!, 1).length).toBe(12);
    expect(deriveStops(res.lines[2]!, 2).length).toBe(7);
  });

  it('نسخة corpus: حواف الأسطر {0,19,20,31,32,38} ⊆ الوقفات وأزواج affinity عند اللف (19,20)/(31,32)', async () => {
    const res = await runGolden(engine);
    const stopsUax = new Set<number>();
    for (const [li, L] of res.lines.entries()) for (const s of deriveStops(L, li)) stopsUax.add(s.off);
    for (const v of [0, 19, 20, 31, 32, 38]) expect(stopsUax.has(v)).toBe(true);
    const a19 = caretAnchor(res, 19, 'upstream');
    const a20 = caretAnchor(res, 20, 'downstream');
    const a31 = caretAnchor(res, 31, 'upstream');
    const a32 = caretAnchor(res, 32, 'downstream');
    const st0 = deriveStops(res.lines[0]!, 0);
    const st1 = deriveStops(res.lines[1]!, 1);
    const st2 = deriveStops(res.lines[2]!, 2);
    expect(a19!.line).toBe(0);
    expect(a19!.affinity).toBe('upstream');
    expect(eq2(a19!.x, 7)).toBe(true);
    expect(st0.find((s) => s.off === 19)!.kind).toBe('line-end');
    expect(a20!.line).toBe(1);
    expect(a20!.affinity).toBe('downstream');
    expect(eq2(a20!.x, 150)).toBe(true);
    expect(st1.find((s) => s.off === 20)!.kind).toBe('line-start');
    expect(a31!.line).toBe(1);
    expect(st1.find((s) => s.off === 31)!.kind).toBe('line-end');
    expect(a32!.line).toBe(2);
    expect(a32!.affinity).toBe('downstream');
    expect(st2.find((s) => s.off === 32)!.kind).toBe('line-start');
    // الفاصل المُستهلَك: وحدة 19/31 خارج نص الأسطر (logicalStart التالي = 20/32)
    expect(res.lines[1]!.logicalStart).toBe(20);
    expect(res.lines[2]!.logicalStart).toBe(32);
  });

  it('نسخة مسجَّلة (registry + fallback Noto Sans SC): 39 وقفة بالطريقتين والحواف والأزواج — عرض السطر1 يختلف (100↔114) والوقفات لم تتغير', async () => {
    const v1 = await runGolden(engine);
    const v2 = await runGolden(engineReg);
    expect(v2.tofu).toBeUndefined(); // صفر توفو بالسلسلة المسجَّلة
    const stopsOf = (res: TextLayoutResult) => {
      const s = new Set<number>();
      for (const [li, L] of res.lines.entries()) for (const st of deriveStops(L, li)) s.add(st.off);
      return [...s].sort((a, b) => a - b);
    };
    expect(stopsOf(v2)).toEqual(stopsOf(v1)); // 39 وقفة لم تتغير
    expect(stopsOf(v2).length).toBe(39);
    const w1 = v1.lines.map((l) => r2(l.width));
    const w2 = v2.lines.map((l) => r2(l.width));
    expect(w1).toEqual([143, 100, 64]); // توفو
    expect(w2).toEqual([143, 114, 64]); // SC
    expect(w1[1]).not.toBe(w2[1]); // 100 توفو ↔ 114 SC
  });
});

describe('caretModel — شجرة قرار الوقفة (8 أنواع — كل فرع بحالة من المسابر)', () => {
  it('line-start / intra-run / line-end — T1-19: off0@540 أمامي فقط · off1..5 مرساتان متطابقتان · off6@600 خلفي فقط', async () => {
    const res = await layoutReg('١٢٣456', 'rtl');
    const s = deriveStops(res.lines[0]!, 0);
    expect(s[0]!.kind).toBe('line-start');
    expect(s[0]!.trailX).toBeNull();
    expect(eq2(s[0]!.x, 540)).toBe(true);
    expect(s.slice(1, 6).every((x) => x.kind === 'intra-run' && eq2(x.trailX!, x.leadX!))).toBe(true);
    expect(s[6]!.kind).toBe('line-end');
    expect(s[6]!.leadX).toBeNull();
    expect(eq2(s[6]!.x, 600)).toBe(true);
  });

  it('direction-junction — T1-23 off=5/off=16 (Δ=128px: trail=560 · lead=432)', async () => {
    const res = await layoutReg('راجع example.com للمزيد', 'rtl');
    const s23 = deriveStops(res.lines[0]!, 0);
    const junctions = s23.filter((x) => x.kind === 'direction-junction');
    expect(junctions.length).toBe(2);
    for (const j of junctions) {
      expect([5, 16]).toContain(j.off);
      expect(eq2(j.trailX!, 560)).toBe(true);
      expect(eq2(j.leadX!, 432)).toBe(true);
    }
  });

  it('intra-cluster — ليغاتور مركَّب «fi» (استيفاء منتصف الخلية): off=1 ⟵ x=5.00', () => {
    const synthLig: LineLayout = {
      glyphs: [{ x: 0, y: 0, gid: 1, absCluster: 0, advance: 10 }],
      segments: [{ text: 'fi', x: 0, width: 10, dir: 'ltr' }],
      width: 10, baselineY: 20, fontSize: 20, text: 'fi', logicalStart: 0,
    };
    const s = deriveStops(synthLig, 0);
    const off1 = s.find((x) => x.off === 1)!;
    expect(off1.kind).toBe('intra-cluster');
    expect(eq2(off1.x, 5)).toBe(true); // 0 + 0.5×10
  });

  it('inkless — «س\\u200B» تركيبية: off=1 ⟵ kind=inkless عند الحافة الأمامية x=0.00', () => {
    const synthInk: LineLayout = {
      glyphs: [{ x: 0, y: 0, gid: 1, absCluster: 0, advance: 13 }],
      segments: [{ text: 'س\u200B', x: 0, width: 13, dir: 'rtl' }],
      width: 13, baselineY: 20, fontSize: 20, text: 'س\u200B', logicalStart: 0,
    };
    const s = deriveStops(synthInk, 0);
    const off1 = s.find((x) => x.off === 1)!;
    expect(off1.kind).toBe('inkless');
    expect(eq2(off1.x, 0)).toBe(true);
  });

  it('edge-fallback — سطر نص بلا غليفات: off=1 ⟵ kind=edge-fallback عند x=6.00 (من stripOrigin)', () => {
    const synthGap: LineLayout = {
      glyphs: [], segments: [],
      width: 0, baselineY: 20, fontSize: 20, text: 'ab', logicalStart: 0,
    };
    const s = deriveStops(synthGap, 0, { stripOrigin: { writingEdgeX: 6 } });
    const off1 = s.find((x) => x.off === 1)!;
    expect(off1.kind).toBe('edge-fallback');
    expect(eq2(off1.x, 6)).toBe(true);
  });

  it('empty-line — «أب⏎⏎ج» السطر 1: off=3 عند أصل الشريط', async () => {
    const res = await layoutPlain('أب\n\nج', { w: 200, h: 200 }, { fontSize: 24, lineHeight: 1.5, direction: 'rtl', align: 'start' });
    const s = deriveStops(res.lines[1]!, 1, { stripOrigin: { writingEdgeX: 200 } });
    expect(s[0]!.kind).toBe('empty-line');
    expect(s[0]!.off).toBe(3);
  });
});

describe('caretModel — قرارات affinity وhomeEnd وكسر السطر وwordBoundary', () => {
  it('T1-23 affinity: (5,upstream)=560 · (5,downstream)=432 · (16,upstream)=560 · (16,downstream)=432 · الافتراضي downstream=432', async () => {
    const r23 = await layoutReg('راجع example.com للمزيد', 'rtl');
    const a5u = caretAnchor(r23, 5, 'upstream');
    const a5d = caretAnchor(r23, 5, 'downstream');
    const a5def = caretAnchor(r23, 5);
    const a16u = caretAnchor(r23, 16, 'upstream');
    const a16d = caretAnchor(r23, 16, 'downstream');
    expect(eq2(a5u!.x, 560)).toBe(true);
    expect(a5u!.boundary).toBe('trailing');
    expect(eq2(a5d!.x, 432)).toBe(true);
    expect(a5d!.boundary).toBe('leading');
    expect(eq2(a16u!.x, 560)).toBe(true);
    expect(eq2(a16d!.x, 432)).toBe(true);
    expect(a5def!.affinity).toBe('downstream');
    expect(eq2(a5def!.x, 432)).toBe(true);
  });

  it('homeEnd — T1-23: home {off:23,x:387} · end {off:0,x:600} · T1-21: home off9@478 · end off6@600', async () => {
    const r23 = await layoutReg('راجع example.com للمزيد', 'rtl');
    const r21 = await layoutReg('١٢٣٫٤٥ / 123.45', 'rtl');
    const h23 = homeEnd(r23, 0, 'home');
    const e23 = homeEnd(r23, 0, 'end');
    expect(h23!.offset).toBe(23);
    expect(eq2(h23!.x, 387)).toBe(true);
    expect(e23!.offset).toBe(0);
    expect(eq2(e23!.x, 600)).toBe(true);
    const h21 = homeEnd(r21, 0, 'home');
    const e21 = homeEnd(r21, 0, 'end');
    expect(h21!.offset).toBe(9);
    expect(eq2(h21!.x, 478)).toBe(true);
    expect(e21!.offset).toBe(6);
    expect(eq2(e21!.x, 600)).toBe(true);
  });

  it('T1-22@كسر (w=120): سطران بإزاحة كسر مشتركة off=8 · سطر0 [0,8) أول off0@120 وآخر off8@79 · سطر1 [8,14) أول off8@100 وآخر off14@59', async () => {
    const e22 = T1('T1-22');
    let chosen: TextLayoutResult | null = null;
    let usedW = 0;
    for (const w of [150, 140, 130, 120, 110, 100, 90, 80, 70, 60]) {
      const r = await layoutReg(e22.text, e22.base, w, 120);
      const shared = r.lines.some((L, i) => i > 0 && L.logicalStart === r.lines[i - 1]!.logicalStart + r.lines[i - 1]!.text.length);
      if (r.lines.length >= 2 && shared) { chosen = r; usedW = w; break; }
    }
    expect(usedW).toBe(120);
    expect(chosen!.lines.length).toBe(2);
    const st0 = deriveStops(chosen!.lines[0]!, 0);
    const st1 = deriveStops(chosen!.lines[1]!, 1);
    expect(chosen!.lines[0]!.text).toBe('عربي 你好世');
    expect(chosen!.lines[1]!.text).toBe('界 عربي');
    expect(chosen!.lines[1]!.logicalStart).toBe(8);
    expect(st0[0]!.off).toBe(0);
    expect(eq2(st0[0]!.x, 120)).toBe(true);
    expect(st0[st0.length - 1]!.off).toBe(8);
    expect(eq2(st0[st0.length - 1]!.x, 79)).toBe(true);
    expect(st1[0]!.off).toBe(8);
    expect(eq2(st1[0]!.x, 100)).toBe(true);
    expect(st1[st1.length - 1]!.off).toBe(14);
    expect(eq2(st1[st1.length - 1]!.x, 59)).toBe(true);
  });

  it('T1-22@كسر: off=8 upstream ⟵ {line0, x=79, bl=21.38} · downstream ⟵ {line1, x=100, bl=53.38}', async () => {
    const e22 = T1('T1-22');
    const chosen = await layoutReg(e22.text, e22.base, 120, 120);
    const up = caretAnchor(chosen, 8, 'upstream');
    const dn = caretAnchor(chosen, 8, 'downstream');
    expect(up!.line).toBe(0);
    expect(eq2(up!.x, 79)).toBe(true);
    expect(eq2(up!.baselineY, 21.38)).toBe(true);
    expect(dn!.line).toBe(1);
    expect(eq2(dn!.x, 100)).toBe(true);
    expect(eq2(dn!.baselineY, 53.38)).toBe(true);
  });

  it('T1-22@كسر: ArrowDown من (8,upstream)@79 ⟵ off12@78 (Δ=1px) · عبور الأسطر off0@120 يميناً ⟵ off14@59', async () => {
    const e22 = T1('T1-22');
    const chosen = await layoutReg(e22.text, e22.base, 120, 120);
    const down = moveVertical(chosen, 8, 'down', 'upstream');
    expect(down!.offset).toBe(12);
    expect(down!.line).toBe(1);
    expect(eq2(down!.x, 78)).toBe(true);
    expect(eq2(Math.abs(down!.x - 79), 1)).toBe(true);
    const cross = moveVisual(chosen, 0, 'right', 'downstream');
    expect(cross!.line).toBe(1);
    expect(cross!.offset).toBe(14);
    expect(eq2(cross!.x, 59)).toBe(true);
  });

  it('T1-22@كسر: تثبيت عند حدّ المستند — moveVisual(9,upstream,right) وmoveVisual(5,downstream,left) يعيدان الموضع نفسه', async () => {
    const e22 = T1('T1-22');
    const chosen = await layoutReg(e22.text, e22.base, 120, 120);
    const clampR = moveVisual(chosen, 9, 'right', 'upstream');
    expect(clampR!.offset).toBe(9);
    expect(clampR!.line).toBe(1);
    expect(eq2(clampR!.x, 120)).toBe(true);
    expect(clampR!.affinity).toBe('upstream');
    const clampL = moveVisual(chosen, 5, 'left', 'downstream');
    expect(clampL!.offset).toBe(5);
    expect(clampL!.line).toBe(0);
    expect(eq2(clampL!.x, 19)).toBe(true);
    expect(clampL!.affinity).toBe('downstream');
  });

  it('أخطاء موثقة ⟵ null: داخل جرافيم (off=1 في «سُلِّمَ») · خارج النطاق (−1/len+1) · kind:invalid', async () => {
    const rS = await layoutPlain('سُلِّمَ', { w: 200, h: 80 }, { fontSize: 24, direction: 'rtl', align: 'start' });
    expect(caretAnchor(rS, 1)).toBeNull();
    expect(caretAnchor(rS, -1)).toBeNull();
    expect(caretAnchor(rS, 8)).toBeNull();
    const inv: LayoutOutcome = { kind: 'invalid', issues: [] };
    expect(caretAnchor(inv, 0)).toBeNull();
    expect(moveVisual(inv, 0, 'right')).toBeNull();
    expect(homeEnd(inv, 0, 'home')).toBeNull();
  });

  it('wordBoundary خام (Intl ar): T1-23 (3,右)=4·(4)=5·(5)=16·(3,left)=0·(16)=17 · T1-21 (5)=6·(9,left)=8·(0,left)=0·(15)=15', () => {
    const t23 = 'راجع example.com للمزيد';
    const t21 = '١٢٣٫٤٥ / 123.45';
    expect(wordBoundary(t23, 3, 'right')).toBe(4);
    expect(wordBoundary(t23, 4, 'right')).toBe(5);
    expect(wordBoundary(t23, 5, 'right')).toBe(16);
    expect(wordBoundary(t23, 3, 'left')).toBe(0);
    // انحراف C01 الموثّق: (16,right) المتسق مع الحدود الخام {0,4,5,16,17,23} هو 17 (لا 23)
    expect(wordBoundary(t23, 16, 'right')).toBe(17);
    expect(wordBoundary(t21, 5, 'right')).toBe(6);
    expect(wordBoundary(t21, 9, 'left')).toBe(8);
    expect(wordBoundary(t21, 0, 'left')).toBe(0);
    expect(wordBoundary(t21, 15, 'right')).toBe(15);
  });

  it('wordBoundary skipSeparators: T1-23 (3,right)=5 · (5,right)=17 · (16,right)=17', () => {
    const t23 = 'راجع example.com للمزيد';
    expect(wordBoundary(t23, 3, 'right', { skipSeparators: true })).toBe(5);
    expect(wordBoundary(t23, 5, 'right', { skipSeparators: true })).toBe(17);
    expect(wordBoundary(t23, 16, 'right', { skipSeparators: true })).toBe(17);
  });
});

describe('caretModel — الحتمية وCARET_LAYOUT_INVARIANT', () => {
  it('الحتمية: نداءان متطابقان ⟵ JSON.stringify متساوٍ لكل الدوال التسع', async () => {
    const r23 = await layoutReg('راجع example.com للمزيد', 'rtl');
    const r49 = unwrapOk(await engineReg.layout(T49.text, { w: T49.box.w, h: T49.box.h }, { ...T49.style }));
    const O = { stripOrigin: { writingEdgeX: 150 } };
    const pairs: Array<() => unknown> = [
      () => deriveStops(r23.lines[0]!, 0),
      () => visualAnchorGroups(r23.lines[0]!),
      () => caretAnchor(r23, 16, 'upstream'),
      () => moveVisual(r23, 16, 'right', 'upstream'),
      () => moveVisual(r23, 0, 'left'),
      () => moveVertical(r49, 0, 'down', undefined, O),
      () => homeEnd(r49, 1, 'end', O),
      () => wordBoundary('راجع example.com للمزيد', 5, 'right', { skipSeparators: true }),
      () => wordBoundary('راجع example.com للمزيد', 9, 'left'),
    ];
    for (const fn of pairs) {
      expect(JSON.stringify(fn())).toBe(JSON.stringify(fn()));
    }
  });

  it('CARET_LAYOUT_INVARIANT — خرق I1 (run صفري-الغليفات) وI2 (مدى خارج السطر) ⟵ رمي صاخب', () => {
    const bad1: LineLayout = {
      glyphs: [{ x: 0, y: 0, gid: 1, absCluster: 0, advance: 6 }, { x: 6, y: 0, gid: 2, absCluster: 1, advance: 6 }],
      segments: [{ text: 'ab', x: 0, width: 12, dir: 'ltr' }, { text: 'ab', x: 12, width: 12, dir: 'ltr' }],
      width: 24, baselineY: 20, fontSize: 20, text: 'ab', logicalStart: 0,
    };
    const bad2: LineLayout = {
      glyphs: [{ x: 0, y: 0, gid: 1, absCluster: 5, advance: 6 }],
      segments: [{ text: 'a', x: 0, width: 6, dir: 'ltr' }],
      width: 6, baselineY: 20, fontSize: 20, text: 'a', logicalStart: 0,
    };
    expect(() => deriveStops(bad1, 0)).toThrowError('CARET_LAYOUT_INVARIANT');
    expect(() => deriveStops(bad2, 0)).toThrowError('CARET_LAYOUT_INVARIANT');
  });
});
