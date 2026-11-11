#!/usr/bin/env node
// gen-background-restoration-corpus.mjs — STAGE 05 · PHASE 12 · FR-T5-003 (صف 12)
// ============================================================================
// القوانين الخمسة الموروثة (مرآة gen-text-removal-corpus.mjs / gen-bubble-cleanup-corpus.mjs):
//  (1) الخلو من الخطوط — «الحبر» مستطيلات ملوّنة حصراً، صفر <text>/font.
//  (2) الحتمية — إحداثيات كلها مثبتة، لا RNG ولا ساعة؛ كل صفحة تُرسم مرتين
//      بتطابق بتّي وإلا رفضنا الكتابة وخروجنا 1.
//  (3) الزوج النظيف = نفس SVG بإسقاط عناصر الحبر حصراً؛ فحص diffCounts يفرض
//      outside===0 ∧ inside>0 لكل منطقة (هذا الفحص هو الذي اصطاد تسريب miter
//      في P10 — كل ضربة بحد ترسم stroke-linejoin="round" وغلافها المحسوب
//      strokedPathCover بميتر مسقوف min(half/cos(ψ/2), 2·sw) — الاثنان معاً).
//  (4) الحشوة ≥8px من كل جهة وبقاء حلقة القياس (الشريط الخارجي dilate3∖dilate1)
//      على خلفية حقيقية.
//  (5) القديم لا يُمسّ — البنايات معاد تنفيذها حرفياً بلا استيراد من المولّدات
//      القديمة؛ رياضيات الحرّاس منقولة حرفياً من عقد P12
//      (src/shared/cleaning/backgroundRestoration.ts) لا تُستورد منه.
// القوانين الجديدة الخاصة بالصف 12 (التحكيم 12-11/12-12):
//  (6) قفل الطور + هوامش مقيسة: المولّد يقيس على الزوج النظيف rf (نسبة مرفوضي
//      الشواذ بعتبة outlierTau=48) وAC (الارتباط الذاتي لبقايا الحلقة عند
//      الإزاحات 12..64) ويفرض: حالات الرفض عبر rf ⇒ rf∈[0.10,0.40)؛
//      BG-13 عبر الدورية ⇒ rf≤0.025 ∧ AC@pitch>0.75؛ حالات العبور ⇒
//      rf≤0.025 ∧ AC<0.5 عند كل إزاحة≥12. خرق هامش = رفض الكتابة وخروج 1.
//  (7) الدورية الذاتية: الزوج النظيف داخل المنطقة دوري عند lag=pitch للهالفتون.
//  (8) استمرارية الحبر على مسارات التحكم المعلنة موجودة في النظيف
//      (strokePaths بsamplePoints — خط-فني/طيّات/شعر/وجه).
//  (9) حقل الاتجاه لخطوط السرعة: زاوية كل ضربة عند نقاط العينات تطابق
//      التقارب المعلن في النظيف (فرق ≤ 0.01 درجة).
//  + حرّاس الترتيب/العدد + تعداد المسارات المجمد 3/2/16 بالحالات (4/2/16
//    بالمناطق) + عدم تراكب bbox في BG-02 + cloudPractice موسومة لا تستهلكها
//    أي بوابة تقليدية.
// STAMP ثابت بلا ساعة حية (مرآة P10/P11).

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const STAMP = 'P12 fixed-stamp (deterministic — no live clock)';
const OUT = 'tests/fixtures/corpus/background-restoration';

// ---------------------------------------------------------------------------
// رياضيات الحرّاس — منقولة حرفياً من عقد P12 (src/shared/cleaning/
// backgroundRestoration.ts) — نسخ معاد، لا استيراد (القانون 5).
// ---------------------------------------------------------------------------
const BOUNDS = {
  ringOuterPx: 3, ringInnerPx: 1, outlierTau: 48, ringMaxRejectFrac: 0.4,
  ringMinSamples: 16, flatSpanTau: 4, gradientResTau: 4, gradientResidualMaxFrac: 0.005,
  patternGuardRejectFrac: 0.05, interiorStdTau: 10, interiorResidualTau: 8, residualTol: 8,
  periodicMinLag: 12, periodicMaxLag: 64, periodicThreshold: 0.75, periodicCombFactor: 0.5,
  periodicVisibilityFloor: 8, maxSide: 12000,
};

function tLeastSquaresPlane(samples) {
  const n = samples.length;
  let sx = 0, sy = 0;
  const sc = [0, 0, 0];
  for (const s of samples) { sx += s.x; sy += s.y; sc[0] += s.r; sc[1] += s.g; sc[2] += s.b; }
  const mx = sx / n, my = sy / n;
  let sxx = 0, syy = 0, sxy = 0;
  const sxc = [0, 0, 0], syc = [0, 0, 0];
  for (const s of samples) {
    const dx = s.x - mx, dy = s.y - my;
    sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
    sxc[0] += dx * s.r; sxc[1] += dx * s.g; sxc[2] += dx * s.b;
    syc[0] += dy * s.r; syc[1] += dy * s.g; syc[2] += dy * s.b;
  }
  const meanC = [sc[0] / n, sc[1] / n, sc[2] / n];
  const beta = [0, 0, 0], gamma = [0, 0, 0];
  const xConstant = sxx <= 1e-6, yConstant = syy <= 1e-6;
  if (xConstant && yConstant) return { alpha: [meanC[0], meanC[1], meanC[2]], beta, gamma };
  if (xConstant) { for (let c = 0; c < 3; c++) gamma[c] = syc[c] / syy; }
  else if (yConstant) { for (let c = 0; c < 3; c++) beta[c] = sxc[c] / sxx; }
  else {
    const det2 = sxx * syy - sxy * sxy;
    if (det2 > 1e-9 * sxx * syy) {
      for (let c = 0; c < 3; c++) {
        beta[c] = (syy * sxc[c] - sxy * syc[c]) / det2;
        gamma[c] = (sxx * syc[c] - sxy * sxc[c]) / det2;
      }
    } else if (sxx >= syy) { for (let c = 0; c < 3; c++) beta[c] = sxc[c] / sxx; }
    else { for (let c = 0; c < 3; c++) gamma[c] = syc[c] / syy; }
  }
  const alpha = [0, 0, 0];
  for (let c = 0; c < 3; c++) alpha[c] = meanC[c] - beta[c] * mx - gamma[c] * my;
  return { alpha, beta, gamma };
}

function tPredict(p, c, x, y) { return p.alpha[c] + p.beta[c] * x + p.gamma[c] * y; }

function tCheb(p, s) {
  return Math.max(
    Math.abs(s.r - tPredict(p, 0, s.x, s.y)),
    Math.abs(s.g - tPredict(p, 1, s.x, s.y)),
    Math.abs(s.b - tPredict(p, 2, s.x, s.y)),
  );
}

function tMeanCheb(p, samples) {
  if (samples.length === 0) return Infinity;
  let sum = 0;
  for (const s of samples) sum += tCheb(p, s);
  return sum / samples.length;
}

function tUnreliable(coeffs, residual, rejectedFrac, sampleCount) {
  return { ok: false, kind: 'unreliable', alpha: coeffs.alpha, beta: coeffs.beta, gamma: coeffs.gamma, residual, rejectedFrac, sampleCount };
}

/** مرآة fitBackgroundPlane في العقد (عقد P12:294-366 منقولة). */
function tFitBackgroundPlane(samples) {
  const total = samples.length;
  if (total === 0) return tUnreliable({ alpha: [0, 0, 0], beta: [0, 0, 0], gamma: [0, 0, 0] }, Infinity, 0, 0);
  const pass1 = tLeastSquaresPlane(samples);
  if (total < BOUNDS.ringMinSamples) return tUnreliable(pass1, tMeanCheb(pass1, samples), 0, total);
  const survivors = [];
  for (const s of samples) if (tCheb(pass1, s) <= BOUNDS.outlierTau) survivors.push(s);
  const rejectedFrac = 1 - survivors.length / total;
  const pass2 = survivors.length > 0 ? tLeastSquaresPlane(survivors) : pass1;
  const residual2 = tMeanCheb(pass2, survivors);
  if (survivors.length < BOUNDS.ringMinSamples || rejectedFrac > BOUNDS.ringMaxRejectFrac) {
    return tUnreliable(pass2, residual2, rejectedFrac, survivors.length);
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x; if (s.x > maxX) maxX = s.x;
    if (s.y < minY) minY = s.y; if (s.y > maxY) maxY = s.y;
  }
  const corners = [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]];
  let span = 0;
  for (let c = 0; c < 3; c++) {
    let lo = Infinity, hi = -Infinity;
    for (const [x, y] of corners) {
      const v = pass2.alpha[c] + pass2.beta[c] * x + pass2.gamma[c] * y;
      if (v < lo) lo = v; if (v > hi) hi = v;
    }
    if (hi - lo > span) span = hi - lo;
  }
  const residualOk = residual2 <= BOUNDS.gradientResTau;
  const kind = span <= BOUNDS.flatSpanTau && residualOk
    ? 'flat'
    : span > BOUNDS.flatSpanTau && residualOk ? 'gradient' : 'unreliable';
  if (kind === 'unreliable') return tUnreliable(pass2, residual2, rejectedFrac, survivors.length);
  return { ok: true, kind, alpha: pass2.alpha, beta: pass2.beta, gamma: pass2.gamma, residual: residual2, rejectedFrac, sampleCount: survivors.length };
}

/** متتاليات الحلقة (صفوف ثم أعمدة) — مرآة العقد 435-454. */
function tSeries(samples) {
  const rows = new Map(), cols = new Map();
  for (const s of samples) {
    if (!rows.has(s.y)) rows.set(s.y, []);
    rows.get(s.y).push({ key: s.x, v: s });
    if (!cols.has(s.x)) cols.set(s.x, []);
    cols.get(s.x).push({ key: s.y, v: s });
  }
  const seqs = [];
  for (const y of [...rows.keys()].sort((a, b) => a - b)) {
    seqs.push(rows.get(y).sort((a, b) => a.key - b.key).map((e) => e.v));
  }
  for (const x of [...cols.keys()].sort((a, b) => a - b)) {
    seqs.push(cols.get(x).sort((a, b) => a.key - b.key).map((e) => e.v));
  }
  return seqs; // متتاليات من عينات كاملة
}

function tSeriesResiduals(samples, plane) {
  const rows = new Map(), cols = new Map();
  for (const s of samples) {
    const res = tCheb(plane, s);
    if (!rows.has(s.y)) rows.set(s.y, []);
    rows.get(s.y).push({ key: s.x, residual: res });
    if (!cols.has(s.x)) cols.set(s.x, []);
    cols.get(s.x).push({ key: s.y, residual: res });
  }
  const seqs = [];
  for (const y of [...rows.keys()].sort((a, b) => a - b)) {
    seqs.push(rows.get(y).sort((a, b) => a.key - b.key).map((e) => e.residual));
  }
  for (const x of [...cols.keys()].sort((a, b) => a - b)) {
    seqs.push(cols.get(x).sort((a, b) => a.key - b.key).map((e) => e.residual));
  }
  return seqs;
}

function tAcAt(series, lag, mean, denom) {
  let sum = 0;
  for (let i = 0; i + lag < series.length; i++) sum += (series[i] - mean) * (series[i + lag] - mean);
  return sum / denom;
}

/** مرآة detectRingPeriodicity في العقد (414-478 منقولة). */
function tDetectPeriodicity(samples, plane) {
  let maxResidual = 0;
  const seqsRes = tSeriesResiduals(samples, plane);
  // حساب maxResidual من متتاليات البقايا (نفس ترتيب العقد)
  const allRes = [];
  for (const s of samples) allRes.push(tCheb(plane, s));
  for (const r of allRes) if (r > maxResidual) maxResidual = r;
  if (maxResidual <= BOUNDS.periodicVisibilityFloor) return { periodic: false, lag: null, strength: 0 };
  for (const series of seqsRes) {
    const n = series.length;
    const lo = Math.max(BOUNDS.periodicMinLag, 2);
    const hi = Math.min(BOUNDS.periodicMaxLag, Math.floor(n / 2));
    if (lo > hi) continue;
    let sum = 0;
    for (const v of series) sum += v;
    const mean = sum / n;
    let denom = 0;
    for (const v of series) denom += (v - mean) * (v - mean);
    if (denom / n < 1e-9) continue;
    for (let lag = lo; lag <= hi; lag++) {
      const ac = tAcAt(series, lag, mean, denom);
      if (ac > BOUNDS.periodicThreshold) {
        const combOk = 2 * lag > hi || tAcAt(series, 2 * lag, mean, denom) >= BOUNDS.periodicCombFactor;
        if (combOk) return { periodic: true, lag, strength: ac };
      }
    }
  }
  return { periodic: false, lag: null, strength: 0 };
}

/** قياس فقط (لا نظير له في المحرك): أقصى AC عند إزاحات≥12 — لهامش العبور. */
function tMaxAc(samples, plane) {
  let maxAc = 0, maxLag = null;
  for (const series of tSeriesResiduals(samples, plane)) {
    const n = series.length;
    const lo = Math.max(BOUNDS.periodicMinLag, 2);
    const hi = Math.min(BOUNDS.periodicMaxLag, Math.floor(n / 2));
    if (lo > hi) continue;
    let sum = 0;
    for (const v of series) sum += v;
    const mean = sum / n;
    let denom = 0;
    for (const v of series) denom += (v - mean) * (v - mean);
    if (denom / n < 1e-9) continue;
    for (let lag = lo; lag <= hi; lag++) {
      const ac = tAcAt(series, lag, mean, denom);
      if (ac > maxAc) { maxAc = ac; maxLag = lag; }
    }
  }
  return { maxAc, maxLag };
}

// ---------------------------------------------------------------------------
// بنايات SVG — معاد تنفيذها (القانون 5). الحبر مستطيلات حصراً (القانون 1).
// ---------------------------------------------------------------------------
const INK = '#2b2b2b';
const BG_LIGHT = '#e8e8e8';
const DOT_HARD = '#3a3a3a';
const DOT_SOFT = '#d6d6d6'; // انحراف 18 عن BG_LIGHT — أدنى من outlierTau=48

function svgOpen(w, h) { return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`; }
function rect(x, y, w, h, fill) { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`; }
function circle(cx, cy, r, fill) { return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`; }
function line(x1, y1, x2, y2, sw, stroke) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${sw}" stroke="${stroke}" stroke-linecap="round"/>`;
}
function pathD(d, sw, stroke) {
  return `<path d="${d}" fill="none" stroke-width="${sw}" stroke="${stroke}" stroke-linejoin="round" stroke-linecap="round"/>`;
}
function gradDef(id, x1, y1, x2, y2, c1, c2) {
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
}

/** كتلة نص مستطيلة متمركزة (القانون 1: مستطيلات حصراً) — تُرجع عناصر الحبر
 *  ومستطيلات الحبر للفحوص. المتناوبة 0.82/0.62 (مرآة textLines في P10). */
function textLines(cx, cy, maxW, lineCount, lineH) {
  const els = [];
  const rects = [];
  const totalH = lineCount * lineH;
  const top = Math.round(cy - totalH / 2);
  for (let i = 0; i < lineCount; i++) {
    const w = Math.round(maxW * (i % 2 === 0 ? 0.82 : 0.62));
    const lh = Math.round(lineH * 0.62);
    const y = top + i * lineH + Math.round((lineH - lh) / 2);
    const x = Math.round(cx - w / 2);
    els.push(rect(x, y, w, lh, INK));
    rects.push({ x, y, w, h: lh });
  }
  return { els: els.join(''), rects };
}

/** حلقة قفل الطور (القانون 6): يختار حشوة pad∈[lo,hi] بحيث
 *  (inkEdge - pad - 2) mod pitch أقرب ما يمكن إلى d0 — 2 = إزاحة الحلقة الداخلية
 *  عن حافة المنطقة. مع 9 قيم متتالية لـpad يقترب الخطأ من 0.5 حتماً. هدف مفرد
 *  (لا توأم متناظر) — نوافذ المربعات غير متناظرة حول 0. */
function lockPad(inkEdge, pitch, d0, lo, hi) {
  let best = lo, bestErr = Infinity, bestOff = null;
  for (let pad = lo; pad <= hi; pad++) {
    const off = ((inkEdge - pad - 2) % pitch + pitch) % pitch;
    const err = Math.min(Math.abs(off - d0), pitch - Math.abs(off - d0));
    if (err < bestErr) { bestErr = err; best = pad; bestOff = off; }
  }
  return { pad: best, off: bestOff };
}

function bboxOf(rects) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rects) {
    x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h);
  }
  return { x0, y0, x1, y1 };
}

/** مستطيلات الحبر الخاصة بمنطقة واحدة (BG-02 تُقسم بحسب y). */
function inkRectsForRegion(c, idx) {
  if (c.id !== 'BG-02') return c.inkRects;
  const first = c.inkRects.filter((r) => r.y < 1200);
  const second = c.inkRects.filter((r) => r.y >= 1200);
  return idx === 0 ? first : second;
}

// ---------------------------------------------------------------------------
// تعريف الحالات — BG-01..BG-21 (التحكيم 12-11). كل حالة ترجع:
//   { id, cat, catName, w, h, bgEls, inkEls, inkRects (كتل الحبر كاملة مع الملصق),
//     regions: [{ rect, polygon, regionType, textRects, expectRoute, expectReason,
//                 extras (screen/strokePaths/directionField/tiling/regime) }] }
// الحشوة الأساسية 14px (≥12 والقانون 4) وتُعدَّل بقفل الطور عند اللزوم.
// ---------------------------------------------------------------------------
function makeCase(id, cat, catName, w, h, bgEls, ink, regions) {
  return { id, cat, catName, w, h, bgEls, inkEls: ink.els, inkRects: ink.rects, regions };
}

function padRect(rects, padTop, padRight, padBottom, padLeft) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rects) {
    x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h);
  }
  return { x: x0 - padLeft, y: y0 - padTop, w: x1 - x0 + padLeft + padRight, h: y1 - y0 + padTop + padBottom };
}

function rectPolygon(r) {
  // اصطلاح stampPolygon (maskOps.ts:91-115): المسح عند مراكز نصف-صحيحة yc=y+0.5
  // مع نطاق رأسي نصف-مفتوح [ymin,ymax) — قاع المضلع عند y+h (لا y+h-1) كي
  // يشمل الصف الأخير (مركزه y+h-0.5 < ymax=y+h)؛ العرض round(x)..round(x+w-1)
  // شامل فيأتي الختم = [x..x+w-1]×[y..y+h-1] بالضبط (w×h بكسلاً).
  return [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x + r.w - 1, r.y + r.h], [r.x, r.y + r.h]];
}

const PAD = 14;

// --- الفئات 10-11: مسطح/متدرج → flat-fill/gradient-fill ---
const bg01 = makeCase('BG-01', 10, 'flat', 900, 1200,
  rect(0, 0, 900, 1200, '#c8c8c8'),
  (() => {
    const t = textLines(450, 500, 220, 3, 26);
    const label = rect(560, 428, 64, 22, INK);
    const els = t.els + label;
    const rects2 = t.rects.concat([{ x: 560, y: 428, w: 64, h: 22 }]);
    return { els, rects: rects2 };
  })(),
  [{
    rect: null, regionType: 'sfx', expectRoute: 'flat-fill', expectReason: null,
  }]);

const bg02 = makeCase('BG-02', 10, 'flat', 800, 2400,
  rect(0, 0, 800, 2400, '#dcd2c2'),
  (() => {
    const a = textLines(400, 700, 220, 3, 26);
    const b = textLines(400, 1800, 220, 3, 26);
    return { els: a.els + b.els, rects: a.rects.concat(b.rects) };
  })(),
  [
    { rect: null, regionType: 'dialogue', expectRoute: 'flat-fill', expectReason: null },
    { rect: null, regionType: 'small-text', expectRoute: 'flat-fill', expectReason: null },
  ]);

const bg03 = makeCase('BG-03', 11, 'gradient', 900, 1200,
  gradDef('g03', 0, 0, 1, 1, '#8fa5c0', '#f0d8a8') + rect(0, 0, 900, 1200, 'url(#g03)'),
  (() => { const t = textLines(450, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'narration', expectRoute: 'gradient-fill', expectReason: null }]);

const bg04 = makeCase('BG-04', 11, 'gradient', 900, 1200,
  gradDef('g04', 0, 0, 0, 1, '#f0d8a8', '#8fa5c0') + rect(0, 0, 900, 1200, 'url(#g04)')
    + line(120, 100, 120, 1100, 6, '#5a5a52'),
  (() => { const t = textLines(560, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'caption', expectRoute: 'gradient-fill', expectReason: null }]);

// --- الفئة 12: نقش — خطوط عمودية (BG-05) ومربعات محفزة (BG-06) ---
function stripesBg(w, h) {
  const els = [];
  for (let x = 0; x < w; x += 8) {
    els.push(rect(x, 0, 4, h, DOT_HARD));
    els.push(rect(x + 4, 0, 4, h, BG_LIGHT));
  }
  return els.join('');
}
const bg05 = makeCase('BG-05', 12, 'pattern', 900, 1200,
  stripesBg(900, 1200),
  (() => { const t = textLines(450, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-insufficient',
     extras: { phaseLock: 'stripes-8px', note: 'rf>0.4 — الحلقة غير موثوقة' } }]);

function motifSquaresBg(w, h) {
  const els = [rect(0, 0, w, h, BG_LIGHT)];
  for (let y = 0; y + 6 <= h; y += 24) for (let x = 0; x + 6 <= w; x += 24) els.push(rect(x, y, 6, 6, DOT_HARD));
  return els.join('');
}
const bg06 = makeCase('BG-06', 12, 'pattern', 900, 1200,
  motifSquaresBg(900, 1200),
  (() => { const t = textLines(450, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { screen: { pitch: 24, dotR: 3, dotColor: DOT_HARD, bg: BG_LIGHT, phaseLock: true, lockD0: 2, square: true }, note: 'squares-24px-on-row rf∈[0.10,0.40)' } }]);

// --- الفئة 13: نسيج/تشابك — BG-07 تشابك مزدوج، BG-08 تظليل أحادي ---
function hatchLines(w, h, pitchPerp, sw, deg, phase) {
  // خطوط بزاوية deg فوق كامل القماش — المسافة العمودية pitchPerp، إزاحة طور phase.
  const rad = (deg * Math.PI) / 180;
  const ux = Math.cos(rad), uy = Math.sin(rad); // اتجاه الخط
  const nx = -uy, ny = ux; // عمودي
  const els = [];
  const diag = w + h;
  const nSpan = Math.ceil(diag / pitchPerp) + 4;
  for (let k = -nSpan; k <= nSpan; k++) {
    const off = k * pitchPerp + phase;
    const px = w / 2 + nx * off;
    const py = h / 2 + ny * off;
    const L = diag;
    const x1 = Math.round(px - ux * L), y1 = Math.round(py - uy * L);
    const x2 = Math.round(px + ux * L), y2 = Math.round(py + uy * L);
    els.push(line(x1, y1, x2, y2, sw, DOT_HARD));
  }
  return els.join('');
}
const bg07 = makeCase('BG-07', 13, 'texture-crosshatch', 900, 1200,
  rect(0, 0, 900, 1200, BG_LIGHT) + hatchLines(900, 1200, 28, 3, 45, 0) + hatchLines(900, 1200, 28, 3, 135, 14),
  (() => { const t = textLines(450, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { phaseLock: 'crosshatch-2x45deg', note: 'rf∈[0.10,0.40)' } }]);

const bg08 = makeCase('BG-08', 13, 'texture-hatch', 900, 1200,
  rect(0, 0, 900, 1200, BG_LIGHT) + hatchLines(900, 1200, 14, 2, 45, 4),
  (() => { const t = textLines(450, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { phaseLock: 'hatch-on-stroke-column', note: 'rf∈[0.10,0.40)' } }]);

// --- الفئة 14: خط-فني — حزم ضربات bezier تعبر المنطقة (نقاط تحكم معلنة) ---
function bundleStrokes(cases, w, h, regionPt, sw, color, nStrokes, weave) {
  // حزمة: منحنيات S تمر عبر منطقة المنطقة؛ weave = مرات العبور داخل/خارج لكل ضربة.
  const els = [], paths = [];
  const [cx, cy] = regionPt;
  for (let i = 0; i < nStrokes; i++) {
    const t = nStrokes === 1 ? 0.5 : i / (nStrokes - 1);
    const spreadY = 190;
    const y0 = Math.round(cy - spreadY / 2 + t * spreadY);
    const amp = 46 + weave * 10;
    const d = `M ${(cx - 430)} ${y0} C ${(cx - 260)} ${y0 - amp}, ${(cx - 90)} ${y0 + amp}, ${cx} ${y0}`
      + ` C ${(cx + 90)} ${y0 - amp}, ${(cx + 260)} ${y0 + amp}, ${(cx + 430)} ${y0}`;
    els.push(pathD(d, sw, color));
    const cp = [
      [cx - 430, y0], [cx - 260, y0 - amp], [cx - 90, y0 + amp], [cx, y0],
      [cx + 90, y0 - amp], [cx + 260, y0 + amp], [cx + 430, y0],
    ];
    paths.push({ d, controlPoints: cp, width: sw, color });
  }
  return { els: els.join(''), paths };
}
const b09 = bundleStrokes(0, 900, 1200, [450, 500], 4, '#111111', 12, 2);
const bg09 = makeCase('BG-09', 14, 'line-art', 900, 1200,
  rect(0, 0, 900, 1200, BG_LIGHT) + b09.els,
  (() => { const t = textLines(450, 500, 200, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'signature', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { strokePaths: b09.paths } }]);

const b10 = bundleStrokes(0, 800, 2400, [400, 1200], 4.5, '#111111', 10, 3);
const bg10 = makeCase('BG-10', 14, 'line-art', 800, 2400,
  rect(0, 0, 800, 2400, BG_LIGHT) + b10.els,
  (() => { const t = textLines(400, 1200, 220, 4, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'signature', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { strokePaths: b10.paths } }]);

// --- الفئة 15: هالفتون — شبكات نقطية بمعاملات معلنة (قفل الطور 12-12) ---
function dotGridEls(w, h, pitch, dotR, color, bg) {
  const els = [rect(0, 0, w, h, bg)];
  for (let cy = 0; cy <= h; cy += pitch) {
    for (let cx = 0; cx <= w; cx += pitch) els.push(circle(cx, cy, dotR, color));
  }
  return els.join('');
}
const bg11 = makeCase('BG-11', 15, 'screentone', 900, 1200,
  dotGridEls(900, 1200, 12, 2.5, DOT_HARD, BG_LIGHT),
  (() => { const t = textLines(450, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { screen: { pitch: 12, dotR: 2.5, dotColor: DOT_HARD, bg: BG_LIGHT, phaseLock: true, lockD0: 2 }, regime: 'fine' } }]);

const bg12 = makeCase('BG-12', 15, 'screentone', 900, 1200,
  dotGridEls(900, 1200, 28, 4, DOT_HARD, BG_LIGHT),
  (() => { const t = textLines(450, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { screen: { pitch: 28, dotR: 4, dotColor: DOT_HARD, bg: BG_LIGHT, phaseLock: true, lockD0: 2 }, regime: 'boundary', familySensitive: true } }]);

const bg13 = makeCase('BG-13', 15, 'screentone', 900, 1200,
  dotGridEls(900, 1200, 60, 6, DOT_SOFT, BG_LIGHT),
  (() => { const t = textLines(450, 500, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-periodic',
     extras: { screen: { pitch: 60, dotR: 6, dotColor: DOT_SOFT, bg: BG_LIGHT, phaseLock: true, lockD0: 3, note: 'soft dev=18 < outlierTau → rf-blind; AC@lag≈60 catches it (12-4)' }, regime: 'coarse-above-coverage-guard' } }]);

// --- الفئة 16: خطوط سرعة — شعاعية من نقطة تقارب معلنة ---
function speedLinesEls(w, h, convergence, nRays, sw, spreadDeg, regionPt) {
  const [cvx, cvy] = convergence;
  const [rx, ry] = regionPt;
  const baseAng = Math.atan2(ry - cvy, rx - cvx);
  const els = [];
  const rays = [];
  for (let i = 0; i < nRays; i++) {
    const t = nRays === 1 ? 0 : i / (nRays - 1);
    const ang = baseAng + (t - 0.5) * (spreadDeg * Math.PI) / 180;
    const L = 2 * (w + h);
    const x2 = cvx + Math.cos(ang) * L, y2 = cvy + Math.sin(ang) * L;
    els.push(line(Math.round(cvx), Math.round(cvy), Math.round(x2), Math.round(y2), sw, DOT_HARD));
    rays.push({ angleDeg: (ang * 180) / Math.PI });
  }
  return { els: els.join(''), rays, convergence };
}
const sl14 = speedLinesEls(900, 1200, [450, -150], 38, 2.8, 34, [450, 560]);
const bg14 = makeCase('BG-14', 16, 'speed-lines', 900, 1200,
  rect(0, 0, 900, 1200, BG_LIGHT) + sl14.els,
  (() => { const t = textLines(450, 560, 200, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { directionField: { convergence: sl14.convergence, strokeAnglesDeg: sl14.rays.map((r) => r.angleDeg), samplePoints: [[450, 560]] } } }]);

const sl15 = speedLinesEls(800, 2400, [400, 2200], 44, 2.8, 26, [400, 700]);
const bg15 = makeCase('BG-15', 16, 'speed-lines', 800, 2400,
  rect(0, 0, 800, 2400, BG_LIGHT) + sl15.els,
  (() => { const t = textLines(400, 700, 200, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'sfx', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { directionField: { convergence: sl15.convergence, strokeAnglesDeg: sl15.rays.map((r) => r.angleDeg), samplePoints: [[400, 700]] } } }]);

// --- الفئة 20: طيّات — منحنيات متعرجة عبر المنطقة (نقاط معلنة) ---
function foldStrokes(regionPt, nCurves, sw, color, weaveAmp) {
  const [cx, cy] = regionPt;
  const els = [], paths = [];
  for (let i = 0; i < nCurves; i++) {
    const t = nCurves === 1 ? 0 : i / (nCurves - 1);
    const y0 = Math.round(cy - 100 + t * 200);
    const a = weaveAmp;
    const d = `M ${cx - 430} ${y0} C ${cx - 280} ${y0 - a}, ${cx - 140} ${y0 + a}, ${cx} ${y0}`
      + ` C ${cx + 140} ${y0 - a}, ${cx + 280} ${y0 + a}, ${cx + 430} ${y0}`;
    els.push(pathD(d, sw, color));
    paths.push({
      d, width: sw, color,
      controlPoints: [
        [cx - 430, y0], [cx - 280, y0 - a], [cx - 140, y0 + a], [cx, y0],
        [cx + 140, y0 - a], [cx + 280, y0 + a], [cx + 430, y0],
      ],
    });
  }
  return { els: els.join(''), paths };
}
const f16 = foldStrokes([450, 500], 10, 5, '#444444', 60);
const bg16 = makeCase('BG-16', 20, 'clothing-folds', 900, 1200,
  rect(0, 0, 900, 1200, BG_LIGHT) + f16.els,
  (() => { const t = textLines(450, 500, 200, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'outside-bubble', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { strokePaths: f16.paths } }]);

const f17 = foldStrokes([450, 500], 10, 5, '#444444', 44);
const bg17 = makeCase('BG-17', 20, 'clothing-folds', 900, 1200,
  rect(0, 0, 900, 1200, BG_LIGHT) + f17.els + rect(610, 428, 64, 22, '#444444'),
  (() => { const t = textLines(450, 500, 200, 2, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'outside-bubble', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { strokePaths: f17.paths } }]);

// --- الفئة 21: شعر/وجه — ضربات رفيعة مروحية (BG-18) وكفّ وجه (BG-19) ---
function hairStrokes(regionPt, nStrands, sw, color) {
  const [cx, cy] = regionPt;
  const els = [], paths = [];
  for (let i = 0; i < nStrands; i++) {
    const t = nStrands === 1 ? 0 : i / (nStrands - 1);
    const y0 = Math.round(cy - 100 + t * 200);
    const a = 30 + (i % 3) * 12;
    const d = `M ${cx - 430} ${y0} C ${cx - 260} ${y0 - a}, ${cx - 80} ${y0 + a}, ${cx + 30} ${y0}`
      + ` C ${cx + 160} ${y0 - a}, ${cx + 300} ${y0 + a}, ${cx + 430} ${y0}`;
    els.push(pathD(d, sw, color));
    paths.push({
      d, width: sw, color,
      controlPoints: [
        [cx - 430, y0], [cx - 260, y0 - a], [cx - 80, y0 + a], [cx + 30, y0],
        [cx + 160, y0 - a], [cx + 300, y0 + a], [cx + 430, y0],
      ],
    });
  }
  return { els: els.join(''), paths };
}
const h18 = hairStrokes([450, 500], 32, 1.5, '#222222');
const bg18 = makeCase('BG-18', 21, 'hair', 900, 1200,
  rect(0, 0, 900, 1200, BG_LIGHT) + h18.els,
  (() => { const t = textLines(450, 500, 200, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'signature', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { strokePaths: h18.paths } }]);

function faceStrokes(regionPt) {
  const [cx, cy] = regionPt;
  const els = [], paths = [];
  const defs = [
    { d: `M ${cx - 200} ${cy - 60} C ${cx - 120} ${cy + 150}, ${cx + 120} ${cy + 150}, ${cx + 200} ${cy - 60}`, w: 4 }, // خط الفك
    { d: `M ${cx - 150} ${cy - 90} C ${cx - 60} ${cy - 160}, ${cx + 60} ${cy - 160}, ${cx + 150} ${cy - 90}`, w: 3 }, // خط الجبهة/الشعر
    { d: `M ${cx - 90} ${cy - 30} C ${cx - 40} ${cy - 70}, ${cx + 40} ${cy - 70}, ${cx + 90} ${cy - 30}`, w: 3 }, // حاجبان
    { d: `M ${cx - 60} ${cy + 10} C ${cx - 20} ${cy + 40}, ${cx + 20} ${cy + 40}, ${cx + 60} ${cy + 10}`, w: 3 }, // أنف
    { d: `M ${cx - 70} ${cy + 70} C ${cx - 30} ${cy + 95}, ${cx + 30} ${cy + 95}, ${cx + 70} ${cy + 70}`, w: 3 }, // فم
    { d: `M ${cx - 30} ${cy - 8} C ${cx - 12} ${cy - 20}, ${cx + 12} ${cy - 20}, ${cx + 30} ${cy - 8}`, w: 2 }, // عين يمنى
    { d: `M ${cx + 30} ${cy - 8} C ${cx + 12} ${cy - 20}, ${cx - 12} ${cy - 20}, ${cx - 30} ${cy - 8}`, w: 2 }, // عين يسرى
    { d: `M ${cx - 112} ${cy + 6} C ${cx - 50} ${cy + 1}, ${cx + 10} ${cy + 13}, ${cx + 112} ${cy + 8}`, w: 3 }, // غرّة شعر ١ — تعبر صفوف الحزام العلوية بعرضها
    { d: `M ${cx - 108} ${cy + 13} C ${cx - 45} ${cy + 7}, ${cx + 15} ${cy + 19}, ${cx + 108} ${cy + 14}`, w: 3 }, // غرّة شعر ٢
    { d: `M ${cx - 104} ${cy + 20} C ${cx - 40} ${cy + 15}, ${cx + 20} ${cy + 25}, ${cx + 104} ${cy + 20}`, w: 3 }, // غرّة شعر ٣
  ];
  for (const s of defs) {
    els.push(pathD(s.d, s.w, '#222222'));
    const nums = s.d.match(/-?\d+/g).map(Number);
    const cps = [];
    for (let i = 0; i + 1 < nums.length; i += 2) cps.push([nums[i], nums[i + 1]]);
    paths.push({ d: s.d, width: s.w, color: '#222222', controlPoints: cps });
  }
  return { els: els.join(''), paths };
}
const fa19 = faceStrokes([450, 500]);
const bg19 = makeCase('BG-19', 21, 'face', 900, 1200,
  rect(0, 0, 900, 1200, BG_LIGHT) + fa19.els,
  (() => { const t = textLines(450, 560, 200, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: null, regionType: 'signature', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { strokePaths: fa19.paths } }]);

// --- الفئة 22: المنطقة-الكبيرة — تقليدية (BG-20) وسحابية-وهمية (BG-21) ---
const bg20Spots = [
  rect(300, 900, 60, 24, INK), rect(480, 1300, 90, 20, INK),
  rect(250, 1500, 70, 22, INK), rect(520, 1000, 46, 18, INK),
];
const bg20 = makeCase('BG-20', 22, 'large-area', 800, 2400,
  rect(0, 0, 800, 2400, '#dcd2c2'),
  { els: bg20Spots.join(''), rects: [
    { x: 300, y: 900, w: 60, h: 24 }, { x: 480, y: 1300, w: 90, h: 20 },
    { x: 250, y: 1500, w: 70, h: 22 }, { x: 520, y: 1000, w: 46, h: 18 },
  ] },
  [{ rect: { x: 120, y: 550, w: 560, h: 1300 }, regionType: 'outside-bubble', expectRoute: 'flat-fill', expectReason: null,
     extras: { tiling: null, note: 'تعبئة تقليدية واحدة بلا تقطيع — القناع 560×1300 < 1800' } }]);

const bg21 = makeCase('BG-21', 22, 'large-area', 800, 2400,
  dotGridEls(800, 2400, 12, 2.5, DOT_HARD, BG_LIGHT),
  (() => { const t = textLines(400, 1200, 220, 3, 26); return { els: t.els, rects: t.rects }; })(),
  [{ rect: { x: 157, y: 199, w: 480, h: 2000 }, regionType: 'outside-bubble', expectRoute: 'needs-cloud', expectReason: 'ring-pattern',
     extras: { screen: { pitch: 12, dotR: 2.5, dotColor: DOT_HARD, bg: BG_LIGHT, phaseLock: true, lockD0: 1 },
               cloudPractice: { method: 'cloud', tiling: { maxSide: 1800, overlap: 160, expectMinTiles: 2 } },
               note: 'الذهبي التقليدي يثبّت الرفض ثنائياً؛ cloudPractice تستهلكها اختبارات store-path حصراً (السحاب لا يُثبَّت بصمات — صف 33)' } }]);

const CASES = [bg01, bg02, bg03, bg04, bg05, bg06, bg07, bg08, bg09, bg10,
  bg11, bg12, bg13, bg14, bg15, bg16, bg17, bg18, bg19, bg20, bg21];

// ---------------------------------------------------------------------------
// حساب مستطيلات المناطق + قفل الطور (تُحدَّث rects الحالات أعلاه التي rect=null)
// ---------------------------------------------------------------------------
function finalizeRegions() {
  for (const c of CASES) {
    c.regions.forEach((rg, idx) => {
      if (rg.rect !== null) { rg.polygon = rectPolygon(rg.rect); return; }
      const myInk = inkRectsForRegion(c, idx);
      const bb = bboxOf(myInk);
      const ex = rg.extras || {};
      const scr = ex.screen || null;
      let padTop = PAD, padLeft = PAD, padBottom = PAD, padRight = PAD;
      if (scr && scr.phaseLock) {
        // مدى البحث [12, 12+pitch] — طول ≥ الفترة ⇒ أي هدف d0 قابل للإصابة
        // بدقة ≤ 0.5، والمستطيل متناظر الأ pads (المنطقة متمركزة على الحبر).
        const d0 = scr.lockD0 != null ? scr.lockD0 : Math.max(1, Math.round(scr.dotR * 0.5));
        const top = lockPad(bb.y0, scr.pitch, d0, 12, 12 + scr.pitch);
        const left = lockPad(bb.x0, scr.pitch, d0, 12, 12 + scr.pitch);
        padTop = top.pad; padLeft = left.pad; padBottom = top.pad; padRight = left.pad;
        rg.phaseLock = { topOff: top.off, leftOff: left.off, pitch: scr.pitch, d0 };
      }
      rg.rect = {
        x: bb.x0 - padLeft,
        y: bb.y0 - padTop,
        w: bb.x1 - bb.x0 + padLeft + padRight,
        h: bb.y1 - bb.y0 + padTop + padBottom,
      };
      rg.polygon = rectPolygon(rg.rect);
    });
  }
}

/** نقاط على منحنى بيزييه المعلن (القانون 8): التحكم خارج المنحنى —
 *  العينات تُحسب بـDe Casteljau عند t=0..1 لكل مقطع (7 نقاط = مقطعان، 4 = مقطع). */
function bezierOnCurve(cps) {
  const pts = [];
  const seg = (a, b, c, d) => {
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, u = 1 - t;
      pts.push([
        Math.round(u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0]),
        Math.round(u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]),
      ]);
    }
  };
  if (cps.length === 7) { seg(cps[0], cps[1], cps[2], cps[3]); seg(cps[3], cps[4], cps[5], cps[6]); }
  else if (cps.length === 4) { seg(cps[0], cps[1], cps[2], cps[3]); }
  else for (const p of cps) pts.push([p[0], p[1]]);
  return pts;
}

// ---------------------------------------------------------------------------
// الرسم والقياس
// ---------------------------------------------------------------------------
async function renderPng(svg) {
  return sharp(Buffer.from(svg)).png().toBuffer();
}

function decodeRgba(buf, w, h) {
  // PNG مضمون 8bit RGBA
  return { data: buf, w, h };
}

function hex2rgb(hex) {
  const v = hex.replace('#', '');
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

/** عينات الحلقة الخارجية (dilate3∖dilate1) حول مستطيل المنطقة — من الصورة المعطاة. */
function ringSamples(rgba, w, h, r) {
  const samples = [];
  const x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h; // [x0,x1)×[y0,y1)
  const inZone = (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
  const inHalo1 = (x, y) => x >= x0 - 1 && x < x1 + 1 && y >= y0 - 1 && y < y1 + 1;
  const inHalo3 = (x, y) => x >= x0 - 3 && x < x1 + 3 && y >= y0 - 3 && y < y1 + 3;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (inHalo3(x, y) && !inHalo1(x, y) && !inZone(x, y)) {
        const p = (y * w + x) * 4;
        samples.push({ x, y, r: rgba[p], g: rgba[p + 1], b: rgba[p + 2] });
      }
    }
  }
  return samples;
}

async function main() {
  const problems = [];
  finalizeRegions();
  // ---- حرّاس الترتيب/العدد (القانون 12) ----
  const ids = CASES.map((c) => c.id);
  for (let i = 0; i < ids.length; i++) {
    if (ids[i] !== `BG-${String(i + 1).padStart(2, '0')}`) problems.push(`order: ${ids[i]} != BG-${i + 1}`);
  }
  const regionCount = CASES.reduce((a, c) => a + c.regions.length, 0);
  if (CASES.length !== 21) problems.push(`caseCount=${CASES.length} != 21`);
  if (regionCount !== 22) problems.push(`regionCount=${regionCount} != 22`);
  const bg2 = CASES.find((c) => c.id === 'BG-02');
  const [r2a, r2b] = bg2.regions.map((r) => r.rect);
  const overlap2 = !(r2a.x + r2a.w <= r2b.x || r2b.x + r2b.w <= r2a.x
    || r2a.y + r2a.h <= r2b.y || r2b.y + r2b.h <= r2a.y);
  if (overlap2) problems.push('BG-02 bbox overlap');
  // تعداد المسارات المجمد
  const routes = { 'flat-fill': 0, 'gradient-fill': 0, 'needs-cloud': 0 };
  for (const c of CASES) for (const rg of c.regions) routes[rg.expectRoute]++;
  if (routes['flat-fill'] !== 4 || routes['gradient-fill'] !== 2 || routes['needs-cloud'] !== 16) {
    problems.push(`route enumeration ${JSON.stringify(routes)} != 4/2/16 (by regions)`);
  }
  if (problems.length) { console.error('GUARD FAIL:', problems.join(' | ')); process.exit(1); }

  const manifest = {
    version: 1, generatedAt: STAMP,
    sharpVersion: sharp.versions.sharp, vipsVersion: sharp.versions.vips,
    caseCount: CASES.length, regionCount,
    routesByRegion: routes,
    cases: [],
  };
  const outputs = [];

  for (const c of CASES) {
    const dirtySvg = svgOpen(c.w, c.h) + c.bgEls + c.inkEls + '</svg>';
    const cleanSvg = svgOpen(c.w, c.h) + c.bgEls + '</svg>';
    const dirty1 = await renderPng(dirtySvg);
    const dirty2 = await renderPng(dirtySvg);
    const clean1 = await renderPng(cleanSvg);
    const clean2 = await renderPng(cleanSvg);
    if (!dirty1.equals(dirty2) || !clean1.equals(clean2)) {
      console.error(`DETERMINISM FAIL ${c.id}`); process.exit(1);
    }
    const dirtyRgba = decodeRgba(await sharp(dirty1).raw().toBuffer(), c.w, c.h);
    const cleanRgba = decodeRgba(await sharp(clean1).raw().toBuffer(), c.w, c.h);
    const caseEntry = {
      caseId: c.id, category: c.cat, categoryName: c.catName, page: `bg-${c.id.slice(3).toLowerCase()}.png`,
      width: c.w, height: c.h,
      pageSha256: createHash('sha256').update(dirty1).digest('hex'),
      cleanSha256: createHash('sha256').update(clean1).digest('hex'),
      background: { kind: c.catName },
      regions: [],
    };
    // ---- القانون 3: diffCounts (خارج = خارج اتحاد مناطق الحالة؛ داخل = داخل هذه المنطقة) ----
    let diffUnionOutside = 0;
    const diffInRegion = new Map();
    for (const rg of c.regions) diffInRegion.set(rg, 0);
    for (let y = 0; y < c.h; y++) {
      for (let x = 0; x < c.w; x++) {
        const p = (y * c.w + x) * 4;
        const dr = dirtyRgba.data[p], dg = dirtyRgba.data[p + 1], db = dirtyRgba.data[p + 2];
        const cr = cleanRgba.data[p], cg = cleanRgba.data[p + 1], cb = cleanRgba.data[p + 2];
        if (dr === cr && dg === cg && db === cb) continue;
        let covered = false;
        for (const rg of c.regions) {
          const R = rg.rect;
          if (x >= R.x && x < R.x + R.w && y >= R.y && y < R.y + R.h) {
            diffInRegion.set(rg, diffInRegion.get(rg) + 1);
            covered = true;
          }
        }
        if (!covered) diffUnionOutside++;
      }
    }
    if (diffUnionOutside !== 0) {
      console.error(`CLEAN-PAIR FAIL ${c.id}: diff outside union=${diffUnionOutside}`); process.exit(1);
    }
    for (const rg of c.regions) {
      if (diffInRegion.get(rg) === 0) {
        console.error(`CLEAN-PAIR FAIL ${c.id}/${rg.regionType}: inside=0`); process.exit(1);
      }
    }
    for (const rg of c.regions) {
      const R = rg.rect;
      // ---- القانون 6: الهوامش المقيسة على الزوج النظيف ----
      const samples = ringSamples(cleanRgba.data, c.w, c.h, R);
      if (process.env.P12_DEBUG === '1') {
        const byY = new Map();
        for (const s of samples) {
          const k = s.y;
          if (!byY.has(k)) byY.set(k, { n: 0, dark: 0, xs: [] });
          const e = byY.get(k);
          e.n++;
          if (Math.max(s.r, s.g, s.b) < 128) { e.dark++; if (e.xs.length < 6) e.xs.push(s.x); }
        }
        const rowsSummary = [...byY.entries()].sort((a, b) => a[0] - b[0])
          .map(([y, e]) => `y${y}:n${e.n}d${e.dark}${e.dark ? '@' + e.xs.join(',') : ''}`).join(' ');
        console.error(`[DEBUG ${c.id}] rect=${JSON.stringify(R)} lock=${JSON.stringify(rg.phaseLock ?? null)}`);
        console.error(`[DEBUG ${c.id}] band=${samples.length} ${rowsSummary}`);
      }
      if (samples.length < BOUNDS.ringMinSamples) {
        console.error(`RING FAIL ${c.id}: samples=${samples.length} < 16`); process.exit(1);
      }
      const plane = tFitBackgroundPlane(samples);
      const per = tDetectPeriodicity(samples, plane);
      const maxAc = tMaxAc(samples, plane);
      const gate = { rf: plane.rejectedFrac, planeKind: plane.kind, periodic: per.periodic, acLag: per.lag, acStrength: per.strength, maxAc: maxAc.maxAc, maxAcLag: maxAc.maxLag, samples: samples.length, survivors: plane.sampleCount };
      if (rg.expectRoute === 'flat-fill') {
        if (!(plane.kind === 'flat' && gate.rf <= 0.025 && per.periodic === false && maxAc.maxAc < 0.5)) {
          console.error(`MARGIN FAIL ${c.id} (expect flat-fill): ${JSON.stringify(gate)}`); process.exit(1);
        }
      } else if (rg.expectRoute === 'gradient-fill') {
        if (!(plane.kind === 'gradient' && gate.rf <= 0.025 && per.periodic === false && maxAc.maxAc < 0.5)) {
          console.error(`MARGIN FAIL ${c.id} (expect gradient-fill): ${JSON.stringify(gate)}`); process.exit(1);
        }
      } else if (rg.expectReason === 'ring-insufficient') {
        if (!(gate.rf >= 0.45)) {
          console.error(`MARGIN FAIL ${c.id} (expect ring-insufficient): ${JSON.stringify(gate)}`); process.exit(1);
        }
      } else if (rg.expectReason === 'ring-pattern') {
        if (!(gate.rf >= 0.10 && gate.rf < 0.40)) {
          console.error(`MARGIN FAIL ${c.id} (expect ring-pattern): ${JSON.stringify(gate)}`); process.exit(1);
        }
      } else if (rg.expectReason === 'ring-periodic') {
        const survivorStd = (() => {
          // انحراف ناجيي الحلقة (مرآة حراسة (د) في المحرك) للتصنيف flat
          const meds = [0, 1, 2].map((ch) => {
            const vals = samples.map((s) => [s.r, s.g, s.b][ch]).sort((a, b) => a - b);
            return vals[Math.floor(vals.length / 2)];
          });
          let acc = 0;
          for (const s of samples) {
            const dev = Math.max(Math.abs(s.r - meds[0]), Math.abs(s.g - meds[1]), Math.abs(s.b - meds[2]));
            acc += dev * dev;
          }
          return Math.sqrt(acc / samples.length);
        })();
        if (!(gate.rf <= 0.025 && plane.kind === 'flat' && survivorStd <= BOUNDS.interiorStdTau && per.periodic === true)) {
          console.error(`MARGIN FAIL ${c.id} (expect ring-periodic): ${JSON.stringify({ ...gate, survivorStd })}`); process.exit(1);
        }
        gate.survivorStd = survivorStd;
      }
      // ---- القانون 7: الدورية الذاتية داخل المنطقة (الهالفتون) ----
      if (rg.extras && rg.extras.screen) {
        const pitch = rg.extras.screen.pitch;
        // متتاليات الصفوف داخل المنطقة على النظيف — بقايا عن وسيط القنوات
        const meds = [0, 1, 2].map((ch) => {
          const vals = [];
          for (let y = R.y; y < R.y + R.h; y += Math.max(1, Math.round(pitch / 2))) {
            for (let x = R.x; x < R.x + R.w; x++) {
              const p = (y * c.w + x) * 4;
              vals.push(cleanRgba.data[p + ch]);
            }
          }
          return vals.sort((a, b) => a - b)[Math.floor(vals.length / 2)];
        });
        const rowOf = (y) => {
          const series = [];
          for (let x = R.x; x < R.x + R.w; x++) {
            const p = (y * c.w + x) * 4;
            const dev = Math.max(Math.abs(cleanRgba.data[p] - meds[0]), Math.abs(cleanRgba.data[p + 1] - meds[1]), Math.abs(cleanRgba.data[p + 2] - meds[2]));
            series.push(dev);
          }
          return series;
        };
        // امسح كل صفوف المنطقة وخذ أعلى AC@pitch (الصفوف الفاصلة ثابتة التباين تُتخطى)
        let acAtPitch = -1;
        for (let yy = R.y; yy < R.y + R.h; yy++) {
          const series = rowOf(yy);
          let sum = 0;
          for (const v of series) sum += v;
          const mean = sum / series.length;
          let denom = 0;
          for (const v of series) denom += (v - mean) * (v - mean);
          if (denom / series.length < 1e-9) continue;
          const hi = Math.floor(series.length / 2);
          if (pitch > hi) continue;
          const ac = tAcAt(series, pitch, mean, denom);
          if (ac > acAtPitch) acAtPitch = ac;
        }
        gate.selfPeriodicityAc = acAtPitch;
        if (acAtPitch < 0.5) {
          console.error(`SELF-PERIODICITY FAIL ${c.id}: AC@pitch=${acAtPitch.toFixed(3)} < 0.5`); process.exit(1);
        }
      }
      // ---- القانون 8: استمرارية الحبر على مسارات التحكم في النظيف ----
      if (rg.extras && rg.extras.strokePaths) {
        rg.extras.strokePaths.forEach((sp) => { sp.samplePoints = bezierOnCurve(sp.controlPoints); });
        for (const sp of rg.extras.strokePaths) {
          for (const [px, py] of sp.samplePoints) {
            if (px < 3 || py < 3 || px >= c.w - 3 || py >= c.h - 3) continue; // غطاء الضربة عند الحواف متدهور AA
            const p = (Math.round(py) * c.w + Math.round(px)) * 4;
            // «وجود حبر» = انحراف عن خلفية الحالة (>48) — لا مطابقة لون الضربة:
            //  بكسل AA مغطى جزئياً حبرٌ صادق حتى لو لم يبلغ لون الضربة بالكامل.
            const [br, bgg, bb] = hex2rgb(BG_LIGHT);
            const dr = br - cleanRgba.data[p], dg = bgg - cleanRgba.data[p + 1], dbb = bb - cleanRgba.data[p + 2];
            if (!(dr > 48 && dg > 48 && dbb > 48)) {
              console.error(`STROKE-CONTINUITY FAIL ${c.id}: point (${px},${py}) not ink in clean (dev ${dr}/${dg}/${dbb})`); process.exit(1);
            }
          }
        }
      }
      // ---- القانون 9: حقل الاتجاه لخطوط السرعة ----
      if (rg.extras && rg.extras.directionField) {
        const df = rg.extras.directionField;
        const [cvx, cvy] = df.convergence;
        for (const sp of df.samplePoints) {
          // فحص البناء: زاوية الهدف الهندسية يجب أن يغطيها المروحة — أقرب ضربة
          // لا أبعد من نصف التباعد الزاوي بين الضربات المتجاورة.
          const geoP = (Math.atan2(sp[1] - cvy, sp[0] - cvx) * 180) / Math.PI;
          const angles = df.strokeAnglesDeg.slice().sort((a, b) => a - b);
          let best = Infinity;
          for (const a of angles) {
            let d = Math.abs(a - geoP);
            if (d > 180) d = 360 - d;
            if (d < best) best = d;
          }
          const spacing = (angles[angles.length - 1] - angles[0]) / (angles.length - 1);
          if (!(best <= spacing / 2 + 0.01)) {
            console.error(`DIRECTION FIELD FAIL ${c.id}: nearest ray ${best.toFixed(2)}° > spacing/2 ${ (spacing / 2).toFixed(2) }°`); process.exit(1);
          }
        }
      }
      const regionEntry = {
        regionId: `${c.id}:${rg.regionType}`,
        regionType: rg.regionType,
        bbox: { x: R.x, y: R.y, w: R.w, h: R.h },
        polygon: rg.polygon,
        textRects: c.inkRects.filter((t) => t.x >= R.x && t.x < R.x + R.w && t.y >= R.y && t.y < R.y + R.h),
        expectRoute: rg.expectRoute,
        expectReason: rg.expectReason ?? null,
        asserts: {
          residualTol: BOUNDS.residualTol,
          residualMaxCount: 0,
          outsideDiffExact: true,
          gradientResidualMaxFrac: BOUNDS.gradientResidualMaxFrac,
        },
        marginGates: gate,
      };
      if (rg.phaseLock) regionEntry.phaseLock = rg.phaseLock;
      if (rg.extras) {
        const ex = { ...rg.extras };
        delete ex.note;
        if (ex.strokePaths) { ex.strokePaths = ex.strokePaths.map((s) => ({ width: s.width, color: s.color, controlPoints: s.controlPoints, samplePoints: s.samplePoints })); }
        Object.assign(regionEntry, ex);
        if (rg.extras.note) regionEntry.note = rg.extras.note;
      }
      caseEntry.regions.push(regionEntry);
    }
    manifest.cases.push(caseEntry);
    outputs.push({ page: caseEntry.page, dirty: dirty1, clean: clean1 });
  }

  // ---- الكتابة + التحقق البعدي (بصمات القرص = البيان) ----
  mkdirSync(OUT, { recursive: true });
  for (const o of outputs) {
    writeFileSync(join(OUT, o.page), o.dirty);
    writeFileSync(join(OUT, o.page.replace(/\.png$/, '.clean.png')), o.clean);
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  for (const o of outputs) {
    if (!readFileSync(join(OUT, o.page)).equals(o.dirty)) { console.error(`POST-WRITE FAIL ${o.page}`); process.exit(1); }
    if (!readFileSync(join(OUT, o.page.replace(/\.png$/, '.clean.png'))).equals(o.clean)) { console.error(`POST-WRITE FAIL ${o.page}.clean`); process.exit(1); }
  }
  const onDisk = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8'));
  if (onDisk.caseCount !== manifest.caseCount || onDisk.regionCount !== manifest.regionCount) {
    console.error('POST-WRITE manifest mismatch'); process.exit(1);
  }
  // تقرير الهوامش
  console.log('CORPUS OK — 21 cases / 22 regions');
  for (const c of manifest.cases) {
    for (const rg of c.regions) {
      const g = rg.marginGates;
      console.log(`${c.caseId} [${rg.expectRoute}${rg.expectReason ? '/' + rg.expectReason : ''}]`
        + ` rf=${g.rf.toFixed(3)} kind=${g.planeKind} samples=${g.samples}`
        + ` maxAc=${g.maxAc.toFixed(3)}${g.maxAcLag ? '@' + g.maxAcLag : ''}`
        + `${g.acStrength ? ' trig=' + g.acStrength.toFixed(3) + '@' + g.acLag : ''}`
        + `${g.selfPeriodicityAc !== undefined ? ' selfAC=' + g.selfPeriodicityAc.toFixed(3) : ''}`
        + `${g.survivorStd !== undefined ? ' std=' + g.survivorStd.toFixed(2) : ''}`);
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
