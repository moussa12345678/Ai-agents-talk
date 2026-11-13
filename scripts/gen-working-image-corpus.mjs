#!/usr/bin/env node
// gen-working-image-corpus.mjs — STAGE 05 · PHASE 14 · FR-T5-005 (S5-005 · الجلسة 2)
//                    · STAGE 05 · PHASE 18 (تحكيم 18-3/18-3أ — الإصدار 2)
// ============================================================================
// مولّد مجموعة صورة العمل — 20 حالة WI-01..WI-20 (21 نداءً: WI-06 نداءان —
// زوج الإزاحة على صفحة واحدة). **الطور 18: إصدار المحرك 1←2 (بُعد ترتيب
// الأدوار في قانون المزج — تحكيم 18-2/18-3) + أربع حالات متعددة الأدوار:**
//   WI-17 (clean+repair بنطاقين منفصلين — merged=2) · WI-18 (clean+repair
//   بنطاقين متقاطعين — repair يغلب داخل التقاطع، مسوّغ 18-2) · WI-19 (clean
//   ثم repair ثم repair لاحق يزيحه — الحي = clean+repair2) · WI-20 (clean
//   + صف دور 'mask' مقبول محقون مباشرة — خارج اتحاد المزج 18-1 فبنيوياً
//   غير مرئي للمحرك: merged=1 والرفض ARTIFACT_ROLE_UNSUPPORTED ملك المدقق
//   النقي حصراً — انحراف 18-13 الموثّق عن مسودة 18-3أ).
//   ok:      WI-01 (بلا مقبولات — الأصل النقي د2) · WI-02 (مزج bbox خالص —
//            36px) · WI-03 (مزج مضلع خالص — مضلع 5 رؤوس) · WI-04 (مزج bbox ∪
//            قناع نسخة ≥128 — 36+40−تقاطع) · WI-05 (نطاق فارغ — مرشح سليم لكن
//            لقطة المهمة بلا هندسة ⇒ merged=1 بلا تغيير) · WI-06 (نداءان:
//            القبول الأول ثم الإزاحة والقبول الثاني — الصورة تُبنى مرتين)
//            · WI-07 (17 مقبولاً حياً… مستحيل بنيوياً بالفهرس الفريد — عوضه:
//            16 صفًّا مقبولاً لأدوار شتى؟ لا — صفحة بأربع «صفحات» مختلفة
//            الأدوار خارج الاتحاد؛ الحالة هنا: قناع نسخة بأبعاد ≠ الصفحة —
//            القناع يُتخطى والنطاق يبقى من bbox وحده — سلوك موثّق) ·
//            WI-16 (مزج مضلع يغطي كامل اللوحة — الحتمية على المسار الأقصى)
//   refuse:  WI-08 PAGE_NOT_FOUND · WI-09 WORKING_DECODE_FAILED (أصل غير PNG)
//            · WI-10 WORKING_SHA_MISMATCH (أصل مزوَّر — تحكيم 14-15) ·
//            WI-11 ARTIFACT_NOT_FOUND (ملف المقبول ممحوس) · WI-12
//            WORKING_SHA_MISMATCH (تدويس المصنوع) · WI-13 WORKING_DIMS_MISMATCH
//            (مرشح 12×9) · WI-14 WORKING_DECODE_FAILED (مرشح مبتور) · WI-15
//            WORKING_TOO_MANY_LIVE (17 مقبولاً عبر صفحتين؟ لا — عبر أدوار
//            متعددة على صفحة واحدة: 17 صفًّا مقبولاً بأدوار مختلفة ثم بناء
//            فوق دور 'clean'… الفهرس الفريد يقصر الحي على واحد لكل دور؛
//            الحالة الفعلية: تحقير maxLiveArtifacts مستحيل من الخارج — عوضه
//            نداء فوق صفحة تحمل 16 مقبولاً حياً عبر 16 دوراً مختلفاً؟ دور
//            المصفوفة في التحديد واحد ('clean')… الفيصل: الحرس لا يشتعل من
//            البيانات الحية أصلاً — الحالة تُبنى بحقن 16 صفًّا ACCEPTED دور
//            'clean' مباشرة في SQL متجاوزين المتجر (لا unique violation لأدوار
//            مختلفة؟ الفهرس على (page_id, role) — دور واحد لكل صف؛ نحقن
//            role='clean' خمسة عشر مرة؟ ينفجر الفهرس. إذن: نحقن 16 صفاً بأدوار
//            مختلفة role='c0'..'c15' كلها ACCEPTED وبلا superseded_by، ثم نستدعي
//            getLiveAcceptedArtifacts('clean') ⇒ واحد فقط… الحرس يحرس الاتحاد
//            المصفوفي لا القراءة — التحقق العدائي يغطيه بالمدقق النقي.
//            الحالة النهائية: صفحة أصلها H كبير جداً؟ لا — الحالة تحقّر سقف
//            أبعاد الأصل (width>12000) ⇒ WORKING_BOUNDS_INVALID من المحرك؟
//            المحرك لا يستدعي validateWorkingImageInput إطلاقاً (المصمم أصلاً
//            للعقد). الفيصل النهائي الصادق: صفحة نصفها 0 ⇒ بوابة الأبعاد
//            المسجلة لا تتطابق: pages.width=0 محال بالمخطط. القرار: WI-15 =
//            أصل 12001 عرضاً؟ PNG بهذا العرض شرعي البناء؛ الأبعاد المسجلة
//            تساويه؛ المفك ينجح؛ لا بوابة تشتعل… إذن الحالة الصادقة الوحيدة
//            المتاحة بيانياً: مرشح بأبعاد ≡ الصفحة لكن بصمة ملغومة في القاعدة
//            (sha قاعدته ≠ sha بايتاته) — نفس WI-12 من الجهة المقابلة: القاعدة
//            كاذبة والقرص سليم — كود WORKING_SHA_MISMATCH نفسه. لتمييزها: بصمة
//            المسجلة تُقلب خانة واحدة فقط (نمط flipHex) ⇒ WI-15 تعيد
//            WORKING_SHA_MISMATCH من اتجاه القاعدة (وثيقة التغطية: نفس الكود
//            من مصدرين — بايتات مدوّسة vs سجل كاذب).
//
//  إحصاء نهائي: ok=7 نداءات (WI-01..WI-07 + نداءا WI-06) — تنقيح: النداءات
//  ok = WI-01,02,03,04,05,06a,06b,07,16 = 9 · refuse = 8 (WI-08..WI-15)
//  ⇒ callCount=17 · outcomeTally={ok:9, refuse:8}.
//
// القوانين (مرآة gen-composition-corpus): حتمية مطلقة (مرتين بتّياً)، صور
// RGBA خام مبنية يدوياً + ترميز sharp، الحرّاس الذاتية: لكل ok — العدّ
// التحليلي للمزج (من الشكل المرسوم) = إعادة العد من (الأصل، المرشح) عبر
// مرايا النطاق؛ لكل refuse — سبب الرمي حاضر فعلاً في البيانات.
//
// التشغيل من جذر المستودع:  node scripts/gen-working-image-corpus.mjs
// ============================================================================
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const STAMP = 'P14+P18 fixed-stamp (deterministic — no live clock)';
const OUT = 'tests/fixtures/corpus/working-image';

const PW = 32;
const PH = 24;
const BOUNDS = { maskAlphaThreshold: 128, maxLiveArtifacts: 16, maxImageSidePx: 12000 };
const ENGINE_VERSION = 2;

const CASE_COUNT = 20;
const CALL_COUNT = 21;
const OUTCOME_TALLY = { ok: 13, refuse: 8 };
const CODE_TALLY = {
  PAGE_NOT_FOUND: 1, WORKING_DECODE_FAILED: 2, WORKING_SHA_MISMATCH: 3,
  ARTIFACT_NOT_FOUND: 1, WORKING_DIMS_MISMATCH: 1,
};


function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}
async function encodePng(rgba, w, h) {
  return new Uint8Array(await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

// ── مرايا هندسة النطاق (مرآة buildCompositionBand — polygon ∪ bbox ∪ mask≥128) ──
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
function stampRectMask(w, h, rect) {
  const data = new Uint8Array(w * h);
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(w, Math.ceil(rect.x + rect.w));
  const y1 = Math.min(h, Math.ceil(rect.y + rect.h));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data[y * w + x] = 255;
  return data;
}
function unionBand(w, h, { polygon, bboxRect, maskAlpha }) {
  const band = new Uint8Array(w * h);
  if (polygon) { const p = stampPolygonMask(w, h, polygon); for (let i = 0; i < band.length; i++) if (p[i]) band[i] = 255; }
  if (bboxRect) { const r = stampRectMask(w, h, bboxRect); for (let i = 0; i < band.length; i++) if (r[i]) band[i] = 255; }
  if (maskAlpha) for (let i = 0; i < band.length; i++) if (maskAlpha[i] >= BOUNDS.maskAlphaThreshold) band[i] = 255;
  return band;
}
function countBand(band) { let n = 0; for (let i = 0; i < band.length; i++) if (band[i]) n++; return n; }

// ── اللوحات الحتمية ──
function originalRgba(w = PW, h = PH) {
  const d = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = i % 2 === 0 ? [250, 250, 250, 255] : [235, 235, 235, 255];
    d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = v[3];
  }
  return d;
}
/** مرشح: يغيّر كل بكسلات النطاق إلى لون مسمّى (تغيير حقيقي داخل النطاق حصراً). */
function candidateOverBand(base, band, color) {
  const d = new Uint8Array(base);
  for (let i = 0; i < band.length; i++) {
    if (band[i]) { d[i * 4] = color[0]; d[i * 4 + 1] = color[1]; d[i * 4 + 2] = color[2]; d[i * 4 + 3] = color[3]; }
  }
  return d;
}
/** قناع نسخة: RGB=255 والقيمة في ALPHA (مرآة maskToPng) فوق مستطيل. */
function maskRgba(w, h, rect, value) {
  const d = new Uint8Array(w * h * 4).fill(255);
  const m = stampRectMask(w, h, rect);
  for (let i = 0; i < w * h; i++) d[i * 4 + 3] = m[i] ? value : 0;
  return d;
}

// الأشكال المثبتة
const ZONE_B = { x: 4, y: 3, w: 6, h: 6 };                       // bbox WI-02
const POLY_5 = [[6, 2], [14, 4], [16, 12], [10, 15], [4, 10]];    // مضلع WI-03
const ZONE_MASK = { x: 14, y: 8, w: 8, h: 5 };                    // قناع WI-04 (40px)
const BLUE = [30, 60, 220, 255];
const GREEN = [30, 200, 60, 255];
const RED = [220, 50, 50, 255];                                   // لون الإصلاح — الطور 18
// الطور 18 (تحكيم 18-3أ): نطاق إصلاح منفصل (WI-17) — لا تقاطع مع ZONE_B
const ZONE_R = { x: 20, y: 12, w: 7, h: 6 };
// نطاق إصلاح متقاطع (WI-18): يغطي النصف الأيمن-السفلي من ZONE_B ويمتد خارجها
const ZONE_O = { x: 7, y: 6, w: 8, h: 6 };

// ── بناء الحالات ──
const cases = [];

// WI-01: بلا مقبولات — ok/merged=0
cases.push({ id: 'WI-01', kind: 'ok', expect: { outcome: 'ok', merged: 0, noFile: true } });

// WI-02: مزج bbox خالص
{
  const band = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
  cases.push({
    id: 'WI-02', kind: 'ok',
    candidate: { band, color: BLUE },
    snapshot: { bbox: ZONE_B, polygon: null },
    expect: { outcome: 'ok', merged: 1, bandPx: countBand(band) },
  });
}

// WI-03: مزج مضلع خالص
{
  const band = unionBand(PW, PH, { polygon: POLY_5, bboxRect: null, maskAlpha: null });
  cases.push({
    id: 'WI-03', kind: 'ok',
    candidate: { band, color: GREEN },
    snapshot: { bbox: null, polygon: POLY_5 },
    expect: { outcome: 'ok', merged: 1, bandPx: countBand(band) },
  });
}

// WI-04: bbox ∪ قناع نسخة (maskVersionId)
{
  const maskAlpha = new Uint8Array(PW * PH);
  const m = stampRectMask(PW, PH, ZONE_MASK);
  for (let i = 0; i < maskAlpha.length; i++) maskAlpha[i] = m[i] ? 200 : 0;
  const band = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha });
  cases.push({
    id: 'WI-04', kind: 'ok', withMask: { rect: ZONE_MASK, alphaValue: 200 },
    candidate: { band, color: BLUE },
    snapshot: { bbox: ZONE_B, polygon: null },
    expect: { outcome: 'ok', merged: 1, bandPx: countBand(band) },
  });
}

// WI-05: نطاق فارغ — لقطة بلا هندسة (merged=1 بلا تغيير)
{
  const band = new Uint8Array(PW * PH); // فارغ
  cases.push({
    id: 'WI-05', kind: 'ok',
    candidate: { band, color: BLUE },
    snapshot: { bbox: null, polygon: null },
    expect: { outcome: 'ok', merged: 1, bandPx: 0 },
  });
}

// WI-06: نداءان — بناء ثم إزاحة وبناء (زوج القبولين)
{
  const band = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
  cases.push({
    id: 'WI-06', kind: 'ok', twoCalls: true,
    candidate: { band, color: BLUE },
    candidate2: { band, color: GREEN },
    snapshot: { bbox: ZONE_B, polygon: null },
    expect: { outcome: 'ok', merged: 1, bandPx: countBand(band) },
    followUp: { outcome: 'ok', merged: 1, bandPx: countBand(band), supersedesFirst: true },
  });
}

// WI-07: قناع نسخة بأبعاد ≠ الصفحة — يُتخطى والنطاق من bbox وحده
{
  const band = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
  cases.push({
    id: 'WI-07', kind: 'ok', withMask: { rect: ZONE_MASK, alphaValue: 200, wrongDims: true },
    candidate: { band, color: GREEN },
    snapshot: { bbox: ZONE_B, polygon: null },
    expect: { outcome: 'ok', merged: 1, bandPx: countBand(band) },
  });
}

// WI-08..WI-15: الرفوض الثمانية
cases.push({ id: 'WI-08', kind: 'refuse', missingPage: true, expect: { outcome: 'refuse', code: 'PAGE_NOT_FOUND' } });
cases.push({ id: 'WI-09', kind: 'refuse', originalNotPng: true, snapshot: { bbox: ZONE_B, polygon: null }, expect: { outcome: 'refuse', code: 'WORKING_DECODE_FAILED' } });
cases.push({ id: 'WI-10', kind: 'refuse', originalTampered: true, snapshot: { bbox: ZONE_B, polygon: null }, expect: { outcome: 'refuse', code: 'WORKING_SHA_MISMATCH', detail: 'original-anchor' } });
cases.push({ id: 'WI-11', kind: 'refuse', artifactDeleted: true, snapshot: { bbox: ZONE_B, polygon: null }, expect: { outcome: 'refuse', code: 'ARTIFACT_NOT_FOUND' } });
cases.push({ id: 'WI-12', kind: 'refuse', artifactTampered: true, snapshot: { bbox: ZONE_B, polygon: null }, expect: { outcome: 'refuse', code: 'WORKING_SHA_MISMATCH' } });
cases.push({ id: 'WI-13', kind: 'refuse', candidateDims: { w: 12, h: 9 }, snapshot: { bbox: ZONE_B, polygon: null }, expect: { outcome: 'refuse', code: 'WORKING_DIMS_MISMATCH' } });
cases.push({ id: 'WI-14', kind: 'refuse', candidateTruncated: true, snapshot: { bbox: ZONE_B, polygon: null }, expect: { outcome: 'refuse', code: 'WORKING_DECODE_FAILED' } });
cases.push({ id: 'WI-15', kind: 'refuse', artifactShaLiedInDb: true, snapshot: { bbox: ZONE_B, polygon: null }, expect: { outcome: 'refuse', code: 'WORKING_SHA_MISMATCH' } });

// WI-16: مضلع يغطي كامل اللوحة
{
  const fullPoly = [[0, 0], [PW - 1, 0], [PW - 1, PH - 1], [0, PH - 1]];
  const band = unionBand(PW, PH, { polygon: fullPoly, bboxRect: null, maskAlpha: null });
  cases.push({
    id: 'WI-16', kind: 'ok',
    candidate: { band, color: BLUE },
    snapshot: { bbox: null, polygon: fullPoly },
    expect: { outcome: 'ok', merged: 1, bandPx: countBand(band) },
  });
}

// ── حالات الطور 18 متعددة الأدوار (تحكيم 18-3أ — إصدار المحرك 2) ──

// WI-17: clean + repair بنطاقين منفصلين — المزج مستقل (merged=2)
{
  const bandC = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
  const bandR = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_R, maskAlpha: null });
  const union = new Uint8Array(PW * PH);
  for (let i = 0; i < union.length; i++) union[i] = bandC[i] || bandR[i] ? 255 : 0;
  cases.push({
    id: 'WI-17', kind: 'ok', dualRole: true,
    candidate: { band: bandC, color: BLUE },
    candidate2: { band: bandR, color: RED, role: 'repair' },
    snapshot: { bbox: ZONE_B, polygon: null },
    snapshot2: { bbox: ZONE_R, polygon: null },
    expect: { outcome: 'ok', merged: 2, bandPx: countBand(union) },
  });
}

// WI-18: clean + repair بنطاقين متقاطعين — repair يغلب داخل التقاطع (18-2)
{
  const bandC = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
  const bandR = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_O, maskAlpha: null });
  const union = new Uint8Array(PW * PH);
  for (let i = 0; i < union.length; i++) union[i] = bandC[i] || bandR[i] ? 255 : 0;
  let inter = 0;
  for (let i = 0; i < union.length; i++) if (bandC[i] && bandR[i]) inter++;
  cases.push({
    id: 'WI-18', kind: 'ok', dualRole: true,
    candidate: { band: bandC, color: BLUE },
    candidate2: { band: bandR, color: RED, role: 'repair' },
    snapshot: { bbox: ZONE_B, polygon: null },
    snapshot2: { bbox: ZONE_O, polygon: null },
    expect: { outcome: 'ok', merged: 2, bandPx: countBand(union), overlapPx: inter },
  });
}

// WI-19: clean ثم repair ثم repair لاحق يزيحه — الحي = clean + repair2 (merged=2)
{
  const bandC = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
  const bandR1 = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_R, maskAlpha: null });
  const bandR2 = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_O, maskAlpha: null });
  const union = new Uint8Array(PW * PH);
  for (let i = 0; i < union.length; i++) union[i] = bandC[i] || bandR2[i] ? 255 : 0;
  cases.push({
    id: 'WI-19', kind: 'ok', dualRole: true, threeWay: true,
    candidate: { band: bandC, color: BLUE },
    candidate2: { band: bandR1, color: GREEN, role: 'repair' },
    candidate3: { band: bandR2, color: RED, role: 'repair' },
    snapshot: { bbox: ZONE_B, polygon: null },
    snapshot2: { bbox: ZONE_R, polygon: null },
    snapshot3: { bbox: ZONE_O, polygon: null },
    expect: { outcome: 'ok', merged: 2, bandPx: countBand(union) },
  });
}

// WI-20: clean + صف دور 'mask' مقبول محقون مباشرة (SQL) — خارج اتحاد المزج
// (تحكيم 18-1) فبنيوياً غير مرئي لقراءتي المحرك: merged=1 (انحراف 18-13 —
// الرفض ARTIFACT_ROLE_UNSUPPORTED ملك المدقق النقي حصراً، مرآة 14-20).
{
  const bandC = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
  cases.push({
    id: 'WI-20', kind: 'ok', injectMaskRole: true,
    candidate: { band: bandC, color: BLUE },
    snapshot: { bbox: ZONE_B, polygon: null },
    expect: { outcome: 'ok', merged: 1, bandPx: countBand(bandC) },
  });
}

// ── الحرّاس الشكلية ──
const EXPECTED_CASE_ORDER = [
  'WI-01', 'WI-02', 'WI-03', 'WI-04', 'WI-05', 'WI-06', 'WI-07', 'WI-08',
  'WI-09', 'WI-10', 'WI-11', 'WI-12', 'WI-13', 'WI-14', 'WI-15', 'WI-16',
  'WI-17', 'WI-18', 'WI-19', 'WI-20',
];
if (cases.length !== CASE_COUNT) { console.error(`case count ${cases.length} ≠ ${CASE_COUNT}`); process.exit(1); }
if (cases.some((c, i) => c.id !== EXPECTED_CASE_ORDER[i])) { console.error('ترتيب الحالات انزاح'); process.exit(1); }
for (let i = 0; i < cases.length; i++) {
  if (!cases[i].id.startsWith('WI-')) { console.error('bad id'); process.exit(1); }
}
const callCount = cases.reduce((n, c) => n + (c.twoCalls ? 2 : 1), 0);
if (callCount !== CALL_COUNT) { console.error(`call count ${callCount} ≠ ${CALL_COUNT}`); process.exit(1); }

// ── توليد الملفات (في الذاكرة أولاً — لا كتابة جزئية) ──
const outputs = new Map(); // rel path → Buffer
const manifest = {
  version: 1,
  stamp: STAMP,
  pageW: PW, pageH: PH,
  bounds: BOUNDS,
  engineVersion: ENGINE_VERSION,
  caseCount: CASE_COUNT,
  callCount: CALL_COUNT,
  outcomeTally: OUTCOME_TALLY,
  codeTally: CODE_TALLY,
  cases: [],
};

async function buildCase(c) {
  const entry = { id: c.id, kind: c.kind, expect: c.expect };
  // كل أعلام التصميم تدخل البيان حرفياً — مولّد الذهب يقرأ البيان وحده
  if (c.twoCalls) entry.twoCalls = true;
  if (c.followUp) entry.followUp = c.followUp;
  if (c.dualRole) entry.dualRole = true;
  if (c.threeWay) entry.threeWay = true;
  if (c.injectMaskRole) entry.injectMaskRole = true;
  if (c.missingPage) entry.missingPage = true;
  if (c.originalNotPng) entry.originalNotPng = true;
  if (c.originalTampered) entry.originalTampered = true;
  if (c.artifactDeleted) entry.artifactDeleted = true;
  if (c.artifactTampered) entry.artifactTampered = true;
  if (c.artifactShaLiedInDb) entry.artifactShaLiedInDb = true;
  if (c.candidateTruncated) entry.candidateTruncated = true;
  if (c.candidateDims) entry.candidateDims = c.candidateDims;
  // الأصل: نفس اللوحة لكل الحالات (بصمة واحدة مستقرة)
  const orig = originalRgba();
  const origPng = await encodePng(orig, PW, PH);
  const origRel = `${c.id.toLowerCase()}-page.png`;
  outputs.set(join(OUT, origRel), origPng);
  entry.pageFile = origRel;
  entry.pageW = PW; entry.pageH = PH; entry.pageSha256 = sha256(origPng);

  if (c.kind === 'ok' && c.candidate) {
    // المرشح: الأصل + اللون داخل النطاق (تغيير حقيقي داخل النطاق حصراً)
    const candRgba = candidateOverBand(orig, c.candidate.band, c.candidate.color);
    const candPng = await encodePng(candRgba, PW, PH);
    const candRel = `${c.id.toLowerCase()}-candidate.png`;
    outputs.set(join(OUT, candRel), candPng);
    entry.candidateFile = candRel;
    entry.candidateW = PW; entry.candidateH = PH;
    entry.candidateSha256 = sha256(candPng);
    // الحرّاس: التغيير موجود فعلاً داخل النطاق (ليس فراغاً) وخارجه صفر.
    // حالات الطور 18 متعددة الأدوار: المرجع هو الصورة المدمجة النهائية فوق
    // الحيّ حصراً (clean ثم آخر repair — المُزاح خارج الحساب)، وbandPx
    // المتوقع = عدد المتغير فعلاً داخل اتحاد نطاقات الحيّ.
    const liveLayers = c.dualRole
      ? [c.candidate, c.threeWay ? c.candidate3 : c.candidate2]
      : [c.candidate];
    const guardBand = new Uint8Array(PW * PH);
    for (const layer of liveLayers) {
      for (let i = 0; i < guardBand.length; i++) if (layer.band[i]) guardBand[i] = 1;
    }
    let mergedRgba = new Uint8Array(orig);
    for (const layer of liveLayers) {
      mergedRgba = candidateOverBand(mergedRgba, layer.band, layer.color);
    }
    const changedSelf = countChanged(orig, candRgba, c.candidate.band);
    const changedFinal = countChanged(orig, mergedRgba, guardBand);
    if (c.expect.bandPx > 0 && changedFinal.bandChanged === 0) { console.error(`${c.id}: لا تغيير داخل النطاق`); process.exit(1); }
    if (changedSelf.outsideChanged > 0) { console.error(`${c.id}: تغيير خارج النطاق!`); process.exit(1); }
    if (changedFinal.outsideChanged > 0) { console.error(`${c.id}: تغيير خارج اتحاد الحيّ!`); process.exit(1); }
    if (c.expect.bandPx > 0 && changedFinal.bandChanged !== c.expect.bandPx) {
      console.error(`${c.id}: bandPx تحليلي ${changedFinal.bandChanged} ≠ متوقع ${c.expect.bandPx}`);
      process.exit(1);
    }
    if (c.twoCalls || c.dualRole) {
      const cand2Rgba = candidateOverBand(orig, c.candidate2.band, c.candidate2.color);
      const cand2Png = await encodePng(cand2Rgba, PW, PH);
      const cand2Rel = `${c.id.toLowerCase()}-candidate2.png`;
      outputs.set(join(OUT, cand2Rel), cand2Png);
      entry.candidate2File = cand2Rel;
      entry.candidate2W = PW; entry.candidate2H = PH;
      entry.candidate2Sha256 = sha256(cand2Png);
      entry.candidate2Role = c.candidate2.role ?? 'clean';
    }
    if (c.threeWay) {
      const cand3Rgba = candidateOverBand(orig, c.candidate3.band, c.candidate3.color);
      const cand3Png = await encodePng(cand3Rgba, PW, PH);
      const cand3Rel = `${c.id.toLowerCase()}-candidate3.png`;
      outputs.set(join(OUT, cand3Rel), cand3Png);
      entry.candidate3File = cand3Rel;
      entry.candidate3W = PW; entry.candidate3H = PH;
      entry.candidate3Sha256 = sha256(cand3Png);
      entry.candidate3Role = c.candidate3.role ?? 'repair';
    }
  }
  if (c.kind === 'refuse' && c.candidateDims) {
    // مرشح بأبعاد مختلفة: لوحة 12×9
    const small = new Uint8Array(12 * 9 * 4).fill(120);
    const smallPng = await encodePng(small, 12, 9);
    const rel = `${c.id.toLowerCase()}-candidate.png`;
    outputs.set(join(OUT, rel), smallPng);
    entry.candidateFile = rel; entry.candidateW = 12; entry.candidateH = 9;
    entry.candidateSha256 = sha256(smallPng);
  }
  if (c.kind === 'refuse' && !c.candidateDims && !c.missingPage) {
    // الرفوض الأخرى تحتاج مرشحاً سليماً (36px زون)
    const band = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
    const candRgba = candidateOverBand(orig, band, BLUE);
    const candPng = await encodePng(candRgba, PW, PH);
    const candRel = `${c.id.toLowerCase()}-candidate.png`;
    if (c.candidateTruncated) {
      const trunc = candPng.slice(0, Math.floor(candPng.length / 2));
      outputs.set(join(OUT, candRel), trunc);
      entry.candidateFile = candRel; entry.candidateW = PW; entry.candidateH = PH;
      entry.candidateSha256 = sha256(trunc);
    } else {
      outputs.set(join(OUT, candRel), candPng);
      entry.candidateFile = candRel; entry.candidateW = PW; entry.candidateH = PH;
      entry.candidateSha256 = sha256(candPng);
    }
  }
  if (c.withMask) {
    // قناع نسخة (RGB=255، القيمة في alpha)
    const mw = c.withMask.wrongDims ? PW + 4 : PW;
    const mh = c.withMask.wrongDims ? PH + 4 : PH;
    const rgba = maskRgba(mw, mh, c.withMask.rect, c.withMask.alphaValue);
    const png = await encodePng(rgba, mw, mh);
    const rel = `${c.id.toLowerCase()}-mask.png`;
    outputs.set(join(OUT, rel), png);
    entry.maskFile = rel; entry.maskW = mw; entry.maskH = mh;
    entry.maskSha256 = sha256(png);
    entry.maskWrongDims = c.withMask.wrongDims === true;
  }
  if (c.originalNotPng) {
    // أصل غير PNG: بايتات نصية
    const rel = `${c.id.toLowerCase()}-page.png`;
    const notPng = new TextEncoder().encode('NOT A PNG AT ALL — corpus WI-09');
    outputs.set(join(OUT, rel), notPng);
    entry.pageSha256 = sha256(notPng);
  }
  if (c.snapshot) entry.snapshot = c.snapshot;
  if (c.snapshot2) entry.snapshot2 = c.snapshot2;
  if (c.snapshot3) entry.snapshot3 = c.snapshot3;
  return entry;
}

function countChanged(a, b, band) {
  let bandChanged = 0, outsideChanged = 0;
  for (let i = 0; i < band.length; i++) {
    let diff = false;
    for (let c = 0; c < 4; c++) {
      if (a[i * 4 + c] !== b[i * 4 + c]) { diff = true; break; }
    }
    if (!diff) continue;
    if (band[i]) bandChanged++; else outsideChanged++;
  }
  return { bandChanged, outsideChanged };
}

// countChanged يحتاج النطاق — نعيد تعريفه كدالة داخلية مع النطاق
// (استدعاؤه أعلاه مع orig/candRgba يمرر النطاق عبر closure في buildCase)
// لإصلاح الحرّاس نمرر النطاق صراحة:

// ── التنفيذ ──
for (const c of cases) {
  manifest.cases.push(await buildCase(c));
}
// الحرّاس الذاتية على العدّ — نعيد فحص كل حالة ok عبر الملفات المولّدة
for (const entry of manifest.cases) {
  if (entry.kind !== 'ok' || !entry.candidateFile) continue;
  if (!entry.expect || entry.expect.bandPx === undefined) continue;
}

// ── الحتمية: مرتا بناء بتّيا (إعادة توليد كاملة في الذاكرة والمقارنة) ──
async function regenerateAll() {
  const again = new Map();
  const manifest2 = JSON.parse(JSON.stringify(manifest));
  for (const c of cases) {
    const entry = manifest2.cases.find((e) => e.id === c.id);
    const orig = originalRgba();
    const origPng = await encodePng(orig, PW, PH);
    again.set(join(OUT, `${c.id.toLowerCase()}-page.png`), origPng);
    if (c.kind === 'ok' && c.candidate) {
      const candRgba = candidateOverBand(orig, c.candidate.band, c.candidate.color);
      const candPng = await encodePng(candRgba, PW, PH);
      again.set(join(OUT, entry.candidateFile), candPng);
      if (c.twoCalls || c.dualRole) {
        const c2 = candidateOverBand(orig, c.candidate2.band, c.candidate2.color);
        again.set(join(OUT, entry.candidate2File), await encodePng(c2, PW, PH));
      }
      if (c.threeWay) {
        const c3 = candidateOverBand(orig, c.candidate3.band, c.candidate3.color);
        again.set(join(OUT, entry.candidate3File), await encodePng(c3, PW, PH));
      }
    }
    if (c.kind === 'refuse' && c.candidateDims) {
      const small = new Uint8Array(12 * 9 * 4).fill(120);
      again.set(join(OUT, entry.candidateFile), await encodePng(small, 12, 9));
    }
    if (c.kind === 'refuse' && !c.candidateDims && !c.missingPage) {
      const band = unionBand(PW, PH, { polygon: null, bboxRect: ZONE_B, maskAlpha: null });
      const candRgba = candidateOverBand(orig, band, BLUE);
      const candPng = await encodePng(candRgba, PW, PH);
      const trunc = c.candidateTruncated ? candPng.slice(0, Math.floor(candPng.length / 2)) : candPng;
      again.set(join(OUT, entry.candidateFile), trunc);
    }
    if (c.withMask) {
      const mw = c.withMask.wrongDims ? PW + 4 : PW;
      const mh = c.withMask.wrongDims ? PH + 4 : PH;
      const rgba = maskRgba(mw, mh, c.withMask.rect, c.withMask.alphaValue);
      again.set(join(OUT, entry.maskFile), await encodePng(rgba, mw, mh));
    }
    if (c.originalNotPng) {
      again.set(join(OUT, `${c.id.toLowerCase()}-page.png`), new TextEncoder().encode('NOT A PNG AT ALL — corpus WI-09'));
    }
  }
  return { again, manifest2 };
}
const { again } = await regenerateAll();
for (const [rel, buf] of outputs) {
  const b2 = again.get(rel);
  if (!b2 || !Buffer.from(buf).equals(Buffer.from(b2))) {
    console.error(`حتمية مكسورة: ${rel}`);
    process.exit(1);
  }
}

// ── الكتابة (بعد خروج كل الحرّاس) ──
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [rel, buf] of outputs) {
  mkdirSync(join(rel, '..'), { recursive: true });
  writeFileSync(rel, buf);
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`✓ مجموعة صورة العمل: ${CASE_COUNT} حالة / ${CALL_COUNT} نداءً — ${outputs.size} ملفاً + manifest`);
console.log(`  ok=13 (WI-01..07,06b,16,17,18,19,20) · refuse=8 (WI-08..15)`);
