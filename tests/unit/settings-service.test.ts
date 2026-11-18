// اختبارات SettingsService — غرس إعداد digitPolicy كامل المسار (PHASE 15 · CP1)
// --------------------------------------------------------------------------------
// المصدر: حالات B01 ①–⑥ (P15-B01 §أثر الاختبارات — «ملف جديد واجب») كما اعتمدها
// C05-S06/S08/S09 وC07-CP1. الأنماط الحرفية من الشجرة: makeContext() من
// tests/helpers/context.ts:20-25 (openAppDb على mkdtempSync) · إعادة الفتح عبر
// openAppDb(join(root,'app.db')) (نمط project-roundtrip «إغلاق ثم فتح») · تشغيل
// الأنبوب الحقيقي بمزود mock بنمط p23-pipeline-regressions.test.ts:42-77
// (ProviderRegistry + enableMock + AiGateway + ShapingService + PipelineRuntime).
//
// الحالات (B01 ①–⑥):
//  ① get() على قاعدة جديدة ≡ DEFAULTS كاملة بضمنها digitPolicy:'preserve'
//  ② رقعة جزئية تحفظ البقية (ورقعة ثانية على digitPolicy لا تمحو locale)
//  ③ البقاء عبر إغلاق/فتح قاعدة البيانات (app_settings — KV في SQLite)
//  ④ قاعدة قديمة (صف locale فقط) تُكمَّل بdigitPolicy:'preserve' تلقائياً (هجرة صفرية)
//  ⑤ isDigitPolicy يرفض 'roman' (وحدة نقية — CP0) ويقبل الثلاث الصالحات
//  ⑥ الختم الشرطي عند الإنشاء (S09): style المكتوب في عمود text_blocks.style
//     عند preserve ≡ JSON.stringify(DEFAULT_TEXT_STYLE) **بالبت** (صفر مفتاح
//     digitPolicy — قياس B03 §2/C02 §12: المجسَّد 52cfbe4c ≠ الغائب c79bc61b)؛
//     وعند arabic-indic يحمل الحقل وبصمة styleHash = e341531c.
//
// + حوافّ P15-F04 (رفعة G01 — النسخة النهائية ①–⑨):
//  ⑦-أ رقعة {digitPolicy: undefined} عبر set مباشرة (ما بعد بوابة القناة S07):
//     أرضية app_settings KV **بلا دلالة غياب** — JSON.stringify(undefined) = undefined
//     يُربط NULL فيصطدم بقيد value NOT NULL (database.ts:30-33) ⇒ رفض على مستوى
//     القيد، لا صف digitPolicy يُنشأ ⇒ الحقل يعود/يبقى غائباً في القراءة وDEFAULTS
//     (S06) تسدّه ⇒ get().digitPolicy = 'preserve'. وليست قناة محو: بعد قيمة صالحة
//     تبقى بالبت (إعادة-الغياب المعيارية المكتشفة في F04 §6 هي batch-format لطبقة
//     النمط، لا القناة). والخدمة ليست ذرّية عبر مفاتيح الرقعة — لهذا تصطف بوابة
//     S07 قبل النداء فترفض الرقعة **كاملة** بلا كتابة جزئية (F04 الحالة 4).
//     هذا هو تنافر S07/S04 الموثق (F04 §ملاحظة): القناة ترمي على undefined
//     (لا دلالة غياب هنا) بينما بوابة النمط S04 (validation.ts) تعفيه صراحة.
//  ⑦-ب المكافئة البنيوية في طبقة النمط (F04 الحالة 3): {...DEFAULT_TEXT_STYLE,
//     digitPolicy: undefined} ≡ DEFAULT_TEXT_STYLE في JSON.stringify **بالبت**
//     (سقوط undefined — نمط features في model.ts:58-59) ⇒ نفس styleHash (c79bc61b)
//     — هناك فقط يكون undefined غيباً معيارياً (قناة إعادة-الغياب).
//  ⑧ عزل الرقع: رقعة رقمية سليمة (budgetUsd) لا تمس digitPolicy — والعكس.
//  ⑨ حتمية القراءة: get() مرتين متتاليتين (وعبر خدمة ثانية على نفس القاعدة)
//     يعيدان الناتج نفسه — القراءة نقية بلا أثر جانبي ولا حالة في الذاكرة.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { openAppDb } from '@main/db/database';
import { SettingsService } from '@main/services/settings/settingsService';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { isDigitPolicy } from '@shared/domain/digits';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import { buildCacheKey } from '@shared/typesetting/model';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

const FONTS = join(process.cwd(), 'resources', 'fonts');

/** DEFAULTS حرفياً (const DEFAULTS في settingsService — مرساة رمزية لا نطاق
 *  أسطر ينجرق بإضافات الفازات) — مصدر الحقيقة للحالة ① */
const ALL_DEFAULTS = {
  locale: 'ar',
  autonomy: 'L0',
  budgetUsd: null,
  maxRequestsPerRun: null,
    chapterBudgetUsd: null, // STAGE 06 · PHASE 06 (FR-T6-016): سقف الفصل — أرضية تتحرك بقانون موثق
  defaultMode: 'editing',
  devMockProvider: true,
  digitPolicy: 'preserve',
} as const;

function enableMock(registry: ProviderRegistry) {
  const mock = registry.list().find((p) => p.id === 'mock')!;
  return registry.upsert({ ...mock, enabled: true });
}

describe('SettingsService — قاعدة الإعدادات (app_settings KV)', () => {
  it('① قاعدة جديدة: get() ≡ DEFAULTS كاملة — digitPolicy = preserve (غياب = امتناع)', () => {
    const ctx = makeContext();
    const svc = new SettingsService(ctx.appDb);
    expect(svc.get()).toStrictEqual({ ...ALL_DEFAULTS });
    expect(svc.get().digitPolicy).toBe('preserve'); // الفرع المحوري لP15
  });

  it('② رقعة جزئية تحفظ البقية — ورقعة digitPolicy لا تمحو ما قبلها', () => {
    const ctx = makeContext();
    const svc = new SettingsService(ctx.appDb);
    svc.set({ locale: 'en' });
    expect(svc.get().locale).toBe('en');
    expect(svc.get().digitPolicy).toBe('preserve'); // البقية كما كانت
    svc.set({ digitPolicy: 'arabic-indic' });
    expect(svc.get().digitPolicy).toBe('arabic-indic');
    expect(svc.get().locale).toBe('en'); // الرقعة السابقة باقية (دمج {...current, ...patch})
  });

  it('③ البقاء عبر إغلاق/فتح: digitPolicy يقرأ من القرص لا من الذاكرة', () => {
    const ctx = makeContext();
    const svc = new SettingsService(ctx.appDb);
    svc.set({ digitPolicy: 'western' });
    ctx.appDb.close();
    const db2 = openAppDb(join(ctx.root, 'app.db'));
    try {
      expect(new SettingsService(db2).get().digitPolicy).toBe('western');
    } finally {
      db2.close();
    }
  });

  it('④ قاعدة قديمة (صف locale فقط) تُكمَّل بdigitPolicy تلقائياً — هجرة صفرية', () => {
    const ctx = makeContext();
    // قاعدة ما قبل P15: لا صف digitPolicy إطلاقاً (العمود الوحيد المخزن locale)
    ctx.appDb.prepare(`INSERT INTO app_settings (key, value) VALUES ('locale', ?)`).run(JSON.stringify('en'));
    const got = new SettingsService(ctx.appDb).get();
    expect(got.locale).toBe('en'); // الصف القديم محترم — لا دهس
    expect(got.digitPolicy).toBe('preserve'); // مكمَّل من DEFAULTS (دمج get :30)
    // STAGE 06 · PHASE 05 (FR-T6-015): الافتراضي L0 — وبقية الافتراضات كذلك؛
    // والقيمة القديمة المخزنة تُطبَّع هبوطاً على حد القراءة (تطبيع موحد)
    expect(got.autonomy).toBe('L0');
    ctx.appDb
      .prepare(`INSERT INTO app_settings (key, value) VALUES ('autonomy', ?) ON CONFLICT(key) DO UPDATE SET value = ?`)
      .run(JSON.stringify('manual'), JSON.stringify('manual'));
    expect(new SettingsService(ctx.appDb).get().autonomy).toBe('L0'); // 'manual' القديمة → L0
    ctx.appDb.prepare(`UPDATE app_settings SET value = ? WHERE key = 'autonomy'`).run(JSON.stringify('full-auto'));
    expect(new SettingsService(ctx.appDb).get().autonomy).toBe('L3'); // 'full-auto' القديمة → L3
  });
});

describe('بوابة قيمة digitPolicy — الوحدة النقية (CP0 · S01)', () => {
  it('⑤ isDigitPolicy: يقبل الثلاث الصالحات ويرفض roman/undefined/رقماً (B01-خطر-1)', () => {
    expect(isDigitPolicy('preserve')).toBe(true);
    expect(isDigitPolicy('arabic-indic')).toBe(true);
    expect(isDigitPolicy('western')).toBe(true);
    // القيمة المهملة الحرفية من B01 §المخاطر-1: كانت ستسكن app_settings اليوم
    expect(isDigitPolicy('roman')).toBe(false);
    expect(isDigitPolicy(undefined)).toBe(false);
    expect(isDigitPolicy(1)).toBe(false);
  });
});

describe('الختم الشرطي عند إنشاء الكتلة (S08+S09 — عبر أنبوب حقيقي بمزود mock)', () => {
  it('⑥-أ عند preserve: عمود style ≡ JSON.stringify(DEFAULT_TEXT_STYLE) بالبت — صفر مفتاح digitPolicy', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    const svc = new SettingsService(ctx.appDb); // DEFAULTS ⇒ 'preserve' (لا رقعة)
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS, settings: svc });
    const job = await runtime.run({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation',
      options: { runCleanup: false, runQc: false, exportFormat: null },
    });
    expect(job.status).toBe('completed');
    expect(job.error).toBeNull();

    const { db } = ctx.projects.openProject(meta.id);
    try {
      const rows = db.prepare(`SELECT style FROM text_blocks`).all() as { style: string }[];
      expect(rows.length).toBeGreaterThan(0); // 3 مناطق لمزود mock في صفحة واحدة
      const expected = JSON.stringify(DEFAULT_TEXT_STYLE);
      for (const r of rows) {
        expect(r.style).toBe(expected); // **بالبت** — الختم الشرطي لا يجسّد 'preserve'
        expect(r.style).not.toContain('digitPolicy'); // صفر مفتاح إطلاقاً (52cfbe4c الفخ محظور)
      }
    } finally {
      db.close();
    }
  }, 30000);

  it('⑥-ب عند arabic-indic: يحمل الحقل — وبصمة styleHash المقيسة e341531c', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    const svc = new SettingsService(ctx.appDb);
    svc.set({ digitPolicy: 'arabic-indic' }); // قبل التشغيل — يقرأه الختم وقت الإنشاء
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS, settings: svc });
    const job = await runtime.run({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation',
      options: { runCleanup: false, runQc: false, exportFormat: null },
    });
    expect(job.status).toBe('completed');

    const { db } = ctx.projects.openProject(meta.id);
    try {
      const rows = db.prepare(`SELECT style FROM text_blocks`).all() as { style: string }[];
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) {
        const st = JSON.parse(r.style) as Record<string, unknown>;
        expect(st.digitPolicy).toBe('arabic-indic'); // الحقل محمول
        // بصمة styleHash المقيسة (B03 §2 / C02 §12 / D03 §6) — {...DEFAULT_TEXT_STYLE, digitPolicy:'arabic-indic'}
        expect(buildCacheKey('سلام', 'font', st as never).styleHash).toBe('e341531c');
      }
    } finally {
      db.close();
    }
  }, 30000);
});

describe('حوافّ P15-F04 — القناة بلا دلالة غياب · عزل الرقع · حتمية القراءة', () => {
  it('⑦-أ رقعة {digitPolicy: undefined} عبر set: KV بلا دلالة غياب — NOT NULL يرفضها فيبقى الحقل غائباً ⇒ get يعيد preserve', () => {
    const ctx = makeContext();
    const svc = new SettingsService(ctx.appDb);
    // JSON.stringify(undefined) = undefined (لا سلسلة) ⇒ ربط NULL ⇒ قيد
    // app_settings.value NOT NULL (database.ts:30-33) يرمي — القناة الخام
    // (بلا بوابة S07) عاجزة عن تجسيد الغياب قيماً
    expect(() => svc.set({ digitPolicy: undefined })).toThrow(/NOT NULL constraint failed/);
    // لا كتابة: صف digitPolicy لم يُنشأ (الرفض على مستوى القيد — قبل أي upsert ناجح)
    expect(
      ctx.appDb.prepare(`SELECT value FROM app_settings WHERE key = 'digitPolicy'`).get(),
    ).toBeUndefined();
    // ⇒ الحقل يعود غائباً في القراءة وDEFAULTS (S06) تسدّه ⇒ preserve —
    //    «إعادة-غياب» القناة بالمعنى العملي: رقعة undefined لا تنشئ قيمة أبداً
    expect(svc.get().digitPolicy).toBe('preserve');

    // وليست قناة محو: بعد قيمة صالحة، رقعة undefined تُرفض والقيمة تبقى بالبت —
    // قناة إعادة-الغياب المعيارية المكتشفة (F04 §6) هي batch-format لطبقة النمط
    svc.set({ digitPolicy: 'western' });
    expect(() => svc.set({ digitPolicy: undefined })).toThrow(/NOT NULL constraint failed/);
    expect(svc.get().digitPolicy).toBe('western'); // الصف القديم لم يُمس

    // والخدمة ليست ذرّية عبر مفاتيح الرقعة (ترتيب الإدراج يحكم من يُكتب قبل الرمي) —
    // لهذا تصطف بوابة القناة S07 قبل النداء فترفض الرقعة كاملة بلا كتابة جزئية
    // (F04 الحالة 4: locale/budgetUsd لم يُخزنا عند digitPolicy:'roman')
    expect(() => svc.set({ locale: 'en', digitPolicy: undefined })).toThrow(/NOT NULL constraint failed/);
    expect(svc.get().locale).toBe('en'); // المفتاح الأول كُتب قبل الرمي — قياس جزئية الخدمة
  });

  it('⑦-ب المكافئة البنيوية في طبقة النمط: digitPolicy:undefined مجسداً ≡ الغائب بالبت — ونفس styleHash', () => {
    // هناك (طبقة النمط) undefined = غياب معياري: التسلسل يسقطه (نمط features —
    // model.ts:58-59) ⇒ {...DEFAULT_TEXT_STYLE, digitPolicy: undefined} يُسلسل
    // كسلسلة DEFAULT_TEXT_STYLE نفسها **بالبت** (F04 الحالة 3 — قناة إعادة-الغياب)
    const materialized = { ...DEFAULT_TEXT_STYLE, digitPolicy: undefined };
    expect(JSON.stringify(materialized)).toBe(JSON.stringify(DEFAULT_TEXT_STYLE));
    // ⇒ نفس بصمة الكاش للغائب c79bc61b (وليس المجسَّد 'preserve' 52cfbe4c —
    // البصمة تميّز صراحة المستخدم عن الغياب بحكم التصميم منذ P05)
    expect(buildCacheKey('سلام', 'font', materialized as never).styleHash).toBe(
      buildCacheKey('سلام', 'font', { ...DEFAULT_TEXT_STYLE } as never).styleHash,
    );
    // هذا هو جوهر تنافر S07/S04 الموثق (F04 §ملاحظة): القناة ترمي على undefined
    // (⑦-أ — لا دلالة غياب في KV) · بوابة النمط تعفيه (هنا — لأنه غياب فعلي)
  });

  it('⑧ عزل الرقع: رقعة budgetUsd رقمية سليمة لا تمس digitPolicy — والعكس', () => {
    const ctx = makeContext();
    const svc = new SettingsService(ctx.appDb);
    svc.set({ digitPolicy: 'arabic-indic' });
    svc.set({ budgetUsd: 7 }); // تعقيم NaN→null في ipc.ts:194 لا يمس الأعداد الصالحة
    const got = svc.get();
    expect(got.budgetUsd).toBe(7); // الرقعة الرقمية كتبت حقلها
    expect(got.digitPolicy).toBe('arabic-indic'); // ...ولم تمس السياسة (عزل الرقع)
    svc.set({ digitPolicy: 'western' }); // والعكس: رقعة السياسة لا تمح الميزانية
    const got2 = svc.get();
    expect(got2.digitPolicy).toBe('western');
    expect(got2.budgetUsd).toBe(7); // دمج {...current, ...patch} يحفظ ما لم يُرقَّع
  });

  it('⑨ حتمية القراءة: get() مرتين متتاليتين (وعبر خدمة ثانية) = الناتج نفسه', () => {
    const ctx = makeContext();
    const svc = new SettingsService(ctx.appDb);
    svc.set({ locale: 'en' });
    svc.set({ digitPolicy: 'western' });
    svc.set({ budgetUsd: 5 });
    const first = svc.get();
    expect(svc.get()).toStrictEqual(first); // قراءة نقية — بلا أثر جانبي
    expect(JSON.stringify(svc.get())).toBe(JSON.stringify(first)); // وبالتسلسل حرفياً
    // ولا حالة في الذاكرة: خدمة جديدة على نفس القاعدة تعيد الناتج نفسه
    expect(new SettingsService(ctx.appDb).get()).toStrictEqual(first);
  });
});
