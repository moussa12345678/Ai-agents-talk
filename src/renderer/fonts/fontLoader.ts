// ═══════════════════════════════════════════════════════════════════════════
// src/renderer/fonts/fontLoader.ts — P17-R2 (FR-T4-014 «تكامل العرض» · قرار D5)
// ═══════════════════════════════════════════════════════════════════════════
// تسجيل الخطوط المضمّنة حيّاً في الرندرر عبر FontFace API — الواجهة تستهلك قناتي
// fonts:list / fonts:read (الجسر في preload.ts) ولا تلمس القرص إطلاقاً:
//   • listFonts()            — سرد العائلات (بالأعلام eager) عبر fontsList.
//   • ensureBundledFonts()   — العائلات المندفعة (eager: العربيتان ~1.1MiB)
//                              تُسجَّل فوراً عند الإقلاع؛ الكسولة لا تُحمَّل هنا.
//   • ensureFont(family)     — عند الطلب (كسول 'Noto Sans SC' 10.6MB) مع
//                              مذكرة نجاح/فشل + تحويل الطلبات المتزامنة إلى
//                              رحلة واحدة (خريطة وعود قيد التنفيذ).
//
// قرارات موثّقة:
//   • قرار D5 (لا استعارة أسماء): التسجيل تحت أسماء العائلات الحقيقية من السرد —
//     واجهة المستخدم حُيِّدت من الالتقاط (styles.css body) فالعائلة تخدم الكانفس.
//   • لا Blob URL: FontFace يقبل البايتات مباشرة (ArrayBuffer/Uint8Array) — لا
//     يُنشأ أي blob: للخطوط (بعكس صورة fx — قرار D1 هناك).
//   • حراسة jsdom: البيئة بلا FontFace/document.fonts تُعاد بنتيجة متدهورة
//     موثّقة بلا رمي (اختبارات ui تعمل في jsdom). غياب القناة في الموك (نمط
//     TextLayerEditable.tsx:310 مع textLayout) يسلك المسار نفسه.
//   • مسار التدهور البيئي (لا FontFace) لا يلوّث المذكرة: مذكرة الفشل تُختم
//     بعد محاولة قراءة فعلية (FONT_FAMILY_UNKNOWN/فشل تسجيل) لا لغياب قدرة —
//     البيئة قابلة للتغيير بين الاستدعاءات (زرع موك في الاختبارات).
// ═══════════════════════════════════════════════════════════════════════════
import { window as zenithWin, type ZenithApiP17 } from '@renderer/windowShim';
import type { FontsListEntry, FontsReadResult } from '@shared/contracts/ipc';

/** نتيجة تسجيل الدفعة المندفعة — failed يذكر العائلات التي لم تُسجَّل */
export interface BundledFontsResult {
  registered: string[];
  failed: string[];
}

// ── الحالة النمطية على مستوى الوحدة (مذكرة + تحويل المتزامنات) ───────────────
const registeredFamilies = new Set<string>();
const failedFamilies = new Set<string>();
const inFlight = new Map<string, Promise<boolean>>();

/** الوجه الحرسي — موك jsdom قد يفتقد الأعضاء (نمط TextLayerEditable.tsx:310) */
type FontsBridge = Partial<Pick<ZenithApiP17, 'fontsList' | 'fontsRead'>>;

const bridge = (): FontsBridge => (zenithWin.zenith as FontsBridge | undefined) ?? {};

/** قدرة التسجيل البيئي: FontFace + document.fonts متاحان؟ (jsdom: لا) */
function fontFaceAvailable(): boolean {
  return (
    typeof FontFace !== 'undefined' &&
    typeof document !== 'undefined' &&
    !!document.fonts &&
    typeof document.fonts.add === 'function'
  );
}

/** سرد الخطوط المضمّنة عبر قناة fonts:list — الاتحاد يُعاد كما هو للسائل */
export async function listFonts(): Promise<FontsListEntry[]> {
  const listFn = bridge().fontsList;
  if (typeof listFn !== 'function') return []; // لا قناة (موك/شجرة بلا جسر) — تدهور بلا رمي
  try {
    return await listFn();
  } catch {
    return []; // فشل القناة مصنَّف عند المُنتِج — هنا عرض استشاري فقط
  }
}

/**
 * تسجيل عائلة واحدة عند الطلب (المسار الكسول) — يعيد true ⇔ صارت مسجَّلة.
 * المتزامنات على العائلة نفسها تتشارك الرحلة الواحدة (خريطة inFlight)؛
 * النتيجة تُذكَّر (نجاحاً وفشلاً بعد محاولة قراءة فعلية) فلا إعادة تسجيل
 * ولا إعادة قراءة لعائلة حُسمت.
 */
export function ensureFont(family: string): Promise<boolean> {
  if (registeredFamilies.has(family)) return Promise.resolve(true);
  if (failedFamilies.has(family)) return Promise.resolve(false);
  const pending = inFlight.get(family);
  if (pending) return pending; // تحويل المتزامنات — رحلة واحدة
  const p = registerFamily(family).finally(() => {
    if (inFlight.get(family) === p) inFlight.delete(family);
  });
  inFlight.set(family, p);
  return p;
}

/** الرحلة الفعلية: قراءة البايتات عبر fonts:read ثم FontFace + document.fonts */
async function registerFamily(family: string): Promise<boolean> {
  const readFn = bridge().fontsRead;
  if (typeof readFn !== 'function') return false; // لا قناة — تدهور بلا رمي (بلا مذكرة: بيئة)
  if (!fontFaceAvailable()) return false; // jsdom — تدهور موثّق بلا رمي (بلا مذكرة: بيئة)
  let res: FontsReadResult;
  try {
    res = await readFn(family);
  } catch {
    failedFamilies.add(family); // فشل النقل يُذكر — لا يعاد المحاولة صامتاً
    return false;
  }
  if (!res || !res.ok) {
    failedFamilies.add(family); // FONT_FAMILY_UNKNOWN مصنَّف من القناة
    return false;
  }
  try {
    // القرار: البايتات مباشرة إلى FontFace — لا blob URL للخطوط إطلاقاً.
    // (تخصيص BufferSource — النوع المشترك Uint8Array<ArrayBufferLike> أوسع من نافذة DOM)
    const face = new FontFace(family, res.bytes as BufferSource);
    document.fonts.add(face);
    await face.load();
    registeredFamilies.add(family);
    return true;
  } catch {
    failedFamilies.add(family); // فشل parse/load — مذكرة فشل
    return false;
  }
}

/**
 * تسجيل الدفعة المندفعة (eager) عند الإقلاع — العائلات الكسولة تُتجاهل هنا
 * حصراً (قرار D5: SC 10.6MB لا يُحمّل إلا عبر ensureFont عند الطلب).
 * التدهور الموثّق (لا قناة / لا FontFace): { registered: [], failed: [eager…] }
 * أو { [], [] } إن تعذّر السرد — بلا رمي أبداً (المستدعي fire-and-forget).
 */
export async function ensureBundledFonts(): Promise<BundledFontsResult> {
  const entries = await listFonts();
  if (entries.length === 0) return { registered: [], failed: [] };
  const eager = entries.filter((e) => e && e.eager === true).map((e) => e.family);
  if (!fontFaceAvailable()) {
    // jsdom/بيئة بلا FontFace — العائلات المندفعة تُعلَن فاشلة التسجيل في هذه
    // البيئة (نتيجة متدهورة موثّقة، لا استثناء) — القناة نفسها سليمة.
    return { registered: [], failed: eager };
  }
  const registered: string[] = [];
  const failed: string[] = [];
  for (const family of eager) {
    // ensureFont لا تفتقد القناة هنا — بقايا الحرس دفاع فقط
    if (await ensureFont(family)) registered.push(family);
    else failed.push(family);
  }
  return { registered, failed };
}
