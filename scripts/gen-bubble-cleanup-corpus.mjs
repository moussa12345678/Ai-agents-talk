// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 11 (FR-T5-002 · صف 11 من مصفوفة القبول) · gen-bubble-cleanup-corpus.mjs
// مولّد عطلة تنظيف الفقاعات الذهبية — 10 حالات / 11 فقاعة (20 PNG + manifest.json)
// إلى tests/fixtures/corpus/bubble-cleanup/ · الفئات 1–5 × حالتان لكل فئة:
// 1=فقاعة حوار محدّدة (BC-01، BC-02 متعددة الفقاعات) · 2=متفجّرة/غير منتظمة
// (BC-03، BC-04) · 3=مذنّبة (BC-05، BC-06) · 4=سحابة فكر (BC-07، BC-08) ·
// 5=مظللة/أنصاف نغمات (BC-09 تدرّج، BC-10 نقش نقطي — الزوج A/B). تعداد المسارات
// المجمد: 9 flat-fill + 1 gradient-fill + 1 needs-cloud (رفض أمين — حارس النسيج).
//
// شرائع ملزمة (كلها مفروضة برمجياً أدناه — أي خرق = رفض وخروج 1 بصفر كتابات):
// 1) قانون الخلو من الخطوط: النص = مستطيلات ملوّنة حصراً (textLines مرآة P10
//    حرفياً). صفر <text>/<tspan>/font-family — أي اعتماد على خطوط = لا حتمية.
// 2) الحتمية: إحداثيات مثبتة بالكامل — لا RNG ولا ساعة. كل صفحة تُرسم مرتين
//    ويُطالب بتطابق PNG بتّياً (الوسخ والنظيف معاً).
// 3) قانون الزوج النظيف: النظيفة = نفس SVG بإسقاط عناصر الحبر حصراً؛ الفرق
//    محصور في اتحاد textRects (خارج===0 ∧ داخل>0) — نمط diffCounts في P10.
// 4) قانونا القياس (التحكيمان المركزيان 11-15/11-16 — قلب المرحلة):
//    أ) مناطق القياس بم convention مركز البكسل c=(x+0.5, y+0.5): داخل الفقاعة
//       inside=PIP(bubblePolygon)؛ الحلقة R_b = داخل ∧ مسافة_حافة ≤ borderWidth/2
//       + AA_TOL(1)؛ الجوف I_b = داخل ∧ مسافة > borderWidth/2+1؛ الذيل
//       T_b = PIP(tailPolygon)؛ الأولوية T > R > I (الذيل يُطرح من الاثنين)؛
//       fillZone = ∪I_b؛ الخارجية = الصفحة ∖ fillZone.
//    ب) المقارنة: الحلقة/الذيل/الخارجية ضد المدخول بتّياً 4 قنوات؛ جودة تعبئة
//       الجوف ضد الزوج النظيف. المولّد يفرض textRects ∩ (R_b ∪ T_b) = ∅.
// 5) قانون الطبقات (11-16 — الحد تحت الحبر): الذيل يُرسم بعد الفقاعة وضلعه
//    العلوي يركب خط مركز الحد حرفياً — أسنانه رؤوس من مضلع الفقاعة نفسها
//    (arcRun) — ذيل واقعي لا يدخل الجوف المقيس أبداً: حبره كله ضمن
//    (T_b ∪ R_b) لأنه لا يبتعد عن خط المركز أكثر من نصف السماكة + التنعيم.
// 6) القديم لا يُمسّ: لا استيراد من أي سكربت/وحدة أخرى — كل البنايات معادة
//    هنا حرفياً (textLines/pageSvg/patternDefs من P10، والبقية جديدة للفقاعات).
//
// فحص أمان الذهبي (إضافة موثّقة فوق القائمة المجمدة — نموذج حراسة الحد 11-3
// المتحقَّق ضد maskOps.ts: القناع = stampPolygon ثم morphBox(erode 4)): كل بكسل
// نص يجب أن يقع داخل منطقة محرك التنظيف — أي أن صندوق 9×9 من مراكز البكسلات
// حوله كله داخل مضلع الفقاعة — وإلا بقيت بقايا حبر خارج متناول التعبئة
// (fillMask = dilate(ink,1) ∩ erodedZone — 11-3/11-8) ورفض مولّد الذهبي لاحقاً.
//
// قرار هندسي موثّق — الوصلات المدوّرة: كل مضلعات الفقاعات والذيول تُرسم بـ
// stroke-linejoin="round" — امتداد الوصلة ≤ نصف السماكة فيبقى حبر الحد كله
// ضمن R_b (مسافة_حافة ≤ bw/2+AA_TOL)؛ ميتر الوصلات المنعكسة (أطراف النجيمة،
// شقوق الصدفة) كان سيدفع الحبر إلى عمق 2·sw داخل الجوف فيكسر فحص الجوف
// النظيف ويكسر صفر-فرق الحلقة.
//
// ملاحظة استقرار (ميراث P10): pageSha256/cleanSha256 فوق بايتات ملفات PNG كما
// يفرض المخطط المجمد — استقرار بتّي عابر للمنصات غير مُدَّعى لترميز sharp
// (docs/stage-05/references/reference-analysis.md §5)؛ الحتمية داخل التشغيلة
// الواحدة مفروضة بالرسم المزدوج أعلاه.
//
// التشغيل من جذر المستودع:  node scripts/gen-bubble-cleanup-corpus.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import sharp from 'sharp';

const OUT = 'tests/fixtures/corpus/bubble-cleanup';
const CASE_COUNT = 10;
const BUBBLE_COUNT = 11;
const STAMP = 'P11 fixed-stamp (deterministic — no live clock)';

// ---- ثوابت القياس/المعاينة (مجمدة) ----
const AA_TOL = 1; // سماحية التنعيم لمنطقة الحد (11-15)
const SAG_MAX = 0.25; // قانون المعاينة: أقصى سهم وتر ≤ 0.25px
const MIN_SAMPLES = 72; // n=72 لكل نصف قطر ≤ 200 (القانون الاسترشادي)
const ARC_STEP_MAX_DEG = 6; // خطوة تعشيق قوس الصدفة ≤ 6°
const PAGE_MARGIN_PX = 2; // هامش وجود كل الهندسة داخل الصفحة
const MARGIN_STROKE_REACH = 2; // تقدير متحفظ لامتداد الحد/الميتر (× سماكة)
const BORDER_GUARD_PX = 4; // حراسة الحد 11-3 (نموذج فحص أمان الذهبي)
const CLEARANCE_MIN = 8; // حزام الخلوص العام
const GRADIENT_CLEARANCE_MIN = 20; // حزام حالة التدرّج
const TENSION_BAND = [2.5, 4]; // شريط BC-02:b2 (خلوص الحبر من الحافة الداخلية للحد)

// ---- أشرطة التأكيد المجمدة ----
const FLAT_ASSERTS = { residualTol: 8, residualMaxCount: 0, gradientResidualMaxFrac: null,
  outsideDiffExact: true, borderExact: true, tailExact: true, interiorMinLuma: 240 };
const GRADIENT_ASSERTS = { residualTol: 8, residualMaxCount: null, gradientResidualMaxFrac: 0.005,
  outsideDiffExact: true, borderExact: true, tailExact: true, interiorMinLuma: null };
const CLOUD_ASSERTS = { residualTol: null, residualMaxCount: null, gradientResidualMaxFrac: null,
  outsideDiffExact: true, borderExact: true, tailExact: true, interiorMinLuma: null };

// ---- الخلفيات والدواخل ----
const FLAT_BG = { kind: 'flat', color: '#c8c8c8' };
const WEBTOON_BG = { kind: 'flat', color: '#dcd2c2' }; // مرآة webtoon-tall القديمة
const BORDER_COLOR = '#222';
const INTERIOR_FLAT = { kind: 'flat-white' };
const INTERIOR_GRADIENT = { kind: 'linear-gradient', x1: 255, y1: 515, x2: 645, y2: 265, from: '#bdbdbd', to: '#ffffff' };
const INTERIOR_DOTS = { kind: 'dot-pattern', pitch: 12, dotR: 2.5, fg: '#3a3a3a', bg: '#ffffff' };

// ═══════════════════ البنايات (معاد تنفيذها — لا استيراد) ═══════════════════

/** أسطر نص أفقية — مرآة gen-text-removal-corpus.mjs حرفياً (مستطيلات #111، عرض
 *  متناوب 0.82w/0.60w، ارتفاع max(4, lineH*0.42)). */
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

/** تقريب لإحداثيين عشريين — القيمة نفسها تُخزَّن في البيان وتُكتب في SVG (قانون
 *  القائمة الواحدة: نقاط SVG == مضلع البيان تماماً كقِيم). */
function round2(v) {
  return Math.round(v * 100) / 100;
}

/** سمة points من قائمة الرؤوس (القيم مقرَّبة مسبقاً — لا تنسيق إضافي). */
function ptsAttr(poly) {
  return poly.map((p) => `${p[0]},${p[1]}`).join(' ');
}

/** تعريف نقش النقط — مرآة P10 حرفياً (id=dots — يستعمله جوف BC-10). */
function patternDefs(pitch, dotR, fg, bg) {
  const c = pitch / 2;
  return (
    `<pattern id="dots" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse">` +
    `<rect width="${pitch}" height="${pitch}" fill="${bg}"/><circle cx="${c}" cy="${c}" r="${dotR}" fill="${fg}"/>` +
    `</pattern>`
  );
}

/** تعريف تدرّج جوف الفقاعة (userSpaceOnUse — إحداثيات مطلقة داخل الصفحة). */
function bubbleGradDef(x1, y1, x2, y2, from, to) {
  return (
    `<linearGradient id="bubbleGrad" gradientUnits="userSpaceOnUse" ` +
    `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
    `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`
  );
}

/** تعبئة الجوف حسب نوعه — لا شيء آخر مسموح. */
function interiorFill(interior) {
  if (interior.kind === 'flat-white') return '#ffffff';
  if (interior.kind === 'linear-gradient') return 'url(#bubbleGrad)';
  if (interior.kind === 'dot-pattern') return 'url(#dots)';
  throw new Error(`gen-bubble-cleanup-corpus: نوع جوف مجهول: ${interior.kind}`);
}

/** صفحة SVG — خلفية مسطحة حصراً في هذه العطلة (التدرّج/النقش يسكنان جوف
 *  الفقاعات لا الصفحة) + defs عامة للجوف. */
function pageSvg(w, h, background, bodies, defs) {
  if (background.kind !== 'flat') {
    throw new Error(`gen-bubble-cleanup-corpus: نوع خلفية غير مدعوم هنا: ${background.kind}`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>${defs || ''}</defs>
    <rect width="${w}" height="${h}" fill="${background.color}"/>
    ${bodies}
  </svg>`;
}

/**
 * معاينة قطع ناقص إلى مضلع كثيف لخط المركز — قانون السهم: أقصى سهم وتر
 * R·(1−cos(π/n)) ≤ SAG_MAX، مع أرضية n=MIN_SAMPLES (n=72 لكل نصف قطر ≤ 200).
 * يبدأ من القمة (θ=−90°) بدورات كاملة 360/n — رأس الغرب/الشرق/القاع/القمة
 * رؤوس صحيحة (مهم لأسنان الذيل: arcRun يسحبها بالفهرس).
 */
function sampleEllipsePolyline(cx, cy, rx, ry) {
  const rMax = Math.max(rx, ry);
  let n = MIN_SAMPLES;
  if (rMax > SAG_MAX && rMax <= 200) {
    // n=72 يحقق القانون لكل R ≤ 200 (سهم 200·(1−cos(2.5°)) ≈ 0.19) — الأرضية تكفي
    n = MIN_SAMPLES;
  } else if (rMax > 200) {
    const cosHalf = 1 - SAG_MAX / rMax;
    if (cosHalf > -1 && cosHalf < 1) {
      n = Math.max(MIN_SAMPLES, Math.ceil(Math.PI / Math.acos(cosHalf)));
    }
  }
  const pts = [];
  for (let k = 0; k < n; k++) {
    const th = -Math.PI / 2 + (2 * Math.PI * k) / n;
    pts.push([round2(cx + rx * Math.cos(th)), round2(cy + ry * Math.sin(th))]);
  }
  return pts;
}

/** فقاعة قطع ناقص: عنصر <ellipse> في SVG + مضلع خط المركز الكثيف في البيان
 *  (الحد يركب المسار فيتركّز حول خط المركز — منطقة الحلقة تُقاس من المضلع). */
function ellipseBubble(cx, cy, rx, ry, sw, interior) {
  const polygon = sampleEllipsePolyline(cx, cy, rx, ry);
  return {
    svg: `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${interiorFill(interior)}" stroke="${BORDER_COLOR}" stroke-width="${sw}"/>`,
    polygon,
    shape: 'ellipse',
    shapeParams: { cx, cy, rx, ry, samples: polygon.length },
  };
}

/** فقاعة مضلع صريح — قانون القائمة الواحدة: نقاط SVG == مضلع البيان تماماً. */
function polygonBubble(verts, sw, interior, shapeParams) {
  const polygon = verts.map((v) => [round2(v[0]), round2(v[1])]);
  return {
    svg: `<polygon points="${ptsAttr(polygon)}" fill="${interiorFill(interior)}" stroke="${BORDER_COLOR}" stroke-width="${sw}" stroke-linejoin="round"/>`,
    polygon,
    shape: 'polygon',
    shapeParams,
  };
}

/** سحابة فكر صدفية — مسار مغلق واحد لحدود الاتحاد الخارجية للدوائر n (تقاطعات
 *  دائرة-دائرة الفعلية، الأقواس معشَّقة ≤ 6°) — لا دوائر متراكبة تترك ثقوباً.
 *  polygonDerivedFrom='scallops' والدوائر أرضية الحقيقة في shapeParams. */
function circleCircleIntersect(c1, r1, c2, r2) {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const d = Math.hypot(dx, dy);
  if (d <= 0 || d >= r1 + r2 || d <= Math.abs(r1 - r2)) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h2 = r1 * r1 - a * a;
  if (h2 < 0) return null;
  const h = Math.sqrt(h2);
  const xm = c1[0] + (a * dx) / d;
  const ym = c1[1] + (a * dy) / d;
  return [
    [xm + (h * dy) / d, ym - (h * dx) / d],
    [xm - (h * dy) / d, ym + (h * dx) / d],
  ];
}

/** تطبيع زاوية إلى (−π, π]. */
function normSweep(a) {
  let t = a % (2 * Math.PI);
  if (t > Math.PI) t -= 2 * Math.PI;
  if (t <= -Math.PI) t += 2 * Math.PI;
  return t;
}

/** تطبيع زاوية إلى [0, 2π). */
function normPos(a) {
  let t = a % (2 * Math.PI);
  if (t < 0) t += 2 * Math.PI;
  return t;
}

function scallopCloud(cx, cy, Rc, n, r, sw, interior) {
  const centers = [];
  for (let k = 0; k < n; k++) {
    const th = (2 * Math.PI * k) / n;
    centers.push([cx + Rc * Math.cos(th), cy + Rc * Math.sin(th)]);
  }
  // الشقوق: تقاطع الدائرين المتتاليين — النقطة الأبعد عن مركز الصفحة
  const notches = [];
  for (let k = 0; k < n; k++) {
    const pair = circleCircleIntersect(centers[k], r, centers[(k + 1) % n], r);
    if (!pair) throw new Error(`scallopCloud: الدائرتان ${k} و${(k + 1) % n} لا تتقاطعان — الصدفة مكسورة`);
    const d0 = Math.hypot(pair[0][0] - cx, pair[0][1] - cy);
    const d1 = Math.hypot(pair[1][0] - cx, pair[1][1] - cy);
    notches.push(d0 >= d1 ? pair[0] : pair[1]);
  }
  // الحدود: قوس الدائرة k من الشق k−1 إلى الشق k مروراً بالنقطة الشعاعية الخارجية
  const poly = [];
  for (let k = 0; k < n; k++) {
    const C = centers[k];
    const Mprev = notches[(k - 1 + n) % n];
    const Mnext = notches[k];
    const a0 = Math.atan2(Mprev[1] - C[1], Mprev[0] - C[0]);
    const a1 = Math.atan2(Mnext[1] - C[1], Mnext[0] - C[0]);
    const amid = Math.atan2(C[1] - cy, C[0] - cx);
    let sweep = normSweep(a1 - a0);
    const relMid = normPos(amid - a0);
    if (!(relMid <= Math.abs(sweep) + 1e-9)) sweep = sweep - Math.sign(sweep) * 2 * Math.PI;
    const spanDeg = (Math.abs(sweep) * 180) / Math.PI;
    const steps = Math.max(1, Math.ceil(spanDeg / ARC_STEP_MAX_DEG));
    for (let s = 0; s <= steps; s++) {
      const t = a0 + (sweep * s) / steps;
      poly.push([round2(C[0] + r * Math.cos(t)), round2(C[1] + r * Math.sin(t))]);
    }
  }
  // إسقاط رأس الإغلاق المكرر (آخر عيّنة ≈ أول عيّنة — الشق الختامي)
  if (poly.length > 1) {
    const first = poly[0];
    const last = poly[poly.length - 1];
    if (Math.abs(first[0] - last[0]) <= 0.02 && Math.abs(first[1] - last[1]) <= 0.02) poly.pop();
  }
  if (poly.length < 3) throw new Error('scallopCloud: مضلع الحدود أقل من 3 رؤوس');
  return {
    svg: `<polygon points="${ptsAttr(poly)}" fill="${interiorFill(interior)}" stroke="${BORDER_COLOR}" stroke-width="${sw}" stroke-linejoin="round"/>`,
    polygon: poly,
    shape: 'scallop-cloud',
    shapeParams: { cx, cy, Rc, n, r, circles: centers.map((c) => [round2(c[0]), round2(c[1])]) },
  };
}

/** سحب سلسلة رؤوس متتالية من مضلع الفقاعة (بفهارس المعاينة — زاوية البداية
 *  −90°+360k/n): أسنان الذيل تركب خط مركز الحد حرفياً. */
function arcRun(polygon, k1, k2) {
  if (k1 < 0 || k2 >= polygon.length || k1 > k2) {
    throw new Error(`arcRun: الفهارس ${k1}..${k2} خارج المضلع (${polygon.length})`);
  }
  return polygon.slice(k1, k2 + 1);
}

/** ذيل الفقاعة — مضلع مملوء أبيض بحد #222 يُرسم بعد الفقاعة (قانون الطبقات
 *  11-16): ضلعه العلوي (أسنان arcRun) يركب خط مركز الحد فلا يدخل حبره الجوف
 *  المقيس أبداً (ضمن T_b ∪ R_b حتماً). الوصلات مدوّرة (امتداد ≤ sw/2). */
function tail(verts, sw) {
  const polygon = verts.map((v) => [round2(v[0]), round2(v[1])]);
  return {
    svg: `<polygon points="${ptsAttr(polygon)}" fill="#ffffff" stroke="${BORDER_COLOR}" stroke-width="${sw}" stroke-linejoin="round"/>`,
    polygon,
  };
}

// ═══════════════════ هندسة القياس (مرآة tests/helpers/bubbleZones.ts) ═══════════════════

/** نقطة داخل مضلع؟ (رمي شعاعي قياسي — convention مركز البكسل عند الاستدعاء). */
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

/** مسافة نقطة إلى قطعة مستقيمة. */
function distPointToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** أدنى مسافة من نقطة إلى حواف المضلع (خط المركز — منه تُشتق الحلقة والجوف). */
function polygonEdgeMinDist(x, y, poly) {
  let m = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distPointToSegment(x, y, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
    if (d < m) m = d;
  }
  return m;
}

/** غلاف هُللي [minX,minY,maxX,maxY] لاتحاد قوائم رؤوس. */
function polygonHull(polys) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const poly of polys) {
    for (const v of poly) {
      if (v[0] < x0) x0 = v[0];
      if (v[1] < y0) y0 = v[1];
      if (v[0] > x1) x1 = v[0];
      if (v[1] > y1) y1 = v[1];
    }
  }
  return [x0, y0, x1, y1];
}

/**
 * مناطق قياس حالة كاملة — رياضيات 11-15/11-16 حرفياً: لكل فقاعة ring/interior/
 * tail (مصفوفات بطول الصفحة، 255=داخل المنطقة، محسوبة داخل صندوق غلاف الفقاعة
 * ∪ ذيلها فقط) + خارجية الحالة = الصفحة ∖ ∪I_b. الأولوية T > R > I.
 */
function computeCaseZones(bubbles, width, height) {
  const px = width * height;
  const zones = bubbles.map(() => ({
    ring: new Uint8Array(px),
    interior: new Uint8Array(px),
    tail: new Uint8Array(px),
  }));
  for (let bi = 0; bi < bubbles.length; bi++) {
    const b = bubbles[bi];
    const polys = b.tailPolygon ? [b.polygon, b.tailPolygon] : [b.polygon];
    const hull = polygonHull(polys);
    const x0 = Math.max(0, Math.floor(hull[0]) - 1);
    const y0 = Math.max(0, Math.floor(hull[1]) - 1);
    const x1 = Math.min(width - 1, Math.ceil(hull[2]) + 1);
    const y1 = Math.min(height - 1, Math.ceil(hull[3]) + 1);
    const z = zones[bi];
    for (let y = y0; y <= y1; y++) {
      const cy = y + 0.5;
      for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5;
        const inTail = b.tailPolygon ? pointInPolygon(cx, cy, b.tailPolygon) : false;
        if (inTail) z.tail[y * width + x] = 255;
        if (!pointInPolygon(cx, cy, b.polygon)) continue;
        const d = polygonEdgeMinDist(cx, cy, b.polygon);
        if (d <= b.borderWidth / 2 + AA_TOL) {
          if (!inTail) z.ring[y * width + x] = 255;
        } else if (!inTail) {
          z.interior[y * width + x] = 255;
        }
      }
    }
  }
  const exterior = new Uint8Array(px).fill(255);
  for (const z of zones) {
    for (let p = 0; p < px; p++) if (z.interior[p] === 255) exterior[p] = 0;
  }
  return { zones, exterior };
}

/** غلاف بكسلي صحيح لمستطيل كسري — كل بكسل يمسه الحبر يقع داخل الغلاف حتماً. */
function coverOfRect(r) {
  const x0 = Math.floor(r[0]);
  const y0 = Math.floor(r[1]);
  return [x0, y0, Math.ceil(r[0] + r[2]) - x0, Math.ceil(r[1] + r[3]) - y0];
}

/**
 * الخلوص المقيس: أدنى (مسافة مركز بكسل من حواف مضلع الفقاعة − نصف سماكة الحد)
 * على كل بكسلات أغلفة نص الفقاعة — أي أدنى مسافة بين الحبر والحافة الداخلية
 * لحد الفقاعة (11-16: الحبر لا يلامس منطقة الحلقة أبدأ).
 */
function inkClearanceOf(polygon, borderWidth, textRects) {
  let min = Infinity;
  for (const r of textRects) {
    for (let y = r[1]; y < r[1] + r[3]; y++) {
      for (let x = r[0]; x < r[0] + r[2]; x++) {
        const d = polygonEdgeMinDist(x + 0.5, y + 0.5, polygon);
        const clr = d - borderWidth / 2;
        if (clr < min) min = clr;
      }
    }
  }
  return min;
}

/**
 * فحص أمان الذهبي — نموذج حراسة الحد 11-3 (stampPolygon + morphBox(erode 4)
 * المتحقَّق ضد maskOps.ts:91-115/204-240): بكسل النص p داخل منطقة المحرك ⟺
 * كل مراكز البكسلات في صندوق (2·4+1)² حوله داخل المضلع. مسار سريع: إن كانت
 * مسافة p من الحدود > قطر نصف الصندوق (4√2) فالكرة كلها داخل المضلع.
 */
function engineZoneSafe(polygon, textRects) {
  const FAST = BORDER_GUARD_PX * Math.SQRT2 + 1e-9;
  for (const r of textRects) {
    for (let y = r[1]; y < r[1] + r[3]; y++) {
      for (let x = r[0]; x < r[0] + r[2]; x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        if (!pointInPolygon(cx, cy, polygon)) return { ok: false, x, y };
        if (polygonEdgeMinDist(cx, cy, polygon) > FAST) continue;
        let ok = true;
        for (let dy = -BORDER_GUARD_PX; dy <= BORDER_GUARD_PX && ok; dy++) {
          for (let dx = -BORDER_GUARD_PX; dx <= BORDER_GUARD_PX && ok; dx++) {
            if (!pointInPolygon(cx + dx, cy + dy, polygon)) ok = false;
          }
        }
        if (!ok) return { ok: false, x, y };
      }
    }
  }
  return { ok: true };
}

/** فحوص هندسة الصدفة (vi): المتتالية تتقاطع (d<2r) وغير المتتالية لا (d≥2r). */
function scallopCircleChecks(centers, r) {
  const problems = [];
  const n = centers.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = Math.hypot(centers[j][0] - centers[i][0], centers[j][1] - centers[i][1]);
      const adjacent = j - i === 1 || (i === 0 && j === n - 1);
      if (adjacent && !(d < 2 * r)) problems.push(`الدائرتان ${i} و${j} متتاليتان ولا تتقاطعان (d=${d.toFixed(2)} ≥ 2r=${2 * r})`);
      if (!adjacent && !(d >= 2 * r)) problems.push(`الدائرتان ${i} و${j} غير متتاليتان وتتقاطعان (d=${d.toFixed(2)} < 2r=${2 * r})`);
    }
  }
  return problems;
}

// ═══════════════════ تعريف الحالات الـ10 (إحداثيات كلها مثبتة) ═══════════════════

const CASES = [];
function defCase(c) {
  CASES.push(c);
}
function bubbleDef(primitive, regionType, interior, tailPolygon, textBlocks, expectRoute, asserts, clearanceReq) {
  return {
    primitive,
    regionType,
    interiorKind: interior.kind,
    interiorParams: (() => {
      if (interior.kind === 'flat-white') return { color: '#ffffff' };
      if (interior.kind === 'linear-gradient') return { x1: interior.x1, y1: interior.y1, x2: interior.x2, y2: interior.y2, from: interior.from, to: interior.to, units: 'userSpaceOnUse' };
      return { pitch: interior.pitch, dotR: interior.dotR, fg: interior.fg, bg: interior.bg };
    })(),
    tailPolygon,
    textRects: textBlocks.flatMap((t) => t.rects.map(coverOfRect)),
    expectRoute,
    asserts,
    clearanceReq,
  };
}

// BC-01 · فئة 1 · حوار محدّد: قطع ناقص أبيض بحد #222 سماكة 3، 3 أسطر (نمط
// bubble القديم في P10 حرفياً — الإزاحة نفسها).
{
  const bub = ellipseBubble(450, 380, 200, 130, 3, INTERIOR_FLAT);
  const text = textLines(310, 338, 280, 3, 28);
  defCase({
    caseId: 'BC-01', category: 1, width: 900, height: 1200, background: FLAT_BG, defs: '',
    structure: [bub.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'dialogue', INTERIOR_FLAT, null, [text], 'flat-fill', FLAT_ASSERTS, { min: CLEARANCE_MIN })],
  });
}

// BC-02 · فئة 1 · متعدد الفقاعات (استقلالية الفقاعات): A أعلى اليسار (وضع
// P10 العادي) وB أسفل اليمين — كتلة نص b2 مشدودة: سطرها الأعرض يجلس على صف
// قمة الغرب (المماس عمودي — حراسة الحد 11-3 عند أدنى انحسار) وحافته اليسرى
// مثبتة بحيث يقيس الخلوص داخل شريط التوتر [2.5,4] — حالة شدّ الحد/التنظيف.
{
  const a = ellipseBubble(250, 320, 150, 95, 3, INTERIOR_FLAT);
  const at = textLines(145, 278, 210, 3, 28);
  const b = ellipseBubble(640, 760, 170, 105, 3, INTERIOR_FLAT);
  // السطر 0 (الأعرض) متمركز على صف المركز 760: y = 760 − 28·0.42/2 = 754.12
  // وحافته اليسرى 457.35+0.09·200 = 475.35 → العمود 475 (مركزه 475.5) —
  // الخلوص المقيس ≈ 3.6 (داخل الشريط، بهامش ~0.4 من الطرفين).
  const bt = textLines(457.35, 754.12, 200, 2, 28);
  defCase({
    caseId: 'BC-02', category: 1, width: 900, height: 1200, background: FLAT_BG, defs: '',
    structure: [a.svg, b.svg], ink: [at.svg, bt.svg],
    bubbles: [
      bubbleDef(a, 'dialogue', INTERIOR_FLAT, null, [at], 'flat-fill', FLAT_ASSERTS, { min: CLEARANCE_MIN }),
      bubbleDef(b, 'dialogue', INTERIOR_FLAT, null, [bt], 'flat-fill', FLAT_ASSERTS, { band: TENSION_BAND }),
    ],
  });
}

// BC-03 · فئة 2 · متفجّرة: نجيمة مسننة 12 رأساً (خارجية R=175 عند 0°/60°/…،
// داخلية r=120 بينها) — مضلع صريح (قانون القائمة الواحدة).
{
  const verts = [];
  for (let k = 0; k < 12; k++) {
    const th = (Math.PI / 6) * k;
    const R = k % 2 === 0 ? 175 : 120;
    verts.push([450 + R * Math.cos(th), 400 + R * Math.sin(th)]);
  }
  const bub = polygonBubble(verts, 3, INTERIOR_FLAT, { kind: 'burst-star', cx: 450, cy: 400, R: 175, r: 120, points: 12 });
  const text = textLines(360, 358, 180, 3, 28);
  defCase({
    caseId: 'BC-03', category: 2, width: 900, height: 1200, background: FLAT_BG, defs: '',
    structure: [bub.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'dialogue', INTERIOR_FLAT, null, [text], 'flat-fill', FLAT_ASSERTS, { min: CLEARANCE_MIN })],
  });
}

// BC-04 · فئة 2 · غير منتظمة: 24 رأساً كل 15° تتناوب بين قطعين ناقصين
// (200×128) و(178×112) حول (450,390) — حدود متموّجة بحد سماكة 4.
{
  const verts = [];
  for (let k = 0; k < 24; k++) {
    const th = (Math.PI / 12) * k;
    const rx = k % 2 === 0 ? 200 : 178;
    const ry = k % 2 === 0 ? 128 : 112;
    verts.push([450 + rx * Math.cos(th), 390 + ry * Math.sin(th)]);
  }
  const bub = polygonBubble(verts, 4, INTERIOR_FLAT, { kind: 'wobble-ellipse', cx: 450, cy: 390, rx1: 200, ry1: 128, rx2: 178, ry2: 112, points: 24 });
  const text = textLines(350, 348, 200, 3, 28);
  defCase({
    caseId: 'BC-04', category: 2, width: 900, height: 1200, background: FLAT_BG, defs: '',
    structure: [bub.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'dialogue', INTERIOR_FLAT, null, [text], 'flat-fill', FLAT_ASSERTS, { min: CLEARANCE_MIN })],
  });
}

// BC-05 · فئة 3 · مذنّبة: قطع ناقص (450,370) 190×115 + ذيل يُرسم بعدها، ضلعه
// العلوي أسنان arcRun على خط مركز الحد (θ=95°..110° — قاع الفقاعة الأيسر)
// ورأسه (385,560) — قانون الطبقات 11-16: حد الذيل يركب حد الفقاعة عند القاعدة.
{
  const bub = ellipseBubble(450, 370, 190, 115, 3, INTERIOR_FLAT);
  const run = arcRun(bub.polygon, 37, 40);
  const t = tail([...run, [385, 560]], 3);
  const text = textLines(325, 328, 250, 3, 28);
  defCase({
    caseId: 'BC-05', category: 3, width: 900, height: 1200, background: FLAT_BG, defs: '',
    structure: [bub.svg, t.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'dialogue', INTERIOR_FLAT, t.polygon, [text], 'flat-fill', FLAT_ASSERTS, { min: CLEARANCE_MIN })],
  });
}

// BC-06 · فئة 3 · مذنّبة webtoon: صفحة طويلة 800×2400 بخلفية #dcd2c2، قطع
// ناقص (400,1200) 180×110 + ذيل يمين القاع (θ=60°..80°) رأسه (540,1390).
{
  const bub = ellipseBubble(400, 1200, 180, 110, 3, INTERIOR_FLAT);
  const run = arcRun(bub.polygon, 30, 34);
  const t = tail([...run, [540, 1390]], 3);
  const text = textLines(280, 1158, 240, 3, 28);
  defCase({
    caseId: 'BC-06', category: 3, width: 800, height: 2400, background: WEBTOON_BG, defs: '',
    structure: [bub.svg, t.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'dialogue', INTERIOR_FLAT, t.polygon, [text], 'flat-fill', FLAT_ASSERTS, { min: CLEARANCE_MIN })],
  });
}

// BC-07 · فئة 4 · سحابة فكر: حلقة صدفية Rc=115 n=12 r=43 حول (450,380) — مسار
// حدود الاتحاد الخارجية (لا دوائر متراكبة) بحد سماكة 3، منطقة 'thought'.
{
  const bub = scallopCloud(450, 380, 115, 12, 43, 3, INTERIOR_FLAT);
  const text = textLines(350, 338, 200, 3, 28);
  defCase({
    caseId: 'BC-07', category: 4, width: 900, height: 1200, background: FLAT_BG, defs: '',
    structure: [bub.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'thought', INTERIOR_FLAT, null, [text], 'flat-fill', FLAT_ASSERTS, { min: CLEARANCE_MIN })],
  });
}

// BC-08 · فئة 4 · سحابة فكر: Rc=135 n=16 r=38 حول (450,420) بحد سماكة 4،
// 5 أسطر كثيفة (lineH=26).
{
  const bub = scallopCloud(450, 420, 135, 16, 38, 4, INTERIOR_FLAT);
  const text = textLines(340, 362.54, 220, 5, 26);
  defCase({
    caseId: 'BC-08', category: 4, width: 900, height: 1200, background: FLAT_BG, defs: '',
    structure: [bub.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'thought', INTERIOR_FLAT, null, [text], 'flat-fill', FLAT_ASSERTS, { min: CLEARANCE_MIN })],
  });
}

// BC-09 · فئة 5 · مظللة: قطع ناقص (450,390) 195×125 بحد 3 وجوف متدرّج خطياً
// userSpaceOnUse من (255,515) إلى (645,265) — #bdbdbd→#ffffff (زوايا الفقاعة
// نفسها). 4 أسطر — المسار gradient-fill.
{
  const bub = ellipseBubble(450, 390, 195, 125, 3, INTERIOR_GRADIENT);
  const text = textLines(320, 342.12, 260, 4, 28);
  defCase({
    caseId: 'BC-09', category: 5, width: 900, height: 1200, background: FLAT_BG,
    defs: bubbleGradDef(INTERIOR_GRADIENT.x1, INTERIOR_GRADIENT.y1, INTERIOR_GRADIENT.x2, INTERIOR_GRADIENT.y2, INTERIOR_GRADIENT.from, INTERIOR_GRADIENT.to),
    structure: [bub.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'dialogue', INTERIOR_GRADIENT, null, [text], 'gradient-fill', GRADIENT_ASSERTS, { min: GRADIENT_CLEARANCE_MIN })],
  });
}

// BC-10 · فئة 5 · أنصاف نغمات: هندسة الحدود والنص مطابقة بتّياً لـ BC-09
// (زوج A/B — الجوف وحده يختلف): نقش نقطي pitch=12 dotR=2.5 fg #3a3a3a على
// أبيض — حارس النسيج يُطلق (~530 قطعة صغيرة ≤8px ≥12) → رفض needs-cloud أمين.
{
  const bub = ellipseBubble(450, 390, 195, 125, 3, INTERIOR_DOTS);
  const text = textLines(320, 342.12, 260, 4, 28);
  defCase({
    caseId: 'BC-10', category: 5, width: 900, height: 1200, background: FLAT_BG,
    defs: patternDefs(INTERIOR_DOTS.pitch, INTERIOR_DOTS.dotR, INTERIOR_DOTS.fg, INTERIOR_DOTS.bg),
    structure: [bub.svg], ink: [text.svg],
    bubbles: [bubbleDef(bub, 'dialogue', INTERIOR_DOTS, null, [text], 'needs-cloud', CLOUD_ASSERTS, { min: GRADIENT_CLEARANCE_MIN })],
  });
}

// ═══════════════════ التركيب + الفحوص الهندسية (بلا رسم) ═══════════════════

/** bbox الفقاعة: غلاف صحيح لمضلع الفقاعة ∪ مضلع الذيل + sw/2+1 (المخطط المجمد). */
function bubbleBBox(bubble) {
  const polys = bubble.tailPolygon ? [bubble.polygon, bubble.tailPolygon] : [bubble.polygon];
  const hull = polygonHull(polys);
  const pad = bubble.borderWidth / 2 + 1;
  const x0 = Math.floor(hull[0] - pad);
  const y0 = Math.floor(hull[1] - pad);
  const x1 = Math.ceil(hull[2] + pad);
  const y1 = Math.ceil(hull[3] + pad);
  return [x0, y0, x1 - x0, y1 - y0];
}

function buildCase(def, check) {
  const structureSvg = def.structure.join('');
  const inkSvg = def.ink.join('');
  const dirtySvg = pageSvg(def.width, def.height, def.background, structureSvg + inkSvg, def.defs);
  const cleanSvg = pageSvg(def.width, def.height, def.background, structureSvg, def.defs);

  const bubbles = [];
  for (let i = 0; i < def.bubbles.length; i++) {
    const bd = def.bubbles[i];
    const bubbleId = `${def.caseId}:b${i + 1}`;
    const polygon = bd.primitive.polygon;
    const borderWidth = /stroke-width="(\d+(?:\.\d+)?)"/.exec(bd.primitive.svg);
    if (!borderWidth) throw new Error(`${bubbleId}: سماكة الحد غير موجودة في SVG الفقاعة`);
    const bw = Number(borderWidth[1]);
    const bubble = {
      bubbleId,
      regionType: bd.regionType,
      shape: bd.primitive.shape,
      shapeParams: bd.primitive.shapeParams,
      polygon,
      polygonDerivedFrom: bd.primitive.shape === 'scallop-cloud' ? 'scallops' : null,
      borderWidth: bw,
      borderColor: BORDER_COLOR,
      tailPolygon: bd.tailPolygon,
      interiorKind: bd.interiorKind,
      interiorParams: bd.interiorParams,
      textRects: bd.textRects,
      expectRoute: bd.expectRoute,
      asserts: bd.asserts,
    };
    check(bubble.textRects.length > 0, `${bubbleId}: textRects فارغة — فقاعة بلا حبر`);
    for (const tr of bubble.textRects) {
      check(
        tr[0] >= 0 && tr[1] >= 0 && tr[0] + tr[2] <= def.width && tr[1] + tr[3] <= def.height && tr[2] >= 1 && tr[3] >= 1,
        `${bubbleId}: textRect خارج الصفحة أو منعدم: [${tr.join(',')}]`,
      );
    }
    bubbles.push(bubble);
  }

  // المناطق المقيسة (11-15/11-16) — تُحسب مرة وتُستهلك في الفحوص أدناه وفي main
  const { zones, exterior } = computeCaseZones(bubbles, def.width, def.height);

  for (let i = 0; i < bubbles.length; i++) {
    const bubble = bubbles[i];
    const z = zones[i];
    const tag = bubble.bubbleId;
    bubble.inkClearancePx = inkClearanceOf(bubble.polygon, bubble.borderWidth, bubble.textRects);
    bubble.bbox = bubbleBBox(bubble);

    let interiorPx = 0;
    let ringPx = 0;
    let tailPx = 0;
    for (let p = 0; p < z.interior.length; p++) {
      if (z.interior[p] === 255) interiorPx++;
      if (z.ring[p] === 255) ringPx++;
      if (z.tail[p] === 255) tailPx++;
    }
    check(interiorPx > 0, `${tag}: منطقة الجوف المقيسة فارغة`);
    check(ringPx > 0, `${tag}: منطقة الحلقة المقيسة فارغة`);
    check(bubble.tailPolygon ? tailPx > 0 : tailPx === 0, `${tag}: منطقة الذيل ${bubble.tailPolygon ? 'فارغة' : 'غير فارغة بلا ذيل'}`);
    bubble.interiorPx = interiorPx;
    bubble.ringPx = ringPx;
    bubble.tailPx = tailPx;

    // (i) قانون 11-16: textRects ∩ (R_b ∪ T_b) = ∅
    for (const tr of bubble.textRects) {
      for (let y = tr[1]; y < tr[1] + tr[3]; y++) {
        for (let x = tr[0]; x < tr[0] + tr[2]; x++) {
          const p = y * def.width + x;
          check(z.ring[p] !== 255, `${tag}: بكسل نص (${x},${y}) داخل منطقة الحلقة — 11-16 مكسور`);
          check(z.tail[p] !== 255, `${tag}: بكسل نص (${x},${y}) داخل منطقة الذيل — 11-16 مكسور`);
        }
      }
    }

    // (ii) حزام الخلوص المقيس لكل حالة
    const req = def.bubbles[i].clearanceReq;
    if (req.band) {
      check(
        bubble.inkClearancePx >= req.band[0] && bubble.inkClearancePx <= req.band[1],
        `${tag}: الخلوص المقيس ${bubble.inkClearancePx.toFixed(2)} خارج شريط التوتر [${req.band[0]}, ${req.band[1]}]`,
      );
    } else {
      check(bubble.inkClearancePx >= req.min, `${tag}: الخلوص المقيس ${bubble.inkClearancePx.toFixed(2)} < ${req.min}`);
    }

    // (v) كل الهندسة داخل الصفحة بهامش 2px (الغلاف متحفظاً بامتداد الحد/الميتر)
    const polys = bubble.tailPolygon ? [bubble.polygon, bubble.tailPolygon] : [bubble.polygon];
    const hull = polygonHull(polys);
    const reach = MARGIN_STROKE_REACH * bubble.borderWidth + 1;
    check(
      hull[0] - reach >= PAGE_MARGIN_PX && hull[1] - reach >= PAGE_MARGIN_PX &&
        hull[2] + reach <= def.width - PAGE_MARGIN_PX && hull[3] + reach <= def.height - PAGE_MARGIN_PX,
      `${tag}: الهندسة تلامس حافة الصفحة (هامش ${PAGE_MARGIN_PX}px مكسور)`,
    );
    const bb = bubble.bbox;
    check(
      bb[0] >= 0 && bb[1] >= 0 && bb[0] + bb[2] <= def.width && bb[1] + bb[3] <= def.height,
      `${tag}: bbox [${bb.join(',')}] خارج الصفحة`,
    );

    // (vi) فحوص هندسة الصدفة
    if (bubble.shape === 'scallop-cloud') {
      for (const problem of scallopCircleChecks(bubble.shapeParams.circles, bubble.shapeParams.r)) {
        check(false, `${tag}: ${problem}`);
      }
    }

    // فحص أمان الذهبي — نموذج حراسة الحد 11-3 (موثّق في الترويسة)
    const safe = engineZoneSafe(bubble.polygon, bubble.textRects);
    check(safe.ok, `${tag}: بكسل نص (${safe.x},${safe.y}) خارج منطقة المحرك (erode ${BORDER_GUARD_PX}) — بقايا ذهبية محتومة`);
  }

  // (iv) الفقاعات المتعددة: عدم تراكب صناديق bbox (استقلالية كل فقاعة)
  for (let i = 0; i < bubbles.length; i++) {
    for (let j = i + 1; j < bubbles.length; j++) {
      const a = bubbles[i].bbox;
      const b = bubbles[j].bbox;
      const overlap = a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
      check(!overlap, `${def.caseId}: تراكب bbox بين ${bubbles[i].bubbleId} و${bubbles[j].bubbleId}`);
    }
  }

  return { def, dirtySvg, cleanSvg, bubbles, zones, exterior };
}

// ═══════════════════ الرسم + الفحوص البكسلية ═══════════════════

async function renderPng(svg) {
  return sharp(Buffer.from(svg)).png().toBuffer(); // كثافة 72 ضمنياً (مرآة P10)
}

async function decodeRgba(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) throw new Error(`gen-bubble-cleanup-corpus: القنوات ${info.channels} ≠ 4`);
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

/** فحص قانون الزوج النظيف: الاختلاف محصور في اتحاد textRects حصراً. */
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

/** إضاءة BT.601 — نفس عائلة tests/helpers/imageMetrics.ts. */
function luma601(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function main() {
  const violations = [];
  const check = (cond, msg) => {
    if (!cond) violations.push(msg);
  };

  // حرّاس الترتيب/العدد
  check(CASES.length === CASE_COUNT, `عدد الحالات ${CASES.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASES.length; i++) {
    check(CASES[i].caseId === `BC-${String(i + 1).padStart(2, '0')}`, `ترتيب الحالات انحرف عند ${i}: ${CASES[i].caseId}`);
  }
  const totalBubbles = CASES.reduce((n, c) => n + c.bubbles.length, 0);
  check(totalBubbles === BUBBLE_COUNT, `عدد الفقاعات ${totalBubbles} ≠ ${BUBBLE_COUNT}`);

  // (x) تعداد المسارات المجمد: 9 flat + 1 gradient + 1 needs-cloud
  const census = { 'flat-fill': 0, 'gradient-fill': 0, 'needs-cloud': 0 };
  for (const c of CASES) for (const b of c.bubbles) census[b.expectRoute] = (census[b.expectRoute] ?? 0) + 1;
  check(census['flat-fill'] === 9, `تعداد flat-fill ${census['flat-fill']} ≠ 9`);
  check(census['gradient-fill'] === 1, `تعداد gradient-fill ${census['gradient-fill']} ≠ 1`);
  check(census['needs-cloud'] === 1, `تعداد needs-cloud ${census['needs-cloud']} ≠ 1`);

  const built = [];
  for (const def of CASES) built.push(buildCase(def, check));
  if (violations.length > 0) {
    console.error(`gen-bubble-cleanup-corpus: رفض — ${violations.length} خرق (لم يُكتب أي ملف):`);
    for (const v of violations) console.error(`  ✗ ${v}`);
    process.exit(1);
  }

  const manifestCases = [];
  const rendered = [];
  const rows = [];
  for (const bt of built) {
    const def = bt.def;
    // (viii) الرسم المزدوج — حتمية بتّية داخل التشغيلة
    const dirty1 = await renderPng(bt.dirtySvg);
    const dirty2 = await renderPng(bt.dirtySvg);
    const clean1 = await renderPng(bt.cleanSvg);
    const clean2 = await renderPng(bt.cleanSvg);
    check(dirty1.byteLength > 0 && clean1.byteLength > 0, `${def.caseId}: ملف PNG فارغ`);
    check(dirty1.equals(dirty2), `${def.caseId}: رسم الوسخ غير حتمي بين التمريرتين`);
    check(clean1.equals(clean2), `${def.caseId}: رسم النظيف غير حتمي بين التمريرتين`);

    const md = await decodeRgba(dirty1);
    const mc = await decodeRgba(clean1);
    check(md.width === def.width && md.height === def.height, `${def.caseId}: أبعاد الوسخ ${md.width}×${md.height} ≠ ${def.width}×${def.height}`);
    check(mc.width === def.width && mc.height === def.height, `${def.caseId}: أبعاد النظيف ${mc.width}×${mc.height} ≠ ${def.width}×${def.height}`);

    // (vii) قانون الزوج النظيف: الفرق محصور في اتحاد textRects حصراً (وغير معدوم)
    const allTextRects = bt.bubbles.flatMap((b) => b.textRects);
    const mask = buildRectMask(def.width, def.height, allTextRects);
    const { inside, outside } = diffCounts(md.rgba, mc.rgba, mask);
    check(outside === 0, `${def.caseId}: ${outside} بكسل مختلف خارج اتحاد textRects — قانون الزوج النظيف مكسور`);
    check(inside > 0, `${def.caseId}: الصفحتان متطابقتان تماماً — الحبر غائب (حالة مكسورة)`);

    // (iii) فحص الجوف النظيف للجوف المسطح الأبيض: داخل I_b، إضاءة النظيف ≥ 240
    for (let i = 0; i < bt.bubbles.length; i++) {
      const bubble = bt.bubbles[i];
      if (bubble.interiorKind !== 'flat-white') continue;
      const z = bt.zones[i];
      let dark = 0;
      for (let p = 0; p < z.interior.length; p++) {
        if (z.interior[p] !== 255) continue;
        const o = p * 4;
        if (luma601(mc.rgba[o], mc.rgba[o + 1], mc.rgba[o + 2]) < 240) dark++;
      }
      check(dark === 0, `${bubble.bubbleId}: ${dark} بكسل جوف نظيف أقتم من 240 — بنية داخل الجوف المقيس`);
    }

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
      bubbles: bt.bubbles.map((b) => ({
        bubbleId: b.bubbleId,
        regionType: b.regionType,
        shape: b.shape,
        shapeParams: b.shapeParams,
        bubblePolygon: b.polygon,
        polygonDerivedFrom: b.polygonDerivedFrom,
        borderWidth: b.borderWidth,
        borderColor: b.borderColor,
        tailPolygon: b.tailPolygon,
        interiorKind: b.interiorKind,
        interiorParams: b.interiorParams,
        textRects: b.textRects,
        inkClearancePx: round2(b.inkClearancePx),
        bbox: b.bbox,
        expectRoute: b.expectRoute,
        asserts: b.asserts,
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
      bubbles: bt.bubbles.map((b) => ({
        bubbleId: b.bubbleId,
        route: b.expectRoute,
        clearance: b.inkClearancePx,
        interiorPx: b.interiorPx,
        ringPx: b.ringPx,
        tailPx: b.tailPx,
        bbox: b.bbox.join(','),
      })),
      pageSha256: sha256(dirty1),
    });
  }

  if (violations.length > 0) {
    console.error(`gen-bubble-cleanup-corpus: رفض — ${violations.length} خرق (لم يُكتب أي ملف):`);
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
    bubbleCount: BUBBLE_COUNT,
    cases: manifestCases,
  };
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  // ---- (ix) تحقق ما بعد الكتابة: البايتات على القرص = البصمات المختومة ----
  for (const c of manifestCases) {
    const onDisk = readFileSync(join(OUT, c.page));
    const onDiskClean = readFileSync(join(OUT, c.page.replace(/\.png$/, '.clean.png')));
    if (sha256(onDisk) !== c.pageSha256 || onDisk.byteLength === 0) {
      console.error(`gen-bubble-cleanup-corpus: بصمة الوسخ على القرص تخالف البيان عند ${c.caseId}`);
      process.exit(1);
    }
    if (sha256(onDiskClean) !== c.cleanSha256 || onDiskClean.byteLength === 0) {
      console.error(`gen-bubble-cleanup-corpus: بصمة النظيف على القرص تخالف البيان عند ${c.caseId}`);
      process.exit(1);
    }
  }

  // ---- التقرير ----
  console.log(`gen-bubble-cleanup-corpus: ${CASE_COUNT} حالات / ${BUBBLE_COUNT} فقاعة ✓ (كل الفحوص الذاتية خضراء — i..xi)`);
  console.log(`تعداد المسارات: flat=${census['flat-fill']} · gradient=${census['gradient-fill']} · needs-cloud=${census['needs-cloud']}`);
  console.log('caseId/bubbleId  | route         | inkClearance | interiorPx | ringPx | tailPx | diffOut | diffIn | bbox');
  for (const r of rows) {
    for (const b of r.bubbles) {
      console.log(
        `${b.bubbleId.padEnd(15)} | ${b.route.padEnd(13)} | ${b.clearance.toFixed(2).padStart(12)} | ${String(b.interiorPx).padStart(10)} | ${String(b.ringPx).padStart(6)} | ${String(b.tailPx).padStart(6)} | ${String(r.diffOutside).padStart(7)} | ${String(r.diffInside).padStart(6)} | [${b.bbox}]`,
      );
    }
  }
  console.log('caseId | dirtyBytes | cleanBytes | dims      | diffOut | diffIn');
  for (const r of rows) {
    console.log(
      `${r.caseId} | ${String(r.dirtyBytes).padStart(9)} | ${String(r.cleanBytes).padStart(9)} | ${r.dims.padEnd(9)} | ${String(r.diffOutside).padStart(7)} | ${String(r.diffInside).padStart(6)}`,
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
