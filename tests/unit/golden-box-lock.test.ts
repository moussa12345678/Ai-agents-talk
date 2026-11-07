// golden-box-lock — قفل المصفوفة الذهبية لحلّال صندوق النص الموحد (P17-R1 · الموجة 0)
// ─────────────────────────────────────────────────────────────────────────────
// FR-T4-014 · قرار D2: قبل إعادة توجيه حلّال التصدير (الموجة 1 في ipc.ts) نُقفل
// سلوك الحلّال الموحد resolveTextBox على مصفوفة حتمية من 37 حالة (D2): 3 أحجام
// صفحات (مانغا 800×1200 · مانغا موسّعة 1200×1800 · ويبتون 1080×2400) × 12 توليفة
// (4 أشكال bbox لمنطقة موجودة · 2 أسبقية منطقة-على-طبقة · 4 أشكال bbox لطبقة بلا
// منطقة · بديل بلا منطقة/طبقة · حافة region=undefined) + حالة 37 المستقلة
// (طبقة بbbox معدوم على 1200×1800 — إثبات انزياح F4 الموثّق).
//
// لكل حالة يُحل الحلّال الموحد (resolveTextBox) والحلّال المرجعي للأنابيب
// (pipelineReferenceBox): عند وجود منطقة يجب أن يتفقا حرفياً (الصندوق من
// region.bbox في الحلّين) — 37 حالة × 2 حلّال.
//
// «قفل SHA مزدوج — D2 الموجة 0»: بصمة SHA-256 لـJSON التعريفات القياسي وبصمة
// SHA-256 لـJSON المخرجات المتوقعة (37×2 صناديق) — كلتاهما مقفولة حرفياً هنا؛
// أي انحراف في الحلّال (أو في المصفوفة نفسها) يكسر القفل بصوت.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import {
  resolveTextBox,
  pipelineReferenceBox,
  exportReferenceBox,
} from '@main/services/typesetting/computeTextLayout';
import type { BBox, Layer, Page, TextRegion } from '@shared/domain/types';

const sha256 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');

// ─── أدوات البناء (مصفوفة حتمية — لا عشوائية، لا توقيت) ───

function mkRegion(bbox: BBox): TextRegion {
  return {
    id: 'r1', pageId: 'pg', type: 'dialogue', bbox, polygon: null,
    direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
    bubbleId: null, confidence: null, locked: false, editStatus: 'new', procStatus: 'pending',
  };
}
function mkLayer(bbox: BBox | null): Layer {
  return {
    id: 'l1', pageId: 'pg', kind: 'text', name: 'نص', order: 10,
    visible: true, opacity: 1, origin: 'user', bbox,
  };
}

/** التعريف الخام للحالة — JSON هذا هو الطرف الأول للقفل المزدوج */
interface CaseDef {
  pageW: number;
  pageH: number;
  /** 'null' | 'undefined' | [x,y,w,h] */
  region: [number, number, number, number] | 'null' | 'undefined';
  /** 'null-bbox' = طبقة موجودة بbbox معدوم · 'null' | 'undefined' | [x,y,w,h] */
  layer: [number, number, number, number] | 'null' | 'undefined' | 'null-bbox';
  note: string;
}

// أشكال bbox الأربعة (صغير مربّع · طويل · عريض · من الأصل) — قيم حرفية حتمية
const R_SMALL: [number, number, number, number] = [120, 90, 200, 100];
const R_TALL: [number, number, number, number] = [300, 200, 240, 700];
const R_WIDE: [number, number, number, number] = [80, 950, 900, 160];
const R_ORIGIN0: [number, number, number, number] = [0, 0, 320, 180];

const PAGES: Array<[number, number]> = [
  [800, 1200], // مانغا قياسية
  [1200, 1800], // مانغا موسّعة — صفحة إثبات انزياح F4
  [1080, 2400], // ويبتون طويل
];

/** 12 توليفة لكل حجم صفحة (توليد حتمي بترتيب ثابت) */
function combosFor(): Omit<CaseDef, 'pageW' | 'pageH'>[] {
  return [
    { region: R_SMALL, layer: 'undefined', note: 'منطقة صغيرة بلا طبقة' },
    { region: R_TALL, layer: 'undefined', note: 'منطقة طويلة بلا طبقة' },
    { region: R_WIDE, layer: 'undefined', note: 'منطقة عريضة بلا طبقة' },
    { region: R_ORIGIN0, layer: 'undefined', note: 'منطقة من الأصل (0,0)' },
    { region: R_SMALL, layer: R_WIDE, note: 'أسبقية المنطقة على الطبقة (١)' },
    { region: R_WIDE, layer: R_SMALL, note: 'أسبقية المنطقة على الطبقة (٢)' },
    { region: 'null', layer: R_SMALL, note: 'بلا منطقة + طبقة صغيرة' },
    { region: 'null', layer: R_TALL, note: 'بلا منطقة + طبقة طويلة' },
    { region: 'null', layer: R_WIDE, note: 'بلا منطقة + طبقة عريضة' },
    { region: 'null', layer: R_ORIGIN0, note: 'بلا منطقة + طبقة من الأصل' },
    { region: 'null', layer: 'undefined', note: 'بديل بلا منطقة/طبقة (نسبي)' },
    { region: 'undefined', layer: 'undefined', note: 'حافة: region=undefined وlayer=undefined' },
  ];
}

/** الحالة 37 المستقلة — إثبات انزياح F4: طبقة بbbox معدوم على 1200×1800 */
const F4_CASE: CaseDef = {
  pageW: 1200, pageH: 1800, region: 'null', layer: 'null-bbox',
  note: 'حالة 37: انزياح F4 — الموحد 40%w×20%h مقابل بديل التصدير القديم 300×120',
};

const DEFS: CaseDef[] = [
  ...PAGES.flatMap(([pageW, pageH]) => combosFor().map((c) => ({ pageW, pageH, ...c }))),
  F4_CASE,
];

// «قفل SHA مزدوج — D2 الموجة 0» — محسوبة مرة عند التأليف ومقفولة حرفياً:
const DEFS_SHA = '6dd2b7a621ae7e9b5ecf2dcb91f2cda6121b8e91dda0db37e12bf9c3781799fd';
const OUTS_SHA = 'd3265e520b620da4c74a04d2b85d786161c6e3f619a59bc9959cd647c3cb0fdf';

describe('golden-box-lock (P17-R1 · الموجة 0 — قرار D2): 37 حالة × حلّالان + قفل SHA مزدوج', () => {
  it('المصفوفة 37 حالة بالضبط (3 أحجام × 12 توليفة + حالة F4 المستقلة)', () => {
    expect(DEFS.length).toBe(37);
    expect(DEFS.filter((d) => d.pageW === 800).length).toBe(12);
    expect(DEFS.filter((d) => d.pageW === 1200).length).toBe(13); // 12 + حالة F4
    expect(DEFS.filter((d) => d.pageW === 1080).length).toBe(12);
  });

  it('كل حالة: الحلّال الموحد والحلّال المرجعي يطابقان المخرجات المقفولة — والاتفاق عند وجود منطقة', () => {
    const outputs: Array<{ u: BBox; p: BBox }> = [];
    for (const def of DEFS) {
      const page: Page = {
        id: 'pg', chapterId: 'ch', order: 1, fileName: 'p.png', originalPath: '/tmp/p.png',
        width: def.pageW, height: def.pageH, hash: '', mode: null, status: 'imported',
      };
      const region: TextRegion | null =
        def.region === 'null' || def.region === 'undefined' ? (def.region === 'null' ? null : (undefined as unknown as null))
          : mkRegion({ x: def.region[0], y: def.region[1], w: def.region[2], h: def.region[3] });
      const layer: Layer | undefined =
        def.layer === 'undefined' ? undefined
          : mkLayer(def.layer === 'null' || def.layer === 'null-bbox' ? null
            : { x: def.layer[0], y: def.layer[1], w: def.layer[2], h: def.layer[3] });

      const u = resolveTextBox(region, layer, page);
      const p = pipelineReferenceBox(region, page);
      outputs.push({ u, p });

      // اتفاق حلّالَي الأنابيب/المعاينة عند وجود منطقة (region.bbox هو الصوت الواحد)
      if (def.region !== 'null' && def.region !== 'undefined') {
        expect(u, def.note).toEqual(p);
        expect(u, def.note).toEqual({ x: def.region[0], y: def.region[1], w: def.region[2], h: def.region[3] });
      }
      // بلا منطقة بلا طبقة ⇒ الذيل النسبي الموحد 40%w×20%h في الحلّالين
      if ((def.region === 'null' || def.region === 'undefined') && (def.layer === 'undefined' || def.layer === 'null-bbox')) {
        expect(u, def.note).toEqual(p);
        expect(u, def.note).toEqual({ x: 40, y: 40, w: def.pageW * 0.4, h: def.pageH * 0.2 });
      }
    }
    // القفل المزدوج: بصمة التعريفات + بصمة المخرجات (37×2)
    expect(sha256(JSON.stringify(DEFS))).toBe(DEFS_SHA);
    expect(sha256(JSON.stringify(outputs))).toBe(OUTS_SHA);
  });

  it('انزياح F4 الموثّق (حالة 37): الموحد ≠ بديل التصدير القديم {40,40,300,120} — سبب الموجة 1', () => {
    const page: Pick<Page, 'width' | 'height'> = { width: 1200, height: 1800 };
    const unified = resolveTextBox(null, mkLayer(null), page);
    const oldExport = exportReferenceBox(null, mkLayer(null));
    // الموحد: 40%×1200=480 عرضاً · 20%×1800=360 ارتفاعاً (ذيل الأنابيب runtime.ts:535)
    expect(unified).toEqual({ x: 40, y: 40, w: 480, h: 360 });
    // القديم: بديل التصدير الحرفي ipc.ts:542 قبل الموجة 1 — انزياح أسوأ حالة
    expect(oldExport).toEqual({ x: 40, y: 40, w: 300, h: 120 });
    expect(unified).not.toEqual(oldExport);
    // المقيس: Δw=180px · Δh=240px على 1200×1800 (وثّق الانحراف المُصلَح)
    expect(unified.w - oldExport.w).toBe(180);
    expect(unified.h - oldExport.h).toBe(240);
  });
});
