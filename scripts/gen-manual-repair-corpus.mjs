// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 15 (FR-T5-010) · gen-manual-repair-corpus.mjs
// مولّد عطلة الإصلاح اليدوي — 8 حالات MR-01..MR-08 تحت
// tests/fixtures/corpus/manual-repair/ · لكل حالة لوحتان (صفحة الوسخ + مرجع
// نظيف لفحوص الاستعادة) + رقعة 3×3 في MR-06 + manifest.json.
//
// الحالات (توزيع الأدوات المجمد — 13 عملية):
//   MR-01 صفحة مسطحة + كتلة حمراء → repair-brush تعبئة لون (قرص ضربة نقطة).
//   MR-02 صفحة متدرّجة → clone (نسخ منطقة نظيفة فوق الكتلة).
//   MR-03 صفحة وسخة ب artefactين → clone ثم mask-eraser (دلالات الاستعادة:
//        الممحاة تعيد بكسلات الأساس المرسَّى — وليس بكسلات المرجع النظيف).
//   MR-04 صفحة مسطحة → local-fill مضلع + local-fill sampled من نقطة.
//   MR-05 صفحة متدرّجة → region-restore بضربتي مستطيل.
//   MR-06 صفحة مسطحة → patch-replacement (رقعة أصل 3×3).
//   MR-07 جلسة متعددة العمليات: repair-brush ثم clone يقرأ نتيجتها —
//        قانون التسلسل 15-3 (مصدر الاستنساخ يرى ملء الأولى).
//   MR-08 color-sampling + سلسلة لا-أثر (ضربة فرشاة بلا نقاط + مضلع منطبق
//        على مستقيم) ⇒ مرشح أثره صفر — مسموح ومسجَّل (مرآة بوابة 16 في P13).
//
// شرائع ملزمة (كلها مفروضة برمجياً أدناه — أي خرق = خروج 1 بصفر كتابات):
// 1) قانون الخلو من الخطوط: SVG = مستطيلات/تدرّجات حصراً — صفر <text>/
//    <tspan>/font-* (فحص نصي على كل SVG قبل الرسم).
// 2) الحتمية: إحداثيات مثبتة — لا RNG ولا ساعة. كل لوحة تُرسم مرتين ويُطالب
//    بتطابق PNG بتّياً (الصفحة والمرجع والرقعة معاً).
// 3) العدّ التحليلي (قلب المرحلة): affectedPx متوقع بالحساب اليدوي المجمد
//    (HAND_EXPECTED) ويُطابق مرتين: (أ) التوأم — مرآة حرفية لرياضيات المحرك
//    (stampCircle/stampStroke/stampRect/stampPolygon من maskOps.ts + دلالات
//    affectedPx من traditionalEngine.ts: solid/sampled/gradient-fill =
//    countMaskPixels، clone-stamp = w·h، masked-blend = countMaskPixels،
//    patch = Σ أبعاد الرقع، color-sampling = 0) و(ب) إعادة اشتقاق مستقلة
//    البنية (عدّ أعمدة القناع / صيغة صندوق / scanline بترتيب معاكس).
// 4) العقد الحقيقي: كل ops تُفحص عبر validateRepairOps الفعلي عبر npx tsx -e
//    (نمط gen-bubble-cleanup-golden.mjs — TSX_TSCONFIG_PATH) وتُطابق ثوابت
//    العقد (MANUAL_REPAIR_ENGINE_VERSION=1، REPAIR_OPS_VERSION='rops:v1').
// 5) لا كتابة جزئية أبداً: كل الفحوص أولاً (بما فيها تمريرة tsx) ثم الكتابة،
//    ثم تحقق ما بعد الكتابة (بصمات القرص = بصمات البيان حرفياً).
//
// ملاحظة استقرار (ميراث P11): pageSha256/referenceSha256 فوق بايتات ملفات PNG
// كما يفرض المخطط — استقرار بتّي عابر للمنصات غير مُدَّعى لترميز sharp؛ الحتمية
// داخل التشغيلة الواحدة مفروضة بالرسم المزدوج أعلاه.
//
// التشغيل من جذر المستودع:  npx node scripts/gen-manual-repair-corpus.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

const ROOT = process.cwd();
const OUT = 'tests/fixtures/corpus/manual-repair';
const STAMP = 'P15 fixed-stamp (deterministic — no live clock)';
const CASE_COUNT = 8;
const OP_COUNT = 13;
/** تعداد الأدوات المجمد عبر الحالات الثماني. */
const OP_CENSUS = {
  'repair-brush': 3, // MR-01, MR-07, MR-08
  clone: 3,          // MR-02, MR-03, MR-07
  'mask-eraser': 1,  // MR-03
  'color-sampling': 1, // MR-08
  'local-fill': 3,   // MR-04 ×2, MR-08
  'region-restore': 1, // MR-05
  'patch-replacement': 1, // MR-06
};
/** ثوابت العقد المعلنة في البيان — تُطابق الفعلية عبر تمريرة tsx. */
const CONTRACT = { engineVersion: 1, opsVersion: 'rops:v1' };
/** العدّ اليدوي المجمد (حساب تحليلي على الورق — الشرح في notes لكل حالة). */
const HAND_EXPECTED = {
  'MR-01': { opsApplied: 1, affectedPx: 197 },
  'MR-02': { opsApplied: 1, affectedPx: 1200 },
  'MR-03': { opsApplied: 2, affectedPx: 977 },
  'MR-04': { opsApplied: 2, affectedPx: 2240 },
  'MR-05': { opsApplied: 1, affectedPx: 792 },
  'MR-06': { opsApplied: 1, affectedPx: 9 },
  'MR-07': { opsApplied: 2, affectedPx: 453 },
  'MR-08': { opsApplied: 3, affectedPx: 0 },
};

const PW = 480;
const PH = 640;

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// ═══════════════════ التوأم — مرآة حرفية لرياضيات المحرك ═══════════════════
// المصدر: src/main/services/editor/maskOps.ts:27-115 + applyStrokes (فرع
// brush/eraser/rect/ellipse/polygon فقط — corpus لا يستعمل wand) ودلالات
// affectedPx من src/main/services/cleaning/traditionalEngine.ts:648-705.

function twinStampCircle(m, cx, cy, r, on) {
  if (r <= 0) return;
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(m.width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(m.height - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) m.data[y * m.width + x] = on ? 255 : 0;
    }
  }
}

function twinStampStroke(m, points, r, on) {
  if (points.length === 0) return;
  if (points.length === 1) {
    twinStampCircle(m, points[0].x, points[0].y, r, on);
    return;
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(dist / Math.max(0.5, r / 2)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      twinStampCircle(m, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, r, on);
    }
  }
}

function twinStampRect(m, box, on) {
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(m.width - 1, Math.ceil(box.x + box.w) - 1);
  const y1 = Math.min(m.height - 1, Math.ceil(box.y + box.h) - 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) m.data[y * m.width + x] = on ? 255 : 0;
  }
}

function twinStampPolygon(m, polygon, on) {
  if (polygon.length < 3) return;
  const ys = polygon.map((p) => p[1]);
  const yStart = Math.max(0, Math.floor(Math.min(...ys)));
  const yEnd = Math.min(m.height - 1, Math.ceil(Math.max(...ys)));
  for (let y = yStart; y <= yEnd; y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < polygon.length; i++) {
      const p1 = polygon[i];
      const p2 = polygon[(i + 1) % polygon.length];
      if (p1[1] === p2[1]) continue;
      const ymin = Math.min(p1[1], p2[1]);
      const ymax = Math.max(p1[1], p2[1]);
      if (yc < ymin || yc >= ymax) continue;
      xs.push(p1[0] + ((yc - p1[1]) / (p2[1] - p1[1])) * (p2[0] - p1[0]));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.max(0, Math.round(xs[i]));
      const xb = Math.min(m.width - 1, Math.round(xs[i + 1]));
      for (let x = xa; x <= xb; x++) m.data[y * m.width + x] = on ? 255 : 0;
    }
  }
}

/** مرآة applyStrokes (combine='replace' فوق قناع فارغ — نمط strokesToMask). */
function twinStrokesMask(strokes, width, height) {
  const strokesMask = new Uint8Array(width * height);
  const sm = { width, height, data: strokesMask };
  for (const s of strokes) {
    if (s.tool === 'brush') twinStampStroke(sm, s.points, s.radius, true);
    else if (s.tool === 'rect' && s.box) twinStampRect(sm, s.box, true);
    else if ((s.tool === 'polygon' || s.tool === 'lasso') && s.polygon) twinStampPolygon(sm, s.polygon, true);
  }
  for (const s of strokes) {
    if (s.tool === 'eraser') {
      const eraser = new Uint8Array(width * height);
      twinStampStroke({ width, height, data: eraser }, s.points, s.radius, true);
      for (let i = 0; i < strokesMask.length; i++) if (eraser[i] !== 0) strokesMask[i] = 0;
    }
  }
  return strokesMask; // فوق قناع فارغ + replace ⇒ القناع النهائي حرفياً
}

function twinCount(mask) {
  let n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i] > 0) n++;
  return n;
}

/** العدّ التوأم الكامل لسلسلة عمليات — دلالات affectedPx الحرفية للمحرك. */
function twinDerive(ops, width, height, patchDims) {
  let affectedPx = 0;
  let opsApplied = 0;
  const perOp = [];
  for (const op of ops) {
    let px = 0;
    switch (op.tool) {
      case 'repair-brush':
      case 'local-fill': {
        px = twinCount(twinStrokesMask(op.params.strokes, width, height));
        break;
      }
      case 'clone': {
        px = op.params.srcBox.w * op.params.srcBox.h; // clone-stamp حرفياً
        break;
      }
      case 'mask-eraser':
      case 'region-restore': {
        px = twinCount(twinStrokesMask(op.params.strokes, width, height)); // masked-blend
        break;
      }
      case 'color-sampling': {
        px = 0; // قراءة لون فقط
        break;
      }
      case 'patch-replacement': {
        for (const p of op.params.patches) {
          const d = patchDims.get(p.patchAssetId);
          if (d === undefined) throw new Error(`twinDerive: رقعة مجهولة ${p.patchAssetId}`);
          px += d.width * d.height;
        }
        break;
      }
    }
    affectedPx += px;
    opsApplied++;
    perOp.push({ tool: op.tool, affectedPx: px });
  }
  return { opsApplied, affectedPx, perOp };
}

// ═══════════════ إعادة الاشتقاق المستقلة (بنية مختلفة عن التوأم) ═══════════════

/** قرص نصف قطر r حول مركز صحيح: عدد النقاط الشبكية dx²+dy² ≤ r² (عدّ أعمدة). */
function rederiveDiscPx(cx, cy, r, width, height) {
  let n = 0;
  for (let dy = -r; dy <= r; dy++) {
    const y = cy + dy;
    if (y < 0 || y >= height) continue;
    const dxMax = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let dx = -dxMax; dx <= dxMax; dx++) {
      const x = cx + dx;
      if (x < 0 || x >= width) continue;
      n++;
    }
  }
  return n;
}

/** مستطيل كسري: صيغة نصف-مفتوحة [floor, ceil) المقيدة باللوحة. */
function rederiveRectPx(box, width, height) {
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(width, Math.ceil(box.x + box.w));
  const y1 = Math.min(height, Math.ceil(box.y + box.h));
  return Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
}

/** scanline معاكس البنية: تقاطعات تنازلية + تقريب floor(v+0.5) بدل Math.round. */
function rederivePolygonPx(polygon, width, height) {
  let n = 0;
  const yLo = Math.max(0, Math.floor(Math.min(...polygon.map((p) => p[1]))));
  const yHi = Math.min(height - 1, Math.ceil(Math.max(...polygon.map((p) => p[1]))));
  for (let y = yLo; y <= yHi; y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = polygon.length - 1; i >= 0; i--) {
      const p1 = polygon[i];
      const p2 = polygon[(i + polygon.length - 1) % polygon.length];
      if (p1[1] === p2[1]) continue;
      const ymin = Math.min(p1[1], p2[1]);
      const ymax = Math.max(p1[1], p2[1]);
      if (yc < ymin || yc >= ymax) continue;
      xs.push(p1[0] + ((yc - p1[1]) / (p2[1] - p1[1])) * (p2[0] - p1[0]));
    }
    xs.sort((a, b) => b - a);
    for (let i = xs.length - 1; i >= 1; i -= 2) {
      const xb = Math.min(width - 1, Math.floor(xs[i - 1] + 0.5));
      const xa = Math.max(0, Math.floor(xs[i] + 0.5));
      n += Math.max(0, xb - xa + 1);
    }
  }
  return n;
}

/** إعادة اشتقاق affectedPx لحالة كاملة بمسار مستقل عن التوأم. */
function rederive(ops, width, height, patchDims) {
  let affectedPx = 0;
  let opsApplied = 0;
  for (const op of ops) {
    let px = 0;
    if (op.tool === 'repair-brush' || op.tool === 'local-fill' || op.tool === 'mask-eraser' || op.tool === 'region-restore') {
      for (const s of op.params.strokes) {
        if (s.tool === 'brush' || s.tool === 'eraser') {
          // corpus يستعمل ضربات فرشاة أحادية النقطة حصراً — القرص تحليلي مباشرة.
          if (s.points.length === 1) px += rederiveDiscPx(s.points[0].x, s.points[0].y, s.radius, width, height);
          else if (s.points.length > 1) throw new Error('rederive: ضربة فرشاة متعددة النقاط — وسّع الإعادة');
        } else if (s.tool === 'rect' && s.box) px += rederiveRectPx(s.box, width, height);
        else if ((s.tool === 'polygon' || s.tool === 'lasso') && s.polygon) px += rederivePolygonPx(s.polygon, width, height);
      }
    } else if (op.tool === 'clone') {
      px = op.params.srcBox.w * op.params.srcBox.h;
    } else if (op.tool === 'color-sampling') {
      px = 0;
    } else if (op.tool === 'patch-replacement') {
      for (const p of op.params.patches) {
        const d = patchDims.get(p.patchAssetId);
        if (d === undefined) throw new Error(`rederive: رقعة مجهولة ${p.patchAssetId}`);
        px += d.width * d.height;
      }
    }
    affectedPx += px;
    opsApplied++;
  }
  return { opsApplied, affectedPx };
}

// ═══════════════════ بناء SVG (قانون الخلو من الخطوط) ═══════════════════

function svgPage(w, h, defs, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`;
}

/** فحص قانون الخلو من الخطوط — أي ظل نص/خط = رفض. */
function assertFontFree(svg) {
  const banned = ['<text', '<tspan', 'font-family', 'font-size', 'text-anchor'];
  for (const b of banned) if (svg.includes(b)) throw new Error(`gen-manual-repair-corpus: SVG يحتوي ${b} — قانون الخلو من الخطوط مكسور`);
}

async function renderPng(svg) {
  return new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer());
}

async function encodeRgbaPng(rgba, w, h) {
  return new Uint8Array(await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

// ═══════════════════ تعريف الحالات الثماني (إحداثيات مثبتة) ═══════════════════

const CASES = [];

// MR-01 · repair-brush تعبئة لون: قرص ضربة نقطة واحدة r=8 حول (122,160).
// العدّ اليدوي: صفوف dy=-8..8 بعرض 2·floor(√(64−dy²))+1:
// 17 + 2·(15+15+15+13+13+11+7+1) = 197.
CASES.push({
  caseId: 'MR-01', width: PW, height: PH,
  background: { kind: 'flat', color: '#c8c8c8' },
  pageBody: '<rect x="100" y="130" width="44" height="60" fill="#b03030"/>',
  refBody: '',
  ops: [{
    v: 1, tool: 'repair-brush',
    params: {
      strokes: [{ tool: 'brush', points: [{ x: 122, y: 160 }], radius: 8 }],
      fill: { kind: 'color', color: { r: 200, g: 200, b: 200 } },
    },
  }],
  route: 'applied',
  notes: 'repair-brush color fill over the red block: single-point brush stroke disc r=8 at (122,160); lattice count dx^2+dy^2<=64 gives 17+2*(15+15+15+13+13+11+7+1)=197; solid-fill affectedPx = countMaskPixels = 197.',
});

// MR-02 · clone فوق كتلة على صفحة متدرّجة: affectedPx = srcBox.w·srcBox.h
// = 40·30 = 1200 (دلالة clone-stamp الحرفية — وإن تطابق المحتوى).
CASES.push({
  caseId: 'MR-02', width: PW, height: PH,
  background: { kind: 'linear-gradient', x1: 0, y1: 0, x2: 480, y2: 640, from: '#9aa5b1', to: '#e8edf2' },
  pageBody: '<rect x="300" y="380" width="40" height="30" fill="#30343a"/>',
  refBody: '',
  ops: [{
    v: 1, tool: 'clone',
    params: { srcBox: { x: 60, y: 100, w: 40, h: 30 }, dstX: 300, dstY: 380 },
  }],
  route: 'applied',
  notes: 'clone-stamp copies clean gradient area (60,100,40x30) over the dark block at (300,380); clone-stamp meta.affectedPx = srcBox.w*srcBox.h = 40*30 = 1200 by definition.',
});

// MR-03 · clone ثم mask-eraser (دلالات الاستعادة): الممحاة تُعيد بكسلات
// الأساس المرسَّى (الصفحة الوسخة نفسها) داخل قرصها — أي أن جزء الكتلة
// الحمراء يظهَر من جديد بعد الاستنساخ. العدّ: clone 36·24=864 + قرص r=6
// حول (268,162): 13 + 2·(11+11+11+9+7+1) = 113 ⇒ المجموع 977.
CASES.push({
  caseId: 'MR-03', width: PW, height: PH,
  background: { kind: 'flat', color: '#d8d2c8' },
  pageBody: '<rect x="250" y="150" width="36" height="24" fill="#7a2020"/><rect x="120" y="420" width="30" height="22" fill="#20507a"/>',
  refBody: '',
  ops: [
    { v: 1, tool: 'clone', params: { srcBox: { x: 60, y: 150, w: 36, h: 24 }, dstX: 250, dstY: 150 } },
    {
      v: 1, tool: 'mask-eraser',
      params: {
        strokes: [{ tool: 'brush', points: [{ x: 268, y: 162 }], radius: 6 }],
        featherRadius: 0,
      },
    },
  ],
  route: 'applied',
  notes: 'clone (864 = 36*24) then mask-eraser with a single-point brush disc r=6 at (268,162) inside the cloned zone: masked-blend restores ANCHORED-BASE pixels there (the red artifact re-appears — restore semantics read the fold base, not the clean reference); disc count 13+2*(11+11+11+9+7+1)=113; total 864+113=977.',
});

// MR-04 · local-fill مضلع + sampled: مثلث قائم [[100,100],[160,100],[100,160]]
// scanline: صف y=100..159 بعرض round(259.5−y)−100+1 = 61−(y−100)
// ⇒ Σ = (61+2)·60/2 = 1890؛ ثم مستطيل 25×14 = 350 ⇒ 2240.
CASES.push({
  caseId: 'MR-04', width: PW, height: PH,
  background: { kind: 'flat', color: '#cfcfcf' },
  pageBody: '<rect x="330" y="520" width="24" height="18" fill="#666666"/>',
  refBody: '',
  ops: [
    {
      v: 1, tool: 'local-fill',
      params: {
        strokes: [{ tool: 'polygon', points: [], radius: 1, polygon: [[100, 100], [160, 100], [100, 160]] }],
        fill: { kind: 'color', color: { r: 210, g: 210, b: 210 } },
      },
    },
    {
      v: 1, tool: 'local-fill',
      params: {
        strokes: [{ tool: 'rect', points: [], radius: 1, box: { x: 200, y: 300, w: 25, h: 14 } }],
        fill: { kind: 'sample', sample: { x: 12, y: 12 } },
      },
    },
  ],
  route: 'applied',
  notes: 'local-fill #1: polygon stroke over right triangle [[100,100],[160,100],[100,160]] — even-odd scanline at yc=y+0.5, crossings [100, 259.5-y], row width round(259.5-y)-100+1 = 61-(y-100) for y=100..159, sum = (61+2)*60/2 = 1890. local-fill #2: rect stroke 25x14 = 350 (integer box: [floor,ceil) exact) filled by sampled-fill from (12,12); sampled-fill affectedPx = countMaskPixels = 350. Total 1890+350=2240.',
});

// MR-05 · region-restore بضربتي مستطيل على صفحة متدرّجة: masked-blend من
// الأصل — أول عملية في السلسلة فالاستعادة لا-أثر بصرياً، لكن العدّ =
// countMaskPixels = 30·20 + 16·12 = 600+192 = 792.
CASES.push({
  caseId: 'MR-05', width: PW, height: PH,
  background: { kind: 'linear-gradient', x1: 0, y1: 640, x2: 480, y2: 0, from: '#8fa3b8', to: '#eef2f6' },
  pageBody: '<rect x="150" y="250" width="30" height="20" fill="#5b3a3a"/><rect x="300" y="400" width="16" height="12" fill="#3a5b4a"/>',
  refBody: '',
  ops: [{
    v: 1, tool: 'region-restore',
    params: {
      strokes: [
        { tool: 'rect', points: [], radius: 1, box: { x: 150, y: 250, w: 30, h: 20 } },
        { tool: 'rect', points: [], radius: 1, box: { x: 300, y: 400, w: 16, h: 12 } },
      ],
    },
  }],
  route: 'applied',
  notes: 'region-restore with two rect strokes (30x20 + 16x12): masked-blend from the anchored original — first op of the chain so pixels are restored to themselves (no visual change), yet affectedPx = countMaskPixels = 600+192 = 792; featherRadius omitted (undefined branch of the validator).',
});

// MR-06 · patch-replacement برقعة أصل 3×3: affectedPx = Σ patch.w·patch.h
// = 3·3 = 9 (أبعاد فك PNG للرقعة — لا أبعاد الصفحة).
CASES.push({
  caseId: 'MR-06', width: PW, height: PH,
  background: { kind: 'flat', color: '#c8c8c8' },
  pageBody: '<rect x="214" y="134" width="16" height="16" fill="#555555"/>',
  refBody: '',
  ops: [{
    v: 1, tool: 'patch-replacement',
    params: { patches: [{ patchAssetId: 'mr-06-patch-a', left: 220, top: 140 }] },
  }],
  patchAssets: [{ patchAssetId: 'mr-06-patch-a', width: 3, height: 3, color: [200, 200, 200] }],
  route: 'applied',
  notes: 'patch-replacement with a single 3x3 patch asset pasted at (220,140) inside the gray block: patch meta.affectedPx = sum of decoded patch dims = 3*3 = 9 (asset dims, not page region).',
});

// MR-07 · جلسة متعددة العمليات (قانون التسلسل 15-3): الفرشاة تملأ قرصاً
// داكناً عند (150,200) (197 بكسلاً) ثم clone مربع 16×16 (256) مصدره يغطي
// القرص المملوّء ووجهته الكتلة — الاستنساخ يجب أن يقرأ كانفس ما-بعد-الفرشاة.
CASES.push({
  caseId: 'MR-07', width: PW, height: PH,
  background: { kind: 'flat', color: '#cfcfcf' },
  pageBody: '<rect x="300" y="380" width="20" height="20" fill="#802020"/>',
  refBody: '',
  ops: [
    {
      v: 1, tool: 'repair-brush',
      params: {
        strokes: [{ tool: 'brush', points: [{ x: 150, y: 200 }], radius: 8 }],
        fill: { kind: 'color', color: { r: 90, g: 90, b: 90 } },
      },
    },
    { v: 1, tool: 'clone', params: { srcBox: { x: 142, y: 192, w: 16, h: 16 }, dstX: 300, dstY: 380 } },
  ],
  route: 'applied',
  notes: '15-3 chaining law: op1 repair-brush fills a dark disc r=8 at (150,200) (197 px, same lattice count as MR-01); op2 clone has srcBox (142,192,16x16) covering the just-brushed disc and pastes at (300,380) over the red block — the clone source MUST observe the post-brush canvas (single canvas, left-to-right fold, no re-decode); clone affectedPx = 16*16 = 256; total 197+256=453.',
});

// MR-08 · color-sampling + سلسلة لا-أثر: قراءة لون (أثر 0) ثم فرشاة بلا
// نقاط (قناع فارغ ⇒ 0) ثم مضلع منطبق على مستقيم (صفر تقاطعات scanline ⇒ 0)
// ⇒ مرشح أثره صفر عبر كل العمليات — مسموح ومسجَّل (مرآة بوابة 16 في P13).
CASES.push({
  caseId: 'MR-08', width: PW, height: PH,
  background: { kind: 'flat', color: '#dcdcdc' },
  pageBody: '<rect x="350" y="500" width="30" height="20" fill="#404040"/>',
  refBody: '',
  ops: [
    { v: 1, tool: 'color-sampling', params: { sample: { x: 50, y: 60 } } },
    {
      v: 1, tool: 'repair-brush',
      params: {
        strokes: [{ tool: 'brush', points: [], radius: 4 }],
        fill: { kind: 'color', color: { r: 1, g: 2, b: 3 } },
      },
    },
    {
      v: 1, tool: 'local-fill',
      params: {
        strokes: [{ tool: 'polygon', points: [], radius: 1, polygon: [[100, 100], [120, 100], [140, 100]] }],
        fill: { kind: 'color', color: { r: 5, g: 5, b: 5 } },
      },
    },
  ],
  route: 'zero-effect',
  notes: 'color-sampling reads the color at (50,60) (0 affected by definition) + repair-brush with an empty-points stroke (stampStroke early-returns: empty mask, solid-fill over 0 px) + local-fill over a degenerate collinear polygon (all edges horizontal: 0 scanline crossings). All three ops validate but fold to a byte-identical candidate — affectedPx=0 candidate is allowed and recorded (mirror of P13 gate 16); opsApplied still counts all 3.',
});

// ═══════════════════ تمريرة العقد الحقيقي عبر tsx-eval ═══════════════════

function runContractValidation(payload) {
  const tmp = join(tmpdir(), `mr-corpus-validate-${process.pid}.json`);
  writeFileSync(tmp, JSON.stringify(payload));
  const CONTRACT_URL = new URL(`file://${join(ROOT, 'src/shared/cleaning/manualRepair.ts')}`).href;
  const EVAL_SRC =
    `import { validateRepairOps, MANUAL_REPAIR_ENGINE_VERSION, REPAIR_OPS_VERSION } from ${JSON.stringify(CONTRACT_URL)};\n` +
    `import { readFileSync } from 'node:fs';\n` +
    `const payload = JSON.parse(readFileSync(${JSON.stringify(tmp)}, 'utf8'));\n` +
    `const out = { engineVersion: MANUAL_REPAIR_ENGINE_VERSION, opsVersion: REPAIR_OPS_VERSION, cases: [] };\n` +
    `for (const c of payload.cases) {\n` +
    `  const issue = validateRepairOps(c.ops, { width: c.width, height: c.height });\n` +
    `  out.cases.push({ caseId: c.caseId, issue });\n` +
    `}\n` +
    `console.log(JSON.stringify(out));\n`;
  try {
    return JSON.parse(execFileSync('npx', ['tsx', '-e', EVAL_SRC], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
    }));
  } finally {
    rmSync(tmp, { force: true });
  }
}

// ═══════════════════ التنفيذ ═══════════════════

async function main() {
  const violations = [];
  const check = (cond, msg) => {
    if (!cond) violations.push(msg);
  };

  // ---- حرّاس الترتيب/العدد ----
  check(CASES.length === CASE_COUNT, `عدد الحالات ${CASES.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASES.length; i++) {
    check(CASES[i].caseId === `MR-${String(i + 1).padStart(2, '0')}`, `ترتيب الحالات انحرف عند ${i}: ${CASES[i].caseId}`);
    check(CASES[i].width === PW && CASES[i].height === PH, `${CASES[i].caseId}: أبعاد غير موحدة`);
  }
  const census = {};
  for (const c of CASES) for (const op of c.ops) census[op.tool] = (census[op.tool] ?? 0) + 1;
  for (const [tool, n] of Object.entries(OP_CENSUS)) {
    check(census[tool] === n, `تعداد ${tool} = ${census[tool] ?? 0} ≠ ${n}`);
  }
  const totalOps = CASES.reduce((n, c) => n + c.ops.length, 0);
  check(totalOps === OP_COUNT, `عدد العمليات ${totalOps} ≠ ${OP_COUNT}`);

  // ---- العدّ التحليلي: التوأم + إعادة الاشتقاق + اليدوي المجمد ----
  const patchDimsByCase = new Map();
  for (const c of CASES) {
    const dims = new Map();
    for (const a of c.patchAssets ?? []) dims.set(a.patchAssetId, { width: a.width, height: a.height });
    patchDimsByCase.set(c.caseId, dims);
    const twin = twinDerive(c.ops, c.width, c.height, dims);
    const re = rederive(c.ops, c.width, c.height, dims);
    const hand = HAND_EXPECTED[c.caseId];
    check(twin.opsApplied === hand.opsApplied, `${c.caseId}: opsApplied التوأم ${twin.opsApplied} ≠ اليدوي ${hand.opsApplied}`);
    check(twin.affectedPx === hand.affectedPx, `${c.caseId}: affectedPx التوأم ${twin.affectedPx} ≠ اليدوي ${hand.affectedPx}`);
    check(re.opsApplied === hand.opsApplied, `${c.caseId}: opsApplied الإعادة ${re.opsApplied} ≠ اليدوي ${hand.opsApplied}`);
    check(re.affectedPx === hand.affectedPx, `${c.caseId}: affectedPx الإعادة ${re.affectedPx} ≠ اليدوي ${hand.affectedPx}`);
    check(c.ops.length === hand.opsApplied, `${c.caseId}: طول ops ${c.ops.length} ≠ opsApplied ${hand.opsApplied}`);
    c.derived = twin;
  }

  // ---- تمريرة العقد الحقيقي (قبل أي كتابة) ----
  const contractPayload = {
    cases: CASES.map((c) => ({ caseId: c.caseId, width: c.width, height: c.height, ops: c.ops })),
  };
  const contract = runContractValidation(contractPayload);
  check(contract.engineVersion === CONTRACT.engineVersion, `engineVersion الفعلي ${contract.engineVersion} ≠ المعلن ${CONTRACT.engineVersion}`);
  check(contract.opsVersion === CONTRACT.opsVersion, `opsVersion الفعلي ${contract.opsVersion} ≠ المعلن ${CONTRACT.opsVersion}`);
  for (const rc of contract.cases) {
    check(rc.issue === null, `${rc.caseId}: العقد يرفض ops — ${rc.issue ? `${rc.issue.code}@${rc.issue.field}` : '?'}`);
  }

  if (violations.length > 0) {
    console.error(`gen-manual-repair-corpus: رفض — ${violations.length} خرق (لم يُكتب أي ملف):`);
    for (const v of violations) console.error(`  ✗ ${v}`);
    process.exit(1);
  }

  // ---- الرسم: كل SVG يُفحص (خلو من الخطوط) ويُرسم مرتين بتطابق بتّي ----
  const outputs = new Map(); // rel path → Uint8Array
  const manifestCases = [];
  const rows = [];
  for (const c of CASES) {
    const gradDef = c.background.kind === 'linear-gradient'
      ? `<linearGradient id="bgGrad" gradientUnits="userSpaceOnUse" x1="${c.background.x1}" y1="${c.background.y1}" x2="${c.background.x2}" y2="${c.background.y2}">` +
        `<stop offset="0" stop-color="${c.background.from}"/><stop offset="1" stop-color="${c.background.to}"/></linearGradient>`
      : '';
    const bgFill = c.background.kind === 'linear-gradient' ? 'url(#bgGrad)' : c.background.color;
    const pageSvg = svgPage(c.width, c.height, gradDef, `<rect width="${c.width}" height="${c.height}" fill="${bgFill}"/>${c.pageBody}`);
    const refSvg = svgPage(c.width, c.height, gradDef, `<rect width="${c.width}" height="${c.height}" fill="${bgFill}"/>${c.refBody}`);
    assertFontFree(pageSvg);
    assertFontFree(refSvg);

    const page1 = await renderPng(pageSvg);
    const page2 = await renderPng(pageSvg);
    const ref1 = await renderPng(refSvg);
    const ref2 = await renderPng(refSvg);
    check(page1.byteLength > 0 && ref1.byteLength > 0, `${c.caseId}: PNG فارغ`);
    check(Buffer.from(page1).equals(Buffer.from(page2)), `${c.caseId}: رسم الصفحة غير حتمي بين التمريرتين`);
    check(Buffer.from(ref1).equals(Buffer.from(ref2)), `${c.caseId}: رسم المرجع غير حتمي بين التمريرتين`);
    check(!Buffer.from(page1).equals(Buffer.from(ref1)), `${c.caseId}: الصفحة والمرجع متطابقان بتّياً — الوسخ غائب`);

    const pageMeta = await sharp(Buffer.from(page1)).metadata();
    check(pageMeta.width === c.width && pageMeta.height === c.height, `${c.caseId}: أبعاد الصفحة ${pageMeta.width}×${pageMeta.height} ≠ ${c.width}×${c.height}`);

    const id = c.caseId.toLowerCase();
    const pageRel = `${id}-page.png`;
    const refRel = `${id}-reference.png`;
    outputs.set(join(OUT, pageRel), page1);
    outputs.set(join(OUT, refRel), ref1);

    const entry = {
      caseId: c.caseId,
      pagePng: pageRel,
      pageSha256: sha256(page1),
      referencePng: refRel,
      referenceSha256: sha256(ref1),
      width: c.width,
      height: c.height,
      background: c.background,
      ops: c.ops,
      expect: { opsApplied: c.derived.opsApplied, affectedPx: c.derived.affectedPx, route: c.route },
      notes: c.notes,
    };

    // رقع البكسل: أصول 3×3 (وحدها هنا) — تُرسم مرتين أيضاً وتُختم بصماتها.
    if (c.patchAssets && c.patchAssets.length > 0) {
      entry.patchAssets = [];
      for (const a of c.patchAssets) {
        const rgba = new Uint8Array(a.width * a.height * 4);
        for (let i = 0; i < a.width * a.height; i++) {
          rgba[i * 4] = a.color[0]; rgba[i * 4 + 1] = a.color[1]; rgba[i * 4 + 2] = a.color[2]; rgba[i * 4 + 3] = 255;
        }
        const p1 = await encodeRgbaPng(rgba, a.width, a.height);
        const p2 = await encodeRgbaPng(rgba, a.width, a.height);
        check(Buffer.from(p1).equals(Buffer.from(p2)), `${c.caseId}/${a.patchAssetId}: ترميز الرقعة غير حتمي`);
        const rel = `${id}-patch-a.png`;
        outputs.set(join(OUT, rel), p1);
        entry.patchAssets.push({ patchAssetId: a.patchAssetId, png: rel, width: a.width, height: a.height, sha256: sha256(p1) });
      }
    }

    manifestCases.push(entry);
    rows.push({
      caseId: c.caseId,
      tools: c.ops.map((o) => o.tool).join('+'),
      opsApplied: c.derived.opsApplied,
      affectedPx: c.derived.affectedPx,
      route: c.route,
      perOp: c.derived.perOp,
      pageBytes: page1.byteLength,
      refBytes: ref1.byteLength,
      pageSha256: entry.pageSha256,
    });
  }

  if (violations.length > 0) {
    console.error(`gen-manual-repair-corpus: رفض — ${violations.length} خرق (لم يُكتب أي ملف):`);
    for (const v of violations) console.error(`  ✗ ${v}`);
    process.exit(1);
  }

  // ---- كل الفحوص خضراء → الكتابة (لا كتابة جزئية أبداً) ----
  const manifest = {
    version: 1,
    generatedAt: STAMP,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    contract: { manualRepairEngineVersion: CONTRACT.engineVersion, repairOpsVersion: CONTRACT.opsVersion },
    caseCount: CASE_COUNT,
    opCount: OP_COUNT,
    toolCensus: census,
    cases: manifestCases,
  };
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  for (const [abs, buf] of outputs) writeFileSync(abs, buf);
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  // ---- تحقق ما بعد الكتابة: بصمات القرص = بصمات البيان حرفياً ----
  for (const c of manifestCases) {
    for (const [file, sha] of [[c.pagePng, c.pageSha256], [c.referencePng, c.referenceSha256]]) {
      const onDisk = new Uint8Array(readFileSync(join(OUT, file)));
      if (sha256(onDisk) !== sha || onDisk.byteLength === 0) {
        console.error(`gen-manual-repair-corpus: بصمة القرص تخالف البيان عند ${c.caseId} (${file})`);
        process.exit(1);
      }
    }
    for (const a of c.patchAssets ?? []) {
      const onDisk = new Uint8Array(readFileSync(join(OUT, a.png)));
      if (sha256(onDisk) !== a.sha256 || onDisk.byteLength === 0) {
        console.error(`gen-manual-repair-corpus: بصمة الرقعة على القرص تخالف البيان عند ${c.caseId} (${a.png})`);
        process.exit(1);
      }
    }
  }

  // ---- التقرير: التعداد حسب الأداة + جدول الحالات ----
  console.log(`gen-manual-repair-corpus: ${CASE_COUNT} حالات / ${OP_COUNT} عملية ✓ (العدّ التحليلي + إعادة الاشتقاق + عقد tsx + الحتمية المزدوجة كلها خضراء)`);
  console.log('census by tool:');
  for (const [tool, n] of Object.entries(OP_CENSUS)) console.log(`  ${tool.padEnd(18)} ${n}`);
  console.log('caseId | tools                                   | opsApplied | affectedPx | route       | perOp');
  for (const r of rows) {
    const perOp = r.perOp.map((p) => `${p.tool}:${p.affectedPx}`).join(' ');
    console.log(`${r.caseId} | ${r.tools.padEnd(38)} | ${String(r.opsApplied).padStart(10)} | ${String(r.affectedPx).padStart(10)} | ${r.route.padEnd(11)} | ${perOp}`);
  }
  const totalBytes = rows.reduce((s, r) => s + r.pageBytes + r.refBytes, 0);
  console.log(`files: ${outputs.size} PNG + manifest.json = ${(totalBytes / 1024).toFixed(1)}KiB · sharp ${sharp.versions.sharp} · vips ${sharp.versions.vips}`);
  console.log('sha256 (pages):');
  for (const r of rows) console.log(`  ${r.caseId}  ${r.pageSha256}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
