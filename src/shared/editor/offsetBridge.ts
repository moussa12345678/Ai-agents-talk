// ═══════════════════════════════════════════════════════════════════════════
// P16-D05 (لوحة D · المرحلة 16 · FR-T4-013 · عيب S4-005 شقه الثاني) — offsetBridge
// الجسر النقي بين فضاء النص المخزن (original) وفضاء المحرك (logical/NFC).
//
// المصدر الحرفي للمنطق — layout.ts:921-923 @ 0db1552 (نُقل حرفياً بلا لمس):
//   const policy = st.digitPolicy ?? 'preserve';
//   const input  = policy === 'preserve' ? text : applyDigitPolicy(text, policy);
//   const src    = normalizeTextSource(input);
//
// عقد الفضاء (C05-§3 «فضاء الإزاحات — القرار المفصلي» · A03-§1/§5-5):
//   · إزاحات textarea/المستخدم في النص الأصلي المخزن (original: خام المتجر).
//   · خريطة المحرك (absCluster) في النص المنطقي (logical = معقَّم + NFC + سياسة).
//   · الجسر يُقيم حيث تعيش الدوال النقية (@shared) — بلا استيراد @main إطلاقاً،
//     فيصلح للرندرر (طبقة رندرر-صرف) ولmain-side عند بوابة القناة معاً (C06-§2).
//
// نظرية الطول-الحفاظ (A05 · digits.ts:9-11): applyDigitPolicy خريطة أحادية الوحدة
// 1:1 (كلا النظامين BMP) — طول الناتج = طول المدخل، والوحدة i في المدخل تقابل
// الوحدة i في الناتج بالضبط. تبعاً لذلك:
//   display = applyDigitPolicy(stored, policy) ⇒ |display| === |stored| وإزاحة
//   display ≡ إزاحة stored عددياً، فنطاقات logicalToOriginal (المبنية على display)
//   صالحة كنطاقات في فضاء stored نفسه — خريطة واحدة تخدم الفضاءين.
//
// دلالة الدالتين (حدود جرافيم — B04-§3: العنقود وحدة الوقوف الذرية):
//   toLogical(br, o)  : إزاحة في stored → إزاحة في logical. إذا وقعت o داخل عنقود
//                       (ليست حداً) تنزلق لبداية عنقودها (أول وحدة منطقية له).
//   toOriginal(br, L) : إزاحة في logical (قبل الوحدة L) → بداية عنقودها في stored؛
//                       L === طول logical ⇒ طول stored.
// الرحلة المزدوجة مطابقة بالضبط على حدود الجرافيم في الاتجاهين (مبرهن في المسبار).
// ═══════════════════════════════════════════════════════════════════════════

import { applyDigitPolicy, type DigitPolicy } from '@shared/domain/digits';
import { normalizeTextSource, type TextSource } from '@shared/typesetting/model';

/** الجسر المبني — كله بيانات مشتقة نقية بلا حالة */
export interface OffsetBridge {
  /** النص المخزن كما ورد (original — خام المتجر، لا يُمس أبداً) */
  readonly stored: string;
  /** السياسة المعتمدة ('preserve' عند الغياب — عقد layout.ts:921) */
  readonly policy: DigitPolicy;
  /** النص المعروض = applyDigitPolicy(stored, policy) — ما يراه المحرك مدخلاً */
  readonly display: string;
  /** المصدر كما يحسبه المحرك حرفياً (logical NFC + logicalToOriginal على display) */
  readonly source: TextSource;
}

/** بناء الجسر — نفس ثلاثة أسطر layout.ts:921-923 بالترتيب نفسه */
export function buildOffsetBridge(stored: string, policy?: DigitPolicy): OffsetBridge {
  const p: DigitPolicy = policy ?? 'preserve';
  const display = p === 'preserve' ? stored : applyDigitPolicy(stored, p);
  const source = normalizeTextSource(display);
  return { stored, policy: p, display, source };
}

/**
 * logical → stored : إزاحة منطقية (موضع مؤشر قبل الوحدة المنطقية L) → إزاحة النص
 * المخزن. كل وحدة منطقية تنتمي لعنقود؛ نطاق عنقودها [بداية، نهاية) معروف في
 * logicalToOriginal — المؤشر قبل L يقف عند بداية عنقوده في الأصل. L = الطول ⇒
 * نهاية النص. القيم خارج المدى تُقص (clamp) — الجسر لا يرمي أبداً.
 */
export function toOriginal(br: OffsetBridge, logicalOffset: number): number {
  const map = br.source.logicalToOriginal;
  const L = Math.max(0, Math.min(Math.trunc(logicalOffset), map.length));
  if (L === map.length) return br.stored.length;
  return map[L]![0]!;
}

/**
 * stored → logical : إزاحة في النص المخزن → إزاحة منطقية. عدّ الوحدات المنطقية
 * التي ينتهي عنقودها عند أو قبل o (= أول وحدة منطقية لعنقود يبدأ عند أو بعد o)؛
 * إذا وقعت o داخل عنقود نزلت لبدايته. البحث الثنائي سليم لأن نهايات العناقيد
 * غير متناقصة (العناقيد متتالية بلا فجوات — A03-§4د).
 */
export function toLogical(br: OffsetBridge, originalOffset: number): number {
  const map = br.source.logicalToOriginal;
  const o = Math.max(0, Math.min(Math.trunc(originalOffset), br.stored.length));
  let lo = 0;
  let hi = map.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (map[mid]![1]! <= o) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** حدود الجرافيم في فضاء stored — بدايات العناقيد من الخريطة (تصاعدية، بلا تكرار) */
export function storedClusterStarts(br: OffsetBridge): number[] {
  const out: number[] = [];
  let prev = -1;
  for (const [s] of br.source.logicalToOriginal) {
    if (s !== prev) {
      out.push(s);
      prev = s;
    }
  }
  out.push(br.stored.length);
  return out;
}

/** أول وحدة منطقية لعنقود يبدأ عند originalStart — مرآة toLogical عند الحد */
export function firstLogicalUnitAt(br: OffsetBridge, originalStart: number): number {
  return toLogical(br, originalStart);
}
