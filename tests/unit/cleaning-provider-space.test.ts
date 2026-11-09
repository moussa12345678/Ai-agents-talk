// الطبقة الوحدوية النقية لانضباط فضاء المزوّد وحرّاس أبعاده
// STAGE 05 · PHASE 06 (FR-T5-006 · S5-008) — اختبار سطح providerSpace.ts الحقيقي:
// العائلات الست مشبعة بالنوع وسياساتها المجمدة حرفياً (أي انزياح في الاتحاد يكسر
// tsc)؛ الاشتقاق المركزي بأمثلة محسوبة يدوياً (كبس OpenAI ÷16 / تقطيع KŌMA بسقف
// فعّال لكل عائلة — إصلاح E07 المركزي / تصغير flux الموحد / 4MP الثابتة لـStability
// / رفض Clipdrop الصوت)؛ حرّاس ردود المزوّد وما بعد إعادة القياس وبوابة دخول
// المهايئ وأساس التصدير؛ اتحاد أكواد الرفض الـ42 مشبعاً بالنوع مع الكود 42
// PROVIDER_DIMS_MISMATCH في الذيل حرفياً؛ الخطط فطرية قابلة لstructuredClone
// بتعليل عربي غير فارغ لكل حالة — ونقاء الاستيراد مثبت بقراءة المصدر.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CLIPDROP_MAX_MP,
  FLUX_FILL_MAX_SIDE,
  KOMA_MAX_CONCURRENT,
  KOMA_MAX_PAYLOAD_BYTES,
  KOMA_MAX_TILE_DIM,
  KOMA_OVERLAP_PX,
  KOMA_SEGMENT,
  OPENAI_ASPECT_MAX,
  OPENAI_ASPECT_MIN,
  OPENAI_MASK_MAX_BYTES,
  OPENAI_MAX_HEIGHT,
  OPENAI_MAX_WIDTH,
  OPENAI_SIZE_MULTIPLE,
  PROVIDER_DIMS_POLICIES,
  PROVIDER_SPACE_VERSION,
  STABILITY_AREA_MP_TOLERANCE,
  STABILITY_ASPECT_TOLERANCE,
  STABILITY_FIXED_MP,
  assertExportBaseDims,
  assertImageSpace,
  deriveProviderDimsPlan,
  validateProviderResultDims,
  validateResizedBackDims,
} from '@shared/cleaning/providerSpace';
import type { ProviderDimsPlan, ProviderFamily } from '@shared/cleaning/providerSpace';
import type { CleanupValidationIssueCode } from '@shared/cleaning/validation';
import type { ImageVersionRef } from '@shared/cleaning/model';
import type { MaskSpec } from '@shared/contracts/cleaning';

const PSPACE_SRC = join(process.cwd(), 'src', 'shared', 'cleaning', 'providerSpace.ts');

/** اختصار الاشتقاق: سياسة العائلة من الجدول المجمد حصراً — لا نسخ محلية */
function derive(family: ProviderFamily, w: number, h: number, maskPngBytes: number | null = null): ProviderDimsPlan {
  return deriveProviderDimsPlan({ sourceWidth: w, sourceHeight: h, maskPngBytes, policy: PROVIDER_DIMS_POLICIES[family] });
}

// ---------- العائلات والسياسات والثوابت ----------
describe('فضاء المزوّد: العائلات والسياسات المجمدة', () => {
  it('provider-families-and-policies-frozen: الست تُشبع الاتحاد — والمفاتيح والقيم حرفياً من الجدول', () => {
    const FAMILIES = [
      'openai-images', 'stability-edit', 'replicate-flux-fill',
      'replicate-lama', 'fal-mask', 'clipdrop-clean',
    ] as const satisfies readonly ProviderFamily[];
    // سجل حرفيّ المفاتيح = الاتحاد بالضبط: نقص/زيادة عائلة خطأ ترجمة
    const FAMILY_RECORD: Record<ProviderFamily, true> = {
      'openai-images': true, 'stability-edit': true, 'replicate-flux-fill': true,
      'replicate-lama': true, 'fal-mask': true, 'clipdrop-clean': true,
    };
    expect(FAMILIES).toHaveLength(6);
    expect(new Set(FAMILIES).size).toBe(6);
    expect(Object.keys(PROVIDER_DIMS_POLICIES).sort()).toEqual([...FAMILIES].sort());
    expect(Object.keys(FAMILY_RECORD).sort()).toEqual([...FAMILIES].sort());
    for (const f of FAMILIES) {
      expect(Object.prototype.hasOwnProperty.call(PROVIDER_DIMS_POLICIES, f), f).toBe(true);
    }
    // القيم المجمدة حرفياً لكل عائلة
    expect(PROVIDER_DIMS_POLICIES['openai-images']).toEqual({
      family: 'openai-images',
      sizeMultiple: 16,
      aspect: [1 / 3, 3],
      maxOutput: { width: 3840, height: 2160 },
      maxInputSide: null,
      maxMaskBytes: 4 * 1024 * 1024,
      outputDims: 'exact-input',
      onInputOverflow: 'tile',
      resizeBack: 'required',
    });
    expect(PROVIDER_DIMS_POLICIES['replicate-flux-fill']).toEqual({
      family: 'replicate-flux-fill',
      sizeMultiple: null,
      aspect: null,
      maxOutput: null,
      maxInputSide: 1440,
      maxMaskBytes: null,
      outputDims: 'expected-after-plan',
      onInputOverflow: 'tile',
      resizeBack: 'required',
    });
    expect(PROVIDER_DIMS_POLICIES['stability-edit']).toEqual({
      family: 'stability-edit',
      sizeMultiple: null,
      aspect: null,
      maxOutput: null,
      maxInputSide: null,
      maxMaskBytes: null,
      outputDims: 'fixed-mp',
      onInputOverflow: 'downscale',
      resizeBack: 'required',
    });
    // LaMa / fal / Clipdrop: أبعاد المصدر ذهاباً وإياباً — لا كبس ولا إعادة قياس
    for (const f of ['replicate-lama', 'fal-mask', 'clipdrop-clean'] as const) {
      expect(PROVIDER_DIMS_POLICIES[f], f).toEqual({
        family: f,
        sizeMultiple: null,
        aspect: null,
        maxOutput: null,
        maxInputSide: null,
        maxMaskBytes: null,
        outputDims: 'exact-input',
        onInputOverflow: 'tile',
        resizeBack: 'none',
      });
    }
  });

  it('provider-space-constants-pinned: ثوابت KŌMA وOpenAI وflux وStability وClipdrop حرفياً', () => {
    expect(KOMA_MAX_TILE_DIM).toBe(1800);
    expect(KOMA_SEGMENT).toBe(1400);
    expect(KOMA_OVERLAP_PX).toBe(160);
    expect(KOMA_MAX_CONCURRENT).toBe(2);
    expect(KOMA_MAX_PAYLOAD_BYTES).toBe(32 * 1024 * 1024);
    expect(OPENAI_SIZE_MULTIPLE).toBe(16);
    expect(OPENAI_MAX_WIDTH).toBe(3840);
    expect(OPENAI_MAX_HEIGHT).toBe(2160);
    expect(OPENAI_ASPECT_MIN).toBe(1 / 3);
    expect(OPENAI_ASPECT_MAX).toBe(3);
    expect(OPENAI_MASK_MAX_BYTES).toBe(4 * 1024 * 1024);
    expect(FLUX_FILL_MAX_SIDE).toBe(1440);
    expect(STABILITY_FIXED_MP).toBe(4);
    expect(STABILITY_AREA_MP_TOLERANCE).toBe(0.5);
    expect(STABILITY_ASPECT_TOLERANCE).toBe(0.01);
    expect(CLIPDROP_MAX_MP).toBe(16);
    expect(PROVIDER_SPACE_VERSION).toBe('pspace:v1');
  });
});

// ---------- اشتقاق خطط الأبعاد ----------
describe('فضاء المزوّد: اشتقاق خطط الأبعاد', () => {
  it('derive-openai-plan-cases: كبس ÷16 مباشرة وتقطيعاً — والقناع الثقيل يقطّع أيضاً', () => {
    // (أ) مباشر: 1000×1000 ⇒ كبس 992×992 بأفين خام {992/1000} لكل محور
    const direct = derive('openai-images', 1000, 1000);
    expect(direct.strategy).toBe('downscale-roundtrip');
    expect(direct.requestWidth).toBe(992);
    expect(direct.requestHeight).toBe(992);
    expect(direct.targetWidth).toBe(1000);
    expect(direct.targetHeight).toBe(1000);
    expect(direct.snap).toBe('floor-multiple-16');
    expect(direct.scale).toEqual({ numX: 992, denX: 1000, numY: 992, denY: 1000 });
    expect(direct.tiles).toEqual([]);
    expect(direct.joinOverlapPx).toBe(0);
    expect(direct.maxConcurrent).toBe(1);
    // (ب) مقطّع: 1800×2600 ⇒ قسمتان (y وحده المقطّع) بكبس لكل قسمة
    const tall = derive('openai-images', 1800, 2600);
    expect(tall.strategy).toBe('tiled');
    expect(tall.requestWidth).toBe(1800);
    expect(tall.requestHeight).toBe(2600);
    expect(tall.targetWidth).toBe(1800);
    expect(tall.targetHeight).toBe(2600);
    expect(tall.tiles).toEqual([
      { box: { x: 0, y: 0, w: 1800, h: 1400 }, requestWidth: 1792, requestHeight: 1392 },
      { box: { x: 0, y: 1240, w: 1800, h: 1360 }, requestWidth: 1792, requestHeight: 1360 },
    ]);
    expect(tall.snap).toBe('floor-multiple-16');
    expect(tall.scale).toBeNull();
    expect(tall.joinOverlapPx).toBe(KOMA_OVERLAP_PX);
    expect(tall.maxConcurrent).toBe(KOMA_MAX_CONCURRENT);
    // (ج) 800×2400 ⇒ قسمتان رفيعتان: 1400→1392 و1160→1152
    const narrow = derive('openai-images', 800, 2400);
    expect(narrow.strategy).toBe('tiled');
    expect(narrow.tiles).toEqual([
      { box: { x: 0, y: 0, w: 800, h: 1400 }, requestWidth: 800, requestHeight: 1392 },
      { box: { x: 0, y: 1240, w: 800, h: 1160 }, requestWidth: 800, requestHeight: 1152 },
    ]);
    // (د) قناع 5MB على 1000×1000: محفّز القناع يقطّع — والصندوق كله (≤1800) قسمة واحدة
    const maskHeavy = derive('openai-images', 1000, 1000, 5 * 1024 * 1024);
    expect(maskHeavy.strategy).toBe('tiled');
    expect(maskHeavy.tiles).toEqual([
      { box: { x: 0, y: 0, w: 1000, h: 1000 }, requestWidth: 992, requestHeight: 992 },
    ]);
    expect(maskHeavy.joinOverlapPx).toBe(KOMA_OVERLAP_PX);
    expect(maskHeavy.maxConcurrent).toBe(KOMA_MAX_CONCURRENT);
    expect(maskHeavy.rationale).toContain('القناع'); // التعليل يذكر محفّز القناع
    expect(maskHeavy.rationale).toContain('5242880');
  });

  it('derive-flux-plan-cases: السقف الفعّال 1440 يمسك المحور غير المقطّع — وتصغير موحد ومباشر', () => {
    // (أ) 1800×2600: مقطّع بسقف فعّال min(1800,1440)=1440 ⇒ 4 قسمات كلها ≤1440
    // (الإصلاح المركزي: بلا هذا الحسم تسلّل المحور غير المقطّع ببلاطة 1800)
    const tiled = derive('replicate-flux-fill', 1800, 2600);
    expect(tiled.strategy).toBe('tiled');
    expect(tiled.tiles).toHaveLength(4);
    expect(tiled.tiles).toEqual([
      { box: { x: 0, y: 0, w: 1400, h: 1400 }, requestWidth: 1400, requestHeight: 1400 },
      { box: { x: 1240, y: 0, w: 560, h: 1400 }, requestWidth: 560, requestHeight: 1400 },
      { box: { x: 0, y: 1240, w: 1400, h: 1360 }, requestWidth: 1400, requestHeight: 1360 },
      { box: { x: 1240, y: 1240, w: 560, h: 1360 }, requestWidth: 560, requestHeight: 1360 },
    ]);
    for (const t of tiled.tiles) {
      expect(t.box.w).toBeLessThanOrEqual(FLUX_FILL_MAX_SIDE);
      expect(t.box.h).toBeLessThanOrEqual(FLUX_FILL_MAX_SIDE);
      expect(t.requestWidth).toBeLessThanOrEqual(FLUX_FILL_MAX_SIDE);
      expect(t.requestHeight).toBeLessThanOrEqual(FLUX_FILL_MAX_SIDE);
    }
    expect(tiled.snap).toBe('none');
    expect(tiled.scale).toBeNull();
    expect(tiled.joinOverlapPx).toBe(KOMA_OVERLAP_PX);
    expect(tiled.maxConcurrent).toBe(KOMA_MAX_CONCURRENT);
    expect(tiled.targetWidth).toBe(1800);
    expect(tiled.targetHeight).toBe(2600);
    // (ب) 1600×1000: تصغير موحد إلى 1440×900 بنسب مبسطة {9/10, 9/10}
    const downscaled = derive('replicate-flux-fill', 1600, 1000);
    expect(downscaled.strategy).toBe('downscale-roundtrip');
    expect(downscaled.requestWidth).toBe(1440);
    expect(downscaled.requestHeight).toBe(900);
    expect(downscaled.targetWidth).toBe(1600);
    expect(downscaled.targetHeight).toBe(1000);
    expect(downscaled.snap).toBe('none');
    expect(downscaled.scale).toEqual({ numX: 9, denX: 10, numY: 9, denY: 10 });
    expect(downscaled.tiles).toEqual([]);
    expect(downscaled.joinOverlapPx).toBe(0);
    expect(downscaled.maxConcurrent).toBe(1);
    // (ج) 1000×1000: ضمن السقف ⇒ مباشر بأبعاد المصدر
    const direct = derive('replicate-flux-fill', 1000, 1000);
    expect(direct.strategy).toBe('direct');
    expect(direct.requestWidth).toBe(1000);
    expect(direct.requestHeight).toBe(1000);
    expect(direct.scale).toBeNull();
    expect(direct.snap).toBe('none');
    expect(direct.joinOverlapPx).toBe(0);
    expect(direct.maxConcurrent).toBe(1);
  });

  it('derive-stability-lama-fal-plans: ثابت 4MP يرسل المصدر كما هو — وLaMa/fal بلا كبس ولا قياس', () => {
    // Stability: الطلب = المصدر حرفياً وscale=null لأن القياس من صنع المزوّد
    const stab = derive('stability-edit', 1200, 800);
    expect(stab.strategy).toBe('downscale-roundtrip');
    expect(stab.requestWidth).toBe(1200);
    expect(stab.requestHeight).toBe(800);
    expect(stab.targetWidth).toBe(1200);
    expect(stab.targetHeight).toBe(800);
    expect(stab.scale).toBeNull();
    expect(stab.snap).toBe('none');
    expect(stab.tiles).toEqual([]);
    expect(stab.maxConcurrent).toBe(1);
    // حد التقطيع غير مفعّل عند 1800 بالضبط (غير أكبر من KŌMA)
    const stabEdge = derive('stability-edit', 1800, 1800);
    expect(stabEdge.strategy).toBe('downscale-roundtrip');
    expect(stabEdge.requestWidth).toBe(1800);
    // LaMa: 1800×2600 مقطّع بلا كبس (أبعاد القسمة كما هي)
    const lamaTiled = derive('replicate-lama', 1800, 2600);
    expect(lamaTiled.strategy).toBe('tiled');
    expect(lamaTiled.snap).toBe('none');
    expect(lamaTiled.scale).toBeNull();
    expect(lamaTiled.tiles).toEqual([
      { box: { x: 0, y: 0, w: 1800, h: 1400 }, requestWidth: 1800, requestHeight: 1400 },
      { box: { x: 0, y: 1240, w: 1800, h: 1360 }, requestWidth: 1800, requestHeight: 1360 },
    ]);
    expect(lamaTiled.joinOverlapPx).toBe(KOMA_OVERLAP_PX);
    expect(lamaTiled.maxConcurrent).toBe(KOMA_MAX_CONCURRENT);
    // LaMa/fal/Clipdrop داخل الحدود: مباشر بأبعاد المصدر ذهاباً وإياباً
    for (const f of ['replicate-lama', 'fal-mask', 'clipdrop-clean'] as const) {
      const plan = derive(f, 1000, 1000);
      expect(plan.strategy, f).toBe('direct');
      expect(plan.requestWidth, f).toBe(1000);
      expect(plan.requestHeight, f).toBe(1000);
      expect(plan.scale, f).toBeNull();
      expect(plan.snap, f).toBe('none');
      expect(plan.tiles, f).toEqual([]);
      expect(plan.joinOverlapPx, f).toBe(0);
      expect(plan.maxConcurrent, f).toBe(1);
    }
  });

  it('derive-negatives-reject-loud: Clipdrop>16MP يُرفض عربياً — والنسبة بعد الكبس ترمي — والمصدر الفاسد يرمي', () => {
    // Clipdrop 4000×4200 = 16.8MP: رفض صوت عالٍ قبل أي خطة (لا تصغير)
    expect(() => derive('clipdrop-clean', 4000, 4200)).toThrow(/تتجاوز السقف/);
    // الحد بالضبط 16MP لا يُرفض (بوابة أكبر-من حصراً) — لكنه يتقطّع لكبر الضلع:
    // 4000>1800 ⇒ 4 نطاقات لكل محور (1400/1400/1400/280) = 16 قسمة كلها ≤1800
    const boundary = derive('clipdrop-clean', 4000, 4000);
    expect(boundary.strategy).toBe('tiled');
    expect(boundary.tiles).toHaveLength(16);
    for (const t of boundary.tiles) {
      expect(t.box.w).toBeLessThanOrEqual(KOMA_MAX_TILE_DIM);
      expect(t.box.h).toBeLessThanOrEqual(KOMA_MAX_TILE_DIM);
    }
    // OpenAI: 540×1600 (0.3375 ضمن المدى قبل الكبس) ⇒ كبس 528×1600 = 0.330 < 1/3 ⇒ رمي
    expect(() => derive('openai-images', 540, 1600)).toThrow(/خارج المدى/);
    // مقابلة صادقة: 800×2600 يذهب للمسار المقطّع (أكبر ضلع > 1800) فقسماته تبقى
    // داخل المدى — لا رمي (المحفّز المباشر لا يُفحص إلا بعد الكبس في المسار المباشر)
    const tallNarrow = derive('openai-images', 800, 2600);
    expect(tallNarrow.strategy).toBe('tiled');
    expect(tallNarrow.tiles).toHaveLength(2);
    for (const t of tallNarrow.tiles) {
      const a = t.requestWidth / t.requestHeight;
      expect(a).toBeGreaterThanOrEqual(1 / 3);
      expect(a).toBeLessThanOrEqual(3);
    }
    // مصدر فاسد: غير منتهٍ/معدوم/سالب ⇒ رمي عربي لكل عائلة (OpenAI نموذجاً)
    for (const w of [Number.NaN, Number.POSITIVE_INFINITY, 0, -5]) {
      expect(() => derive('openai-images', w, 1000), `w=${String(w)}`).toThrow(/أبعاد مصدر غير صالحة/);
    }
    expect(() => derive('replicate-flux-fill', 1000, -1)).toThrow(/أبعاد مصدر غير صالحة/);
  });

  it('provider-result-and-resized-guards: الردّ يطابق الخطة — وما بعد الإرجاع يطابق الهدف بالضبط', () => {
    const openaiPlan = derive('openai-images', 1000, 1000); // طلب 992×992
    const openaiPolicy = PROVIDER_DIMS_POLICIES['openai-images'];
    // exact-input: مطابقة تامة
    expect(validateProviderResultDims({ width: 992, height: 992 }, openaiPlan, openaiPolicy)).toEqual({
      ok: true, dimsMatch: true, reason: 'dims-match',
    });
    // عدم مطابقة
    expect(validateProviderResultDims({ width: 1000, height: 1000 }, openaiPlan, openaiPolicy)).toEqual({
      ok: false, dimsMatch: false, reason: 'result-dims-mismatch',
    });
    // أبعاد فاسدة
    expect(validateProviderResultDims({ width: 0, height: 992 }, openaiPlan, openaiPolicy).reason).toBe('invalid-dims');
    expect(validateProviderResultDims({ width: Number.NaN, height: 992 }, openaiPlan, openaiPolicy)).toEqual({
      ok: false, dimsMatch: false, reason: 'invalid-dims',
    });
    // expected-after-plan (flux): نفس العقد على أبعاد الطلب
    const fluxPlan = derive('replicate-flux-fill', 1000, 1000);
    const fluxPolicy = PROVIDER_DIMS_POLICIES['replicate-flux-fill'];
    expect(validateProviderResultDims({ width: 1000, height: 1000 }, fluxPlan, fluxPolicy).reason).toBe('dims-match');
    expect(validateProviderResultDims({ width: 999, height: 1000 }, fluxPlan, fluxPolicy).reason).toBe('result-dims-mismatch');
    // fixed-mp (Stability): هدف 1000×1000
    const stabPlan = derive('stability-edit', 1000, 1000);
    const stabPolicy = PROVIDER_DIMS_POLICIES['stability-edit'];
    // 2048×2048 = 4.19MP بنسبة 1 ⇒ قبول (dimsMatch=false لأن الردّ ليس ببعديّ الطلب)
    expect(validateProviderResultDims({ width: 2048, height: 2048 }, stabPlan, stabPolicy)).toEqual({
      ok: true, dimsMatch: false, reason: 'fixed-mp-ok',
    });
    // نسبة منحرفة: 2000×2200 ⇒ 0.909 من 1.0 = انحراف 9% > ±1%
    expect(validateProviderResultDims({ width: 2000, height: 2200 }, stabPlan, stabPolicy)).toEqual({
      ok: false, dimsMatch: false, reason: 'aspect-out-of-tolerance',
    });
    // مساحة خارج [3.5,4.5]MP بنسبة سليمة
    expect(validateProviderResultDims({ width: 1500, height: 1500 }, stabPlan, stabPolicy)).toEqual({
      ok: false, dimsMatch: false, reason: 'area-out-of-range',
    });
    expect(validateProviderResultDims({ width: 2600, height: 2600 }, stabPlan, stabPolicy).reason).toBe('area-out-of-range');
    // ---- ما بعد إعادة القياس (S5-008): MUST = الهدف بالضبط ----
    expect(validateResizedBackDims({ width: 1000, height: 1000 }, openaiPlan)).toEqual({
      ok: true, dimsMatch: true, reason: 'dims-match',
    });
    expect(validateResizedBackDims({ width: 999, height: 1000 }, openaiPlan)).toEqual({
      ok: false, dimsMatch: false, reason: 'resized-dims-mismatch',
    });
    expect(validateResizedBackDims({ width: 0, height: 0 }, openaiPlan).reason).toBe('invalid-dims');
    expect(validateResizedBackDims({ width: Number.POSITIVE_INFINITY, height: 5 }, openaiPlan).reason).toBe('invalid-dims');
    // خطة مقطّعة: الهدف هو المصدر الكلي
    const lamaTiled = derive('replicate-lama', 1800, 2600);
    expect(validateResizedBackDims({ width: 1800, height: 2600 }, lamaTiled).ok).toBe(true);
    expect(validateResizedBackDims({ width: 1800, height: 2601 }, lamaTiled).reason).toBe('resized-dims-mismatch');
  });
});

// ---------- بوابة المهايئ وأساس التصدير ----------
describe('فضاء المزوّد: بوابة المهايئ وأساس التصدير', () => {
  const ANCHOR: ImageVersionRef = {
    pageId: 'pg_1', lineage: 'original', version: 0,
    contentHash: 'a1b2c3d4e5f60718', width: 1800, height: 2600,
  };
  const BASE_SPEC: MaskSpec = {
    rasterPng: { path: 'masks/pg_1/v1.png' },
    polygon: [[100, 200], [300, 200], [300, 400], [100, 400]],
    bbox: { x: 100, y: 200, w: 200, h: 200 },
    sourceWidth: 1800, sourceHeight: 2600,
    imageHash: 'a1b2c3d4e5f60718',
    maskVersion: 1,
  };

  it('assert-image-space: المواصفة والمرساة المتطابقتان تمران — والانزياحات تُرفض بأكواد قائمة', () => {
    // ≥1 حالة صالحة: هندسة سليمة بفضاء page + بصمة وأبعاد مطابقة للمرساة
    expect(assertImageSpace(BASE_SPEC, ANCHOR)).toEqual([]);
    // بصمة القناع ≠ بصمة النسخة ⇒ HASH_INVALID
    const hashIssue = assertImageSpace({ ...BASE_SPEC, imageHash: 'ffffffffffffffff' }, ANCHOR);
    expect(hashIssue).toEqual([{ code: 'HASH_INVALID', field: 'imageHash' }]);
    // أبعاد المصدر تخالف المرساة ⇒ IMAGE_DIMS_INVALID (لكل حقل)
    expect(assertImageSpace({ ...BASE_SPEC, sourceWidth: 1799 }, ANCHOR)).toEqual([
      { code: 'IMAGE_DIMS_INVALID', field: 'sourceWidth' },
    ]);
    expect(assertImageSpace({ ...BASE_SPEC, sourceHeight: 2500 }, ANCHOR)).toEqual([
      { code: 'IMAGE_DIMS_INVALID', field: 'sourceHeight' },
    ]);
    // فضاء الإحداثيات مفروض 'page' داخلياً: انزياح الهندسة يمر عبر validateMaskGeometry
    // بأكواد مصنَّفة قائمة — bbox خارج المصدر
    const oob = assertImageSpace({ ...BASE_SPEC, bbox: { x: 0, y: 0, w: 5000, h: 10 }, polygon: [[10, 10], [20, 10], [20, 20], [10, 20]] }, ANCHOR);
    expect(oob).toContainEqual({ code: 'BBOX_OUT_OF_BOUNDS', field: 'bbox' });
    // مضلع منحل (ثلاثة رؤوس مستقيمة)
    const degenerate = assertImageSpace({ ...BASE_SPEC, polygon: [[100, 200], [300, 260], [500, 320]] }, ANCHOR);
    expect(degenerate).toContainEqual({ code: 'POLYGON_DEGENERATE', field: 'polygon' });
    // مضلع خارج المصدر (bbox سليم داخل الحدود)
    const polyOob = assertImageSpace({ ...BASE_SPEC, polygon: [[100, 200], [300, 200], [300, 2900], [100, 2900]] }, ANCHOR);
    expect(polyOob).toContainEqual({ code: 'POLYGON_OUT_OF_BOUNDS', field: 'polygon' });
    // تراكم الانزياحات: بصمة + بعدان — ثلاث مشكلات مصنَّفة
    const combined = assertImageSpace({ ...BASE_SPEC, imageHash: 'ffffffffffffffff', sourceWidth: 1799, sourceHeight: 2500 }, ANCHOR);
    expect(combined).toHaveLength(3);
    expect(combined).toContainEqual({ code: 'HASH_INVALID', field: 'imageHash' });
    expect(combined).toContainEqual({ code: 'IMAGE_DIMS_INVALID', field: 'sourceWidth' });
    expect(combined).toContainEqual({ code: 'IMAGE_DIMS_INVALID', field: 'sourceHeight' });
  });

  it('assert-export-base-dims: بلا نظيف ⇒ الأصل — ومخالف ⇒ رفض ورجوع — ومطابق ⇒ النظيف', () => {
    // null: لا نسخة نظيف ⇒ الأساس الأصل بهدوء سليم
    expect(assertExportBaseDims({ originalDims: { width: 1000, height: 2000 }, cleanDims: null })).toEqual({
      ok: true, base: 'original', reason: 'no-clean-dims',
    });
    // مخالفة: رفض مسموع والرجوع للأصل (يستدعي تحذير المستدعي)
    expect(assertExportBaseDims({ originalDims: { width: 1000, height: 2000 }, cleanDims: { width: 999, height: 2000 } })).toEqual({
      ok: false, base: 'original', reason: 'clean-dims-mismatch',
    });
    // مطابقة: الأساس النظيف
    expect(assertExportBaseDims({ originalDims: { width: 1000, height: 2000 }, cleanDims: { width: 1000, height: 2000 } })).toEqual({
      ok: true, base: 'clean', reason: 'clean-dims-match',
    });
  });

  it('issue-codes-union-42: الاتحاد المغلق كاملاً — والكود 42 PROVIDER_DIMS_MISMATCH في الذيل حرفياً', () => {
    const ALL_ISSUE_CODES = [
      'ID_EMPTY', 'ID_INVALID', 'PATH_EMPTY', 'PATH_TOO_LONG', 'PATH_IS_DATA_URI',
      'PATH_NOT_RELATIVE_POSIX', 'PATH_TRAVERSAL', 'TIMESTAMP_INVALID', 'STATUS_INVALID',
      'TRANSITION_ILLEGAL', 'SCOPE_INVALID', 'REGIONS_EMPTY_FOR_SCOPE', 'REGION_TYPE_INVALID',
      'VERSION_NEGATIVE', 'LINEAGE_INVALID', 'HASH_INVALID', 'IMAGE_DIMS_INVALID',
      'COORD_SPACE_INVALID', 'BBOX_NOT_FINITE', 'BBOX_NON_POSITIVE', 'BBOX_OUT_OF_BOUNDS',
      'POLYGON_INVALID', 'POLYGON_DEGENERATE', 'POLYGON_OUT_OF_BOUNDS', 'PERSISTED_MASK_NOT_PAGE_SPACE',
      'INTENT_KIND_INVALID', 'METHOD_INVALID', 'TIER_INVALID', 'PROTECTED_ASPECT_INVALID',
      'MASK_DOC_KIND_INVALID', 'MASK_CHANGE_INVALID', 'MIME_INVALID', 'ARTIFACT_KIND_INVALID',
      'DECISION_INVALID', 'ISSUE_KIND_INVALID', 'SEVERITY_INVALID', 'COST_INVALID',
      'LATENCY_INVALID', 'IDEMPOTENCY_KEY_INVALID', 'ACTOR_INVALID', 'NOT_CLONABLE',
      'PROVIDER_DIMS_MISMATCH',
    ] as const satisfies readonly CleanupValidationIssueCode[];
    // سجل حرفيّ المفاتيح = الاتحاد بالضبط: حذف/إضافة كود خطأ ترجمة هنا
    const CODE_RECORD: Record<CleanupValidationIssueCode, true> = {
      ID_EMPTY: true, ID_INVALID: true, PATH_EMPTY: true, PATH_TOO_LONG: true,
      PATH_IS_DATA_URI: true, PATH_NOT_RELATIVE_POSIX: true, PATH_TRAVERSAL: true,
      TIMESTAMP_INVALID: true, STATUS_INVALID: true, TRANSITION_ILLEGAL: true,
      SCOPE_INVALID: true, REGIONS_EMPTY_FOR_SCOPE: true, REGION_TYPE_INVALID: true,
      VERSION_NEGATIVE: true, LINEAGE_INVALID: true, HASH_INVALID: true,
      IMAGE_DIMS_INVALID: true, COORD_SPACE_INVALID: true, BBOX_NOT_FINITE: true,
      BBOX_NON_POSITIVE: true, BBOX_OUT_OF_BOUNDS: true, POLYGON_INVALID: true,
      POLYGON_DEGENERATE: true, POLYGON_OUT_OF_BOUNDS: true, PERSISTED_MASK_NOT_PAGE_SPACE: true,
      INTENT_KIND_INVALID: true, METHOD_INVALID: true, TIER_INVALID: true,
      PROTECTED_ASPECT_INVALID: true, MASK_DOC_KIND_INVALID: true, MASK_CHANGE_INVALID: true,
      MIME_INVALID: true, ARTIFACT_KIND_INVALID: true, DECISION_INVALID: true,
      ISSUE_KIND_INVALID: true, SEVERITY_INVALID: true, COST_INVALID: true,
      LATENCY_INVALID: true, IDEMPOTENCY_KEY_INVALID: true, ACTOR_INVALID: true,
      NOT_CLONABLE: true, PROVIDER_DIMS_MISMATCH: true,
    };
    expect(ALL_ISSUE_CODES).toHaveLength(42);
    expect(new Set(ALL_ISSUE_CODES).size).toBe(42); // لا تكرار
    expect(Object.keys(CODE_RECORD).sort()).toEqual([...ALL_ISSUE_CODES].sort());
    // التعديل الواحد للطور 06: الكود 42 يلي NOT_CLONABLE في الذيل بالضبط
    expect(ALL_ISSUE_CODES[41]).toBe('PROVIDER_DIMS_MISMATCH');
    expect(ALL_ISSUE_CODES.indexOf('NOT_CLONABLE')).toBe(40);
  });

  it('plans-clone-safe-rationale-arabic: كل خطة فطرية تُستنسخ بلا فقد — وتعليلها عربي غير فارغ', () => {
    const DERIVATION_CASES: readonly { label: string; plan: ProviderDimsPlan }[] = [
      { label: 'openai/direct-snap', plan: derive('openai-images', 1000, 1000) },
      { label: 'openai/tiled', plan: derive('openai-images', 1800, 2600) },
      { label: 'openai/mask-overflow', plan: derive('openai-images', 1000, 1000, 5 * 1024 * 1024) },
      { label: 'flux/tiled', plan: derive('replicate-flux-fill', 1800, 2600) },
      { label: 'flux/downscale', plan: derive('replicate-flux-fill', 1600, 1000) },
      { label: 'flux/direct', plan: derive('replicate-flux-fill', 1000, 1000) },
      { label: 'stability/fixed-mp', plan: derive('stability-edit', 1200, 800) },
      { label: 'lama/tiled', plan: derive('replicate-lama', 1800, 2600) },
      { label: 'lama/direct', plan: derive('replicate-lama', 1000, 1000) },
      { label: 'fal/direct', plan: derive('fal-mask', 1000, 1000) },
      { label: 'clipdrop/tiled-boundary', plan: derive('clipdrop-clean', 4000, 4000) },
    ];
    for (const c of DERIVATION_CASES) {
      // فطرية structuredClone (عقد التراجع FR-T5-005): نسخة عميقة مطابقة بلا مشاركة
      const clone = structuredClone(c.plan);
      expect(JSON.stringify(clone), c.label).toBe(JSON.stringify(c.plan));
      expect(clone, c.label).toEqual(c.plan);
      expect(clone, c.label).not.toBe(c.plan);
      // وجولة JSON كاملة بلا فقد حقول
      expect(JSON.parse(JSON.stringify(c.plan)), c.label).toEqual(c.plan);
      // التعليل: سلسلة غير فارغة وفيها عربية (حروف المدى العربي)
      expect(typeof c.plan.rationale, c.label).toBe('string');
      expect(c.plan.rationale.length, c.label).toBeGreaterThan(0);
      expect(/[\u0600-\u06FF]/.test(c.plan.rationale), c.label).toBe(true);
    }
  });

  it('provider-space-import-freeze: الاستيرادات الخمسة المسموحة حصراً — والعقود بالنوع فقط', () => {
    const src = readFileSync(PSPACE_SRC, 'utf8');
    const importLines = src
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('import '));
    const specs = importLines.map((l) => /from\s+'([^']+)'/.exec(l)?.[1] ?? '');
    // ستة أسطر استيراد: ./geometry + ../domain/types + ./model + ./validation (قيمة+نوع) + ../contracts/cleaning
    expect(importLines).toHaveLength(6);
    expect(specs).toHaveLength(6);
    expect([...new Set(specs)].sort()).toEqual(
      ['../contracts/cleaning', '../domain/types', './geometry', './model', './validation'].sort(),
    );
    for (const spec of specs) {
      expect(spec, `import ${spec}`).toMatch(/^(\.\/geometry|\.\.\/domain\/types|\.\/model|\.\/validation|\.\.\/contracts\/cleaning)$/);
    }
    // عقود التنظيف بالنوع حصراً — لا استيراد قيمة من قناة العقد
    const contractsLine = importLines.find((l) => l.includes("'../contracts/cleaning'"));
    expect(contractsLine).toBeDefined();
    expect(contractsLine?.startsWith('import type ')).toBe(true);
    // نقاء تام: لا node: ولا أي استيراد خارج مجلد التنظيف وعقوده
    expect(src.includes('node:')).toBe(false);
  });
});
