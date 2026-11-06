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
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ShapingService } from './shaping';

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
}
