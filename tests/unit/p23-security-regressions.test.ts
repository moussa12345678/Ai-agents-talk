// P23 — اختبارات انحدار إغلاق بوابة ما قبل الطبقة 3 (الدفعة الأمنية)
// PL3-067/182 (سلسلة الاستعادة والسلامة)، PL3-177 (هروب symlink)،
// PL3-069 (تصنيف أخطاء المخزن)، PL3-048 (تثبيت التسعير)، PL3-130 (قنبلة الأرشيف)،
// PL3-183/M1+M5 (اختبارا التغطية المفقودان: الميزانية لكل محاولة + احتواء التصدير).
import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, symlinkSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { openAppDb, openProjectDb } from '@main/db/database';
import { PROJECT_SCHEMA } from '@main/db/schema';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { AiError } from '@main/services/ai/errors';
import { MemoryVault, type SecretVault } from '@main/services/ai/secureStore';
import { assertExportContainment, isPathInside } from '@main/services/security/containment';
import { makeZipFilter, ZipCapsError } from '@main/services/security/zipGuard';
import { makeContext } from '../helpers/context';

function tmp(name: string): string {
  return mkdtempSync(join(tmpdir(), `zenith-${name}-`));
}

// ---------------------------------------------------------------------------
describe('P23/PL3-182: quick_check عند فتح قاعدة المشروع', () => {
  it('ملف قصاصة 512B غير SQLite → DB_CORRUPT فوراً (كان يفتح «بنجاح»)', () => {
    const dir = tmp('corrupt');
    const file = join(dir, 'zenith.db');
    writeFileSync(file, Buffer.alloc(512, 0x5a)); // ليس SQLite إطلاقاً
    expect(() => openProjectDb(file, PROJECT_SCHEMA)).toThrow(/DB_CORRUPT/);
  });

  it('قاعدة سليمة برأس صالح وتلف منتصف → DB_CORRUPT', () => {
    const dir = tmp('midgarbage');
    const file = join(dir, 'zenith.db');
    const db = openProjectDb(file, PROJECT_SCHEMA);
    db.prepare(`INSERT INTO chapters (id, title, sort_order) VALUES ('c1', 'فصل', 0)`).run();
    db.close();
    // شغّب بايتات في صفحة بيانات فعلية (الثانية) مع إبقاء رأس SQLite سليماً —
    // الفساد في المساحة غير المستخدمة من الصفحة الأولى لا يكتشفه أي فاحص
    const buf = Buffer.from(readFileSync(file));
    for (let i = 4096; i < Math.min(4400, buf.length); i++) buf[i] = 0xff;
    writeFileSync(file, buf);
    expect(() => openProjectDb(file, PROJECT_SCHEMA)).toThrow(/DB_CORRUPT/);
  });

  it('قاعدة سليمة تفتح طبيعياً', () => {
    const dir = tmp('okdb');
    const db = openProjectDb(join(dir, 'zenith.db'), PROJECT_SCHEMA);
    expect(db.prepare('SELECT 1 AS v').get()).toEqual({ v: 1 });
    db.close();
  });
});

// ---------------------------------------------------------------------------
describe('P23/PL3-067: restore لا يقبل قاعدة مسمومة', () => {
  it('original_path خارج المشروع → رفض PATH_ESCAPE ودون المساس بقاعدة المشروع الأصلية', () => {
    const ctx = makeContext();
    const meta = ctx.projects.createProject('ضحية', 'editing');
    const { db } = ctx.projects.openProject(meta.id);
    const before = (db.prepare('SELECT COUNT(*) c FROM pages').get() as any).c;
    db.close();

    // قاعدة مسمومة: سليمة بنيوياً لكنها تشير خارج مجلد المشروع
    const poisonDir = tmp('poison');
    const poison = join(poisonDir, 'zenith.db');
    const pdb = openProjectDb(poison, PROJECT_SCHEMA);
    pdb.prepare(`INSERT INTO chapters (id, title, sort_order) VALUES ('ch1', 'فصل', 0)`).run();
    pdb.prepare(
      `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash)
       VALUES ('pg1', 'ch1', 0, 'x.png', ?, 100, 100, 'h')`,
    ).run('/etc/passwd'); // هدف التسريب
    pdb.close();
    const zipFile = join(poisonDir, 'backup.zip');
    writeFileSync(zipFile, zipSync({ 'zenith.db': new Uint8Array(readFileSync(poison)) }));

    expect(() => ctx.projects.restore(meta.id, zipFile)).toThrow(/UNSAFE_BACKUP_DB:PATH_ESCAPE/);

    // المشروع الأصلي لم يُمس
    const { db: after } = ctx.projects.openProject(meta.id);
    const now = (after.prepare('SELECT COUNT(*) c FROM pages').get() as any).c;
    after.close();
    expect(now).toBe(before);
  });

  it('zenith.db غير SQLite → رفض NOT_SQLITE', () => {
    const ctx = makeContext();
    const meta = ctx.projects.createProject('ضحية 2', 'editing');
    const dir = tmp('notsqlite');
    const zipFile = join(dir, 'backup.zip');
    writeFileSync(zipFile, zipSync({ 'zenith.db': new Uint8Array(Buffer.alloc(256, 7)) }));
    expect(() => ctx.projects.restore(meta.id, zipFile)).toThrow(/UNSAFE_BACKUP_DB:NOT_SQLITE/);
  });

  it('zenith.db برأس صالح وتلف منتصف → رفض CORRUPT', () => {
    const ctx = makeContext();
    const meta = ctx.projects.createProject('ضحية 3', 'editing');
    const dir = tmp('corruptbackup');
    const good = join(dir, 'good.db');
    const db = openProjectDb(good, PROJECT_SCHEMA);
    db.close();
    const buf = Buffer.from(readFileSync(good));
    for (let i = 4096; i < Math.min(4400, buf.length); i++) buf[i] = 0x41;
    const zipFile = join(dir, 'backup.zip');
    writeFileSync(zipFile, zipSync({ 'zenith.db': new Uint8Array(buf) }));
    expect(() => ctx.projects.restore(meta.id, zipFile)).toThrow(/UNSAFE_BACKUP_DB:CORRUPT/);
  });

  it('نسخة احتياطية سليمة تُستعاد بنجاح (لا فرط في الرفض)', () => {
    const ctx = makeContext();
    const meta = ctx.projects.createProject('سليم', 'editing');
    const { file } = ctx.projects.backup(meta.id);
    expect(() => ctx.projects.restore(meta.id, file)).not.toThrow();
    // zenith.db المستعادة تفتح سليمة بعد الاستعادة
    const { db } = ctx.projects.openProject(meta.id);
    db.prepare('SELECT COUNT(*) c FROM chapters').get();
    db.close();
  });

  it('قنبلة أرشيف في النسخة الاحتياطية → رفض قبل التخصيص (65MB معلنة > سقف 64MB)', () => {
    const ctx = makeContext();
    const meta = ctx.projects.createProject('قنبلة', 'editing');
    const dir = tmp('bomb');
    const zipFile = join(dir, 'backup.zip');
    // أصفار 65MB تنضغط إلى ~65KB لكن originalSize المعلن 65MB > سقف restore (64MB)
    const bomb = zipSync({ 'big.bin': new Uint8Array(Buffer.alloc(65 * 1024 * 1024)) });
    writeFileSync(zipFile, bomb);
    expect(() => ctx.projects.restore(meta.id, zipFile)).toThrow(/UNSAFE_BACKUP_ARCHIVE:ARCHIVE_BOMB:ENTRY_TOO_LARGE/);
  });
});

// ---------------------------------------------------------------------------
describe('P23/PL3-177 + PL3-183/M5: احتواء التصدير ضد هروب symlink', () => {
  it('مسار .. معجمياً خارج الجذر → رفض فوري', () => {
    const root = tmp('exproot');
    expect(() => assertExportContainment(root, join(root, '..', 'escape'))).toThrow(
      /EXPORT_PATH_MUST_BE_INSIDE_PROJECTS/,
    );
  });

  it('مسار مطلق خارج الجذر → رفض', () => {
    const root = tmp('exproot');
    expect(() => assertExportContainment(root, '/etc/evil')).toThrow(/EXPORT_PATH_MUST_BE_INSIDE_PROJECTS/);
  });

  it('symlink داخل الجذر يشير خارجه → رفض SYMBOL_ESCAPE وتنظيف ما أُنشئ', () => {
    const root = tmp('exproot');
    const outside = tmp('outside');
    symlinkSync(outside, join(root, 'link')); // <root>/link → خارج الجذر كلياً
    const target = join(root, 'link', 'evil-sub');
    expect(() => assertExportContainment(root, target)).toThrow(/EXPORT_PATH_SYMLINK_ESCAPE/);
    // ما أنشأناه عبر الرمز نُظّف
    expect(existsSync(join(outside, 'evil-sub'))).toBe(false);
  });

  it('مسار سليم داخل الجذر → قبول', () => {
    const root = tmp('exproot');
    const target = join(root, 'proj1', 'exports');
    expect(() => assertExportContainment(root, target)).not.toThrow();
    expect(existsSync(target)).toBe(true);
  });

  it('isPathInside: احتواء فعلي مع symlinks وغير الموجود', () => {
    const root = tmp('inside');
    mkdirSync(join(root, 'a'), { recursive: true });
    expect(isPathInside(root, join(root, 'a', 'b.png'))).toBe(true); // غير موجود — معجمي
    expect(isPathInside(root, join(root, '..', 'x'))).toBe(false);
    const outside = tmp('outside2');
    symlinkSync(outside, join(root, 'a', 'leak'));
    expect(isPathInside(root, join(root, 'a', 'leak', 'f'))).toBe(false); // عبر الرمز → خارج
    expect(statSync(join(root, 'a')).isDirectory()).toBe(true);
  });
});

// ---------------------------------------------------------------------------
describe('P23/PL3-069: مخزن مفاتيح تالف → خطأ مصنف لا استثناء خام', () => {
  class ThrowingVault implements SecretVault {
    async set(): Promise<void> {
      throw new Error('vault file corrupted (raw)');
    }
    async get(): Promise<string | null> {
      throw new Error('vault file corrupted (raw)');
    }
    async delete(): Promise<void> {
      throw new Error('vault file corrupted (raw)');
    }
    async list(): Promise<string[]> {
      return [];
    }
    backendName(): string {
      return 'throwing';
    }
  }

  function makeRegistry() {
    const dir = tmp('vault');
    const appDb = openAppDb(join(dir, 'app.db'));
    const registry = new ProviderRegistry(appDb, new ThrowingVault());
    registry.upsert({
      id: 'prov1',
      label: 'مزود اختبار',
      kind: 'openai-compat',
      capabilities: ['translation'],
      production: true,
      enabled: true,
      baseUrl: 'https://api.example.com/v1',
      model: 'm1',
    });
    // مفتاح «محفوظ» مسبقاً (key_ref موجود) لكن المخزن نفسه تالف عند القراءة
    appDb.prepare(`UPDATE provider_configs SET key_ref = 'provider:prov1' WHERE id = 'prov1'`).run();
    return { registry, appDb };
  }

  it('setKey على مخزن تالف → AiError مصنف AI_VAULT_ERROR (لا خطأ خام)', async () => {
    const { registry } = makeRegistry();
    try {
      await registry.setKey('prov1', 'sk-test');
      expect.unreachable('كان يجب أن يرمي');
    } catch (e) {
      expect(e).toBeInstanceOf(AiError);
      expect((e as AiError).code).toBe('AI_VAULT_ERROR');
      expect((e as AiError).retryable).toBe(false);
    }
  });

  it('testConnection على مخزن تالف → {ok:false} برسالة مفهومة — لا واجهة ميتة', async () => {
    const { registry } = makeRegistry();
    const res = await registry.testConnection('prov1');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('مخزن المفاتيح');
  });
});

// ---------------------------------------------------------------------------
describe('P23/PL3-048: تثبيت التسعير + PL3-183/M1: الميزانية لكل محاولة', () => {
  it('upsert يثبّت pricing (كان يُكتب NULL دائماً)', () => {
    const dir = tmp('pricing');
    const appDb = openAppDb(join(dir, 'app.db'));
    const registry = new ProviderRegistry(appDb, new MemoryVault());
    registry.upsert({
      id: 'pr1',
      label: 'مزود',
      kind: 'mock',
      capabilities: ['translation'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
      pricing: { translation: 0.01 },
    });
    let row = appDb.prepare(`SELECT pricing FROM provider_configs WHERE id='pr1'`).get() as any;
    expect(JSON.parse(row.pricing)).toEqual({ translation: 0.01 });

    // undefined = إبقاء القيمة القائمة (لا مسح عرضي)
    registry.upsert({
      id: 'pr1',
      label: 'مزود',
      kind: 'mock',
      capabilities: ['translation'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    row = appDb.prepare(`SELECT pricing FROM provider_configs WHERE id='pr1'`).get() as any;
    expect(JSON.parse(row.pricing)).toEqual({ translation: 0.01 });

    // null = مسح صريح
    registry.upsert({
      id: 'pr1',
      label: 'مزود',
      kind: 'mock',
      capabilities: ['translation'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
      pricing: null,
    });
    row = appDb.prepare(`SELECT pricing FROM provider_configs WHERE id='pr1'`).get() as any;
    expect(row.pricing).toBeNull();
    appDb.close();
  });

  it('PL3-183/M1: سقف budgetUsd يُفحص قبل كل محاولة — التكلفة المتراكمة توقف النداء التالي', async () => {
    const dir = tmp('budget');
    const appDb = openAppDb(join(dir, 'app.db'));
    const registry = new ProviderRegistry(appDb, new MemoryVault());
    registry.upsert({
      id: 'b1',
      label: 'مزود بسعر',
      kind: 'mock',
      capabilities: ['translation'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
      pricing: { translation: 0.01 },
    });
    const gw = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 2000,
      maxAttempts: 1,
      budgetUsd: 0.005,
      maxRequestsPerRun: null,
    });
    const req = { segments: [{ id: 's1', text: 'hello' }], sourceLang: 'en' as const, targetLang: 'ar' as const };
    // المحاولة الأولى: التكلفة 0 < السقف → تنجح وتسجل 0.01
    await gw.call('translation', req, { runId: 'r1' });
    expect(gw.runUsage('r1')).toEqual({ requests: 1, costUsd: 0.01, images: 0 });
    // الثانية: 0.01 >= 0.005 → AI_BUDGET_EXCEEDED (لا تجاوز)
    await expect(gw.call('translation', req, { runId: 'r1' })).rejects.toSatisfy((e: unknown) => {
      return e instanceof AiError && e.code === 'AI_BUDGET_EXCEEDED';
    });
    appDb.close();
  });
});

// ---------------------------------------------------------------------------
describe('P23/PL3-130: فلاتر القبعات قبل التخصيص', () => {
  it('مدخل يعلن أكبر من سقف المدخل → ENTRY_TOO_LARGE بالاسم', () => {
    const f = makeZipFilter({ maxEntryDeclaredBytes: 100, maxTotalDeclaredBytes: 1000, maxEntries: 10 });
    expect(() => f({ name: 'a.png', size: 1, originalSize: 101, compression: 8 } as any)).toThrow(ZipCapsError);
    try {
      f({ name: 'a.png', size: 1, originalSize: 101, compression: 8 } as any);
    } catch (e) {
      expect((e as ZipCapsError).reason).toBe('ENTRY_TOO_LARGE');
      expect((e as ZipCapsError).entry).toBe('a.png');
    }
  });

  it('المجموع المعلن التراكمي → TOTAL_TOO_LARGE', () => {
    const f = makeZipFilter({ maxEntryDeclaredBytes: 100, maxTotalDeclaredBytes: 150, maxEntries: 10 });
    expect(f({ name: 'a', size: 1, originalSize: 80, compression: 8 } as any)).toBe(true);
    expect(f({ name: 'b', size: 1, originalSize: 60, compression: 8 } as any)).toBe(true); // 140
    expect(() => f({ name: 'c', size: 1, originalSize: 60, compression: 8 } as any)).toThrow(/TOTAL_TOO_LARGE/); // 200
  });

  it('عدد المدخلات → TOO_MANY_ENTRIES', () => {
    const f = makeZipFilter({ maxEntryDeclaredBytes: 100, maxTotalDeclaredBytes: 1000, maxEntries: 2 });
    expect(f({ name: 'a', size: 1, originalSize: 1, compression: 8 } as any)).toBe(true);
    expect(f({ name: 'b', size: 1, originalSize: 1, compression: 8 } as any)).toBe(true);
    expect(() => f({ name: 'c', size: 1, originalSize: 1, compression: 8 } as any)).toThrow(/TOO_MANY_ENTRIES/);
  });
});
