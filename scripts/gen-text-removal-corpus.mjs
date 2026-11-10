// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 10 (FR-T5-001 · صف 10 من مصفوفة القبول) · gen-text-removal-corpus.mjs
// مولّد عطلة إزالة النص الذهبية — 14 حالة (28 PNG + manifest.json) إلى
// tests/fixtures/corpus/text-removal/ · الفئات 6–9 و18–19 (القرار المركزي 10-17 المجمد،
// الفئات من P05-D08 §3: 6=حوار، 7=سرد، 8=تعليق، 9=SFX، 18=عمودي، 19=متعدد/صغير).
//
// شرائع ملزمة (من تعليمات المهمة — كلها مفروضة برمجياً أدناه):
// 1) قانون الخلو من الخطوط: النص = مستطيلات ملوّنة حصراً. صفر <text>/<tspan>/
//    font-family/fillText — أي اعتماد على خطوط = لا حتمية = ممنوع.
// 2) الحتمية: إحداثيات مثبتة بالكامل — لا RNG ولا ساعة (لم نحتج حتى mulberry32:
//    التنوّع كله هندسة صريحة). كل صفحة تُرسم مرتين ويُطالب بتطابق PNG بتّياً.
// 3) قانون الزوج النظيف: الصفحة النظيفة = نفس SVG بإسقاط عناصر الحبر حصراً.
//    تحقق ذاتي إلزامي: فكّ الصورتين وتأكد أن الاختلاف محصور في اتحاد textRects
//    (فحص countOutsideDiff-النمط === 0) — أي خراق = رفض وخروج 1 بلا كتابة جزئية.
// 4) قانون حشوة الإقليم: bbox كل إقليم = الغلاف المحكم للحبر + ≥8px من كل جهة،
//    والحشوة تبقى داخل الهيكل الحاوي (داخل الفقاعة/الصندوق) لحالات الصناديق،
//    حتى يأخذ حلقة العينة 2px في المحرك الخلفية الحقيقية للحاوي.
// 5) القديم لا يُمسّ: scripts/gen-corpus.mjs وtests/fixtures/corpus/{manga-flat,
//    complex-bg,webtoon-tall}.png + golden.json تبقى بتّياً كما هي — البنايات
//    (textLines/bubble/pageSvg/نجمية SFX) معاد تنفيذها هنا حرفياً، لا استيراد.
//
// قرار تصميمي موثّق — polygon: null في كل الأقاليم الـ31: نجوميات SFX الثلاث
// (TR-08/09/10) مرسومة بحد #a33 يركب مسار المضلع (نصفه داخل ونصفه خارجه). لو
// أعطينا المحرك مضلع المسار كمنطقة فسطح عيّنة الحلقة 2px حول المضلع = نصف الحد
// الخارجي الداكن بالكامل → تعذيب حتمي لأخذ لون الملء (عينة ملوّثة بالكامل).
// المنطقة الآمنة قانوناً هي المربع المحدّد (غلاف الحبر + ≥8px) فحلقة العينة
// تنقع في الخلفية النظيفة — وهذا يحقق قانون الحشوة حرفياً لكل الحالات.
// هندسة النجمية محفوظة في textRects (الغلاف شاملاً امتداد الحد).
//
// ملاحظة استقرار: pageSha256/cleanSha256 فوق بايتات ملفات PNG كما يفرض المخطط
// المجمد — استقرار بتّي عابر للمنصات غير مُدَّعى لترميز sharp (مرجع §5:
// docs/stage-05/references/reference-analysis.md، وخلاصة gen-traditional-golden)؛
// الحتمية داخل التشغيلة الواحدة مفروضة بالرسم المزدوج أعلاه.
//
// التشغيل من جذر المستودع:  node scripts/gen-text-removal-corpus.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import sharp from 'sharp';

const OUT = 'tests/fixtures/corpus/text-removal';
const CASE_COUNT = 14;
const STAMP = 'P10 fixed-stamp (deterministic — no live clock)';
const REGION_PAD_MIN = 8; // قانون الحشوة: ≥8px من كل جهة
const RING_PX = 2; // حلقة عينة المحرك (للتحقق أن الحلقة تبقى داخل الحاوي/الصفحة)

// ---- أشرطة التأكيد المجمدة (المخطط) ----
const FLAT_ASSERTS = { residualTol: 8, residualMaxCount: 0, outsideDiffExact: true, gradientResidualMaxFrac: null };
const GRADIENT_ASSERTS = { residualTol: 8, residualMaxCount: null, outsideDiffExact: true, gradientResidualMaxFrac: 0.005 };
const CLOUD_ASSERTS = { residualTol: null, residualMaxCount: null, outsideDiffExact: null, gradientResidualMaxFrac: null };

// ---- الخلفيات (المخطط المجمد) ----
const FLAT_BG = { kind: 'flat', color: '#c8c8c8' };
const FLAT_WEBTOON_BG = { kind: 'flat', color: '#dcd2c2' }; // مرآة webtoon-tall القديمة
const GRADIENT_BG = { kind: 'linear-gradient', from: '#8fa5c0', to: '#f0d8a8', x1: 0, y1: 0, x2: 1, y2: 1 };
const DOTS_BG = { kind: 'dot-pattern', pitch: 12, dotR: 2.5, fg: '#3a3a3a', bg: '#e8e8e8' };

// ═══════════════════ البنايات (معاد تنفيذها — لا استيراد من gen-corpus.mjs) ═══════════════════

/** أسطر نص أفقية — مرآة gen-corpus.mjs:11-20 حرفياً (مستطيلات #111، عرض متناوب
 *  0.82w/0.60w، ارتفاع max(4, lineH*0.42) — الأرضية 4 حاملة للمعنى في TR-14). */
function textLines(x, y, w, count, lineH) {
  const parts = [];
  const rects = [];
  for (let i = 0; i < count; i++) {
    const lw = w * (i % 2 === 0 ? 0.82 : 0.6);
    const bx = x + (w - lw) / 2;
    const by = y + i * lineH;
    const bh = Math.max(4, lineH * 0.42);
    parts.push(`<rect x="${bx}" y="${by}" width="${lw}" height="${bh}" fill="#111"/>`);
    rects.push([bx, by, lw, bh]);
  }
  return { svg: parts.join(''), rects };
}

/** أسطر نص عمودية — جديدة (فئة 18): دوران الرياضيات 90°: أعمدة من أشرطة عمودية
 *  بأطوال متناوبة 0.82h/0.60h، سماكة max(4, colW*0.42)، تتوالى أفقياً بخطوة colW. */
function verticalTextLines(x, y, h, count, colW) {
  const parts = [];
  const rects = [];
  for (let i = 0; i < count; i++) {
    const bh = h * (i % 2 === 0 ? 0.82 : 0.6);
    const bx = x + i * colW;
    const by = y + (h - bh) / 2;
    const bw = Math.max(4, colW * 0.42);
    parts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#111"/>`);
    rects.push([bx, by, bw, bh]);
  }
  return { svg: parts.join(''), rects };
}

/** فقاعة حوار — مرآة gen-corpus.mjs:22-27: قطع ناقص أبيض بحد #222 سماكة 3،
 *  والنص عبر textLines بخط 28 عند (cx−0.7rx, cy−14×الأسطر) بعرض 1.4rx. */
function bubble(cx, cy, rx, ry, lineCount) {
  const text = textLines(cx - rx * 0.7, cy - lineCount * 14, rx * 1.4, lineCount, 28);
  return {
    shape: `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#ffffff" stroke="#222" stroke-width="3"/>`,
    text,
    container: { kind: 'ellipse', cx, cy, rx, ry },
  };
}

/** صندوق سرد — ترقية النمط المضمّن gen-corpus.mjs:58-59 إلى بانٍ مسمّى:
 *  مستطيل أبيض بحد #111 سماكة 4، نص بإزاحة 25 من كل جهة بخط 32. */
function narrationBox(x, y, w, h, lineCount) {
  const text = textLines(x + 25, y + 25, w - 50, lineCount, 32);
  return {
    shape: `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff" stroke="#111" stroke-width="4"/>`,
    text,
    container: { kind: 'rect', x, y, w, h, stroke: 4 },
  };
}

/** صندوق تعليق ملوّن (فئة 8): تعبئة #f6efe0 بحد #555 سماكة 2، نص قصير بداخله. */
function captionBox(x, y, w, h, lineCount, lineH) {
  const text = textLines(x + 16, y + 22, w - 32, lineCount, lineH);
  return {
    shape: `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f6efe0" stroke="#555" stroke-width="2"/>`,
    text,
    container: { kind: 'rect', x, y, w, h, stroke: 2 },
  };
}

/** نقطة داخل مضلع؟ (رمي شعاعي قياسي — لتمييز طرف الميتر الخارجي عن الداخلي). */
function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** غلاف حبر مسار محدّد بحد: الحد يركب المسار (نصفه داخل/خارج) وعند الرؤوس الحادة
 *  يمتد الميتر (miter) إلى (w/2)/cos(ψ/2) حيث ψ الزاوية بين الحافتين — أطول بكثير
 *  من w/2 عند الأطراب المسننة (اكتشفه فحص الزوج النظيف في التشغيلة الأولى:
 *  6–17 بكسل كانت تتسرب خارج الغلاف الساذج ±w/2). السقف 2w = سلوك miterlimit
 *  الافتراضي 4 (فوقه يتحول الحد إلى bevel فلا يتجاوز السقف). نضمّن طرفَي
 *  المنصّف المرشحين إن كانا خارج التعبئة (الطرف الداخلي مغطى بحشوة الرؤوس). */
function strokedPathCover(verts, strokeW) {
  const half = strokeW / 2;
  const pts = verts.map((v) => [v[0], v[1]]);
  const n = verts.length;
  for (let i = 0; i < n; i++) {
    const p = verts[(i - 1 + n) % n];
    const c = verts[i];
    const q = verts[(i + 1) % n];
    let u1x = c[0] - p[0];
    let u1y = c[1] - p[1];
    let u2x = q[0] - c[0];
    let u2y = q[1] - c[1];
    const l1 = Math.hypot(u1x, u1y) || 1;
    const l2 = Math.hypot(u2x, u2y) || 1;
    u1x /= l1;
    u1y /= l1;
    u2x /= l2;
    u2y /= l2;
    let bx = u1x + u2x;
    let by = u1y + u2y;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-9) {
      // انعكاس شبه تام (ψ→180°): المنصّف منحل — نوسّع بالسقف في المحورين احتياطاً
      pts.push([c[0] - 2 * strokeW, c[1] - 2 * strokeW], [c[0] + 2 * strokeW, c[1] + 2 * strokeW]);
      continue;
    }
    bx /= bl;
    by /= bl;
    const cosPsi = Math.min(1, Math.max(-1, u1x * u2x + u1y * u2y));
    const psi = Math.acos(cosPsi);
    const d = Math.min(half / Math.cos(psi / 2), 2 * strokeW);
    const tips = [
      [c[0] + bx * d, c[1] + by * d],
      [c[0] - bx * d, c[1] - by * d],
    ];
    for (const t of tips) {
      if (!pointInPolygon(t[0], t[1], verts)) pts.push(t);
    }
  }
  const x0 = Math.floor(Math.min(...pts.map((v) => v[0])) - half);
  const y0 = Math.floor(Math.min(...pts.map((v) => v[1])) - half);
  const x1 = Math.ceil(Math.max(...pts.map((v) => v[0])) + half);
  const y1 = Math.ceil(Math.max(...pts.map((v) => v[1])) + half);
  return [x0, y0, x1 - x0, y1 - y0];
}

/** نجيمية SFX المسننة — هندسة gen-corpus.mjs:50 حرفياً (نفس متجهات l السبعة
 *  المطلقة)، تُنقل ب(mx,my) وتُقاس بscale. الغلاف شامل لامتداد الحد والميتر. */
const SFX_DELTAS = [
  [60, -30], [10, 40], [55, -25], [5, 45], [50, -18], [0, 40], [-170, 0],
];
function starburst(mx, my, scale, fill, stroke, strokeW) {
  let x = mx;
  let y = my;
  const verts = [[mx, my]];
  let d = `M ${mx} ${my}`;
  for (const [dx, dy] of SFX_DELTAS) {
    x += dx * scale;
    y += dy * scale;
    verts.push([x, y]);
    d += ` l ${dx * scale} ${dy * scale}`;
  }
  d += ' z';
  return {
    svg: `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>`,
    rects: [strokedPathCover(verts, strokeW)],
  };
}

/** تعريف نقش النقط — بانٍ جديد (فئة 8 على TR-07): شبكة نقط pitch، نصف قطر dotR،
 *  نقاط fg داكنة على بلاطة bg فاتحة (الدائرة في منتصف البلاطة فالتكرار متناظر). */
function patternDefs(pitch, dotR, fg, bg) {
  const c = pitch / 2;
  return (
    `<pattern id="dots" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse">` +
    `<rect width="${pitch}" height="${pitch}" fill="${bg}"/><circle cx="${c}" cy="${c}" r="${dotR}" fill="${fg}"/>` +
    `</pattern>`
  );
}

/** تعريف التدرج القطري — مرآة gen-corpus.mjs:32-34 حرفياً (#8fa5c0→#f0d8a8). */
function gradientDef() {
  return '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fa5c0"/><stop offset="1" stop-color="#f0d8a8"/></linearGradient>';
}

/** صفحة SVG — مرآة gen-corpus.mjs:29-39 مع تعميم الخلفية (مسطحة/تدرج/نقش). */
function pageSvg(w, h, background, bodies) {
  let defs = '';
  let fill = '';
  if (background.kind === 'flat') {
    fill = background.color;
  } else if (background.kind === 'linear-gradient') {
    defs = gradientDef();
    fill = 'url(#g)';
  } else if (background.kind === 'dot-pattern') {
    defs = patternDefs(background.pitch, background.dotR, background.fg, background.bg);
    fill = 'url(#dots)';
  } else {
    throw new Error(`gen-text-removal-corpus: نوع خلفية مجهول: ${background.kind}`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>${defs}</defs>
    <rect width="${w}" height="${h}" fill="${fill}"/>
    ${bodies}
  </svg>`;
}

// ═══════════════════ أدوات الأغلفة/الفحص ═══════════════════

/** غلاف بكسلي صحيح لمستطيل كسري: [floor(x), floor(y), ceil(x+w)−floor(x), ceil(y+h)−floor(y)]
 *  — كل بكسل يتأثر بالحبر (بما فيه حواف التنعيم) يقع داخل الغلاف حتماً. */
function coverOfRect(r) {
  const x0 = Math.floor(r[0]);
  const y0 = Math.floor(r[1]);
  return [x0, y0, Math.ceil(r[0] + r[2]) - x0, Math.ceil(r[1] + r[3]) - y0];
}

/** اتحاد أغلفة صحيحة → غلاف صحي محكم. */
function unionCover(rects) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of rects) {
    x0 = Math.min(x0, r[0]);
    y0 = Math.min(y0, r[1]);
    x1 = Math.max(x1, r[0] + r[2]);
    y1 = Math.max(y1, r[1] + r[3]);
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

/** زوايا الصندوق (الممدّد بslack) داخل القطع الناقص كله؟ */
function ellipseContainsBox(c, box, slack) {
  const xs = [box[0] - slack, box[0] + box[2] + slack];
  const ys = [box[1] - slack, box[1] + box[3] + slack];
  for (const px of xs) {
    for (const py of ys) {
      const f = ((px - c.cx) / c.rx) ** 2 + ((py - c.cy) / c.ry) ** 2;
      if (f >= 1) return false;
    }
  }
  return true;
}

/** الصندوق (الممدّد بslack) داخل حاوي مستطيلي (بعد الحد)؟ */
function rectContainerContainsBox(c, box, slack) {
  const half = c.stroke / 2;
  const ix0 = c.x + half;
  const iy0 = c.y + half;
  const ix1 = c.x + c.w - half;
  const iy1 = c.y + c.h - half;
  return (
    box[0] - slack >= ix0 && box[1] - slack >= iy0 && box[0] + box[2] + slack <= ix1 && box[1] + box[3] + slack <= iy1
  );
}

// ═══════════════════ تعريف الحالات الـ14 (إحداثيات كلها مثبتة) ═══════════════════

const CASES = [];
function defCase(c) {
  CASES.push(c);
}

// TR-01 · فئة 6 · حوار: كتلة 3 أسطر كلاسيكية داخل قطع ناقص أبيض (نمط bubble القديم).
{
  const b = bubble(450, 400, 200, 130, 3);
  defCase({
    caseId: 'TR-01', category: 6, width: 900, height: 1200, background: FLAT_BG,
    structure: [b.shape],
    regions: [{ regionType: 'dialogue', pad: 14, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: b.container, ink: [b.text] }],
  });
}

// TR-02 · فئة 6 · حوار: كتلة 6 أسطر ممتلئة (أشرطة قرب حافة الفقاعة) — فقاعة ضيقة rx200/ry135.
{
  const b = bubble(450, 420, 200, 135, 6);
  defCase({
    caseId: 'TR-02', category: 6, width: 900, height: 1200, background: FLAT_BG,
    structure: [b.shape],
    regions: [{ regionType: 'dialogue', pad: 8, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: b.container, ink: [b.text] }],
  });
}

// TR-03 · فئة 6 · حوار: فقاعة على صفحة webtoon طويلة 800×2400 (لون webtoon القديم #dcd2c2).
{
  const b = bubble(400, 1200, 180, 115, 3);
  defCase({
    caseId: 'TR-03', category: 6, width: 800, height: 2400, background: FLAT_WEBTOON_BG,
    structure: [b.shape],
    regions: [{ regionType: 'dialogue', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: b.container, ink: [b.text] }],
  });
}

// TR-04 · فئة 7 · سرد: 4 أسطر داخل صندوق سرد أبيض محدود (الترقية المسماة للنمط المضمّن القديم).
{
  const nb = narrationBox(150, 200, 400, 190, 4);
  defCase({
    caseId: 'TR-04', category: 7, width: 900, height: 1200, background: FLAT_BG,
    structure: [nb.shape],
    regions: [{ regionType: 'narration', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: nb.container, ink: [nb.text] }],
  });
}

// TR-05 · فئة 7 · سرد: أشرطة سرد مباشرة على التدرج القطري (بلا صندوق) — حالة محور التدرج.
{
  const t = textLines(300, 500, 300, 4, 30);
  defCase({
    caseId: 'TR-05', category: 7, width: 900, height: 1200, background: GRADIENT_BG,
    structure: [],
    regions: [{ regionType: 'narration', pad: 12, expectRoute: 'gradient-fill', asserts: GRADIENT_ASSERTS, container: null, ink: [t] }],
  });
}

// TR-06 · فئة 8 · تعليق: سطران قصيران داخل صندوق تعليق ملوّن (#f6efe0) راسٍ على زاوية إطار لوحة.
{
  const panel = '<rect x="60" y="640" width="780" height="480" fill="none" stroke="#444" stroke-width="3"/>';
  const cap = captionBox(730, 612, 165, 82, 2, 22);
  defCase({
    caseId: 'TR-06', category: 8, width: 900, height: 1200, background: FLAT_BG,
    structure: [panel, cap.shape],
    regions: [{ regionType: 'caption', pad: 10, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: cap.container, ink: [cap.text] }],
  });
}

// TR-07 · فئة 8 · تعليق: أشرطة تعليق مباشرة على خلفية نقش نقط — حالة الرفض الأمين
// (needs-cloud): يجب أن يصنّف المحرك خلفية النقش غير موثوقة ويرفض.
{
  const t = textLines(320, 540, 260, 3, 26);
  defCase({
    caseId: 'TR-07', category: 8, width: 900, height: 1200, background: DOTS_BG,
    structure: [],
    regions: [{ regionType: 'caption', pad: 12, expectRoute: 'needs-cloud', asserts: CLOUD_ASSERTS, container: null, ink: [t] }],
  });
}

// TR-08 · فئة 9 · SFX: النجيمية المسننة بهندسة gen-corpus.mjs:50-51 الحرفية
// (منقولة −520/−801 لتلائم صفحة 900×1200)، تعبئة #ffe14d + حد #a33 سماكة 4، ونصها بالداخل.
{
  const s = starburst(360, 549, 1, '#ffe14d', '#a33', 4);
  const t = textLines(375, 559, 120, 2, 24); // إزاحة النص الأصلية (+15,+10) عن بداية المسار
  defCase({
    caseId: 'TR-08', category: 9, width: 900, height: 1200, background: FLAT_BG,
    structure: [],
    regions: [{ regionType: 'sfx', pad: 8, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: null, ink: [s, t] }],
  });
}

// TR-09 · فئة 9 · SFX: نويع الحد فقط (نفس المسار، fill=none، حد سميك 10) بلا نص.
{
  const s = starburst(360, 549, 1, 'none', '#a33', 10);
  defCase({
    caseId: 'TR-09', category: 9, width: 900, height: 1200, background: FLAT_BG,
    structure: [],
    regions: [{ regionType: 'sfx', pad: 8, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: null, ink: [s] }],
  });
}

// TR-10 · فئة 9 · SFX: نجيمية كبيرة (scale 2) ووسطها نص مكبّر، تركب التدرج القطري.
{
  const s = starburst(270, 578, 2, '#ffe14d', '#a33', 8);
  const t = textLines(300, 598, 240, 2, 48); // إزاحة النص الأصلية مكبّرة ×2 (+30,+20)
  defCase({
    caseId: 'TR-10', category: 9, width: 900, height: 1200, background: GRADIENT_BG,
    structure: [],
    regions: [{ regionType: 'sfx', pad: 10, expectRoute: 'gradient-fill', asserts: GRADIENT_ASSERTS, container: null, ink: [s, t] }],
  });
}

// TR-11 · فئة 18 · حوار عمودي: عمودان × 8 أشرطة عمودية (الباني الجديد verticalTextLines).
{
  const c1 = verticalTextLines(280, 400, 300, 8, 26);
  const c2 = verticalTextLines(520, 400, 300, 8, 26);
  defCase({
    caseId: 'TR-11', category: 18, width: 900, height: 1200, background: FLAT_BG,
    structure: [],
    regions: [{ regionType: 'dialogue', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: null, ink: [c1, c2] }],
  });
}

// TR-12 · فئة 18 · حوار عمودي: عمود شريط واحد رفيع + عمود عادي قرب خط مزراب لوحة
// (المزراب هيكل يبقى في الوسخ والنظيف — خارج منطقة الإقليم تماماً).
{
  const gutter = '<line x1="560" y1="150" x2="560" y2="1050" stroke="#555" stroke-width="4"/>';
  const normal = verticalTextLines(180, 350, 320, 6, 26);
  const thin = verticalTextLines(470, 380, 260, 1, 14);
  defCase({
    caseId: 'TR-12', category: 18, width: 900, height: 1200, background: FLAT_BG,
    structure: [gutter],
    regions: [{ regionType: 'dialogue', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: null, ink: [normal, thin] }],
  });
}

// TR-13 · فئة 19 · متعدد: صفحة واحدة، 5 أقاليم (2 حوار + سرد + تعليق + SFX) — استقلالية الأقاليم.
{
  const b1 = bubble(230, 260, 160, 105, 3);
  const b2 = bubble(660, 300, 170, 110, 4);
  const nb = narrationBox(120, 700, 340, 170, 4);
  const cap = captionBox(560, 680, 180, 80, 2, 22);
  const sfx = starburst(360, 989, 1, '#ffe14d', '#a33', 4); // نقل (−520,−361)
  const sfxText = textLines(375, 999, 120, 2, 24);
  defCase({
    caseId: 'TR-13', category: 19, width: 900, height: 1200, background: FLAT_BG,
    structure: [b1.shape, b2.shape, nb.shape, cap.shape],
    regions: [
      { regionType: 'dialogue', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: b1.container, ink: [b1.text] },
      { regionType: 'dialogue', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: b2.container, ink: [b2.text] },
      { regionType: 'narration', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: nb.container, ink: [nb.text] },
      { regionType: 'caption', pad: 10, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: cap.container, ink: [cap.text] },
      { regionType: 'sfx', pad: 10, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: null, ink: [sfx, sfxText] },
    ],
  });
}

// TR-14 · فئة 19 · صغير+مختلط: 12 إقليم صغير من شريطين (lineH=9 → أشرطة 4px —
// أرضية max(4,…) في gen-corpus.mjs:16 حاملة للمعنى هنا) + إقليما حوار/سرد عاديان.
{
  const smalls = [];
  for (const sy of [150, 450, 750]) {
    for (const sx of [100, 320, 540, 760]) {
      smalls.push({ regionType: 'small-text', pad: 8, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: null, ink: [textLines(sx, sy, 90, 2, 9)] });
    }
  }
  const b = bubble(230, 1020, 150, 100, 3);
  const nb = narrationBox(520, 940, 320, 170, 4);
  defCase({
    caseId: 'TR-14', category: 19, width: 900, height: 1200, background: FLAT_BG,
    structure: [b.shape, nb.shape],
    regions: [
      ...smalls,
      { regionType: 'dialogue', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: b.container, ink: [b.text] },
      { regionType: 'narration', pad: 12, expectRoute: 'flat-fill', asserts: FLAT_ASSERTS, container: nb.container, ink: [nb.text] },
    ],
  });
}

// ═══════════════════ البناء + الفحوص الهيكلية ═══════════════════

function buildCase(def, check) {
  const structureSvg = def.structure.join('');
  const inkSvg = def.regions.map((r) => r.ink.map((p) => p.svg).join('')).join('');
  const dirtySvg = pageSvg(def.width, def.height, def.background, structureSvg + inkSvg);
  const cleanSvg = pageSvg(def.width, def.height, def.background, structureSvg);

  const regions = def.regions.map((r, i) => {
    const regionId = `${def.caseId}:r${i + 1}`;
    const textRects = r.ink.flatMap((p) => p.rects.map(coverOfRect));
    check(textRects.length > 0, `${regionId}: textRects فارغة`);
    for (const tr of textRects) {
      check(
        tr[0] >= 0 && tr[1] >= 0 && tr[0] + tr[2] <= def.width && tr[1] + tr[3] <= def.height && tr[2] >= 1 && tr[3] >= 1,
        `${regionId}: textRect خارج الصفحة أو منعدم: [${tr.join(',')}]`,
      );
    }
    const cover = unionCover(textRects);
    const bbox = [cover[0] - r.pad, cover[1] - r.pad, cover[2] + 2 * r.pad, cover[3] + 2 * r.pad];
    // قانون الحشوة: ≥8px من كل جهة
    check(r.pad >= REGION_PAD_MIN, `${regionId}: الحشوة ${r.pad} < ${REGION_PAD_MIN}`);
    check(
      bbox[0] <= cover[0] - REGION_PAD_MIN && bbox[1] <= cover[1] - REGION_PAD_MIN &&
        bbox[0] + bbox[2] >= cover[0] + cover[2] + REGION_PAD_MIN && bbox[1] + bbox[3] >= cover[1] + cover[3] + REGION_PAD_MIN,
      `${regionId}: bbox لا يحقق حشوة ≥${REGION_PAD_MIN}px حول غلاف الحبر`,
    );
    // داخل الصفحة بهامش حلقة العينة (2px)
    check(
      bbox[0] >= RING_PX && bbox[1] >= RING_PX && bbox[0] + bbox[2] <= def.width - RING_PX && bbox[1] + bbox[3] <= def.height - RING_PX,
      `${regionId}: bbox [${bbox.join(',')}] يلامس حافة الصفحة (حلقة 2px خارجها)`,
    );
    // الاحتواء في الهيكل الحاوي (بحلقة 2px) — حلقة العينة تنقع في خلفية الحاوي الحقيقية
    if (r.container && r.container.kind === 'ellipse') {
      check(ellipseContainsBox(r.container, bbox, RING_PX), `${regionId}: bbox+حلقة يخرج عن القطع الناقص الحاوي`);
    } else if (r.container && r.container.kind === 'rect') {
      check(rectContainerContainsBox(r.container, bbox, RING_PX), `${regionId}: bbox+حلقة يخرج عن الصندوق الحاوي`);
    }
    return {
      regionId, regionType: r.regionType, bbox, polygon: null, locked: false,
      textRects, expectRoute: r.expectRoute, asserts: r.asserts,
    };
  });

  // الأقاليم متعددة المناطق: عدم تراكب صناديق bbox (استقلالية كل إقليم في المحرك)
  for (let i = 0; i < regions.length; i++) {
    for (let j = i + 1; j < regions.length; j++) {
      const a = regions[i].bbox;
      const b = regions[j].bbox;
      const overlap = a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
      check(!overlap, `${def.caseId}: تراكب bbox بين ${regions[i].regionId} و${regions[j].regionId}`);
    }
  }
  return { def, dirtySvg, cleanSvg, regions };
}

// ═══════════════════ الرسم + الفحص البكسلي ═══════════════════

async function renderPng(svg) {
  return sharp(Buffer.from(svg)).png().toBuffer(); // مثل gen-corpus.mjs:41-45 (كثافة 72 ضمنياً)
}

async function decodeRgba(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) throw new Error(`gen-text-removal-corpus: القنوات ${info.channels} ≠ 4`);
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

function buildRectMask(width, height, rects) {
  const mask = new Uint8Array(width * height);
  for (const r of rects) {
    for (let y = r[1]; y < r[1] + r[3]; y++) {
      for (let x = r[0]; x < r[0] + r[2]; x++) mask[y * width + x] = 255;
    }
  }
  return mask;
}

/** فحص قانون الزوج النظيف: اختلاف RGBA كامل القنوات محصور في اتحاد textRects حصراً. */
function diffCounts(a, b, mask) {
  let inside = 0;
  let outside = 0;
  for (let p = 0; p < mask.length; p++) {
    const o = p * 4;
    if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2] || a[o + 3] !== b[o + 3]) {
      if (mask[p] === 255) inside++;
      else outside++;
    }
  }
  return { inside, outside };
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function main() {
  const violations = [];
  const check = (cond, msg) => {
    if (!cond) violations.push(msg);
  };
  check(CASES.length === CASE_COUNT, `عدد الحالات ${CASES.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASES.length; i++) {
    check(CASES[i].caseId === `TR-${String(i + 1).padStart(2, '0')}`, `ترتيب الحالات انحرف عند ${i}: ${CASES[i].caseId}`);
  }

  const manifestCases = [];
  const rows = [];
  const rendered = [];

  for (const def of CASES) {
    const built = buildCase(def, check);
    // الرسم المزدوج — حتمية بتّية داخل التشغيلة (قانون التمريرتين)
    const dirty1 = await renderPng(built.dirtySvg);
    const dirty2 = await renderPng(built.dirtySvg);
    const clean1 = await renderPng(built.cleanSvg);
    const clean2 = await renderPng(built.cleanSvg);
    check(dirty1.byteLength > 0 && clean1.byteLength > 0, `${def.caseId}: ملف PNG فارغ`);
    check(dirty1.equals(dirty2), `${def.caseId}: رسم الوسخ غير حتمي بين التمريرتين`);
    check(clean1.equals(clean2), `${def.caseId}: رسم النظيف غير حتمي بين التمريرتين`);

    const md = await decodeRgba(dirty1);
    const mc = await decodeRgba(clean1);
    check(md.width === def.width && md.height === def.height, `${def.caseId}: أبعاد الوسخ ${md.width}×${md.height} ≠ ${def.width}×${def.height}`);
    check(mc.width === def.width && mc.height === def.height, `${def.caseId}: أبعاد النظيف ${mc.width}×${mc.height} ≠ ${def.width}×${def.height}`);

    // فحص الزوج النظيف: الاختلاف داخل اتحاد textRects حصراً (وغير معدوم)
    const allTextRects = built.regions.flatMap((r) => r.textRects);
    const mask = buildRectMask(def.width, def.height, allTextRects);
    const { inside, outside } = diffCounts(md.rgba, mc.rgba, mask);
    check(outside === 0, `${def.caseId}: ${outside} بكسل مختلف خارج اتحاد textRects — قانون الزوج النظيف مكسور`);
    check(inside > 0, `${def.caseId}: الصفحتان متطابقتان تماماً — الحبر غائب (حالة مكسورة)`);

    const page = `${def.caseId.toLowerCase()}.png`;
    manifestCases.push({
      caseId: def.caseId,
      category: def.category,
      page,
      width: def.width,
      height: def.height,
      pageSha256: sha256(dirty1),
      cleanSha256: sha256(clean1),
      background: def.background,
      regions: built.regions.map((r) => ({
        regionId: r.regionId, regionType: r.regionType, bbox: r.bbox, polygon: r.polygon, locked: r.locked,
        textRects: r.textRects, expectRoute: r.expectRoute, asserts: r.asserts,
      })),
    });
    rendered.push({ page, dirty: dirty1, clean: clean1 });
    rows.push({
      caseId: def.caseId,
      dirtyBytes: dirty1.byteLength,
      cleanBytes: clean1.byteLength,
      dims: `${def.width}x${def.height}`,
      diffOutside: outside,
      diffInside: inside,
      regions: built.regions.length,
      routes: built.regions.map((r) => r.expectRoute).join(','),
      pageSha256: sha256(dirty1),
    });
  }

  if (violations.length > 0) {
    console.error(`gen-text-removal-corpus: رفض — ${violations.length} خرق (لا كتب أي ملف):`);
    for (const v of violations) console.error(`  ✗ ${v}`);
    process.exit(1);
  }

  // ---- كل الفحوص خضراء → الكتابة (لا كتابة جزئية أبداً) ----
  mkdirSync(OUT, { recursive: true });
  for (const r of rendered) {
    writeFileSync(join(OUT, r.page), r.dirty);
    writeFileSync(join(OUT, r.page.replace(/\.png$/, '.clean.png')), r.clean);
  }
  const manifest = {
    version: 1,
    generatedAt: STAMP,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    caseCount: CASE_COUNT,
    cases: manifestCases,
  };
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  // ---- تحقق ما بعد الكتابة: البايتات على القرص = البصمات المختومة ----
  for (const c of manifestCases) {
    const onDisk = readFileSync(join(OUT, c.page));
    const onDiskClean = readFileSync(join(OUT, c.page.replace(/\.png$/, '.clean.png')));
    if (sha256(onDisk) !== c.pageSha256 || onDisk.byteLength === 0) {
      console.error(`gen-text-removal-corpus: بصمة الوسخ على القرص تخالف البيان عند ${c.caseId}`);
      process.exit(1);
    }
    if (sha256(onDiskClean) !== c.cleanSha256 || onDiskClean.byteLength === 0) {
      console.error(`gen-text-removal-corpus: بصمة النظيف على القرص تخالف البيان عند ${c.caseId}`);
      process.exit(1);
    }
  }

  // ---- التقرير ----
  console.log('gen-text-removal-corpus: 14 حالة ✓ (كل الفحوص الذاتية خضراء)');
  console.log('caseId | dirtyBytes | cleanBytes | dims      | diffOut | diffIn | regions | routes');
  for (const r of rows) {
    console.log(
      `${r.caseId} | ${String(r.dirtyBytes).padStart(9)} | ${String(r.cleanBytes).padStart(9)} | ${r.dims.padEnd(9)} | ${String(r.diffOutside).padStart(7)} | ${String(r.diffInside).padStart(6)} | ${String(r.regions).padStart(7)} | ${r.routes}`,
    );
  }
  const totalBytes = rows.reduce((s, r) => s + r.dirtyBytes + r.cleanBytes, 0);
  console.log(`المجموع: ${CASE_COUNT * 2} PNG + manifest.json = ${(totalBytes / 1024).toFixed(1)}KiB · sharp ${sharp.versions.sharp} · vips ${sharp.versions.vips}`);
  console.log('sha256 (dirty):');
  for (const r of rows) console.log(`  ${r.caseId}  ${r.pageSha256}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
