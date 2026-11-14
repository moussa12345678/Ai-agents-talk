// ═══════════════════════════════════════════════════════════════════════════
// اختبارات عقد قدرات الترميم السحابي — STAGE 05 · PHASE 09 (FR-T5-004)
// بوابة الصدق (حسم مركزي 09-1) + المصنِّفات (حسم 09-7) + تثبيتات المواصفات
// والأنواع (لوحة الاختبارات H08/9-8 — عقود مجمّدة مع H07؛ الأسماء لا تتغير).
//
// طبقتا الصدق المثبتتان هنا:
//   Tier-1 = isProviderAvailable (عقود التنظيف) — «السطح الموثق»: كل السجلة
//            السبعة false اليوم، ولكل سجل محاوره الحاجبة مسماة بأسمائها
//            في نص التوكيد (لا صمت ولا ترقية دعوى).
//   Tier-2 = INPAINT_VALIDATION_VERDICTS — «الحقيقة الاستهلاكية»: كل حكم
//            'not-available' بلا استثناء؛ probesExecuted فارغة وpolarity
//            null وwindowsRunnerRunId null — فخ V8-الجزئي (H05 A1-1) مثبت:
//            لا ProbeEvidence في أي مكان.
// العهد: هذا الملف لا يمس المهايئات/المنسّق (H09 يملكها) — العقد والمصنِّفون
// وحدات نقية بلا شبكة، وكل قيمة هنا حرفية من الأعلى (literal pins).
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isProviderAvailable } from '@shared/contracts/cleaning';
import type { ProviderMetadata } from '@shared/contracts/cleaning';
import {
  INPAINT_CAPABILITY_VERSION,
  INPAINT_PROVIDER_METADATA,
  INPAINT_METADATA_PROVIDER_IDS,
  INPAINT_MASK_SPECS,
  INPAINT_VALIDATION_VERDICTS,
  INPAINT_KIND_FAMILIES,
  INPAINT_ADAPTER_KINDS,
  classifyInpaintHttpError,
  classifyReplicateErrorBody,
  parseInpaintRetryAfterMs,
  REPLICATE_DOWNLOAD_ALLOWLIST,
} from '@main/services/ai/providers/providerCapabilities';

const CAPABILITIES_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'ai', 'providers', 'providerCapabilities.ts');
const CAPABILITIES_SRC = readFileSync(CAPABILITIES_SOURCE, 'utf8');

/** بصمات إصدارات Replicate المثبتة (حسم 09-3) — حرفية من المصدر. */
const PIN_LAMA = 'cdac78a1bec5b23c07fd29692fb70baa513ea403a39e643c48ec5edadb15fe72';
const PIN_FLUX = 'a053f84125613d83e65328a289e14eb6639e10725c243e8fb0c24128e5573f4c';
const PIN_SDXL = 'a5b13068cc81a89a4fbeefeccc774869fcb34df4dbc92c1555e0f2771d49dde7';

/** المحاور الحاجبة المتوقعة لكل سجل (Tier-1) — بأسمائها، لا تُرقَّى أبداً. */
const EXPECTED_BLOCKING: Readonly<Record<string, readonly string[]>> = Object.freeze({
  'openai-images-edits': ['pricing', 'rateLimits', 'retention', 'windows'],
  'stability-edit-inpaint': ['retention', 'windows'],
  'replicate-allenhooo-lama': ['windows'],
  'replicate-flux-fill-dev': ['windows'],
  'clipdrop-cleanup': ['errors', 'pricing', 'retention', 'windows'],
  'replicate-lucataco-sdxl': ['input', 'windows'],
  'fal-ai-mask': ['input', 'windows'],
});

const AXES = [
  'endpoint', 'auth', 'input', 'output', 'errors', 'pricing', 'rateLimits', 'retention', 'windows',
] as const;

/** استخراج المحاور not-available من سجل — لتسمية الحاجب بالضبط لا بالحدس. */
function notAvailableAxes(meta: ProviderMetadata): string[] {
  return AXES.filter((a) => (meta[a] as { status: string }).status === 'not-available');
}

// ---------- تجميد الصادرات ----------
describe('قدرات الترميم: تجميد الصادرات والحدود', () => {
  it('frozen-ids-order: السبعة بترتيبهم الحرفي — 5 مهايئات + رفضان metadata-only', () => {
    expect(INPAINT_METADATA_PROVIDER_IDS).toEqual([
      'openai-images-edits',
      'stability-edit-inpaint',
      'replicate-allenhooo-lama',
      'replicate-flux-fill-dev',
      'clipdrop-cleanup',
      'replicate-lucataco-sdxl',
      'fal-ai-mask',
    ]);
    expect(Object.keys(INPAINT_PROVIDER_METADATA)).toEqual(INPAINT_METADATA_PROVIDER_IDS);
    expect(INPAINT_METADATA_PROVIDER_IDS).toHaveLength(7);
  });

  it('frozen-spec-keys: مواصفات القناع للخمسة حصراً — لا مواصفة لـ sdxl ولا fal', () => {
    expect(Object.keys(INPAINT_MASK_SPECS)).toEqual([
      'openai-images-edits',
      'stability-edit-inpaint',
      'replicate-allenhooo-lama',
      'replicate-flux-fill-dev',
      'clipdrop-cleanup',
    ]);
    expect('replicate-lucataco-sdxl' in INPAINT_MASK_SPECS).toBe(false);
    expect('fal-ai-mask' in INPAINT_MASK_SPECS).toBe(false);
  });

  it('frozen-kind-keys: خمسة أنواع بترتيبها الحرفي — INPAINT_ADAPTER_KINDS مرآة خريطة الأنواع', () => {
    expect(Object.keys(INPAINT_KIND_FAMILIES)).toEqual([
      'openai-images',
      'stability-edit',
      'replicate-lama',
      'replicate-flux-fill',
      'clipdrop-clean',
    ]);
    expect(INPAINT_ADAPTER_KINDS).toEqual(Object.keys(INPAINT_KIND_FAMILIES));
    expect(INPAINT_ADAPTER_KINDS).toHaveLength(5);
  });

  it('frozen-verdict-keys: أحكام التحقق السبعة بترتيب السجل نفسه', () => {
    expect(Object.keys(INPAINT_VALIDATION_VERDICTS)).toEqual(INPAINT_METADATA_PROVIDER_IDS);
    expect(Object.keys(INPAINT_VALIDATION_VERDICTS)).toHaveLength(7);
  });

  it('frozen-versions: INPAINT_CAPABILITY_VERSION=inpaint-cap:v1 حرفياً', () => {
    expect(INPAINT_CAPABILITY_VERSION).toBe('inpaint-cap:v1');
  });
});

// ---------- بوابة الصدق Tier-1 (حسم 09-1) ----------
describe('قدرات الترميم: بوابة الصدق Tier-1 — isProviderAvailable (السطح الموثق)', () => {
  for (const id of INPAINT_METADATA_PROVIDER_IDS) {
    it(`tier1-${id}: false — المحاور الحاجبة: ${EXPECTED_BLOCKING[id]!.join('+')}`, () => {
      const meta = INPAINT_PROVIDER_METADATA[id]!;
      const blocking = EXPECTED_BLOCKING[id]!;
      expect(
        isProviderAvailable(meta),
        `${id}: يجب false — المحاور الحاجبة: ${blocking.join('+')} (حسم 09-1: لا ترقية دعوى بلا محاور موثقة كاملة)`,
      ).toBe(false);
      // التسمية الدقيقة: المحاور not-available فعلاً هي الحاجبة المتوقعة حصراً — لا أكثر ولا أقل
      expect(notAvailableAxes(meta), `${id}: المحاور الحاجبة الفعلية`).toEqual(blocking);
    });
  }
});

// ---------- الحقيقة الاستهلاكية Tier-2 (V8-الجزئي — فخ H05 A1-1) ----------
describe('قدرات الترميم: الحقيقة الاستهلاكية Tier-2 — أحكام التحقق الحي', () => {
  it('tier2-all-not-available: السبعة حكمها not-available بتاريخ 2026-11-10 — لا استثناء', () => {
    for (const id of INPAINT_METADATA_PROVIDER_IDS) {
      const v = INPAINT_VALIDATION_VERDICTS[id]!;
      expect(v.verdict, id).toBe('not-available');
      expect(v.providerId, id).toBe(id);
      expect(v.dateIso, id).toBe('2026-11-10');
      // لا قياس مُدَّعى: التكلفة/الدورات/الاستبقاء كلها null (صدق عدم القياس)
      expect(v.measuredRpm, id).toBeNull();
      expect(v.retentionWording, id).toBeNull();
      expect(v.measuredCostUsd, id).toEqual({ at1024: null, atPageScale: null });
    }
  });

  it('tier2-no-probe-evidence: probesExecuted فارغة وpolarity null وwindowsRunnerRunId null للسبعة — فخ V8-الجزئي (H05 A1-1)', () => {
    for (const id of INPAINT_METADATA_PROVIDER_IDS) {
      const v = INPAINT_VALIDATION_VERDICTS[id]!;
      expect(v.probesExecuted, id).toEqual([]);
      expect(v.polarity, id).toBeNull();
      expect(v.windowsRunnerRunId, id).toBeNull();
      // لا ProbeEvidence في أي مكان: لا كائن مسبار في التسلسل الكامل للحكم
      expect(JSON.stringify(v), `${id}: لا كائن ProbeEvidence`).not.toMatch(/"probe"\s*:/);
    }
  });

  it('tier2-windows-axis: محور windows للسبعة not-available وسببه يذكر V8 حرفياً', () => {
    for (const id of INPAINT_METADATA_PROVIDER_IDS) {
      const w = INPAINT_PROVIDER_METADATA[id]!.windows;
      expect(w.status, id).toBe('not-available');
      if (w.status === 'not-available') {
        expect(w.reason, `${id}: السبب يجب أن يسمّي V8-الجزئي`).toContain('V8');
      }
    }
  });
});

// ---------- إعادة التأسيس 2.5 (توقف gpt-image-1 التاريخي) ----------
describe('قدرات الترميم: إعادة التأسيس gpt-image-2.5-sunburst', () => {
  it('openai-25-rebase: قيد model يحمل gpt-image-2.5-sunburst + ملاحظة التوقف أُوقف — والذكر الوحيد لـ gpt-image-1 في الوحدة هو هذه الملاحظة', () => {
    const input = INPAINT_PROVIDER_METADATA['openai-images-edits']!.input;
    expect(input.status).toBe('documented');
    if (input.status !== 'documented') return;
    const model = input.value.extraParams.find((p) => p.name === 'model');
    expect(model, 'قيد model موجود في extraParams').toBeDefined();
    expect(model!.constraint).toContain('gpt-image-2.5-sunburst');
    expect(model!.constraint).toContain('gpt-image-1');
    expect(model!.constraint, 'ملاحظة التوقف التاريخية تذكر أُوقف حرفياً').toContain('أُوقف');
    // الذكر الوحيد في الوحدة كلها: لا إسناد حي لأي موديل متوقف
    const occurrences = CAPABILITIES_SRC.match(/gpt-image-1/g) ?? [];
    expect(occurrences.length, 'gpt-image-1 يذكر مرة واحدة حصراً (ملاحظة التوقف)').toBe(1);
  });
});

// ---------- بصمات الإصدارات (حسم 09-3) ----------
describe('قدرات الترميم: بصمات إصدارات Replicate المثبتة', () => {
  it('lama-version-pin: 64-hex حرفياً في المواصفة والسجل والحكم معاً', () => {
    const spec = INPAINT_MASK_SPECS['replicate-allenhooo-lama']!;
    expect(spec.declaration.versionPin).toMatch(/^[a-f0-9]{64}$/);
    expect(spec.declaration.versionPin).toBe(PIN_LAMA);
    const meta = INPAINT_PROVIDER_METADATA['replicate-allenhooo-lama']!;
    expect(meta.input.status).toBe('documented');
    if (meta.input.status === 'documented') {
      expect(meta.input.value.maskSemantics.versionPin).toBe(PIN_LAMA);
    }
    expect(INPAINT_VALIDATION_VERDICTS['replicate-allenhooo-lama']!.modelVersion).toBe(PIN_LAMA);
  });

  it('flux-version-pin: 64-hex حرفياً في المواصفة والسجل والحكم معاً', () => {
    const spec = INPAINT_MASK_SPECS['replicate-flux-fill-dev']!;
    expect(spec.declaration.versionPin).toMatch(/^[a-f0-9]{64}$/);
    expect(spec.declaration.versionPin).toBe(PIN_FLUX);
    const meta = INPAINT_PROVIDER_METADATA['replicate-flux-fill-dev']!;
    expect(meta.input.status).toBe('documented');
    if (meta.input.status === 'documented') {
      expect(meta.input.value.maskSemantics.versionPin).toBe(PIN_FLUX);
    }
    expect(INPAINT_VALIDATION_VERDICTS['replicate-flux-fill-dev']!.modelVersion).toBe(PIN_FLUX);
  });

  it('sdxl-version-pin-metadata-only: البصمة تسكن الحكم إذ محور input مرفوض (لا مواصفة إطلاقاً)', () => {
    const meta = INPAINT_PROVIDER_METADATA['replicate-lucataco-sdxl']!;
    expect(meta.input.status).toBe('not-available'); // الرفض المسجل
    // الحكم هو المستقر الوحيد للبصمة (notAvailableVerdict(META_SDXL, SDXL_VERSION_PIN))
    const v = INPAINT_VALIDATION_VERDICTS['replicate-lucataco-sdxl']!;
    expect(v.modelVersion).toMatch(/^[a-f0-9]{64}$/);
    expect(v.modelVersion).toBe(PIN_SDXL);
    expect('replicate-lucataco-sdxl' in INPAINT_MASK_SPECS).toBe(false);
  });

  it('lama-evidence-repo: دليل القطبية يذكر مستودع LaMa (masks.py) — توثيق على مستوى الخوارزمية', () => {
    const meta = INPAINT_PROVIDER_METADATA['replicate-allenhooo-lama']!;
    expect(meta.input.status).toBe('documented');
    if (meta.input.status !== 'documented') return;
    const ref = meta.input.value.maskSemantics.evidenceRef ?? '';
    expect(ref).toContain('saicinpainting');
    expect(ref).toContain('masks.py');
    expect(ref).toContain('LaMa');
  });

  it('lama-polarity-caveat: تحفظ القطبية على مستوى الاستضافة موثق (hosting-unverified حتى مسبار V2)', () => {
    const meta = INPAINT_PROVIDER_METADATA['replicate-allenhooo-lama']!;
    expect(meta.input.status).toBe('documented');
    if (meta.input.status !== 'documented') return;
    const caveat = meta.input.value.extraParams.find((p) => p.name === 'polarity-caveat');
    expect(caveat, 'polarity-caveat موجود في extraParams').toBeDefined();
    expect(caveat!.kind).toBe('hosting-unverified');
    expect(caveat!.constraint).toContain('V2');
  });
});

// ---------- الرفضان metadata-only (حسم 09-2) ----------
describe('قدرات الترميم: رفضا sdxl وfal (metadata-only)', () => {
  it('sdxl-input-refused: محور input not-available بسبب مسمّى غير فارغ', () => {
    const meta = INPAINT_PROVIDER_METADATA['replicate-lucataco-sdxl']!;
    expect(meta.input.status).toBe('not-available');
    if (meta.input.status !== 'not-available') return;
    expect(meta.input.reason.length, 'السبب مسمّى — أبداً صمت').toBeGreaterThan(0);
    expect(meta.input.reason).toContain('قطبية');
  });

  it('fal-input-refused: محور input not-available بسبب مسمّى غير فارغ', () => {
    const meta = INPAINT_PROVIDER_METADATA['fal-ai-mask']!;
    expect(meta.input.status).toBe('not-available');
    if (meta.input.status !== 'not-available') return;
    expect(meta.input.reason.length, 'السبب مسمّى — أبداً صمت').toBeGreaterThan(0);
    expect(meta.input.reason).toContain('قطبية');
  });
});

// ---------- مواصفات القناع الخمس (حسم 09-4/09-6) ----------
describe('قدرات الترميم: مواصفات تحويل القناع', () => {
  it('spec-openai-exact: invert-alpha + threshold-resmooth + reject + 4MB + to=alpha0-edits', () => {
    const s = INPAINT_MASK_SPECS['openai-images-edits']!;
    expect(s.from).toBe('alpha255-repaint');
    expect(s.to).toBe('alpha0-edits');
    expect(s.conversion).toBe('invert-alpha');
    expect(s.antiAlias).toBe('threshold-resmooth');
    expect(s.dimsMismatch).toBe('reject');
    expect(s.maxMaskBytes).toBe(4194304);
    expect(s.declaration.semantics).toBe('alpha0-edits');
    expect(s.declaration.versionPin).toBeNull();
  });

  it('spec-stability-exact: alpha-to-luminance + passthrough + resize-to-image + 10MB + to=white-edits', () => {
    const s = INPAINT_MASK_SPECS['stability-edit-inpaint']!;
    expect(s.from).toBe('alpha255-repaint');
    expect(s.to).toBe('white-edits');
    expect(s.conversion).toBe('alpha-to-luminance');
    expect(s.antiAlias).toBe('passthrough');
    expect(s.dimsMismatch).toBe('resize-to-image');
    expect(s.maxMaskBytes).toBe(10485760);
    expect(s.declaration.semantics).toBe('white-edits');
    expect(s.declaration.versionPin).toBeNull();
  });

  it('spec-lama-flux-clipdrop-group: luminance + threshold-resmooth + reject + 10MB للثلاثة', () => {
    for (const id of ['replicate-allenhooo-lama', 'replicate-flux-fill-dev', 'clipdrop-cleanup']) {
      const s = INPAINT_MASK_SPECS[id]!;
      expect(s.conversion, id).toBe('alpha-to-luminance');
      expect(s.antiAlias, id).toBe('threshold-resmooth');
      expect(s.dimsMismatch, id).toBe('reject');
      expect(s.maxMaskBytes, id).toBe(10485760);
      expect(s.declaration.versionPin === null || /^[a-f0-9]{64}$/.test(s.declaration.versionPin ?? ''), id).toBe(true);
    }
    // lama/flux مثبتتان؛ clipdrop بلا بصمة (موثقة بلا إصدار مثبت)
    expect(INPAINT_MASK_SPECS['clipdrop-cleanup']!.declaration.versionPin).toBeNull();
  });

  it('spec-contract-invariants: from=alpha255-repaint وdeclaration.semantics===to للخمسة كلهم', () => {
    for (const key of Object.keys(INPAINT_MASK_SPECS)) {
      const s = INPAINT_MASK_SPECS[key]!;
      expect(s.from, key).toBe('alpha255-repaint');
      expect(s.declaration.semantics, key).toBe(s.to);
    }
  });
});

// ---------- خريطة الأنواع → العائلات ----------
describe('قدرات الترميم: خريطة الأنواع → العائلات ونقاط النهاية', () => {
  it('kind-map-table: الأنواع الخمسة → المزود/العائلة/النقلة/النقطة الحرفية', () => {
    expect(INPAINT_KIND_FAMILIES).toEqual({
      'openai-images': {
        providerId: 'openai-images-edits',
        family: 'openai-images',
        endpointUrl: 'https://api.openai.com/v1/images/edits',
        transport: 'multipart',
      },
      'stability-edit': {
        providerId: 'stability-edit-inpaint',
        family: 'stability-edit',
        endpointUrl: 'https://api.stability.ai/v2beta/stable-image/edit/inpaint',
        transport: 'multipart',
      },
      'replicate-lama': {
        providerId: 'replicate-allenhooo-lama',
        family: 'replicate-lama',
        endpointUrl: 'https://api.replicate.com/v1/predictions',
        transport: 'json',
      },
      'replicate-flux-fill': {
        providerId: 'replicate-flux-fill-dev',
        family: 'replicate-flux-fill',
        endpointUrl: 'https://api.replicate.com/v1/predictions',
        transport: 'json',
      },
      'clipdrop-clean': {
        providerId: 'clipdrop-cleanup',
        family: 'clipdrop-clean',
        endpointUrl: 'https://clipdrop-api.co/cleanup/v1',
        transport: 'multipart',
      },
    });
  });

  it('kind-map-consistency: نقطة كل نوع تساوي نقطة سجل مزوده، والنقلة تتساوي أو تتضيّق (both→multipart/json)', () => {
    for (const kind of INPAINT_ADAPTER_KINDS) {
      const m = INPAINT_KIND_FAMILIES[kind]!;
      const meta = INPAINT_PROVIDER_METADATA[m.providerId]!;
      expect(meta.endpoint.status, kind).toBe('documented');
      if (meta.endpoint.status !== 'documented') continue;
      expect(meta.endpoint.value.url, kind).toBe(m.endpointUrl);
      // السجل يوثق ما تقبله النقطة ('both' لدى OpenAI)؛ خريطة الأنواع تختار النقل
      // الذي يرسله المهايئ فعلاً — تضييق مشروع لا تعارض
      const axisTransport = meta.endpoint.value.transport;
      if (axisTransport === 'both') {
        expect(m.transport === 'multipart' || m.transport === 'json', `${kind}: اختيار نقل واحد`).toBe(true);
      } else {
        expect(axisTransport, kind).toBe(m.transport);
      }
    }
  });
});

// ---------- المصنِّف العام (حسم 09-7 — جدول الترقيم؛ الأولى المطابقة تفوز) ----------
describe('قدرات الترميم: مصنِّف أخطاء HTTP (adjudication 09-7)', () => {
  it('408-timeout-retryable', () => {
    expect(classifyInpaintHttpError(408, '')).toEqual({ code: 'AI_TIMEOUT', retryable: true });
  });
  it('429-rate-limited-retryable', () => {
    expect(classifyInpaintHttpError(429, 'rate')).toEqual({ code: 'AI_RATE_LIMITED', retryable: true });
  });
  it('401-auth-no-retry', () => {
    expect(classifyInpaintHttpError(401, '')).toEqual({ code: 'AI_AUTH', retryable: false });
  });
  it('403-auth-no-retry', () => {
    expect(classifyInpaintHttpError(403, 'x')).toEqual({ code: 'AI_AUTH', retryable: false });
  });
  it('402-quota-no-retry', () => {
    expect(classifyInpaintHttpError(402, '')).toEqual({ code: 'AI_QUOTA', retryable: false });
  });
  it('400-quota-body-status-agnostic: جسم quota تحت 400 يُحسب حصةً — الفحص لا يهتم بالحالة', () => {
    expect(classifyInpaintHttpError(400, 'quota exceeded')).toEqual({ code: 'AI_QUOTA', retryable: false });
  });
  it('500-quota-body-precedes-koma: جسم insufficient تحت 500 يتقدم على قاعدة 500-بلا-إعادة (ترقيم 09-7)', () => {
    expect(classifyInpaintHttpError(500, 'insufficient credits balance')).toEqual({ code: 'AI_QUOTA', retryable: false });
  });
  it('400-unknown-model-no-retry', () => {
    expect(classifyInpaintHttpError(400, 'Unknown model id foo')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('400-content-policy-no-retry', () => {
    expect(classifyInpaintHttpError(400, 'image_content_policy_violation')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('500-no-retry-koma: درس KŌMA — 500 بلا إعادة محاولة', () => {
    expect(classifyInpaintHttpError(500, 'x')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('501-no-retry', () => {
    expect(classifyInpaintHttpError(501, 'x')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('502-retryable', () => {
    expect(classifyInpaintHttpError(502, 'x')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: true });
  });
  it('503-retryable', () => {
    expect(classifyInpaintHttpError(503, 'x')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: true });
  });
  it('504-retryable', () => {
    expect(classifyInpaintHttpError(504, 'x')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: true });
  });
  it('404-other-4xx-no-retry', () => {
    expect(classifyInpaintHttpError(404, 'nope')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('413-payload-too-large-no-retry', () => {
    expect(classifyInpaintHttpError(413, 'too large')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('422-content-policy-under-422-not-400: فحص السياسة يشتعل تحت 400 حصراً — 422 يسقط لبقية 4xx', () => {
    expect(classifyInpaintHttpError(422, 'content_policy_violation')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('200-defensive-bad-response: نداء ناجح لا يمر عبر المصنِّف أصلاً — إن وصل فهو رد سيئ', () => {
    expect(classifyInpaintHttpError(200, 'ok')).toEqual({ code: 'AI_BAD_RESPONSE', retryable: false });
  });
  it('505-rest-of-5xx-transient', () => {
    expect(classifyInpaintHttpError(505, 'x')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: true });
  });
});

// ---------- مصنِّف جسم Replicate ----------
describe('قدرات الترميم: مصنِّف جسم خطأ Replicate (أكواد E)', () => {
  it('E9243-no-retry', () => {
    expect(classifyReplicateErrorBody('{"detail": "E9243 prediction failed"}')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('E1001-retryable', () => {
    expect(classifyReplicateErrorBody('{"detail": "E1001 overloaded"}')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: true });
  });
  it('E9825-generic-E-code-no-retry', () => {
    expect(classifyReplicateErrorBody('{"detail": "E9825 something else"}')).toEqual({ code: 'AI_PROVIDER_ERROR', retryable: false });
  });
  it('no-code-null: بلا رمز E لا حكم — يُترك للمصنِّف العام', () => {
    expect(classifyReplicateErrorBody('{"detail": "no code here"}')).toBeNull();
  });
});

// ---------- Retry-After ----------
describe('قدرات الترميم: تثبيت Retry-After ضمن [0, 10000] مللي', () => {
  it('null-in-null-out', () => {
    expect(parseInpaintRetryAfterMs(null)).toBeNull();
  });
  it('seconds-2-to-2000', () => {
    expect(parseInpaintRetryAfterMs('2')).toBe(2000);
  });
  it('fractional-2.5-to-2500', () => {
    expect(parseInpaintRetryAfterMs('2.5')).toBe(2500);
  });
  it('zero-to-zero', () => {
    expect(parseInpaintRetryAfterMs('0')).toBe(0);
  });
  it('negative-minus5-to-0-never-negative: المحلل العددي يرفض الإشارة، وDate.parse(\'-5\') يسقط على ماضٍ (2001-05-01 في V8) ⇒ التقليم يرفض السالب', () => {
    expect(parseInpaintRetryAfterMs('-5')).toBe(0);
  });
  it('clamp-999999s-to-10000', () => {
    expect(parseInpaintRetryAfterMs('999999')).toBe(10000);
  });
  it('http-date-past-to-0', () => {
    const past = new Date(Date.now() - 60000).toUTCString();
    expect(parseInpaintRetryAfterMs(past)).toBe(0);
  });
  it('http-date-future-about-5s: ثانية كاملة مقبلة بعد ~5.5 ث ⇒ قيمة ضمن [4000, 7000] بلا تقليم', () => {
    // ceil إلى ثانية كاملة: toUTCString بلا أجزاء ثانية ⇒ Date.parse يستعيد القيمة بدقة
    const target = Math.ceil((Date.now() + 5500) / 1000) * 1000;
    const v = parseInpaintRetryAfterMs(new Date(target).toUTCString());
    expect(v).not.toBeNull();
    expect(v!).toBeGreaterThanOrEqual(4000);
    expect(v!).toBeLessThanOrEqual(7000);
  });
  it('http-date-far-future-clamped-to-10000', () => {
    const far = new Date(Date.now() + 999_999_000).toUTCString();
    expect(parseInpaintRetryAfterMs(far)).toBe(10000);
  });
  it('garbage-to-null', () => {
    expect(parseInpaintRetryAfterMs('garbage')).toBeNull();
  });
  it('empty-and-whitespace-to-null', () => {
    expect(parseInpaintRetryAfterMs('')).toBeNull();
    expect(parseInpaintRetryAfterMs('   ')).toBeNull();
  });
});

// ---------- قائمة سماح التنزيل (حسم 09-11) ----------
describe('قدرات الترميم: احتواء تنزيل خرج Replicate', () => {
  it('replicate-download-allowlist-exact: replicate.com وreplicate.delivery حرفياً — لا إضافات', () => {
    expect(REPLICATE_DOWNLOAD_ALLOWLIST).toEqual(['replicate.com', 'replicate.delivery']);
    expect(REPLICATE_DOWNLOAD_ALLOWLIST).toHaveLength(2);
  });
});
