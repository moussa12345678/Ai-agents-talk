// BidiService — غلاف رفيع فوق bidi-js 1.1.0 (UAX#9 rev 13 — ADR-0009)
//
// STAGE 04 · PHASE 07: اعتُمد bidi-js محلاًّ معتمداً بدل خوارزمية UAX#9-lite اليدوية
// (قرار مجمّد من بحث PHASE 04 — P04-A05). الخوارزمية اليدوية كانت تفتقد قواعد
// X (العزل)، W4/W5/W6/W7 (CS/ET/ES/EN)، N0 (الأقواس المزدوجة)، L1 (المسافات
// الختامية) — وتطوي EN/AN داخل L فينقلب ترتيب «السعر ١٢٣٫٤٥ / 123.45» بصرياً
// (S4-009 — أُغلق هنا). bidi-js يجتاز BidiTest/BidiCharacterTest الرسميين.
//
// تصميم الغلاف (محفوظ عمداً — توافق مستهلكي BidiRun):
//  · splitRuns: مستويات getEmbeddingLevels → تجميع بزمامية (levels[i]&1) → runs
//    قصوى بذات الاتجاه، بترتيب منطقي وبدايات UTF-16 مطلقة (offset — S4-005).
//  · visualRuns: تركيب L2 كامل عبر getReorderedIndices — لا «عكس مصفوفة الـruns»
//    (يكافئه تماماً عند المستويات ≤2 فيبقى الـcorpus أخضر، ويصحح التداخل الأعمق
//    عبر العوازل). start يبقى مطلقاً في النص المنطقي.
//  · المرآة: لا نستدعي getReorderedString/getMirroredCharacter أبداً — HarfBuzz
//    يطبق Bidi Mirroring عند التشكيل (S4-0008: أي مرآة مسبقة = مرآة مزدوجة).
//
// قناع Astral (خللان في bidi-js 1.1.0 عولجا هنا — انظر ADR-0009):
//  1) يصنّف وحدات UTF-16 منفردة: الزوج الفضائي (الإيموجي) يسقط كـ L فيلتصق
//     بـ run لاتيني. القناع يستبدل الزوج ببديل BMP من نفس صنف UAX#9 الحقيقي
//     (getBidiCharTypeName يقرأ الزوج كاملاً via codePointAt) + NSM يرثه W1 —
//     فتشارك الحروف الفضائية في W/N/I كمواطنين صالحين. الفهرسة محفوظة 2→2.
//  2) محارف الضبط المهملة U+202A–U+202E (RLE/LRE/RLO/LRO/PDF) تُحيَّد إلى
//     ZWJ-like BN — زماميتها لا تعكس اتجاهها تحت RLO فتُنتج runs مضللة.
//     (العوازل U+2066–U+2069 تُحترم: bidi-js ينفذ قواعد X عليها فعلاً.)
//  3) المحارف الفضائية اليتيمة (نصف زوج بلا قرينة — مدخل تالف): تُقاد إلى
//     بديل ON فيُحلها UAX#9 كمحايد حتميً لا سقوطها في L الافتراضي لـ bidi-js
//     (التعقيم في validation.ts هو الحد الأول؛ هذا دفاع ثانٍ — توصية P07-A09).
//
// دلالات L1: نحل كل سطر ملفوف كفقرة مستقلة (getEmbeddingLevels يطبق L1.4 على
// نهاية الفقرة داخلياً) — ولا نستعمل نوافذ start>0 في getReorderSegments إطلاقاً
// (خلل L1.4 المعروف في bidi-js عند الإزاحات: كتابة فهرس مطلق في شريحة نسبية).
//
// W1: bidi-js ينفذها داخلياً؛ resolveW1Classes تبقى في @shared/domain/unicode
// لمستهلكاتها الاختبارية المباشرة. charClass/wrapWords أُحيلان للتقاعد (PHASE 07):
// لا مستهلك إنتاجي لهما (layout يمتلك tryWrap)، والتصنيف الحقيقي عبر charTypeName.
import bidiFactory from 'bidi-js';
import type { BidiCharTypeName } from 'bidi-js';
import type { BidiRun } from '@shared/typesetting/model';
export type { BidiRun };

/** المحلّل — مفرد على مستوى الوحدة (جداول الأصناف تُبنى كسولاً عند أول استخدام) */
const bidi = bidiFactory();

/** بدائل BMP من نفس صنف UAX#9 — للقناع فقط (الفهرسة 2→2 محفوظة) */
const STANDIN: Partial<Record<BidiCharTypeName, string>> = {
  ON: '\u00B7', // middle dot
  R: '\u05D0', // Hebrew alef
  EN: '0',
  AN: '\u0660', // صفر هندي
  AL: '\u0627', // ألف
  ET: '$',
  CS: ',',
  ES: '-',
  NSM: '\u0300', // combining grave
};

/** صنف UAX#9 الحقيقي لمحرف واحد (يفهم الأزواج الفضائية الكاملة) — pins الاختبار */
export function charTypeName(ch: string): BidiCharTypeName {
  return bidi.getBidiCharTypeName(ch);
}

/**
 * قناع Astral وضوابط التضمين المهملة — بديل بنفس الأطوال بالضبط (2→2، 1→1)
 * فتظل كل الفهارس متطابقة مع النص الأصلي ونقتطع نصوص الـruns من الأصل.
 * المسار السريع: سطر بلا محارف فضائية ولا 202A–202E يعود كما هو بلا نسخ.
 */
function maskAstral(line: string): string {
  if (!/[\uD800-\uDFFF\u202A-\u202E]/.test(line)) return line;
  let out = '';
  for (let i = 0; i < line.length; i++) {
    const c = line.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < line.length) {
      const c2 = line.charCodeAt(i + 1);
      if (c2 >= 0xdc00 && c2 <= 0xdfff) {
        const t = bidi.getBidiCharTypeName(line.slice(i, i + 2));
        const stand = STANDIN[t];
        // L (والأصناف غير المخططة): هوية — bidi-js يصنّف الزوج L بطبيعته
        out += stand == null || t === 'L' ? line.slice(i, i + 2) : stand + '\u0300';
        i++;
        continue;
      }
    }
    // RLE/LRE/RLO/LRO/PDF مهملة (UAX#9 X9): تُحيَّد إلى BN-like
    if (c >= 0x202a && c <= 0x202e) out += '\u200B'; // deprecated (X9) -> BN
    else if (c >= 0xd800 && c <= 0xdfff) out += '\u00B7'; // orphan surrogate -> deterministic ON
    else out += line[i]!;
  }
  return out;
}

/**
 * تقسيم سطر منطقي إلى runs قصوى ثابتة الاتجاه (ترتيب منطقي).
 * الحدود = انتقال زمامية المستوى (levels[i]&1) — أي تجزئة أدق من الاتجاه
 * (مثل EN داخل AN) تُدمج لأن المستهلك يقرأ dir فقط.
 * @param offset إزاحة بداية السطر (وحدات UTF-16) في النص المنطقي الكامل —
 *               الافتراضي 0؛ معها يكون BidiRun.start مطلقاً لا نسبياً (S4-005).
 */
export function splitRuns(line: string, base: 'rtl' | 'ltr' = 'rtl', offset = 0): BidiRun[] {
  if (line.length === 0) return [];
  const { levels } = bidi.getEmbeddingLevels(maskAstral(line), base);
  const runs: BidiRun[] = [];
  let s = 0; // بداية الـ run الجاري (وحدات UTF-16)
  for (let i = 1; i <= levels.length; i++) {
    if (i === levels.length || (levels[i]! & 1) !== (levels[s]! & 1)) {
      runs.push({ text: line.slice(s, i), dir: (levels[s]! & 1) === 1 ? 'rtl' : 'ltr', start: offset + s });
      s = i;
    }
  }
  return runs;
}

/**
 * إعادة الترتيب البصرية لسطر (UAX#9 L2 كامل عبر getReorderedIndices):
 * العرض من اليسار إلى اليمين. كل كتلة بصرية = مقطع متتالٍ أحادي الزمامية في
 * التبديل المنطقي؛ نصها يُقتطع من الأصل وstart يبقى مطلقاً منطقياً.
 * (لا نوافذ start>0 — انظر دلالات L1 أعلاه.)
 */
export function visualRuns(line: string, base: 'rtl' | 'ltr' = 'rtl', offset = 0): BidiRun[] {
  if (line.length === 0) return [];
  const m = maskAstral(line);
  const res = bidi.getEmbeddingLevels(m, base);
  const idx = bidi.getReorderedIndices(m, res);
  const out: BidiRun[] = [];
  let bs = 0; // بداية الكتلة البصرية الجارية في idx
  for (let k = 1; k <= idx.length; k++) {
    const cut =
      k === idx.length ||
      Math.abs(idx[k]! - idx[k - 1]!) !== 1 ||
      (res.levels[idx[k]!]! & 1) !== (res.levels[idx[k - 1]!]! & 1);
    if (cut) {
      const a = Math.min(idx[bs]!, idx[k - 1]!);
      const b = Math.max(idx[bs]!, idx[k - 1]!);
      out.push({ text: line.slice(a, b + 1), dir: (res.levels[a]! & 1) === 1 ? 'rtl' : 'ltr', start: offset + a });
      bs = k;
    }
  }
  return out;
}
