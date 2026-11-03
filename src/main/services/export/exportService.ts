// ExportService — ست صيغ: PSD/PNG/JPG/PDF/CBZ/ZIP (PHASE 21)
// PSD: طبقات منفصلة (الأصل + النظيف + النص العربي) عبر ag-psd — يُقرأ برمجياً للتحقق،
// وفتحه في فوتوشوب يبقى "بانتظار تحقق Windows" (قاعدة الصدق §H).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { zipSync } from 'fflate';
import { writePsdBuffer, readPsd, initializeCanvas } from 'ag-psd';

// shim خفيف لـ ag-psd في Node (بلا مكتبة canvas): القراءة للتحقق البنيوي فقط —
// بيانات البكسل الحقيقية تعالج بـ sharp مباشرة.
initializeCanvas(
  ((width: number, height: number) => ({
    width,
    height,
    getContext: () => ({
      canvas: null,
      fillStyle: '',
      fillRect() {},
      putImageData() {},
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      }),
      createImageData: (w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      }),
    }),
  })) as any,
);
import { toPng, toJpg } from '../images/imageService';
import type { ShapingService } from '../typesetting/shaping';
import { TextLayoutEngine, layoutToSvg } from '../typesetting/layout';
import { FontRegistry } from '../typesetting/fontRegistry';
import type { TypesetStyle } from '@shared/typesetting/model';

export interface TextLayerSpec {
  name: string;
  text: string;
  box: { x: number; y: number; w: number; h: number };
  /** PHASE 11 (P11-A06 — درء الانجراف البنيوي): النمط الكامل للمحرك بدل المجموعة
   *  المقتطعة — letterSpacing/features/variations/fallbacks تصل للتصدير كما تصل
   *  لخط الأنابيب (color تبقى إلزامية — يستهلكها rasterizeTextLayer). */
  style: Partial<TypesetStyle> & { color: string };
}

export interface PageExportSpec {
  pageId: string;
  order: number;
  originalBuffer: Buffer;
  cleanBuffer?: Buffer | null; // خلفية منظفة (من Inpainting API في L2)
  repairBuffers?: { name: string; buffer: Buffer }[];
  textLayers: TextLayerSpec[];
}

export interface ExportResult {
  files: string[];
  format: 'psd' | 'png' | 'jpg' | 'pdf' | 'cbz' | 'zip';
}

/** الصيغ المسموحة — P23/PL3-145: صيغة مجهولة كانت «تنجح» كذباً (لا فرع يلتقطها) */
export const EXPORT_FORMATS = ['psd', 'png', 'jpg', 'pdf', 'cbz', 'zip'] as const;

/** P23/PL3-145: تزامن محدود — Promise.all غير محدودة كانت تفتح خط sharp لكل طبقة
 *  نص دفعة واحدة → آلاف الطبقات = SIGKILL (مقاس P12-08). 4 ≈ حجم تجمع sharp الأصلي. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]!, i);
      }
    }),
  );
  return out; // الترتيب محفوظ بالفهرس — حتمي
}

export class ExportService {
  constructor(
    private shaper: ShapingService | null,
    private fontsDir: string,
    /** PHASE 10 (S4-003): حل عائلة كل طبقة نصية */
    private fontRegistry?: FontRegistry,
  ) {}

  /** تنقيط طبقة نص عربية عبر مسارات الغليفات الحقيقية (نفس محرك التشكيل) */
  async rasterizeTextLayer(
    spec: TextLayerSpec,
    pageW: number,
    pageH: number,
  ): Promise<Buffer> {
    if (!this.shaper) throw new Error('SHAPER_UNAVAILABLE');
    // PHASE 10 (S4-003): الخط من عائلة النمط عبر التسجيل — لا ترميز صلب بعد اليوم
    const registry = this.fontRegistry ?? FontRegistry.create(this.fontsDir);
    const engine = new TextLayoutEngine(this.shaper, registry.defaultFontPath(), registry);
    // STAGE 04 · PHASE 05: النموذج الموحد — النمط الكامل والناتج المصنَّف
    const outcome = await engine.layout(spec.text, { w: spec.box.w, h: spec.box.h }, spec.style);
    if (outcome.kind !== 'ok') {
      // NEW-03-01/02: لا رسم صامت خاطئ لمدخل فاسد/فقاعة فارغة — طبقة شفافة صريحة
      // (خيوط المراجعة/علم الفائض تكتمل في PHASE 19)
      return sharp({
        create: { width: pageW, height: pageH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
      })
        .png()
        .toBuffer();
    }
    const svg = await layoutToSvg(this.shaper, outcome, {
      x0: spec.box.x,
      y0: spec.box.y,
      color: spec.style.color,
      // P23/PL3-094: قص الرسم على حدود الصندوق — الفائض لا ينسكب على بقية الصفحة
      clip: { w: spec.box.w, h: spec.box.h },
    });
    const wrapped = `<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}">${svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
    return sharp(Buffer.from(wrapped)).png().toBuffer();
  }

  /** الصورة المركبة النهائية (أصل + نظيف + نصوص) — للعرض في PNG/JPG/PDF */
  async composite(spec: PageExportSpec): Promise<Buffer> {
    const base = spec.cleanBuffer ?? spec.originalBuffer;
    if (spec.textLayers.length === 0) return toPng(base);
    const meta = await sharp(base).metadata();
    const w = meta.width ?? 0;
    const h = meta.height ?? 0;
    // P23/PL3-145: تزامن محدود (4) بدل Promise.all غير المحدودة
    const positioned = await mapLimit(spec.textLayers, 4, async (tl) => ({
      input: await this.rasterizeTextLayer(tl, w, h),
      left: 0,
      top: 0,
    }));
    return sharp(base).composite(positioned).png().toBuffer();
  }

  async exportPages(pages: PageExportSpec[], format: ExportResult['format'], targetDir: string): Promise<ExportResult> {
    // P23/PL3-145: تحقق الصيغة قبل أي عمل — «exe» كانت ترجع نجاحاً كاذباً بملفات صفر
    if (!EXPORT_FORMATS.includes(format as (typeof EXPORT_FORMATS)[number])) {
      throw new Error(`INVALID_EXPORT_FORMAT:${String(format)}`);
    }
    mkdirSync(targetDir, { recursive: true });
    const files: string[] = [];
    // P20/PL3-142: الترقيم عام عبر كل الفصول (order قد يتكرر بين الفصول)
    const name = (p: PageExportSpec, ext: string) => `${String(p.order + 1).padStart(4, '0')}.${ext}`;

    if (format === 'png' || format === 'jpg') {
      for (const p of pages) {
        const composed = await this.composite(p);
        const out = format === 'png' ? composed : await toJpg(composed);
        const f = join(targetDir, name(p, format));
        writeFileSync(f, out);
        files.push(f);
      }
    } else if (format === 'pdf') {
      const doc = await PDFDocument.create();
      for (const p of pages) {
        const png = await this.composite(p);
        const img = await doc.embedPng(png);
        const page = doc.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      const bytes = await doc.save();
      const f = join(targetDir, 'chapter.pdf');
      writeFileSync(f, bytes);
      files.push(f);
    } else if (format === 'cbz' || format === 'zip') {
      const entries: Record<string, Uint8Array> = {};
      for (const p of pages) {
        const composed = await this.composite(p);
        entries[name(p, format === 'cbz' ? 'jpg' : 'png')] =
          format === 'cbz' ? new Uint8Array(await toJpg(composed)) : new Uint8Array(composed);
      }
      // P23/PL3-145: fflate 0.8.3 بلا zip64 (حقول 32-بت) — رفض صريح فوق 4GB بدل ملف تالف
      const ZIP64_LIMIT = 0xffffffff;
      let totalEntryBytes = 0;
      for (const [entryName, buf] of Object.entries(entries)) {
        totalEntryBytes += buf.length;
        if (buf.length > ZIP64_LIMIT || totalEntryBytes > ZIP64_LIMIT) {
          throw new Error(`EXPORT_TOO_LARGE:${entryName}:${totalEntryBytes}`);
        }
      }
      const zipped = zipSync(entries, { level: 4 });
      const f = join(targetDir, `chapter.${format}`);
      writeFileSync(f, zipped);
      files.push(f);
    } else if (format === 'psd') {
      for (const p of pages) {
        const psd: any = {
          width: (await sharp(p.originalBuffer).metadata()).width,
          height: (await sharp(p.originalBuffer).metadata()).height,
          children: [] as any[],
        };
        // P20/PL3-140: المركّب المفلطح كان أسود 100% (imageData لم يُمرّر أبداً)
        // — التحقق المستقل (P12-01) أثبت الأصفار؛ هذا يجعل المصغّرات/القارئات الخارجية سليمة
        const composedBuf = await this.composite(p);
        const compRaw = await sharp(composedBuf)
          .raw()
          .toBuffer({ resolveWithObject: true });
        psd.imageData = {
          width: compRaw.info.width,
          height: compRaw.info.height,
          data: new Uint8ClampedArray(compRaw.data),
        };
        // الطبقات منفصلة قدر الإمكان: الأصل → النظيف → الترميمات → النصوص
        psd.children.push(await this.rasterLayer('original', p.originalBuffer));
        if (p.cleanBuffer) psd.children.push(await this.rasterLayer('clean', p.cleanBuffer));
        for (const r of p.repairBuffers ?? []) {
          psd.children.push(await this.rasterLayer(`repair:${r.name}`, r.buffer));
        }
        const meta = await sharp(p.originalBuffer).metadata();
        for (const tl of p.textLayers) {
          const raster = await this.rasterizeTextLayer(tl, meta.width ?? 100, meta.height ?? 100);
          psd.children.push(await this.rasterLayer(`text:ar:${tl.name}`, raster));
        }
        const buf = writePsdBuffer(psd);
        const f = join(targetDir, `${String(p.order + 1).padStart(4, '0')}.psd`);
        writeFileSync(f, buf);
        files.push(f);
        // تحقق برمجي فوري (Round-trip)
        readPsd(buf, { useImageData: true });
      }
    }
    return { files, format };
  }

  private async rasterLayer(name: string, buffer: Buffer | Uint8Array): Promise<any> {
    const png = await toPng(buffer);
    const { data, info } = await sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return {
      name,
      imageData: { width: info.width, height: info.height, data: new Uint8ClampedArray(data) },
    };
  }
}

/** قراءة PSD للتحقق (اختبارات) */
export function readPsdLayers(buffer: Buffer): { names: string[]; width: number; height: number } {
  const psd: any = readPsd(buffer, { useImageData: true });
  return {
    names: (psd.children ?? []).map((c: any) => c.name as string),
    width: psd.width,
    height: psd.height,
  };
}
