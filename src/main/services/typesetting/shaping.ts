// ShapingService — محرك التشكيل عبر harfbuzzjs (HarfBuzz WASM) — ADR-0006
// تقسيم النص إلى runs سكربت/اتجاه قبل التشكيل (نمط Koharu shape.rs المؤكد بالتدقيق).
// ملاحظة تقنية: harfbuzzjs v1+ هو ESM مع TLA — لذلك نستورد ديناميكياً خارج تجميع esbuild.
// STAGE 04 · PHASE 05: الأنواع ShapedGlyph/ShapedRun انتقلت إلى النموذج الموحد
// (src/shared/typesetting/model.ts) وأعيد تصديرها هنا حفظاً لمواقع الاستيراد.
// عناقيد الغليف هنا نسبية لنص الـ run (كما يعيدها HarfBuzz) — المطلق يحسبه التخطيط
// (absCluster = BidiRun.start + cluster) — فصل طبقات لا يُطوى (NFR-T4-002).

import type { ShapedGlyph, ShapedRun } from '@shared/typesetting/model';
import type { FontMetrics } from '@shared/typesetting/model';

export type { ShapedGlyph, ShapedRun };

/** دعم ميزات OpenType في خط (وسوم GSUB/GPOS، مُزالة التكرار) — PHASE 09 (FR-T4-005) */
export interface FontFeatureSupport {
  gsub: string[];
  gpos: string[];
}

/** مواصفة الميزات للتشكيل: وسوم ← قيم (0=إيقاف، 1=تشغيل، n=فهرس بديل) — ADR-0011.
 *  الغائب/الفارغ = الميزات الافتراضية الكاملة (سلوك ما قبل PHASE 09 بالضبط). */
export type ShapeFeatureSpec = Record<string, number> | Array<{ tag: string; value?: number }>;

/** مواصفة محاور الخط المتغير: وسم ← قيمة (PHASE 10 — NEW-03-06/ADR-0012).
 *  تطبَّق بـ set→shape→reset داخل try/finally: setVariations حالة مشتركة على كائن
 *  الخط (فئة خطر S4-016) — نضمن العودة للإعدادات الافتراضية بعد كل نداء مهما حدث. */
export type ShapeVariationSpec = Record<string, number>;

/** تقرير التغطية الأولي (تنبؤ — الحقيقة الأرضية كشف gid-0 بعد التشكيل) — PHASE 10 */
export interface CoverageReport {
  covered: boolean;
  missingCodepoints: number[];
}

// ─── P21 (ADR-0023 · ADR-0016 §21): glyph-cache:v1 — كاش مسارات الغليفات ───
// العقد حرفياً من ADR-0016: «كاش glyphPath بعقد glyph-cache:v1 (FIFO 4096 ·
// نمط insc:v1) مع إعادة قفل SHA-1 والكاش مفعّلاً». الشفافية عقد لا خيار:
// نفس المفتاح ⇒ نفس المخرج بالبت — قفل K6 (SHA-1 6e791344 · l2-effects-render)
// وبصمات SVG الذهبية الـ16 (visual-regression) يصمدان بالكاش المفعّل، وهو
// البرهان القاطع أن الكاش لا يزيح مخرجاً واحداً (لا رفع ENGINE_VERSION —
// معيار ADR-0017/0018: الرفع ⇔ انزياح مخرجات تحت مفتاح قائم).
/** إصدار كاش مسارات الغليفات (نمط INSCRIBED_CACHE_VERSION — bump يُبدّد المفاتيح). */
export const GLYPH_CACHE_VERSION = 'glyph-cache:v1';
/** سقف الكاش — عقد ADR-0016 §21 حرفياً: FIFO 4096. */
export const GLYPH_CACHE_MAX_ENTRIES = 4096;

// استيراد ديناميكي محمي ثنائي البيئة:
// - في Vitest/ESM: dynamic import مباشر (تعرفه vite وتحوّله)
// - في حزمة Electron (CJS عبر esbuild): يعرّف بناء البناء globalThis.__zenithDynamicImport
//   لينفّذ استيراد native حقيقي (harfbuzzjs v1+ هو ESM مع TLA لا يصلح لـ require)
const dynamicImport: (m: string) => Promise<any> =
  (globalThis as any).__zenithDynamicImport ?? ((m: string) => import(m));

export class ShapingService {
  private hb: any = null;
  private fonts = new Map<string, { face: any; font: any; upem: number; metrics: FontMetrics }>();
  // P23/PL3-176: hb.Buffer بلا destroy في harfbuzzjs 1.6.4 — كل «new» سرب ~4.3KB
  // في كومة WASM بلا استرداد (autofit يضاعفها: ~320 تشكيل/تنضيد ≈ 1.4MB لكل ضغطة).
  // الحل المُتحقق منه: مخزن واحد يعاد استخدامه مع reset() قبل كل استخدام = RSS مسطح.
  // الأمان: getGlyphInfos/getGlyphPositions تنسخ إلى كائنات JS جديدة (ليست views على
  // ذاكرة WASM) فلا تلوث متبادل؛ وقسم استخدام المخزن متزامن بالكامل بعد await الخط.
  private buffer: any = null;
  /** عدادات مرئية للاختبار — بلا أثر إنتاجي */
  readonly bufferStats = { allocations: 0, reuses: 0 };

  // P21/ADR-0023: كاش مسارات الغليفات — FIFO 4096 (نمط insc:v1). المفتاح
  // (fontPath, gid, sizePx) يحدد المخرج حصراً: glyphToPath دالة نقية في
  // الثلاثة عند تعيين المقياس صراحة — والمقياس يُضبط قبل كل استخراج. الكاش
  // داخل العملية حصراً (لا يعبر ترقية ولا مثيل — عهدة عزل المثيلات نفسها
  // المبرهنة في حتمية P15). غياب sizePx يتخطى الكاش إجمالاً: المسار الحالي
  // يتبع المقياس المتبقي لكائن الخط (حالة مُتبقّية لا مفتاح لها) — بلا تحويل
  // للسلوك القائم بايتاً.
  private glyphPathCache = new Map<string, string>();
  /** عرض القراءة فقط للكاش (نمط inscribedCache — العرض الرسمي للاختبارات). */
  readonly glyphCache: ReadonlyMap<string, string> = this.glyphPathCache;
  /** عدادات مرئية للاختبار — بلا أثر إنتاجي (نمط bufferStats). */
  readonly glyphCacheStats = { hits: 0, misses: 0, evictions: 0 };

  /** إخلاء كاش الغليفات (لاختبارات الحتمية والعزل — نمط clearInscribedCache). */
  clearGlyphCache(): void {
    this.glyphPathCache.clear();
  }

  private acquireBuffer(): any {
    if (this.buffer) {
      try {
        this.buffer.reset();
      } catch {
        this.buffer.clearContents?.(); // إصدارات أقدم
      }
      this.bufferStats.reuses++;
      return this.buffer;
    }
    this.buffer = new this.hb.Buffer();
    this.bufferStats.allocations++;
    return this.buffer;
  }

  private constructor(private readonly fallbackFontPath: string) {}

  static async create(fallbackFontPath: string): Promise<ShapingService> {
    const svc = new ShapingService(fallbackFontPath);
    await svc.ensure();
    await svc.font(svc.fallbackFontPath);
    return svc;
  }

  async ensure(): Promise<void> {
    if (this.hb) return;
    this.hb = await dynamicImport('harfbuzzjs');
  }

  /** يفتح خطاً (مع كاش) — مسار ملف ttf.
   *  PHASE 08: تُلتقط مقاييس hhea مرة واحدة هنا — مباشرة بعد إنشاء الخط وقبل أي
   *  setScale لاحق (hExtents يتبع المقياس الجاري: قيمنا هنا بوحدات الخط عند upem
   *  لأن المقياس الافتراضي عند الإنشاء = upem — تحقق عملي P08-A01). أي فشل يعطي
   *  مقياساً محايداً معلناً لا قيمة مزيّفة صامتة. */
  async font(path: string): Promise<{ face: any; font: any; upem: number; metrics: FontMetrics }> {
    await this.ensure();
    let f = this.fonts.get(path);
    if (!f) {
      const { readFileSync } = await import('node:fs');
      const data = readFileSync(path);
      const blob = new this.hb.Blob(new Uint8Array(data));
      const face = new this.hb.Face(blob);
      const font = new this.hb.Font(face);
      const upem = face.upem || 1000;
      let metrics: FontMetrics;
      try {
        const ext = font.hExtents() as { ascender?: number; descender?: number; lineGap?: number };
        metrics = {
          upem,
          ascender: Number(ext?.ascender ?? 0) || Math.round(0.8 * upem),
          descender: Number(ext?.descender ?? 0) || -Math.round(0.25 * upem),
          lineGap: Number(ext?.lineGap ?? 0),
        };
      } catch {
        // خط بلا hhea قابل للقراءة — مقياس محايد معلن (لا «تايبوغرافيا مزيّفة»)
        metrics = { upem, ascender: Math.round(0.8 * upem), descender: -Math.round(0.25 * upem), lineGap: 0 };
      }
      f = { face, font, upem, metrics };
      this.fonts.set(path, f);
    }
    return f;
  }

  /** مقاييس الخط (hhea، بوحدات الخط عند upem) — STAGE 04 · PHASE 08 (إغلاق نصف S4-013).
   *  الاستهلاك المرجعي: firstBaselineOffset(model.ts) يحوّلها إلى إزاحة خط أساس بالبكسل. */
  async fontMetrics(fontPath?: string): Promise<FontMetrics> {
    const f = await this.font(fontPath ?? this.fallbackFontPath);
    return f.metrics;
  }

  /** ميزات OpenType المدعومة في الخط (GSUB/GPOS) — STAGE 04 · PHASE 09 (FR-T4-005).
   *  الاستعلام عبر face.getTableFeatureTags (على Face لا Font — تحقق P08-A01/P09-A01)؛
   *  الوسوم تتكرر بمقدار سجلات script/language فتُزال التكرارات. خط بلا جداول
   *  مقروءة يعيد {[],[]} معلنة لا قيمة مزيّفة. */
  async fontFeatures(fontPath?: string): Promise<FontFeatureSupport> {
    const { face } = await this.font(fontPath ?? this.fallbackFontPath);
    try {
      const gsub = [...new Set((face.getTableFeatureTags('GSUB') ?? []) as string[])];
      const gpos = [...new Set((face.getTableFeatureTags('GPOS') ?? []) as string[])];
      return { gsub, gpos };
    } catch {
      return { gsub: [], gpos: [] };
    }
  }

  /** هل يدعم الخط ميزةً ما؟ (table غائب = البحث في الجدولين) — PHASE 09 */
  async hasFeature(tag: string, table?: 'GSUB' | 'GPOS', fontPath?: string): Promise<boolean> {
    const f = await this.fontFeatures(fontPath);
    if (table === 'GSUB') return f.gsub.includes(tag);
    if (table === 'GPOS') return f.gpos.includes(tag);
    return f.gsub.includes(tag) || f.gpos.includes(tag);
  }

  /**
   * تشكيل نص واحد الاتجاه. HarfBuzz يعيد glyphs بالترتيب البصري (يسار→يمين) للاتجاهين.
   * scale = حجم الخط بالبكسل → التقدمات (advances) بالبكسل مباشرة (تمت معايرته عملياً).
   * PHASE 09: features يتحكم في ميزات OpenType أثناء التشكيل (kern/mark/mkmk/rlig/…).
   */
  async shape(
    text: string,
    opts: {
      sizePx: number;
      fontPath?: string;
      direction?: 'rtl' | 'ltr';
      features?: ShapeFeatureSpec;
      variations?: ShapeVariationSpec;
    },
  ): Promise<ShapedRun> {
    const { font } = await this.font(opts.fontPath ?? this.fallbackFontPath);
    font.setScale(opts.sizePx, opts.sizePx);
    // P23/PL3-176: مخزن معاد استخدامه بدل new hb.Buffer لكل نداء — see acquireBuffer
    const buf = this.acquireBuffer();
    buf.addText(text);
    // أولاً التخمين (يعطي السكربت/اللغة)، ثم فرض الاتجاه صراحة — مراجعة R4:
    // حقل direction غير موجود في harfbuzzjs v1.6 (كان يصير expando صامتاً)
    // والواجهة الصحيحة setDirection — بدونه تنعكس الأرقام الهندية المتعددة (٣٤→٤٣).
    buf.guessSegmentProperties();
    try {
      if (opts.direction) {
        buf.setDirection(opts.direction === 'rtl' ? this.hb.Direction.RTL : this.hb.Direction.LTR);
      }
    } catch {
      /* إصدارات أقدم بلا setDirection — يبقى التخمين */
    }
    // PHASE 09 (FR-T4-005): تحويل المواصفة إلى hb.Feature[] — تحكم حقيقي يصل إلى
    // HarfBuzz (harfbuzzjs يقبل hb.Feature فقط؛ الكائنات العادية ترمي — تحقق P09-A01).
    // الغائب/الفارغ = undefined = الميزات الافتراضية الكاملة (سلوك اليوم بالضبط —
    // حارس عدم الانحدار في feature-control.test.ts يثبت التطابق بالبايت).
    let hbFeatures: unknown[] | undefined;
    if (opts.features != null) {
      const entries: Array<[string, number]> = Array.isArray(opts.features)
        ? opts.features.map((f) => [f.tag, f.value ?? 1])
        : Object.entries(opts.features);
      // تحقق الوسم هنا لا في harfbuzzjs: hb_tag يقتطع >4 محارف ويقنّع غير ASCII
      // صامتاً (تحقق P09-A09 D4) — نرمي بوضوح بدل no-op كاذب (لا تايبوغرافيا مزيّفة).
      for (const [tag] of entries) {
        if (!/^[A-Za-z0-9 ]{1,4}$/.test(tag)) {
          throw new Error(`shape(): وسم ميزة OpenType غير صالح: ${JSON.stringify(tag)}`);
        }
      }
      hbFeatures = entries.map(([tag, value]) => new this.hb.Feature(tag, value));
      if (hbFeatures.length === 0) hbFeatures = undefined;
    }
    // PHASE 10 (NEW-03-06/ADR-0012): محاور الخط المتغير — set→shape→reset داخل
    // try/finally. setVariations حالة مشتركة على كائن الخط (فئة S4-016): بدون
    // الإعادة الضامة كان وزن 700 لكتلةٍ يسرب لكل نداء لاحق (تحقك P10-A04: تسرب
    // مؤكد بالمسبار). setVariations([]) = إعادة موثوقة للإعدادات الافتراضية.
    const hadVariations = opts.variations != null && Object.keys(opts.variations).length > 0;
    const hbVariations =
      hadVariations && opts.variations != null
        ? Object.entries(opts.variations).map(([tag, value]) => new this.hb.Variation(tag, value))
        : null;
    if (hbVariations) font.setVariations(hbVariations);
    try {
      this.hb.shape(font, buf, hbFeatures);
    } finally {
      if (hbVariations) {
        try {
          font.setVariations([]);
        } catch {
          /* خط بلا دعم محاور — لا شيء لإعادته */
        }
      }
    }
    const infos = buf.getGlyphInfos() as any[];
    const poss = buf.getGlyphPositions() as any[];
    const glyphs: ShapedGlyph[] = infos.map((gi, i) => ({
      gid: gi.codepoint,
      cluster: gi.cluster,
      xAdvance: poss[i]?.xAdvance ?? 0,
      xOffset: poss[i]?.xOffset ?? 0,
      yOffset: poss[i]?.yOffset ?? 0,
    }));
    // نبلّغ الاتجاه المطلوب بصدق (لا قارئ getter موثوق بعد التشكيل)
    const direction: 'rtl' | 'ltr' = opts.direction ?? 'rtl';
    const width = glyphs.reduce((s, g) => s + g.xAdvance, 0);
    // PHASE 10 (S4-003/S4-004): نعلن مسار الخط المستخدم — يميّز العرض مسارات
    // الغليفات عند السلسلة الاحتياطية (glyphPath لكل غليف بالخط الصحيح).
    const usedPath = opts.fontPath ?? this.fallbackFontPath;
    return { glyphs, width, direction, text, fontPath: usedPath };
  }

  /** التغطية الأولية (تنبؤ nominalGlyph — PHASE 10، S4-004): كشف الفجوات قبل
   *  التشكيل لاختيار خط بديل. الحقيقة الأرضية تظل كشف gid-0 بعد التشكيل —
   *  هذا للأدوار الاستباقية فقط (تقدير التغطية بلا تشكيل: 0.11µs/محرف).
   *  المحارف تُقرأ codePointAt على النص الكامل (واعية بالأزواج الفضائية)؛
   *  المحرف 0 مستثنى (cp-0 مرسوم دائماً — فخ توثيق P10-A02). */
  async coverage(text: string, fontPath?: string): Promise<CoverageReport> {
    const { font } = await this.font(fontPath ?? this.fallbackFontPath);
    const missing = new Set<number>();
    for (let i = 0; i < text.length; ) {
      const cp = text.codePointAt(i)!;
      const step = cp > 0xffff ? 2 : 1;
      if (cp !== 0 && font.nominalGlyph(cp) === undefined) missing.add(cp);
      i += step;
    }
    return { covered: missing.size === 0, missingCodepoints: [...missing].sort((a, b) => a - b) };
  }

  /** مسار SVG لغليف — وحدات البكسل عند sizePx (يضبط المقياس قبل الاستخراج).
   *  ملاحظة مهمة: glyphToPath يطرح المسار بمقياس setScale الحالي (تحقق عملي)،
   *  لذا نضبطه صراحة على الحجم المطلوب قبل كل استدعاء. المحور Y للخط لأعلى.
   *  P21/ADR-0023: عند تعيين sizePx صراحة (كل مستهلكي الإنتاج — layoutToSvg
   *  وeffects يمررون line.fontSize دائماً) يُستشار كاش glyph-cache:v1 أولاً:
   *  الإصابة تعيد القيمة المذكّرة بالبت وتتخطى setScale/glyphToPath معاً —
   *  آمن لأن كل مستهلك آخر (shape) يضبط مقياسه قبل استخدامه، فلا قارئ
   *  للمقياس المتبقي. الفشل (catch) والقيمة الفارغة '' كلاهما مخرج حتمي
   *  للمفتاح نفسه فيُذكّر — «نفس المفتاح ⇒ نفس المخرج» (NFR-T4-001).
   */
  async glyphPath(fontPath: string | undefined, gid: number, sizePx?: number): Promise<string> {
    const path = fontPath ?? this.fallbackFontPath;
    if (sizePx != null) {
      const key = `${GLYPH_CACHE_VERSION}:${path}:${gid}:${sizePx}`;
      const hit = this.glyphPathCache.get(key);
      if (hit !== undefined) {
        this.glyphCacheStats.hits++;
        return hit;
      }
      this.glyphCacheStats.misses++;
      const out = await this.glyphPathUncached(path, gid, sizePx);
      if (this.glyphPathCache.size >= GLYPH_CACHE_MAX_ENTRIES) {
        const oldest = this.glyphPathCache.keys().next().value;
        if (oldest !== undefined) {
          this.glyphPathCache.delete(oldest); // FIFO: أول إدراج يُبعد أولاً
          this.glyphCacheStats.evictions++;
        }
      }
      this.glyphPathCache.set(key, out);
      return out;
    }
    return this.glyphPathUncached(path, gid, undefined);
  }

  /** الاستخراج الفعلي بلا كاش — سلوك ما قبل P21 بالبايت (font خارج try كما كان). */
  private async glyphPathUncached(
    path: string,
    gid: number,
    sizePx: number | undefined,
  ): Promise<string> {
    const { font } = await this.font(path);
    try {
      if (sizePx != null) font.setScale(sizePx, sizePx);
      const d = font.glyphToPath(gid);
      return d == null ? '' : String(d);
    } catch {
      return '';
    }
  }

  async upem(fontPath?: string): Promise<number> {
    const f = await this.font(fontPath ?? this.fallbackFontPath);
    return f.upem;
  }
}
