// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 20 (FR-T5-007 · صف 25 — المجموعة الذهبية) · gen-cleanup-corpus.mjs
// مولّد عطلة الفئات 17/23/24/25 — 8 حالات CG-01..CG-08 (16 PNG + manifest.json)
// إلى tests/fixtures/corpus/cleanup-golden/ · حالتان لكل فئة (زوجا A/B بتغيير
// هندسي جوهري لا انعكاس صورة — التحكيم 20-2 نقطة 2):
//   · 17 = ويبتون طويل (720×2160، ثلاثة لوحات عمودية) — CG-01/CG-02.
//   · 23 = مانها ملونة (خلفية مسطّحة متعددة الصبغ، صفر أنصاف نغمات) — CG-03/CG-04.
//   · 24 = مسح متدهور (ضوضاء LCG + مواريه جيبي) — CG-05/CG-06.
//   · 25 = صفحة مركّبة (فقاعة محدّدة + صندوق سرد + خلفية نقطية + خطوط سرعة
//     شعاعية) بثلاث مناطق من ثلاث عائلات محركات — CG-07/CG-08.
// التعداد 17/23/24/25 «مُعاد بناؤه من فرضية P05-D08 §3» (التحكيم 20-1 — قانون
// العنونة بالرقم حصراً؛ لو بدّل المالك هوية الفئات فالتعديل محصور بمحتوى هذه
// العطلة وحدها).
//
// القوانين الخمسة الملزمة (مرآة gen-text-removal-corpus.mjs حرفياً — التحكيم
// 20-3؛ كلها مفروضة برمجياً أدناه، أي خرق = رفض وخروج 1 بصفر كتابات):
// 1) الخلو من الخطوط: الحبر مستطيلات/مسارات ملوّنة حصراً — صفر <text>/<tspan>/
//    font-family. حراسة دفاعية إضافية: مسح السلاسل المركّبة النهائية (صفحات
//    وبأحبارها وصفحات الحبر المنفردة) ضدّ هذه الرموز قبل أي كتابة.
// 2) الحتمية: إحداثيات مثبتة بالكامل، لا ساعة. الاستثناء الوحيد المصرّح به
//    (التحكيم 20-4): ضوضاء فئة 24 من مولّد LCG مبدئي ثابت (بذرة مثبتة) — دالة
//    بكسل→بكسل بلا انتشار، حتمية بتّياً. كل صفحة تُبنى مرتين ويُطالب بتطابق
//    PNG بتّياً (الوسخ والنظيف معاً).
// 3) الزوج النظيف: الصفحة النظيفة = نفس الأساس بإسقاط عناصر الحبر حصراً؛ فحص
//    ذاتي إلزامي بفك الصورتين (sharp raw): الاختلاف محصور في اتحاد textRects
//    (خارجها = 0 حرفياً ∧ داخلها > 0) — نمط diffCounts في P10.
// 4) حشوة الإقليم: bbox كل إقليم = غلاف الحبر المحكم + ≥8px من كل جهة، والحشوة
//    داخل الهيكل الحاوي (داخل الفقاعة/الصندوق/اللوحة/شريحة الصبغ/إطار الفن)؛
//    مناطق الخلفية تزيد حزام الهالة الخارجية (dilate3∖dilate1 +1 = 4px) داخل
//    منطقة النقش (مرآة قانون P12).
// 5) القديم لا يُمسّ: صفر استيراد من أي سكربت/وحدة أخرى — كل البنايات معادة
//    هنا حرفياً (textLines/bubble/narrationBox من P10 · sampleEllipsePolyline/
//    arcRun/tail من P11 · dotGrid/speedLines/rectPolygon من P12، معدّلة للنطاق)
//    وعطلات gen-corpus.mjs والثلاث القائمة تبقى بتّياً كما هي.
//
// قانون تدهور فئة 24 (التحكيم 20-4 حرفياً — ملزم هنا):
//   يُرسم SVG أساس (خلفية مسطّحة + عناصر فنية بسيطة) ثم يُطبَّق التدهور على
//   الأساس قبل رسم الحبر حصراً: (أ) ضوضاء LCG مبدئي ثابت (بذرة مثبتة لكل حالة،
//   ±8 لكل قناة، مقصوصة 0..255) ثم (ب) مواريه جيبي بطور واتساع مثبتين (قيمة
//   sin بطور الحالة ×6 تُضاف بالإساوي إلى قنوات RGB — إضافتها المتساوية تضيف
//   نفس القيمة إلى إضاءة BT.601 حرفياً) ومقصوصة 0..255. الحبر يُركّب فوق الأساس
//   المتدهور بتركيب source-over على مستوى البايتات (حتمي بتّياً)، والزوج النظيف
//   = نفس الأساس المتدهور بلا حبر — الضوضاء/المواريه دالتان بكسليتان-محليتان
//   فالزوج يظل بتّياً خارج اتحاد الحبر. صفر JPEG (ترميز sharp ليس بتّياً عابرًا
//   للمنصات — 20-4). أحزمة فئة 24 موسومة degradedBand: true في المبيّن وأوسع
//   من أحزمة الفئات النظيفة (residualTol 24 مقابل 8): الضوضاء ±8 مع المواريه
//   ±6 ترفعان أرضية الفروق حتى عند المعالجة المثالية لأن مرجع «النظيف» متدهور
//   هو نفسه.
//
// قرارات تصميمية موثّقة (تُطالع في التقرير أيضاً):
//   · تسمية الملفات: حرفياً كما وردت في المهمة — cg-01.png / cg-01-clean.png
//     بواصلة شرطة (المهمة الملزمة نصّاً)، مع حقلَي page/clean منفصلين في
//     المبيّن؛ عائلة P10-P12 تستعمل .clean.png بالنقطة — الفارق مقصود هنا
//     اتباعاً لنص المهمة (يُسجَّل في التقرير).
//   · المسارات المتوقعة expectRoute: توقّعات صادقة عن المحركات الحية، مقيسة
//     تجريبياً فوق رأس 2e4e379 قبل التجميد (فئات 17/23: flat-fill على الصبغة
//     المحلية؛ فئة 24: needs-cloud — ضوضاء ±8/قناة ترفع متوسط بقايا تشيبيشيف
//     للحلقة فوق gradientResTau=4 فترفض المحركات الرفض الأمين؛ خلفية الفئة 25:
//     needs-cloud بنقش نقطي — نمط TR-07/BG-11).
//   · منطقة الخلفية في الفئة 25 تحمل النقش النقطي وخطوط السرعة معاً: بنيتها
//     الدورية في structure={screentone,pitchPx} (ثابت pitch — 20-8) واتجاه
//     الضربات في directionField (مرآة تسمية P12) — كلا الثابتين البنائيين على
//     المنطقة نفسها.
//   · خطوط السرعة مقصوصة إلى مستطيل منطقة النقش حصراً (Liang-Barsky ثم
//     stroke-linecap="butt") فلا تلمس حلقات مناطق الفقاعة/السرد إطلاقاً.
//   · مضلعات مناطق الخلفية باصطلاح rectPolygon في P12 (رؤوس بمغلق w×h)؛
//     مضلع منطقة الفقاعة = مضلع الفقاعة نفسه (مرآة P11 الذهبية)؛ مناطق النص
//     polygon=null (القناع من bbox — مرآة P10).
//
// ملاحظة استقرار (ميراث P10/P11/P12): pageSha256/cleanSha256 فوق بايتات ملفات
// PNG كما يفرض المخطط — استقرار بتّي عابر للمنصات غير مُدَّعى لترميز sharp؛
// الحتمية داخل التشغيلة مفروضة بالبناء المزدوج أعلاه.
//
// التشغيل من جذر المستودع:  node scripts/gen-cleanup-corpus.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import sharp from 'sharp';

const OUT = 'tests/fixtures/corpus/cleanup-golden';
const CASE_COUNT = 8;
const STAMP = 'P20 fixed-stamp (deterministic — no live clock)';
const REGION_PAD_MIN = 8; // قانون الحشوة: ≥8px من كل جهة
const RING_PX = 2; // حلقة عينة المحرك داخل حافة القناع (مناطق النص/الفقاعة)
const BG_HALO_PX = 4; // هالة قياس الخلفية (dilate3∖dilate1) +1 (مناطق الخلفية)
const PAGE_MARGIN_PX = 2; // هامش وجود كل الهندسة داخل الصفحة
const AA_TOL = 1; // سماحية التنعيم لمنطقة حد الفقاعة (مرآة P11)
const CLEARANCE_MIN = 8; // حزام خلوص الحبر من الحافة الداخلية لحد الفقاعة
const BORDER_GUARD_PX = 4; // حارس الحدود عند بناء قناع جوف المحرك (P11)
const MARGIN_STROKE_REACH = 2; // تقدير متحفظ لامتداد الحد (× سماكة)

// ---- أشرطة التأكيد (المخطط) ----
const FLAT_ASSERTS = { residualTol: 8, residualMaxCount: 0, outsideDiffExact: true, gradientResidualMaxFrac: null };
// فئة 24: حزام موسوم degradedBand (التحكيم 20-4) — أوسع من أحزمة الفئات النظيفة
// (24 مقابل 8): الضوضاء ±8/قناة مع المواريه ±6 ترفعان أرضية الفروق حتى عند
// المعالجة المثالية لأن مرجع «النظيف» متدهور هو نفسه.
const DEGRADED_ASSERTS = { residualTol: 24, residualMaxCount: null, outsideDiffExact: true, gradientResidualMaxFrac: null };
// رفض خلفية الفئة 25 الأمين (نمط نطاق TR-07/BG-11): بقايا تقيس بقاء الحبر.
const BG_CLOUD_ASSERTS = { residualTol: 8, residualMaxCount: null, outsideDiffExact: true, gradientResidualMaxFrac: null };

// ---- خطوط سرعة/نقش الفئة 25 ----
const SPEED_INK = '#3a3a3a';
const DOTS_TILE = '#e8e8e8';

// ═══════════════════ البنايات — معاد تنفيذها حرفياً (القانون 5: لا استيراد) ═══════════════════

/** أسطر نص أفقية — مرآة gen-text-removal-corpus.mjs حرفياً (مستطيلات #111،
 *  عرض متناوب 0.82w/0.60w، ارتفاع max(4, lineH*0.42)). */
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

/** فقاعة حوار (هيكل حاوي) — مرآة P10: قطع ناقص أبيض بحد #222 سماكة 3، النص
 *  عبر textLines عند (cx−0.7rx, cy−أسطر×14) بعرض 1.4rx. */
function bubbleText(cx, cy, rx, ry, lineCount) {
  return textLines(cx - rx * 0.7, cy - lineCount * 14, rx * 1.4, lineCount, 28);
}

/** صندوق سرد — مرآة P10: مستطيل أبيض بحد #111 سماكة 4، نص بإزاحة 25 بخط 32. */
function narrationBox(x, y, w, h, lineCount) {
  const text = textLines(x + 25, y + 25, w - 50, lineCount, 32);
  return {
    shape: `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff" stroke="#111" stroke-width="4"/>`,
    text,
    container: { kind: 'rect', x, y, w, h, stroke: 4 },
  };
}

/** صندوق تعليق — مرآة P10: تعبئة #f6efe0 بحد #555 سماكة 2. */
function captionBox(x, y, w, h, lineCount, lineH) {
  const text = textLines(x + 16, y + 22, w - 32, lineCount, lineH);
  return {
    shape: `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f6efe0" stroke="#555" stroke-width="2"/>`,
    text,
    container: { kind: 'rect', x, y, w, h, stroke: 2 },
  };
}

/** تقريب لإحداثيين عشريين — القيمة نفسها تُخزَّن في البيان وتُكتب في SVG. */
function round2(v) {
  return Math.round(v * 100) / 100;
}

/** سمة points من قائمة الرؤوس. */
function ptsAttr(poly) {
  return poly.map((p) => `${p[0]},${p[1]}`).join(' ');
}

/** نقطة داخل مضلع؟ (رمي شعاعي قياسي). */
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

/** أدنى مسافة من نقطة إلى حواف المضلع (خط المركز). */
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
 * معاينة قطع ناقص إلى مضلع كثيف لخط المركز — مرآة P11 حرفياً: قانون السهم
 * ≤0.25px مع أرضية n=72، البدء من القمة (θ=−90°) بدورات كاملة — رؤوس
 * الغرب/الشرق/القاع/القمة رؤوس صحيحة (مهم لأسنان الذيل: arcRun بالفهرس).
 */
function sampleEllipsePolyline(cx, cy, rx, ry) {
  const n = 72; // أرضية القانون — كل أنصاف الأقطار هنا ≤ 200
  const pts = [];
  for (let k = 0; k < n; k++) {
    const th = -Math.PI / 2 + (2 * Math.PI * k) / n;
    pts.push([round2(cx + rx * Math.cos(th)), round2(cy + ry * Math.sin(th))]);
  }
  return pts;
}

/** فقاعة قطع ناقص — مرآة P11: عنصر <ellipse> + المضلع الكثيف في البيان. */
function ellipseBubble(cx, cy, rx, ry, sw) {
  const polygon = sampleEllipsePolyline(cx, cy, rx, ry);
  return {
    svg: `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#ffffff" stroke="#222" stroke-width="${sw}"/>`,
    polygon,
    shape: 'ellipse',
    shapeParams: { cx, cy, rx, ry, samples: polygon.length },
  };
}

/** فقاعة مضلع صريح (ثماني أضلاع مرسوم على قطع ناقص) — قانون القائمة الواحدة
 *  (مرآة P11): نقاط SVG == مضلع البيان تماماً. */
function octagonBubble(cx, cy, rx, ry, sw) {
  const polygon = [];
  for (let k = 0; k < 8; k++) {
    const th = -Math.PI / 2 + (Math.PI / 4) * k;
    polygon.push([round2(cx + rx * Math.cos(th)), round2(cy + ry * Math.sin(th))]);
  }
  return {
    svg: `<polygon points="${ptsAttr(polygon)}" fill="#ffffff" stroke="#222" stroke-width="${sw}" stroke-linejoin="round"/>`,
    polygon,
    shape: 'polygon',
    shapeParams: { cx, cy, rx, ry, sides: 8, vertices: polygon.length },
  };
}

/** سحب سلسلة رؤوس متتالية من مضلع الفقاعة — مرآة P11 (فهارس المعاينة). */
function arcRun(polygon, k1, k2) {
  if (k1 < 0 || k2 >= polygon.length || k1 > k2) {
    throw new Error(`arcRun: الفهارس ${k1}..${k2} خارج المضلع (${polygon.length})`);
  }
  return polygon.slice(k1, k2 + 1);
}

/** ذيل الفقاعة — مرآة P11 (قانون الطبقات 11-16): مضلع أبيض بحد #222 يُرسم
 *  بعد الفقاعة، ضلعه العلوي (أسنان arcRun) يركب خط مركز الحد حرفياً. */
function tail(verts, sw) {
  const polygon = verts.map((v) => [round2(v[0]), round2(v[1])]);
  return {
    svg: `<polygon points="${ptsAttr(polygon)}" fill="#ffffff" stroke="#222" stroke-width="${sw}" stroke-linejoin="round"/>`,
    polygon,
  };
}

/** غلاف بكسلي صحيح لمستطيل كسري — مرآة P10. */
function coverOfRect(r) {
  const x0 = Math.floor(r[0]);
  const y0 = Math.floor(r[1]);
  return [x0, y0, Math.ceil(r[0] + r[2]) - x0, Math.ceil(r[1] + r[3]) - y0];
}

/** اتحاد أغلفة صحيحة → غلاف محكم. */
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

/** زوايا الصندوق (الممدّد بslack) داخل القطع الناقص كله؟ — مرآة P10. */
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

/** الصندوق (الممدّد بslack) داخل حاوي مستطيلي؟ — مرآة P10 (stroke=0 → الحاوي
 *  كله، وهذا اصطلاح شرائح الصبغ/اللوحات/إطار الفن بلا حد). */
function rectContainerContainsBox(c, box, slack) {
  const half = (c.stroke || 0) / 2;
  const ix0 = c.x + half;
  const iy0 = c.y + half;
  const ix1 = c.x + c.w - half;
  const iy1 = c.y + c.h - half;
  return (
    box[0] - slack >= ix0 && box[1] - slack >= iy0 && box[0] + box[2] + slack <= ix1 && box[1] + box[3] + slack <= iy1
  );
}

/** مضلع مستطيل باصطلاح P12 (stampPolygon: رؤوس بمغلق w×h شاملة). */
function rectPolygon(r) {
  return [[r[0], r[1]], [r[0] + r[2] - 1, r[1]], [r[0] + r[2] - 1, r[1] + r[3]], [r[0], r[1] + r[3]]];
}

/** صفحة SVG بخلفية مسطّحة أو متعددة الصبغ (شرائح صلبة بلا تدرّج). */
function pageSvg(w, h, background, bodies) {
  let fill = '';
  if (background.kind === 'flat') {
    fill = `<rect width="${w}" height="${h}" fill="${background.color}"/>`;
  } else if (background.kind === 'multi-hue') {
    // شرائح متجاورة حدودها صلبة (صفر أنصاف نغمات) — كل شريحة تعبئة مستقيمة
    const parts = [];
    if (background.layout === 'horizontal') {
      let prev = 0;
      for (let i = 0; i < background.hues.length; i++) {
        const to = i + 1 < background.hues.length ? background.cuts[i] : h;
        parts.push(`<rect x="0" y="${prev}" width="${w}" height="${to - prev}" fill="${background.hues[i]}"/>`);
        prev = to;
      }
    } else {
      let prev = 0;
      for (let i = 0; i < background.hues.length; i++) {
        const to = i + 1 < background.hues.length ? background.cuts[i] : w;
        parts.push(`<rect x="${prev}" y="0" width="${to - prev}" height="${h}" fill="${background.hues[i]}"/>`);
        prev = to;
      }
    }
    fill = parts.join('');
  } else {
    throw new Error(`gen-cleanup-corpus: نوع خلفية مجهول: ${background.kind}`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${fill}${bodies}</svg>`;
}

/** خط تجزئة لوحات أفقية (فئة 17) — هيكل يبقى في الوسخ والنظيف معاً. */
function panelDivider(w, y) {
  return `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#555" stroke-width="4"/>`;
}

/** شبكة نقط لمنطقة خلفية (فئة 25) — مرآة dotGridEls في P12 معدّلة إلى النطاق:
 *  شبكة pitch من مصدر منطقة النقش، نصف قطر dotR، نقاط داكنة على بلاطة فاتحة. */
function dotGridArea(area, pitch, dotR, fg, bg) {
  const els = [`<rect x="${area.x}" y="${area.y}" width="${area.w}" height="${area.h}" fill="${bg}"/>`];
  for (let cy = area.y; cy <= area.y + area.h; cy += pitch) {
    for (let cx = area.x; cx <= area.x + area.w; cx += pitch) {
      els.push(`<circle cx="${cx}" cy="${cy}" r="${dotR}" fill="${fg}"/>`);
    }
  }
  return els.join('');
}

/** قصّ قطعة مستقيمة إلى مستطيل (Liang-Barsky القياسي) — null إن كان الخارج كله.
 *  الصيغة الكلاسيكية p·t ≤ q لكل حدّ من حدود المستطيل الأربعة. */
function clipSegmentToRect(x1, y1, x2, y2, rect) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const edges = [
    { p: -dx, q: x1 - rect.x }, // x ≥ rect.x
    { p: dx, q: rect.x + rect.w - x1 }, // x ≤ rect.x+w
    { p: -dy, q: y1 - rect.y }, // y ≥ rect.y
    { p: dy, q: rect.y + rect.h - y1 }, // y ≤ rect.y+h
  ];
  for (const { p, q } of edges) {
    if (p === 0) {
      if (q < 0) return null; // موازٍ وخارج هذا الحد
      continue;
    }
    const r = q / p;
    if (p > 0) {
      if (r < t0) return null;
      t1 = Math.min(t1, r);
    } else {
      if (r > t1) return null;
      t0 = Math.max(t0, r);
    }
    if (t0 > t1) return null;
  }
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
}

/**
 * خطوط سرعة شعاعية مقصوصة إلى مستطيل منطقة النقش حصراً (فئة 25) — كل ضربة
 * من نقطة تقارب معلنة، مروحة spreadDeg حول اتجاه نقطة المنطقة، ثم Liang-Barsky
 * داخل rect؛ stroke-linecap="butt" فلا تمتد الضربة قيد أنملة خارج القصّة.
 */
function clippedSpeedLines(convergence, nRays, sw, spreadDeg, regionPt, rect) {
  const [cvx, cvy] = convergence;
  const [rx, ry] = regionPt;
  const baseAng = Math.atan2(ry - cvy, rx - cvx);
  const els = [];
  const rays = [];
  for (let i = 0; i < nRays; i++) {
    const t = nRays === 1 ? 0 : i / (nRays - 1);
    const ang = baseAng + (t - 0.5) * (spreadDeg * Math.PI) / 180;
    const L = 2 * (rect.w + rect.h) + Math.hypot(cvx - rect.x, cvy - rect.y);
    const x2 = cvx + Math.cos(ang) * L;
    const y2 = cvy + Math.sin(ang) * L;
    const seg = clipSegmentToRect(cvx, cvy, x2, y2, rect);
    if (seg === null) continue;
    els.push(
      `<line x1="${round2(seg[0])}" y1="${round2(seg[1])}" x2="${round2(seg[2])}" y2="${round2(seg[3])}" stroke-width="${sw}" stroke="${SPEED_INK}" stroke-linecap="butt"/>`,
    );
    rays.push({ angleDeg: round2((ang * 180) / Math.PI) });
  }
  return { svg: els.join(''), rays, convergence };
}

// ═══════════════════ تدهور فئة 24 (التحكيم 20-4 — دالاتان بكسليتان-محليتان) ═══════════════════

/** مولّد LCG مبدئي ثابت (Knuth 32-bit عبر Math.imul — ضرب صحيح 32-بت بلا فقد
 *  دقة): الرسمة = (state >>> 16) % 17 − 8 ⇒ ضوضاء في [−8, +8] لكل قناة. */
function makeLcg(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9; // بذرة صفرية غير مسموحة — ثابت بديل مثبت
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return ((state >>> 16) % 17) - 8;
  };
}

/** قصّ قناة إلى 0..255. */
function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * تطبيق التدهور على أساس مفكوك (RGBA): (أ) ضوضاء LCG بذرة ثابتة ±8/قناة
 * مقصوصة، ثم (ب) مواريه sin((x+y)/6 + phase)×amp يُضاف بالإساوي إلى قنوات RGB
 * (إضافتها المتساوية = إضافة نفس القيمة إلى إضاءة BT.601 حرفياً) ومقصوصة.
 * الترتيب (أ) ثم (ب) — كلاهما دالة بكسل→بكسل بلا انتشار (20-4).
 */
function degradeBase(rgba, width, height, seed, moirePhase, moireAmp) {
  const next = makeLcg(seed);
  const out = new Uint8Array(rgba.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const delta = Math.sin((x + y) / 6 + moirePhase) * moireAmp;
      for (let c = 0; c < 3; c++) {
        const p = (y * width + x) * 4 + c;
        const noisy = clamp255(rgba[p] + next()); // (أ) ضوضاء مقصوصة
        out[p] = clamp255(Math.round(noisy + delta)); // (ب) مواريه مقصوص
      }
      out[(y * width + x) * 4 + 3] = 255;
    }
  }
  return out;
}

/** تركيب حبر مفكوك (شفاف الخلفية) فوق أساس متدهور — source-over على مستوى
 *  البايتات (حتمي بتّياً): alpha=0 يُبقي الأساس، alpha=255 يفرض الحبر، والتنعيم
 *  بينهما — كل بكسلات التنعيم داخل أغلفة الحبر (coverOfRect) حكماً. */
function compositeInkOver(base, ink, px) {
  const out = new Uint8Array(base.length);
  for (let p = 0; p < px; p++) {
    const o = p * 4;
    const a = ink[o + 3];
    if (a === 0) {
      out[o] = base[o];
      out[o + 1] = base[o + 1];
      out[o + 2] = base[o + 2];
    } else if (a === 255) {
      out[o] = ink[o];
      out[o + 1] = ink[o + 1];
      out[o + 2] = ink[o + 2];
    } else {
      out[o] = Math.round((ink[o] * a + base[o] * (255 - a)) / 255);
      out[o + 1] = Math.round((ink[o + 1] * a + base[o + 1] * (255 - a)) / 255);
      out[o + 2] = Math.round((ink[o + 2] * a + base[o + 2] * (255 - a)) / 255);
    }
    out[o + 3] = 255;
  }
  return out;
}

// ═══════════════════ هندسة قياس الفقاعة (مرآة P11) ═══════════════════

/** مناطق قياس فقاعة واحدة: ring/interior/tail (الأولوية T > R > I). */
function computeBubbleZone(bubble, width, height) {
  const px = width * height;
  const ring = new Uint8Array(px);
  const interior = new Uint8Array(px);
  const tailZone = new Uint8Array(px);
  const polys = bubble.tailPolygon ? [bubble.polygon, bubble.tailPolygon] : [bubble.polygon];
  const hull = polygonHull(polys);
  const x0 = Math.max(0, Math.floor(hull[0]) - 1);
  const y0 = Math.max(0, Math.floor(hull[1]) - 1);
  const x1 = Math.min(width - 1, Math.ceil(hull[2]) + 1);
  const y1 = Math.min(height - 1, Math.ceil(hull[3]) + 1);
  for (let y = y0; y <= y1; y++) {
    const cy = y + 0.5;
    for (let x = x0; x <= x1; x++) {
      const cx = x + 0.5;
      const inTail = bubble.tailPolygon ? pointInPolygon(cx, cy, bubble.tailPolygon) : false;
      if (inTail) tailZone[y * width + x] = 255;
      if (!pointInPolygon(cx, cy, bubble.polygon)) continue;
      const d = polygonEdgeMinDist(cx, cy, bubble.polygon);
      if (d <= bubble.borderWidth / 2 + AA_TOL) {
        if (!inTail) ring[y * width + x] = 255;
      } else if (!inTail) {
        interior[y * width + x] = 255;
      }
    }
  }
  return { ring, interior, tail: tailZone };
}

/** الخلوص المقيس: أدنى (مسافة مركز بكسل من حواف المضلع − نصف السماكة) على
 *  بكسلات أغلفة نص الفقاعة — مرآة P11. */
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

/** فحص أمان الذهبي — مرآة P11 (قناع المحرك = المضلع مطبوعاً ثم erode 4):
 *  بكسل النص p داخل منطقة المحرك ⟺ كل مراكز صندوق 9×9 حوله داخل المضلع. */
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

/** bbox الفقاعة — مرآة P11: غلاف صحيح لمضلع الفقاعة ∪ مضلع الذيل + sw/2+1. */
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

// ═══════════════════ تعريف الحالات الثماني (إحداثيات كلها مثبتة) ═══════════════════

const CASES = [];
function defCase(c) {
  CASES.push(c);
}

/** منطقة نص: الحبر blocks، الحشوة pad، الحاوي container|null، والمسار المتوقع،
 *  وown = اسم هيكلها الحاوي في قائمة foreign (يُستثنى من فحص الخلوص). */
function textRegion(regionType, pad, container, ink, expectRoute, asserts, own = null) {
  return { family: 'text', regionType, pad, container, ink, expectRoute, asserts, own };
}
/** منطقة فقاعة: البانية primitive + الذيل tailPolygon + نصها ink. */
function bubbleRegion(regionType, primitive, tailPolygon, ink, expectRoute, asserts, own = null) {
  return { family: 'bubble', regionType, primitive, tailPolygon, ink, expectRoute, asserts, own };
}
/** منطقة خلفية: منطقة النقش area + الحبر ink + بنية structure + directionField. */
function backgroundRegion(regionType, area, pad, ink, structure, directionField, expectRoute, asserts, own = null) {
  return { family: 'background', regionType, area, pad, ink, structure, directionField, expectRoute, asserts, own };
}

/** غلاف صحيح لمضلعات ∪ ذيل + هامش pad (مرآة bubbleBBox معلّمة إلى مستطيل). */
function hullRect(polys, pad) {
  const h = polygonHull(polys);
  const x0 = Math.floor(h[0] - pad);
  const y0 = Math.floor(h[1] - pad);
  const x1 = Math.ceil(h[2] + pad);
  const y1 = Math.ceil(h[3] + pad);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// ─── CG-01 · فئة 17 · ويبتون طويل: 720×2160، ثلاثة لوحات أفقية متساوية
// (تجزئة عند 720/1440)، أربع مناطق حوار/سرد موزّعة على اللوحات الثلاث (1+2+1).
// الحاوي = الفقاعة/الصندوق/اللوحة — الحشوة داخل الهيكل الحاوي (القانون 4).
{
  const r1 = bubbleText(360, 380, 170, 110, 4);
  const b1 = { kind: 'ellipse', cx: 360, cy: 380, rx: 170, ry: 110 };
  const nb = narrationBox(90, 830, 540, 230, 5);
  const r3 = bubbleText(530, 1230, 140, 95, 3);
  const b3 = { kind: 'ellipse', cx: 530, cy: 1230, rx: 140, ry: 95 };
  const r4 = textLines(240, 1900, 240, 3, 30);
  const panel3 = { kind: 'rect', x: 4, y: 1444, w: 712, h: 712, stroke: 0 };
  defCase({
    caseId: 'CG-01', category: 17, categoryName: 'webtoon-tall',
    width: 720, height: 2160,
    background: { kind: 'flat', color: '#dcd2c2' },
    degradedBand: false,
    structure: [panelDivider(720, 720), panelDivider(720, 1440)],
    foreign: [],
    regions: [
      textRegion('dialogue', 12, b1, [r1], 'flat-fill', FLAT_ASSERTS),
      textRegion('narration', 12, nb.container, [nb.text], 'flat-fill', FLAT_ASSERTS),
      textRegion('dialogue', 12, b3, [r3], 'flat-fill', FLAT_ASSERTS),
      textRegion('narration', 12, panel3, [r4], 'flat-fill', FLAT_ASSERTS),
    ],
  });
}

// ─── CG-02 · فئة 17 · زوج B: تغيير هندسي جوهري — لوحات غير متساوية
// (تجزئة عند 560/1320 → 560/760/840) وتوزيع مختلف (2+2+1) وأنواع مختلفة
// (حوار/تعليق/سرد) — لا انعكاس صورة.
{
  const r1 = bubbleText(200, 330, 150, 100, 3);
  const b1 = { kind: 'ellipse', cx: 200, cy: 330, rx: 150, ry: 100 };
  const cap = captionBox(430, 380, 190, 100, 2, 22);
  const nb = narrationBox(110, 700, 500, 220, 4);
  const r4 = bubbleText(360, 1180, 160, 105, 4);
  const b4 = { kind: 'ellipse', cx: 360, cy: 1180, rx: 160, ry: 105 };
  const r5 = textLines(250, 1750, 260, 4, 32);
  const panel3 = { kind: 'rect', x: 4, y: 1324, w: 712, h: 832, stroke: 0 };
  defCase({
    caseId: 'CG-02', category: 17, categoryName: 'webtoon-tall',
    width: 720, height: 2160,
    background: { kind: 'flat', color: '#dcd2c2' },
    degradedBand: false,
    structure: [panelDivider(720, 560), panelDivider(720, 1320)],
    foreign: [],
    regions: [
      textRegion('dialogue', 12, b1, [r1], 'flat-fill', FLAT_ASSERTS),
      textRegion('caption', 10, cap.container, [cap.text], 'flat-fill', FLAT_ASSERTS),
      textRegion('narration', 12, nb.container, [nb.text], 'flat-fill', FLAT_ASSERTS),
      textRegion('dialogue', 12, b4, [r4], 'flat-fill', FLAT_ASSERTS),
      textRegion('narration', 12, panel3, [r5], 'flat-fill', FLAT_ASSERTS),
    ],
  });
}

// ─── CG-03 · فئة 23 · مانها ملونة: ثلاث صبغات أفقية متجاورة (حدود صلبة)،
// الحبر فوق ثلاث صبغات مختلفة (حوار فوق الأزرق والبرتقالي + سرد فوق الأخضر).
{
  const r1 = textLines(330, 180, 260, 3, 30);
  const r2 = textLines(320, 560, 280, 4, 30);
  const r3 = textLines(340, 950, 240, 3, 30);
  defCase({
    caseId: 'CG-03', category: 23, categoryName: 'colored-manga',
    width: 900, height: 1200,
    background: { kind: 'multi-hue', layout: 'horizontal', cuts: [400, 800], hues: ['#7fa8d8', '#8fd8a0', '#f0c088'] },
    degradedBand: false,
    structure: [],
    foreign: [],
    regions: [
      textRegion('dialogue', 12, { kind: 'rect', x: 4, y: 4, w: 892, h: 392, stroke: 0 }, [r1], 'flat-fill', FLAT_ASSERTS),
      textRegion('narration', 12, { kind: 'rect', x: 4, y: 404, w: 892, h: 392, stroke: 0 }, [r2], 'flat-fill', FLAT_ASSERTS),
      textRegion('dialogue', 12, { kind: 'rect', x: 4, y: 804, w: 892, h: 392, stroke: 0 }, [r3], 'flat-fill', FLAT_ASSERTS),
    ],
  });
}

// ─── CG-04 · فئة 23 · زوج B: تغيير هندسي جوهري — ثلاث صبغات رأسية (تجزئة
// عند 300/600) بألوان مختلفة، وتوزيع 1+1+2.
{
  const r1 = textLines(90, 300, 180, 3, 30);
  const r2 = textLines(390, 550, 180, 4, 30);
  const r3 = textLines(680, 400, 190, 3, 30);
  const r4 = textLines(700, 900, 170, 2, 26);
  defCase({
    caseId: 'CG-04', category: 23, categoryName: 'colored-manga',
    width: 900, height: 1200,
    background: { kind: 'multi-hue', layout: 'vertical', cuts: [300, 600], hues: ['#d8b090', '#a8c8e8', '#e8a8b8'] },
    degradedBand: false,
    structure: [],
    foreign: [],
    regions: [
      textRegion('dialogue', 12, { kind: 'rect', x: 4, y: 4, w: 292, h: 1192, stroke: 0 }, [r1], 'flat-fill', FLAT_ASSERTS),
      textRegion('narration', 12, { kind: 'rect', x: 304, y: 4, w: 292, h: 1192, stroke: 0 }, [r2], 'flat-fill', FLAT_ASSERTS),
      textRegion('dialogue', 12, { kind: 'rect', x: 604, y: 4, w: 292, h: 1192, stroke: 0 }, [r3], 'flat-fill', FLAT_ASSERTS),
      textRegion('dialogue', 12, { kind: 'rect', x: 604, y: 4, w: 292, h: 1192, stroke: 0 }, [r4], 'flat-fill', FLAT_ASSERTS),
    ],
  });
}

// ─── CG-05 · فئة 24 · مسح متدهور (التحكيم 20-4): أساس مسطّح + إطار فنّي
// بسيط، التدهور (ضوضاء LCG بذرة 20261114 ±8/قناة + مواريه sin((x+y)/6)×6)
// على الأساس قبل الحبر حصراً — الحبر يُركّب فوقه والزوج النظيف = الأساس
// المتدهور نفسه بلا حبر. ثلاث مناطق (حوار/سرد/تعليق) — الرفض الأمين needs-cloud.
{
  const frame = '<rect x="24" y="24" width="852" height="1152" fill="none" stroke="#777" stroke-width="6"/>';
  const art1 = '<line x1="70" y1="80" x2="180" y2="170" stroke="#555" stroke-width="5" stroke-linecap="round"/>';
  const art2 = '<line x1="760" y1="1060" x2="850" y2="1140" stroke="#555" stroke-width="5" stroke-linecap="round"/>';
  const r1 = textLines(300, 220, 260, 3, 30);
  const r2 = textLines(350, 580, 260, 4, 30);
  const r3 = textLines(320, 920, 240, 3, 28);
  defCase({
    caseId: 'CG-05', category: 24, categoryName: 'degraded-scan',
    width: 900, height: 1200,
    background: { kind: 'degraded', base: { kind: 'flat', color: '#e8e8e8' } },
    degradedBand: true,
    degradation: { seed: 20261114, noiseAmpPerChannel: 8, moirePhase: 0, moireAmp: 6, moireExpr: 'sin((x+y)/6)*6' },
    structure: [frame, art1, art2],
    // الأقواس الفنية هيكل غريب عن كل المناطق (الحشوة داخل إطار الفن — القانون 4)
    foreign: [
      { name: 'art-1', rect: { x: 70, y: 80, w: 110, h: 90 } },
      { name: 'art-2', rect: { x: 760, y: 1060, w: 90, h: 80 } },
    ],
    regions: [
      textRegion('dialogue', 12, { kind: 'rect', x: 30, y: 30, w: 840, h: 1140, stroke: 0 }, [r1], 'needs-cloud', DEGRADED_ASSERTS),
      textRegion('narration', 12, { kind: 'rect', x: 30, y: 30, w: 840, h: 1140, stroke: 0 }, [r2], 'needs-cloud', DEGRADED_ASSERTS),
      textRegion('caption', 12, { kind: 'rect', x: 30, y: 30, w: 840, h: 1140, stroke: 0 }, [r3], 'needs-cloud', DEGRADED_ASSERTS),
    ],
  });
}

// ─── CG-06 · فئة 24 · زوج B: تغيير هندسي جوهري — بذرة ضوضاء مختلفة
// (20261115)، طور مواريه π/3، أساس وإطار فنّي مختلفان، وأربع مناطق بدل ثلاث.
{
  const frame = '<rect x="40" y="40" width="820" height="1120" fill="none" stroke="#888" stroke-width="5"/>';
  const art1 = '<line x1="80" y1="90" x2="190" y2="160" stroke="#666" stroke-width="4" stroke-linecap="round"/>';
  const art2 = '<line x1="760" y1="1060" x2="850" y2="1140" stroke="#666" stroke-width="4" stroke-linecap="round"/>';
  const art3 = '<line x1="120" y1="1090" x2="230" y2="1150" stroke="#666" stroke-width="4" stroke-linecap="round"/>';
  const r1 = textLines(280, 260, 250, 4, 30);
  const r2 = textLines(360, 620, 260, 3, 32);
  const r3 = textLines(300, 900, 230, 3, 28);
  const r4 = textLines(560, 1020, 180, 2, 24);
  defCase({
    caseId: 'CG-06', category: 24, categoryName: 'degraded-scan',
    width: 900, height: 1200,
    background: { kind: 'degraded', base: { kind: 'flat', color: '#f0ede6' } },
    degradedBand: true,
    degradation: { seed: 20261115, noiseAmpPerChannel: 8, moirePhase: Math.PI / 3, moireAmp: 6, moireExpr: 'sin((x+y)/6+PI/3)*6' },
    structure: [frame, art1, art2, art3],
    foreign: [
      { name: 'art-1', rect: { x: 80, y: 90, w: 110, h: 70 } },
      { name: 'art-2', rect: { x: 760, y: 1060, w: 90, h: 80 } },
      { name: 'art-3', rect: { x: 120, y: 1090, w: 110, h: 60 } },
    ],
    regions: [
      textRegion('dialogue', 12, { kind: 'rect', x: 45, y: 45, w: 810, h: 1110, stroke: 0 }, [r1], 'needs-cloud', DEGRADED_ASSERTS),
      textRegion('narration', 12, { kind: 'rect', x: 45, y: 45, w: 810, h: 1110, stroke: 0 }, [r2], 'needs-cloud', DEGRADED_ASSERTS),
      textRegion('dialogue', 12, { kind: 'rect', x: 45, y: 45, w: 810, h: 1110, stroke: 0 }, [r3], 'needs-cloud', DEGRADED_ASSERTS),
      textRegion('caption', 12, { kind: 'rect', x: 45, y: 45, w: 810, h: 1110, stroke: 0 }, [r4], 'needs-cloud', DEGRADED_ASSERTS),
    ],
  });
}

// ─── CG-07 · فئة 25 · مركّبة: ثلاث مناطق من ثلاث عائلات محركات في صفحة
// واحدة — صندوق سرد (نص) + فقاعة حوار محدّدة بذيل (فقاعة) + منطقة خلفية
// بنقش نقطي pitch=8 تعبرها خطوط سرعة شعاعية (خلفية). ترتيب المناطق في المبيّن
// = ترتيب السلسلة (نص ← فقاعة ← خلفية — التحكيم 20-7).
{
  const nb = narrationBox(100, 100, 380, 200, 5);
  const bub = ellipseBubble(620, 430, 160, 105, 3);
  const run = arcRun(bub.polygon, 34, 39); // أسنان القاع (θ≈80..105°) على خط المركز
  const t = tail([...run, [600, 595]], 3);
  const bt = bubbleText(620, 430, 160, 105, 3);
  const dots = { x: 140, y: 830, w: 620, h: 320 };
  const sl = clippedSpeedLines([450, 1500], 24, 2.8, 40, [450, 985], dots);
  const bgInk = textLines(450, 985, 220, 3, 26);
  // هُلليّات غريبة (حلقة كل منطقة تنقع في خلفية حاويها، لا في هيكل جار)
  const bubbleHull = hullRect([bub.polygon, t.polygon], 3);
  defCase({
    caseId: 'CG-07', category: 25, categoryName: 'composite-page',
    width: 900, height: 1200,
    background: { kind: 'flat', color: '#e8e8e8' },
    degradedBand: false,
    structure: [nb.shape, bub.svg, t.svg, dotGridArea(dots, 8, 1.6, '#3a3a3a', DOTS_TILE), sl.svg],
    foreign: [
      { name: 'narration-box', rect: { x: 100, y: 100, w: 380, h: 200 } },
      { name: 'bubble', rect: bubbleHull },
      { name: 'dots-area', rect: dots },
    ],
    regions: [
      textRegion('narration', 12, nb.container, [nb.text], 'flat-fill', FLAT_ASSERTS, 'narration-box'),
      bubbleRegion('dialogue', bub, t.polygon, [bt], 'flat-fill', FLAT_ASSERTS, 'bubble'),
      backgroundRegion(
        'sfx', dots, 12, [bgInk],
        { kind: 'screentone', pitchPx: 8 },
        { convergence: sl.convergence, strokeAnglesDeg: sl.rays.map((r) => r.angleDeg), samplePoints: [[450, 985]] },
        'needs-cloud', BG_CLOUD_ASSERTS, 'dots-area',
      ),
    ],
  });
}

// ─── CG-08 · فئة 25 · زوج B: تغيير هندسي جوهري — فقاعة ثمانية الأضلاع
// (مضلع صريح بدل القطع الناقص) بذيل مختلف، صندوق سرد أعلى اليمين، الرابعة
// النصية الجائزة (حوار مباشر على القاعدة)، ونقش pitch=10 بخطوط سرعة من اليسار.
{
  const nb = narrationBox(500, 90, 330, 190, 4);
  const bub = octagonBubble(250, 660, 170, 115, 3);
  const run = [bub.polygon[3], bub.polygon[4]]; // الضلع السفلي (θ=45°..90°) على خط المركز
  const t = tail([...run, [230, 845]], 3);
  const bt = textLines(190, 610, 200, 3, 28);
  const d4 = textLines(590, 560, 230, 3, 30);
  const dots = { x: 120, y: 860, w: 660, h: 300 };
  const sl = clippedSpeedLines([-80, 1010], 20, 2.8, 36, [450, 1010], dots);
  const bgInk = textLines(450, 1010, 220, 3, 26);
  const bubbleHull = hullRect([bub.polygon, t.polygon], 3);
  defCase({
    caseId: 'CG-08', category: 25, categoryName: 'composite-page',
    width: 900, height: 1200,
    background: { kind: 'flat', color: '#dcd2c2' },
    degradedBand: false,
    structure: [nb.shape, bub.svg, t.svg, dotGridArea(dots, 10, 2.0, '#3a3a3a', DOTS_TILE), sl.svg],
    foreign: [
      { name: 'narration-box', rect: { x: 500, y: 90, w: 330, h: 190 } },
      { name: 'bubble', rect: bubbleHull },
      { name: 'dots-area', rect: dots },
    ],
    regions: [
      textRegion('narration', 12, nb.container, [nb.text], 'flat-fill', FLAT_ASSERTS, 'narration-box'),
      textRegion('dialogue', 12, null, [d4], 'flat-fill', FLAT_ASSERTS, null),
      bubbleRegion('dialogue', bub, t.polygon, [bt], 'flat-fill', FLAT_ASSERTS, 'bubble'),
      backgroundRegion(
        'sfx', dots, 12, [bgInk],
        { kind: 'screentone', pitchPx: 10 },
        { convergence: sl.convergence, strokeAnglesDeg: sl.rays.map((r) => r.angleDeg), samplePoints: [[450, 1010]] },
        'needs-cloud', BG_CLOUD_ASSERTS, 'dots-area',
      ),
    ],
  });
}

// ═══════════════════ البناء + الفحوص الهيكلية ═══════════════════

/** تقاطع مستطيلين؟ */
function rectsOverlap(a, b) {
  return a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
}

async function buildCase(def, check) {
  const structureSvg = def.structure.join('');
  const inkSvg = def.regions.map((r) => r.ink.map((p) => p.svg).join('')).join('');

  // بيانات كل منطقة (غلاف/حشوة/مضلع/حقول العائلة) قبل أي رسم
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
    if (r.family === 'bubble') {
      // ── منطقة فقاعة: مرآة بطارية P11 كاملة ──
      const borderWidth = 3;
      const bubble = {
        polygon: r.primitive.polygon,
        borderWidth,
        borderColor: '#222',
        tailPolygon: r.tailPolygon,
        shape: r.primitive.shape,
        shapeParams: r.primitive.shapeParams,
      };
      check(bubble.polygon.length >= 3, `${regionId}: مضلع الفقاعة < 3 رؤوس`);
      const zone = computeBubbleZone(bubble, def.width, def.height);
      let ringPx = 0;
      let interiorPx = 0;
      let tailPx = 0;
      for (let p = 0; p < zone.ring.length; p++) {
        if (zone.ring[p] === 255) ringPx++;
        if (zone.interior[p] === 255) interiorPx++;
        if (zone.tail[p] === 255) tailPx++;
      }
      check(ringPx > 0, `${regionId}: منطقة الحلقة المقيسة فارغة`);
      check(interiorPx > 0, `${regionId}: منطقة الجوف المقيسة فارغة`);
      check(tailPx > 0, `${regionId}: منطقة الذيل المقيسة فارغة`);
      // (i) قانون الطبقات 11-16: textRects ∩ (R_b ∪ T_b) = ∅
      for (const tr of textRects) {
        for (let y = tr[1]; y < tr[1] + tr[3]; y++) {
          for (let x = tr[0]; x < tr[0] + tr[2]; x++) {
            const p = y * def.width + x;
            check(zone.ring[p] !== 255, `${regionId}: بكسل نص (${x},${y}) داخل الحلقة — 11-16 مكسور`);
            check(zone.tail[p] !== 255, `${regionId}: بكسل نص (${x},${y}) داخل الذيل — 11-16 مكسور`);
          }
        }
      }
      // (ii) حزام الخلوص المقيس ≥ 8
      const inkClearancePx = inkClearanceOf(bubble.polygon, bubble.borderWidth, textRects);
      check(inkClearancePx >= CLEARANCE_MIN, `${regionId}: الخلوص المقيس ${inkClearancePx.toFixed(2)} < ${CLEARANCE_MIN}`);
      // (iii) فحص أمان الذهبي (قناع المحرك erode 4)
      const safe = engineZoneSafe(bubble.polygon, textRects);
      check(safe.ok, `${regionId}: بكسل نص (${safe.x},${safe.y}) خارج منطقة المحرك (erode ${BORDER_GUARD_PX})`);
      // (iv) bbox الفقاعة داخل الصفحة بهامش (امتداد الحد متحفظاً)
      const bb = bubbleBBox(bubble);
      const reach = MARGIN_STROKE_REACH * bubble.borderWidth + 1;
      const polys = bubble.tailPolygon ? [bubble.polygon, bubble.tailPolygon] : [bubble.polygon];
      const hull = polygonHull(polys);
      check(
        hull[0] - reach >= PAGE_MARGIN_PX && hull[1] - reach >= PAGE_MARGIN_PX &&
          hull[2] + reach <= def.width - PAGE_MARGIN_PX && hull[3] + reach <= def.height - PAGE_MARGIN_PX,
        `${regionId}: هندسة الفقاعة تلامس حافة الصفحة (هامش ${PAGE_MARGIN_PX}px مكسور)`,
      );
      check(
        bb[0] >= 0 && bb[1] >= 0 && bb[0] + bb[2] <= def.width && bb[1] + bb[3] <= def.height,
        `${regionId}: bbox الفقاعة [${bb.join(',')}] خارج الصفحة`,
      );
      return {
        regionId, family: r.family, regionType: r.regionType, pad: null, own: r.own,
        bbox: bb, polygon: bubble.polygon, locked: false, textRects,
        expectRoute: r.expectRoute, asserts: r.asserts,
        bubblePolygon: bubble.polygon, tailPolygon: bubble.tailPolygon,
        borderWidth, borderColor: '#222',
        interiorKind: 'flat-white', interiorParams: { color: '#ffffff' },
        shape: bubble.shape, shapeParams: bubble.shapeParams,
        inkClearancePx: round2(inkClearancePx),
        structure: null,
      };
    }
    // ── منطقة نص أو خلفية: bbox = غلاف الحبر المحكم + الحشوة ──
    const cover = unionCover(textRects);
    let pad;
    let bbox;
    if (r.family === 'background') {
      // قفل الطور (مرآة lockPad في P12): حشوة مستقلة لكل جهة في [8, 8+pitch]
      // بحيث تقع أعمدة/صفوف النقش على ≈2px خارج كل حافة — حلقة القياس الخارجية
      // (dilate3∖dilate1) ترى النقش في الجهات الأربعة حتماً فيرفض المحرك الرفض
      // الأمين ring-pattern؛ بدون القفل قد تسقط الحلقة كلها بين صفين (قيست
      // فعلاً في CG-08: rf≈0 ⇒ flat-fill فوق النقش — الانحراف صُحّح هنا).
      const pitch = r.structure.pitchPx;
      const lockAxis = (base, sign, target) => {
        let best = REGION_PAD_MIN;
        let bestErr = Infinity;
        for (let p = REGION_PAD_MIN; p <= REGION_PAD_MIN + pitch; p++) {
          const edge = sign < 0 ? base - p : base + p;
          const off = ((edge - target) % pitch + pitch) % pitch;
          const err = Math.min(off, pitch - off);
          if (err < bestErr) {
            bestErr = err;
            best = p;
          }
        }
        return { pad: best, err: bestErr };
      };
      // عمود/صف نقش عند حافة−2 (جهات الطرح) وعند آخر بكسل+2 (جهات الجمع)
      const lockL = lockAxis(cover[0], -1, r.area.x + 2);
      const lockT = lockAxis(cover[1], -1, r.area.y + 2);
      const lockR = lockAxis(cover[0] + cover[2], 1, r.area.x - 1);
      const lockB = lockAxis(cover[1] + cover[3], 1, r.area.y - 1);
      pad = null;
      bbox = [cover[0] - lockL.pad, cover[1] - lockT.pad, cover[2] + lockL.pad + lockR.pad, cover[3] + lockT.pad + lockB.pad];
      r.phaseLock = {
        pitch,
        d0: 2,
        leftOff: lockL.err,
        topOff: lockT.err,
        rightOff: lockR.err,
        bottomOff: lockB.err,
        pads: { left: lockL.pad, top: lockT.pad, right: lockR.pad, bottom: lockB.pad },
      };
    } else {
      pad = r.pad;
      check(pad >= REGION_PAD_MIN, `${regionId}: الحشوة ${pad} < ${REGION_PAD_MIN}`);
      bbox = [cover[0] - pad, cover[1] - pad, cover[2] + 2 * pad, cover[3] + 2 * pad];
    }
    check(
      bbox[0] <= cover[0] - REGION_PAD_MIN && bbox[1] <= cover[1] - REGION_PAD_MIN &&
        bbox[0] + bbox[2] >= cover[0] + cover[2] + REGION_PAD_MIN && bbox[1] + bbox[3] >= cover[1] + cover[3] + REGION_PAD_MIN,
      `${regionId}: bbox لا يحقق حشوة ≥${REGION_PAD_MIN}px حول غلاف الحبر`,
    );
    check(
      bbox[0] >= RING_PX && bbox[1] >= RING_PX && bbox[0] + bbox[2] <= def.width - RING_PX && bbox[1] + bbox[3] <= def.height - RING_PX,
      `${regionId}: bbox [${bbox.join(',')}] يلامس حافة الصفحة (حلقة ${RING_PX}px خارجها)`,
    );
    if (r.family === 'text') {
      // الاحتواء في الهيكل الحاوي (بحلقة 2px) — حلقة العينة تنقع في خلفية الحاوي
      if (r.container && r.container.kind === 'ellipse') {
        check(ellipseContainsBox(r.container, bbox, RING_PX), `${regionId}: bbox+حلقة يخرج عن القطع الناقص الحاوي`);
      } else if (r.container && r.container.kind === 'rect') {
        check(rectContainerContainsBox(r.container, bbox, RING_PX), `${regionId}: bbox+حلقة يخرج عن الصندوق الحاوي`);
      }
      return {
        regionId, family: r.family, regionType: r.regionType, pad, own: r.own,
        bbox, polygon: null, locked: false, textRects,
        expectRoute: r.expectRoute, asserts: r.asserts, structure: null,
      };
    }
    // منطقة خلفية: هالة القياس الخارجية (dilate3∖dilate1 +1) داخل منطقة النقش
    check(
      bbox[0] - BG_HALO_PX >= r.area.x && bbox[1] - BG_HALO_PX >= r.area.y &&
        bbox[0] + bbox[2] + BG_HALO_PX <= r.area.x + r.area.w && bbox[1] + bbox[3] + BG_HALO_PX <= r.area.y + r.area.h,
      `${regionId}: bbox+هالة ${BG_HALO_PX}px يخرج عن منطقة النقش`,
    );
    // حقل الاتجاه سليم: عدد الضربات ≥ 8 وإلا فالقصّة التائية أكلت المروحة
    check(
      r.directionField && r.directionField.strokeAnglesDeg.length >= 8,
      `${regionId}: خطوط السرعة ${r.directionField ? r.directionField.strokeAnglesDeg.length : 0} < 8 — directionField مكسور`,
    );
    return {
      regionId, family: r.family, regionType: r.regionType, pad, own: r.own,
      bbox, polygon: rectPolygon(bbox), locked: false, textRects,
      expectRoute: r.expectRoute, asserts: r.asserts,
      structure: r.structure, directionField: r.directionField,
      phaseLock: r.phaseLock,
    };
  });

  // استقلالية الأقاليم: عدم تراكب bbox (بما فيها bbox الفقاعة البنائي)
  for (let i = 0; i < regions.length; i++) {
    for (let j = i + 1; j < regions.length; j++) {
      check(!rectsOverlap(regions[i].bbox, regions[j].bbox), `${def.caseId}: تراكب bbox بين ${regions[i].regionId} و${regions[j].regionId}`);
    }
  }

  // خلوص الحلقة عن كل هيكل غريب: bbox+حلقة لا يقاطع أي هيكل في قائمة foreign
  // (صندوق سرد جار / فقاعة / منطقة نقش / قوس فنّي) عدا هيكل المنطقة نفسها
  // (own) — فحطة العينة تنقع في خلفية الحاوي لا في حدّ جار.
  for (const reg of regions) {
    const withRing = [reg.bbox[0] - RING_PX, reg.bbox[1] - RING_PX, reg.bbox[2] + 2 * RING_PX, reg.bbox[3] + 2 * RING_PX];
    for (const f of def.foreign || []) {
      if (reg.own === f.name) continue; // هيكلها الحاوي — محفوظ بقانون الاحتواء
      const fr = [f.rect.x, f.rect.y, f.rect.w, f.rect.h];
      check(!rectsOverlap(withRing, fr), `${reg.regionId}: bbox+حلقة يقاطع هيكل ${f.name}`);
    }
  }

  // تركيب السلاسل (SVG) أو خط التدهور (فئة 24) — النظيف = الأساس بإسقاط الحبر
  let dirtyPng1;
  let cleanPng1;
  let dirtyPng2;
  let cleanPng2;
  const build = async () => {
    if (!def.degradation) {
      const dirtySvg = pageSvg(def.width, def.height, def.background, structureSvg + inkSvg);
      const cleanSvg = pageSvg(def.width, def.height, def.background, structureSvg);
      const dirty = await sharp(Buffer.from(dirtySvg)).png().toBuffer();
      const clean = await sharp(Buffer.from(cleanSvg)).png().toBuffer();
      return { dirty, clean };
    }
    // فئة 24 (التحكيم 20-4): الأساس يُرسم ثم يُتدهر ثم يُركّب الحبر فوقه
    const baseSvg = pageSvg(def.width, def.height, def.background.base, structureSvg);
    const basePng = await sharp(Buffer.from(baseSvg)).png().toBuffer();
    const baseDec = await decodeRgba(basePng);
    const degraded = degradeBase(
      baseDec.rgba, def.width, def.height,
      def.degradation.seed, def.degradation.moirePhase, def.degradation.moireAmp,
    );
    const clean = await encodeRgba(degraded, def.width, def.height);
    const inkPng = await sharp(Buffer.from(pageSvgTransparent(def.width, def.height, inkSvg))).png().toBuffer();
    const inkDec = await decodeRgba(inkPng);
    const dirtyRgba = compositeInkOver(degraded, inkDec.rgba, def.width * def.height);
    const dirty = await encodeRgba(dirtyRgba, def.width, def.height);
    return { dirty, clean };
  };
  const first = await build();
  const second = await build();
  dirtyPng1 = first.dirty;
  cleanPng1 = first.clean;
  dirtyPng2 = second.dirty;
  cleanPng2 = second.clean;
  check(dirtyPng1.byteLength > 0 && cleanPng1.byteLength > 0, `${def.caseId}: ملف PNG فارغ`);
  check(dirtyPng1.equals(dirtyPng2), `${def.caseId}: رسم الوسخ غير حتمي بين البناءين`);
  check(cleanPng1.equals(cleanPng2), `${def.caseId}: رسم النظيف غير حتمي بين البناءين`);
  return { def, structureSvg, inkSvg, dirty: dirtyPng1, clean: cleanPng1, regions };
}

/** صفحة SVG شفافة الخلفية (لحبر فئة 24 المركّب فوق الأساس المتدهور). */
function pageSvgTransparent(w, h, bodies) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${bodies}</svg>`;
}

// ═══════════════════ فك/ترميز + فحص الزوج النظيف ═══════════════════

async function decodeRgba(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) throw new Error(`gen-cleanup-corpus: القنوات ${info.channels} ≠ 4`);
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

async function encodeRgba(rgba, width, height) {
  return sharp(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.length), {
    raw: { width, height, channels: 4 },
  }).png().toBuffer();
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

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// ═══════════════════ المولّد الرئيسي ═══════════════════

async function main() {
  const violations = [];
  const check = (cond, msg) => {
    if (!cond) violations.push(msg);
  };

  // حرّاس الترتيب/العدد/الأعداد الدنيا (المهمة الملزمة)
  check(CASES.length === CASE_COUNT, `عدد الحالات ${CASES.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASES.length; i++) {
    check(CASES[i].caseId === `CG-${String(i + 1).padStart(2, '0')}`, `ترتيب الحالات انحرف عند ${i}: ${CASES[i].caseId}`);
  }
  const MIN_PER_CASE = { 'CG-01': 4, 'CG-02': 4, 'CG-03': 3, 'CG-04': 3, 'CG-05': 3, 'CG-06': 3, 'CG-07': 3, 'CG-08': 3 };
  const FAMILY25 = { 'CG-07': ['text', 'bubble', 'background'], 'CG-08': ['text', 'text', 'bubble', 'background'] };
  for (const def of CASES) {
    check(def.regions.length >= MIN_PER_CASE[def.caseId], `${def.caseId}: عدد المناطق ${def.regions.length} < الحد الأدنى ${MIN_PER_CASE[def.caseId]}`);
    if (FAMILY25[def.caseId]) {
      const got = def.regions.map((r) => r.family).join(',');
      check(got === FAMILY25[def.caseId].join(','), `${def.caseId}: عائلات المناطق ${got} ≠ المطلوب ${FAMILY25[def.caseId].join(',')} (واحدة لكل عائلة + رابعة نصية جائزة)`);
    }
    check(def.degradedBand === (def.category === 24), `${def.caseId}: degradedBand=${def.degradedBand} ≠ ${def.category === 24} (فئة 24 حصراً — 20-4)`);
  }
  const totalRegions = CASES.reduce((n, c) => n + c.regions.length, 0);
  check(totalRegions >= 20, `المجموع الكلي ${totalRegions} < 20`);

  const built = [];
  for (const def of CASES) built.push(await buildCase(def, check));
  if (violations.length > 0) {
    console.error(`gen-cleanup-corpus: رفض — ${violations.length} خرق (لا كتب أي ملف):`);
    for (const v of violations) console.error(`  ✗ ${v}`);
    process.exit(1);
  }

  // الفحص البكسلي: الأبعاد + قانون الزوج النظيف لكل حالة
  const manifestCases = [];
  const rendered = [];
  const rows = [];
  for (const bt of built) {
    const def = bt.def;
    const md = await decodeRgba(bt.dirty);
    const mc = await decodeRgba(bt.clean);
    check(md.width === def.width && md.height === def.height, `${def.caseId}: أبعاد الوسخ ${md.width}×${md.height} ≠ ${def.width}×${def.height}`);
    check(mc.width === def.width && mc.height === def.height, `${def.caseId}: أبعاد النظيف ${mc.width}×${mc.height} ≠ ${def.width}×${def.height}`);
    const allTextRects = bt.regions.flatMap((r) => r.textRects);
    const mask = buildRectMask(def.width, def.height, allTextRects);
    const { inside, outside } = diffCounts(md.rgba, mc.rgba, mask);
    check(outside === 0, `${def.caseId}: ${outside} بكسل مختلف خارج اتحاد textRects — قانون الزوج النظيف مكسور`);
    check(inside > 0, `${def.caseId}: الصفحتان متطابقتان تماماً — الحبر غائب (حالة مكسورة)`);

    // قانون الخلو من الخطوط (حراسة دفاعية على كل السلاسل المركّبة)
    const svgs = def.degradation
      ? [pageSvg(def.width, def.height, def.background.base, bt.structureSvg), pageSvgTransparent(def.width, def.height, bt.inkSvg)]
      : [pageSvg(def.width, def.height, def.background, bt.structureSvg + bt.inkSvg)];
    for (const s of svgs) {
      check(!/<text[\s>]|<tspan[\s>]|font-family|<textPath[\s>]/.test(s), `${def.caseId}: عنصر خطوط في SVG — القانون 1 مكسور`);
    }

    const page = `${def.caseId.toLowerCase()}.png`;
    const clean = `${def.caseId.toLowerCase()}-clean.png`;
    manifestCases.push({
      caseId: def.caseId,
      category: def.category,
      categoryName: def.categoryName,
      page,
      clean,
      width: def.width,
      height: def.height,
      pageSha256: sha256(bt.dirty),
      cleanSha256: sha256(bt.clean),
      background: def.background,
      degradedBand: def.degradedBand,
      ...(def.degradation ? { degradation: def.degradation } : {}),
      regions: bt.regions.map((r) => ({
        regionId: r.regionId,
        family: r.family,
        regionType: r.regionType,
        bbox: r.bbox,
        polygon: r.polygon,
        locked: r.locked,
        textRects: r.textRects,
        expectRoute: r.expectRoute,
        asserts: r.asserts,
        ...(r.bubblePolygon
          ? {
              bubblePolygon: r.bubblePolygon,
              tailPolygon: r.tailPolygon,
              borderWidth: r.borderWidth,
              borderColor: r.borderColor,
              interiorKind: r.interiorKind,
              interiorParams: r.interiorParams,
              shape: r.shape,
              shapeParams: r.shapeParams,
              inkClearancePx: r.inkClearancePx,
            }
          : {}),
        ...(r.structure
          ? { structure: r.structure, directionField: r.directionField, phaseLock: r.phaseLock }
          : { structure: null }),
      })),
    });
    rendered.push({ page, clean, dirty: bt.dirty, cleanPng: bt.clean });
    rows.push({
      caseId: def.caseId,
      category: def.category,
      dirtyBytes: bt.dirty.byteLength,
      cleanBytes: bt.clean.byteLength,
      dims: `${def.width}x${def.height}`,
      diffOutside: outside,
      diffInside: inside,
      regions: bt.regions.length,
      families: bt.regions.map((r) => r.family).join(','),
      routes: bt.regions.map((r) => r.expectRoute).join(','),
      pageSha256: sha256(bt.dirty),
    });
  }

  if (violations.length > 0) {
    console.error(`gen-cleanup-corpus: رفض — ${violations.length} خرق (لا كتب أي ملف):`);
    for (const v of violations) console.error(`  ✗ ${v}`);
    process.exit(1);
  }

  // ---- كل الفحوص خضراء → الكتابة (لا كتابة جزئية أبداً) ----
  mkdirSync(OUT, { recursive: true });
  for (const r of rendered) {
    writeFileSync(join(OUT, r.page), r.dirty);
    writeFileSync(join(OUT, r.clean), r.cleanPng);
  }
  const manifest = {
    version: 1,
    generatedAt: STAMP,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    caseCount: CASE_COUNT,
    regionCount: totalRegions,
    cases: manifestCases,
  };
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  // ---- تحقق ما بعد الكتابة: البايتات على القرص = البصمات المختومة ----
  for (const c of manifestCases) {
    const onDisk = readFileSync(join(OUT, c.page));
    const onDiskClean = readFileSync(join(OUT, c.clean));
    if (sha256(onDisk) !== c.pageSha256 || onDisk.byteLength === 0) {
      console.error(`gen-cleanup-corpus: بصمة الوسخ على القرص تخالف البيان عند ${c.caseId}`);
      process.exit(1);
    }
    if (sha256(onDiskClean) !== c.cleanSha256 || onDiskClean.byteLength === 0) {
      console.error(`gen-cleanup-corpus: بصمة النظيف على القرص تخالف البيان عند ${c.caseId}`);
      process.exit(1);
    }
  }

  // ---- التقرير ----
  console.log(`gen-cleanup-corpus: ${CASE_COUNT} حالات / ${totalRegions} منطقة ✓ (كل الفحوص الذاتية خضراء)`);
  console.log('caseId | cat | dims       | dirtyBytes | cleanBytes | diffOut | diffIn | regions | families             | routes');
  for (const r of rows) {
    console.log(
      `${r.caseId} | ${String(r.category).padStart(3)} | ${r.dims.padEnd(10)} | ${String(r.dirtyBytes).padStart(10)} | ${String(r.cleanBytes).padStart(10)} | ${String(r.diffOutside).padStart(7)} | ${String(r.diffInside).padStart(6)} | ${String(r.regions).padStart(7)} | ${r.families.padEnd(20)} | ${r.routes}`,
    );
  }
  const totalBytes = rows.reduce((s, r) => s + r.dirtyBytes + r.cleanBytes, 0);
  const routeCensus = {};
  for (const r of rows) for (const t of r.routes.split(',')) routeCensus[t] = (routeCensus[t] ?? 0) + 1;
  console.log(`المجموع: ${CASE_COUNT * 2} PNG + manifest.json = ${(totalBytes / 1024).toFixed(1)}KiB · sharp ${sharp.versions.sharp} · vips ${sharp.versions.vips}`);
  console.log(`تعداد المسارات: ${JSON.stringify(routeCensus)}`);
  console.log('sha256 (dirty):');
  for (const r of rows) console.log(`  ${r.caseId}  ${r.pageSha256}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
