// FontRegistry — سجل الخطوط: عائلة ← ملف، الاكتشاف، والمحاور — STAGE 04 · PHASE 10
// (إغلاق نصف S4-003: حل fontFamily من طرف إلى طرف · ADR-0012)
//
// التصميم (لوحة P10-A01 المُسبَّرة):
//  · العائلات المعروفة من جداول أسماء الخطوط نفسها (face.getName id=1) — تمَّ سبرها:
//      NotoNaskhArabic-VF.ttf → "Noto Naskh Arabic"
//      NotoSansArabic-VF.ttf  → "Noto Sans Arabic"
//    و«Noto Naskh Arabic» يطابق DEFAULT_TEXT_STYLE.fontFamily حرفياً.
//  · الحل الصارم (resolve) يرمي FONT_FAMILY_UNKNOWN — لحدود الكتابة (apply-font، منتقي
//    الواجهة لاحقاً). والحل الرحيم (resolveOrDefault) يقع على الافتراضي مع تحذير
//    صريح — لحدود العرض (صفوف قواعد بيانات قديمة بعائلات غير مشحونة: تُنضَّد لكن
//    كل إحلال يُعلَن لا يُسكت).
//  · المحاور من face.getAxisInfos (على Face لا Font — تحقق P08-A01/P09-A01).
//  · التسجيل عمليةَ main فقط؛ الواجهة تتلقى القوائم عبر IPC (PHASE 16/18).
import { readdirSync, existsSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ShapingService } from './shaping';
// P17-R1 (قرار D5): عقود قناتي fonts:list/fonts:read — استيراد نوعي فقط
// (نمط computeTextLayout.ts:29 — العقود المشتركة مصدر أشكال القنوات).
import type { FontsListEntry, FontsReadResult } from '@shared/contracts/ipc';

/** محور خط متغير (وحدات المحور) */
export interface VariableAxisInfo {
  tag: string;
  min: number;
  default: number;
  max: number;
}

/** خط مُسرَد — للمستقبل (واجهة PHASE 16/18) وللاختبار الآن */
export interface FontSummary {
  family: string;
  file: string;
  postscriptName?: string;
  source: 'bundled' | 'user';
  variableAxes?: VariableAxisInfo[];
}

/** ناتج حل عائلة */
export interface FontResolution {
  path: string;
  canonicalFamily: string;
}

/** العائلات المعروفة (مسبورة من جداول الأسماء) — الملف بجوار المشروع في resources/fonts */
const KNOWN_FAMILIES: Record<string, string> = {
  'Noto Naskh Arabic': 'NotoNaskhArabic-VF.ttf',
  'Noto Sans Arabic': 'NotoSansArabic-VF.ttf',
  // P15 (C01-1 · B07 §التوصية · ADR-0017): خط CJK المضمّن — هان/كانا (أساسية+
  // موسّعة) صفر توفو في 53 محرفاً مقيساً؛ الهانغول خارج تغطيته (توفو معلن —
  // قرار KR مؤجل). أول كسر لقيد «صفر أسطر» في ADR-0016 — الشهادة تُعاد إنتاجها
  // في ADR-0017 (نمط ADR-0016-CP1: الترخيص يهبط مع أول خرق معلَن في CP2).
  'Noto Sans SC': 'NotoSansSC-Regular.ttf',
};

/** العائلات المندفعة (eager) — العائلتان العربيتين حصراً (P17-R1 · قرار D5):
 *  Naskh 307,592B + SansArabic 844,676B (≈1.1MiB معاً) تُسجَّل فوراً في
 *  الرندرر عند الإقلاع — بينما SC (10,595,936B ≈ 10.6MB) كسول: قراءة عند
 *  الطلب عبر fonts:read فقط (read-on-demand — لا تحميل للذائة بلا مستدعٍ). */
export const EAGER_FAMILIES: readonly string[] = ['Noto Naskh Arabic', 'Noto Sans Arabic'];

/** مطابقة مطبَّعة: قص + توحيد حالة/فراغات */
function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

const NORMALIZED_INDEX: Map<string, string> = new Map(
  Object.entries(KNOWN_FAMILIES).map(([family, file]) => [normalize(family), file] as const),
);

/** فهرس معكوس: ملف ← عائلة (لسرد الخطوط من القرص) */
const FILE_TO_FAMILY: Map<string, string> = new Map(
  Object.entries(KNOWN_FAMILIES).map(([family, file]) => [file, family] as const),
);

export class FontRegistry {
  private readonly files: string[] = [];

  private constructor(
    private readonly fontsDir: string,
    /** العائلة الافتراضية — تُستخدم عند الحل الرحيم وكخط الشكل الاحتياطي للخدمة */
    readonly defaultFamily: string = 'Noto Naskh Arabic',
  ) {
    // اكتشاف ما على القرص (asar-آمن: Electron يرقّع fs)
    if (existsSync(fontsDir)) {
      this.files = readdirSync(fontsDir).filter((f) => /\.(ttf|otf)$/i.test(f)).sort();
    }
  }

  static create(fontsDir: string): FontRegistry {
    return new FontRegistry(fontsDir);
  }

  defaultFontPath(): string {
    return join(this.fontsDir, KNOWN_FAMILIES[this.defaultFamily] ?? 'NotoNaskhArabic-VF.ttf');
  }

  /** حل صارم — حدود الكتابة: العائلة المجهولة خطأ معلَن لا تخمين */
  resolve(family: string): FontResolution {
    const file = KNOWN_FAMILIES[family] ?? NORMALIZED_INDEX.get(normalize(family));
    if (!file || !this.files.includes(file)) {
      throw new Error(
        `FONT_FAMILY_UNKNOWN:${family} (المتاح: ${[...new Set(this.files.map((f) => KNOWN_FAMILIES[f] ?? f))].join('، ')})`,
      );
    }
    return { path: join(this.fontsDir, file), canonicalFamily: family };
  }

  /** حل رحيم — حدود العرض: يقع على الافتراضي مع تحذير صريح (إحلال معلَن لا صامت) */
  resolveOrDefault(family: string): FontResolution & { warning: string | null } {
    try {
      return { ...this.resolve(family), warning: null };
    } catch {
      const fallback = this.defaultFamily;
      return {
        path: this.defaultFontPath(),
        canonicalFamily: fallback,
        warning: `FONT_FAMILY_UNKNOWN:${family}→${fallback}`,
      };
    }
  }

  has(family: string): boolean {
    try {
      this.resolve(family);
      return true;
    } catch {
      return false;
    }
  }

  /** الإملاء المعياري للعائلة (لكتابة موحدة في قواعد البيانات) */
  canonicalize(family: string): string | null {
    const file = KNOWN_FAMILIES[family] ?? NORMALIZED_INDEX.get(normalize(family));
    if (!file || !this.files.includes(file)) return null;
    return Object.entries(KNOWN_FAMILIES).find(([, f]) => f === file)?.[0] ?? family;
  }

  /** سرد الخطوط مع محاورها — يستهلك ShapingService لقراءة جداول الأسماء/المحاور
   *  عبر كاش الأوجه نفسه (لا نسخ Face إضافية في كومة WASM). */
  async listFonts(shaper?: ShapingService): Promise<FontSummary[]> {
    const out: FontSummary[] = [];
    for (const file of this.files) {
      const family = FILE_TO_FAMILY.get(file);
      const summary: FontSummary = {
        family: family ?? file.replace(/\.(ttf|otf)$/i, ''),
        file: join(this.fontsDir, file),
        source: 'bundled',
      };
      if (shaper && family) {
        try {
          const { face } = await shaper.font(summary.file);
          const ps = face.getName?.(6, 'en');
          if (typeof ps === 'string' && ps.length > 0) summary.postscriptName = ps;
          const axes = face.getAxisInfos?.() as Record<string, { tag: unknown; min: number; default: number; max: number }> | undefined;
          if (axes && typeof axes === 'object') {
            summary.variableAxes = Object.values(axes)
              .map((a) => ({ tag: String(a.tag), min: a.min, default: a.default, max: a.max }))
              .sort((a, b) => a.tag.localeCompare(b.tag));
          }
        } catch {
          /* خط غير قابل للسبر — يُسرَد بالاسم فقط */
        }
      }
      out.push(summary);
    }
    return out;
  }

  /** نطاقات محاور خط (للتثبيت المسبق للقيم — P10-A04) */
  async fontAxes(fontPath: string, shaper: ShapingService): Promise<VariableAxisInfo[]> {
    const { face } = await shaper.font(fontPath);
    const axes = face.getAxisInfos?.() as Record<string, { tag: unknown; min: number; default: number; max: number }> | undefined;
    if (!axes || typeof axes !== 'object') return [];
    return Object.values(axes)
      .map((a) => ({ tag: String(a.tag), min: a.min, default: a.default, max: a.max }))
      .sort((a, b) => a.tag.localeCompare(b.tag));
  }

  // ─── P17-R1 (قرار D5 — قناتا fonts:list / fonts:read): سرد متزامن + قراءة عند الطلب ───

  /** سرد المضمّنة لقناة fonts:list (P17-R1): من KNOWN_FAMILIES مع الحجم من
   *  fs.statSync وeager من EAGER_FAMILIES. file هو اسم الملف الأساس (لا مسار
   *  مطلق — لا تسريب للرندرر). المحاور لا تُسبَر هنا حتماً: المسار متزامن بلا
   *  WASM، والسبر الحقيقي مسار listFonts(shaper) القائم (لا يُمسّ — سلوكه
   *  مقيّس في font-registry.test.ts). المستخدم الحقيقي: قائمة الخطوط في الرندرر. */
  list(): FontsListEntry[] {
    const out: FontsListEntry[] = [];
    for (const [family, file] of Object.entries(KNOWN_FAMILIES)) {
      if (!this.files.includes(file)) continue; // مسجّل بلا ملف — لا يُسرَد (نمط resolve الصارم)
      let bytes = 0;
      try {
        bytes = statSync(join(this.fontsDir, file)).size;
      } catch {
        /* غائب لحظة السرد ⇒ 0 — سرد متزامن لا يقذف (NFR-T4-004) */
      }
      out.push({ family, file, source: 'bundled', bytes, eager: EAGER_FAMILIES.includes(family) });
    }
    return out;
  }

  /** قراءة بايتات خط عبر fonts:read (P17-R1): الحل عبر الفهرس المعروف حصراً —
   *  العائلة ← ملف من KNOWN_FAMILIES/الفهرس المطبَّع، فلا مسار من المستخدم
   *  يعبر أصلاً (لا عبور مسارات بنيوياً). الفشل مصنّف بصوت لا تخمين (نمط
   *  resolve الصارم) — code الوحيد في العقد FONT_FAMILY_UNKNOWN يغطي حافة
   *  «كان مسروداً فغاب» برسالة تشرح السبب الحقيقي. bytes هي Uint8Array
   *  نظرة (view) فوق بايتات القرص (لا نسخة ثانية في الذاكرة). */
  readByFamily(family: string): FontsReadResult {
    const file = KNOWN_FAMILIES[family] ?? NORMALIZED_INDEX.get(normalize(family));
    if (!file || !this.files.includes(file)) {
      return {
        ok: false,
        code: 'FONT_FAMILY_UNKNOWN',
        family: String(family),
        message: `FONT_FAMILY_UNKNOWN:${String(family)} (المتاح: ${[...new Set(this.files.map((f) => KNOWN_FAMILIES[f] ?? f))].join('، ')})`,
      };
    }
    try {
      const buf = readFileSync(join(this.fontsDir, file));
      return {
        ok: true,
        family: Object.entries(KNOWN_FAMILIES).find(([, f]) => f === file)?.[0] ?? String(family),
        file,
        source: 'bundled',
        bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
      };
    } catch (err) {
      return {
        ok: false,
        code: 'FONT_FAMILY_UNKNOWN',
        family: String(family),
        message: `FONT_READ_FAILED:${String((err as Error)?.message ?? err)}`,
      };
    }
  }
}
