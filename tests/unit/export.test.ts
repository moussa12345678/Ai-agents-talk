// اختبارات التصدير — كل صيغة تنتج ملفاً حقيقياً قابلاً للفحص (PHASE 21)
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { ShapingService } from '@main/services/typesetting/shaping';
import { ExportService, readPsdLayers } from '@main/services/export/exportService';
import { generateSamplePage, assertNonBlank } from '@main/services/images/imageService';
import { NASKH } from '../helpers/context';

async function makeSpec(order: number) {
  return {
    pageId: `pg${order}`,
    order,
    originalBuffer: await generateSamplePage(400, 600, order + 1),
    cleanBuffer: null,
    repairBuffers: [],
    textLayers: [
      {
        name: 'حوار',
        text: 'مرحبا بالعالم',
        box: { x: 40, y: 40, w: 300, h: 120 },
        style: {
          fontFamily: 'Noto Naskh Arabic',
          fontSize: 28,
          minFontSize: 12,
          lineHeight: 1.6,
          align: 'center' as const,
          direction: 'rtl' as const,
          autofit: true,
          color: '#111111',
        },
      },
    ],
  };
}

describe('ExportService (PHASE 21)', () => {
  it('PNG/JPG: ملفات حقيقية غير فارغة بأبعاد صحيحة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const exporter = new ExportService(shaper, join(process.cwd(), 'resources', 'fonts'));
    const out = join('tests', 'tmp', `export-png-${Date.now()}`);
    const result = await exporter.exportPages([await makeSpec(0)], 'png', out);
    expect(result.files.length).toBe(1);
    expect(existsSync(result.files[0]!)).toBe(true);
    const check = await assertNonBlank(readFileSync(result.files[0]!));
    expect(check.nonBlank).toBe(true);
    const meta = await sharp(result.files[0]!).metadata();
    expect(meta.width).toBe(400);
    expect(meta.height).toBe(600);

    const outJ = join('tests', 'tmp', `export-jpg-${Date.now()}`);
    const rj = await exporter.exportPages([await makeSpec(0)], 'jpg', outJ);
    const metaJ = await sharp(rj.files[0]!).metadata();
    expect(metaJ.format).toBe('jpeg');
  });

  it('PDF: يُفتح ويُقرأ وصفحات بعدد الصفحات', async () => {
    const shaper = await ShapingService.create(NASKH);
    const exporter = new ExportService(shaper, join(process.cwd(), 'resources', 'fonts'));
    const out = join('tests', 'tmp', `export-pdf-${Date.now()}`);
    const result = await exporter.exportPages([await makeSpec(0), await makeSpec(1)], 'pdf', out);
    const doc = await PDFDocument.load(readFileSync(result.files[0]!));
    expect(doc.getPageCount()).toBe(2);
    expect(statSync(result.files[0]!).size).toBeGreaterThan(1000);
  });

  it('CBZ: أرشيف بترتيب الصفحات الصحيح (jpg)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const exporter = new ExportService(shaper, join(process.cwd(), 'resources', 'fonts'));
    const out = join('tests', 'tmp', `export-cbz-${Date.now()}`);
    const result = await exporter.exportPages([await makeSpec(0), await makeSpec(1), await makeSpec(2)], 'cbz', out);
    const entries = unzipSync(new Uint8Array(readFileSync(result.files[0]!)));
    const names = Object.keys(entries).sort();
    expect(names).toEqual(['0001.jpg', '0002.jpg', '0003.jpg']);
    for (const n of names) expect(entries[n]!.length).toBeGreaterThan(500);
  });

  it('ZIP: أرشيف PNG مرتب', async () => {
    const shaper = await ShapingService.create(NASKH);
    const exporter = new ExportService(shaper, join(process.cwd(), 'resources', 'fonts'));
    const out = join('tests', 'tmp', `export-zip-${Date.now()}`);
    const result = await exporter.exportPages([await makeSpec(0)], 'zip', out);
    const entries = unzipSync(new Uint8Array(readFileSync(result.files[0]!)));
    expect(Object.keys(entries)).toEqual(['0001.png']);
  });

  it('export-psd-layered: طبقات منفصلة (original + نص عربي) تُقرأ برمجياً', async () => {
    const shaper = await ShapingService.create(NASKH);
    const exporter = new ExportService(shaper, join(process.cwd(), 'resources', 'fonts'));
    const out = join('tests', 'tmp', `export-psd-${Date.now()}`);
    const result = await exporter.exportPages([await makeSpec(0)], 'psd', out);
    expect(result.files.length).toBe(1);
    const psd = readPsdLayers(readFileSync(result.files[0]!));
    expect(psd.width).toBe(400);
    expect(psd.height).toBe(600);
    expect(psd.names).toContain('original');
    expect(psd.names.some((n) => n.startsWith('text:ar'))).toBe(true); // طبقة النص العربي
    // ملاحظة صدق: فتح الملف في فوتوشوب نفسه يُوثَّق كـ"بانتظار التحقق على Windows"
  });
});
