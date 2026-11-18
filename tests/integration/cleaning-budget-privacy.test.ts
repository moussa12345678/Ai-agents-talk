// ═══════════════════════════════════════════════════════════════════════════
// الميزانيات والخصوصية للتنظيف السحابي — صفّا مصفوفة القبول 23+24 (NFR-T5-003)
// (STAGE 05 · PHASE 21 · التحكيمان 21-5 و21-6)
//
//  الصف 23 (احترام ميزانيات API):
//   (أ) قانون الغياب الافتراضي في طبقة الإعدادات: قاعدة تطبيق جديدة ⇒
//       budgetUsd=null وmaxRequestsPerRun=null (الغياب لا رقم مُختلق — FR-T4-011)
//       + البوابة ترفض تجاوز السقف المضبوط صراحة (شاهد كشف بسياق التنظيف).
//   (ب) قانون الرفض الاحترازي S5-003 عبر المحرك كاملاً: تشغيل سحابي لمزود
//       حقيقي بلا سقف صفحة ⇒ مهمة FAILED بحرفية «لا سقف ميزانية مضبوط»
//       بلا أي نداء شبكي (صف 21-5-ب).
//   (ج) لا إنفاق مزدوج عند الإعادة: فشل مستقر (500) ثم إعادة تشغيل بمحاسبة
//       الدفتر ⇒ الرفض قبل أي نداء شبكي جديد (شاهد عدّاد النداءات).
//   (د) قيم الميزانية غير الصالحة (NaN/سالب/سقف صفر): مدقق المحرك النقي يرفض
//       قبل إنشاء أي صف مهمة إطلاقاً — أشد إغلاقاً من رفض المنسّق المتطابق
//       (رسالة «قيم ميزانية غير صالحة» مسنودة حرفياً في بطارية المنسّق:
//       tests/unit/cleaning-inpaint-orchestrator.test.ts — budget-invalid-*).
//
//  الصف 24 (خصوصية الرفع السحابي — بوابات NFR-T5-003 الأربع سلوكاً):
//   (أ) بوابة الموافقة مغلقة افتراضياً عبر المحرك: بلا cloudInpaintAllowed ⇒
//       FAILED AI_CAPABILITY_MISSING + صف استخدام blocked + صفر شبكة (FR-T5-016).
//   (ب) هوية المزود: معرف النوع الحقيقي ونموذجه يصلان السلك (النقطة المجمدة
//       للعائلة + FormData) وصف المصنوع؛ ووهمي المسار يحمل وسم «نتيجة وهمية»
//       حرفياً في providerMeta.warnings (§20/صف 33 — لا نجاح وهمي مُقنَّع).
//   (ج) احتواء الخروج: قراءة الأصل لا تجتاز R-ANCHOR — original_path مدسوس
//       خارج جذر المشروع (نسخة مطابقة بايتياً لبصمة الصفحة!) ⇒ ANCHOR_STALE
//       قبل أي شبكة — isPathInside هو الحارس (S5-002/PL3-067).
//   (د) حدود الفك: ردّ b64 برأس PNG يدّعي 100000×100000 (CRC صحيح) ⇒
//       FAILED AI_BAD_RESPONSE:RESULT_DECODE_FAILED بلا مصنوع — قنابل b64
//       (90M حرف) وcontent-length مغطاة حرفياً في البطارية الخصومية
//       (tests/unit/cleaning-inpaint-adversarial.test.ts §a5) ولا يُعاد بناء
//       90MB هنا.
//
//  وسم إلزامي (§20/صف 33): كل استجابة مزود هنا مركّبة عبر fetch مزيف لكل
//  اختبار بعدّاد نداءات؛ الخناق الصفري ZERO-NETWORK مسلّح دائماً بين
//  الاختبارات ويعاد تسليحه في الكنسة النهائية — لا نداء شبكي حقيقي واحد
//  ولا تُستشهد أي نتيجة كنجاح مزود حقيقي.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, afterEach, beforeAll, describe, expect, it, vi, type Mock } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type Database from 'better-sqlite3';
import type { BBox } from '@shared/domain/types';
import type { Page, ProjectMeta } from '@shared/domain/types';
import { SettingsService } from '@main/services/settings/settingsService';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { MemoryVault } from '@main/services/ai/secureStore';
import { InMemoryCleaningCallLedger } from '@main/services/ai/cleaningInpaint';
import { runTextRemoval, DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT } from '@main/services/cleaning/textRemoval';
import { getCleanupJob, listCleanupArtifacts, listCleanupJobs } from '@main/services/cleaning/cleanupStore';
import { ImportService } from '@main/services/import/importService';
import { generateSamplePage } from '@main/services/images/imageService';
import { makeContext, type TestContext } from '../helpers/context';

// ── ثوابت الشهود ──

/** النقطة المجمدة لعائلة OpenAI images/edits (providerCapabilities). */
const OPENAI_EDITS_URL = 'https://api.openai.com/v1/images/edits';

/** وسم الوهمي الملزم (§20/صف 33) — يُطالب بحفظه حرفياً في providerMeta.warnings. */
const MOCK_WARNING = 'نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)';

// ── بانيات تركيبية حتمية (نمط بطارية المهايئات — مستقلة لكل ملف) ──

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** صورة PNG حتمية بضجيج LCG خفيف — للردود المركّبة فقط (موسومة §20/صف 33). */
async function makePng(w: number, h: number): Promise<Uint8Array> {
  const rgba = Buffer.alloc(w * h * 4);
  let v = 11;
  for (let i = 0; i < w * h; i++) {
    v = (v * 48271 + 13) % 249;
    rgba[i * 4] = 40 + (v % 200);
    rgba[i * 4 + 1] = 30 + ((v * 5) % 200);
    rgba[i * 4 + 2] = 20 + ((v * 11) % 200);
    rgba[i * 4 + 3] = 255;
  }
  return new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64');

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** جدول CRC32 (لبناء قنبلة رأس PNG بأبعاد مدّعاة عملاقة وبCRC صحيح). */
const CRC_TABLE: readonly number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** قنبلة أبعاد: PNG صغير حقيقي يُرقَّع رأس IHDR له ليدّعي w×h مع CRC صحيح. */
function pngDimsBomb(basePng: Uint8Array, w: number, h: number): Uint8Array {
  const bomb = Buffer.from(basePng);
  bomb.writeUInt32BE(w, 16); // عرض IHDR
  bomb.writeUInt32BE(h, 20); // ارتفاع IHDR
  bomb.writeUInt32BE(crc32(new Uint8Array(bomb.subarray(12, 29))), 29); // CRC فوق النوع+البيانات (17 بايتاً)
  return new Uint8Array(bomb);
}

// ── fetch المركّب لكل اختبار مع عدّاد النداءات (شاهد الصفر والواحد) ──

interface FetchCall {
  url: string;
  init: RequestInit | undefined;
}

function stubFetch(handler: (call: FetchCall) => Promise<Response>): { fake: Mock; calls: FetchCall[] } {
  const calls: FetchCall[] = [];
  const fn = vi.fn(async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const call = { url: String(input), init };
    calls.push(call);
    return handler(call);
  });
  vi.stubGlobal('fetch', fn);
  return { fake: fn as unknown as Mock, calls };
}

/** رد السعادة لأوبن إيه آي: يقرأ الحجم المطلوب حرفياً من نداء FormData نفسه
 *  ويولّد PNG مطابقاً — لا ثقة صامتة بالأبعاد في الاتجاهين (S5-008). */
async function openAiHappyHandler(call: FetchCall): Promise<Response> {
  const fd = call.init?.body as FormData;
  const size = String(fd.get('size') ?? '128x96');
  const [w, h] = size.split('x').map((v) => Number(v)) as [number, number];
  return jsonResponse({ data: [{ b64_json: b64(await makePng(w, h)) }] });
}

// ── الخناق الصفري: مسلّح دائماً خارج الاختبارات المركّبة ──

function armStrangler(): void {
  vi.stubGlobal('fetch', () => {
    throw new Error('ZERO-NETWORK: cleaning-budget-privacy never hits real network');
  });
}

// ── صف منطقة خام (نمط store-path/runtime — البادئ يقرؤه وقت التوزيع) ──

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

describe('التنظيف: ميزانيات API وخصوصية الرفع السحابي — الصفان 23+24 (NFR-T5-003)', () => {
  // ── الحالة المشتركة: مشروع حقيقي في tmp + صفحة 128×96 (قابلة للقسمة ÷16) + منطقة ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let page: Page;
  let regionId: string;
  let originalShaBefore = '';

  /** اعتماديات معزولة لكل اختبار: سجل مزودين على قاعدة تطبيق مستقلة — لا
   *  نزيف لصفوف المزودين بين الاختبارات (upsert يكتب في app DB). */
  function freshDeps(): { registry: ProviderRegistry; usage: InMemoryUsageStore; ledger: InMemoryCleaningCallLedger } {
    const isolated = makeContext();
    return {
      registry: new ProviderRegistry(isolated.appDb, new MemoryVault()),
      usage: new InMemoryUsageStore(),
      ledger: new InMemoryCleaningCallLedger(),
    };
  }

  /** مزود openai-images إنتاجي مفعّل بمفتاح — العائلة الكنسية b64_json. */
  async function setupOpenAiImages(registry: ProviderRegistry): Promise<void> {
    registry.upsert({
      id: 'test-oai-img',
      label: 'اختبار ترميم سحابي',
      kind: 'openai-images',
      capabilities: ['inpainting'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: 'gpt-image-test',
    });
    await registry.setKey('test-oai-img', 'sk-oai-test');
  }

  beforeAll(async () => {
    armStrangler(); // الخناق أولاً — أي شبكة غير مخططة تُفشل بصوت عالٍ
    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع الميزانية والخصوصية', 'editing');
    const chapter = ctx.projects.addChapter(meta.id, 'الفصل الأول');
    projDb = ctx.projects.openProject(meta.id).db;
    const src = join(ctx.root, 'src');
    mkdirSync(src, { recursive: true });
    writeFileSync(join(src, 'bp-page.png'), await generateSamplePage(128, 96, 42));
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));
    const report = await importer.importFolder(chapter.id, src);
    expect(report.imported).toEqual(['bp-page.png']);
    page = ctx.projects.listPages(projDb, chapter.id)[0]!;
    expect(page.width).toBe(128);
    expect(page.height).toBe(96);
    regionId = `${page.id}:r1`;
    insertRegion(projDb, regionId, page.id, 'dialogue', { x: 16, y: 16, w: 64, h: 48 }, 0);
    // بصمة الأصل قبل أي كتابة تنظيفية (NFR-T5-001)
    originalShaBefore = sha256File(page.originalPath);
  }, 90000);

  afterEach(() => {
    armStrangler(); // إعادة تسليح الخناق بعد كل استبدال مركّب
  });

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  // ─────────────────────────────────────────────────────────────────────
  // الصف 23-أ: قانون الغياب الافتراضي في طبقة الإعدادات
  // ─────────────────────────────────────────────────────────────────────
  it('settings-defaults-null-cap: قاعدة تطبيق جديدة ⇒ budgetUsd=null وmaxRequestsPerRun=null — الغياب لا رقم مُختلق', () => {
    const fresh = makeContext();
    const s = new SettingsService(fresh.appDb).get();
    expect(s.budgetUsd).toBeNull(); // لا سقف دولارات افتراضياً — الامتناع
    expect(s.maxRequestsPerRun).toBeNull(); // لا سقف طلبات افتراضياً — الامتناع
    // DEFAULTS كاملة تُسدّ بالغياب (FR-T4-011 — سياسة الأرقام الافتراضية)
    expect(s.locale).toBe('ar');
    // STAGE 06 · PHASE 05 (FR-T6-015): الافتراضي أصبح L0 (الاتحاد المجمد) —
    // كان 'manual' القيمة القديمة الثلاثية
    expect(s.autonomy).toBe('L0');
    expect(s.devMockProvider).toBe(true);
  });

  // ─────────────────────────────────────────────────────────────────────
  // الصف 23-أ (تتمة): البوابة ترفض تجاوز السقف المضبوط — بسياق التنظيف (الكشف)
  // ─────────────────────────────────────────────────────────────────────
  it('gateway-budget-guard-cleaning-context: حد الطلبات وسقف الدولار يوقفان نداء الكشف التالي قبل الشبكة', async () => {
    const { registry } = freshDeps();
    registry.upsert({
      id: 'test-det',
      label: 'كشف اختباري',
      kind: 'openai-compat',
      capabilities: ['detection'],
      production: true,
      enabled: true,
      baseUrl: 'https://fake-det.test/v1',
      model: 'gpt-det-test',
    });
    await registry.setKey('test-det', 'sk-det');
    const content = JSON.stringify({
      regions: [{ type: 'dialogue', x: 10, y: 10, w: 30, h: 10, confidence: 0.9, language: 'ja', orientation: 'horizontal' }],
    });
    const { fake, calls } = stubFetch(async () =>
      jsonResponse({
        choices: [{ message: { content } }],
        usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.06 },
      }),
    );

    // (1) سقف الطلبات = 1: الأول ينجح والثاني يُرفض قبل حل المزود وقبل الشبكة
    const usage = new InMemoryUsageStore();
    const gw = new AiGateway(registry, usage);
    gw.setConfig({ timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: 1 });
    const req = { image: { data: new Uint8Array(readFileSync(page.originalPath)), mimeType: 'image/png' } };
    const first = await gw.call('detection', req, { runId: 'rb-req' });
    expect(first.regions.length).toBe(1);
    expect(first.providerId).toBe('test-det');
    expect(calls[0]!.url).toBe('https://fake-det.test/v1/chat/completions');
    await expect(gw.call('detection', req, { runId: 'rb-req' })).rejects.toMatchObject({ code: 'AI_BUDGET_EXCEEDED' });
    expect(fake).toHaveBeenCalledTimes(1); // الثاني لم يصل للشبكة
    expect(usage.rows).toHaveLength(1); // لا صف للرفض — الرمي قبل أي محاولة
    expect(usage.rows[0]).toMatchObject({
      status: 'ok',
      capability: 'detection',
      providerId: 'test-det',
      images: 1,
      costUsd: 0.06, // تكلفة الخادم تتفوق (PL3-151) — تتراكم للنجاح حصراً
    });
    expect(usage.rows.filter((r) => r.status === 'error')).toHaveLength(0);

    // (2) سقف الدولار = 0.10: نداءان ناجحان (0.06 ثم 0.12) والثالث يُرفض قبل الشبكة
    const usage2 = new InMemoryUsageStore();
    const gw2 = new AiGateway(registry, usage2);
    gw2.setConfig({ timeoutMs: 5000, maxAttempts: 1, budgetUsd: 0.1, maxRequestsPerRun: null });
    await gw2.call('detection', req, { runId: 'rb-usd' }); // صرف 0.06
    await gw2.call('detection', req, { runId: 'rb-usd' }); // 0.06 < 0.10 ⇒ يجتاز ثم يصبح 0.12
    await expect(gw2.call('detection', req, { runId: 'rb-usd' })).rejects.toMatchObject({ code: 'AI_BUDGET_EXCEEDED' });
    expect(fake).toHaveBeenCalledTimes(3); // نداءان فقط لهذا السقف
    expect(usage2.rows.filter((r) => r.status === 'ok')).toHaveLength(2);
    expect(usage2.rows.every((r) => r.costUsd === 0.06)).toBe(true);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // الصف 23-ب: الرفض الاحترازي S5-003 عبر المحرك كاملاً — بلا سقف ⇒ لا سحابة
  // ─────────────────────────────────────────────────────────────────────
  it('engine-fail-closed-no-cap: تشغيل سحابي لمزود حقيقي بلا سقف ⇒ FAILED بحرفية S5-003 وصفر شبكة وصف blocked', async () => {
    const { registry, usage, ledger } = freshDeps();
    await setupOpenAiImages(registry);
    const { fake } = stubFetch(openAiHappyHandler);
    // بلا cloudBudget ⇒ المنسّق يستلم perPageUsd=null — الرفض قبل أي إرسال
    const outcome = await runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      regionId,
      method: 'cloud-inpainting',
    }, { registry, usage, ledger, cloudInpaintAllowed: () => true });

    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBe('AI_BUDGET_EXCEEDED: لا سقف ميزانية مضبوط — الرفض الاحترازي (S5-003)');
    expect(outcome.artifactId).toBeNull();
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('FAILED');
    expect(jobRow.error).toBe('AI_BUDGET_EXCEEDED: لا سقف ميزانية مضبوط — الرفض الاحترازي (S5-003)');
    expect(jobRow.endedAt).not.toBeNull(); // FAILED محطة
    expect(listCleanupArtifacts(projDb, page.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    expect(usage.rows).toHaveLength(1);
    expect(usage.rows[0]).toMatchObject({
      status: 'blocked',
      providerId: 'test-oai-img',
      runId: outcome.jobId,
      images: 1,
      costUsd: null, // لا تكلفة — لم يُرسل شيء
    });
    expect(ledger.rows).toHaveLength(0); // الرفض قبل الدفتر (خطوة هـ قبل ز)
    expect(fake).not.toHaveBeenCalled(); // صفر شبكة — السقف الغائب يغلق المسار
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // الصف 24-أ: بوابة الموافقة مغلقة افتراضياً عبر المحرك (FR-T5-016)
  // ─────────────────────────────────────────────────────────────────────
  it('engine-consent-gate-closed: بلا cloudInpaintAllowed ⇒ FAILED AI_CAPABILITY_MISSING وصف blocked وصفر شبكة', async () => {
    const { registry, usage, ledger } = freshDeps();
    await setupOpenAiImages(registry);
    const { fake } = stubFetch(openAiHappyHandler);
    // سقف صالح حاضر — البوابة المغلقة هي وحدها ما يرفض (ترتيب د قبل هـ)
    const outcome = await runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      regionId,
      method: 'cloud-inpainting',
      cloudBudget: { estimatedCostUsd: 0.05, spentUsd: 0, perPageUsd: 1 },
    }, { registry, usage, ledger }); // بلا cloudInpaintAllowed — الافتراضي مغلق

    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBe('AI_CAPABILITY_MISSING: صلاحية الترميم السحابي غير مفعّلة — تتطلب تفعيلاً صريحاً (FR-T5-016)');
    expect(outcome.artifactId).toBeNull();
    expect(listCleanupArtifacts(projDb, page.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    expect(usage.rows).toHaveLength(1);
    expect(usage.rows[0]).toMatchObject({ status: 'blocked', providerId: 'test-oai-img', images: 1, costUsd: null });
    expect(ledger.rows).toHaveLength(0); // لم يُرسل شيء — لا صف دفتر
    expect(fake).not.toHaveBeenCalled(); // البوابة أغلقت قبل أي شبكة
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // الصف 24-أ (تتمة) + 24-ب: الموافقة الصريحة + سقف صالح ⇒ CANDIDATE بهوية المزود
  // ─────────────────────────────────────────────────────────────────────
  it('engine-consent-open-with-cap: موافقة صريحة + سقف صالح ⇒ CANDIDATE بهوية المزود الحقيقية على السلك والصف', async () => {
    const { registry, usage, ledger } = freshDeps();
    await setupOpenAiImages(registry);
    const { fake, calls } = stubFetch(openAiHappyHandler);
    const outcome = await runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      regionId,
      method: 'cloud-inpainting',
      cloudBudget: { estimatedCostUsd: 0.05, spentUsd: 0, perPageUsd: 1 },
    }, { registry, usage, ledger, cloudInpaintAllowed: () => true });

    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBeNull();
    expect(outcome.affectedPx).toBe(64 * 48); // بكسلات القناع كاملة للمزود
    expect(fake).toHaveBeenCalledTimes(1); // طلب شبكي واحد لكل نداء inpaint

    // هوية المزود على السلك: النقطة المجمدة للعائلة + النموذج والبرومبت والحجم المكسوب ÷16
    expect(calls[0]!.url).toBe(OPENAI_EDITS_URL);
    expect(calls[0]!.init?.method).toBe('POST');
    const fd = calls[0]!.init!.body as FormData;
    expect(fd.get('model')).toBe('gpt-image-test');
    expect(fd.get('prompt')).toBe(DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT);
    expect(fd.get('size')).toBe('128x96'); // 128×96 قابلة للقسمة ÷16 — لا كبس

    // هوية المزود على الصف: المصنوع يحمل المعرف والميتا الحقيقية بلا وهم
    const row = listCleanupArtifacts(projDb, page.id, meta.id).find((a) => a.id === outcome.artifactId)!;
    expect(row.providerId).toBe('test-oai-img');
    expect(row.costUsd).toBeNull(); // لا تسعير محلي ولا تكلفة خادم — لا رقم مُختلق
    expect(row.providerMeta).toMatchObject({
      mock: false,
      route: 'cloud-dispatch',
      semanticsApplied: 'alpha0-edits',
      model: 'gpt-image-test',
      modelVersion: null,
      warnings: [], // المزود الحقيقي يمر نظيفاً بلا تحذيرات مصطنعة
    });
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok']);
    expect(usage.rows).toHaveLength(1);
    expect(usage.rows[0]).toMatchObject({ status: 'ok', providerId: 'test-oai-img', images: 1, runId: outcome.jobId });
    expect(sha256File(page.originalPath)).toBe(originalShaBefore); // الأصل لم يُمسّ
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // الصف 24-ب: هوية الوهمي — providerId='mock' ووسم الصدق محفوظ حرفياً
  // ─────────────────────────────────────────────────────────────────────
  it('provider-identity-mock-honesty: الوهمي ⇒ providerId=mock ووسم «نتيجة وهمية» محفوظ حرفياً في المصنوع', async () => {
    const { registry, usage, ledger } = freshDeps();
    const mock = registry.list().find((p) => p.id === 'mock')!;
    expect(mock.production).toBe(false); // وسم صريح — ليس مزوداً إنتاجياً
    registry.upsert({ ...mock, enabled: true });
    const { fake } = stubFetch(openAiHappyHandler); // عدّاد شهود — الوهمي لا يلمس الشبكة

    // معفى من الموافقة والسقف (لا سحابة ولا تكلفة) — وبلا أي منهما هنا
    const outcome = await runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      regionId,
      method: 'cloud-inpainting',
    }, { registry, usage, ledger });

    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBeNull();
    expect(fake).not.toHaveBeenCalled(); // صفر شبكة إطلاقاً

    const row = listCleanupArtifacts(projDb, page.id, meta.id).find((a) => a.id === outcome.artifactId)!;
    expect(row.providerId).toBe('mock'); // الهوية صادقة على الصف
    expect(row.providerMeta).toMatchObject({ mock: true, route: 'cloud-dispatch', semanticsApplied: 'alpha255-repaint' });
    const warnings = row.providerMeta.warnings as unknown[];
    expect(Array.isArray(warnings)).toBe(true);
    expect(warnings).toContain(MOCK_WARNING); // حرفياً — لا إعادة صياغة ولا إزالة
    expect(row.costUsd).toBeNull(); // الوهمي بلا تكلفة مُختلقة

    // الصدى البتّي: مرشّح الوهمي = بايتات الأصل كما دخلت (identity echo)
    const candidateAbs = join(meta.dirPath, outcome.candidateRelPath!);
    expect(Buffer.from(readFileSync(candidateAbs)).equals(Buffer.from(readFileSync(page.originalPath)))).toBe(true);
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok']);
    expect(usage.rows).toHaveLength(1);
    expect(usage.rows[0]).toMatchObject({ status: 'ok', providerId: 'mock', images: 1 });
    expect(sha256File(page.originalPath)).toBe(originalShaBefore);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // الصف 24-ج: احتواء الخروج — original_path خارج الجذر ⇒ ANCHOR_STALE قبل أي شبكة
  // ─────────────────────────────────────────────────────────────────────
  it('egress-anchor-escape: original_path مدسوس خارج الجذر ⇒ FAILED ANCHOR_STALE قبل أي شبكة والملف الخارجي لم يُمسّ', async () => {
    const { registry, usage, ledger } = freshDeps();
    await setupOpenAiImages(registry);
    const { fake } = stubFetch(openAiHappyHandler);
    // نسخة مطابقة بايتياً خارج الجذر: بصمتها = pages.hash حرفياً — لو غاب
    // الاحتواء لاجتازت فحص البصمة وانطلق الرفع؛ isPathInside هو الحارس الوحيد.
    const outside = join(ctx.root, '..', `zenith-egress-outside-${process.pid}-${Date.now().toString(36)}.png`);
    copyFileSync(page.originalPath, outside);
    const outsideShaBefore = sha256File(outside);
    const honestRow = projDb.prepare(`SELECT original_path AS p FROM pages WHERE id = ?`).get(page.id) as { p: string };
    projDb.prepare(`UPDATE pages SET original_path = ? WHERE id = ?`).run(outside, page.id);
    try {
      const cloud = await runTextRemoval(projDb, meta.dirPath, {
        projectId: meta.id,
        pageId: page.id,
        regionId,
        method: 'cloud-inpainting',
        cloudBudget: { estimatedCostUsd: 0.05, spentUsd: 0, perPageUsd: 1 },
      }, { registry, usage, ledger, cloudInpaintAllowed: () => true });
      expect(cloud.status).toBe('FAILED');
      expect(cloud.error).toBe(`ANCHOR_STALE:${page.id}`);
      expect(cloud.route).toBe('cloud-dispatch');

      // المسار التقليدي يمر بنفس بوابة المرساة (R-ANCHOR قبل أي عمل)
      const trad = await runTextRemoval(projDb, meta.dirPath, {
        projectId: meta.id,
        pageId: page.id,
        regionId,
        method: 'traditional',
      });
      expect(trad.status).toBe('FAILED');
      expect(trad.error).toBe(`ANCHOR_STALE:${page.id}`);

      expect(listCleanupArtifacts(projDb, page.id, meta.id).filter((a) => a.jobId === cloud.jobId || a.jobId === trad.jobId)).toHaveLength(0);
      expect(usage.rows).toHaveLength(0); // رفض المحرك قبل المنسّق — لا صف استخدام
    } finally {
      projDb.prepare(`UPDATE pages SET original_path = ? WHERE id = ?`).run(honestRow.p, page.id);
    }
    expect(fake).not.toHaveBeenCalled(); // الرفض قبل أي قراءة شبكية
    expect(sha256File(outside)).toBe(outsideShaBefore); // الملف الخارجي لم يُمسّ
    expect(sha256File(page.originalPath)).toBe(originalShaBefore); // المسار الصادق أُعيد
    expect(projDb.prepare(`SELECT original_path AS p FROM pages WHERE id = ?`).get(page.id)).toEqual(honestRow);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // الصف 24-د: حدود الفك — قنبلة رأس PNG عملاقة عبر المحرك كاملاً
  // ─────────────────────────────────────────────────────────────────────
  it('decode-limit-bomb: ردّ b64 برأس PNG يدّعي 100000×100000 ⇒ FAILED AI_BAD_RESPONSE:RESULT_DECODE_FAILED بلا مصنوع', async () => {
    const { registry, usage, ledger } = freshDeps();
    await setupOpenAiImages(registry);
    const bomb = pngDimsBomb(await makePng(64, 48), 100000, 100000);
    const { fake } = stubFetch(async () => jsonResponse({ data: [{ b64_json: b64(bomb) }] }));
    const outcome = await runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      regionId,
      method: 'cloud-inpainting',
      cloudBudget: { estimatedCostUsd: 0.05, spentUsd: 0, perPageUsd: 1 },
    }, { registry, usage, ledger, cloudInpaintAllowed: () => true });

    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toMatch(/^AI_BAD_RESPONSE: RESULT_DECODE_FAILED:Input image exceeds pixel limit/);
    expect(outcome.artifactId).toBeNull();
    expect(listCleanupArtifacts(projDb, page.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    expect(fake).toHaveBeenCalledTimes(1); // النداء الواحد حدث ثم رُفض عند حدود الفك — لا OOM
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-error']);
    expect(usage.rows).toHaveLength(1);
    expect(usage.rows[0]).toMatchObject({ status: 'error', providerId: 'test-oai-img' });
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // الصف 23-ج: لا إنفاق مزدوج عند الإعادة — محاسبة الدفتر تُغلق قبل الشبكة
  // ─────────────────────────────────────────────────────────────────────
  it('retry-no-double-spend: فشل 500 مستقر ثم إعادة بمحاسبة الدفتر ⇒ الرفض قبل أي نداء شبكي جديد', async () => {
    const { registry, usage, ledger } = freshDeps();
    await setupOpenAiImages(registry);
    const { fake } = stubFetch(async () => new Response('internal error', { status: 500 }));

    // (أ) النداء الأول: 500 ⇒ خطأ مستقر — محاولة واحدة أبداً (درس KŌMA) ودفتر settled-error
    const first = await runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      regionId,
      method: 'cloud-inpainting',
      cloudBudget: { estimatedCostUsd: 0.08, spentUsd: 0, perPageUsd: 0.1 },
    }, { registry, usage, ledger, cloudInpaintAllowed: () => true });
    expect(first.status).toBe('FAILED');
    expect(first.error).toMatch(/^AI_PROVIDER_ERROR:/);
    expect(fake).toHaveBeenCalledTimes(1); // محاولة واحدة — لا إعادة تلقائية (FR-T5-011)
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-error']);
    expect(ledger.rows[1]).toMatchObject({ errorCode: 'AI_PROVIDER_ERROR', settledCostUsd: null, estimatedCostUsd: 0.08 });
    expect(usage.rows[0]).toMatchObject({ status: 'error', providerId: 'test-oai-img' });

    // (ب) الإعادة: مهمة جديدة بمحاسبة الدفتر — التقدير المرتكب للنداء الفاشل
    //     القابل للفوترة (settled-error بلا تكلفة خادم) يُحمَّل على spentUsd؛
    //     الصرف+التقدير > السقف ⇒ الرفض قبل أي شبكة
    const committed = ledger.rows[1]!.estimatedCostUsd;
    const retry = await runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      regionId,
      method: 'cloud-inpainting',
      cloudBudget: { estimatedCostUsd: 0.05, spentUsd: committed, perPageUsd: 0.1 },
    }, { registry, usage, ledger, cloudInpaintAllowed: () => true });
    expect(retry.status).toBe('FAILED');
    expect(retry.jobId).not.toBe(first.jobId); // الإعادة مهمة جديدة دائماً
    expect(retry.error).toContain('AI_BUDGET_EXCEEDED: سقف الصفحة 0.1$ مستهلك');
    expect(retry.error).toContain('صرف=0.08+تقدير=0.05');
    expect(fake).toHaveBeenCalledTimes(1); // الشاهد: لم يصل نداء شبكي جديد إطلاقاً
    expect(ledger.rows).toHaveLength(2); // الرفض قبل الدفتر — لا صف جديد للإعادة المرفوضة
    expect(usage.rows.map((r) => r.status)).toEqual(['error', 'blocked']);
    expect(listCleanupArtifacts(projDb, page.id, meta.id).filter((a) => a.jobId === first.jobId || a.jobId === retry.jobId)).toHaveLength(0);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // الصف 23-د: قيم الميزانية غير الصالحة — رفض المدقق النقي قبل أي صف مهمة
  // ─────────────────────────────────────────────────────────────────────
  it('budget-invalid-values-engine-refusal: NaN/سالب/سقف صفر ⇒ رفض المدقق النقي قبل أي صف مهمة وشبكة', async () => {
    const { registry, usage, ledger } = freshDeps();
    await setupOpenAiImages(registry);
    const { fake } = stubFetch(openAiHappyHandler);
    const jobsBefore = listCleanupJobs(projDb, page.id, meta.id).length;
    const deps = { registry, usage, ledger, cloudInpaintAllowed: () => true };
    const base = {
      projectId: meta.id,
      pageId: page.id,
      regionId,
      method: 'cloud-inpainting' as const,
    };

    // تقدير NaN — ليس عدداً منتهياً
    await expect(runTextRemoval(projDb, meta.dirPath, {
      ...base,
      cloudBudget: { estimatedCostUsd: Number.NaN, spentUsd: 0, perPageUsd: 1 },
    }, deps)).rejects.toThrow('TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@cloudBudget.estimatedCostUsd');

    // صرف سالب
    await expect(runTextRemoval(projDb, meta.dirPath, {
      ...base,
      cloudBudget: { estimatedCostUsd: 0.05, spentUsd: -1, perPageUsd: 1 },
    }, deps)).rejects.toThrow('TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@cloudBudget.spentUsd');

    // سقف صفحة صفر — ليس عدداً موجباً
    await expect(runTextRemoval(projDb, meta.dirPath, {
      ...base,
      cloudBudget: { estimatedCostUsd: 0.05, spentUsd: 0, perPageUsd: 0 },
    }, deps)).rejects.toThrow('TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@cloudBudget.perPageUsd');

    // الرمي سابق لإنشاء المهمة: لا صف جديد إطلاقاً ولا شبكة ولا استخدام ولا دفتر
    expect(listCleanupJobs(projDb, page.id, meta.id)).toHaveLength(jobsBefore);
    expect(fake).not.toHaveBeenCalled();
    expect(usage.rows).toHaveLength(0);
    expect(ledger.rows).toHaveLength(0);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // الكنسة النهائية: الأصل ببصمته والخناق مسلّح — أي نداء لاحق يرمي بصوت عالٍ
  // ─────────────────────────────────────────────────────────────────────
  it('originals-invariant-and-zero-network: الأصل ببصمته بعد كل البطارية والخناق معاد التسليح', () => {
    armStrangler(); // إعادة تسليح الخناق — أي عمل مسرّب بعد البطارية يُفشل بصوت عالٍ
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
    expect(sha256File(page.originalPath)).toBe(originalShaBefore); // NFR-T5-001
  });
});
