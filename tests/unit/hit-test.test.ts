// hit-test.test.ts — اختبار الوحدة النقية src/shared/editor/hitTest.ts (هبوط P16-D02)
// المرحلة 16 · FR-T4-013 · P16-E05. كل التوقعات أرقام حرفية من probes/P16-D02.out.txt
// (جداول B06 الحرفية: T3-49 سطر/3 أسطر · T3-43 ×6 · «لا» · «سُلِّمَ» · كاشيدا · spill · مرآة).
// نمط استدعاء المحرك حرفياً من tests/unit/cluster-map.test.ts وtypography-corpus.test.ts:561:
//   ShapingService.create(NASKH) → FontRegistry.create(FONTS_DIR)
//   → new TextLayoutEngine(shaper, NASKH[, registry]) → engine.layout(text, box, style) → unwrapOk.
import { describe, expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { NASKH, FONTS_DIR } from '../helpers/context';
import { hitTest, caretRectAt } from '@shared/editor/hitTest';
import type { HitBoxOrigin } from '@shared/editor/hitTest';
import type { TextLayoutResult, LineLayout, FontMetrics } from '@shared/typesetting/model';

// ── الكوربوس (T3-49 وT3-43 كما يقرأهما مسبار D02 وtypography-corpus.test.ts) ──
const corpus = JSON.parse(
  readFileSync(join(process.cwd(), 'tests', 'fixtures', 'typography-corpus', 'corpus.json'), 'utf8'),
) as { tier3Layout: Array<{ id: string; text: string; box: { w: number; h: number }; style: Record<string, unknown>; expect: { lines: string[] } }> };
const T49 = corpus.tier3Layout.find((e) => e.id === 'T3-49')!;
const T43 = corpus.tier3Layout.find((e) => e.id === 'T3-43')!;

/** ناتج نجاح موسوم — قابل للتمرير إلى hitTest/caretRectAt مباشرة (عقد LayoutOutcome — منهج D02) */
type OkLayout = { kind: 'ok' } & TextLayoutResult;
const okLayout = (r: TextLayoutResult): OkLayout => ({ ...r, kind: 'ok' });

const r2 = (n: number) => Math.round(n * 100) / 100;
const eq2 = (a: number, b: number) => r2(a) === r2(b);
const EPS = 1e-6;

/** خلايا القلم (سلسلة واحدة من segments[0].x — منهج B06 §10 المرجعي) */
function glyphCells(L: LineLayout): Array<{ pen: number; adv: number; abs: number }> {
  const cells: Array<{ pen: number; adv: number; abs: number }> = [];
  if (L.glyphs.length > 0) {
    let pen = L.segments[0]!.x;
    for (const g of L.glyphs) {
      cells.push({ pen, adv: g.advance, abs: g.absCluster });
      pen += g.advance;
    }
  }
  return cells;
}
const leftEdgeOf = (L: LineLayout) => Math.min(...L.segments.map((s) => s.x));
const rightEdgeOf = (L: LineLayout) => Math.max(...L.segments.map((s) => s.x + s.width));

let shaper: Awaited<ReturnType<typeof ShapingService.create>>;
let engineReg: TextLayoutEngine;
let engine: TextLayoutEngine;
let metrics: FontMetrics;

beforeAll(async () => {
  shaper = await ShapingService.create(NASKH);
  const registry = FontRegistry.create(FONTS_DIR);
  engineReg = new TextLayoutEngine(shaper, NASKH, registry); // المسجَّل: CJK بخط SC
  engine = new TextLayoutEngine(shaper, NASKH); // الكوربوسي بلا registry
  metrics = await shaper.fontMetrics(NASKH); // hhea: upem=1000 asc=1069 desc=-634
});

// ── الجداول الحرفية من probes/P16-D02.out.txt (جداول B06) ──
const T49S: Array<[number, number]> = [
  [871, 38], [875, 32], [894, 33], [900, 34], [912, 35], [923, 36], [935, 32], [939, 31],
  [948, 30], [956, 29], [961, 28], [969, 27], [973, 26], [993, 25], [997, 24], [1005, 21],
  [1025, 22], [1045, 21], [1053, 20], [1057, 19], [1068, 18], [1075, 17], [1079, 11], [1088, 12],
  [1097, 13], [1106, 14], [1110, 15], [1119, 11], [1123, 10], [1132, 9], [1136, 6], [1147, 7],
  [1158, 6], [1162, 5], [1170, 4], [1178, 3], [1191, 2], [1195, 1], [1200, 0],
];
const T49_3L: Array<Array<[number, number]>> = [
  [
    [7, 19], [18, 18], [25, 17], [29, 11], [38, 12], [47, 13], [56, 14], [60, 15], [69, 11],
    [73, 10], [82, 9], [86, 6], [97, 7], [108, 6], [112, 5], [120, 4], [128, 3], [141, 2],
    [145, 1], [150, 0],
  ],
  [
    [50, 31], [59, 30], [67, 29], [72, 28], [80, 27], [84, 26], [104, 25], [108, 24], [116, 21],
    [129, 22], [142, 21], [150, 20],
  ],
  [
    [86, 38], [90, 32], [109, 33], [115, 34], [127, 35], [138, 36], [150, 37],
  ],
];
const T43_6L: Array<Array<[number, number]>> = [
  [
    [5, 5], [28, 6], [36, 7], [50, 8], [63, 9], [78, 5], [83, 4], [94, 3], [104, 2], [110, 1],
    [120, 0],
  ],
  [
    [3, 22], [14, 21], [24, 20], [30, 19], [40, 18], [45, 11], [60, 12], [79, 13], [92, 14],
    [99, 15], [106, 16], [120, 17],
  ],
  [
    [14, 34], [25, 33], [31, 32], [39, 31], [50, 30], [66, 29], [71, 28], [82, 27], [91, 26],
    [98, 25], [108, 24], [120, 23],
  ],
  [
    [25, 46], [35, 45], [51, 44], [62, 43], [69, 42], [78, 41], [83, 40], [88, 39], [94, 37],
    [105, 36], [120, 35],
  ],
  [
    [48, 54], [58, 53], [69, 52], [81, 51], [86, 50], [102, 49], [108, 48], [120, 47],
  ],
  [
    [73, 59], [83, 58], [98, 57], [114, 56], [120, 55],
  ],
];
const LA_TABLE: Array<[number, number]> = [[88, 2], [95, 1], [100, 0]];
const SUL_TABLE: Array<[number, number]> = [[165, 7], [178, 5], [184, 2], [200, 0]];
const KASH_TABLE: Array<[number, number]> = [
  [0, 15], [12, 14], [24, 13], [41, 12], [49, 11], [53, 10], [58, 9], [75.14, 8], [84.14, 7],
  [93.14, 6], [97.14, 5], [102.14, 4], [119.28, 3], [130.28, 2], [147.28, 1], [152.28, 0],
];
const MIRROR_TABLE: Array<[number, number]> = [
  [0, 0], [13, 1], [24, 2], [30, 3], [36, 4], [48, 5], [52, 11], [57, 10], [63, 9], [76, 8],
  [84, 7], [93, 11], [97, 12], [114, 13], [126, 14], [135, 15], [141, 16], [153, 17],
];

describe('hitTest — T3-49 سطر واحد (box 1200×200 · محرك مسجَّل — CJK بخط SC)', () => {
  let t49s: OkLayout;
  beforeAll(async () => {
    t49s = okLayout(unwrapOk(await engineReg.layout(T49.text, { w: 1200, h: 200 }, { ...T49.style })));
  });

  it('الذهاب-الإياب على جدول B06§1 الحرفي: 39/39 حداً hitTest(x)→الإزاحة المتنبأة', () => {
    const y = t49s.lines[0]!.baselineY;
    for (const [x, off] of T49S) {
      expect(hitTest(t49s, x, y).offset).toBe(off);
    }
  });

  it('العقد الذهبي على عيّنة ممثلة (~20 حداً): caretRectAt(hitTest(x)).x === x بالضبط', () => {
    const y = t49s.lines[0]!.baselineY;
    // عيّنة ممثلة كل حد ثانٍ من الجدول (20 حداً) — العقد الذهبي بالضبط (178/178 في المسبار)
    const rep = T49S.filter((_, i) => i % 2 === 0);
    expect(rep.length).toBe(20);
    let maxDx = 0;
    for (const entry of rep) {
      const h = hitTest(t49s, entry[0], y);
      const c = caretRectAt(t49s, h.offset, h.affinity);
      expect(c.x).toBeCloseTo(entry[0], 9);
      maxDx = Math.max(maxDx, Math.abs(c.x - entry[0]));
    }
    expect(maxDx).toBe(0);
  });

  it('الالتباسات الثمانية تُحسم بالخلية اليمنى (نصف مفتوحة) والقرين المظلل بـε=0.001', () => {
    const y = t49s.lines[0]!.baselineY;
    const collide: Array<[number, number]> = [[875, 32], [935, 32], [1005, 21], [1045, 21], [1079, 11], [1119, 11], [1136, 6], [1158, 6]];
    for (const [cx, co] of collide) expect(hitTest(t49s, cx, y).offset).toBe(co);
    const twins: Array<[number, number]> = [[875, 37], [935, 37], [1005, 23], [1045, 23], [1079, 16], [1119, 16], [1136, 8], [1158, 8]];
    for (const [cx, co] of twins) expect(hitTest(t49s, cx - 0.001, y).offset).toBe(co);
  });

  it('beyond-EOL: hitTest(841)→38 (snap يسار) · hitTest(1230)→0 (snap يمين) · الرتابة 0 خرقاً (مسح 0.25)', () => {
    const y = t49s.lines[0]!.baselineY;
    expect(hitTest(t49s, 841, y).offset).toBe(38);
    expect(hitTest(t49s, 1230, y).offset).toBe(0);
    // الرتابة عبر العقد العام: caretRectAt(hitTest(x)).x غير متناقصة
    let viol = 0;
    let prev = -Infinity;
    for (let x = leftEdgeOf(t49s.lines[0]!) - 2; x <= rightEdgeOf(t49s.lines[0]!) + 2 + EPS; x += 0.25) {
      const r = hitTest(t49s, x, y);
      const c = caretRectAt(t49s, r.offset, r.affinity);
      if (c.x < prev - EPS) viol++;
      prev = c.x;
    }
    expect(viol).toBe(0);
  });
});

describe('hitTest — T3-49 بصندوق الكوربوس (150×160 → 3 أسطر · محرك الكوربوس)', () => {
  let t49c: OkLayout;
  beforeAll(async () => {
    t49c = okLayout(unwrapOk(await engine.layout(T49.text, { w: T49.box.w, h: T49.box.h }, { ...T49.style })));
  });

  it('الجداول الثلاثة الحرفية: ذ-إياب 39/39 (L0=20 · L1=12 · L2=7)', () => {
    for (let li = 0; li < 3; li++) {
      const L = t49c.lines[li]!;
      const y = L.baselineY;
      for (const [x, off] of T49_3L[li]!) {
        expect(hitTest(t49c, x, y).offset).toBe(off);
      }
    }
    expect(t49c.lines.map((l) => l.text)).toEqual(T49.expect.lines);
  });

  it('y→سطر (منتصفات baselines نصف مفتوحة): -100→0 · 20.38→0 · 36.37→0 · 36.39→1 · 51.38→1 · 181.38→2', () => {
    expect(hitTest(t49c, 75, -100).line).toBe(0);
    expect(hitTest(t49c, 75, 20.38).line).toBe(0);
    expect(hitTest(t49c, 75, 36.37).line).toBe(0);
    expect(hitTest(t49c, 75, 36.39).line).toBe(1);
    expect(hitTest(t49c, 75, 51.38).line).toBe(1);
    expect(hitTest(t49c, 75, 181.38).line).toBe(2);
    // y=20.38 داخل نطاق السطر 0 (فوق عتبة التثبيت 1.38) يحل بـx لا بالتثبيت
    expect(hitTest(t49c, 29, 20.38).offset).toBe(11);
  });

  it('beyond-EOL لكل سطر: L0: -23→19 · 180→0 · L1: 20→31 · 180→20 · L2: 56→38 · 180→37', () => {
    for (const [li, xx, eo] of [[0, -23, 19], [0, 180, 0], [1, 20, 31], [1, 180, 20], [2, 56, 38], [2, 180, 37]] as Array<[number, number, number]>) {
      expect(hitTest(t49c, xx, t49c.lines[li]!.baselineY).offset).toBe(eo);
    }
  });
});

describe('hitTest — T3-43 (120×140 → 6 أسطر · محرك الكوربوس)', () => {
  let t43: OkLayout;
  beforeAll(async () => {
    t43 = okLayout(unwrapOk(await engine.layout(T43.text, { w: T43.box.w, h: T43.box.h }, { ...T43.style })));
  });

  it('الجداول الستة الحرفية: ذ-إياب 59/59', () => {
    expect(t43.lines.length).toBe(6);
    for (let li = 0; li < 6; li++) {
      const y = t43.lines[li]!.baselineY;
      for (const [x, off] of T43_6L[li]!) {
        expect(hitTest(t43, x, y).offset).toBe(off);
      }
    }
  });

  it('حدود اللف تُحسم بالـy لا بالـx: النقر x=120 على baseline كل سطر → 0/17/23/35/47/55', () => {
    const bl = t43.lines.map((l) => l.baselineY);
    const endsAt120 = [0, 17, 23, 35, 47, 55];
    for (let li = 0; li < 6; li++) {
      expect(hitTest(t43, 120, bl[li]!).offset).toBe(endsAt120[li]);
    }
    // فواصل y (منتصفات baselines): 43.66 · 79.66 · 115.66 · 151.66 · 187.66
    for (let i = 0; i < 5; i++) {
      expect(eq2((bl[i]! + bl[i + 1]!) / 2, [43.66, 79.66, 115.66, 151.66, 187.66][i]!)).toBe(true);
    }
    expect(hitTest(t43, 60, -50).line).toBe(0);
    expect(hitTest(t43, 60, 25.66).line).toBe(0);
    expect(hitTest(t43, 60, 255.66).line).toBe(5);
  });

  it('مراسي إزاحات نهايات الأسطر (فراغ مبتلع): off10→78 · off22→3 · off34→14 · off46→25 · off54→48', () => {
    const ends = [10, 22, 34, 46, 54];
    const anchors = [78, 3, 14, 25, 48];
    for (let i = 0; i < ends.length; i++) {
      expect(eq2(caretRectAt(t43, ends[i]!, 'upstream').x, anchors[i]!)).toBe(true);
    }
  });
});

describe('hitTest — الليغاتور «لا» والحركات «سُلِّمَ» والكاشيدا', () => {
  it('الليغاتور النسبي «لا»: 3 حدود · الحد الداخلي 95±ε→1 · نقرات نسبية عبر عرض كل غليف (جدول B06§4)', async () => {
    const la = okLayout(unwrapOk(await engine.layout('لا', { w: 100, h: 60 }, { fontSize: 24, direction: 'rtl', align: 'start' })));
    const y = la.lines[0]!.baselineY;
    for (const [x, off] of LA_TABLE) expect(hitTest(la, x, y).offset).toBe(off);
    expect(hitTest(la, 94.999, y).offset).toBe(1);
    expect(hitTest(la, 95.001, y).offset).toBe(1);
    const cells = glyphCells(la.lines[0]!);
    const expectRows = [
      [2, 2, 2, 2, 2, 1, 1, 1], // الغليف الأول بصرياً = جزء الألف c=1 [88,95]
      [1, 1, 1, 1, 1, 0, 0, 0], // الثاني = اللام c=0 [95,100]
    ];
    const fr = [0.0, 0.25, 0.3, 0.49, 0.5, 0.51, 0.7, 0.9];
    for (let gi = 0; gi < cells.length; gi++) {
      const c = cells[gi]!;
      for (let fi = 0; fi < fr.length; fi++) {
        expect(hitTest(la, c.pen + fr[fi]! * c.adv, y).offset).toBe(expectRows[gi]![fi]!);
      }
    }
    // نقرتا 30% (B06§4 ★)
    const h30a = hitTest(la, 90.1, y);
    expect(h30a.offset).toBe(2);
    expect(h30a.affinity).toBe('upstream');
    const h30b = hitTest(la, 96.5, y);
    expect(h30b.offset).toBe(1);
    expect(h30b.affinity).toBe('upstream');
  });

  it('الحركات «سُلِّمَ»: 4 حدود + 15/15 نقرة pen±Δ حول الخلايا الصفرية التقدم → عنقود القاعدة', async () => {
    const sul = okLayout(unwrapOk(await engine.layout('سُلِّمَ', { w: 200, h: 80 }, { fontSize: 24, direction: 'rtl', align: 'start' })));
    const y = sul.lines[0]!.baselineY;
    for (const [x, off] of SUL_TABLE) expect(hitTest(sul, x, y).offset).toBe(off);
    const cells = glyphCells(sul.lines[0]!);
    const expected: Record<string, number> = {
      '5 pen-3': 7, '5 pen-1': 7, '5 pen+0': 7, '5 pen+1': 7, '5 pen+3': 7,
      '2 pen-3': 5, '2 pen-1': 5, '2 pen+0': 5, '2 pen+1': 5, '2 pen+3': 5,
      '0 pen-3': 5, '0 pen-1': 2, '0 pen+0': 2, '0 pen+1': 2, '0 pen+3': 2,
    };
    let n15 = 0;
    for (const c of cells) {
      if (c.adv > 0) continue;
      for (const dx of [-3, -1, 0, 1, 3]) {
        const key = `${c.abs} pen${dx >= 0 ? '+' : ''}${dx}`;
        if (hitTest(sul, c.pen + dx, y).offset === expected[key]!) n15++;
        expect(hitTest(sul, c.pen + dx, y).offset).toBe(expected[key]!);
      }
    }
    expect(n15).toBe(15);
  });

  it('الكاشيدا: 16 حداً حرفياً + منتصفات خلايا الكاشيدا الست → إزاحة عنقود سابقه (وحدة الضرب = العنقود)', async () => {
    const KTEXT = 'بسم الله الرحمن الرحيم';
    const nat = unwrapOk(await engine.layout(KTEXT, { w: 4000, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start' }));
    const Wn = nat.lines[0]!.width;
    let found: OkLayout | null = null;
    let usedW = 0;
    for (const f of [0.94, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7]) {
      const w = Wn * f;
      const r = unwrapOk(await engine.layout(KTEXT, { w, h: 120 }, { fontSize: 20, direction: 'rtl', align: 'justify' }));
      if (r.fontWarnings?.some((x) => x.startsWith('KASHIDA_JUSTIFIED_LINE'))) { found = okLayout(r); usedW = w; break; }
    }
    expect(found).not.toBeNull();
    expect(eq2(usedW, 152.28)).toBe(true);
    const y = found!.lines[0]!.baselineY;
    for (const [x, off] of KASH_TABLE) expect(hitTest(found!, x, y).offset).toBe(off);
    const cells = glyphCells(found!.lines[0]!);
    const kashExpect: Record<number, number> = { 14: 15, 13: 13, 12: 12, 6: 6, 1: 1, 0: 1 };
    let n6 = 0;
    for (let gi = 1; gi < cells.length; gi++) {
      const c = cells[gi]!;
      const prev = cells[gi - 1]!;
      if (c.abs === prev.abs && c.adv > 0) {
        expect(hitTest(found!, c.pen + c.adv / 2, y).offset).toBe(kashExpect[c.abs]!);
        n6++;
      }
    }
    expect(n6).toBe(6);
    // الرتابة بوحدة العنقود (العقد العام): 0 خرقاً
    let viol = 0;
    let prevX = -Infinity;
    for (let x = leftEdgeOf(found!.lines[0]!) - 2; x <= rightEdgeOf(found!.lines[0]!) + 2 + EPS; x += 0.25) {
      const r = hitTest(found!, x, y);
      const c = caretRectAt(found!, r.offset, r.affinity);
      if (c.x < prevX - EPS) viol++;
      prevX = c.x;
    }
    expect(viol).toBe(0);
  });
});

describe('hitTest — السطر الفارغ والتثبيت الرأسي وboxOrigin (C02)', () => {
  let empty: OkLayout;
  beforeAll(async () => {
    empty = okLayout(unwrapOk(await engine.layout('أب\n\nج', { w: 200, h: 200 }, { fontSize: 24, lineHeight: 1.5, direction: 'rtl', align: 'start' })));
  });

  it('السطر الفارغ: hitTest(x أيّاً, y=61.66) → {offset:3, line:1, downstream, leading} — 5 نقرات + فواصل النطاق', () => {
    expect(empty.lines.length).toBe(3);
    expect(eq2(empty.lines[1]!.baselineY, 61.66)).toBe(true);
    for (const xx of [-50, 0, 50, 100, 200]) {
      const r = hitTest(empty, xx, 61.66);
      expect(r.offset).toBe(3);
      expect(r.line).toBe(1);
      expect(r.affinity).toBe('downstream');
      expect(r.boundary).toBe('leading');
    }
    // فواصل النطاق (43.66/79.66 بمنزلتين)
    const bl = empty.lines.map((l) => l.baselineY);
    expect(hitTest(empty, 100, (bl[0]! + bl[1]!) / 2 - 0.001).line).toBe(0);
    expect(hitTest(empty, 100, (bl[0]! + bl[1]!) / 2 + 0.001).line).toBe(1);
    expect(hitTest(empty, 100, (bl[1]! + bl[2]!) / 2 - 0.001).line).toBe(1);
    expect(hitTest(empty, 100, (bl[1]! + bl[2]!) / 2 + 0.001).line).toBe(2);
  });

  it('التثبيت الرأسي ±999: y=-999 → {line:0, off:0} · y=+999 → {line:2, off:5} · نقرة تحت الكل x يسار → off=5', () => {
    expect(hitTest(empty, 100, -999)).toMatchObject({ line: 0, offset: 0 });
    expect(hitTest(empty, 100, 999)).toMatchObject({ line: 2, offset: 5 });
    expect(hitTest(empty, -40, 999).offset).toBe(5);
  });

  it('مرساة السطر الفارغ عبر boxOrigin: {x:200, y:36, w:1, h:40.87} + عقود LTR/start→0 · center→100 · RTL/end→0', () => {
    const bo: HitBoxOrigin = { direction: 'rtl', stripLeft: 0, stripRight: 200 };
    const rect = caretRectAt(empty, 3, 'downstream', { boxOrigin: bo, metrics });
    expect(eq2(rect.x, 200)).toBe(true);
    expect(eq2(rect.y, 36)).toBe(true);
    expect(eq2(rect.w, 1)).toBe(true);
    expect(eq2(rect.h, 40.87)).toBe(true); // امتداد hhea عند fs=24 (25.66+15.22)
    expect(eq2(caretRectAt(empty, 3, 'downstream', { boxOrigin: { direction: 'ltr', stripLeft: 0, stripRight: 200 } }).x, 0)).toBe(true);
    expect(eq2(caretRectAt(empty, 3, 'downstream', { boxOrigin: { direction: 'rtl', align: 'center', stripLeft: 0, stripRight: 200 } }).x, 100)).toBe(true);
    expect(eq2(caretRectAt(empty, 3, 'downstream', { boxOrigin: { direction: 'rtl', align: 'end', stripLeft: 0, stripRight: 200 } }).x, 0)).toBe(true);
    expect(() => caretRectAt(empty, 3, 'downstream')).toThrowError('HITTEST_BOX_ORIGIN_REQUIRED');
  });
});

describe('hitTest — RTL spill «١٢٣٤٥٦٧٨٩٠١٢» (box w=60): حالات snap السبع', () => {
  it('الحالات الست + spill: [-58→0, -48→0, -43→1, 6→6, 60→12, 70→12] والنطاق [−48,60] بلا قصّ', async () => {
    const spill = okLayout(unwrapOk(
      await engine.layout('١٢٣٤٥٦٧٨٩٠١٢', { w: 60, h: 120 }, { fontSize: 20, direction: 'rtl', align: 'start', autofit: false, minFontSize: 20 }),
    ));
    const y = spill.lines[0]!.baselineY;
    expect(spill.lines.length).toBe(1);
    expect(eq2(spill.lines[0]!.width, 108)).toBe(true);
    expect(spill.overflow).toBe(true);
    const cells = glyphCells(spill.lines[0]!);
    const leftEdge = cells[0]!.pen;
    const rightEdge = cells[cells.length - 1]!.pen + cells[cells.length - 1]!.adv;
    expect(eq2(leftEdge, -48)).toBe(true); // فيض يسار (الحالة السابعة)
    expect(eq2(rightEdge, 60)).toBe(true);
    for (const [xx, eo] of [[-58, 0], [-48, 0], [-43, 1], [6, 6], [60, 12], [70, 12]] as Array<[number, number]>) {
      expect(hitTest(spill, xx, y).offset).toBe(eo);
    }
    // الرتابة عبر السالب: 0 خرقاً
    let viol = 0;
    let prev = -Infinity;
    for (let x = leftEdge - 2; x <= rightEdge + 2 + EPS; x += 0.25) {
      const r = hitTest(spill, x, y);
      const c = caretRectAt(spill, r.offset, r.affinity);
      if (c.x < prev - EPS) viol++;
      prev = c.x;
    }
    expect(viol).toBe(0);
  });
});

describe('hitTest — المرآة LTR بجزيرة عربية (hello مرحبا world)', () => {
  it('جدول 18 حداً + تصادم الاتجاه (52/93→11 · −ε→6) + ازدواج affinity لoff=11 + beyond', async () => {
    const mirror = okLayout(unwrapOk(await engine.layout('hello مرحبا world', { w: 400, h: 60 }, { fontSize: 20, direction: 'ltr', align: 'start' })));
    const y = mirror.lines[0]!.baselineY;
    for (const [x, off] of MIRROR_TABLE) expect(hitTest(mirror, x, y).offset).toBe(off);
    // تصادم الاتجاه: الخلية اليمنى تكسب (نصف مفتوحة) والقرين المظلل
    expect(hitTest(mirror, 52, y).offset).toBe(11);
    expect(hitTest(mirror, 93, y).offset).toBe(11);
    expect(hitTest(mirror, 51.999, y).offset).toBe(6);
    expect(hitTest(mirror, 92.999, y).offset).toBe(6);
    // ازدواج affinity لoff=11: hitTest(52)→{11,upstream}↦x=52 · hitTest(93)→{11,downstream}↦x=93
    const h52 = hitTest(mirror, 52, y);
    const h93 = hitTest(mirror, 93, y);
    expect(h52.offset).toBe(11);
    expect(h52.affinity).toBe('upstream');
    expect(caretRectAt(mirror, h52.offset, h52.affinity).x).toBe(52);
    expect(h93.offset).toBe(11);
    expect(h93.affinity).toBe('downstream');
    expect(caretRectAt(mirror, h93.offset, h93.affinity).x).toBe(93);
    // beyond: يسار−10 → off=0 · يمين+10 → off=17
    expect(hitTest(mirror, -10, y).offset).toBe(0);
    expect(hitTest(mirror, 163, y).offset).toBe(17);
  });
});

describe('hitTest — عقود الدفاع (ق7) وقرارات الارتفاع (ق1/ق2) والحتمية', () => {
  let t49s: OkLayout;
  let t49c: OkLayout;
  let la: OkLayout;
  beforeAll(async () => {
    t49s = okLayout(unwrapOk(await engineReg.layout(T49.text, { w: 1200, h: 200 }, { ...T49.style })));
    t49c = okLayout(unwrapOk(await engine.layout(T49.text, { w: T49.box.w, h: T49.box.h }, { ...T49.style })));
    la = okLayout(unwrapOk(await engine.layout('لا', { w: 100, h: 60 }, { fontSize: 24, direction: 'rtl', align: 'start' })));
  });

  it('ق7: empty→LAYOUT_EMPTY · invalid→LAYOUT_INVALID:BOX_NON_POSITIVE · NaN/∞→TypeError · offset خارج/كسري→RangeError', async () => {
    const rawEmpty = await engine.layout('', { w: 100, h: 50 }, { fontSize: 20 });
    expect(() => hitTest(rawEmpty, 10, 10)).toThrowError('LAYOUT_EMPTY');
    expect(() => caretRectAt(rawEmpty, 0, 'downstream')).toThrowError('LAYOUT_EMPTY');
    const rawInvalid = await engine.layout('نص', { w: -5, h: 50 }, { fontSize: 20 });
    let invalidMsg = '';
    try { hitTest(rawInvalid, 10, 10); } catch (e) { invalidMsg = (e as Error).message; }
    expect(invalidMsg.startsWith('LAYOUT_INVALID')).toBe(true);
    expect(invalidMsg).toContain('BOX_NON_POSITIVE');
    expect(() => hitTest(t49s, NaN, 10)).toThrowError(TypeError);
    expect(() => hitTest(t49s, 10, Infinity)).toThrowError(TypeError);
    expect(() => caretRectAt(t49s, 999, 'downstream')).toThrowError(RangeError);
    expect(() => caretRectAt(t49s, 2.5, 'downstream')).toThrowError(RangeError);
  });

  it('ق1 (fs=20, metrics): y=0 · h=34.06 (لا lineH=30) · x=1200 — وق1 (fs=24, «لا»): h=40.87 · x=95', () => {
    const c1 = caretRectAt(t49s, 0, 'downstream', { metrics });
    expect(eq2(c1.y, 0)).toBe(true);
    expect(eq2(c1.h, 34.06)).toBe(true); // 21.38+12.68
    expect(eq2(c1.x, 1200)).toBe(true);
    expect(eq2(c1.w, 1)).toBe(true);
    const c2 = caretRectAt(la, 1, 'upstream', { metrics });
    expect(eq2(c2.h, 40.87)).toBe(true); // 25.66+15.22
    expect(eq2(c2.y, 0)).toBe(true);
    expect(eq2(c2.x, 95)).toBe(true);
  });

  it('الاحتياط بلا metrics (T3-49 3 أسطر): lineH=90/3=30 · y=6.38 · x=7 — وق2: caretWidth=2 → w=2', () => {
    const c3 = caretRectAt(t49c, 19, 'upstream');
    expect(eq2(c3.h, 30)).toBe(true);
    expect(eq2(c3.y, 6.38)).toBe(true);
    expect(eq2(c3.x, 7)).toBe(true);
    const c4 = caretRectAt(t49s, 0, 'downstream', { metrics, caretWidth: 2 });
    expect(eq2(c4.w, 2)).toBe(true);
  });

  it('الحتمية: نداءان ⇒ بالبت متطابقان (عيّنة من الجداول الثلاثة)', () => {
    const y = t49s.lines[0]!.baselineY;
    const sample = [T49S[0]!, T49S[7]!, T49S[15]!, T49S[23]!, T49S[31]!, T49S[38]!];
    for (const [x] of sample) {
      const a = JSON.stringify(hitTest(t49s, x, y)) + JSON.stringify(caretRectAt(t49s, hitTest(t49s, x, y).offset, hitTest(t49s, x, y).affinity));
      const b = JSON.stringify(hitTest(t49s, x, y)) + JSON.stringify(caretRectAt(t49s, hitTest(t49s, x, y).offset, hitTest(t49s, x, y).affinity));
      expect(a).toBe(b);
    }
    const yc = t49c.lines[1]!.baselineY;
    for (const [x] of [T49_3L[1]![0]!, T49_3L[1]![5]!, T49_3L[1]![11]!]) {
      expect(JSON.stringify(hitTest(t49c, x, yc))).toBe(JSON.stringify(hitTest(t49c, x, yc)));
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// P16-CP1 (جولة الجراحة) — إغلاق البند الحاجز F01-a1 (المسبار الخام قال:
// TypeError: Cannot read properties of undefined (reading 'logicalStart')).
// ═══════════════════════════════════════════════════════════════════════════
describe('P16-CP1 — F01-a1: فراغات الصدارة المبتلعة في caretRectAt', () => {
  it('إزاحات الفجوة 0..2 على «≴≴≴مقدمة هنا» لا ترمي وترتكز عند مرساة بداية أول سطر (x=600 حرفياً)', async () => {
    const r = okLayout(unwrapOk(await engine.layout('   مقدمة هنا', { w: 600, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start' })));
    // أرضية NEW-16-F01-01: المحرك يقفز وحدات الصدارة عديمة الحبر — أول سطر يبدأ عند 3:
    expect(r.lines[0]!.logicalStart).toBe(3);
    const ref = caretRectAt(r, 3, 'downstream'); // المرساة المغطاة عند بداية السطر
    expect(eq2(ref.x, 600)).toBe(true); // رقم الصائد الحرفي (verify: caretRectAt(3) ⇒ x=600.00)
    for (const off of [0, 1, 2]) {
      // قبل الرقعة: li=−1 ⇒ lines[−1] ⇒ TypeError خام غير موثق — الآن: قصَّ إلى lineStart
      const c = caretRectAt(r, off, 'downstream');
      expect(eq2(c.x, ref.x)).toBe(true);
      expect(eq2(c.y, ref.y)).toBe(true);
      expect(c.w).toBe(ref.w);
      expect(c.h).toBe(ref.h);
    }
    // المرايا upstream: نفس القصَّ مع مرساة الحد الختامي للعنقود الأول (leadingAnchor)
    const refUp = caretRectAt(r, 3, 'upstream');
    const cUp = caretRectAt(r, 0, 'upstream');
    expect(eq2(cUp.x, refUp.x)).toBe(true);
  });
});
