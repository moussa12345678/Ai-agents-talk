// ═══════════════════════════════════════════════════════════════════════════
// مسار مخزن الترميم السحابي — مهمة مهمة cloud-inpainting عبر المنسّق (وهمي)
// ⇒ مصنوع CANDIDATE على القرص والأصل لم يُمسّ (STAGE 05 · PHASE 09 · H09)
//
// وسم إلزامي (قاعدة المشروع §20/صف 33): المهايئ المستخدم هنا الوهمي حصراً —
// النتيجة صدى بتّي لبايتات الأصل موسومة «نتيجة وهمية» ولا تُستشهد كنجاح مزود
// حقيقي أبداً؛ fetch مخنوق عالمياً طوال البطارية (ZERO-NETWORK).
//
// سيناريو متسلسل (الاختبارات تُنفَّذ بترتيب الإعلان وتتشارك حالة beforeAll):
//  (1) مهمة cloud-inpainting تُختم PENDING فوراً بمرساة بصمة الصفحة؛
//  (2) الآلة المجمدة: PENDING→RUNNING مرفوض (الجدول هو الحكم)؛
//  (3) المسار القانوني READY ثم RUNNING؛
//  (4) المنسّق بالوهمي: صدى بتّي + وسم + دفتر pending/settled-ok + صف ok؛
//  (5) المصنوع: قرص + صف CANDIDATE ببصمة واحدة (write-once بلا .tmp)؛
//  (6) حقول المزود (providerId/providerMeta/costUsd) تُخزَّن وتُقرأ كما هي؛
//  (7) المهمة تصل CANDIDATE والحالة المقروءة تعرض المهمة والمصنوع؛
//  (8) الأصل لم يُمسّ طوال المسار كله (NFR-T5-001 — sha256 قبل/بعد)؛
//  (9) تصادم المرشّح (نفس مهمة+صفحة) يُرفض قبل لمس القرص؛
// (10) الخناق مسلّح طوال البطارية.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import sharp from 'sharp';
import type { Page, ProjectMeta } from '@shared/domain/types';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { InMemoryUsageStore } from '@main/services/ai/gateway';
import { MemoryVault } from '@main/services/ai/secureStore';
import { runCleaningInpaint, InMemoryCleaningCallLedger } from '@main/services/ai/cleaningInpaint';
import type { CleaningInpaintResult, CleaningInpaintRequest } from '@shared/contracts/cleaning';
import type { CleanupArtifactRow, CleanupJobRow } from '@main/services/cleaning/cleanupStore';
import { insertCleanupJob, readCleanupState, setCleanupJobStatus, storeCleanupArtifact } from '@main/services/cleaning/cleanupStore';
import { makeContext, makeProjectWithPages, type TestContext } from '../helpers/context';

function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** قناع ZENITH رباعي (يسار معتم/يمين معدوم) بأبعاد الصفحة الحقيقية. */
async function quadMaskPng(w: number, h: number): Promise<Uint8Array> {
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      rgba[i] = 255;
      rgba[i + 1] = 255;
      rgba[i + 2] = 255;
      rgba[i + 3] = x < Math.floor(w / 2) ? 255 : 0;
    }
  }
  return new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

describe('cleaning-inpaint store-path (integration — وهمي موسوم §20/صف 33)', () => {
  // ── الحالة المشتركة المتسلسلة (تُبنى مرة واحدة — الاختبارات تتقدم بالترتيب) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let page: Page;
  let projDb: Database.Database;
  let registry: ProviderRegistry;
  let job: CleanupJobRow;
  let result: CleaningInpaintResult;
  let artifact: CleanupArtifactRow;
  let usage: InMemoryUsageStore;
  let ledger: InMemoryCleaningCallLedger;
  let originalBytes: Uint8Array;
  let originalShaBefore: string;
  const reqPromise: { current?: CleaningInpaintRequest } = {};

  beforeAll(async () => {
    // الخناق العالمي أولاً: هذا المسار وهمي بالكامل — أي شبكة حقيقية تُفشل بصوت عالٍ
    vi.stubGlobal('fetch', () => {
      throw new Error('ZERO-NETWORK: store-path test never hits real network');
    });

    ctx = makeContext();
    const project = await makeProjectWithPages(ctx, { count: 1 });
    meta = project.meta;
    const opened = ctx.projects.openProject(meta.id);
    projDb = opened.db;
    page = ctx.projects.listPages(projDb, project.chapterId)[0]!;

    // مزود وهمي مفعّل (production=false موسوم — ليس مزوداً إنتاجياً)
    registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });

    // مهمة cloud-inpainting على الصفحة الحقيقية — تختم PENDING فوراً
    job = insertCleanupJob(projDb, {
      projectId: meta.id,
      pageId: page.id,
      scope: 'page',
      regionIds: [],
      intent: 'text-removal',
      method: 'cloud-inpainting',
      imageHash: page.hash,
    });

    // بصمة الأصل قبل أي كتابة (NFR-T5-001)
    originalBytes = new Uint8Array(readFileSync(page.originalPath));
    originalShaBefore = sha256Bytes(originalBytes);

    // طلب المنسّق: بايتات الأصل الحقيقية + قناع بأبعاد المصدر + ميزانية وهمية معفاة
    reqPromise.current = {
      image: { data: originalBytes, mimeType: 'image/png' },
      mask: {
        rasterPng: { data: await quadMaskPng(page.width, page.height) },
        polygon: [],
        bbox: { x: 0, y: 0, w: page.width, h: page.height },
        sourceWidth: page.width,
        sourceHeight: page.height,
        imageHash: page.hash,
        maskVersion: 1,
      },
      prompt: '', // الوهمي لا يقرأ برومبت — عقد الطلب يبقى كاملاً
      intent: 'text-removal',
      regionType: 'dialogue',
      method: 'cloud-inpainting',
      targetWidth: page.width,
      targetHeight: page.height,
      budget: {
        estimatedCostUsd: 0,
        spentUsd: 0,
        perPageUsd: null, // الوهمي معفى من السقف — لا سحابة ولا تكلفة
        ledgerId: 'L-SP',
        singleFlightKey: 'sp-1',
        billableNoRetryOnTimeout: true,
      },
    };
  }, 90000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  it('job-pending-stamped: مهمة cloud-inpainting تُختم PENDING بمرساة البصمة', () => {
    expect(job.method).toBe('cloud-inpainting'); // اتحاد CleanupMethod الحقيقي
    expect(job.intent).toBe('text-removal');
    expect(job.status).toBe('PENDING');
    expect(job.imageHash).toBe(page.hash);
    expect(job.scope).toBe('page');
  });

  it('state-machine-frozen: القفز المباشر PENDING→RUNNING مرفوض بصوت عالٍ', () => {
    expect(() => setCleanupJobStatus(projDb, job.id, 'RUNNING')).toThrowError(/ILLEGAL_TRANSITION:PENDING>RUNNING/);
  });

  it('ready-then-running: المسار القانوني عبر READY', () => {
    setCleanupJobStatus(projDb, job.id, 'READY');
    setCleanupJobStatus(projDb, job.id, 'RUNNING');
    // RUNNING يختم started_at
    const running = readCleanupState(projDb, page.id, meta.id).jobs.find((j) => j.id === job.id);
    expect(running?.status).toBe('RUNNING');
    expect(running?.startedAt).toBeTruthy();
  });

  it('orchestrator-mock-echo: المنسّق بالوهمي — صدى بتّي موسوم + دفتر وصف استخدام', async () => {
    usage = new InMemoryUsageStore();
    ledger = new InMemoryCleaningCallLedger();
    result = await runCleaningInpaint(
      reqPromise.current!,
      { runId: 'sp-run', projectRoot: meta.dirPath },
      { registry, usage, ledger },
    );

    // الصدى بتّي: نتيجة الوهمي هي بايتات الأصل كما دخلت
    expect(Buffer.from(result.image).equals(Buffer.from(originalBytes))).toBe(true);
    expect(result.width).toBe(page.width);
    expect(result.height).toBe(page.height);
    expect(result.warnings.length).toBe(1);
    expect(result.warnings[0]).toMatch(/وهمي/); // الوسم الملزم (§20/صف 33)
    expect(result.semanticsApplied).toBe('alpha255-repaint');
    expect(result.providerId).toBe('mock');

    // الدفتر والاستخدام — نفس عقود المنسّق الحقيقي (تنفيذ واحد)
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok']);
    expect(ledger.rows[0]).toMatchObject({ ledgerId: 'L-SP', providerId: 'mock', estimatedCostUsd: 0 });
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]).toMatchObject({ status: 'ok', providerId: 'mock', images: 1 });
  }, 90000);

  it('artifact-candidate-write-once: مصنوع CANDIDATE على القرص ببصمته وبلا بقايا .tmp', () => {
    artifact = storeCleanupArtifact(projDb, meta.dirPath, {
      jobId: job.id,
      pageId: page.id,
      role: 'clean',
      png: result.image,
      width: result.width,
      height: result.height,
      inputHash: page.hash,
      providerId: 'mock',
      providerMeta: { mock: true, labeled: 'mock — row 33' },
      costUsd: null,
    });

    expect(artifact.status).toBe('CANDIDATE');
    expect(artifact.role).toBe('clean');
    expect(artifact.providerId).toBe('mock');
    expect(artifact.costUsd).toBeNull();
    expect(artifact.inputHash).toBe(page.hash);
    const abs = join(meta.dirPath, artifact.filePath);
    expect(existsSync(abs)).toBe(true);
    expect(existsSync(`${abs}.tmp`)).toBe(false); // الكتابة الواحدة أزالت المؤقت
    expect(Buffer.from(readFileSync(abs)).equals(Buffer.from(result.image))).toBe(true);
    expect(artifact.sha256).toBe(sha256Bytes(result.image));
  });

  it('artifact-provider-meta-roundtrip: حقول المزود تنجو من القاعدة كما كُتبت', () => {
    const state = readCleanupState(projDb, page.id, meta.id);
    const row = state.artifacts.find((a) => a.id === artifact.id);
    expect(row).toBeDefined();
    expect(row?.providerId).toBe('mock');
    expect(row?.providerMeta).toMatchObject({ mock: true, labeled: 'mock — row 33' });
    expect(row?.costUsd).toBeNull();
    expect(row?.sha256).toBe(artifact.sha256);
    expect(row?.filePath).toBe(artifact.filePath);
  });

  it('job-candidate-state-readback: المهمة تصل CANDIDATE والحالة تعرض المهمة والمصنوع', () => {
    setCleanupJobStatus(projDb, job.id, 'CANDIDATE');
    const state = readCleanupState(projDb, page.id, meta.id);
    const jobRow = state.jobs.find((j) => j.id === job.id);
    expect(jobRow?.status).toBe('CANDIDATE');
    const artRow = state.artifacts.find((a) => a.id === artifact.id);
    expect(artRow).toBeDefined();
    expect(artRow?.status).toBe('CANDIDATE');
    expect(artRow?.role).toBe('clean');
    expect(artRow?.width).toBe(page.width);
    expect(artRow?.height).toBe(page.height);
  });

  it('original-untouched: sha256 الأصل لم يتغير طوال المسار كله (NFR-T5-001)', () => {
    const after = new Uint8Array(readFileSync(page.originalPath));
    expect(sha256Bytes(after)).toBe(originalShaBefore);
    expect(sha256Bytes(after)).toBe(page.hash); // مرساة الصفحة نفسها ما زالت صادقة
  });

  it('candidate-collision-rejected: نفس مهمة+صفحة تُرفض قبل لمس القرص (CANDIDATE_EXISTS)', () => {
    expect(() =>
      storeCleanupArtifact(projDb, meta.dirPath, {
        jobId: job.id,
        pageId: page.id,
        role: 'clean',
        png: result.image,
        width: result.width,
        height: result.height,
        inputHash: page.hash,
      }),
    ).toThrowError(/CANDIDATE_EXISTS/);
  });

  it('zero-network-strangler-armed: fetch مخنوق طوال البطارية — أي نداء يرمي بصوت عالٍ', () => {
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
  });
});
