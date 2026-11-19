// كرسي الفصل — STAGE 06 · PHASE 11 (FR-T6-021)
// ─────────────────────────────────────────────────────────────────────────────
// مبيّن فصل كامل: ≥10 صفحات بعائلات مختلطة (TR/BC/BG/CG) تتضمن رافضاً needs-cloud
// ومطلقاً مراجعة لكل عائلة، بمصدر حتمي: صفحات مرسومة فعلياً عبر sharp
// (generateSamplePage ببذور مميزة) + عيوب مُبذَّرة بمرمزات الاتحاد المغلق للمُفشِّس
// المحلي (المرحلة 09) + أحكام متوقعة لكل صفحة + بصمة sha256 لكل صفحة وبصمة
// للمبيّن نفسه. الدليل المطلوب (نص FR-T6-021): pages.hash == sha256(الملف) ==
// المبيّن، وحارس تغطية: كل عائلة وكل صنف حكم مُمثَّل.
//
// تفسير رموز العائلات الأربع (حرف FR-T6-021 في requirements-freeze.md:80 — لم
// تُعرَّف هذه الرموز في أي كود سابق؛ التخدمة الأقرب والأمتن: عائلات محتوى
// أرضيات stage-05 الأربع): TR = Text-Removal (نصوص أصلية)، BC = Bubble-Cleanup
// (فقاعات حوار)، BG = Background (خلفيات)، CG = Composition (تركيب/نقاط).
// كل عائلة تُمثَّل بصفحات حقيقية ببذور خاصة، والمحتوى-العيبي يُموَّل من عيوب
// المُفشِّس المحلي الموثقة (MINFONT_FLOOR / REGION_NO_TEXT / TOFU) — مصدر حتمي
// موسوم يُبنى عليه قياس FR-T6-024.
import { createHash } from 'node:crypto';
import { hashFile } from '@main/services/projects/projectService';
import { makeProjectWithPages, type TestContext } from './context';

export const BENCH_VERSION = 'chapter-bench:v1';

export const BENCH_FAMILIES = ['TR', 'BC', 'BG', 'CG'] as const;
export type BenchFamily = (typeof BENCH_FAMILIES)[number];

export type BenchDefectKind = 'tofu' | 'minfont-floor' | 'region-empty';

/** حكم الصفحة المتوقع من المبيّن — التصنيفات الثلاثة المجمّدة (FR-T6-023) */
export const BENCH_EXPECTED_VERDICTS = ['pass', 'review', 'refuse:needs-cloud'] as const;
export type BenchExpectedVerdict = (typeof BENCH_EXPECTED_VERDICTS)[number];

/** الحكم المتوقع ناتج حتمي من بذور العيوب: TOFU = رفض needs-cloud، سواها = مراجعة */
export function expectedVerdictOf(defects: BenchDefectKind[]): BenchExpectedVerdict {
  if (defects.includes('tofu')) return 'refuse:needs-cloud';
  return defects.length > 0 ? 'review' : 'pass';
}

/** المبيّن المجمّد — 12 صفحة: كل عائلة ×3، وكل صنف حكم مُمثَّل، ومراجعة لكل عائلة */
export const BENCH_PAGE_SPECS: readonly { name: string; family: BenchFamily; seed: number; defects: BenchDefectKind[] }[] = [
  { name: 'tr-01.png', family: 'TR', seed: 101, defects: [] },
  { name: 'tr-02.png', family: 'TR', seed: 102, defects: ['minfont-floor'] },
  { name: 'tr-03.png', family: 'TR', seed: 103, defects: ['tofu'] },
  { name: 'tr-04.png', family: 'TR', seed: 104, defects: [] },
  { name: 'bc-01.png', family: 'BC', seed: 201, defects: [] },
  { name: 'bc-02.png', family: 'BC', seed: 202, defects: ['region-empty'] },
  { name: 'bc-03.png', family: 'BC', seed: 203, defects: [] },
  { name: 'bg-01.png', family: 'BG', seed: 301, defects: [] },
  { name: 'bg-02.png', family: 'BG', seed: 302, defects: ['minfont-floor'] },
  { name: 'bg-03.png', family: 'BG', seed: 303, defects: ['tofu'] },
  { name: 'cg-01.png', family: 'CG', seed: 401, defects: [] },
  { name: 'cg-02.png', family: 'CG', seed: 402, defects: ['region-empty'] },
];

export interface BenchPage {
  pageId: string;
  name: string;
  family: BenchFamily;
  seed: number;
  defects: BenchDefectKind[];
  expectedVerdict: BenchExpectedVerdict;
  /** المسار الفعلي على القرص (أصل الصفحة غير القابل للتبديل) */
  filePath: string;
  /** sha256 بايت-الملف (D6/FR-T6-021) */
  sha256: string;
}

export interface ChapterBench {
  version: typeof BENCH_VERSION;
  projectId: string;
  chapterId: string;
  pages: BenchPage[];
  /** بصمة المبيّن: sha256 على التمثيل الكانوني (الصفائح مرتبة بأسماء الملفات) */
  manifestSha256: string;
}

/** بصمة المبيّن — مركب قابل لإعادة الاشتقاق (hash==الملف==المبيّن) */
export function computeBenchManifestHash(pages: BenchPage[]): string {
  const canonical = JSON.stringify(
    pages
      .slice()
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map((p) => ({ name: p.name, family: p.family, seed: p.seed, defects: p.defects, pageId: p.pageId, sha256: p.sha256 })),
  );
  return createHash('sha256').update(canonical).digest('hex');
}

/** بذرة عيب داخل الصفحة — أسلوب بطاريات المرحلتين 09/10 (region+layer+block حقيقية في القاعدة) */
function seedDefect(ctx: TestContext, projectId: string, pageId: string, kind: BenchDefectKind, id: string): void {
  const { db } = ctx.projects.openProject(projectId);
  try {
    if (kind === 'region-empty') {
      ctx.projects.upsertRegion(db, { id: `r-${id}`, pageId, type: 'dialogue', bbox: { x: 20, y: 320, w: 300, h: 76 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar', bubbleId: null,
        confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending' } as never);
      ctx.projects.upsertLayer(db, { id: `l-${id}`, pageId, kind: 'text', name: `طبقة ${id}`, order: 3,
        visible: true, opacity: 1, origin: 'user', bbox: null } as never);
      return; // بلا كتلة نص — REGION_NO_TEXT
    }
    const isTofu = kind === 'tofu';
    ctx.projects.upsertRegion(db, { id: `r-${id}`, pageId, type: 'dialogue',
      bbox: isTofu ? { x: 20, y: 720, w: 300, h: 76 } : { x: 20, y: 220, w: 300, h: 15 }, polygon: null,
      direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar', bubbleId: null,
      confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending' } as never);
    ctx.projects.upsertLayer(db, { id: `l-${id}`, pageId, kind: 'text', name: `طبقة ${id}`, order: 3,
      visible: true, opacity: 1, origin: 'user', bbox: null } as never);
    ctx.projects.upsertTextBlock(db, {
      id: `tb-${id}`, layerId: `l-${id}`, regionId: `r-${id}`, text: isTofu ? '你好' : 'سلام', renderedAt: null,
      style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false, align: 'center',
        color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0,
        direction: 'rtl', autofit: true, minFontSize: 10 } as never,
    } as never);
  } finally {
    db.close();
  }
}

/** بناء كرسي الفصل فوق مشروع حقيقي في القاعدة — لا محاكاة ولا وعود: صور sharp فعلاً
 *  وبذور عيوب فعلاً وبصمات من بايتات الملفات المتأسسة. */
export async function makeChapterBench(ctx: TestContext): Promise<ChapterBench> {
  const specs = BENCH_PAGE_SPECS;
  const { meta, chapterId } = await makeProjectWithPages(ctx, {
    count: specs.length,
    mode: 'editing',
    names: specs.map((s) => s.name),
    seeds: specs.map((s) => s.seed),
  });

  let pages: { id: string; fileName: string; originalPath: string }[];
  {
    const { db } = ctx.projects.openProject(meta.id);
    try {
      pages = ctx.projects.listPages(db, chapterId).map((p) => ({ id: p.id, fileName: p.fileName, originalPath: p.originalPath }));
    } finally {
      db.close();
    }
  }
  // شك القاعدة-صفر: كل مبيّن له صفحة مُستوردة باسمه بالضبط (لا ترتيب-اعتماد)
  const byName = new Map(pages.map((p) => [p.fileName, p]));
  for (const s of specs) {
    if (!byName.has(s.name)) throw new Error(`chapter-bench: صفحة المبيّن ${s.name} مفقودة بعد الاستيراد`);
  }

  const benchPages: BenchPage[] = [];
  specs.forEach((s, i) => {
    const p = byName.get(s.name)!;
    for (const [j, kind] of s.defects.entries()) {
      seedDefect(ctx, meta.id, p.id, kind, `${p.id}-${kind}-${i}-${j}`);
    }
    benchPages.push({
      pageId: p.id,
      name: s.name,
      family: s.family,
      seed: s.seed,
      defects: s.defects.slice(),
      expectedVerdict: expectedVerdictOf(s.defects),
      filePath: p.originalPath,
      sha256: hashFile(p.originalPath),
    });
  });

  return {
    version: BENCH_VERSION,
    projectId: meta.id,
    chapterId,
    pages: benchPages,
    manifestSha256: computeBenchManifestHash(benchPages),
  };
}

/** كرسي Mode B — STAGE 06 · PHASE 12-13 (صف المصفوفة 21 · اختبار القبول 2)
 *  ───────────────────────────────────────────────────────────────────────────
 *  فصل Mode B = مسار translation عَلى مشروع ترجمة حقيقي (وضع غير-محلي فقط،
 *  المزود وهمي موسوم — القاعدة 20/33): 12 صفحة نظيفة ببذور 501-512 مميزة
 *  عن بذور كرسي الفصل (101-402)، بلا عيوب مزروعة، مع بصمة sha256 لكل صفحة
 *  وبصمة مبيّن قابلة لإعادة الاشتقاق. الدليل المطلوب للاختبار 2: ربط كل
 *  ترجمة بصفحتها ومنطقتها (JOIN حي)، الحلقة الحقيقية (أحداث qc-report)،
 *  والأصول الأصلية لم تُمس. */
export const MODEB_BENCH_VERSION = 'chapter-bench-modeb:v1';
export const MODEB_BENCH_SEED_BASE = 501;

export interface ModeBBenchPage {
  pageId: string;
  name: string;
  seed: number;
  filePath: string;
  sha256: string;
}

export interface ModeBChapterBench {
  version: typeof MODEB_BENCH_VERSION;
  projectId: string;
  chapterId: string;
  pages: ModeBBenchPage[];
  manifestSha256: string;
}

export function computeModeBManifestHash(pages: ModeBBenchPage[]): string {
  const canonical = JSON.stringify(
    pages
      .slice()
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map((p) => ({ name: p.name, seed: p.seed, pageId: p.pageId, sha256: p.sha256 })),
  );
  return createHash('sha256').update(canonical).digest('hex');
}

export async function makeModeBChapterBench(ctx: TestContext): Promise<ModeBChapterBench> {
  const seeds = Array.from({ length: 12 }, (_, i) => MODEB_BENCH_SEED_BASE + i);
  const names = seeds.map((_, i) => `modeb-${String(i + 1).padStart(2, '0')}.png`);
  const { meta, chapterId } = await makeProjectWithPages(ctx, {
    count: names.length,
    mode: 'translation',
    names,
    seeds,
  });

  let pages: { id: string; fileName: string; originalPath: string }[];
  {
    const { db } = ctx.projects.openProject(meta.id);
    try {
      pages = ctx.projects.listPages(db, chapterId).map((p) => ({ id: p.id, fileName: p.fileName, originalPath: p.originalPath }));
    } finally {
      db.close();
    }
  }
  const byName = new Map(pages.map((p) => [p.fileName, p]));
  const benchPages: ModeBBenchPage[] = [];
  for (const [i, name] of names.entries()) {
    const p = byName.get(name);
    if (!p) throw new Error(`modeb-bench: صفحة المبيّن ${name} مفقودة بعد الاستيراد`);
    benchPages.push({ pageId: p.id, name, seed: seeds[i]!, filePath: p.originalPath, sha256: hashFile(p.originalPath) });
  }
  return {
    version: MODEB_BENCH_VERSION,
    projectId: meta.id,
    chapterId,
    pages: benchPages,
    manifestSha256: computeModeBManifestHash(benchPages),
  };
}

/** حارس تغطية (FR-T6-021): كل عائلة وكل صنف حكم مُمثَّل + صفحات ≥10 + بذور مميزة + بصمة لكل صفحة */
export interface CoverageGuardReport {
  ok: boolean;
  problems: string[];
}

export function benchCoverageGuard(bench: ChapterBench): CoverageGuardReport {
  const problems: string[] = [];
  if (bench.pages.length < 10) problems.push(`صفحات ${bench.pages.length} < 10`);
  const families = new Set(bench.pages.map((p) => p.family));
  for (const f of BENCH_FAMILIES) if (!families.has(f)) problems.push(`عائلة ${f} غير ممثلة`);
  const verdicts = new Set(bench.pages.map((p) => p.expectedVerdict));
  for (const v of BENCH_EXPECTED_VERDICTS) if (!verdicts.has(v)) problems.push(`صنف حكم ${v} غير ممثل`);
  // «مطلقاً مراجعة لكل عائلة»: كل عائلة تصدر حكم مراجعة واحد على الأقل
  for (const f of BENCH_FAMILIES) {
    if (!bench.pages.some((p) => p.family === f && p.expectedVerdict === 'review')) {
      problems.push(`عائلة ${f} بلا صفحة مراجعة`);
    }
  }
  const seeds = new Set(bench.pages.map((p) => p.seed));
  if (seeds.size !== bench.pages.length) problems.push('بذور غير مميزة — خطر بصمات متطابقة');
  for (const p of bench.pages) if (!/^[0-9a-f]{64}$/.test(p.sha256)) problems.push(`بصمة غير صالحة لـ ${p.name}`);
  const hashes = new Set(bench.pages.map((p) => p.sha256));
  if (hashes.size !== bench.pages.length) problems.push('بصمات متطابقة بين صفحات المبيّن');
  return { ok: problems.length === 0, problems };
}
