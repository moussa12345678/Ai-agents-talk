// ShapingService — محرك التشكيل عبر harfbuzzjs (HarfBuzz WASM) — ADR-0006
// تقسيم النص إلى runs سكربت/اتجاه قبل التشكيل (نمط Koharu shape.rs المؤكد بالتدقيق).
// ملاحظة تقنية: harfbuzzjs v1+ هو ESM مع TLA — لذلك نستورد ديناميكياً خارج تجميع esbuild.

export interface ShapedGlyph {
  gid: number;
  cluster: number;
  xAdvance: number;
  xOffset: number;
  yOffset: number;
}

export interface ShapedRun {
  glyphs: ShapedGlyph[];
  width: number; // px
  direction: 'rtl' | 'ltr';
  text: string;
}

// استيراد ديناميكي محمي ثنائي البيئة:
// - في Vitest/ESM: dynamic import مباشر (تعرفه vite وتحوّله)
// - في حزمة Electron (CJS عبر esbuild): يعرّف بناء البناء globalThis.__zenithDynamicImport
//   لينفّذ استيراد native حقيقي (harfbuzzjs v1+ هو ESM مع TLA لا يصلح لـ require)
const dynamicImport: (m: string) => Promise<any> =
  (globalThis as any).__zenithDynamicImport ?? ((m: string) => import(m));

export class ShapingService {
  private hb: any = null;
  private fonts = new Map<string, { face: any; font: any; upem: number }>();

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

  /** يفتح خطاً (مع كاش) — مسار ملف ttf */
  async font(path: string): Promise<{ face: any; font: any; upem: number }> {
    await this.ensure();
    let f = this.fonts.get(path);
    if (!f) {
      const { readFileSync } = await import('node:fs');
      const data = readFileSync(path);
      const blob = new this.hb.Blob(new Uint8Array(data));
      const face = new this.hb.Face(blob);
      const font = new this.hb.Font(face);
      f = { face, font, upem: face.upem || 1000 };
      this.fonts.set(path, f);
    }
    return f;
  }

  /**
   * تشكيل نص واحد الاتجاه. HarfBuzz يعيد glyphs بالترتيب البصري (يسار→يمين) للاتجاهين.
   * scale = حجم الخط بالبكسل → التقدمات (advances) بالبكسل مباشرة (تمت معايرته عملياً).
   */
  async shape(
    text: string,
    opts: { sizePx: number; fontPath?: string; direction?: 'rtl' | 'ltr' },
  ): Promise<ShapedRun> {
    const { font } = await this.font(opts.fontPath ?? this.fallbackFontPath);
    font.setScale(opts.sizePx, opts.sizePx);
    const buf = new this.hb.Buffer();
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
    this.hb.shape(font, buf);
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
    return { glyphs, width, direction, text };
  }

  /** مسار SVG لغليف — وحدات البكسل عند sizePx (يضبط المقياس قبل الاستخراج).
   *  ملاحظة مهمة: glyphToPath يطرح المسار بمقياس setScale الحالي (تحقق عملي)،
   *  لذا نضبطه صراحة على الحجم المطلوب قبل كل استدعاء. المحور Y للخط لأعلى.
   */
  async glyphPath(fontPath: string | undefined, gid: number, sizePx?: number): Promise<string> {
    const { font } = await this.font(fontPath ?? this.fallbackFontPath);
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
