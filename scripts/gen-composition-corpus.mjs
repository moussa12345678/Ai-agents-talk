#!/usr/bin/env node
// gen-composition-corpus.mjs — STAGE 05 · PHASE 13 · FR-T5-009 (صف 15: Image compositing sound)
// ============================================================================
// مولّد مجموعة التركيب غير الإتلافي (FR-T5-009) — 16 حالة CP-01..CP-16 تغطي
// بوابات المحرك المجمدة (17 كود رفض، 11 منها بحالة واحدة لكل كود + 6 نداءات
// قبول عبر 5 حالات؛ CP-15 نداءان فوق صفحة واحدة توثّق supersede عند (page,role)).
//
// القوانين الموروثة (مرآة gen-background-restoration-corpus.mjs / gen-bubble-cleanup-corpus.mjs):
//  (1) الحتمية المطلقة — لا RNG ولا ساعة؛ كل صورة تُبنى مرتين بتطابق بتّي
//      وإلا رفضنا الكتابة وخروجنا 1 (process.exit(1) بلا كتابة جزئية — كل
//      المخرجات تُجمَّع في الذاكرة ولا تُكتب إلا بعد خروج جميع الحرّاس).
//  (2) الصور: مصفوفات RGBA خام مبنية يدوياً (انحراف موثّق عن مرآة P12 التي
//      استعملت SVG — هنا أدق وأسهل): خلفية مسطحة بلونين متمايزين داخل/خارج
//      النطاق (IN/OUT) والتغيير = لون ثالث (CHG) داخل النطاق حصراً؛ ثم ترميز
//      PNG عبر sharp وختم sha256 فوق ملف PNG للبيان (مرآة P12).
//  (3) القديم لا يُمسّ ولا يُستورد — رياضيات الحرّاس منقولة حرفياً:
//      اصطلاح stampPolygon (src/main/services/editor/maskOps.ts:91 — مراكز
//      نصف-صحيحة yc=y+0.5، نطاق رأسي نصف-مفتوح [ymin,ymax)، Math.round شامل
//      على الفترات، مضلع <3 رؤوس لا عملية) و stampRect (بكسلات [x,x+w)×[y,y+h))
//      واتحاد النطاق = polygon ∪ bbox ∪ ثنينة قناع النسخة ≥128 بلا أي تمدد
//      (guardPx=0 من عقد التركيب المجمد — COMPOSITION_BOUNDS)؛ والفرق بتّي
//      4 قنوات شامل alpha.
//  (4) الحرّاس الذاتية: (أ) لكل قبول — العدّ التحليلي للتغيير (من الشكل
//      المرسوم) يطابق إعادة العد من الصورتين المفكوكتين وoutsidePx=0 حرفياً
//      ضد نطاق الحالة المحسوب بمرايا المولّد نفسها؛ (ب) لكل رفض — التغيير
//      موجود فعلاً (ليس حالة فراغ تخطئ البوابة بالصدفة): إعادة عدّ الفرق > 0
//      للمرشحين القابلة للفك، وبالنسبة لCP-06: الأبعاد 319×240 حرفياً،
//      وبالنسبة لCP-13: sharp يفشل في فك المبتور وجوباً.
//  (5) تعداد المسارات بحرّاس عدّ — 16 حالة / 17 نداءً: 6 accept + 11 refuse
//      (كود واحد لكل حالة رفض)؛ خرق أي عدّ = خروج 1 بلا كتابة.
//
// قرارات تصميمية موثّقة (فوق المواصفة حيث اضطرت — تُقرأ في تقرير التسليم):
//  - ANCHOR_STALE ضد INPUT_EVOLVED: باب ANCHOR يُقرأ بمرآة عائلة P10-P12
//    (مرساة الصفحة/المصنوع)، وباب INPUT_EVOLVED = inputHash المصنوع ≠
//    pages.hash الحالية؛ CP-12 تُبنى بجعل inputHash المصنوع (وسجل المهمة
//    image_hash) تساوي قيمة متجاوزة ثابتة ≠ بصمة الصفحة — فلا يشتعل إلا
//    INPUT_EVOLVED تحت أي قراءة معقولة للبابين.
//  - CP-08: لقطة الإرسال (request.zone) أصلية، وصف المنطقة في القاعدة حُرّك
//    +7px قبل القبول (إشارة regionRowShiftPx في البيان) — «إعادة القراءة»
//    وقت القبول هي التي تحمل المضلع بعد نقله؛ الاختلاف يلتقطه
//    REGION_CHANGED_AT_ACCEPT من أي اتجاه.
//  - CP-13: المرشح PNG سليم ثم يُبتر عند منتصف طوله (بايتات مبتورة فعلاً)
//    وبصمة البيان = بصمة البتور نفسه (الملف على القرص هو المبتور) — فلا
//    يشتعل CANDIDATE_TAMPERED بل COMPOSITION_DECODE_FAILED.
//  - CP-14: الملف سليم تماماً؛ التحوير في صف القاعدة (sha256 المصنوع) —
//    يُطبَّقه مولّد الذهب بإشارة candidateShaTampered (قلب أول خانة سداسية).
//  - قناع النسخة (CP-03) من نوع kind='clean' (اتحاد MaskDocumentKind المجمد
//    لا يحوي 'copy') ويُرمَّز بمرآة maskToPng: RGB=255 والقيمة في ALPHA
//    حصراً؛ قناع الحماية (CP-10) kind='protect' — مرآة loadProtectMasks
//    (اكتشاف بمستندات protect للصفحة).
//
// التشغيل من جذر المستودع:  node scripts/gen-composition-corpus.mjs
// ============================================================================
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const STAMP = 'P13 fixed-stamp (deterministic — no live clock)';
const OUT = 'tests/fixtures/corpus/composition';

// COMPOSITION_BOUNDS حرفياً (نسخ معاد — لا استيراد من عقد O06 الموازي)
const BOUNDS = { maskAlphaThreshold: 128, guardPx: 0, maxNeighborsReported: 8 };
const ENGINE_VERSION = 1; // COMPOSITION_ENGINE_VERSION حرفياً

const CASE_COUNT = 16;
const CALL_COUNT = 17;
const OUTCOME_TALLY = { accept: 6, refuse: 11 };
const CODE_TALLY = {
  COMPOSITION_OUT_OF_SCOPE: 1, COMPOSITION_DIMS_MISMATCH: 1, REGION_NOT_FOUND: 1,
  REGION_CHANGED_AT_ACCEPT: 1, REGION_LOCKED: 1, PROTECTED_TOUCHED: 1, NEIGHBOR_LOCKED: 1,
  INPUT_EVOLVED: 1, COMPOSITION_DECODE_FAILED: 1, CANDIDATE_TAMPERED: 1, JOB_NOT_IN_REVIEW: 1,
};
const EXPECTED_CASE_ORDER = [
  'CP-01', 'CP-02', 'CP-03', 'CP-04', 'CP-05', 'CP-06', 'CP-07', 'CP-08',
  'CP-09', 'CP-10', 'CP-11', 'CP-12', 'CP-13', 'CP-14', 'CP-15', 'CP-16',
];

// ---------------------------------------------------------------------------
// اللوحة والأشكال — كلها مثبتة (لا RNG ولا ساعة)
// ---------------------------------------------------------------------------
const PAGE_W = 320;
const PAGE_H = 240;
const OUT_RGB = [232, 232, 232]; // خارج النطاق على الأساس
const IN_RGB = [140, 140, 140];  // داخل النطاق على الأساس
const CHG_RGB = [40, 90, 200];   // التغيير (لون ثالث داخل النطاق حصراً)
const ALPHA = 255;

const Z = { x: 40, y: 30, w: 120, h: 80 }; // المنطقة القياسية: [40,160)×[30,110)
const ZB = { x: 180, y: 140, w: 100, h: 60 }; // منطقة CP-15 الثانية: [180,280)×[140,200)
const NEIGHBOR_RECT = { x: 100, y: 70, w: 80, h: 60 }; // جار CP-11: [100,180)×[70,130)
const PROTECT_RECT = { x: 40, y: 30, w: 60, h: 80 }; // قناع protect لCP-10: النصف الأيسر من Z
const MASK_R = { x: 48, y: 38, w: 104, h: 64 }; // جسم قناع CP-03: [48,152)×[38,102)

/** مضلع مستطيل بقاع y+h (اصطلاح stampPolygon — درس P12: الختم = w×h بالضبط). */
function rectPolygon(r) {
  return [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x + r.w - 1, r.y + r.h], [r.x, r.y + r.h]];
}
const Z_POLY = rectPolygon(Z);
const ZB_POLY = rectPolygon(ZB);
const NEIGHBOR_POLY = rectPolygon(NEIGHBOR_RECT);

/** ألفا قناع CP-03 عند بكسل: 0 خارج الجسم؛ داخل الجسم منحدر حواف ناعمة
 *  32/64/96/128 ثم 255 — الثنينة ≥128 تلتقط d≥3 (98×58=5684 بكسلاً). */
function cp03MaskAlphaAt(x, y) {
  const d = Math.min(x - MASK_R.x, (MASK_R.x + MASK_R.w - 1) - x, y - MASK_R.y, (MASK_R.y + MASK_R.h - 1) - y);
  if (d < 0) return 0;
  if (d >= 4) return 255;
  return 32 * (d + 1); // d=0→32 · 1→64 · 2→96 · 3→128 (≥128 مشمولة)
}

// ---------------------------------------------------------------------------
// مرايا التحويل — منقولة حرفياً من maskOps.ts:63-115 (لا استيراد — القانون 3)
// ---------------------------------------------------------------------------
function stampPolygonMask(w, h, polygon) {
  const data = new Uint8Array(w * h);
  if (!Array.isArray(polygon) || polygon.length < 3) return data;
  const ys = polygon.map((p) => p[1]);
  const yStart = Math.max(0, Math.floor(Math.min(...ys)));
  const yEnd = Math.min(h - 1, Math.ceil(Math.max(...ys)));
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
      const xb = Math.min(w - 1, Math.round(xs[i + 1]));
      for (let x = xa; x <= xb; x++) data[y * w + x] = 255;
    }
  }
  return data;
}

function stampRectMask(w, h, box) {
  const data = new Uint8Array(w * h);
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(w - 1, Math.ceil(box.x + box.w) - 1);
  const y1 = Math.min(h - 1, Math.ceil(box.y + box.h) - 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) data[y * w + x] = 255;
  }
  return data;
}

/** اتحاد النطاق = polygon ∪ bbox ∪ ثنينة قناع النسخة ≥128 — بلا تمدد (guardPx=0). */
function unionBandMask(w, h, parts) {
  const out = new Uint8Array(w * h);
  if (parts.polygon) {
    const m = stampPolygonMask(w, h, parts.polygon);
    for (let i = 0; i < out.length; i++) if (m[i] === 255) out[i] = 255;
  }
  if (parts.bbox) {
    const m = stampRectMask(w, h, parts.bbox);
    for (let i = 0; i < out.length; i++) if (m[i] === 255) out[i] = 255;
  }
  if (parts.maskAlpha) {
    for (let i = 0; i < out.length; i++) {
      if (parts.maskAlpha[i] >= BOUNDS.maskAlphaThreshold) out[i] = 255;
    }
  }
  return out;
}

/** فرق بتّي 4 قنوات شامل alpha: {count, outsideCount(نطاق), bbox, maxChannelErr}. */
function diffStats(base, cand, w, h, band) {
  let count = 0;
  let outsideCount = 0;
  let maxChannelErr = 0;
  let minX = -1, minY = -1, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const dr = Math.abs(base[p] - cand[p]);
      const dg = Math.abs(base[p + 1] - cand[p + 1]);
      const db = Math.abs(base[p + 2] - cand[p + 2]);
      const da = Math.abs(base[p + 3] - cand[p + 3]);
      if (dr === 0 && dg === 0 && db === 0 && da === 0) continue;
      count++;
      const err = Math.max(dr, dg, db, da);
      if (err > maxChannelErr) maxChannelErr = err;
      if (band && band[y * w + x] !== 255) outsideCount++;
      if (minX < 0 || x < minX) minX = x;
      if (y < minY || minY < 0) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const bbox = count > 0 ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null;
  return { count, outsideCount, bbox, maxChannelErr };
}

// ---------------------------------------------------------------------------
// بناء الصور — صفحات أساس + مرشحون + أقنعة (مصفوفات RGBA خام ثم ترميز PNG)
// ---------------------------------------------------------------------------
function fillRect(rgba, w, r, rgb) {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const p = (y * w + x) * 4;
      rgba[p] = rgb[0]; rgba[p + 1] = rgb[1]; rgba[p + 2] = rgb[2]; rgba[p + 3] = ALPHA;
    }
  }
}

function makePage(zones) {
  const rgba = new Uint8Array(PAGE_W * PAGE_H * 4);
  for (let i = 0; i < PAGE_W * PAGE_H; i++) {
    const p = i * 4;
    rgba[p] = OUT_RGB[0]; rgba[p + 1] = OUT_RGB[1]; rgba[p + 2] = OUT_RGB[2]; rgba[p + 3] = ALPHA;
  }
  for (const z of zones) fillRect(rgba, PAGE_W, z, IN_RGB);
  return rgba;
}

/** قناع كامل الصفحة RGB=255 والقيمة في ALPHA حصراً (مرآة maskToPng). */
function makeMaskRgba(w, h, alphaAt) {
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      rgba[p] = 255; rgba[p + 1] = 255; rgba[p + 2] = 255; rgba[p + 3] = alphaAt(x, y);
    }
  }
  return rgba;
}

const cp03Alpha = new Uint8Array(PAGE_W * PAGE_H);
for (let y = 0; y < PAGE_H; y++) {
  for (let x = 0; x < PAGE_W; x++) cp03Alpha[y * PAGE_W + x] = cp03MaskAlphaAt(x, y);
}
const protectAlpha = new Uint8Array(PAGE_W * PAGE_H);
for (let y = PROTECT_RECT.y; y < PROTECT_RECT.y + PROTECT_RECT.h; y++) {
  for (let x = PROTECT_RECT.x; x < PROTECT_RECT.x + PROTECT_RECT.w; x++) {
    protectAlpha[y * PAGE_W + x] = 255;
  }
}

const CP12_INPUT_OVERRIDE = createHash('sha256')
  .update(Buffer.from('cp-12 stale input anchor — P13 composition corpus', 'utf8'))
  .digest('hex');

async function encodePng(rgba, w, h) {
  return sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

async function decodeRgba(bytes, expectW, expectH) {
  const { data, info } = await sharp(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) throw new Error(`gen: القنوات ${info.channels} ≠ 4`);
  if (info.width !== expectW || info.height !== expectH) {
    throw new Error(`gen: الأبعاد ${info.width}×${info.height} ≠ المتوقع ${expectW}×${expectH}`);
  }
  return new Uint8Array(data);
}

// ---------------------------------------------------------------------------
// تعريف الحالات الست عشرة — كل حالة تعلن: صفحة الأساس (مناطق IN)، والمرشح
// (شكل التغيير)، والنطاق (لهندسة اتحاد المرآة في الحرّاس)، وصف المنطقة كما
// يُدرجه مولّد الذهب في القاعدة، والتوقع.
// ---------------------------------------------------------------------------
function defineCases() {
  const stdRegion = (id, extra) => ({
    id, type: 'sfx', bbox: { ...Z }, polygon: Z_POLY.map((p) => [p[0], p[1]]), locked: 0, ...extra,
  });
  const cases = [];

  // (01) قبول مضلع: التغيير داخل المضلع حصراً — affectedPx = تعداد المضلع
  cases.push({
    id: 'CP-01', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-01'),
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'accept', affectedPx: 9600, outsidePx: 0 },
  });

  // (02) قبول bbox-only (P10-style): صف المنطقة بلا مضلع والنطاق = الصندوق
  cases.push({
    id: 'CP-02', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: null, bbox: { ...Z } },
    region: { id: 'rg-cp-02', type: 'sfx', bbox: { ...Z }, polygon: null, locked: 0 },
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'accept', affectedPx: 9600, outsidePx: 0 },
  });

  // (03) قبول عبر مستند قناع بحواف ناعمة: التغيير داخل الثنينة ≥128 حصراً
  cases.push({
    id: 'CP-03', pageZones: [Z],
    candidate: { kind: 'repaint-mask-binary', dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z }, maskAlpha: cp03Alpha },
    region: stdRegion('rg-cp-03'),
    maskDoc: { kind: 'copy', file: 'cp-03.mask.png', width: PAGE_W, height: PAGE_H, paintedPx: 6656, softEdges: true },
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'accept', affectedPx: 5684, outsidePx: 0 },
  });

  // (04) قبول الوهمي (identity): المرشح مطابق تماماً للأساس — affectedPx=0
  cases.push({
    id: 'CP-04', pageZones: [Z],
    candidate: { kind: 'identity', dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-04'),
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'accept', affectedPx: 0, outsidePx: 0 },
  });

  // (05) رفض خارج النطاق: بكسل واحد (10,10) خارج النطاق
  cases.push({
    id: 'CP-05', pageZones: [Z],
    candidate: { kind: 'repaint-pixel', at: [10, 10], dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-05'),
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'refuse', code: 'COMPOSITION_OUT_OF_SCOPE' },
  });

  // (06) رفض أبعاد: مرشح 319×240 (أصغر بكسلاً من الصفحة)
  cases.push({
    id: 'CP-06', pageZones: [Z],
    candidate: { kind: 'crop-left', width: 319, dims: [319, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-06'),
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'refuse', code: 'COMPOSITION_DIMS_MISMATCH' },
  });

  // (07) رفض منطقة معدومة: صفحة regionId محرف في المصنوع (لا صف منطقة)
  cases.push({
    id: 'CP-07', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: { ...stdRegion('rg-cp-07'), ghost: true },
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'refuse', code: 'REGION_NOT_FOUND' },
  });

  // (08) رفض تغيّر عند القبول: صف المنطقة حُرّك +7px قبل القبول (اللقطة أصلية)
  cases.push({
    id: 'CP-08', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: { ...stdRegion('rg-cp-08'), regionRowShiftPx: 7 },
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'refuse', code: 'REGION_CHANGED_AT_ACCEPT' },
  });

  // (09) رفض قفل: منطقة مقفلة locked=1
  cases.push({
    id: 'CP-09', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: { ...stdRegion('rg-cp-09'), locked: 1 },
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'refuse', code: 'REGION_LOCKED' },
  });

  // (10) رفض مساس محمي: قناع protect حي يتقاطع مع التغيير (النصف الأيسر)
  cases.push({
    id: 'CP-10', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-10'),
    maskDoc: { kind: 'protect', file: 'cp-10.protect.png', width: PAGE_W, height: PAGE_H, paintedPx: 4800, softEdges: false },
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'refuse', code: 'PROTECTED_TOUCHED' },
  });

  // (11) رفض جار مقفل: جار locked يتقاطع مع التغيير داخل نطاق الهدف
  cases.push({
    id: 'CP-11', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-11'),
    neighbor: {
      id: 'rg-cp-11-n', type: 'sfx',
      bbox: { ...NEIGHBOR_RECT }, polygon: NEIGHBOR_POLY.map((p) => [p[0], p[1]]), locked: 1,
    },
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'refuse', code: 'NEIGHBOR_LOCKED' },
  });

  // (12) رفض تطور المدخل: inputHash المصنوع ≠ pages.hash
  cases.push({
    id: 'CP-12', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-12'),
    jobStatus: 'REVIEW_REQUIRED',
    inputHashOverride: CP12_INPUT_OVERRIDE,
    expect: { outcome: 'refuse', code: 'INPUT_EVOLVED' },
  });

  // (13) رفض فك: مرشح مقطوع (بايتات PNG مبتورة عند المنتصف)
  cases.push({
    id: 'CP-13', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H], truncate: true },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-13'),
    jobStatus: 'REVIEW_REQUIRED',
    candidateTruncated: true,
    expect: { outcome: 'refuse', code: 'COMPOSITION_DECODE_FAILED' },
  });

  // (14) رفض تحوير: بصمة المصنوع في الصف محرفة (sha256 لا يطابق الملف)
  cases.push({
    id: 'CP-14', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-14'),
    jobStatus: 'REVIEW_REQUIRED',
    candidateShaTampered: true,
    expect: { outcome: 'refuse', code: 'CANDIDATE_TAMPERED' },
  });

  // (15) قبولان فوق صفحة واحدة: الثاني يزيح الأول (supersede عند (page,role))
  cases.push({
    id: 'CP-15', pageZones: [Z, ZB],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: { id: 'rg-cp-15-a', type: 'sfx', bbox: { ...Z }, polygon: Z_POLY.map((p) => [p[0], p[1]]), locked: 0 },
    jobStatus: 'REVIEW_REQUIRED',
    expect: { outcome: 'accept', affectedPx: 9600, outsidePx: 0, supersedesFirst: false },
    followUp: {
      candidate: { kind: 'repaint-rect', rect: ZB, dims: [PAGE_W, PAGE_H] },
      band: { polygon: ZB_POLY, bbox: { ...ZB } },
      region: { id: 'rg-cp-15-b', type: 'sfx', bbox: { ...ZB }, polygon: ZB_POLY.map((p) => [p[0], p[1]]), locked: 0 },
      jobStatus: 'REVIEW_REQUIRED',
      expect: { outcome: 'accept', affectedPx: 6000, outsidePx: 0, supersedesFirst: true },
    },
  });

  // (16) رفض حالة مهمة: المهمة تُترك CANDIDATE (لم تُرقَّ إلى REVIEW_REQUIRED)
  cases.push({
    id: 'CP-16', pageZones: [Z],
    candidate: { kind: 'repaint-rect', rect: Z, dims: [PAGE_W, PAGE_H] },
    band: { polygon: Z_POLY, bbox: { ...Z } },
    region: stdRegion('rg-cp-16'),
    jobStatus: 'CANDIDATE',
    expect: { outcome: 'refuse', code: 'JOB_NOT_IN_REVIEW' },
  });

  return cases;
}

// ---------------------------------------------------------------------------
// بناء حالة واحدة: الصور + أقنعة + بصمات + مدخل البيان
// ---------------------------------------------------------------------------
function buildCandidateRgba(def, pageRgba) {
  const cand = new Uint8Array(pageRgba); // نسخة الأساس
  const k = def.candidate;
  if (k.kind === 'repaint-rect') {
    fillRect(cand, PAGE_W, k.rect, CHG_RGB);
  } else if (k.kind === 'repaint-mask-binary') {
    for (let y = 0; y < PAGE_H; y++) {
      for (let x = 0; x < PAGE_W; x++) {
        if (cp03Alpha[y * PAGE_W + x] >= BOUNDS.maskAlphaThreshold) {
          const p = (y * PAGE_W + x) * 4;
          cand[p] = CHG_RGB[0]; cand[p + 1] = CHG_RGB[1]; cand[p + 2] = CHG_RGB[2]; cand[p + 3] = ALPHA;
        }
      }
    }
  } else if (k.kind === 'repaint-pixel') {
    const p = (k.at[1] * PAGE_W + k.at[0]) * 4;
    cand[p] = CHG_RGB[0]; cand[p + 1] = CHG_RGB[1]; cand[p + 2] = CHG_RGB[2]; cand[p + 3] = ALPHA;
  } else if (k.kind === 'identity') {
    // لا تغيير — المرشح مطابق للأساس بتّياً
  } else if (k.kind === 'crop-left') {
    const w = k.width;
    const out = new Uint8Array(w * PAGE_H * 4);
    for (let y = 0; y < PAGE_H; y++) {
      for (let x = 0; x < w; x++) {
        const src = (y * PAGE_W + x) * 4;
        const dst = (y * w + x) * 4;
        out[dst] = pageRgba[src]; out[dst + 1] = pageRgba[src + 1];
        out[dst + 2] = pageRgba[src + 2]; out[dst + 3] = pageRgba[src + 3];
      }
    }
    return out;
  } else {
    throw new Error(`gen: نوع مرشح مجهول ${k.kind}`);
  }
  return cand;
}

async function buildCase(def) {
  const pageRgba = makePage(def.pageZones);
  const pagePng = await encodePng(pageRgba, PAGE_W, PAGE_H);

  // المرشح
  const candRgba = buildCandidateRgba(def, pageRgba);
  let candBytes;
  if (def.candidate.kind === 'identity') {
    candBytes = Buffer.from(pagePng); // نسخة بايتية من PNG الأساس نفسه
  } else if (def.candidate.dims[0] === PAGE_W) {
    candBytes = await encodePng(candRgba, PAGE_W, PAGE_H);
  } else {
    candBytes = await encodePng(candRgba, def.candidate.dims[0], def.candidate.dims[1]);
  }
  if (def.candidate.truncate) {
    candBytes = candBytes.subarray(0, Math.floor(candBytes.length / 2)); // بتور عند المنتصف
  }
  if (def.candidate.kind === 'crop-left' && def.candidate.dims[0] !== 319) {
    throw new Error(`gen: crop-left بعرض غير معروف ${def.candidate.dims[0]}`);
  }

  // الأقنعة
  let maskDoc = null;
  if (def.maskDoc && def.maskDoc.kind === 'copy') {
    const rgba = makeMaskRgba(PAGE_W, PAGE_H, (x, y) => cp03MaskAlphaAt(x, y));
    maskDoc = { ...def.maskDoc, png: await encodePng(rgba, PAGE_W, PAGE_H), sha256: null, dims: [PAGE_W, PAGE_H] };
    maskDoc.sha256 = createHash('sha256').update(maskDoc.png).digest('hex');
  }
  if (def.maskDoc && def.maskDoc.kind === 'protect') {
    const rgba = makeMaskRgba(PAGE_W, PAGE_H, (x, y) =>
      x >= PROTECT_RECT.x && x < PROTECT_RECT.x + PROTECT_RECT.w
      && y >= PROTECT_RECT.y && y < PROTECT_RECT.y + PROTECT_RECT.h ? 255 : 0);
    maskDoc = { ...def.maskDoc, png: await encodePng(rgba, PAGE_W, PAGE_H), sha256: null, dims: [PAGE_W, PAGE_H] };
    maskDoc.sha256 = createHash('sha256').update(maskDoc.png).digest('hex');
  }

  // مدخل البيان (الحقلان candidateW/H ضروريان لمولّد الذهب — CP-13 لا يُفك
  // فيُعلن بواعد البتور نفسها، وCP-06 بواعد 319×240)
  const entry = {
    id: def.id,
    pageFile: `cp-${def.id.slice(3).toLowerCase()}.png`,
    pageW: PAGE_W,
    pageH: PAGE_H,
    pageSha256: createHash('sha256').update(pagePng).digest('hex'),
    candidateFile: `cp-${def.id.slice(3).toLowerCase()}.clean.png`,
    candidateW: def.candidate.dims[0],
    candidateH: def.candidate.dims[1],
    candidateSha256: createHash('sha256').update(candBytes).digest('hex'),
    region: {
      id: def.region.id, type: def.region.type,
      bbox: { ...def.region.bbox },
      polygon: def.region.polygon ? def.region.polygon.map((p) => [p[0], p[1]]) : null,
      locked: def.region.locked,
    },
    maskDoc: null,
    jobStatus: def.jobStatus,
    inputHashOverride: def.inputHashOverride ?? null,
    expect: { ...def.expect },
  };
  if (def.region.ghost) entry.region.ghost = true;
  if (def.region.regionRowShiftPx) entry.region.regionRowShiftPx = def.region.regionRowShiftPx;
  if (def.neighbor) {
    entry.neighbor = {
      id: def.neighbor.id, type: def.neighbor.type,
      bbox: { ...def.neighbor.bbox }, polygon: def.neighbor.polygon.map((p) => [p[0], p[1]]),
      locked: def.neighbor.locked,
    };
  }
  if (def.maskDoc) {
    entry.maskDoc = {
      kind: def.maskDoc.kind, file: def.maskDoc.file, width: def.maskDoc.width,
      height: def.maskDoc.height, sha256: maskDoc.sha256, paintedPx: def.maskDoc.paintedPx,
      softEdges: def.maskDoc.softEdges,
    };
  }
  if (def.candidateTruncated) entry.candidateTruncated = true;
  if (def.candidateShaTampered) entry.candidateShaTampered = true;

  // نداء المتابعة (CP-15)
  let followUp = null;
  let followUpImages = null;
  if (def.followUp) {
    const fu = def.followUp;
    const fuCandRgba = buildCandidateRgba({ ...def, candidate: fu.candidate }, pageRgba);
    const fuBytes = await encodePng(fuCandRgba, PAGE_W, PAGE_H);
    followUp = {
      candidateFile: 'cp-15.b.clean.png',
      candidateW: PAGE_W,
      candidateH: PAGE_H,
      candidateSha256: createHash('sha256').update(fuBytes).digest('hex'),
      region: {
        id: fu.region.id, type: fu.region.type,
        bbox: { ...fu.region.bbox }, polygon: fu.region.polygon.map((p) => [p[0], p[1]]),
        locked: fu.region.locked,
      },
      jobStatus: fu.jobStatus,
      expect: { ...fu.expect },
    };
    followUpImages = { rgba: fuCandRgba, bytes: fuBytes };
    // الإلحاق بالمدخل — بدونه يكتب المولّد ملف المتابعة ولا يعلنه في البيان
    // (الذهب رأى 16 نداءً بينما callCount=17 — اصطياد بوابة النزاهة في التشغيل الأول).
    entry.followUp = followUp;
  }

  return {
    def, entry, followUp, followUpImages,
    pageRgba, pagePng,
    candidate: { rgba: candRgba, bytes: candBytes },
    bandDef: def.band,
    maskDoc,
  };
}

async function buildAll() {
  const out = [];
  for (const def of defineCases()) out.push(await buildCase(def));
  return out;
}

// ---------------------------------------------------------------------------
// الحرّاس الذاتية (أ) و(ب) + التمريرتان + الحرّاس العدّية
// ---------------------------------------------------------------------------
function fail(msg) {
  console.error(`gen-composition-corpus: رفض — ${msg}`);
  process.exit(1);
}

async function guardAcceptCase(built) {
  const { def, entry, pagePng, candidate, bandDef, maskDoc } = built;
  const base = await decodeRgba(pagePng, PAGE_W, PAGE_H);
  const cand = await decodeRgba(candidate.bytes, entry.candidateW, entry.candidateH);
  const band = unionBandMask(PAGE_W, PAGE_H, {
    polygon: bandDef.polygon, bbox: bandDef.bbox,
    maskAlpha: bandDef.maskAlpha ?? null,
  });
  const stats = diffStats(base, cand, PAGE_W, PAGE_H, band);
  if (stats.outsideCount !== 0) fail(`${entry.id}: outsidePx=${stats.outsideCount} ≠ 0 (قبول)`);
  if (stats.count !== entry.expect.affectedPx) {
    fail(`${entry.id}: العدّ التحليلي ${entry.expect.affectedPx} ≠ إعادة العد ${stats.count}`);
  }
  // نداء المتابعة (CP-15 الثاني)
  if (built.followUp) {
    const fuCand = await decodeRgba(built.followUpImages.bytes, PAGE_W, PAGE_H);
    const fuBand = unionBandMask(PAGE_W, PAGE_H, {
      polygon: def.followUp.band.polygon, bbox: def.followUp.band.bbox,
    });
    const fuStats = diffStats(base, fuCand, PAGE_W, PAGE_H, fuBand);
    if (fuStats.outsideCount !== 0) fail(`${entry.id}/followUp: outsidePx=${fuStats.outsideCount} ≠ 0`);
    if (fuStats.count !== built.followUp.expect.affectedPx) {
      fail(`${entry.id}/followUp: العدّ التحليلي ${built.followUp.expect.affectedPx} ≠ إعادة العد ${fuStats.count}`);
    }
  }
  // قناع النسخة: ثنينة ≥128 = 98×58 حرفياً (تثبيت اصطلاح العتبة)
  if (maskDoc && maskDoc.kind === 'copy') {
    let n = 0;
    for (let i = 0; i < cp03Alpha.length; i++) if (cp03Alpha[i] >= BOUNDS.maskAlphaThreshold) n++;
    if (n !== 5684) fail(`${entry.id}: ثنينة القناع ${n} ≠ 5684 (98×58)`);
    const painted = cp03Alpha.reduce((acc, v) => (v > 0 ? acc + 1 : acc), 0);
    if (painted !== 6656) fail(`${entry.id}: جسم القناع ${painted} ≠ 6656 (104×64)`);
  }
}

async function guardRefuseCase(built) {
  const { entry, pagePng, candidate } = built;
  const base = await decodeRgba(pagePng, PAGE_W, PAGE_H);
  if (entry.candidateTruncated) {
    // (ب) للبتور: الفك نفسه يجب أن يفشل وجوباً — وإلا فالبوابة لن تشتعل أبداً
    let decoded = false;
    try { await decodeRgba(candidate.bytes, entry.candidateW, entry.candidateH); decoded = true; } catch { /* متوقع */ }
    if (decoded) fail(`${entry.id}: المرشح المبتور يُفك — COMPOSITION_DECODE_FAILED لن يشتعل`);
    if (candidate.bytes.length < 64) fail(`${entry.id}: بتور قصير جداً (${candidate.bytes.length})`);
    return;
  }
  if (entry.candidateW !== PAGE_W) {
    // (ب) لاختلاف الأبعاد (CP-06): الأبعاد الفعلية هي العيب نفسه — تُثبَّت حرفياً
    // (الفك هنا لإثبات القابلية حصراً — لا تعيين: سابقة إزالة التعيينات الميتة unionCover/tSeries)
    await decodeRgba(candidate.bytes, entry.candidateW, entry.candidateH);
    if (entry.candidateW !== 319 || entry.candidateH !== PAGE_H) {
      fail(`${entry.id}: أبعاد مرشح غير معروفة ${entry.candidateW}×${entry.candidateH}`);
    }
    return;
  }
  const cand = await decodeRgba(candidate.bytes, PAGE_W, PAGE_H);
  const stats = diffStats(base, cand, PAGE_W, PAGE_H, null);
  if (stats.count <= 0) {
    fail(`${entry.id}: رفض بلا تغيير فعلي (${stats.count}) — حالة فراغ تخطئ البوابة بالصدفة`);
  }
  if (entry.id === 'CP-05' && stats.count !== 1) {
    fail(`CP-05: نقطة مفردة متوقعة، سُجّل ${stats.count}`);
  }
}

function guardCounts(built) {
  const ids = built.map((b) => b.entry.id);
  if (ids.length !== CASE_COUNT) fail(`عدد الحالات ${ids.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASE_COUNT; i++) {
    if (ids[i] !== EXPECTED_CASE_ORDER[i]) fail(`ترتيب الحالات انحرف عند ${i}: ${ids[i]} ≠ ${EXPECTED_CASE_ORDER[i]}`);
  }
  let calls = 0;
  const outcomes = { accept: 0, refuse: 0 };
  const codes = {};
  for (const b of built) {
    for (const e of [b.entry, b.followUp].filter(Boolean)) {
      calls++;
      outcomes[e.expect.outcome] = (outcomes[e.expect.outcome] ?? 0) + 1;
      if (e.expect.outcome === 'refuse') codes[e.expect.code] = (codes[e.expect.code] ?? 0) + 1;
    }
  }
  if (calls !== CALL_COUNT) fail(`عدد النداءات ${calls} ≠ ${CALL_COUNT}`);
  for (const [k, v] of Object.entries(OUTCOME_TALLY)) {
    if ((outcomes[k] ?? 0) !== v) fail(`تعداد ${k}=${outcomes[k] ?? 0} ≠ ${v}`);
  }
  for (const [k, v] of Object.entries(CODE_TALLY)) {
    if ((codes[k] ?? 0) !== v) fail(`تعداد الكود ${k}=${codes[k] ?? 0} ≠ ${v}`);
  }
  if (built[11].entry.inputHashOverride === built[11].entry.pageSha256) {
    fail('CP-12: inputHashOverride يطابق بصمة الصفحة (تصادم مستحيل)');
  }
}

function sameBytes(a, b) {
  return Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
}

async function main() {
  // (ج) التمريرتان — بناء كامل مرتين بتطابق بتّي وإلا خروج 1 بلا كتابة
  const pass1 = await buildAll();
  const pass2 = await buildAll();
  for (let i = 0; i < pass1.length; i++) {
    const a = pass1[i];
    const b = pass2[i];
    if (!sameBytes(a.pagePng, b.pagePng)) fail(`${a.entry.id}: تمريرتا الأساس غير متطابقتين`);
    if (!sameBytes(a.candidate.bytes, b.candidate.bytes)) fail(`${a.entry.id}: تمريرتا المرشح غير متطابقتين`);
    if (a.maskDoc && !sameBytes(a.maskDoc.png, b.maskDoc.png)) fail(`${a.entry.id}: تمريرتا القناع غير متطابقتين`);
    if (a.followUp && !sameBytes(a.followUpImages.bytes, b.followUpImages.bytes)) {
      fail(`${a.entry.id}: تمريرتا نداء المتابعة غير متطابقتين`);
    }
    if (JSON.stringify(a.entry) !== JSON.stringify(b.entry)) {
      fail(`${a.entry.id}: مدخلا البيان غير متطابقين بين التمريرتين`);
    }
  }

  // (أ)/(ب) الحرّاس الذاتية لكل حالة
  for (const b of pass1) {
    if (b.entry.expect.outcome === 'accept') await guardAcceptCase(b);
    else await guardRefuseCase(b);
  }

  // الحرّاس العدّية/الترتيب + تثبيت انحراف CP-12
  guardCounts(pass1);

  // ---- كل البوابات خضراء → الكتابة (لا كتابة جزئية) ----
  const manifest = {
    version: 1,
    generatedAt: STAMP,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    caseCount: CASE_COUNT,
    callCount: CALL_COUNT,
    outcomeTally: OUTCOME_TALLY,
    codeTally: CODE_TALLY,
    bounds: { ...BOUNDS },
    engineVersion: ENGINE_VERSION,
    palette: { out: OUT_RGB, in: IN_RGB, change: CHG_RGB, page: `${PAGE_W}x${PAGE_H}` },
    cases: pass1.map((b) => b.entry),
  };
  const outputs = [];
  for (const b of pass1) {
    outputs.push({ name: b.entry.pageFile, bytes: b.pagePng });
    outputs.push({ name: b.entry.candidateFile, bytes: b.candidate.bytes });
    if (b.maskDoc) outputs.push({ name: b.maskDoc.file, bytes: b.maskDoc.png });
    if (b.followUp) outputs.push({ name: b.followUp.candidateFile, bytes: b.followUpImages.bytes });
  }

  mkdirSync(OUT, { recursive: true });
  for (const o of outputs) writeFileSync(join(OUT, o.name), o.bytes);
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  // التحقق البعدي: بصمات القرص = البيان حرفياً (بلا إعادة ترميز)
  for (const o of outputs) {
    if (!sameBytes(readFileSync(join(OUT, o.name)), o.bytes)) fail(`POST-WRITE ${o.name}`);
  }
  const onDisk = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8'));
  if (onDisk.caseCount !== CASE_COUNT || onDisk.callCount !== CALL_COUNT) fail('POST-WRITE manifest mismatch');
  for (const c of onDisk.cases) {
    if (sha256File(join(OUT, c.pageFile)) !== c.pageSha256) fail(`POST-WRITE ${c.id}: بصمة الأساس`);
    if (sha256File(join(OUT, c.candidateFile)) !== c.candidateSha256) fail(`POST-WRITE ${c.id}: بصمة المرشح`);
    if (c.followUp && sha256File(join(OUT, c.followUp.candidateFile)) !== c.followUp.candidateSha256) {
      fail(`POST-WRITE ${c.id}: بصمة نداء المتابعة`);
    }
    if (c.maskDoc && sha256File(join(OUT, c.maskDoc.file)) !== c.maskDoc.sha256) {
      fail(`POST-WRITE ${c.id}: بصمة القناع`);
    }
  }

  // التقرير
  console.log('CORPUS OK — 16 cases / 17 calls (6 accept + 11 refuse)');
  console.log('id     | outcome | code                       | affectedPx | outsidePx | candidate');
  for (const b of pass1) {
    for (const e of [b.entry, b.followUp].filter(Boolean)) {
      const exp = e.expect;
      const label = e === b.followUp ? `${b.entry.id}#2` : e.id;
      console.log(
        `${label.padEnd(6)} | ${exp.outcome.padEnd(7)} | ` +
          `${(exp.code ?? '—').padEnd(26)} | ${String(exp.affectedPx ?? '—').padStart(10)} | ` +
          `${String(exp.outsidePx ?? '—').padStart(9)} | ${e.candidateFile}`,
      );
    }
  }
}

function sha256File(abs) {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
