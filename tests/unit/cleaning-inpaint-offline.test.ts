// ═══════════════════════════════════════════════════════════════════════════
// البراهين الساكنة بلا شبكة لقدرات الترميم ومحوّلها — STAGE 05 · PHASE 09
// (FR-T5-004 · حسم مركزي 09-18 — لوحة الاختبارات H08/9-8)
//
// صف القبول: الترميم السحابي لا يمس الشبكة في اختبارات الوحدة إطلاقاً. ثلاث
// طبقات هنا (مرآة P08/P05 للنمط النقي + خنق الشبكة للمهايئات):
//   (1) المحوّل (inpaintMaskConverter.ts) والمصنِّفون (providerCapabilities.ts)
//       يخضعان لقانون P08 كاملاً: تجميد محدِّدات الاستيراد حرفياً (استاتيكية
//       وديناميكية)، ولا fetch، ولا node:fs/path، ولا sqlite، ولا require.
//   (2) المهايئات (inpaintingAdapters.ts) تستعمل fetch بحق عند التشغيل — أما
//       node:fs فمحظور عليها حرفياً منذ STAGE 06 · PHASE 02 (L14: bytes-only —
//       PATH_FORBIDDEN عند استلام مسار؛ التثبيت adapters-bytes-only-law أدناه) —
//       فبرهانها سلوكي: خنق globalThis.fetch برمي ZERO-NETWORK قبل أي استيراد؛
//       ثم استيراد ديناميكي وبناء تحت الخنق.
//   (3) حدود الاستيراد الساكنة (حسم 09-18): لا ملف خارج cleaningInpaint.ts
//       يستورد inpaintingAdapters — كنس لكل .ts تحت src/ تكرارياً.
// ومع خطّاف إصدار sharp/libvips (نمط P08) وختمَي الإصدار.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isProviderAvailable } from '@shared/contracts/cleaning';
import {
  INPAINT_CAPABILITY_VERSION,
  INPAINT_ADAPTER_KINDS,
} from '@main/services/ai/providers/providerCapabilities';
import { MASK_CONVERTER_VERSION } from '@main/services/ai/providers/inpaintMaskConverter';

const CONVERTER_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'ai', 'providers', 'inpaintMaskConverter.ts');
const CAPABILITIES_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'ai', 'providers', 'providerCapabilities.ts');
const ADAPTERS_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'ai', 'providers', 'inpaintingAdapters.ts');
const ORCHESTRATOR_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'ai', 'cleaningInpaint.ts');
const SRC_ROOT = join(process.cwd(), 'src');

/** نص الوحدات كاملاً — البرهان الساكن يقرأ الحرف المكتوب لا السلوك. */
const CONVERTER_SRC = readFileSync(CONVERTER_SOURCE, 'utf8');
const CAPABILITIES_SRC = readFileSync(CAPABILITIES_SOURCE, 'utf8');
const ADAPTERS_SRC = readFileSync(ADAPTERS_SOURCE, 'utf8');

/** كل ملفات .ts تحت src/ تكرارياً — الكنس يشمل أي ملف يُضاف مستقبلاً. */
function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTsFiles(p));
    else if (entry.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

// ---------- تجميد استيرادات المحوّل (قانون P08 كاملاً) ----------
describe('تجميد استيرادات محوّل القناع', () => {
  it('import-graph-freeze: المحدِّدات الثلاثة المسموحة حصراً (استاتيكية + ديناميكية) — الانحراف يُدرج المسيئات', () => {
    const ALLOWED: readonly string[] = Object.freeze([
      '../../../../shared/contracts/cleaning',
      '../../editor/maskOps',
      'sharp',
    ]);
    // الاستاتيكية: بند from '<spec>' (قيمةً ونوعاً — عقد التنظيف نوعي فقط):
    const staticSpecs = [...CONVERTER_SRC.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1] ?? '');
    // الديناميكية: import('<literal>') — sharp يُحمَّل كسولاً عند أول استخدام:
    const dynamicSpecs = [...CONVERTER_SRC.matchAll(/\bimport\s*\(\s*'([^']+)'\s*\)/g)].map((m) => m[1] ?? '');
    const unique = [...new Set([...staticSpecs, ...dynamicSpecs])].sort();
    const offending = unique.filter((s) => !ALLOWED.includes(s));
    expect(
      offending,
      `import-graph drift — offending specifiers [${offending.join(', ')}]; the frozen allowlist is exactly [${ALLOWED.join(', ')}]`,
    ).toEqual([]);
    expect(unique, 'frozen import-specifier allowlist (static + dynamic, sorted unique)').toEqual([...ALLOWED].sort());
    // لا استيراد ديناميكي بمحدِّد متغير يتهرب من الكنس: كل استدعاء import( حرفي:
    const dynamicCallCount = [...CONVERTER_SRC.matchAll(/\bimport\s*\(/g)].length;
    expect(dynamicCallCount, 'every dynamic import must use a string literal from the allowlist').toBe(dynamicSpecs.length);
    expect(dynamicSpecs.every((s) => ALLOWED.includes(s))).toBe(true);
  });
});

// ---------- نقاء المحوّل: بلا شبكة وبلا عقدية ----------
describe('نقاء محوّل القناع: بلا شبكة وبلا وحدات عقدية', () => {
  it('zero-fetch: نص المحوّل لا يحتوي "fetch(" حرفياً — لا أي نداء شبكي', () => {
    expect(CONVERTER_SRC.includes('fetch('), 'inpaintMaskConverter.ts must not call fetch(').toBe(false);
  });

  it('purity-law: لا node:fs ولا node:path ولا better-sqlite3 ولا require( في نص المحوّل', () => {
    for (const banned of Object.freeze(['node:fs', 'node:path', 'better-sqlite3', 'require('])) {
      expect(CONVERTER_SRC.includes(banned), `inpaintMaskConverter.ts must not contain '${banned}'`).toBe(false);
    }
  });
});

// ---------- تجميد استيرادات سجل القدرات ----------
describe('تجميد استيرادات سجل القدرات (المصنِّفون)', () => {
  it('capabilities-imports-frozen: استيراد نوعي واحد حصراً من عقد التنظيف — لا شيء آخر استاتيكياً ولا ديناميكياً', () => {
    const ALLOWED: readonly string[] = Object.freeze(['../../../../shared/contracts/cleaning']);
    const staticSpecs = [...CAPABILITIES_SRC.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1] ?? '');
    const dynamicSpecs = [...CAPABILITIES_SRC.matchAll(/\bimport\s*\(\s*'([^']+)'\s*\)/g)].map((m) => m[1] ?? '');
    const unique = [...new Set([...staticSpecs, ...dynamicSpecs])].sort();
    const offending = unique.filter((s) => !ALLOWED.includes(s));
    expect(offending, `capabilities import-graph drift — offending [${offending.join(', ')}]`).toEqual([]);
    expect(unique, 'frozen capabilities allowlist (sorted unique)').toEqual([...ALLOWED].sort());
    // الطابع النوعي: لا قيم زمن تشغيل تُستورد من العقد أبداً
    expect(CAPABILITIES_SRC.includes('import type {')).toBe(true);
  });
});

// ---------- المهايئات: القانون الموثق بعد إغلاق الاستثناء (STAGE 06 · PHASE 02) ----------
describe('مهايئ الترميم: bytes-only بعد إغلاق استثناء path (L14/FR-T6-005)', () => {
  it('adapters-bytes-only-law: لا استيراد node:fs/promises إطلاقاً — المسار مرفوض PATH_FORBIDDEN وfetchImpl القابل للحقن يبقى موثقاً (قانون 1 في رأس الملف)', () => {
    // STAGE 06 · PHASE 02 (FR-T6-005 · L14 · S5-002): الاستثناء الموثق القديم
    // («القراءة الدفاعية من path») أُغلق حرفياً بالقانون المجمد L14 — المهايئ
    // يستقبل بايتات فقط. التثبيت انقلب: غياب fs إلزامي وحضور PATH_FORBIDDEN إلزامي.
    // لا نطبق قانون صفر-شبكة نصياً هنا: المهايئ يستعمل الشبكة بحق عند التشغيل.
    // البرهان السلوكي يسكن مجموعة «خنق الشبكة» أدناه.
    expect(ADAPTERS_SRC.includes("from 'node:fs/promises'")).toBe(false);
    expect(ADAPTERS_SRC.includes('PATH_FORBIDDEN')).toBe(true);
    expect(ADAPTERS_SRC.includes('fetchImpl')).toBe(true);
  });
});

// ---------- خنق الشبكة: البرهان المتخنّق (strangler — حسم 09-18) ----------
describe('خنق الشبكة: المهايئات تحت الخنق (ZERO-NETWORK)', () => {
  beforeAll(() => {
    // أي نداء شبكي حقيقي — عمداً أو سهواً — يرمي فوراً ويفشل الاختبار بصوت عالٍ
    vi.stubGlobal('fetch', () => {
      throw new Error('ZERO-NETWORK: cleaning-inpaint tests never hit real network');
    });
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('strangled-import-and-construct: استيراد ديناميكي + بناء openai-images تحت الخنق — البناء خالص بلا أي نداء شبكي', async () => {
    const mod = await import('@main/services/ai/providers/inpaintingAdapters');
    expect(typeof mod.createInpaintingAdapterForKind).toBe('function');
    expect(typeof mod.createMockCleaningAdapter).toBe('function');
    // البناء لا يلمس الشبكة: أي fetch أثناءه لرمى ZERO-NETWORK وأفشل هذا الاختبار
    const adapter = mod.createInpaintingAdapterForKind('openai-images', { id: 'x', baseUrl: null, model: null, apiKey: 'k' });
    expect(adapter.metadata.providerId).toBe('openai-images-edits');
    expect(adapter.maskSemantics.semantics).toBe('alpha0-edits');
    expect(typeof adapter.inpaint).toBe('function');
    expect(adapter.converter).toBeDefined();
  }, 90000);

  it('strangled-all-kinds-construct: الأنواع الخمسة تُبنى كلها تحت الخنق — لا نداء شبكي في أي بناء', async () => {
    const mod = await import('@main/services/ai/providers/inpaintingAdapters');
    for (const kind of INPAINT_ADAPTER_KINDS) {
      const a = mod.createInpaintingAdapterForKind(kind, { id: `offline-${kind}`, baseUrl: null, model: null, apiKey: 'k' });
      expect(a.metadata.capability, kind).toBe('inpainting');
      expect(typeof a.inpaint, kind).toBe('function');
      expect(a.converter, kind).toBeDefined();
    }
  }, 90000);

  it('strangled-mock-adapter-constructs: الوهمي يُبنى تحت الخنق ومحاوره التسعة not-available ⇒ isProviderAvailable=false (صدق §20/صف 33)', async () => {
    const mod = await import('@main/services/ai/providers/inpaintingAdapters');
    const mock = mod.createMockCleaningAdapter({ id: 'mock-inpaint' });
    expect(mock.metadata.providerId).toBe('mock-inpaint');
    expect(mock.metadata.kind).toBe('mock');
    // الوهمي ليس مزوداً — لا يرقّى نفسه أبداً
    expect(isProviderAvailable(mock.metadata)).toBe(false);
    expect(mock.maskSemantics.semantics).toBe('alpha255-repaint');
  }, 90000);

  it('strangler-armed-closing: نداء globalThis.fetch يرمي ZERO-NETWORK — الخنق مسلّح حتى آخر اختبار', () => {
    expect(() => globalThis.fetch('https://never.example/zenith')).toThrow(/ZERO-NETWORK: cleaning-inpaint tests never hit real network/);
  });
});

// ---------- حدود الاستيراد الساكنة (حسم 09-18) ----------
describe('حدود الاستيراد: لا مستورد لـ inpaintingAdapters خارج cleaningInpaint.ts', () => {
  it('inpaintingAdapters-importers: كنس كل .ts تحت src/ — المستورد المشروع الوحيد هو المنسّق، والمسيئات []', () => {
    const files = listTsFiles(SRC_ROOT);
    // الكنس لا يجتاز صمتاً: الوحدات الأربع المعروفة اليوم يجب أن تكون جميعها مغطاة:
    for (const known of [CONVERTER_SOURCE, CAPABILITIES_SOURCE, ADAPTERS_SOURCE, ORCHESTRATOR_SOURCE]) {
      expect(files, `sweep must cover ${known}`).toContain(known);
    }
    expect(files.length, 'sweep coverage (كل .ts تحت src/ تكرارياً)').toBeGreaterThanOrEqual(70);
    const IMPORT_RE = /from\s+'[^']*inpaintingAdapters'/;
    const DYNAMIC_RE = /\bimport\s*\(\s*'[^']*inpaintingAdapters'\s*\)/;
    const offenders: string[] = [];
    const legitMatchers: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      // النص الكامل (لا أسطر الاستيراد وحدها) يمسك الاستيرادات الديناميكية أيضاً؛
      // الذكر التعليقي للمهايئ في رؤوس الوحدات النقية لا يطابق النمطين (ليس استيراداً)
      if (!IMPORT_RE.test(text) && !DYNAMIC_RE.test(text)) continue;
      if (file === ORCHESTRATOR_SOURCE) legitMatchers.push(file);
      else offenders.push(file);
    }
    expect(legitMatchers, 'cleaningInpaint.ts هو المستورد المشروع الوحيد').toEqual([ORCHESTRATOR_SOURCE]);
    expect(offenders, `import-boundary drift — offending files [${offenders.join(', ')}]`).toEqual([]);
  });
});

// ---------- خطّاف الإصدار + ختوم الوحدات ----------
describe('خطّاف إصدار sharp وختوم الوحدات', () => {
  it('sharp-version-tripwire: sharp 0.35.5 / libvips 8.18.7 — الانجراف يستوجب توليد العطلة من جديد', async () => {
    // الاستيراد الديناميكي: نقرأ حقلَي النسخة حصرا (المفاتيح مثبتة زمن التشغيل):
    const sharpModule = (await import('sharp')).default as unknown as { versions: { sharp: string; vips: string } };
    const FROZEN: readonly (readonly [string, string, string])[] = Object.freeze([
      ['sharp', sharpModule.versions.sharp, '0.35.5'],
      ['vips', sharpModule.versions.vips, '8.18.7'],
    ]);
    for (const [name, actual, literal] of FROZEN) {
      expect(
        actual,
        `${name}=${String(actual)} — sharp/libvips version drifted — regenerate tests/fixtures/cleaning/inpaint-golden.json and re-verify determinism claims`,
      ).toBe(literal);
    }
    expect(FROZEN).toHaveLength(2);
  }, 90000);

  it('version-stamps: INPAINT_CAPABILITY_VERSION=inpaint-cap:v1 وMASK_CONVERTER_VERSION=mask-conv:v1 حرفياً', () => {
    expect(INPAINT_CAPABILITY_VERSION).toBe('inpaint-cap:v1');
    expect(MASK_CONVERTER_VERSION).toBe('mask-conv:v1');
  });
});
