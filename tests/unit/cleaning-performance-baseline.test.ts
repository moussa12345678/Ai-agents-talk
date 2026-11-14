// ═══════════════════════════════════════════════════════════════════════════
// مرجع أداء المحركات التقليدية — STAGE 05 · PHASE 21 (NFR-T5-006 · تحكيم 21-8)
// القانون: «مقيس لا مُختلق» — تسجيل أرقام أساس فوق الكوربوس المملوك، بلا
// عتبات مُخترعة وبلا أي حكم جودة على الزمن (NFR-T5-006 حرفياً: الأساس أولاً؛
// المراحل اللاحقة تقارن ضده). القياس: القلوب الحتمية الحية للعائلات الثلاث
// (TR/BC/BG) فوق صفحات كوربوس 900×1200 حقيقية، N=5 تشغيلات لكل قياس،
// الوسيط هو المسجَّل (عصاوعية الشواحد القاتلة). كل تشغيلة تتحقق من صحة
// المسار الحسوم (expectRoute من المبيّن — حتمية الناتج شرط صحة القياس: لا
// نقيس محركاً يعطي جواباً مختلفاً كل مرة). المسار السحابي لا يُقاس إطلاقاً
// (قانون صرف الصفر — المسارات الوهمية لا تقيس شيئاً حقيقياً، موثق أدناه).
// الأرقام المقيسة تُنسخ إلى docs/stage-05/testing/performance-baseline.md.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import type { RgbaImage } from '@shared/cleaning/traditional';
import { buildZoneMaskFromGeometry, runTextRemovalCore } from '@main/services/cleaning/textRemoval';
import { buildBubbleZoneMask, runBubbleCleanupCore } from '@main/services/cleaning/bubbleCleanup';
import { buildBackgroundZoneMask, runBackgroundRestorationCore } from '@main/services/cleaning/backgroundRestoration';

const CORPUS = join(process.cwd(), 'tests', 'fixtures', 'corpus');
const RUNS = 5;

interface ManifestCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
}

async function loadRgba(family: string, c: ManifestCase): Promise<RgbaImage> {
  const png = readFileSync(join(CORPUS, family, c.page));
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

function manifest(family: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(CORPUS, family, 'manifest.json'), 'utf8')) as Record<string, unknown>;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

describe('مرجع أداء المحركات التقليدية (NFR-T5-006 — قياس صادق بلا عتبات)', () => {
  it('perf-baseline-tr-bc-bg: القلوب الحية الثلاثة فوق كوربوس 900×1200 — مسارات حسومة صحيحة وأزمنة موجبة محدودة تُسجَّل كأساس', async () => {
    // ── TR-01: إزالة نص (bbox — polygon معدوم) ──
    const trMan = manifest('text-removal') as { cases: Array<Record<string, unknown>> };
    const trCase = trMan.cases[0]!;
    const trRegion = (trCase.regions as Array<Record<string, unknown>>)[0]!;
    const trImage = await loadRgba('text-removal', trCase as unknown as ManifestCase);
    const trGeo = {
      regionId: String(trRegion.regionId),
      regionType: trRegion.regionType as 'dialogue',
      bbox: { x: (trRegion.bbox as number[])[0]!, y: (trRegion.bbox as number[])[1]!, w: (trRegion.bbox as number[])[2]!, h: (trRegion.bbox as number[])[3]! },
      polygon: null,
      locked: false,
    };
    const trZone = buildZoneMaskFromGeometry(trGeo, trImage.width, trImage.height);
    const trExpect = String(trRegion.expectRoute);
    const trTimes: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      const t0 = performance.now();
      const r = await runTextRemovalCore({ image: trImage, zone: trZone, fillMode: 'ink', regionType: trGeo.regionType });
      const dt = performance.now() - t0;
      expect(r.route, `TR تشغيلة ${i + 1}`).toBe(trExpect);
      expect(Number.isFinite(dt) && dt > 0).toBe(true);
      trTimes.push(dt);
    }

    // ── BC-01: تنظيف فقاعة (bubblePolygon) ──
    const bcMan = manifest('bubble-cleanup') as { cases: Array<Record<string, unknown>> };
    const bcCase = bcMan.cases[0]!;
    const bcBubble = (bcCase.bubbles as Array<Record<string, unknown>>)[0]!;
    const bcImage = await loadRgba('bubble-cleanup', bcCase as unknown as ManifestCase);
    const bcBbox = bcBubble.bbox as number[];
    const bcGeo = {
      regionId: String(bcBubble.bubbleId),
      regionType: bcBubble.regionType as 'dialogue',
      bbox: { x: bcBbox[0]!, y: bcBbox[1]!, w: bcBbox[2]!, h: bcBbox[3]! },
      polygon: bcBubble.bubblePolygon as number[][],
      locked: false,
    };
    const bcZone = buildBubbleZoneMask(bcGeo, bcImage.width, bcImage.height);
    expect(bcZone).not.toBeNull();
    const bcExpect = String(bcBubble.expectRoute);
    const bcTimes: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      const t0 = performance.now();
      const r = await runBubbleCleanupCore({ image: bcImage, zone: bcZone!, fillMode: 'ink', regionType: bcGeo.regionType });
      const dt = performance.now() - t0;
      expect(r.route, `BC تشغيلة ${i + 1}`).toBe(bcExpect);
      expect(Number.isFinite(dt) && dt > 0).toBe(true);
      bcTimes.push(dt);
    }

    // ── BG-01: ترميم خلفية (polygon) ──
    const bgMan = manifest('background-restoration') as { cases: Array<Record<string, unknown>> };
    const bgCase = bgMan.cases[0]!;
    const bgRegion = (bgCase.regions as Array<Record<string, unknown>>)[0]!;
    const bgImage = await loadRgba('background-restoration', bgCase as unknown as ManifestCase);
    const bgBox = bgRegion.bbox as { x: number; y: number; w: number; h: number };
    const bgGeo = {
      regionId: String(bgRegion.regionId),
      regionType: bgRegion.regionType as 'sfx',
      bbox: { x: bgBox.x, y: bgBox.y, w: bgBox.w, h: bgBox.h },
      polygon: bgRegion.polygon as number[][],
      locked: false,
    };
    const bgZone = buildBackgroundZoneMask(bgGeo, bgImage.width, bgImage.height);
    expect(bgZone).not.toBeNull();
    const bgExpect = String(bgRegion.expectRoute);
    const bgTimes: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      const t0 = performance.now();
      const r = await runBackgroundRestorationCore({ image: bgImage, zone: bgZone!, protect: [], regionType: bgGeo.regionType });
      const dt = performance.now() - t0;
      expect(r.route, `BG تشغيلة ${i + 1}`).toBe(bgExpect);
      expect(Number.isFinite(dt) && dt > 0).toBe(true);
      bgTimes.push(dt);
    }

    // ── التسجيل (الوسائط) — الأساس المقيس يُنسخ إلى وثيقة المرجع ──
    // eslint-disable-next-line no-console
    console.log(
      `[perf-baseline] TR-01=${trCase.caseId} route=${trExpect} median=${median(trTimes).toFixed(2)}ms runs=${RUNS} | ` +
      `BC-01=${bcCase.caseId} route=${bcExpect} median=${median(bcTimes).toFixed(2)}ms runs=${RUNS} | ` +
      `BG-01=${bgCase.caseId} route=${bgExpect} median=${median(bgTimes).toFixed(2)}ms runs=${RUNS}`,
    );
    // كل الأزمنة المفردة مسجَّلة أيضاً (شفافية كاملة)
    // eslint-disable-next-line no-console
    console.log('[perf-baseline] TR all=', trTimes.map((t) => t.toFixed(1)).join(','), 'ms');
    // eslint-disable-next-line no-console
    console.log('[perf-baseline] BC all=', bcTimes.map((t) => t.toFixed(1)).join(','), 'ms');
    // eslint-disable-next-line no-console
    console.log('[perf-baseline] BG all=', bgTimes.map((t) => t.toFixed(1)).join(','), 'ms');
  }, 120000);
});
