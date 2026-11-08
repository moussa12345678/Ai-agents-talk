// اختبارات وحدة كومة خطوط المعاينة — PHASE 15 · G02 (tests/unit/preview-font-stack.test.ts عند الهبوط)
// ------------------------------------------------------------------------
// المقرر من C04 §2-د: **5 its هنا** (بيئة node — سبب المسكن C04-1: tsconfig.node.json
// يفحص src/shared + tests/unit دون src/renderer) — وج4/ج5 (قفل كومة الخطوط على DOM)
// مقررهما هنا حصراً أيضاً: jsdom CSSOM يطبّع الاقتباس (مفرد→مزدوج — قيد P15-F05
// §3-ج-4) فالقفل الحرفي بالبت محله هذه الوحدة النقية، واختبار jsdom
// (tests/ui/mixed-preview.test.tsx) يكتفِ بفحص وجود fontFamily غير فارغ.
//
// فلسفة الفحص (نمط tests/unit/effects-preview.test.ts): سلاسل نصية حرفية مقفلة
// بالبت — لا بكسل ولا حلّ خطوط (التنقيط عقد لوحة التصدير). كل حرفي أدناه من
// جدول قياس P15-F05 §3 (المسبار fontstack.probe.test.ts — نفس القيم الحرفية).
//
// قرارات F05 المطبَّقة هنا:
//  · F05-① (فجوة §3-ج-1): الأساسي الفارغ/غير النصي ⇒ البديل 'Noto Naskh Arabic'
//    (إصلاح typeof+trim في previewFontStack) — الحالة (ج) تقفل البديل لا ذيل CJK.
//  · F05-② (فجوة §3-ج-2): القفل بالمقتبسة (متعدد الكلمات بـ'...') — توصية F05
//    المعتمدة؛ تصحيح حرفيّ ج4/ج5 في جدول C04 §2-د (الصيغة غير المقتبسة هناك).
//  · F05 (سلوك سليم موثق): dedupe بسحب أول ظهور — sans-serif الوارد في fallbacks
//    يسبق YaHei/PingFang ويقصّر الذيل — سطر توقع صريح كي لا يُقرأ خللاً.
import { describe, expect, it } from 'vitest';
import { previewFontStack, PREVIEW_FONT_STACK_VERSION } from '@shared/typesetting/previewFontStack';

// ── الأوتاد الحرفية (قياس P15-F05 §3 — مصدر واحد للسلاسل) ─────────────────────
const DEFAULT_STACK = "'Noto Naskh Arabic', 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', sans-serif";
const WITH_FALLBACKS = "'Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', sans-serif";

describe('previewFontStack — كومة خطوط المعاينة للنص المختلط (pvfont:v1)', () => {
  it('(أ) الافتراضي: كتلة اليوم (fallbacks غائب) — الذيل النظامي دائماً', () => {
    expect(previewFontStack({ fontFamily: 'Noto Naskh Arabic' })).toBe(DEFAULT_STACK);
    // غياب المدخل كلياً ({}) وغياب الحقل (undefined) ⇒ نفس الافتراضي (البديل)
    expect(previewFontStack({})).toBe(DEFAULT_STACK);
    expect(previewFontStack({ fontFamily: undefined })).toBe(DEFAULT_STACK);
  });

  it('(ب) fallbacks بترتيبها + إزالة التكرار تحفظ الترتيب (أول ظهور يفوز)', () => {
    // بترتيبها: عائلات السجل بعد الأساسي وقبل ذيل CJK (ج5)
    expect(previewFontStack({ fontFamily: 'Noto Naskh Arabic', fallbacks: ['Noto Sans Arabic'] })).toBe(WITH_FALLBACKS);
    // dedupe: أول ظهور يفوز — Noto Sans SC الوارد في fallbacks يُدمج بموضعه المبكر،
    // وsans-serif الوارد فيها يسحب الذيل للأمام فيتقصّص (YaHei/PingFang تبقيان بعده)،
    // والأساسي المكرر يسقط. سلوك سليم مصمم (F05 §3-ب) — يقفل صراحة هنا.
    const s = previewFontStack({
      fontFamily: 'Noto Naskh Arabic',
      fallbacks: ['Noto Sans SC', 'Noto Sans Arabic', 'Noto Sans SC', 'sans-serif', 'Noto Naskh Arabic'],
    });
    expect(s).toBe("'Noto Naskh Arabic', 'Noto Sans SC', 'Noto Sans Arabic', sans-serif, 'Microsoft YaHei', 'PingFang SC'");
    expect(s.split(', ').filter((m) => m === "'Noto Sans SC'")).toHaveLength(1);
    expect(s.split(', ').filter((m) => m === 'sans-serif')).toHaveLength(1);
  });

  it('(ج) الأساسي فارغ/غير نصي ⇒ البديل Noto Naskh Arabic (إصلاح F05-①)', () => {
    // قبل الإصلاح كان '' يجتاز «??» فيُتخطى في push ⇒ الكومة تبدأ بذيل CJK —
    // الآن: typeof+trim ⇒ البديل — مطابق لنص docstring وعقد C04 §2-د (ج).
    expect(previewFontStack({ fontFamily: '' })).toBe(DEFAULT_STACK);
    expect(previewFontStack({ fontFamily: '   ' })).toBe(DEFAULT_STACK); // فراغات بيضاء
    expect(previewFontStack({ fontFamily: 42 as unknown as string })).toBe(DEFAULT_STACK); // غير نصي
    // وغير النصي لا يُفسد الباقي: fallbacks تسير بعد البديل كالمعتاد
    expect(previewFontStack({ fontFamily: null as unknown as string, fallbacks: ['Noto Sans Arabic'] })).toBe(WITH_FALLBACKS);
  });

  it('(د) هوية سلوك الجدول — PREVIEW_FONT_STACK_VERSION = pvfont:v1', () => {
    expect(PREVIEW_FONT_STACK_VERSION).toBe('pvfont:v1');
  });

  it('(هـ) اقتباس العائلة بفراغ: متعدد الكلمات يقتبس بالمفرد، الأحادي لا', () => {
    expect(previewFontStack({ fontFamily: 'Noto Naskh Arabic', fallbacks: ['My Fancy Font', 'Amiri'] })).toBe(
      "'Noto Naskh Arabic', 'My Fancy Font', Amiri, 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', sans-serif",
    );
  });
});
