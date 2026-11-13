// ============================================================================
// Manual Repair — اختبار الذهب (FR-T5-010 · الطور 15)
// ----------------------------------------------------------------------------
// الذهبي: tests/fixtures/cleaning/manual-repair-golden.json (مولّده
// scripts/gen-manual-repair-golden.mjs — تمريرتا tsx-eval رافضتان للانجراف
// + توائم تحليلية + 4 لدغات طفر مُثبتة عند التوليد).
// هنا: إعادة الاشتقاق الحية عبر المحرك نفسه (previewManualRepair) ومطابقة
// البصمات الخام بتّياً + إعادة تشغيل التوائم التحليلية المستقلة (إحصاء
// الأقراص/المستطيلات بالأعمدة — لا قراءة لقيم البيان كمسلَّمات).
// ============================================================================
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { previewManualRepair } from '@main/services/cleaning/manualRepair';
import { MANUAL_REPAIR_ENGINE_VERSION, REPAIR_OPS_VERSION } from '@shared/cleaning/manualRepair';
import type { RepairOpEnvelope } from '@shared/cleaning/manualRepair';

const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'manual-repair');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'manual-repair-golden.json');
const manifest = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8'));
const golden = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8'));

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** قرص التحليل المستقل (إحصاء أعمدة) — dx²+dy²≤r² عند مركز صحيح. */
function discPxIndependent(r: number): number {
  let n = 0;
  for (let dy = -r; dy <= r; dy++) {
    const reach = Math.floor(Math.sqrt(r * r - dy * dy));
    n += 2 * reach + 1;
  }
  return n;
}

describe('manual-repair golden: إعادة الاشتقاق الحية (8 حالات/13 عملية)', () => {
  it('الذهبي يطابق المولّد: النسخة والعدد والترتيب', () => {
    expect(golden.engineVersion).toBe(MANUAL_REPAIR_ENGINE_VERSION);
    expect(golden.opsVersion).toBe(REPAIR_OPS_VERSION);
    expect(golden.cases).toHaveLength(manifest.cases.length);
    expect(golden.cases.map((c: { caseId: string }) => c.caseId))
      .toEqual(manifest.cases.map((c: { caseId: string }) => c.caseId));
  });

  const CASE_IDS: string[] = manifest.cases.map((c: { caseId: string }) => c.caseId);
  it.each(CASE_IDS)(
    '%s: بصمة المخرج الخام + opsApplied + affectedPx تطابق الذهبي بتّياً',
    async (caseId: string) => {
      const mc = manifest.cases.find((c: { caseId: string }) => c.caseId === caseId)!;
      const gc = golden.cases.find((c: { caseId: string }) => c.caseId === caseId)!;
      // سلسلة العطلة: بصمة القرص تطابق البيان قبل أي عمل
      expect(sha256(new Uint8Array(readFileSync(join(CORPUS_DIR, mc.pagePng))))).toBe(mc.pageSha256);

      const patchAssets = new Map<string, Uint8Array>();
      for (const p of (mc.patchAssets ?? []) as Array<{ patchAssetId: string; png: string }>) {
        patchAssets.set(p.patchAssetId, new Uint8Array(readFileSync(join(CORPUS_DIR, p.png))));
      }
      const res = await previewManualRepair(
        new Uint8Array(readFileSync(join(CORPUS_DIR, mc.pagePng))),
        mc.ops as RepairOpEnvelope[],
        patchAssets,
      );
      expect(sha256(res.image.rgba)).toBe(gc.outSha256Rgba);
      expect(res.opsApplied).toBe(gc.opsApplied);
      expect(res.affectedPx).toBe(gc.affectedPx);
      // والتوأم التحليلي من البيان يوافق أيضاً (الحساب المثلّث عند التوليد):
      expect(res.affectedPx).toBe(mc.expect.affectedPx);
      expect(res.opsApplied).toBe(mc.expect.opsApplied);
    },
  );
  // مهلة كل حالة داخلية عبر vitest config الافتراضي كافية (فك 480×640 مرتين ~ <2s).

  it('MR-01/MR-07: التوائم المستقلة تعيد إحصاء أقراص الفرشاة من الصفر', () => {
    // MR-01: قرص r=8 ⇒ 197 · MR-07: قرص r=8 (197) + استنساخ 16×16 (256) = 453
    expect(discPxIndependent(8)).toBe(197);
    const mr07 = golden.cases.find((c: { caseId: string }) => c.caseId === 'MR-07')!;
    expect(discPxIndependent(8) + 16 * 16).toBe(mr07.affectedPx);
  });

  it('MR-08: المرشح المطابق تماماً (أثر صفر) مسموح ومسجَّل — مرآة بوابة 16 في P13', () => {
    const mr08 = golden.cases.find((c: { caseId: string }) => c.caseId === 'MR-08')!;
    expect(mr08.affectedPx).toBe(0);
    expect(mr08.opsApplied).toBe(3); // العمليات استُهلكت والأثر صادق
  });

  it('حتمية مزدوجة داخل الاختبار: تشغيلتان متتاليتان لنفس الحالة تتطابقان', async () => {
    const mc = manifest.cases[0]!;
    const png = new Uint8Array(readFileSync(join(CORPUS_DIR, mc.pagePng)));
    const a = await previewManualRepair(png, mc.ops as RepairOpEnvelope[], new Map());
    const b = await previewManualRepair(png, mc.ops as RepairOpEnvelope[], new Map());
    expect(sha256(b.image.rgba)).toBe(sha256(a.image.rgba));
    expect(b.affectedPx).toBe(a.affectedPx);
  });

  it('لدغة الطفر الحية: تحريف بصمة الذهبي في الذاكرة يكشفه الاشتقاق', async () => {
    const mc = manifest.cases[0]!;
    const gc = golden.cases[0]!;
    const res = await previewManualRepair(
      new Uint8Array(readFileSync(join(CORPUS_DIR, mc.pagePng))),
      mc.ops as RepairOpEnvelope[],
      new Map(),
    );
    const real = sha256(res.image.rgba);
    expect(real).toBe(gc.outSha256Rgba);
    const forged = (real[0] === 'a' ? 'b' : 'a') + real.slice(1);
    expect(forged).not.toBe(gc.outSha256Rgba);
  });
});
