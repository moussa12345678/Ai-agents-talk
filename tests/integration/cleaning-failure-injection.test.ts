// ═══════════════════════════════════════════════════════════════════════════
// مصفوفة حقن فشل المزوّد — المصفوفة العليا صف 22 «سلامة التعافي من الأخطاء —
// حقن الفشل (كل حالات §FR-T5-015)» (STAGE 05 · PHASE 10/11).
//
// هذه البطارية تدفع المصفوفة الكاملة للفشل من طرف إلى طرف: HTTP مزوّد مزيف
// ← مهايئ openai-images ← منسّق runCleaningInpaint ← محرك runTextRemoval ←
// عمود cleanup_jobs.error نفسه. كل حالة تُشهد من أربع طبقات: ناتج المحرك،
// صف المهمة في المخزن، صفوف الدفتر (pending → settled-*)، وعدّاد نداءات
// fetch — القانون الملزم: محاولة واحدة أبداً لا إعادة تلقائية (FR-T5-015).
//
// نمط الشبكة (قاعدة المشروع §20/صف 33 — صفر شبكة حقيقية): خناق ملفّي يُسلَّح
// في beforeAll ويرمي ZERO-NETWORK بصوت عالٍ؛ كل اختبار يستبدله بـvi.stubGlobal
// خاص فيه بعدّاد نداءات يغذي العدّاد الكلي totalFetchCalls — والمسح الختامي
// يطابق المجموع المسجَّل حرفياً (لا نداء خفي في أي مكان بالبطارية).
//
// انحرافات موثّقة عن خريطة الحقن الأصلية (المحرك هو الحقيقة — اكتُشفت بالقراءة):
//  (1) المهايئ يقبض أبعاد الردّ ويعيد القياس إلى أبعاد الخطة قبل تسليم النتيجة
//      (inpaintingAdapters.ts:686-735) — فحارس المحرك PROVIDER_DIMS_MISMATCH:<w>x<h>vs<W>x<H>
//      (textRemoval.ts:1140-1146) دفاعي غير قابل للبلوغ عبر مهايئ مطابق؛ ردّ
//      بأبعاد مخالفة يُقبض في طبقة المهايئ AI_BAD_RESPONSE: PROVIDER_DIMS_MISMATCH:…
//      وهو ما يصل عمود الخطأ فعلياً (الاختبار 5 يشهد الواقع).
//  (2) المهايئ يعيد الترميز PNG دائماً (inpaintingAdapters.ts:711-718،733) — فحارس
//      UNSUPPORTED_OUTPUT_MIME (textRemoval.ts:1148-1150) دفاعي كذلك؛ الاختبار 6
//      شاهد موجب: ردّ JPEG بأبعاد الطلب يُطبَّع PNG والمهمة تنجح.
//  (3) تعذّر استخدام replicate-lama كمزوّد بديل: المحرك يرسل برومبتاً غير فارغ
//      دائماً (الافتراضي DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT — textRemoval.ts:1117،
//      والمدقق يرفض cloudPrompt فارغاً — shared/cleaning/textRemoval.ts:440-443)
//      بينما LaMa يفرض برومبتاً فارغاً (maxPromptChars=0 — providerCapabilities.ts:368)
//      ⇒ PROMPT_TOO_LONG حتمي؛ البديل المستخدم: replicate-flux-fill
//      (برومبت مطلوب حتى 1000 حرف — providerCapabilities.ts:432).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, RegionType } from '@shared/domain/types';
import type { Page, ProjectMeta } from '@shared/domain/types';
import type { MaskStroke } from '@shared/editor/ballon';
import type { TextRemovalParams } from '@shared/cleaning/textRemoval';
import { runTextRemoval } from '@main/services/cleaning/textRemoval';
import type { TextRemovalDeps, TextRemovalOutcome } from '@main/services/cleaning/textRemoval';
import { getCleanupJob, listCleanupArtifacts } from '@main/services/cleaning/cleanupStore';
import { applyMaskEdit, createMaskDocument } from '@main/services/cleaning/maskEditor';
import { ImportService } from '@main/services/import/importService';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { InMemoryUsageStore } from '@main/services/ai/gateway';
import { MemoryVault } from '@main/services/ai/secureStore';
import { InMemoryCleaningCallLedger } from '@main/services/ai/cleaningInpaint';
import type { CleaningCallLedger, CleaningCallLedgerRow } from '@main/services/ai/cleaningInpaint';
import { AiError } from '@main/services/ai/errors';
import { makeContext, type TestContext } from '../helpers/context';

// ── العطلة (تُقرأ حرفياً — الإحداثيات مصدرها البيان لا أرقام مثبتة هنا) ──
const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'text-removal');

interface CorpusRegion {
  regionId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  polygon: number[][] | null;
  locked: boolean;
}

interface CorpusCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  regions: CorpusRegion[];
}

interface CorpusManifest {
  version: number;
  caseCount: number;
  cases: CorpusCase[];
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifest;
const CASE = MANIFEST.cases.find((c) => c.caseId === 'TR-01')!;
const REGION = CASE.regions[0]!;

// ── نقاط النهاية الثابتة + قيم التثبيت ──
const REPLICATE_PREDICTIONS = 'https://api.replicate.com/v1/predictions';
const DELIVERY_URL = 'https://replicate.delivery/failure-injection/img.png';

/** ميزانية سليمة لكل المسارات السحابية غير المُتعمد إفلاسها (سقف S5-003 حاضر). */
const HAPPY_BUDGET: NonNullable<TextRemovalParams['cloudBudget']> = {
  estimatedCostUsd: 0.05,
  spentUsd: 0,
  perPageUsd: 1,
};

/** رسالة الإلغاء المُحقونة من الدفتر — تُطابَق حرفياً في عمود الخطأ. */
const CANCEL_MESSAGE = 'إلغاء مُحقون من دفتر الاختبار أثناء الإرسال';

const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64');

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** bbox البيان [x,y,w,h] ⇒ شكل عمود regions JSON. */
function bboxOf(r: CorpusRegion): BBox {
  return { x: r.bbox[0]!, y: r.bbox[1]!, w: r.bbox[2]!, h: r.bbox[3]! };
}

/** صف منطقة خام (نمط cleaning-text-removal-store-path) — البادئ يقرؤه وقت التوزيع. */
function insertRegion(
  db: Database.Database,
  id: string,
  pageId: string,
  type: string,
  bbox: BBox,
  locked: 0 | 1,
): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, ?, ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, type, JSON.stringify(bbox), locked);
}

/** ضربة مستطيل مثبتة (radius إلزامي في العقد ولا تستهلكه rect). */
function rectStroke(x: number, y: number, w: number, h: number): MaskStroke {
  return { tool: 'rect', points: [], radius: 1, box: { x, y, w, h } };
}

/** صورة PNG حتمية (بذرة LCG أو لون مصمت — المصخت للأبعاد الكبيرة: ضغط فوري). */
async function makePng(w: number, h: number, fill?: readonly [number, number, number]): Promise<Uint8Array> {
  const rgba = Buffer.alloc(w * h * 4);
  let v = 11;
  for (let i = 0; i < w * h; i++) {
    v = (v * 48271 + 13) % 249;
    rgba[i * 4] = fill ? fill[0] : 40 + (v % 200);
    rgba[i * 4 + 1] = fill ? fill[1] : 30 + ((v * 5) % 200);
    rgba[i * 4 + 2] = fill ? fill[2] : 20 + ((v * 11) % 200);
    rgba[i * 4 + 3] = 255;
  }
  return new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** جسم خطأ محايد لا يحمل كلمات تعيد التصنيف (quota/insufficient/unknown model…). */
function errorResponse(status: number): Response {
  return jsonResponse({ error: { message: 'synthetic provider failure' } }, status);
}

// ── الخناق الملفّي + عدّادات المحاسبة الكلية ──

let stranglerCalls = 0;
const strangler = (): never => {
  stranglerCalls += 1;
  throw new Error('ZERO-NETWORK: cleaning failure-injection never hits real network');
};

/** كل نداء شبكي من أي كعب في البطارية يمر من هنا — العدّاد الكلي هو الشاهد. */
let totalFetchCalls = 0;
const expectedFetchCallBatches: number[] = [];

type FetchStubHandler = (url: string, init: RequestInit | undefined) => Promise<Response>;

function stubFetch(handler: FetchStubHandler) {
  const fake = vi.fn(async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    totalFetchCalls += 1;
    return handler(String(input), init);
  });
  vi.stubGlobal('fetch', fake);
  return fake;
}

/** تسجيل عدد نداءات اختبارٍ بعد اكتمال شهوده — المسح الختامي يجمع ويطابق. */
function recordCalls(n: number): void {
  expectedFetchCallBatches.push(n);
}

// ── دفتر إلغاء معتمد (نمط cleaning-background-restoration-store-path:245-262) ──

/**
 * يمرّر كل الصفوف للدفتر الحقيقي بأمانة ثم يرمي AiError AI_CANCELLED عند
 * العدد المختار — أنظف نمط متاح لحقن إلغاء المستخدم دون محاكاة وحدات.
 * العدد 1 = صف pending نفسه: الإلغاء قبل أي نداء شبكي حقيقي.
 */
class CancellingLedger implements CleaningCallLedger {
  private ordinal = 0;
  constructor(
    private readonly delegate: InMemoryCleaningCallLedger,
    private readonly cancelAtOrdinal: number,
    private readonly providerId: string,
  ) {}
  append(row: CleaningCallLedgerRow): void {
    this.delegate.append(row); // الصف يُسجَّل بأمانة أولاً — أثر التدقيق يبقى
    this.ordinal += 1;
    if (this.ordinal === this.cancelAtOrdinal) {
      throw new AiError('AI_CANCELLED', CANCEL_MESSAGE, false, this.providerId);
    }
  }
  get rows(): CleaningCallLedgerRow[] {
    return this.delegate.rows;
  }
}

describe('التنظيف: حقن فشل المزوّد — المصفوفة كاملة إلى عمود الخطأ عبر محرك حقيقي (FR-T5-015 صف 22)', () => {
  // ── الحالة المشتركة (تُبنى مرة واحدة — مشروع حقيقي في tmp) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let page01: Page;
  let regionR1: string;
  let maskDocId: string;
  let originalSha = '';
  // ردود مركّبة مسبقة (beforeAll) — أبعاد طلب أوبن إيه آي لصفحة 900×1200 هي 896×1200 (كبس ÷16)
  let openAiRespPng: Uint8Array = new Uint8Array(0);
  let pageRespPng: Uint8Array = new Uint8Array(0);
  let wrongDimsPng: Uint8Array = new Uint8Array(0);
  let jpegRequestDims: Uint8Array = new Uint8Array(0);

  beforeAll(async () => {
    // الخناق أولاً: أي مسار ينسى الاستبدال يُفشل بصوت عالٍ بدل شبكة حقيقية
    vi.stubGlobal('fetch', strangler);

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع حقن فشل التنظيف', 'editing');
    const chapter = ctx.projects.addChapter(meta.id, 'الفصل TR-01');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    const src = join(ctx.root, 'src', 'TR-01');
    mkdirSync(src, { recursive: true });
    copyFileSync(join(CORPUS_DIR, CASE.page), join(src, CASE.page));
    const report = await importer.importFolder(chapter.id, src);
    expect(report.imported).toEqual([CASE.page]);

    page01 = ctx.projects.listPages(projDb, chapter.id)[0]!;
    expect(page01.width).toBe(CASE.width);
    expect(page01.height).toBe(CASE.height);
    expect(page01.hash).toBe(CASE.pageSha256); // مرساة الاستيراد = بصمة البيان

    regionR1 = `${page01.id}:r1`;
    insertRegion(projDb, regionR1, page01.id, REGION.regionType, bboxOf(REGION), 0);

    // مستند قناع مُعيَّن مرة واحدة (نمط mask-doc) — تستهلكه حالة 200 غير JSON
    const created = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page01.id,
      regionId: null,
      kind: 'inpaint',
      imageHash: page01.hash,
      width: page01.width,
      height: page01.height,
      actor: 'user',
    });
    const stroke = rectStroke(REGION.bbox[0]!, REGION.bbox[1]!, REGION.bbox[2]!, REGION.bbox[3]!);
    const v2 = await applyMaskEdit(
      projDb,
      meta.dirPath,
      created.document.id,
      { change: 'stroke', params: { strokes: [stroke], combine: 'merge' } },
      { actor: 'user' },
    );
    expect(v2.paintedPx).toBe(REGION.bbox[2]! * REGION.bbox[3]!);
    maskDocId = created.document.id;

    // بصمة الأصل قبل أي كتابة تنظيفية (NFR-T5-001 — المرجع الأدق)
    originalSha = sha256File(page01.originalPath);

    // الردود المركّبة: 896×1200 لأوبن إيه آي (أبعاد الطلب المكبوس ÷16 لصفحة 900×1200)،
    // 900×1200 لمهايئ replicate (exact plan)، 640×480 مخالفة، وJPEG لأبعاد الطلب.
    openAiRespPng = await makePng(896, 1200, [180, 170, 160]);
    pageRespPng = await makePng(900, 1200, [150, 145, 140]);
    wrongDimsPng = await makePng(640, 480, [120, 120, 120]);
    jpegRequestDims = new Uint8Array(await sharp(Buffer.from(openAiRespPng)).jpeg().toBuffer());
  }, 90000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  // ── مساعدات التشغيل السحابي (اعتماديات طازجة لكل اختبار — نمط البطارية الأم) ──

  /** سجل طازج بمزود openai-images إنتاجي مفعّل بمفتاح — الحل يتجه إليه حصراً. */
  async function openAiDeps(): Promise<{
    registry: ProviderRegistry;
    usage: InMemoryUsageStore;
    ledger: InMemoryCleaningCallLedger;
  }> {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    registry.upsert({
      id: 'test-oai',
      label: 'اختبار أوبن إيه آي',
      kind: 'openai-images',
      capabilities: ['inpainting'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    await registry.setKey('test-oai', 'sk-test-key-1234567890');
    return { registry, usage: new InMemoryUsageStore(), ledger: new InMemoryCleaningCallLedger() };
  }

  /** تشغيل سحابي بنمط المنطقة — الميزانية قابلة للحقن (null = بلا cloudBudget أصلاً). */
  function runRegionCloud(
    deps: TextRemovalDeps,
    budget: TextRemovalParams['cloudBudget'] = HAPPY_BUDGET,
  ): Promise<TextRemovalOutcome> {
    return runTextRemoval(
      projDb,
      meta.dirPath,
      {
        projectId: meta.id,
        pageId: page01.id,
        regionId: regionR1,
        method: 'cloud-inpainting',
        ...(budget != null ? { cloudBudget: budget } : {}),
      },
      deps,
    );
  }

  /** لا مصنوع إطلاقاً لهذه المهمة — الشاهد الكامل للصفحة كلها مفلتر بالمهمة. */
  function noArtifactFor(jobId: string): boolean {
    return listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === jobId) === undefined;
  }

  // ─────────────────────────────────────────────────────────────────────
  // (1) مصفوفة حالات HTTP — التصنيف يصل عمود الخطأ حرفياً من طرف إلى طرف
  // ─────────────────────────────────────────────────────────────────────
  it('http-status-matrix: كل حالة من [401,403,404,413,415,422,429,500,502,503] ⇒ FAILED بالكود المصنَّف في cleanup_jobs.error بلا مصنوع وبنداء شبكي واحد حصراً', async () => {
    // المصنِّف (classifyInpaintHttpError — providerCapabilities.ts:775-809):
    // 401/403⇒AI_AUTH · 429⇒AI_RATE_LIMITED · 500/501⇒AI_PROVIDER_ERROR (درس KŌMA:
    // لا إعادة) · 502/503/504⇒AI_PROVIDER_ERROR عابرة · بقية 4xx (404/413/415/422)
    // ⇒AI_PROVIDER_ERROR غير عابرة — كلها عبر المهايئ (Replicate-first لا يدخل هنا).
    const CASES: ReadonlyArray<{ status: number; code: string }> = [
      { status: 401, code: 'AI_AUTH' },
      { status: 403, code: 'AI_AUTH' },
      { status: 404, code: 'AI_PROVIDER_ERROR' },
      { status: 413, code: 'AI_PROVIDER_ERROR' },
      { status: 415, code: 'AI_PROVIDER_ERROR' },
      { status: 422, code: 'AI_PROVIDER_ERROR' },
      { status: 429, code: 'AI_RATE_LIMITED' },
      { status: 500, code: 'AI_PROVIDER_ERROR' },
      { status: 502, code: 'AI_PROVIDER_ERROR' },
      { status: 503, code: 'AI_PROVIDER_ERROR' },
    ];
    for (const c of CASES) {
      const fake = stubFetch(async () => errorResponse(c.status));
      const { registry, usage, ledger } = await openAiDeps();
      const outcome = await runRegionCloud({ registry, usage, ledger, cloudInpaintAllowed: () => true });

      expect(outcome.status, `HTTP ${c.status}`).toBe('FAILED');
      expect(outcome.route, `HTTP ${c.status}`).toBe('cloud-dispatch');
      expect(outcome.artifactId, `HTTP ${c.status}`).toBeNull();
      expect(outcome.candidateRelPath, `HTTP ${c.status}`).toBeNull();

      const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
      expect(jobRow.status, `HTTP ${c.status}`).toBe('FAILED');
      expect(jobRow.error, `HTTP ${c.status}`).toMatch(new RegExp(`^${c.code}: `));
      expect(jobRow.endedAt, `HTTP ${c.status}`).not.toBeNull(); // FAILED محطة
      expect(jobRow.method, `HTTP ${c.status}`).toBe('cloud-inpainting');

      // صفر مصنوع للمهمة + محاولة واحدة أبداً (لا إعادة تلقائية — FR-T5-015)
      expect(noArtifactFor(outcome.jobId), `HTTP ${c.status}`).toBe(true);
      expect(fake, `HTTP ${c.status} — نداء واحد لا إعادة`).toHaveBeenCalledTimes(1);

      // الدفتر والاستخدام: pending ثم settled-error بالكود نفسه
      expect(ledger.rows.map((r) => r.status), `HTTP ${c.status}`).toEqual(['pending', 'settled-error']);
      expect(ledger.rows[1]!.errorCode, `HTTP ${c.status}`).toBe(c.code);
      expect(ledger.rows[1]!.providerId, `HTTP ${c.status}`).toBe('test-oai');
      expect(usage.rows, `HTTP ${c.status}`).toHaveLength(1);
      expect(usage.rows[0]!.status, `HTTP ${c.status}`).toBe('error');
      recordCalls(1);
    }
  }, 120000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) المهلة — الاستقرار unsettled والنداء واحد لا يُعاد
  // ─────────────────────────────────────────────────────────────────────
  it('timeout-settled-unsettled: مهلة 30ms ⇒ FAILED بـAI_TIMEOUT ودفتر settled-timeout-unsettled بالكود ونداء واحد لا إعادة تلقائية', async () => {
    // نمط gateway: تعليق دائم يرفض عند الإلغاء — سبب الإلغاء Error('TIMEOUT')
    // من المنسّق فيتحول إلى AI_TIMEOUT قابل للإعادة (لكن لا إعادة هنا — قانون 5).
    // معالجة الإشارة المُلغاة مسبقاً إلزامية (نمط adapter-pre-aborted-signal):
    // معالجة الصفحة الحقيقية 900×1200 تتجاوز 30ms فقد يُنادى fetch بإشارة ملغاة
    // أصلاً — رفض فوري بدل مستمع لن يُطلق أبداً.
    const fake = stubFetch((_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        const sig = init?.signal;
        if (sig?.aborted) {
          reject(
            Object.assign(new Error(sig.reason?.message ?? 'This operation was aborted'), { name: 'AbortError' }),
          );
          return;
        }
        sig?.addEventListener('abort', () =>
          reject(
            Object.assign(new Error(sig.reason?.message ?? 'This operation was aborted'), {
              name: 'AbortError',
            }),
          ),
        );
      }),
    );
    const { registry, usage, ledger } = await openAiDeps();
    const outcome = await runRegionCloud({
      registry,
      usage,
      ledger,
      cloudInpaintAllowed: () => true,
      timeoutMs: 30,
    });

    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toMatch(/^AI_TIMEOUT: /);
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('FAILED');
    expect(jobRow.error).toMatch(/^AI_TIMEOUT: /);
    expect(jobRow.endedAt).not.toBeNull();

    expect(fake).toHaveBeenCalledTimes(1); // محاولة واحدة أبداً — نداء قابل للفوترة
    expect(noArtifactFor(outcome.jobId)).toBe(true);
    // الدفتر: الثقب الموثق — المهلة تستقر غير محسومة المصير (قد تكون محسبة لدى المزود)
    expect(ledger.rows).toHaveLength(2);
    expect(ledger.rows[1]).toMatchObject({
      status: 'settled-timeout-unsettled',
      errorCode: 'AI_TIMEOUT',
      settledCostUsd: null,
      usage: null,
    });
    expect(ledger.rows[1]!.settledAt).toBeTruthy();
    expect(usage.rows).toHaveLength(1);
    expect(usage.rows[0]!.status).toBe('error');
    recordCalls(1);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) ردّ 200 فاسد — غير JSON (نمط مستند القناع) ⇒ AI_BAD_RESPONSE
  // ─────────────────────────────────────────────────────────────────────
  it('malformed-200-non-json-mask-doc: رد 200 بجسم غير JSON عبر نمط مستند القناع ⇒ FAILED بـAI_BAD_RESPONSE: non-json body', async () => {
    const fake = stubFetch(
      async () => new Response('this is not json', { status: 200, headers: { 'Content-Type': 'text/plain' } }),
    );
    const { registry, usage, ledger } = await openAiDeps();
    const outcome = await runTextRemoval(
      projDb,
      meta.dirPath,
      {
        projectId: meta.id,
        pageId: page01.id,
        maskDocumentId: maskDocId, // نمط المستند — القناع نسخة المستخدم حرفياً
        method: 'cloud-inpainting',
        cloudBudget: HAPPY_BUDGET,
      },
      { registry, usage, ledger, cloudInpaintAllowed: () => true },
    );

    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBe('AI_BAD_RESPONSE: non-json body');
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('FAILED');
    expect(jobRow.error).toBe('AI_BAD_RESPONSE: non-json body');
    expect(jobRow.endedAt).not.toBeNull();
    expect(outcome.artifactId).toBeNull();
    expect(noArtifactFor(outcome.jobId)).toBe(true);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-error']);
    expect(ledger.rows[1]!.errorCode).toBe('AI_BAD_RESPONSE');
    recordCalls(1);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) ردّ 200 JSON بلا b64_json ⇒ AI_BAD_RESPONSE
  // ─────────────────────────────────────────────────────────────────────
  it('malformed-200-b64-missing: رد 200 بـJSON بلا b64_json ⇒ FAILED بـAI_BAD_RESPONSE: b64_json missing', async () => {
    const fake = stubFetch(async () => jsonResponse({ data: [{}] }));
    const { registry, usage, ledger } = await openAiDeps();
    const outcome = await runRegionCloud({ registry, usage, ledger, cloudInpaintAllowed: () => true });

    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe('AI_BAD_RESPONSE: b64_json missing');
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('FAILED');
    expect(jobRow.error).toBe('AI_BAD_RESPONSE: b64_json missing');
    expect(outcome.artifactId).toBeNull();
    expect(noArtifactFor(outcome.jobId)).toBe(true);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(ledger.rows[1]!.errorCode).toBe('AI_BAD_RESPONSE');
    recordCalls(1);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) ردّ 200 بأبعاد مخالفة — PROVIDER_DIMS_MISMATCH يبلغ عمود الخطأ
  // ─────────────────────────────────────────────────────────────────────
  it('provider-dims-mismatch-200: رد 200 بـPNG بأبعاد 640×480 ⇒ FAILED وPROVIDER_DIMS_MISMATCH يصل عمود الخطأ من طبقة المهايئ', async () => {
    // توثيق الانحراف (1) أعلاه: المهايئ يرفض الأبعاد المخالفة قبل المحرك
    // (inpaintingAdapters.ts:686-694 بصيغة PROVIDER_DIMS_MISMATCH:<سبب>:<w>x<h>≠<req>)
    // وحارس المحرك PROVIDER_DIMS_MISMATCH:<w>x<h>vs<W>x<H> (textRemoval.ts:1140-1146)
    // دفاعي لا يُبلغ عبر مهايئ مطابق — المهايئ يعيد القياس إلى أبعاد الخطة دوماً.
    const fake = stubFetch(async () => jsonResponse({ data: [{ b64_json: b64(wrongDimsPng) }] }));
    const { registry, usage, ledger } = await openAiDeps();
    const outcome = await runRegionCloud({ registry, usage, ledger, cloudInpaintAllowed: () => true });

    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toMatch(/^AI_BAD_RESPONSE: PROVIDER_DIMS_MISMATCH:/);
    expect(outcome.error).toContain('640x480');
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('FAILED');
    expect(jobRow.error).toMatch(/^AI_BAD_RESPONSE: PROVIDER_DIMS_MISMATCH:/);
    expect(jobRow.error).toContain('640x480≠896x1200'); // أبعاد الطلب المكبوس ÷16
    expect(outcome.artifactId).toBeNull();
    expect(noArtifactFor(outcome.jobId)).toBe(true);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(ledger.rows[1]!.errorCode).toBe('AI_BAD_RESPONSE');
    recordCalls(1);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) صيغة خرج مغايرة — التطبيع إلى PNG (شاهد موجب لحارس MIME الدفاعي)
  // ─────────────────────────────────────────────────────────────────────
  it('mime-normalization-positive-control: رد 200 بـJPEG بأبعاد الطلب ⇒ CANDIDATE بتطبيع PNG — حارس UNSUPPORTED_OUTPUT_MIME دفاعي لا يُبلغ', async () => {
    // توثيق الانحراف (2): عقد openai هو b64_json (لا حقل mime أصلاً) والمهايئ
    // يعيد الترميز PNG عند الإرجاع (inpaintingAdapters.ts:711-718،733) — فالردّ
    // بصيغة مغايرة يُطبَّع والمهمة تنجح؛ لا سبيل للتعبير عن «mime خاطئ» يبلغ
    // حارس UNSUPPORTED_OUTPUT_MIME (textRemoval.ts:1148-1150) عبر مهايئ مطابق.
    const fake = stubFetch(async () => jsonResponse({ data: [{ b64_json: b64(jpegRequestDims) }] }));
    const { registry, usage, ledger } = await openAiDeps();
    const outcome = await runRegionCloud({ registry, usage, ledger, cloudInpaintAllowed: () => true });

    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBeNull();
    expect(fake).toHaveBeenCalledTimes(1);
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok']);
    // المرشّح على القرص PNG خالص بأبعاد الصفحة حرفياً (التطبيع صادق لا دعوى)
    expect(outcome.candidateRelPath).not.toBeNull();
    const candidateAbs = join(meta.dirPath, outcome.candidateRelPath!);
    expect(existsSync(candidateAbs)).toBe(true);
    const m = await sharp(readFileSync(candidateAbs)).metadata();
    expect(m.format).toBe('png');
    expect(m.width).toBe(CASE.width);
    expect(m.height).toBe(CASE.height);
    recordCalls(1);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (7) نفاد الميزانية على مستوى المحرك — الرفض قبل أي إرسال (صفر نداءات)
  // ─────────────────────────────────────────────────────────────────────
  it('budget-exhaustion-engine-level: صرف+تقدير>السقف ثم غياب السقف كلياً ⇒ FAILED بـAI_BUDGET_EXCEEDED بصفر نداءات شبكية', async () => {
    // (أ) السقف مستهلك: 0.98 + 0.05 > 1.0 — الجولة تتوقف بحالة نظيفة قابلة للاستئناف
    const fakeA = stubFetch(async () => jsonResponse({ data: [{ b64_json: b64(openAiRespPng) }] }));
    const baseA = await openAiDeps();
    const spentOut = await runRegionCloud(
      { ...baseA, cloudInpaintAllowed: () => true },
      { estimatedCostUsd: 0.05, spentUsd: 0.98, perPageUsd: 1 },
    );
    expect(spentOut.status).toBe('FAILED');
    expect(spentOut.error).toMatch(/^AI_BUDGET_EXCEEDED: /);
    expect(spentOut.error).toContain('سقف الصفحة');
    const spentRow = getCleanupJob(projDb, spentOut.jobId, meta.id)!;
    expect(spentRow.status).toBe('FAILED');
    expect(spentRow.error).toMatch(/^AI_BUDGET_EXCEEDED: /);
    expect(spentRow.endedAt).not.toBeNull();
    expect(fakeA).not.toHaveBeenCalled(); // الرفض قبل أي إرسال — العدّاد هو الشاهد
    expect(baseA.ledger.rows).toHaveLength(0); // لا صف دفتر — لم يُرسل شيء
    expect(baseA.usage.rows).toHaveLength(1); // صف blocked وحده
    expect(baseA.usage.rows[0]!.status).toBe('blocked');
    expect(noArtifactFor(spentOut.jobId)).toBe(true);
    recordCalls(0);

    // (ب) بلا cloudBudget أصلاً ⇒ perPageUsd=null ⇒ الرفض الاحترازي S5-003
    const fakeB = stubFetch(async () => jsonResponse({ data: [{ b64_json: b64(openAiRespPng) }] }));
    const baseB = await openAiDeps();
    const noCapOut = await runRegionCloud({ ...baseB, cloudInpaintAllowed: () => true }, null);
    expect(noCapOut.status).toBe('FAILED');
    expect(noCapOut.error).toMatch(/^AI_BUDGET_EXCEEDED: /);
    expect(noCapOut.error).toContain('S5-003');
    expect(noCapOut.error).toContain('لا سقف ميزانية مضبوط');
    expect(getCleanupJob(projDb, noCapOut.jobId, meta.id)!.status).toBe('FAILED');
    expect(fakeB).not.toHaveBeenCalled();
    expect(baseB.ledger.rows).toHaveLength(0);
    expect(baseB.usage.rows[0]!.status).toBe('blocked');
    expect(noArtifactFor(noCapOut.jobId)).toBe(true);
    recordCalls(0);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (8) الإلغاء المُحقون عبر الدفتر — المهمة CANCELLED والناتج FAILED
  // ─────────────────────────────────────────────────────────────────────
  it('cancellation-via-ledger: الدفتر يرمي AI_CANCELLED عند صف pending ⇒ المهمة CANCELLED والناتج FAILED بأثر AI_CANCELLED ولا مصنوع ولا نداء شبكي', async () => {
    // كعب سعيد كان سينجح — الإلغاء المُحقون عند pending يسبقه فيُشهد أنه قبل الشبكة
    const fake = stubFetch(async () => jsonResponse({ data: [{ b64_json: b64(openAiRespPng) }] }));
    const { registry, usage } = await openAiDeps();
    const ledger = new CancellingLedger(new InMemoryCleaningCallLedger(), 1, 'test-oai');

    const outcome = await runRegionCloud({ registry, usage, ledger, cloudInpaintAllowed: () => true });

    // شكل الإلغاء الموثق (textRemoval.ts:1188-1206): union الناتج مجمّد ⇒ FAILED
    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBe(`AI_CANCELLED: ${CANCEL_MESSAGE}`);
    expect(outcome.artifactId).toBeNull();

    // صف المخزن نفسه CANCELLED (قانونية من RUNNING — نمط Orchestrator)
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('CANCELLED');
    expect(jobRow.error).toBe(`AI_CANCELLED: ${CANCEL_MESSAGE}`);
    expect(jobRow.endedAt).not.toBeNull(); // CANCELLED محطة

    // الصف pending سُجّل بأمانة ثم الرمي — لا استقرار ولا استخدام ولا شبكة ولا مصنوع
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending']);
    expect(usage.rows).toHaveLength(0);
    expect(fake).not.toHaveBeenCalled();
    expect(noArtifactFor(outcome.jobId)).toBe(true);
    recordCalls(0);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (9) الإعادة الصريحة = مهمة جديدة — الفاشلة لا تُمسّ والجديدة نظيفة
  // ─────────────────────────────────────────────────────────────────────
  it('retry-is-a-new-job: فشل 429 ثم إعادة صريحة برُدّ سعيد ⇒ معرّفا مهمتين مختلفان والثانية CANDIDATE عبر test-oai والأولى FAILED كما هي', async () => {
    // التشغيلة الأولى: 429 — فشل مصنَّف بنداء واحد
    const fake1 = stubFetch(async () => new Response('rate limited', { status: 429, headers: { 'Retry-After': '2' } }));
    const firstBase = await openAiDeps();
    const first = await runRegionCloud({ ...firstBase, cloudInpaintAllowed: () => true });
    expect(first.status).toBe('FAILED');
    expect(first.error).toMatch(/^AI_RATE_LIMITED: /);
    expect(fake1).toHaveBeenCalledTimes(1);
    recordCalls(1);

    // التشغيلة الثانية: مزوّد سعيد — b64 لـPNG بأبعاد الطلب المكبوس (896×1200)
    // والمهايئ يعيده إلى 900×1200 فيطابق فحص أبعاد المحرك (textRemoval.ts:1140).
    const fake2 = stubFetch(async () => jsonResponse({ data: [{ b64_json: b64(openAiRespPng) }] }));
    const secondBase = await openAiDeps();
    const second = await runRegionCloud({ ...secondBase, cloudInpaintAllowed: () => true });
    expect(second.status).toBe('CANDIDATE');
    expect(second.route).toBe('cloud-dispatch');
    expect(second.error).toBeNull();
    expect(fake2).toHaveBeenCalledTimes(1); // لا إرسال مكرر داخل التشغيلة الواحدة
    recordCalls(1);

    // مهمة جديدة كلياً — لا دهس ولا تصادم
    expect(second.jobId).not.toBe(first.jobId);
    expect(second.artifactId).not.toBeNull();
    expect(existsSync(join(meta.dirPath, second.candidateRelPath!))).toBe(true);

    // صف الفاشلة لم يُمسّ بعد نجاح الثانية
    const firstRow = getCleanupJob(projDb, first.jobId, meta.id)!;
    expect(firstRow.status).toBe('FAILED');
    expect(firstRow.error).toMatch(/^AI_RATE_LIMITED: /);
    expect(firstRow.endedAt).not.toBeNull();

    // مصنوع الثانية يحمل المزود الحقيقي وميتا صادقة (لا وسم وهمي)
    const art = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === second.artifactId)!;
    expect(art.providerId).toBe('test-oai');
    expect(art.role).toBe('clean');
    expect(art.status).toBe('CANDIDATE');
    expect(art.providerMeta).toMatchObject({ mock: false, route: 'cloud-dispatch', semanticsApplied: 'alpha0-edits' });
    expect(secondBase.ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok']);
    expect(secondBase.usage.rows[0]).toMatchObject({ status: 'ok', providerId: 'test-oai', images: 1 });
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (10) تنقيح المفاتيح — قانون redact يبلغ عمود الخطأ المتخزَّن
  // ─────────────────────────────────────────────────────────────────────
  it('key-redaction-end-to-end: جسم 429 يحمل api_key=sk-… ⇒ عمود الخطأ يحمل api_key=[REDACTED] ولا يحمل أي مفتاح', async () => {
    const SECRET = 'sk-secret123456789abc';
    const fake = stubFetch(
      async () =>
        new Response(`rate limit exceeded — retry later (api_key=${SECRET})`, {
          status: 429,
          headers: { 'Content-Type': 'text/plain' },
        }),
    );
    const { registry, usage, ledger } = await openAiDeps();
    const outcome = await runRegionCloud({ registry, usage, ledger, cloudInpaintAllowed: () => true });

    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toMatch(/^AI_RATE_LIMITED: /);
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('FAILED');
    // throwHttpError يمرر الجسم عبر redact (inpaintingAdapters.ts:237) — القانون
    // وصل العمود المتخزَّن: السر مبتلَع والمفتاح الحقيقي للمزود غير موجود أيضاً.
    expect(jobRow.error).toContain('api_key=[REDACTED]');
    expect(jobRow.error).toContain('[REDACTED]');
    expect(jobRow.error).not.toContain(SECRET);
    expect(jobRow.error).not.toContain('sk-test-key-1234567890');
    expect(fake).toHaveBeenCalledTimes(1);
    expect(ledger.rows[1]!.errorCode).toBe('AI_RATE_LIMITED');
    recordCalls(1);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (11) قابلية تبديل المزوّد — الفشل ثم التعطيل يوجّه الحل للبديل
  // ─────────────────────────────────────────────────────────────────────
  it('provider-switch: فشل 500 ثم تعطيل test-oai ⇒ الإعادة تنجح عبر المزوّد البديل test-flux (replicate-flux-fill) بمعرّفه على صف المصنوع', async () => {
    // توثيق الانحراف (3): تعذّر replicate-lama عبر المحرك (برومبت غير فارغ حتمي
    // ⇒ PROMPT_TOO_LONG) — البديل replicate-flux-fill: برومبت مطلوب ≤1000 حرف
    // وأبعاد الطلب = أبعاد المصدر (لا كبس) فالردّ 900×1200 يطابق مباشرة.
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    registry.upsert({
      id: 'test-oai',
      label: 'اختبار أوبن إيه آي',
      kind: 'openai-images',
      capabilities: ['inpainting'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    await registry.setKey('test-oai', 'sk-test-key-1234567890');
    registry.upsert({
      id: 'test-flux',
      label: 'اختبار فلكس',
      kind: 'replicate-flux-fill',
      capabilities: ['inpainting'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    await registry.setKey('test-flux', 'r8_flux_test_key');

    // التشغيلة الأولى: 500 على أي نقطة نهاية (المُختبَر مستقل عن ترتيب الحل)
    // — كلا المزودين مفعّلان فيتكفي فشل أولهما لإثبات نقطة الانطلاق.
    const fake1 = stubFetch(async () => errorResponse(500));
    const first = await runRegionCloud({
      registry,
      usage: new InMemoryUsageStore(),
      ledger: new InMemoryCleaningCallLedger(),
      cloudInpaintAllowed: () => true,
    });
    expect(first.status).toBe('FAILED');
    expect(first.error).toMatch(/^AI_PROVIDER_ERROR: /);
    expect(fake1).toHaveBeenCalledTimes(1);
    recordCalls(1);

    // تعطيل المزود الفاشل (نفس النمط: upsert بصفه معكوس التفعيل)
    const oaiRow = registry.list().find((p) => p.id === 'test-oai')!;
    registry.upsert({ ...oaiRow, enabled: false });

    // التشغيلة الثانية: توقع JSON ثم تنزيل من replicate.delivery (نمط happyFetch)
    const fake2 = stubFetch(async (url) =>
      url === REPLICATE_PREDICTIONS
        ? jsonResponse({ output: [DELIVERY_URL] })
        : new Response(Buffer.from(pageRespPng), { status: 200, headers: { 'Content-Type': 'image/png' } }),
    );
    const secondUsage = new InMemoryUsageStore();
    const secondLedger = new InMemoryCleaningCallLedger();
    const second = await runRegionCloud({
      registry,
      usage: secondUsage,
      ledger: secondLedger,
      cloudInpaintAllowed: () => true,
    });
    expect(second.status).toBe('CANDIDATE');
    expect(second.route).toBe('cloud-dispatch');
    expect(second.error).toBeNull();
    expect(fake2).toHaveBeenCalledTimes(2); // توقع + تنزيل حصراً
    recordCalls(2);

    // شاهد التبديل: المصنوع والدفتر يحملان معرّف المزوّد البديل
    const art = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === second.jobId)!;
    expect(art.providerId).toBe('test-flux');
    expect(art.providerMeta).toMatchObject({ mock: false, route: 'cloud-dispatch' });
    expect(secondLedger.rows[0]).toMatchObject({ providerId: 'test-flux', status: 'pending' });
    expect(secondLedger.rows[1]).toMatchObject({ providerId: 'test-flux', status: 'settled-ok' });
    expect(secondUsage.rows[0]).toMatchObject({ status: 'ok', providerId: 'test-flux' });
    // المهمة الفاشلة الأولى لم تتغير بعد التبديل
    expect(getCleanupJob(projDb, first.jobId, meta.id)!.status).toBe('FAILED');
    expect(noArtifactFor(first.jobId)).toBe(true);
  }, 120000);

  // ─────────────────────────────────────────────────────────────────────
  // (12) المسح الختامي — الأصل لم يُمسّ + محاسبة النداءات الكلية + الخناق
  // ─────────────────────────────────────────────────────────────────────
  it('originals-invariant-and-total-fetch-accounting: الأصل لم يُمسّ والعدّاد الكلي للنداءات مطابق تماماً والخناق مسلّح من جديد', () => {
    // NFR-T5-001: لا كتابة على الأصل إطلاقاً رغم عشرات المحاولات الفاشلة والناجحة
    expect(sha256File(page01.originalPath)).toBe(originalSha);

    // الخناق لم يُلمس إطلاقاً طوال البطارية (كل اختبار استبدل كعبه قبل أي تشغيل)
    expect(stranglerCalls).toBe(0);

    // المحاسبة الكلية: كل نداء شبكي في البطارية مرّ عبر كعب مُعدّ — لا نداء خفي
    const expected = expectedFetchCallBatches.reduce((a, b) => a + b, 0);
    expect(expected).toBeGreaterThan(0);
    expect(totalFetchCalls).toBe(expected);

    // إعادة تسليح الخناق والتحقق من رجّه الصاخب — آخر كلمة للبطارية
    vi.stubGlobal('fetch', strangler);
    expect(typeof globalThis.fetch).toBe('function');
    expect(() => (globalThis.fetch as unknown as () => never)()).toThrow(/ZERO-NETWORK/);
    expect(stranglerCalls).toBe(1); // النداء الوحيد هو الاختبار المتعمد نفسه
  }, 30000);
});
