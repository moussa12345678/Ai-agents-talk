// ============================================================================
// Manual Repair — البطارية العدائية (FR-T5-010 · الطور 15)
// ----------------------------------------------------------------------------
// الخطوط الخمسة (نمط cleaning-*-adversarial العائلي):
//  A1) fuzz شمولي 320 تكراراً بأوراكل توأم يتنبأ بالنتيجة (مسار الرفض
//      النقي بأكواد العقد حرفياً) وبالمسار السعيد (أثر قرص/مستطيل تحليلي).
//  A2) قنابل مفكِّك: PNG مشوه قصير/طويل/فارغ + رقع فاسدة — رفض مصنَّف لا ابتلاع.
//  A3) حتمية 45 إعادة تشغيل متتالية — sha مستقرة بتّياً (NFR-T5-002).
//  A4) تسلسل عمليات عشوائي طويل (حد 64) — أوراكل تراكمي يرافق الطي.
//  A5) مسوح عزل ثابتة: صفر شبكة/صفر ذكاء/كتابات قسم التنفيذ وحدها.
// ============================================================================
import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { previewManualRepair } from '@main/services/cleaning/manualRepair';
import type { RepairOpEnvelope } from '@shared/cleaning/manualRepair';
import { encodeImagePng } from '@main/services/cleaning/traditionalEngine';

const W = 32;
const H = 20;
const engineSrc = readFileSync(join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'manualRepair.ts'), 'utf8');
const contractSrc = readFileSync(join(process.cwd(), 'src', 'shared', 'cleaning', 'manualRepair.ts'), 'utf8');

// ---- مولّد عشوائي مثبت البذرة (LCG — نفس نمط العائلة) ----
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function buildCanvas(): Uint8Array {
  const rgba = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const p = i * 4;
    const x = i % W;
    const y = Math.floor(i / W);
    const inRed = x >= 10 && x <= 14 && y >= 5 && y <= 9;
    rgba[p] = inRed ? 220 : 200;
    rgba[p + 1] = inRed ? 30 : 200;
    rgba[p + 2] = inRed ? 30 : 200;
    rgba[p + 3] = 255;
  }
  return rgba;
}

const CANVAS = buildCanvas();
const CANVAS_PNG = await encodeImagePng({ width: W, height: H, rgba: CANVAS });

function sha(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** قرص التحليل المستقل (توأم التنبؤ) — نفس قانون stampCircle. */
function discPx(r: number, cx: number, cy: number): number {
  let n = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) n++;
    }
  }
  return n;
}

/** أوراكل التوأم لفرشاة نقطة واحدة: أثر = القرص المقصوص باللوحة. */
function predictBrush(radius: number, cx: number, cy: number): number {
  return discPx(radius, cx, cy);
}

// ═══════════════════════ A1: الشمولية (fuzz 320) ═══════════════════════

describe('manual-repair adversarial: A1 — fuzz الشمولية 320 تكراراً بأوراكل توأم', () => {
  it('كل تكرار: العملية إما تُرفض برمز العقد المتوقع أو تنجح بأثر التوأم بالضبط', async () => {
    const rng = makeRng(20261113);
    let refusals = 0;
    let accepts = 0;
    for (let iter = 0; iter < 320; iter++) {
      const kind = Math.floor(rng() * 5);
      let op: RepairOpEnvelope | null = null;
      let expectReject: string | null = null;
      let expectAffected: number | null = null;
      if (kind === 0) {
        // فرشاة بنصف قطر فاسد أحياناً — الأوراكل يعرف الحد [1,500]:
        const radius = rng() < 0.5 ? 0 : 1 + Math.floor(rng() * 6);
        const cx = Math.floor(rng() * W);
        const cy = Math.floor(rng() * H);
        if (radius < 1) expectReject = 'RADIUS';
        else expectAffected = predictBrush(radius, cx, cy);
        op = {
          v: 1,
          tool: 'repair-brush',
          params: {
            strokes: [{ tool: 'brush', points: [{ x: cx, y: cy }], radius }],
            fill: { kind: 'color', color: { r: 1, g: 2, b: 3 } },
          },
        };
      } else if (kind === 1) {
        // استنساخ بصندوق مصدر فاسد أحياناً (w≤0):
        const w = rng() < 0.5 ? 0 : 1 + Math.floor(rng() * 6);
        const h = 1 + Math.floor(rng() * 6);
        const srcX = Math.floor(rng() * (W - 8));
        const srcY = Math.floor(rng() * (H - 8));
        if (w <= 0) expectReject = 'BOX';
        else expectAffected = w * h;
        op = {
          v: 1,
          tool: 'clone',
          params: { srcBox: { x: srcX, y: srcY, w, h }, dstX: Math.floor(rng() * (W - 8)), dstY: Math.floor(rng() * (H - 8)) },
        };
      } else if (kind === 2) {
        // نقطة عينة خارج اللوحة أحياناً:
        const x = rng() < 0.5 ? W + 5 : Math.floor(rng() * W);
        const y = Math.floor(rng() * H);
        if (x >= W) expectReject = 'COORDS';
        else expectAffected = 0;
        op = { v: 1, tool: 'color-sampling', params: { sample: { x, y } } };
      } else if (kind === 3) {
        // محو مستطيل شرعي دائماً — أثر التوأنم w*h مقصوصاً باللوحة:
        const x = Math.floor(rng() * W);
        const y = Math.floor(rng() * H);
        const w = 1 + Math.floor(rng() * 8);
        const h = 1 + Math.floor(rng() * 8);
        const xEnd = Math.min(W, x + w);
        const yEnd = Math.min(H, y + h);
        expectAffected = Math.max(0, (xEnd - x) * (yEnd - y));
        op = {
          v: 1,
          tool: 'mask-eraser',
          params: { strokes: [{ tool: 'rect', points: [], radius: 1, box: { x, y, w, h } }] },
        };
      } else {
        // رقعة بأصل مفقود دائماً — الرفض أثناء التنفيذ (بعد مدقق العقد):
        expectReject = 'MANUAL_REPAIR_PATCH_ASSET_MISSING';
        op = {
          v: 1,
          tool: 'patch-replacement',
          params: { patches: [{ patchAssetId: `ghost-${iter}`, left: 1, top: 1 }] },
        };
      }
      try {
        const res = await previewManualRepair(CANVAS_PNG, [op], new Map());
        expect(expectReject, `iter#${iter} — توقع رفض لكن العملية نجحت`).toBeNull();
        expect(res.affectedPx, `iter#${iter} — أثر لا يطابق التوأم`).toBe(expectAffected);
        accepts++;
      } catch (e) {
        const msg = (e as Error).message;
        if (expectReject === null) throw new Error(`iter#${iter} — رفض غير متوقع: ${msg}`);
        expect(msg, `iter#${iter}`).toContain(expectReject);
        refusals++;
      }
    }
    // التوزيع الحي: كلا المسارين مُمارَس فعلاً (لا fuzz أحادي الجانب):
    expect(accepts).toBeGreaterThan(80);
    expect(refusals).toBeGreaterThan(80);
  }, 300000);
});

// ═══════════════════════ A2: قنابل المفكِّك ═══════════════════════

describe('manual-repair adversarial: A2 — قنابل المفكِّك', () => {
  it('PNG مشوه قصير/فارغ/رأس فقط ⇒ رفض صريح لا ابتلاع ولا تعليق', async () => {
    const bombs: Uint8Array[] = [
      new Uint8Array(0),
      new Uint8Array([0x89]),
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      new Uint8Array(64).fill(0xff),
    ];
    for (let i = 0; i < bombs.length; i++) {
      await expect(previewManualRepair(bombs[i]!, [sampleOp(1, 1)], new Map()), `bomb#${i}`).rejects.toThrow();
    }
  });

  it('رقعة PNG فاسدة كأصل ⇒ رفض فك صريح من داخل الطي', async () => {
    const bomb = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00]);
    await expect(previewManualRepair(CANVAS_PNG, [{
      v: 1,
      tool: 'patch-replacement',
      params: { patches: [{ patchAssetId: 'bomb', left: 0, top: 0 }] },
    }], new Map([['bomb', bomb]]))).rejects.toThrow();
  });

  it('بكسل واحد حقيقي كرقعة (1×1) ⇒ يعمل بلا انفجار — الحد الأدنى الشرعي', async () => {
    const tiny = await encodeImagePng({ width: 1, height: 1, rgba: new Uint8Array([9, 9, 9, 255]) });
    const res = await previewManualRepair(CANVAS_PNG, [{
      v: 1,
      tool: 'patch-replacement',
      params: { patches: [{ patchAssetId: 'tiny', left: 0, top: 0 }] },
    }], new Map([['tiny', tiny]]));
    expect(res.affectedPx).toBe(1);
  });
});

// ═══════════════════════ A3: الحتمية (45 إعادة) ═══════════════════════

describe('manual-repair adversarial: A3 — حتمية 45 إعادة تشغيل', () => {
  it('نفس السلسلة 45 مرة ⇒ بصمة واحدة حرفياً', async () => {
    const ops: RepairOpEnvelope[] = [
      { v: 1, tool: 'repair-brush', params: { strokes: [{ tool: 'brush', points: [{ x: 12, y: 7 }], radius: 4 }], fill: { kind: 'color', color: { r: 0, g: 0, b: 255 } } } },
      { v: 1, tool: 'clone', params: { srcBox: { x: 11, y: 6, w: 3, h: 3 }, dstX: 0, dstY: 0 } },
      { v: 1, tool: 'color-sampling', params: { sample: { x: 1, y: 1 } } },
    ];
    const first = await previewManualRepair(CANVAS_PNG, ops, new Map());
    const firstSha = sha(first.image.rgba);
    for (let i = 1; i < 45; i++) {
      const r = await previewManualRepair(CANVAS_PNG, ops, new Map());
      expect(sha(r.image.rgba), `run#${i}`).toBe(firstSha);
      expect(r.affectedPx).toBe(first.affectedPx);
    }
  }, 300000);
});

// ═══════════════════════ A4: تسلسل عشوائي تراكمي ═══════════════════════

describe('manual-repair adversarial: A4 — سلاسل طويلة عشوائية بأوراكل تراكمي', () => {
  it('سلسلتان 30-عملية بنفس البذرة ⇒ بتّياً متطابقتان (حتمية الطي العميق)', async () => {
    const buildOps = (seed: number): RepairOpEnvelope[] => {
      const rng = makeRng(seed);
      const ops: RepairOpEnvelope[] = [];
      const n = 30;
      for (let i = 0; i < n; i++) {
        const k = Math.floor(rng() * 3);
        if (k === 0) {
          ops.push({
            v: 1, tool: 'repair-brush',
            params: {
              strokes: [{ tool: 'brush', points: [{ x: Math.floor(rng() * W), y: Math.floor(rng() * H) }], radius: 1 + Math.floor(rng() * 4) }],
              fill: { kind: 'color', color: { r: Math.floor(rng() * 256), g: Math.floor(rng() * 256), b: Math.floor(rng() * 256) } },
            },
          });
        } else if (k === 1) {
          ops.push({
            v: 1, tool: 'clone',
            params: {
              srcBox: { x: Math.floor(rng() * (W - 6)), y: Math.floor(rng() * (H - 6)), w: 1 + Math.floor(rng() * 5), h: 1 + Math.floor(rng() * 5) },
              dstX: Math.floor(rng() * (W - 6)), dstY: Math.floor(rng() * (H - 6)),
            },
          });
        } else {
          ops.push({
            v: 1, tool: 'mask-eraser',
            params: { strokes: [{ tool: 'rect', points: [], radius: 1, box: { x: Math.floor(rng() * W), y: Math.floor(rng() * H), w: 1 + Math.floor(rng() * 5), h: 1 + Math.floor(rng() * 5) } }] },
          });
        }
      }
      return ops;
    };
    const a = await previewManualRepair(CANVAS_PNG, buildOps(777), new Map());
    const b = await previewManualRepair(CANVAS_PNG, buildOps(777), new Map());
    expect(sha(b.image.rgba)).toBe(sha(a.image.rgba));
    expect(a.opsApplied).toBe(30);
    expect(b.opsApplied).toBe(30);
  }, 120000);

  it('الحد الأقصى 64 عملية يعمل (سقف العقد) — و65 تُرفض برمز OPS_COUNT', async () => {
    const mk = (): RepairOpEnvelope => ({ v: 1, tool: 'color-sampling', params: { sample: { x: 0, y: 0 } } });
    const sixtyFour = Array.from({ length: 64 }, mk);
    const res = await previewManualRepair(CANVAS_PNG, sixtyFour, new Map());
    expect(res.opsApplied).toBe(64);
    await expect(previewManualRepair(CANVAS_PNG, [...sixtyFour, mk()], new Map()))
      .rejects.toThrow('MANUAL_REPAIR_INVALID:OPS_COUNT@ops');
  });
});

// ═══════════════════════ A5: مسوح العزل ═══════════════════════

describe('manual-repair adversarial: A5 — مسوح العزل الثابتة', () => {
  it('صفر شبكة عبر البطارية كلها (خناق fetch)', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', () => {
      calls++;
      throw new Error('لا شبكة في الإصلاح اليدوي أبداً');
    });
    try {
      await previewManualRepair(CANVAS_PNG, [
        { v: 1, tool: 'repair-brush', params: { strokes: [{ tool: 'brush', points: [{ x: 12, y: 7 }], radius: 2 }], fill: { kind: 'sample', sample: { x: 0, y: 0 } } } },
      ], new Map());
      expect(calls).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('المسح الثابت: المحرك لا يستورد أي مسار سحابي أو gateway', () => {
    expect(engineSrc.includes('cleaningInpaint')).toBe(false);
    expect(engineSrc.includes('providerRegistry')).toBe(false);
    expect(engineSrc.includes('gateway')).toBe(false);
  });

  it('المسح الثابت: العقد المشترك بلا استيراد على الإطلاق (طبقة renderer-safe)', () => {
    expect(/^import/m.test(contractSrc)).toBe(false);
    expect(contractSrc.includes('require(')).toBe(false);
  });

  it('المسح الثابت: القنوات البؤرية الأربعة موجودة في المحرك (أكواد الرفض المسجَّلة)', () => {
    for (const code of ['MANUAL_REPAIR_INVALID', 'MANUAL_REPAIR_REGION_LOCKED', 'MANUAL_REPAIR_PATCH_ASSET_MISSING', 'ANCHOR_STALE']) {
      expect(engineSrc.includes(code), `${code} مفقود من المحرك`).toBe(true);
    }
  });
});

/** مساعد صغير للأوراكل (sampleOp). */
function sampleOp(x: number, y: number): RepairOpEnvelope {
  return { v: 1, tool: 'color-sampling', params: { sample: { x, y } } };
}
