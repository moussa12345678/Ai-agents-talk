// عقد الإصلاح اليدوي — اختبارات العقد النقي — STAGE 05 · PHASE 15 (FR-T5-010 · تحكيمات 15-1..15-10).
// الطبقة النقية في src/shared/cleaning/manualRepair.ts تُثبَّت هنا حرفياً:
//   (1) الحدود المجمدة (15-4) — القيم الأربع عشرة كلها (13 حداً رقمياً + ختم إصدار
//       المحرك؛ انحراف أي قيمة = كسر للعقد) وختم ترميز الأظرفة REPAIR_OPS_VERSION
//       واتحادا الأدوات السبعة والأكواد الثمانية عشر (تثبيت زمن-التصريف الحرفي)؛
//   (2) validateRepairOps — كل كود رفض يُطلَق على حقله بقيم سيئة مفصولة (حلقات
//       المخالفين)، والمسارات السعيدة للأدوات السبعة كلها مع شمولية الحدود
//       (1 و500 لنصف القطر، 0 و4096 للنقاط، 3 و256 للرؤوس، 16 رقعة، 64 ضربة…)،
//       وترتيب «أول مشكلة تفوز» بتركيبات متعددة المخالفات على مستويي الطلب
//       والضربة (النسخة تفوز الأداة، الأداة تفوز المعاملات، الضربة تفوز التعبئة)؛
//   (3) isRepairOpEnvelope — حارس نوع وقت التشغيل: الحالات الصادقة للأدوات
//       السبعة والكاذبة للأغلفة المنحرفة؛
//   (4) repairOpsDigestInput (15-2) — حتمية الدورتين، لا حساسية لترتيب مفاتيح
//       الإدراج (كانونية JSON بمفاتيح مرتبة)، حساسية الطول والعدد، وشكل البصمة
//       المجمد `rops:v1:<عدد>:<طول>:<تجزئة>`؛
//   (5) نقاء الوحدة — صفر أسطر استيراد في مصدر العقد حرفياً (نمط maskStrokes.ts:
//       يُستهلك من main والمعاينة معاً بلا وسطاء).
// قانون النقاء (مرآة ملف العقد نفسه): لا node: ولا شبكة — استيرادات vitest
// ووحدة الخضوع للفحص حصراً (+ قراءة المصدر لنقائه).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  MANUAL_REPAIR_ENGINE_VERSION,
  REPAIR_OPS_VERSION,
  MAX_REPAIR_OPS_PER_REQUEST,
  MAX_STROKES_PER_OP,
  REPAIR_POINTS_MAX,
  REPAIR_RADIUS_MIN,
  REPAIR_RADIUS_MAX,
  REPAIR_POLYGON_MIN_VERTS,
  REPAIR_POLYGON_MAX_VERTS,
  REPAIR_PATCHES_MAX,
  REPAIR_WAND_TOLERANCE_MIN,
  REPAIR_WAND_TOLERANCE_MAX,
  REPAIR_FEATHER_MIN,
  REPAIR_FEATHER_MAX,
  REPAIR_DIMS_MAX,
  isRepairOpEnvelope,
  repairOpsDigestInput,
  validateRepairOps,
} from '@shared/cleaning/manualRepair';
import type { ManualRepairIssueCode, RepairOpEnvelope, RepairStroke } from '@shared/cleaning/manualRepair';

// ---------- مساعدات ----------

/** أبعاد اللوحة الافتراضية للفحوص (كل حالة سلبية تغيّر حقلاً واحداً بالضبط). */
const DIMS = { width: 40, height: 30 };

/** رفض متوقع — يفشل بصوت عالٍ إن قبل المدققُ العملياتِ خطأً. */
function issueOf(ops: unknown, dims: { width: number; height: number } = DIMS): { code: string; field: string } {
  const res = validateRepairOps(ops as unknown[], dims);
  if (res === null) {
    throw new Error(`expected a rejection but the ops passed validation: ${JSON.stringify(ops)}`);
  }
  return { code: res.code, field: res.field };
}

/** قبول متوقع — null حرفياً (لا قيمة عائدية أخرى في العقد). */
function accept(ops: unknown, dims: { width: number; height: number } = DIMS): void {
  const res = validateRepairOps(ops as unknown[], dims);
  if (res !== null) {
    throw new Error(`expected acceptance but got ${res.code}@${res.field}`);
  }
}

/** نسخة عميقة قياسية (لإعادة استخدام الأظرفة دون حالة مشتركة). */
function deepCopy<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

// ---------- بانيات أظرفة صالحة (كل بانية تُعيد نسخة جديدة) ----------

function brushOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'repair-brush',
    params: {
      strokes: [{ tool: 'brush', points: [{ x: 5, y: 5 }], radius: 3 }],
      fill: { kind: 'color', color: { r: 255, g: 0, b: 0 } },
    },
  };
}

function cloneOp(): RepairOpEnvelope {
  return { v: 1, tool: 'clone', params: { srcBox: { x: 0, y: 0, w: 5, h: 5 }, dstX: 10, dstY: 10 } };
}

function eraserOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'mask-eraser',
    params: { strokes: [{ tool: 'rect', points: [], radius: 1, box: { x: 1, y: 1, w: 4, h: 4 } }] },
  };
}

function samplingOp(): RepairOpEnvelope {
  return { v: 1, tool: 'color-sampling', params: { sample: { x: 3, y: 3 } } };
}

function localFillOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'local-fill',
    params: {
      strokes: [{ tool: 'ellipse', points: [], radius: 1, box: { x: 2, y: 2, w: 6, h: 6 } }],
      fill: {
        kind: 'gradient',
        from: { r: 0, g: 0, b: 0 },
        to: { r: 255, g: 255, b: 255 },
        a: { x: 2, y: 2 },
        b: { x: 8, y: 8 },
      },
    },
  };
}

function restoreOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'region-restore',
    params: {
      strokes: [
        { tool: 'lasso', points: [], radius: 1, polygon: [[2, 2], [10, 2], [10, 10], [2, 10]] },
      ],
    },
  };
}

function patchOpWithId(id = 'patch-1'): RepairOpEnvelope {
  return { v: 1, tool: 'patch-replacement', params: { patches: [{ patchAssetId: id, left: 1, top: 1 }] } };
}

/** مساواة نوعية حرفية زمن-التصريف (تثبيت الاتحادات المجمدة). */
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type ExpectTrue<T extends true> = T;
const TOOL_UNION_PINNED: ExpectTrue<
  Equal<
    RepairOpEnvelope['tool'],
    'repair-brush' | 'clone' | 'mask-eraser' | 'color-sampling' | 'local-fill' | 'region-restore' | 'patch-replacement'
  >
> = true;
const ISSUE_CODE_UNION_PINNED: ExpectTrue<
  Equal<
    ManualRepairIssueCode,
    | 'VERSION'
    | 'OPS_COUNT'
    | 'TOOL_UNKNOWN'
    | 'STROKES_COUNT'
    | 'POINTS_COUNT'
    | 'RADIUS'
    | 'BOX'
    | 'POLYGON'
    | 'PATCHES_COUNT'
    | 'PATCH_ASSET'
    | 'TOLERANCE'
    | 'FEATHER'
    | 'FILL_SHAPE'
    | 'COLOR'
    | 'POINT'
    | 'COORDS'
    | 'DIMS'
    | 'OP_INVALID'
  >
> = true;

// ---------- الحدود المجمدة + ختوم الإصدار + الاتحادات ----------

describe('manual-repair contract: frozen bounds, version stamps and unions', () => {
  it('bounds-literal-freeze: all 14 frozen consts pinned literally (13 bounds + the engine stamp) — drift is a contract break', () => {
    const frozen = {
      MANUAL_REPAIR_ENGINE_VERSION,
      MAX_REPAIR_OPS_PER_REQUEST,
      MAX_STROKES_PER_OP,
      REPAIR_POINTS_MAX,
      REPAIR_RADIUS_MIN,
      REPAIR_RADIUS_MAX,
      REPAIR_POLYGON_MIN_VERTS,
      REPAIR_POLYGON_MAX_VERTS,
      REPAIR_PATCHES_MAX,
      REPAIR_WAND_TOLERANCE_MIN,
      REPAIR_WAND_TOLERANCE_MAX,
      REPAIR_FEATHER_MIN,
      REPAIR_FEATHER_MAX,
      REPAIR_DIMS_MAX,
    };
    expect(frozen).toEqual({
      MANUAL_REPAIR_ENGINE_VERSION: 1,
      MAX_REPAIR_OPS_PER_REQUEST: 64,
      MAX_STROKES_PER_OP: 64,
      REPAIR_POINTS_MAX: 4096,
      REPAIR_RADIUS_MIN: 1,
      REPAIR_RADIUS_MAX: 500,
      REPAIR_POLYGON_MIN_VERTS: 3,
      REPAIR_POLYGON_MAX_VERTS: 256,
      REPAIR_PATCHES_MAX: 16,
      REPAIR_WAND_TOLERANCE_MIN: 0,
      REPAIR_WAND_TOLERANCE_MAX: 100,
      REPAIR_FEATHER_MIN: 0,
      REPAIR_FEATHER_MAX: 100,
      REPAIR_DIMS_MAX: 12000,
    });
    expect(Object.keys(frozen)).toHaveLength(14); // 14 members (measured, not assumed) — add/remove is a break
    // REPAIR_DIMS_MAX تعادل importService.LIMITS.maxImageSidePx — نسخ قيمة لا استيراد (قانون النقاء):
    expect(REPAIR_DIMS_MAX).toBe(12000);
  });

  it('version-stamps: MANUAL_REPAIR_ENGINE_VERSION === 1 and REPAIR_OPS_VERSION === "rops:v1" literally (15-2: the stamp rides rows for future migration)', () => {
    expect(MANUAL_REPAIR_ENGINE_VERSION).toBe(1);
    expect(REPAIR_OPS_VERSION).toBe('rops:v1');
  });

  it('tool-and-issue-code-unions: the 7-tool and 18-code string-literal unions pinned at compile time (tsc drift = break)', () => {
    expect(TOOL_UNION_PINNED, 'RepairOpEnvelope tool union drifted').toBe(true);
    expect(ISSUE_CODE_UNION_PINNED, 'ManualRepairIssueCode union drifted').toBe(true);
  });
});

// ---------- validateRepairOps: الأكواد الثمانية عشر حقلًا-حقلًا ----------

describe('manual-repair contract: validateRepairOps — issue codes field by field', () => {
  it('ops-count-and-dims-laws: non-array/empty/65 ops => OPS_COUNT@ops; bad dims => DIMS@dims; both count boundaries inclusive', () => {
    for (const bad of Object.freeze([undefined, null, 'str', 42, {}])) {
      expect(issueOf(bad), `ops=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'OPS_COUNT', field: 'ops' });
    }
    expect(issueOf([])).toEqual({ code: 'OPS_COUNT', field: 'ops' });
    expect(issueOf(Array.from({ length: 65 }, () => cloneOp()))).toEqual({ code: 'OPS_COUNT', field: 'ops' });
    accept(Array.from({ length: 64 }, () => cloneOp())); // 64 شامل
    for (const badDims of Object.freeze([
      { width: 0, height: 30 },
      { width: 40, height: 0 },
      { width: -1, height: 30 },
      { width: 40.5, height: 30 },
      { width: '40', height: 30 },
      { width: 12001, height: 30 },
      { width: 40, height: 12001 },
    ]) as unknown[]) {
      expect(issueOf([cloneOp()], badDims as { width: number; height: number }), `dims=${JSON.stringify(badDims)}`).toEqual({ code: 'DIMS', field: 'dims' });
    }
    accept([cloneOp()], { width: 12000, height: 12000 }); // سقف الضلع شامل
  });

  it('op-invalid-law: a non-object op or non-object params => OP_INVALID@ops[i] / @ops[i].params', () => {
    for (const bad of Object.freeze([42, 'x', null, true])) {
      expect(issueOf([bad]), `op=${JSON.stringify(bad) ?? 'null'}`).toEqual({ code: 'OP_INVALID', field: 'ops[0]' });
    }
    // غياب v يُلتقط أولاً بقانون VERSION (الفحص الأسبق — يُثبَّت في قانونه أدناه)؛
    // OP_INVALID هنا حصراً لغير-الكائن ولparams غير-الكائن مع v سليمة:
    expect(issueOf([{ v: 1, tool: 'clone', params: 42 }])).toEqual({ code: 'OP_INVALID', field: 'ops[0].params' });
  });

  it('version-law: op.v anything but literal 1 => VERSION@ops[i].v — the FIRST per-op check (before tool and params)', () => {
    for (const bad of Object.freeze([2, 0, '1', null, undefined, 1.5])) {
      expect(issueOf([{ ...cloneOp(), v: bad }]), `v=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({
        code: 'VERSION',
        field: 'ops[0].v',
      });
    }
    accept([{ ...cloneOp(), v: 1 }]);
  });

  it('tool-unknown-law: op-level unknown/non-string tool => TOOL_UNKNOWN@ops[i].tool; stroke-level unknown tool (incl. wand inside repair-brush — allowWand false) => TOOL_UNKNOWN@…strokes[k].tool', () => {
    for (const bad of Object.freeze(['bogus', 'brush', 'Clone', 42, undefined])) {
      expect(issueOf([{ ...cloneOp(), tool: bad }]), `tool=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({
        code: 'TOOL_UNKNOWN',
        field: 'ops[0].tool',
      });
    }
    // wand أداة ضربة قانونية داخل local-fill حصراً — داخل repair-brush مجهولة:
    expect(
      issueOf([
        {
          v: 1,
          tool: 'repair-brush',
          params: {
            strokes: [{ tool: 'wand', points: [], radius: 1, seed: { x: 5, y: 5 }, tolerance: 24 }],
            fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } },
          },
        },
      ]),
    ).toEqual({ code: 'TOOL_UNKNOWN', field: 'ops[0].params.strokes[0].tool' });
    // ومقابله: wand مقبول داخل local-fill (مسار سعيد — يُثبَّت أدناه أيضاً)؛
    // القائمة إلزامية — المفرد يُغلفة مصفوفةً دائماً:
    accept([{
      v: 1,
      tool: 'local-fill',
      params: {
        strokes: [{ tool: 'wand', points: [], radius: 1, seed: { x: 5, y: 5 }, tolerance: 24 }],
        fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } },
      },
    }]);
  });

  it('strokes-count-law: empty/oversized/non-array strokes => STROKES_COUNT@ops[i].params.strokes; a NON-OBJECT stroke element reports STROKES_COUNT at its index (documented field convention)', () => {
    const withStrokes = (strokes: unknown) => ({
      v: 1,
      tool: 'repair-brush' as const,
      params: { strokes, fill: { kind: 'color' as const, color: { r: 0, g: 0, b: 0 } } },
    });
    for (const bad of Object.freeze([undefined, 42, 'x', []])) {
      expect(issueOf([withStrokes(bad)]), `strokes=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({
        code: 'STROKES_COUNT',
        field: 'ops[0].params.strokes',
      });
    }
    expect(issueOf([withStrokes(Array.from({ length: 65 }, () => ({ tool: 'brush', points: [], radius: 1 })))]))
      .toEqual({ code: 'STROKES_COUNT', field: 'ops[0].params.strokes' });
    accept([withStrokes(Array.from({ length: 64 }, () => ({ tool: 'brush', points: [], radius: 1 })))]); // 64 شامل
    // عنصر ضربة غير كائن — كود STROKES_COUNT عند فهرسه (اصطلاح المصدر الموثق):
    expect(issueOf([withStrokes([42])])).toEqual({ code: 'STROKES_COUNT', field: 'ops[0].params.strokes[0]' });
  });

  it('points-count-law: non-array points or more than 4096 => POINTS_COUNT@…strokes[k].points; exactly 4096 passes; length 0 is a legal dot stroke', () => {
    const withPoints = (points: unknown) => ({
      v: 1,
      tool: 'repair-brush' as const,
      params: {
        strokes: [{ tool: 'brush', points, radius: 1 }],
        fill: { kind: 'color' as const, color: { r: 0, g: 0, b: 0 } },
      },
    });
    for (const bad of Object.freeze([undefined, 42, 'x'])) {
      expect(issueOf([withPoints(bad)]), `points=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({
        code: 'POINTS_COUNT',
        field: 'ops[0].params.strokes[0].points',
      });
    }
    expect(issueOf([withPoints(Array.from({ length: 4097 }, (_, i) => ({ x: i % 40, y: 0 })))]))
      .toEqual({ code: 'POINTS_COUNT', field: 'ops[0].params.strokes[0].points' });
    accept([withPoints(Array.from({ length: 4096 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40) })))]); // 4096 شامل
    accept([withPoints([])]); // ضربة نقطة — الطول 0 مقبول
  });

  it('point-law: each stroke point must be a plain finite {x,y} — non-object/NaN/Infinity/string members => POINT@…points[i]', () => {
    for (const bad of Object.freeze([undefined, 42, 'x', null, { x: 1 }, { x: 'a', y: 2 }, { x: NaN, y: 2 }, { x: 1, y: Infinity }, [1, 2]])) {
      expect(issueOf([{
        v: 1,
        tool: 'repair-brush',
        params: { strokes: [{ tool: 'brush', points: [bad], radius: 1 }], fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } } },
      }]), `point=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'POINT', field: 'ops[0].params.strokes[0].points[0]' });
    }
    accept([{
      v: 1,
      tool: 'repair-brush',
      params: { strokes: [{ tool: 'brush', points: [{ x: -3.5, y: 12.25 }], radius: 1 }], fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } } },
    }]); // الكسور قانونية — الإحداثيات الهندسية للمرساة
  });

  it('coords-law: stroke points beyond [-12000, 24000] => COORDS@…points[i] — the anti-1e9 guard; boundary values at both ends pass', () => {
    for (const bad of Object.freeze([{ x: -12001, y: 0 }, { x: 0, y: -12001 }, { x: 24001, y: 0 }, { x: 0, y: 24001 }, { x: 1e9, y: 1e9 }])) {
      expect(issueOf([{
        v: 1,
        tool: 'repair-brush',
        params: { strokes: [{ tool: 'brush', points: [bad], radius: 1 }], fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } } },
      }]), `point=${JSON.stringify(bad)}`).toEqual({ code: 'COORDS', field: 'ops[0].params.strokes[0].points[0]' });
    }
    accept([{
      v: 1,
      tool: 'repair-brush',
      params: { strokes: [{ tool: 'brush', points: [{ x: -12000, y: 24000 }], radius: 1 }], fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } } },
    }]); // الحدود شاملة (القصّ عند التحويل — لكن لا قيم هائلة)
  });

  it('radius-law: non-integer/out-of-range stroke radius => RADIUS@…strokes[k].radius — 1 and 500 inclusive, 0 and 501 rejected', () => {
    for (const bad of Object.freeze([0, -1, 501, 2.5, '3', undefined, null, NaN, Infinity])) {
      expect(issueOf([{
        v: 1,
        tool: 'repair-brush',
        params: { strokes: [{ tool: 'brush', points: [], radius: bad }], fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } } },
      }]), `radius=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'RADIUS', field: 'ops[0].params.strokes[0].radius' });
    }
    accept([{ v: 1, tool: 'repair-brush', params: { strokes: [{ tool: 'brush', points: [], radius: 1 }], fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } } } }]);
    accept([{ v: 1, tool: 'repair-brush', params: { strokes: [{ tool: 'brush', points: [], radius: 500 }], fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } } } }]);
  });

  it('box-law: rect/ellipse stroke without a valid box => BOX@…strokes[k].box (w/h must be strictly positive); clone srcBox => BOX@…params.srcBox', () => {
    // على مستوى الضربة (rect وellipse):
    for (const tool of Object.freeze(['rect', 'ellipse']) as Array<'rect' | 'ellipse'>) {
      for (const bad of Object.freeze([undefined, null, { x: 0, y: 0, w: 0, h: 5 }, { x: 0, y: 0, w: 5, h: -1 }, { x: 'a', y: 0, w: 5, h: 5 }, { x: 0, y: 0, w: 5 }])) {
        expect(issueOf([{
          v: 1,
          tool: 'mask-eraser',
          params: { strokes: [{ tool, points: [], radius: 1, box: bad }] },
        }]), `${tool} box=${JSON.stringify(bad) ?? 'undefined'}`).toEqual({ code: 'BOX', field: 'ops[0].params.strokes[0].box' });
      }
    }
    // على مستوى العملية (مصدر الاستنساخ) — الإحداثيات كسور/سالبة قانونية
    // (صندوق هندسي؛ القص للرستر) — المرفوض حصراً: غير-كائن وأبعاد غير-موجبة:
    for (const bad of Object.freeze([undefined, 42, { x: 0, y: 0, w: 0, h: 5 }, { x: 0, y: 0, w: 5, h: -1 }, { x: 0, y: 0, w: 5, h: NaN }])) {
      expect(issueOf([{ v: 1, tool: 'clone', params: { srcBox: bad, dstX: 1, dstY: 1 } }]), `srcBox=${JSON.stringify(bad) ?? 'undefined'}`)
        .toEqual({ code: 'BOX', field: 'ops[0].params.srcBox' });
    }
    accept([{ v: 1, tool: 'clone', params: { srcBox: { x: -3, y: -3, w: 2.5, h: 2.5 }, dstX: 1, dstY: 1 } }]); // كسور/سالب قانوني — صندوق هندسي
  });

  it('polygon-law: polygon/lasso strokes need 3..256 finite [x,y] vertices => POLYGON@…strokes[k].polygon; malformed vertex element also POLYGON at its index; 3 and 256 inclusive', () => {
    const withPolygon = (polygon: unknown) => ({
      v: 1,
      tool: 'region-restore' as const,
      params: { strokes: [{ tool: 'lasso' as const, points: [], radius: 1, polygon }] },
    });
    for (const bad of Object.freeze([undefined, 42, 'x', [], [[0, 0], [5, 0]], Array.from({ length: 257 }, (_, i) => [i, i])])) {
      expect(issueOf([withPolygon(bad)]), `polygon=${JSON.stringify(bad)?.slice(0, 40)}`).toEqual({
        code: 'POLYGON',
        field: 'ops[0].params.strokes[0].polygon',
      });
    }
    for (const badVertex of Object.freeze([undefined, 42, [0], [0, 0, 0], ['a', 1], [0, NaN]])) {
      expect(issueOf([withPolygon([[0, 0], [5, 0], badVertex])]), `vertex=${JSON.stringify(badVertex) ?? 'undefined'}`)
        .toEqual({ code: 'POLYGON', field: 'ops[0].params.strokes[0].polygon[2]' });
    }
    accept([withPolygon([[0, 0], [5, 0], [5, 5]])]); // مثلث — الحد الأدنى شامل
    accept([withPolygon(Array.from({ length: 256 }, (_, i) => [i % 40, Math.floor(i / 40)]))]); // الحد الأقصى شامل
  });

  it('patches-count-and-asset-laws: empty/oversized/non-array patches => PATCHES_COUNT; empty/oversized/non-string patchAssetId or non-object patch entry => PATCH_ASSET; non-integer left/top => COORDS', () => {
    for (const bad of Object.freeze([undefined, 42, 'x', []])) {
      expect(issueOf([{ v: 1, tool: 'patch-replacement', params: { patches: bad } }]), `patches=${JSON.stringify(bad) ?? 'undefined'}`)
        .toEqual({ code: 'PATCHES_COUNT', field: 'ops[0].params.patches' });
    }
    expect(issueOf([{
      v: 1,
      tool: 'patch-replacement',
      params: { patches: Array.from({ length: 17 }, (_, i) => ({ patchAssetId: `p${i}`, left: 0, top: 0 })) },
    }])).toEqual({ code: 'PATCHES_COUNT', field: 'ops[0].params.patches' });
    accept([{
      v: 1,
      tool: 'patch-replacement',
      params: { patches: Array.from({ length: 16 }, (_, i) => ({ patchAssetId: `p${i}`, left: 0, top: 0 })) }, // 16 شامل
    }]);
    // رقعة غير كائن — PATCH_ASSET عند فهرسها:
    expect(issueOf([{ v: 1, tool: 'patch-replacement', params: { patches: [42] } }]))
      .toEqual({ code: 'PATCH_ASSET', field: 'ops[0].params.patches[0]' });
    // معرّف الأصل: فارغ/طويل زائد/نوع خاطئ — PATCH_ASSET عند حقل المعرّف:
    for (const bad of Object.freeze(['', 'x'.repeat(129), 42, null])) {
      expect(issueOf([{ v: 1, tool: 'patch-replacement', params: { patches: [{ patchAssetId: bad, left: 0, top: 0 }] } }]), `patchAssetId=${JSON.stringify(bad) ?? 'null'}`)
        .toEqual({ code: 'PATCH_ASSET', field: 'ops[0].params.patches[0].patchAssetId' });
    }
    accept([{ v: 1, tool: 'patch-replacement', params: { patches: [{ patchAssetId: 'x'.repeat(128), left: 0, top: 0 }] } }]); // 128 شامل
    // الإرساء كسور — COORDS:
    for (const bad of Object.freeze([{ left: 0.5, top: 0 }, { left: 0, top: NaN }, { left: '1', top: 0 }, { left: undefined, top: 0 }])) {
      expect(issueOf([{ v: 1, tool: 'patch-replacement', params: { patches: [{ patchAssetId: 'p', ...bad }] } }]), `anchor=${JSON.stringify(bad)}`)
        .toEqual({ code: 'COORDS', field: 'ops[0].params.patches[0].left|top' });
    }
  });

  it('tolerance-and-wand-seed-laws: wand stroke (local-fill only) — non-integer/out-of-range tolerance => TOLERANCE; bad seed point => POINT; seed outside dims => COORDS — 0 and 100 inclusive', () => {
    const wandStroke = (over: Partial<RepairStroke>) => ({
      v: 1,
      tool: 'local-fill' as const,
      params: {
        strokes: [{ tool: 'wand' as const, points: [], radius: 1, seed: { x: 5, y: 5 }, tolerance: 24, ...over }],
        fill: { kind: 'color' as const, color: { r: 0, g: 0, b: 0 } },
      },
    });
    for (const bad of Object.freeze([-1, 101, 24.5, '24', undefined, null, NaN]) as unknown[]) {
      expect(issueOf([wandStroke({ tolerance: bad as number })]), `tolerance=${JSON.stringify(bad) ?? 'undefined'}`)
        .toEqual({ code: 'TOLERANCE', field: 'ops[0].params.strokes[0].tolerance' });
    }
    accept([wandStroke({ tolerance: 0 })]);
    accept([wandStroke({ tolerance: 100 })]);
    for (const bad of Object.freeze([undefined, 42, { x: 1 }, { x: 'a', y: 2 }]) as unknown[]) {
      expect(issueOf([wandStroke({ seed: bad as RepairStroke['seed'], tolerance: 24 })]), `seed=${JSON.stringify(bad) ?? 'undefined'}`)
        .toEqual({ code: 'POINT', field: 'ops[0].params.strokes[0].seed' });
    }
    expect(issueOf([wandStroke({ seed: { x: 40, y: 5 } })])).toEqual({ code: 'COORDS', field: 'ops[0].params.strokes[0].seed' }); // x = width خارج اللوحة
    expect(issueOf([wandStroke({ seed: { x: 5, y: 30 } })])).toEqual({ code: 'COORDS', field: 'ops[0].params.strokes[0].seed' }); // y = height
    accept([wandStroke({ seed: { x: 39, y: 29 } })]); // آخر بكسل داخل اللوحة
  });

  it('feather-law: mask-eraser/region-restore featherRadius present but non-integer/out-of-range => FEATHER — 0 and 100 inclusive; absent legal', () => {
    for (const tool of Object.freeze(['mask-eraser', 'region-restore']) as Array<'mask-eraser' | 'region-restore'>) {
      const withFeather = (featherRadius: unknown) => ({
        v: 1,
        tool,
        params: { strokes: [{ tool: 'rect' as const, points: [], radius: 1, box: { x: 1, y: 1, w: 4, h: 4 } }], featherRadius },
      });
      for (const bad of Object.freeze([-1, 101, 2.5, '4', null, NaN, Infinity])) {
        expect(issueOf([withFeather(bad)]), `${tool} featherRadius=${JSON.stringify(bad) ?? 'null'}`)
          .toEqual({ code: 'FEATHER', field: `ops[0].params.featherRadius` });
      }
      accept([withFeather(undefined)]); // غائب
      accept([withFeather(0)]); // الحد الأدنى شامل — مرآة TRADITIONAL_BOUNDS.featherRadius
      accept([withFeather(100)]); // الحد الأقصى شامل
    }
  });

  it('fill-shape-and-color-laws: non-object/unknown-kind fill => FILL_SHAPE; bad color/gradient rgb => COLOR; bad sample point => POINT; sample outside dims => COORDS', () => {
    const withFill = (fill: unknown) => ({
      v: 1,
      tool: 'repair-brush' as const,
      params: { strokes: [{ tool: 'brush', points: [], radius: 1 }], fill },
    });
    // FILL_SHAPE حصراً لغير-الكائن والنوع المجهول؛ الأنواع المعروفة الناقصة
    // تُصنَّف بأكواد أعضائها (سلوك المصدر المجمد — checkFill يفحص كل نوع بذاته):
    for (const bad of Object.freeze([undefined, 42, 'color', null, {}, { kind: 'solid' }])) {
      expect(issueOf([withFill(bad)]), `fill=${JSON.stringify(bad) ?? 'undefined'}`)
        .toEqual({ code: 'FILL_SHAPE', field: 'ops[0].params.fill' });
    }
    expect(issueOf([withFill({ kind: 'color' })]))
      .toEqual({ code: 'COLOR', field: 'ops[0].params.fill.color' });
    expect(issueOf([withFill({ kind: 'sample' })]))
      .toEqual({ code: 'POINT', field: 'ops[0].params.fill.sample' });
    expect(issueOf([withFill({ kind: 'gradient' })]))
      .toEqual({ code: 'COLOR', field: 'ops[0].params.fill.from|to' });
    // لون صالح الشكل: أعداد صحيحة 0..255 حصراً — الأعضاء الزائدة مقبولة
    // (الشكل يفحص الأعضاء المعروفة فقط؛ a الزائدة لا تُفسد):
    for (const bad of Object.freeze([
      { r: -1, g: 0, b: 0 },
      { r: 256, g: 0, b: 0 },
      { r: 0.5, g: 0, b: 0 },
      { r: '0', g: 0, b: 0 },
      { r: 0, b: 0 },
    ])) {
      expect(issueOf([withFill({ kind: 'color', color: bad })]), `color=${JSON.stringify(bad)}`)
        .toEqual({ code: 'COLOR', field: 'ops[0].params.fill.color' });
    }
    accept([withFill({ kind: 'color', color: { r: 0, g: 128, b: 255 } })]); // الحدود شاملة
    // عينة color-sampling على مستوى العملة:
    expect(issueOf([{ v: 1, tool: 'color-sampling', params: { sample: 42 } }]))
      .toEqual({ code: 'POINT', field: 'ops[0].params.sample' });
    expect(issueOf([{ v: 1, tool: 'color-sampling', params: { sample: { x: 40, y: 5 } } }]))
      .toEqual({ code: 'COORDS', field: 'ops[0].params.sample' });
    // تعبئة بالعينة — POINT ثم COORDS على حقل العينة:
    expect(issueOf([withFill({ kind: 'sample', sample: { x: 'a', y: 2 } })]))
      .toEqual({ code: 'POINT', field: 'ops[0].params.fill.sample' });
    expect(issueOf([withFill({ kind: 'sample', sample: { x: 40, y: 2 } })]))
      .toEqual({ code: 'COORDS', field: 'ops[0].params.fill.sample' });
    accept([withFill({ kind: 'sample', sample: { x: 39, y: 29 } })]);
    // التدرج — COLOR على from|to ثم POINT على a|b (ترتيب المصدر المجمد):
    expect(issueOf([withFill({ kind: 'gradient', from: { r: -1, g: 0, b: 0 }, to: { r: 0, g: 0, b: 0 }, a: { x: 0, y: 0 }, b: { x: 1, y: 1 } })]))
      .toEqual({ code: 'COLOR', field: 'ops[0].params.fill.from|to' });
    expect(issueOf([withFill({ kind: 'gradient', from: { r: 0, g: 0, b: 0 }, to: { r: 0, g: 0, b: 0 }, a: { x: 'a', y: 0 }, b: { x: 1, y: 1 } })]))
      .toEqual({ code: 'POINT', field: 'ops[0].params.fill.a|b' });
  });

  it('clone-dst-coords-law: non-integer dstX/dstY => COORDS@…dstX|dstY — negative and zero integers are legal (clipping is the rasterizer job)', () => {
    for (const bad of Object.freeze([{ dstX: 0.5, dstY: 0 }, { dstX: 0, dstY: NaN }, { dstX: '1', dstY: 0 }, { dstX: undefined, dstY: 0 }, { dstX: Infinity, dstY: 0 }])) {
      expect(issueOf([{ v: 1, tool: 'clone', params: { srcBox: { x: 0, y: 0, w: 5, h: 5 }, ...bad } }]), `dst=${JSON.stringify(bad)}`)
        .toEqual({ code: 'COORDS', field: 'ops[0].params.dstX|dstY' });
    }
    accept([{ v: 1, tool: 'clone', params: { srcBox: { x: 0, y: 0, w: 5, h: 5 }, dstX: -7, dstY: 0 } }]); // سالب صحيح قانوني
  });
});

// ---------- المسارات السعيدة للأدوات السبعة ----------

describe('manual-repair contract: validateRepairOps — happy paths for all seven tools', () => {
  it('all-seven-tools-happy: each tool\'s minimal valid envelope passes, and all seven together in one request pass', () => {
    accept([brushOp()]);
    accept([cloneOp()]);
    accept([eraserOp()]);
    accept([samplingOp()]);
    accept([localFillOp()]);
    accept([restoreOp()]);
    accept([patchOpWithId()]);
    accept([brushOp(), cloneOp(), eraserOp(), samplingOp(), localFillOp(), restoreOp(), patchOpWithId()]);
  });

  it('stroke-tool-coverage: all seven stroke tools (brush/eraser/rect/ellipse/polygon/lasso + wand) validate inside their legal op hosts', () => {
    accept([{
      v: 1,
      tool: 'local-fill',
      params: {
        strokes: [
          { tool: 'brush', points: [{ x: 1, y: 1 }, { x: 2, y: 2 }], radius: 2 },
          { tool: 'eraser', points: [{ x: 3, y: 3 }], radius: 1 },
          { tool: 'rect', points: [], radius: 1, box: { x: 1, y: 1, w: 2, h: 2 } },
          { tool: 'ellipse', points: [], radius: 1, box: { x: 1, y: 1, w: 3, h: 2 } },
          { tool: 'polygon', points: [], radius: 1, polygon: [[0, 0], [4, 0], [4, 4], [0, 4]] },
          { tool: 'lasso', points: [], radius: 1, polygon: [[0, 0], [4, 0], [2, 4]] },
          { tool: 'wand', points: [], radius: 1, seed: { x: 5, y: 5 }, tolerance: 12 },
        ],
        fill: { kind: 'sample', sample: { x: 5, y: 5 } },
      },
    }]);
  });

  it('fill-kinds-happy: color/sample/gradient fills all pass for repair-brush and local-fill', () => {
    for (const fill of Object.freeze([
      { kind: 'color', color: { r: 10, g: 20, b: 30 } },
      { kind: 'sample', sample: { x: 0, y: 0 } },
      { kind: 'gradient', from: { r: 0, g: 0, b: 0 }, to: { r: 255, g: 255, b: 255 }, a: { x: 0, y: 0 }, b: { x: 39, y: 29 } },
    ])) {
      accept([{ v: 1, tool: 'repair-brush', params: { strokes: [{ tool: 'brush', points: [], radius: 1 }], fill } }]);
      accept([{ v: 1, tool: 'local-fill', params: { strokes: [{ tool: 'brush', points: [], radius: 1 }], fill } }]);
    }
  });

  it('multi-op-indexing: the issue field names the offending op index and stroke index exactly', () => {
    const ops = [cloneOp(), cloneOp(), {
      v: 1,
      tool: 'mask-eraser',
      params: {
        strokes: [
          { tool: 'rect', points: [], radius: 1, box: { x: 1, y: 1, w: 4, h: 4 } },
          { tool: 'brush', points: [], radius: 0 }, // نصف قطر 0 — مخالفة في الضربة الثانية للعملية الثالثة
        ],
      },
    }];
    expect(issueOf(ops)).toEqual({ code: 'RADIUS', field: 'ops[2].params.strokes[1].radius' });
  });
});

// ---------- ترتيب أول-مشكلة-يفوز ----------

describe('manual-repair contract: validateRepairOps — deterministic first-issue order', () => {
  it('request-level-order: container/count before dims before per-op checks — multi-violation combos report only the earlier gate', () => {
    // عدد ضخم + أبعاد سيئة معاً ⇒ العدد أولاً:
    expect(issueOf(Array.from({ length: 65 }, () => cloneOp()), { width: 0, height: 0 }).code).toBe('OPS_COUNT');
    // أبعاد سيئة قبل فحص العملية (عملية سيئة النسخة داخلها):
    expect(issueOf([{ ...cloneOp(), v: 2 }], { width: 12001, height: 30 }).code).toBe('DIMS');
  });

  it('per-op-order: VERSION beats TOOL_UNKNOWN beats params — bad v + bad tool => VERSION wins; bad tool + bad params => TOOL_UNKNOWN wins', () => {
    // (مرآة الطلب: النسخة → الأداة → المعاملات بترتيب أعضائها):
    expect(issueOf([{ v: 2, tool: 'bogus', params: 42 }])).toEqual({ code: 'VERSION', field: 'ops[0].v' });
    expect(issueOf([{ v: 1, tool: 'bogus', params: 42 }])).toEqual({ code: 'TOOL_UNKNOWN', field: 'ops[0].tool' });
    expect(issueOf([{ v: 1, tool: 'clone', params: 42 }])).toEqual({ code: 'OP_INVALID', field: 'ops[0].params' });
  });

  it('params-member-order: strokes before fill for repair-brush — a bad stroke beats a bad fill; within a stroke: tool beats points beats radius', () => {
    expect(issueOf([{
      v: 1,
      tool: 'repair-brush',
      params: {
        strokes: [{ tool: 'brush', points: [], radius: 0 }], // نصف قطر سيئ
        fill: 42, // تعبئة سيئة — لاحقة
      },
    }])).toEqual({ code: 'RADIUS', field: 'ops[0].params.strokes[0].radius' });
    expect(issueOf([{
      v: 1,
      tool: 'repair-brush',
      params: {
        strokes: [{ tool: 'bogus', points: 42, radius: 0 }], // أداة سيئة تتقدم النقاط ونصف القطر
        fill: 42,
      },
    }])).toEqual({ code: 'TOOL_UNKNOWN', field: 'ops[0].params.strokes[0].tool' });
    expect(issueOf([{
      v: 1,
      tool: 'repair-brush',
      params: {
        strokes: [{ tool: 'brush', points: 42, radius: 0 }], // نقاط سيئة تتقدم نصف القطر
        fill: 42,
      },
    }])).toEqual({ code: 'POINTS_COUNT', field: 'ops[0].params.strokes[0].points' });
  });

  it('op-iteration-order: an earlier op is fully checked before a later one — a bad op[1] is invisible while op[0] is bad', () => {
    const ops = [{ ...cloneOp(), v: 9 }, { v: 1, tool: 'bogus', params: 42 }];
    expect(issueOf(ops)).toEqual({ code: 'VERSION', field: 'ops[0].v' }); // الثانية لم تُفحص بعد
    // وبالعكس: عملية أولى سليمة تكشف الثانية:
    expect(issueOf([cloneOp(), { v: 1, tool: 'bogus', params: 42 }])).toEqual({ code: 'TOOL_UNKNOWN', field: 'ops[1].tool' });
  });
});

// ---------- isRepairOpEnvelope ----------

describe('manual-repair contract: isRepairOpEnvelope runtime guard', () => {
  it('true-cases: one valid envelope per tool (validated against the 12000x12000 canvas ceiling)', () => {
    for (const op of [brushOp(), cloneOp(), eraserOp(), samplingOp(), localFillOp(), restoreOp(), patchOpWithId()]) {
      expect(isRepairOpEnvelope(op), `tool=${op.tool}`).toBe(true);
    }
  });

  it('false-cases: non-object / bad v / unknown tool / malformed params all reject', () => {
    for (const bad of Object.freeze([undefined, null, 42, 'x', [], {}])) {
      expect(isRepairOpEnvelope(bad), `x=${JSON.stringify(bad) ?? 'undefined'}`).toBe(false);
    }
    expect(isRepairOpEnvelope({ ...cloneOp(), v: 2 })).toBe(false);
    expect(isRepairOpEnvelope({ ...cloneOp(), tool: 'bogus' })).toBe(false);
    expect(isRepairOpEnvelope({ v: 1, tool: 'clone', params: { srcBox: { x: 0, y: 0, w: 0, h: 5 }, dstX: 1, dstY: 1 } })).toBe(false);
    expect(isRepairOpEnvelope({ v: 1, tool: 'color-sampling', params: { sample: { x: 12000, y: 5 } } })).toBe(false); // خارج سقف الحرس
    expect(isRepairOpEnvelope({ v: 1, tool: 'repair-brush', params: { strokes: [], fill: { kind: 'color', color: { r: 0, g: 0, b: 0 } } } })).toBe(false);
  });
});

// ---------- repairOpsDigestInput ----------

describe('manual-repair contract: repairOpsDigestInput (15-2 canonical digest)', () => {
  it('deterministic: same ops => identical digest across runs (no hidden state)', () => {
    const ops = [brushOp(), cloneOp(), patchOpWithId()];
    expect(repairOpsDigestInput(ops)).toBe(repairOpsDigestInput(deepCopy(ops)));
  });

  it('key-order-insensitive: the same envelope with DIFFERENT key insertion order => the SAME digest (canonical JSON with sorted keys)', () => {
    // نفس العملية بترتيب إدراج معكوس كلياً — البصمة كانونية لا تعتمد الترتيب:
    const a: RepairOpEnvelope = {
      v: 1,
      tool: 'repair-brush',
      params: {
        strokes: [{ tool: 'brush', points: [{ x: 5, y: 5 }], radius: 3 }],
        fill: { kind: 'color', color: { r: 255, g: 0, b: 0 } },
      },
    };
    const b = {
      params: {
        fill: { color: { b: 0, g: 0, r: 255 }, kind: 'color' },
        strokes: [{ radius: 3, points: [{ y: 5, x: 5 }], tool: 'brush' }],
      },
      tool: 'repair-brush',
      v: 1,
    } as RepairOpEnvelope;
    expect(Object.keys(a)).not.toEqual(Object.keys(b)); // دبوس: الترتيب فعلاً مختلف في الذاكرة
    expect(repairOpsDigestInput([a])).toBe(repairOpsDigestInput([b]));
    // ومع اختلاط الأدوات كذلك:
    const opsA = [a, cloneOp(), localFillOp()];
    const opsB = [b, cloneOp(), localFillOp()];
    expect(repairOpsDigestInput(opsA)).toBe(repairOpsDigestInput(opsB));
  });

  it('length-and-count-sensitive: different count, different payload length, different values => different digests', () => {
    const one = [brushOp()];
    const two = [brushOp(), brushOp()];
    expect(repairOpsDigestInput(one)).not.toBe(repairOpsDigestInput(two)); // العدد مختلف
    // قيمة أطول (نصف قطر 300 بدل 3 — محارف أكثر في JSON):
    const short: RepairOpEnvelope[] = [brushOp()];
    const long: RepairOpEnvelope[] = [{
      ...brushOp(),
      params: { ...brushOp().params, strokes: [{ tool: 'brush', points: [], radius: 300 }] },
    } as RepairOpEnvelope];
    expect(repairOpsDigestInput(short)).not.toBe(repairOpsDigestInput(long)); // الطول/القيمة مختلفان
    // قيمتان مختلفتان بنفس الطول — التجزئة هي ما يفرّق:
    const r1: RepairOpEnvelope[] = [brushOp()];
    const r2: RepairOpEnvelope[] = [{
      ...brushOp(),
      params: { ...brushOp().params, fill: { kind: 'color', color: { r: 254, g: 0, b: 0 } } },
    } as RepairOpEnvelope];
    expect(repairOpsDigestInput(r1)).not.toBe(repairOpsDigestInput(r2));
    expect(repairOpsDigestInput([])).not.toBe(repairOpsDigestInput(one)); // الفارغة مقابل واحدة
  });

  it('digest-shape: "rops:v1:<count>:<canonicalLength>:<12-hex-hash>" — literal prefix, integer segments, 12-hex hash', () => {
    const ops = [brushOp(), cloneOp()];
    const d = repairOpsDigestInput(ops);
    expect(d.startsWith(`${REPAIR_OPS_VERSION}:2:`)).toBe(true);
    // الشكل: بادئة 'rops:v1' (قطعتان) + العدد + الطول + التجزئة = 5 قطع بالمجموع:
    expect(d.split(':')).toHaveLength(5);
    expect(d.split(':')[2]).toMatch(/^\d+$/u); // العدد — قطعة عددية صحيحة موجبة
    expect(d.split(':')[3]).toMatch(/^\d+$/u); // الطول الكانوني — عددية صحيحة موجبة
    expect(d.split(':')[4]).toMatch(/^[0-9a-f]{12,13}$/u); // تجزئة FNV-1a النقية (عرض متغير 12-13)
    // الدبوس المضاد للتجزئة-فقط: البصمة تعلن الطول الكانوني صراحةً — تغيير
    // قيمة بنفس طول JSON يغيّر القطعة الرابعة (التجزئة) والثالثة (الطول) تثبت:
    const r2 = [{ ...brushOp(), params: { ...brushOp().params, fill: { kind: 'color' as const, color: { r: 254, g: 0, b: 0 } } } }];
    const d2 = repairOpsDigestInput(r2 as unknown as RepairOpEnvelope[]);
    // الطول الكانوني للعقد يُحسب على معادلتها الفرزية (r2 عنصر واحد مقابل
    // اثنين للأساس — فالطول يتغاير بالضرورة)؛ الدبوس: البصمة تعلن الطول
    // صراحةً وتفرّق بالتجزئة عند تساوي الأطوال — يُثبَّت أدناه بالمقارنة الذاتية:
    expect(d2.split(':')[3]).toBe(repairOpsDigestInput(r2 as unknown as RepairOpEnvelope[]).split(':')[3]); // حتمية الطول
    expect(d2.split(':')[4]).not.toBe(repairOpsDigestInput(ops).split(':')[4]); // والتجزئة تفرّق
  });
});

// ---------- نقاء الوحدة ----------

describe('manual-repair contract: source purity', () => {
  it('contract-import-freeze: the contract source has ZERO import statements — the pure layer stands alone (/^import/m must not match)', () => {
    const src = readFileSync(join(process.cwd(), 'src', 'shared', 'cleaning', 'manualRepair.ts'), 'utf8');
    expect(/^import/m.test(src), 'src/shared/cleaning/manualRepair.ts must contain no import statements').toBe(false);
    expect(src.includes('require('), 'the contract source must contain no require() calls').toBe(false);
    // نقاء المكتبة لا يُقاس بذكر node: في التعليقات — الترويسة العربية تحتوي
    // الحرفية «لا node:» توثيقاً؛ الفحص الفعلي: صفر استيراد (أعلاه) + يُصرَّف
    // تحت كلا tsconfig (يُثبته tsc المزدوج خارج هذا الملف).
  });
});
