// القارئ المحتوى الواحد لكل قراءة AI-bound — STAGE 06 · PHASE 02 (FR-T6-005 · L14 · S5-002 · D9-ب)
// ============================================================================
// نص القانون (docs/stage-06/requirements-freeze.md §2/L14): «كل قراءة AI-bound عبر
// readImageRefContained واحد (isPathInside+realpath+bytes)؛ المهايئ يستقبل bytes فقط
// (PATH_FORBIDDEN عند استلام مسار)؛ حارس grep معماري يمنع عودة `image: { path`
// في runtime/agent».
//
// السابقة الحاكمة: readContained الخاص في cleaningInpaint.ts (المرحلة 5 — القانون 6/7)
// بنفس رسائل الرفض الثلاث حرفياً (اختبارات المنسّق المحكية تعتمد البادئات). هذا التوحيد
// يطبّق «القارئ الواحد» ويضيف تطبيع المسار النسبي قبل الفحص والقراءة معاً (مرآة R-ANCHOR
// — textRemoval.ts:908) ليسدّ انزياح CWD/الجذر النظري في القراءة القديمة.
//
// ملاحظة اتجاه معماري: هذه الوحدة تسكن عائلة ai/ وتستورد من security/containment —
// الاتجاه الوحيد القائم في الشجرة (security/ نقية متزامنة لا تعرف AiError ولا fs-async).
//
// حدود موثقة (تحكيم موجة تدقيق الفازة 02 — V02-2):
// - عدم تماثل مقصود مع بوابات المهايئات: هنا data تتفوق والمسار يُعالج (هذه نقطة
//   التصريح الوحيدة للمسار)؛ عند المهايئ المسار مرفوض دائماً حتى مع data (PATH_FORBIDDEN)
//   — فالحدّان مختلفان بالوظيفة: قارئ مُصرَّح له، ومهايئ لا يثق بأحد.
// - الرمز المكسور ( symlink يشير لهدف غائب): أقرب سلف موجود يُحل معجمياً ⇒ يهبط
//   FILE_READ_FAILED لا EGRESS_CONTAINMENT — كلاهما رفض بصفر قراءة خارجية.
// - نافذة check-then-read (موروثة من سابقة المرحلة 5): isPathInside عند T ثم readFile
//   عند T+ε — استبدال symlink في النافذة يتطلّب عملية محلية متسابقة بنفس المستخدم؛
//   O_NOFOLLOW غير محمول على Windows (الأولوية المطلقة للمشروع) فتُركت موثقة لا معالجة.
// - لا طبقة بصمة ثانية هنا (sha256==pages.hash): عائلة التنظيف تمتلكها في R-ANCHOR؛
//   مسار AI يحتوي الحصر بالاحتواء وحده — صيغة اختبار القبول نفسها («بنفس sha ⇒
//   الاحتواء هو الحارس») تجعلها البقايا الموثقة للمرحلة الحالية.
// ============================================================================
import { readFile } from 'node:fs/promises';
import { extname, isAbsolute, join } from 'node:path';
import type { ImageRef } from '@shared/contracts/ai';
import { isPathInside } from '../security/containment';
import { AiError } from './errors';

/** mimeType من الامتداد عند القراءة من مسار (V02-6/م5) — الاحتياط png كالسابقة */
const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

/**
 * قراءة محتواة لمرجع صورة AI-bound: data تُمرر كما هي (لا قراءة قرص)؛ المسار
 * يُطبَّع أولاً (المطلق كما هو، والنسبي ضد جذر المشروع — مرآة R-ANCHOR) ثم يُفحص
 * isPathInside (يحل symlinks عبر realpath بأي عمق — PL3-177/PL3-067) قبل القراءة.
 * كل رفض يقع قبل البوابة: صفر شبكة، صفر صفوف استخدام، صفر دفتر.
 * (حتى السلسلة الفارغة '' تُعامل محاولة مسار — توحيد الاتجاه مع بوابات المهايئات V02-1/م8.)
 */
export async function readImageRefContained(
  projectRoot: string,
  ref: ImageRef,
): Promise<{ data: Uint8Array; mimeType: string }> {
  if (ref.data) {
    // بلا مسار لا امتداد يُشتق — الافتراض الموروث من السابقة (لا شمّ محتوى هنا)
    return { data: ref.data, mimeType: ref.mimeType ?? 'image/png' };
  }
  if (ref.path == null) {
    throw new AiError('AI_PROVIDER_ERROR', 'BYTES_OR_PATH_REQUIRED:لا data ولا مسار — عقد الصورة/القناع مكسور', false);
  }
  // مرآة R-ANCHOR: تطبيع النسبي ضد الجذر قبل الفحص والقراءة معاً — لا انزياح CWD
  const resolved = isAbsolute(ref.path) ? ref.path : join(projectRoot, ref.path);
  if (!isPathInside(projectRoot, resolved)) {
    throw new AiError('AI_PROVIDER_ERROR', 'EGRESS_CONTAINMENT:المسار خارج جذر المشروع', false);
  }
  try {
    const data = new Uint8Array(await readFile(resolved));
    const mimeType = ref.mimeType ?? MIME_BY_EXT[extname(resolved).toLowerCase()] ?? 'image/png';
    return { data, mimeType };
  } catch (e) {
    throw new AiError('AI_PROVIDER_ERROR', `FILE_READ_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false);
  }
}
